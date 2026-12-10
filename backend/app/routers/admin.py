"""API trang quản trị: đăng nhập admin, quản lý học viên, gán khóa học, đăng ký tư vấn, nhật ký."""
import csv
import io
from datetime import date, datetime, time, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Query, Request, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import and_, delete, exists, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from .. import emails, mailer, sheets
from ..auth import (
    clear_attempts,
    client_ip,
    current_admin,
    end_admin_session,
    end_all_student_sessions,
    rate_limit,
    record_attempt,
    start_admin_session,
)
from ..db import get_db
from ..errors import ApiError
from ..models import Admin, AuditLog, AuthSession, Consultation, Course, Enrollment, Student
from ..security import hash_password, needs_rehash, verify_password
from ..validators import clean_name, require_email, require_phone
from .auth import _DUMMY_HASH, issue_email_token

router = APIRouter(prefix='/api/admin', tags=['admin'])

VN_TZ = timezone(timedelta(hours=7))
INVITE_DAYS = 7
LOGIN_WINDOW = timedelta(minutes=15)


# ---------- Schema ----------

class AdminOut(BaseModel):
    id: int
    username: str
    last_login_at: datetime | None


class LoginIn(BaseModel):
    username: str
    password: str


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str


class StudentCourseOut(BaseModel):
    code: str
    title: str
    expires_at: datetime | None
    active: bool


class StudentRow(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str
    status: str
    email_verified: bool
    created_at: datetime
    last_login_at: datetime | None
    courses: list[StudentCourseOut]


class AuditOut(BaseModel):
    id: int
    action: str
    admin_username: str | None
    target_type: str | None = None
    target_id: int | None = None
    target_label: str | None = None
    detail: dict | None
    created_at: datetime


class StudentDetail(StudentRow):
    sessions_active: int
    audit: list[AuditOut]


class Page(BaseModel):
    total: int
    page: int
    page_size: int


class StudentPage(Page):
    items: list[StudentRow]


class StudentCreateIn(BaseModel):
    full_name: str
    email: str
    phone: str
    send_invite: bool = True


class StudentUpdateIn(BaseModel):
    full_name: str | None = None
    email: str | None = None
    phone: str | None = None


class GrantIn(BaseModel):
    expires_at: date | None = None


class ConsultationOut(BaseModel):
    id: int
    full_name: str
    phone: str
    course: str | None
    note: str | None
    source_page: str | None
    status: str
    created_at: datetime


class ConsultationPage(Page):
    items: list[ConsultationOut]


class ConsultationUpdateIn(BaseModel):
    status: Literal['new', 'contacted', 'done']


class AuditPage(Page):
    items: list[AuditOut]


# ---------- Tiện ích ----------

def audit(db: Session, admin: Admin | None, action: str, target: Student | None = None, **detail) -> None:
    if target is not None:
        detail.setdefault('student', f'{target.full_name} <{target.email}>')
    db.add(
        AuditLog(
            admin_id=admin.id if admin else None,
            action=action,
            target_type='student' if target is not None else detail.pop('_target_type', None),
            target_id=target.id if target is not None else detail.pop('_target_id', None),
            detail=detail or None,
        )
    )


def student_row(st: Student) -> StudentRow:
    now = datetime.now(timezone.utc)
    courses = sorted(st.enrollments, key=lambda e: e.course.sort_order)
    return StudentRow(
        id=st.id,
        full_name=st.full_name,
        email=st.email,
        phone=st.phone,
        status=st.status,
        email_verified=st.email_verified_at is not None,
        created_at=st.created_at,
        last_login_at=st.last_login_at,
        courses=[
            StudentCourseOut(
                code=e.course.code,
                title=e.course.title,
                expires_at=e.expires_at,
                active=e.expires_at is None or e.expires_at > now,
            )
            for e in courses
        ],
    )


def load_student(db: Session, student_id: int) -> Student:
    st = db.scalar(
        select(Student)
        .where(Student.id == student_id)
        .options(selectinload(Student.enrollments).selectinload(Enrollment.course))
        .execution_options(populate_existing=True)
    )
    if not st:
        raise ApiError(404, 'Không tìm thấy học viên.')
    return st


def get_course(db: Session, code: str) -> Course:
    course = db.scalar(select(Course).where(Course.code == code))
    if not course:
        raise ApiError(404, 'Không tìm thấy khóa học.')
    return course


def end_of_day_vn(d: date) -> datetime:
    return datetime.combine(d, time(23, 59, 59), tzinfo=VN_TZ)


def ensure_unique(db: Session, email: str | None, phone: str | None, exclude_id: int | None = None) -> None:
    def taken(cond):
        q = select(Student.id).where(cond)
        if exclude_id:
            q = q.where(Student.id != exclude_id)
        return db.scalar(q)

    if email and taken(Student.email == email):
        raise ApiError(409, 'Email này đã thuộc về học viên khác.', 'email')
    if phone and taken(Student.phone == phone):
        raise ApiError(409, 'Số điện thoại này đã thuộc về học viên khác.', 'phone')


def student_filters(q, course, status, verified):
    conds = []
    if q and q.strip():
        term = q.strip()
        like = f'%{term.lower()}%'
        digits = ''.join(ch for ch in term if ch.isdigit())
        ors = [func.lower(Student.full_name).like(like), Student.email.like(like)]
        if len(digits) >= 3:
            if term.startswith('+84') or (digits.startswith('84') and len(digits) > 9):
                digits = '0' + digits[2:]
            ors.append(Student.phone.like(f'%{digits}%'))
        conds.append(or_(*ors))
    if course == 'none':
        conds.append(~exists().where(Enrollment.student_id == Student.id))
    elif course:
        conds.append(
            exists().where(
                Enrollment.student_id == Student.id,
                Enrollment.course_id == select(Course.id).where(Course.code == course).scalar_subquery(),
            )
        )
    if status in ('active', 'locked'):
        conds.append(Student.status == status)
    if verified is not None:
        conds.append(Student.email_verified_at.is_not(None) if verified else Student.email_verified_at.is_(None))
    return and_(*conds) if conds else None


SORTS = {
    'created_desc': (Student.created_at.desc(), Student.id.desc()),
    'created_asc': (Student.created_at.asc(), Student.id.asc()),
    'name': (Student.full_name.asc(), Student.id.asc()),
    'last_login': (Student.last_login_at.desc().nulls_last(), Student.id.desc()),
}


# ---------- Đăng nhập admin ----------

@router.post('/login', response_model=AdminOut)
def login(body: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    username = (body.username or '').strip().lower()
    ip = client_ip(request)
    msg = 'Đăng nhập sai quá nhiều lần. Thử lại sau 15 phút.'
    rate_limit(db, 'admin', username, 5, LOGIN_WINDOW, msg)
    if ip:
        rate_limit(db, 'admin-ip', ip, 20, LOGIN_WINDOW, msg)
    admin = db.scalar(select(Admin).where(func.lower(Admin.username) == username))
    ok = verify_password(admin.password_hash if admin else _DUMMY_HASH, body.password or '')
    if not admin or not ok:
        record_attempt(db, 'admin', username, ip)
        if ip:
            record_attempt(db, 'admin-ip', ip, ip)
        db.commit()
        raise ApiError(401, 'Sai tên đăng nhập hoặc mật khẩu.')
    if needs_rehash(admin.password_hash):
        admin.password_hash = hash_password(body.password)
    clear_attempts(db, 'admin', username)
    admin.last_login_at = func.now()
    start_admin_session(db, admin, request, response)
    audit(db, admin, 'admin.login', ip=ip)
    db.commit()
    db.refresh(admin)
    return AdminOut(id=admin.id, username=admin.username, last_login_at=admin.last_login_at)


@router.post('/logout', status_code=204)
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    end_admin_session(db, request, response)
    db.commit()
    response.status_code = 204
    return response


@router.get('/me', response_model=AdminOut)
def me(admin: Admin = Depends(current_admin)):
    return AdminOut(id=admin.id, username=admin.username, last_login_at=admin.last_login_at)


@router.post('/change-password', status_code=204)
def change_password(
    body: ChangePasswordIn, request: Request, admin: Admin = Depends(current_admin), db: Session = Depends(get_db)
):
    if not verify_password(admin.password_hash, body.current_password or ''):
        raise ApiError(400, 'Mật khẩu hiện tại không đúng.', 'current_password')
    pw = body.new_password or ''
    if not 10 <= len(pw) <= 128 or len(set(pw)) < 5 or pw.lower() == admin.username.lower():
        raise ApiError(422, 'Mật khẩu admin cần 10–128 ký tự và không dễ đoán.', 'new_password')
    admin.password_hash = hash_password(pw)
    admin.password_changed_at = func.now()
    # Đăng xuất admin ở các thiết bị khác
    from ..auth import ADMIN_COOKIE
    from ..security import token_hash

    keep = token_hash(request.cookies.get(ADMIN_COOKIE, ''))
    db.execute(delete(AuthSession).where(AuthSession.admin_id == admin.id, AuthSession.token_hash != keep))
    audit(db, admin, 'admin.change_password')
    db.commit()
    return Response(status_code=204)


# ---------- Tổng quan ----------

@router.get('/stats')
def stats(_: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    def count(*conds):
        return db.scalar(select(func.count()).select_from(Student).where(*conds))

    week_ago = datetime.now(timezone.utc) - timedelta(days=7)
    courses = db.execute(
        select(Course.code, Course.title, func.count(Enrollment.id))
        .outerjoin(Enrollment, Enrollment.course_id == Course.id)
        .group_by(Course.id)
        .order_by(Course.sort_order)
    ).all()
    return {
        'students_total': count(),
        'students_verified': count(Student.email_verified_at.is_not(None)),
        'students_locked': count(Student.status == 'locked'),
        'students_new_7d': count(Student.created_at > week_ago),
        'consultations_new': db.scalar(
            select(func.count()).select_from(Consultation).where(Consultation.status == 'new')
        ),
        'courses': [{'code': c, 'title': t, 'students': n} for c, t, n in courses],
    }


@router.get('/courses')
def courses(_: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    rows = db.execute(
        select(Course, func.count(Enrollment.id))
        .outerjoin(Enrollment, Enrollment.course_id == Course.id)
        .group_by(Course.id)
        .order_by(Course.sort_order)
    ).all()
    return [
        {'id': c.id, 'code': c.code, 'title': c.title, 'description': c.description, 'students': n}
        for c, n in rows
    ]


# ---------- Học viên ----------

def _student_query(q, course, status, verified, sort):
    query = select(Student)
    cond = student_filters(q, course, status, verified)
    if cond is not None:
        query = query.where(cond)
    return query, SORTS.get(sort, SORTS['created_desc'])


@router.get('/students', response_model=StudentPage)
def list_students(
    q: str | None = None,
    course: str | None = None,
    status: str | None = None,
    verified: bool | None = None,
    sort: str = 'created_desc',
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    _: Admin = Depends(current_admin),
    db: Session = Depends(get_db),
):
    query, order = _student_query(q, course, status, verified, sort)
    total = db.scalar(select(func.count()).select_from(query.subquery()))
    items = db.scalars(
        query.order_by(*order)
        .offset((page - 1) * page_size)
        .limit(page_size)
        .options(selectinload(Student.enrollments).selectinload(Enrollment.course))
    ).all()
    return StudentPage(items=[student_row(s) for s in items], total=total, page=page, page_size=page_size)


@router.get('/students/export.csv')
def export_students(
    q: str | None = None,
    course: str | None = None,
    status: str | None = None,
    verified: bool | None = None,
    sort: str = 'created_desc',
    _: Admin = Depends(current_admin),
    db: Session = Depends(get_db),
):
    query, order = _student_query(q, course, status, verified, sort)
    rows = db.scalars(
        query.order_by(*order).options(selectinload(Student.enrollments).selectinload(Enrollment.course))
    ).all()
    buf = io.StringIO()
    buf.write('﻿')  # BOM để Excel đọc đúng tiếng Việt
    w = csv.writer(buf)
    w.writerow(['ID', 'Họ tên', 'Email', 'Số điện thoại', 'Trạng thái', 'Đã xác nhận email', 'Khóa học', 'Ngày đăng ký', 'Đăng nhập gần nhất'])
    fmt = lambda d: d.astimezone(VN_TZ).strftime('%d/%m/%Y %H:%M') if d else ''  # noqa: E731
    for s in rows:
        r = student_row(s)
        w.writerow([
            r.id, r.full_name, r.email, r.phone,
            'Đang hoạt động' if r.status == 'active' else 'Bị khóa',
            'Có' if r.email_verified else 'Chưa',
            '; '.join(c.title + ('' if c.active else ' (hết hạn)') for c in r.courses),
            fmt(r.created_at), fmt(r.last_login_at),
        ])
    name = f'hoc-vien-{datetime.now(VN_TZ):%Y%m%d-%H%M}.csv'
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type='text/csv; charset=utf-8',
        headers={'Content-Disposition': f'attachment; filename="{name}"'},
    )


@router.post('/students', status_code=201, response_model=StudentRow)
def create_student(
    body: StudentCreateIn, tasks: BackgroundTasks, admin: Admin = Depends(current_admin), db: Session = Depends(get_db)
):
    name = clean_name(body.full_name)
    email = require_email(body.email)
    phone = require_phone(body.phone)
    ensure_unique(db, email, phone)
    # Mật khẩu ngẫu nhiên không ai biết; học viên tự đặt qua link mời hoặc "Quên mật khẩu"
    from ..security import new_token

    st = Student(full_name=name, email=email, phone=phone, password_hash=hash_password(new_token()))
    db.add(st)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, 'Email hoặc số điện thoại đã được dùng.', 'email')
    token = None
    if body.send_invite:
        token = issue_email_token(db, st, 'reset', life=timedelta(days=INVITE_DAYS))
    audit(db, admin, 'student.create', st, invite=body.send_invite)
    db.commit()
    if token:
        tasks.add_task(mailer.send, emails.invite(email, name, token, INVITE_DAYS))
    tasks.add_task(sheets.push_student, st, f'Admin tạo ({admin.username})')
    return student_row(load_student(db, st.id))


@router.get('/students/{student_id}', response_model=StudentDetail)
def get_student(student_id: int, _: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    st = load_student(db, student_id)
    sessions = db.scalar(
        select(func.count())
        .select_from(AuthSession)
        .where(AuthSession.student_id == st.id, AuthSession.expires_at > func.now())
    )
    logs = db.execute(
        select(AuditLog, Admin.username)
        .outerjoin(Admin, Admin.id == AuditLog.admin_id)
        .where(AuditLog.target_type == 'student', AuditLog.target_id == st.id)
        .order_by(AuditLog.created_at.desc())
        .limit(50)
    ).all()
    row = student_row(st)
    return StudentDetail(
        **row.model_dump(),
        sessions_active=sessions,
        audit=[
            AuditOut(id=a.id, action=a.action, admin_username=u, detail=a.detail, created_at=a.created_at)
            for a, u in logs
        ],
    )


@router.patch('/students/{student_id}', response_model=StudentRow)
def update_student(
    student_id: int,
    body: StudentUpdateIn,
    tasks: BackgroundTasks,
    admin: Admin = Depends(current_admin),
    db: Session = Depends(get_db),
):
    st = load_student(db, student_id)
    changes = {}
    if body.full_name is not None:
        name = clean_name(body.full_name)
        if name != st.full_name:
            changes['full_name'] = [st.full_name, name]
            st.full_name = name
    new_email = require_email(body.email) if body.email is not None else None
    new_phone = require_phone(body.phone) if body.phone is not None else None
    ensure_unique(
        db,
        new_email if new_email and new_email != st.email else None,
        new_phone if new_phone and new_phone != st.phone else None,
        exclude_id=st.id,
    )
    token = None
    if new_email and new_email != st.email:
        changes['email'] = [st.email, new_email]
        st.email = new_email
        st.email_verified_at = None
        token = issue_email_token(db, st, 'verify')
    if new_phone and new_phone != st.phone:
        changes['phone'] = [st.phone, new_phone]
        st.phone = new_phone
    if changes:
        audit(db, admin, 'student.update', st, changes=changes)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, 'Email hoặc số điện thoại đã được dùng.', 'email')
    if token:
        tasks.add_task(mailer.send, emails.verify_email(st.email, st.full_name, token))
    return student_row(load_student(db, st.id))


@router.post('/students/{student_id}/lock', response_model=StudentRow)
def lock_student(student_id: int, admin: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    st = load_student(db, student_id)
    if st.status != 'locked':
        st.status = 'locked'
        end_all_student_sessions(db, st.id)
        audit(db, admin, 'student.lock', st)
        db.commit()
    return student_row(load_student(db, st.id))


@router.post('/students/{student_id}/unlock', response_model=StudentRow)
def unlock_student(student_id: int, admin: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    st = load_student(db, student_id)
    if st.status != 'active':
        st.status = 'active'
        clear_attempts(db, 'student', st.email)
        clear_attempts(db, 'student', st.phone)
        audit(db, admin, 'student.unlock', st)
        db.commit()
    return student_row(load_student(db, st.id))


@router.post('/students/{student_id}/send-reset', status_code=204)
def send_reset(
    student_id: int, tasks: BackgroundTasks, admin: Admin = Depends(current_admin), db: Session = Depends(get_db)
):
    st = load_student(db, student_id)
    token = issue_email_token(db, st, 'reset')
    audit(db, admin, 'student.send_reset', st)
    db.commit()
    tasks.add_task(mailer.send, emails.reset_password(st.email, st.full_name, token))
    return Response(status_code=204)


@router.post('/students/{student_id}/verify-email', response_model=StudentRow)
def mark_verified(student_id: int, admin: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    st = load_student(db, student_id)
    if not st.email_verified_at:
        st.email_verified_at = func.now()
        audit(db, admin, 'student.verify_email', st)
        db.commit()
    return student_row(load_student(db, st.id))


@router.put('/students/{student_id}/courses/{code}', response_model=StudentRow)
def grant_course(
    student_id: int, code: str, body: GrantIn, admin: Admin = Depends(current_admin), db: Session = Depends(get_db)
):
    st = load_student(db, student_id)
    course = get_course(db, code)
    expires = end_of_day_vn(body.expires_at) if body.expires_at else None
    enr = db.scalar(select(Enrollment).where(Enrollment.student_id == st.id, Enrollment.course_id == course.id))
    if enr:
        enr.expires_at = expires
        enr.granted_by = admin.id
    else:
        db.add(Enrollment(student_id=st.id, course_id=course.id, expires_at=expires, granted_by=admin.id))
    audit(db, admin, 'course.grant', st, course=course.title, expires_at=body.expires_at.isoformat() if body.expires_at else None)
    db.commit()
    return student_row(load_student(db, st.id))


@router.delete('/students/{student_id}/courses/{code}', response_model=StudentRow)
def revoke_course(student_id: int, code: str, admin: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    st = load_student(db, student_id)
    course = get_course(db, code)
    deleted = db.execute(
        delete(Enrollment).where(Enrollment.student_id == st.id, Enrollment.course_id == course.id)
    ).rowcount
    if deleted:
        audit(db, admin, 'course.revoke', st, course=course.title)
        db.commit()
    return student_row(load_student(db, st.id))


@router.delete('/students/{student_id}', status_code=204)
def delete_student(student_id: int, admin: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    st = load_student(db, student_id)
    audit(
        db, admin, 'student.delete',
        _target_type='student', _target_id=st.id,
        student=f'{st.full_name} <{st.email}>', phone=st.phone,
    )
    db.delete(st)
    db.commit()
    return Response(status_code=204)


# ---------- Đăng ký tư vấn ----------

@router.get('/consultations', response_model=ConsultationPage)
def list_consultations(
    status: str | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    _: Admin = Depends(current_admin),
    db: Session = Depends(get_db),
):
    query = select(Consultation)
    if status in ('new', 'contacted', 'done'):
        query = query.where(Consultation.status == status)
    total = db.scalar(select(func.count()).select_from(query.subquery()))
    items = db.scalars(
        query.order_by(Consultation.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return ConsultationPage(
        items=[ConsultationOut.model_validate(c, from_attributes=True) for c in items],
        total=total, page=page, page_size=page_size,
    )


@router.patch('/consultations/{cid}', response_model=ConsultationOut)
def update_consultation(
    cid: int, body: ConsultationUpdateIn, admin: Admin = Depends(current_admin), db: Session = Depends(get_db)
):
    c = db.get(Consultation, cid)
    if not c:
        raise ApiError(404, 'Không tìm thấy đăng ký tư vấn.')
    if c.status != body.status:
        audit(
            db, admin, 'consultation.update',
            _target_type='consultation', _target_id=c.id,
            name=c.full_name, phone=c.phone, status=[c.status, body.status],
        )
        c.status = body.status
        db.commit()
    return ConsultationOut.model_validate(c, from_attributes=True)


# ---------- Nhật ký ----------

@router.get('/audit', response_model=AuditPage)
def audit_log(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    _: Admin = Depends(current_admin),
    db: Session = Depends(get_db),
):
    total = db.scalar(select(func.count()).select_from(AuditLog))
    rows = db.execute(
        select(AuditLog, Admin.username)
        .outerjoin(Admin, Admin.id == AuditLog.admin_id)
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    items = []
    for a, u in rows:
        d = a.detail or {}
        label = (
            d.get('student')
            or (f"{d.get('name')} ({d.get('phone')})" if d.get('name') else None)
            or (f"{d['title']} · {d.get('course', '')}" if d.get('title') else None)
            or d.get('course')
        )
        items.append(
            AuditOut(
                id=a.id, action=a.action, admin_username=u, target_type=a.target_type,
                target_id=a.target_id, target_label=label, detail=a.detail, created_at=a.created_at,
            )
        )
    return AuditPage(items=items, total=total, page=page, page_size=page_size)

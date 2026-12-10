"""API tài khoản học viên: đăng ký, đăng nhập, xác thực email, quên / đổi mật khẩu."""
from datetime import datetime, timedelta

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response
from pydantic import BaseModel
from sqlalchemy import func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import emails, mailer, sheets
from ..auth import (
    STUDENT_COOKIE,
    clear_attempts,
    client_ip,
    count_attempts,
    current_student,
    end_all_student_sessions,
    end_session,
    now,
    rate_limit,
    record_attempt,
    start_student_session,
)
from ..config import get_settings
from ..db import get_db
from ..errors import ApiError
from ..models import Course, EmailToken, Enrollment, Student
from ..security import hash_password, needs_rehash, new_token, token_hash, verify_password
from ..validators import (
    check_password,
    clean_name,
    looks_like_email,
    normalize_email,
    normalize_phone,
    require_email,
    require_phone,
)

router = APIRouter(prefix='/api/auth', tags=['auth'])

LOGIN_WINDOW = timedelta(minutes=15)
LOGIN_LIMIT_ID = 5  # sai 5 lần / tài khoản / 15 phút
LOGIN_LIMIT_IP = 30  # sai 30 lần / IP / 15 phút
HOUR = timedelta(hours=1)
# Băm sẵn để so sánh khi không tìm thấy tài khoản → thời gian phản hồi như nhau
_DUMMY_HASH = hash_password('khong-co-tai-khoan-nay')


# ---------- Schema ----------

class RegisterIn(BaseModel):
    full_name: str
    email: str
    phone: str
    password: str


class LoginIn(BaseModel):
    identifier: str
    password: str


class TokenIn(BaseModel):
    token: str


class EmailIn(BaseModel):
    email: str


class ResetIn(BaseModel):
    token: str
    password: str


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str


class CourseOut(BaseModel):
    code: str
    title: str
    expires_at: datetime | None


class MeOut(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str
    email_verified: bool
    created_at: datetime
    courses: list[CourseOut]


def me_out(db: Session, student: Student) -> MeOut:
    rows = db.execute(
        select(Course.code, Course.title, Enrollment.expires_at)
        .join(Enrollment, Enrollment.course_id == Course.id)
        .where(
            Enrollment.student_id == student.id,
            or_(Enrollment.expires_at.is_(None), Enrollment.expires_at > func.now()),
        )
        .order_by(Course.sort_order)
    ).all()
    return MeOut(
        id=student.id,
        full_name=student.full_name,
        email=student.email,
        phone=student.phone,
        email_verified=student.email_verified_at is not None,
        created_at=student.created_at,
        courses=[CourseOut(code=c, title=t, expires_at=e) for c, t, e in rows],
    )


# ---------- Token email ----------

def issue_email_token(db: Session, student: Student, purpose: str, life: timedelta | None = None) -> str:
    s = get_settings()
    if life is None:
        life = timedelta(hours=s.verify_token_hours) if purpose == 'verify' else timedelta(minutes=s.reset_token_minutes)
    token = new_token()
    db.add(EmailToken(student_id=student.id, purpose=purpose, token_hash=token_hash(token), expires_at=now() + life))
    return token


def tokens_sent_recently(db: Session, student_id: int, purpose: str) -> int:
    return db.scalar(
        select(func.count())
        .select_from(EmailToken)
        .where(
            EmailToken.student_id == student_id,
            EmailToken.purpose == purpose,
            EmailToken.created_at > now() - HOUR,
        )
    )


def consume_token(db: Session, token: str, purpose: str) -> Student:
    row = db.scalar(
        select(EmailToken)
        .where(
            EmailToken.token_hash == token_hash(token or ''),
            EmailToken.purpose == purpose,
            EmailToken.used_at.is_(None),
            EmailToken.expires_at > func.now(),
        )
        .with_for_update()
    )
    if not row:
        raise ApiError(400, 'Link không hợp lệ hoặc đã hết hạn. Anh chị yêu cầu gửi lại link mới nhé.')
    # Dùng xong thì vô hiệu mọi link cùng loại còn lại của học viên này
    db.execute(
        update(EmailToken)
        .where(EmailToken.student_id == row.student_id, EmailToken.purpose == purpose, EmailToken.used_at.is_(None))
        .values(used_at=func.now())
    )
    return db.get(Student, row.student_id)


# ---------- Endpoint ----------

@router.post('/register', status_code=201, response_model=MeOut)
def register(body: RegisterIn, request: Request, response: Response, tasks: BackgroundTasks, db: Session = Depends(get_db)):
    ip = client_ip(request) or 'unknown'
    rate_limit(db, 'register', ip, 10, HOUR, 'Đăng ký quá nhiều lần. Anh chị thử lại sau ít phút.')
    name = clean_name(body.full_name)
    phone = require_phone(body.phone)
    email = require_email(body.email)
    check_password(body.password, email=email, phone=phone)

    if db.scalar(select(Student.id).where(Student.email == email)):
        raise ApiError(409, 'Email này đã được đăng ký. Anh chị đăng nhập hoặc dùng "Quên mật khẩu".', 'email')
    if db.scalar(select(Student.id).where(Student.phone == phone)):
        raise ApiError(409, 'Số điện thoại này đã được đăng ký.', 'phone')

    student = Student(full_name=name, email=email, phone=phone, password_hash=hash_password(body.password))
    db.add(student)
    record_attempt(db, 'register', ip, client_ip(request))
    try:
        db.flush()
    except IntegrityError:  # hai người đăng ký cùng lúc
        db.rollback()
        raise ApiError(409, 'Email hoặc số điện thoại đã được đăng ký.', 'email')
    token = issue_email_token(db, student, 'verify')
    start_student_session(db, student, request, response)
    db.commit()
    tasks.add_task(mailer.send, emails.verify_email(email, name, token))
    tasks.add_task(sheets.push_student, student, 'Tự đăng ký trên web')
    return me_out(db, student)


@router.post('/login', response_model=MeOut)
def login(body: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    ip = client_ip(request)
    ident_raw = (body.identifier or '').strip()
    if looks_like_email(ident_raw):
        ident = normalize_email(ident_raw) or ident_raw.lower()
        where = Student.email == ident
    else:
        ident = normalize_phone(ident_raw) or ident_raw
        where = Student.phone == ident

    too_many = 'Đăng nhập sai quá nhiều lần. Anh chị thử lại sau 15 phút hoặc dùng "Quên mật khẩu".'
    rate_limit(db, 'student', ident, LOGIN_LIMIT_ID, LOGIN_WINDOW, too_many)
    if ip:
        rate_limit(db, 'student-ip', ip, LOGIN_LIMIT_IP, LOGIN_WINDOW, too_many)

    student = db.scalar(select(Student).where(where))
    ok = verify_password(student.password_hash if student else _DUMMY_HASH, body.password or '')
    if not student or not ok:
        record_attempt(db, 'student', ident, ip)
        if ip:
            record_attempt(db, 'student-ip', ip, ip)
        db.commit()
        raise ApiError(401, 'Sai email/số điện thoại hoặc mật khẩu.')
    if student.status != 'active':
        raise ApiError(403, 'Tài khoản đang bị khóa. Anh chị nhắn Zalo 097 3987939 để được hỗ trợ.')

    if needs_rehash(student.password_hash):
        student.password_hash = hash_password(body.password)
    clear_attempts(db, 'student', ident)
    student.last_login_at = func.now()
    start_student_session(db, student, request, response)
    db.commit()
    db.refresh(student)
    return me_out(db, student)


@router.post('/logout', status_code=204)
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    end_session(db, request, response)
    db.commit()
    response.status_code = 204
    return response


@router.get('/me', response_model=MeOut)
def me(student: Student = Depends(current_student), db: Session = Depends(get_db)):
    return me_out(db, student)


@router.post('/resend-verification', status_code=204)
def resend_verification(tasks: BackgroundTasks, student: Student = Depends(current_student), db: Session = Depends(get_db)):
    if student.email_verified_at:
        return Response(status_code=204)
    if tokens_sent_recently(db, student.id, 'verify') >= 3:
        raise ApiError(429, 'Đã gửi nhiều email xác nhận. Anh chị kiểm tra hộp thư (cả mục Spam) hoặc thử lại sau 1 giờ.')
    token = issue_email_token(db, student, 'verify')
    db.commit()
    tasks.add_task(mailer.send, emails.verify_email(student.email, student.full_name, token))
    return Response(status_code=204)


@router.post('/verify-email')
def verify_email(body: TokenIn, db: Session = Depends(get_db)):
    student = consume_token(db, body.token, 'verify')
    if not student.email_verified_at:
        student.email_verified_at = func.now()
    db.commit()
    return {'ok': True}


@router.post('/forgot-password', status_code=202)
def forgot_password(body: EmailIn, request: Request, tasks: BackgroundTasks, db: Session = Depends(get_db)):
    email = require_email(body.email)
    ip = client_ip(request) or 'unknown'
    rate_limit(db, 'forgot-ip', ip, 10, HOUR, 'Yêu cầu quá nhiều lần. Anh chị thử lại sau ít phút.')
    record_attempt(db, 'forgot-ip', ip, client_ip(request))
    student = db.scalar(select(Student).where(Student.email == email))
    # Luôn trả cùng một câu trả lời → không lộ email nào đã đăng ký
    if student and student.status == 'active' and tokens_sent_recently(db, student.id, 'reset') < 3:
        token = issue_email_token(db, student, 'reset')
        tasks.add_task(mailer.send, emails.reset_password(student.email, student.full_name, token))
    db.commit()
    return {'detail': 'Nếu email có trong hệ thống, bạn sẽ nhận được link đặt lại mật khẩu trong vài phút.'}


@router.post('/reset-password', status_code=204)
def reset_password(body: ResetIn, response: Response, tasks: BackgroundTasks, db: Session = Depends(get_db)):
    # Kiểm tra mật khẩu trước để không "đốt" link khi mật khẩu bị từ chối
    pending = db.scalar(
        select(Student)
        .join(EmailToken, EmailToken.student_id == Student.id)
        .where(EmailToken.token_hash == token_hash(body.token or ''), EmailToken.purpose == 'reset')
    )
    if pending:
        check_password(body.password, email=pending.email, phone=pending.phone)
    student = consume_token(db, body.token, 'reset')
    student.password_hash = hash_password(body.password)
    if not student.email_verified_at:  # đã chứng minh sở hữu email
        student.email_verified_at = func.now()
    end_all_student_sessions(db, student.id)
    clear_attempts(db, 'student', student.email)
    clear_attempts(db, 'student', student.phone)
    db.commit()
    response.delete_cookie(STUDENT_COOKIE, path='/api')
    tasks.add_task(mailer.send, emails.password_changed(student.email, student.full_name))
    response.status_code = 204
    return response


@router.post('/change-password', status_code=204)
def change_password(
    body: ChangePasswordIn,
    request: Request,
    tasks: BackgroundTasks,
    student: Student = Depends(current_student),
    db: Session = Depends(get_db),
):
    if count_attempts(db, 'change-pw', str(student.id), LOGIN_WINDOW) >= LOGIN_LIMIT_ID:
        raise ApiError(429, 'Nhập sai quá nhiều lần. Anh chị thử lại sau 15 phút.')
    if not verify_password(student.password_hash, body.current_password or ''):
        record_attempt(db, 'change-pw', str(student.id), client_ip(request))
        db.commit()
        raise ApiError(400, 'Mật khẩu hiện tại không đúng.', 'current_password')
    check_password(body.new_password, 'new_password', email=student.email, phone=student.phone)
    student.password_hash = hash_password(body.new_password)
    end_all_student_sessions(db, student.id, keep_token=request.cookies.get(STUDENT_COOKIE))
    db.commit()
    tasks.add_task(mailer.send, emails.password_changed(student.email, student.full_name))
    return Response(status_code=204)

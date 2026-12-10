"""Tài liệu học tập cho học viên: chỉ mở khi đã đăng nhập, đã xác nhận email và được gán khóa còn hạn."""
from datetime import datetime, timezone
from urllib.parse import quote

from fastapi import APIRouter, Depends, Request
from fastapi.responses import PlainTextResponse, RedirectResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..auth import _student_from_cookie
from ..db import get_db
from ..errors import ApiError
from ..materials import serve_material, serve_page_html, to_public
from ..models import Course, Enrollment, Material, Student

router = APIRouter(prefix='/api/learning', tags=['learning'])


def check_access(db: Session, student: Student | None, course: Course) -> None:
    if student is None:
        raise ApiError(401, 'Anh chị cần đăng nhập học viên để mở tài liệu.')
    if student.email_verified_at is None:
        raise ApiError(403, 'Anh chị cần xác nhận email trước khi mở tài liệu. Kiểm tra hộp thư (cả mục Spam).', code='unverified')
    enr = db.scalar(select(Enrollment).where(Enrollment.student_id == student.id, Enrollment.course_id == course.id))
    if enr is None:
        raise ApiError(403, f'Tài khoản chưa được cấp quyền khóa {course.title}. Anh chị nhắn Zalo 097 3987939 để thầy cấp quyền.', code='not_enrolled')
    active = db.scalar(
        select(Enrollment.id).where(
            Enrollment.id == enr.id,
            or_(Enrollment.expires_at.is_(None), Enrollment.expires_at > func.now()),
        )
    )
    if not active:
        raise ApiError(403, f'Quyền học khóa {course.title} đã hết hạn. Anh chị nhắn Zalo 097 3987939 để gia hạn.', code='expired')


def get_course(db: Session, code: str) -> Course:
    course = db.scalar(select(Course).where(Course.code == code))
    if not course:
        raise ApiError(404, 'Không tìm thấy khóa học.')
    return course


def published(db: Session, course: Course) -> list[Material]:
    return db.scalars(
        select(Material)
        .where(Material.course_id == course.id, Material.published.is_(True))
        .order_by(Material.sort_order, Material.id)
    ).all()


@router.get('')
def catalog(request: Request, db: Session = Depends(get_db)):
    """Trang chọn khóa: mọi khóa học + trạng thái của học viên đang đăng nhập."""
    student = _student_from_cookie(request, db)
    if student is None:
        raise ApiError(401, 'Anh chị cần đăng nhập học viên.')
    rows = db.execute(
        select(Course, Enrollment.expires_at, Enrollment.id)
        .outerjoin(Enrollment, (Enrollment.course_id == Course.id) & (Enrollment.student_id == student.id))
        .order_by(Course.sort_order, Course.id)
    ).all()
    counts = dict(
        db.execute(
            select(Material.course_id, func.count())
            .where(Material.published.is_(True))
            .group_by(Material.course_id)
        ).all()
    )
    now = datetime.now(timezone.utc)
    out = []
    for course, expires_at, enr_id in rows:
        enrolled = enr_id is not None
        active = enrolled and (expires_at is None or expires_at > now)
        out.append({
            'code': course.code,
            'title': course.title,
            'description': course.description,
            'enrolled': enrolled,
            'active': active,
            'expires_at': expires_at,
            'materials': counts.get(course.id, 0),
        })
    return {'email_verified': student.email_verified_at is not None, 'courses': out}


@router.get('/{code}')
def course_materials(code: str, request: Request, db: Session = Depends(get_db)):
    course = get_course(db, code)
    check_access(db, _student_from_cookie(request, db), course)
    return {
        'course': {'code': course.code, 'title': course.title},
        'materials': [to_public(m) for m in published(db, course)],
    }


@router.get('/{code}/export.txt')
def export_txt(code: str, request: Request, db: Session = Depends(get_db)):
    course = get_course(db, code)
    check_access(db, _student_from_cookie(request, db), course)
    lines = [f'BÀI TẬP {course.title.upper()}', 'Tin học Thức Nguyễn Edu', '']
    letters = 'ABCDEF'
    for m in published(db, course):
        if m.kind == 'quiz':
            lines += [m.title.upper(), '']
            for i, q in enumerate(m.body['questions'], 1):
                lines.append(f"{i}. {q['q']}")
                lines += [f'   {letters[j]}. {o}' for j, o in enumerate(q['options'])]
                lines.append('')
            lines.append('Đáp án: ' + ', '.join(f"{i}{letters[q['answer']]}" for i, q in enumerate(m.body['questions'], 1)))
            lines.append('')
        elif m.kind == 'practice':
            b = m.body
            lines += [m.title.upper(), b['instructions'], '']
            lines += [f"{r['cell']}\t{r['name']}\t{r['amount']:,}".replace(',', '.') for r in b['rows']]
            lines.append('Yêu cầu: tính tổng, trung bình và khoản lớn nhất.')
            lines.append('')
        else:
            continue
        guide = m.body.get('guide') or []
        if guide:
            lines.append('Thực hành thêm:')
            lines += [f'- {g}' for g in guide]
            lines.append('')
    name = f'bai-tap-{course.code}.txt'
    return PlainTextResponse(
        '\r\n'.join(lines),
        headers={'Content-Disposition': f"attachment; filename*=UTF-8''{quote(name)}", 'Cache-Control': 'private, no-store'},
    )


def _material_for_student(material_id: int, request: Request, db: Session) -> Material:
    m = db.get(Material, material_id)
    if not m or not m.published:
        raise ApiError(404, 'Không tìm thấy tài liệu.')
    check_access(db, _student_from_cookie(request, db), db.get(Course, m.course_id))
    return m


@router.get('/materials/{material_id}/view')
def view_page(material_id: int, request: Request, embed: bool = False, db: Session = Depends(get_db)):
    try:
        m = _material_for_student(material_id, request, db)
    except ApiError as e:
        if e.status in (401, 403):  # mở trực tiếp trên trình duyệt → đưa về trang học viên
            return RedirectResponse(f'/hoc-vien?next={quote(request.url.path)}', status_code=303)
        raise
    if m.kind == 'page':
        return serve_page_html(m, embed=embed)
    return serve_material(m, inline_page=True)


@router.get('/materials/{material_id}/download')
def download(material_id: int, request: Request, db: Session = Depends(get_db)):
    m = _material_for_student(material_id, request, db)
    return serve_material(m, inline_page=False)

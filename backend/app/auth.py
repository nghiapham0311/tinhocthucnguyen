"""Phiên đăng nhập bằng cookie, giới hạn số lần thử, kiểm tra nguồn gửi request."""
from datetime import datetime, timedelta, timezone

from fastapi import Depends, Request, Response
from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session

from .config import get_settings
from .db import get_db
from .errors import ApiError
from .models import Admin, AuthSession, LoginAttempt, Student
from .security import new_token, token_hash

import re

UPLOAD_PATH = re.compile(r'^/api/admin/(courses/[\w-]+/materials/upload|materials/\d+/replace-file)$')
STUDENT_COOKIE = 'tn_session'
ADMIN_COOKIE = 'tn_admin'
ADMIN_SESSION = timedelta(hours=8)
COOKIE_PATH = '/api'
TOUCH_EVERY = timedelta(minutes=10)


def now() -> datetime:
    return datetime.now(timezone.utc)


def client_ip(request: Request) -> str | None:
    # Đi qua Cloudflare tunnel: IP thật nằm ở CF-Connecting-IP
    ip = request.headers.get('cf-connecting-ip') or (request.client.host if request.client else None)
    return ip if ip and ip != 'testclient' else None


# ---------- Phiên học viên ----------

def start_student_session(db: Session, student: Student, request: Request, response: Response) -> None:
    s = get_settings()
    token = new_token()
    expires = now() + timedelta(days=s.student_session_days)
    db.add(
        AuthSession(
            token_hash=token_hash(token),
            student_id=student.id,
            expires_at=expires,
            ip=client_ip(request),
            user_agent=(request.headers.get('user-agent') or '')[:300] or None,
        )
    )
    response.set_cookie(
        STUDENT_COOKIE,
        token,
        max_age=s.student_session_days * 86400,
        path=COOKIE_PATH,
        httponly=True,
        secure=s.secure_cookies,
        samesite='lax',
    )


def end_session(db: Session, request: Request, response: Response) -> None:
    token = request.cookies.get(STUDENT_COOKIE)
    if token:
        db.execute(delete(AuthSession).where(AuthSession.token_hash == token_hash(token)))
    response.delete_cookie(STUDENT_COOKIE, path=COOKIE_PATH)


def end_all_student_sessions(db: Session, student_id: int, keep_token: str | None = None) -> None:
    q = delete(AuthSession).where(AuthSession.student_id == student_id)
    if keep_token:
        q = q.where(AuthSession.token_hash != token_hash(keep_token))
    db.execute(q)


def _student_from_cookie(request: Request, db: Session) -> Student | None:
    token = request.cookies.get(STUDENT_COOKIE)
    if not token:
        return None
    row = db.execute(
        select(AuthSession, Student)
        .join(Student, Student.id == AuthSession.student_id)
        .where(AuthSession.token_hash == token_hash(token), AuthSession.expires_at > func.now())
    ).first()
    if not row:
        return None
    sess, student = row
    if student.status != 'active':
        return None
    if now() - sess.last_seen_at > TOUCH_EVERY:
        db.execute(update(AuthSession).where(AuthSession.id == sess.id).values(last_seen_at=func.now()))
        db.commit()
    return student


def current_student(request: Request, db: Session = Depends(get_db)) -> Student:
    student = _student_from_cookie(request, db)
    if not student:
        raise ApiError(401, 'Anh chị cần đăng nhập.')
    return student


# ---------- Phiên admin (cookie riêng, 8 giờ) ----------

def start_admin_session(db: Session, admin: Admin, request: Request, response: Response) -> None:
    token = new_token()
    db.add(
        AuthSession(
            token_hash=token_hash(token),
            admin_id=admin.id,
            expires_at=now() + ADMIN_SESSION,
            ip=client_ip(request),
            user_agent=(request.headers.get('user-agent') or '')[:300] or None,
        )
    )
    response.set_cookie(
        ADMIN_COOKIE,
        token,
        max_age=int(ADMIN_SESSION.total_seconds()),
        path=COOKIE_PATH,
        httponly=True,
        secure=get_settings().secure_cookies,
        samesite='strict',
    )


def end_admin_session(db: Session, request: Request, response: Response) -> None:
    token = request.cookies.get(ADMIN_COOKIE)
    if token:
        db.execute(delete(AuthSession).where(AuthSession.token_hash == token_hash(token)))
    response.delete_cookie(ADMIN_COOKIE, path=COOKIE_PATH)


def current_admin(request: Request, db: Session = Depends(get_db)) -> Admin:
    token = request.cookies.get(ADMIN_COOKIE)
    row = None
    if token:
        row = db.execute(
            select(AuthSession, Admin)
            .join(Admin, Admin.id == AuthSession.admin_id)
            .where(AuthSession.token_hash == token_hash(token), AuthSession.expires_at > func.now())
        ).first()
    if not row:
        raise ApiError(401, 'Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.')
    sess, admin = row
    if now() - sess.last_seen_at > TOUCH_EVERY:
        db.execute(update(AuthSession).where(AuthSession.id == sess.id).values(last_seen_at=func.now()))
        db.commit()
    return admin


# ---------- Giới hạn số lần thử ----------

def count_attempts(db: Session, scope: str, identifier: str, window: timedelta) -> int:
    return db.scalar(
        select(func.count())
        .select_from(LoginAttempt)
        .where(
            LoginAttempt.scope == scope,
            LoginAttempt.identifier == identifier,
            LoginAttempt.created_at > now() - window,
        )
    )


def record_attempt(db: Session, scope: str, identifier: str, ip: str | None) -> None:
    db.add(LoginAttempt(scope=scope, identifier=identifier, ip=ip))


def clear_attempts(db: Session, scope: str, identifier: str) -> None:
    db.execute(delete(LoginAttempt).where(LoginAttempt.scope == scope, LoginAttempt.identifier == identifier))


def rate_limit(db: Session, scope: str, identifier: str, limit: int, window: timedelta, message: str) -> None:
    if count_attempts(db, scope, identifier, window) >= limit:
        raise ApiError(429, message)


# ---------- Chống gửi request giả mạo từ trang khác ----------

def check_same_origin(request: Request) -> str | None:
    """Trả lỗi (chuỗi) nếu request thay đổi dữ liệu không đến từ chính website."""
    if request.method in ('GET', 'HEAD', 'OPTIONS'):
        return None
    ctype = request.headers.get('content-type', '').split(';')[0].strip().lower()
    origin = request.headers.get('origin')
    if ctype == 'multipart/form-data' and UPLOAD_PATH.match(request.url.path):
        # Tải tệp (admin): form không gửi được JSON → bắt buộc có Origin của chính website
        if not origin:
            return 'Yêu cầu không hợp lệ.'
    elif ctype != 'application/json':
        return 'Yêu cầu không hợp lệ.'
    if origin:
        host = request.headers.get('host', '')
        allowed = {get_settings().public_origin.rstrip('/'), f'http://{host}', f'https://{host}'}
        if origin.rstrip('/') not in allowed:
            return 'Yêu cầu không hợp lệ.'
    return None


def purge_expired(db: Session) -> None:
    """Dọn phiên / token / lần thử đã hết hạn (chạy định kỳ)."""
    from .models import EmailToken

    db.execute(delete(AuthSession).where(AuthSession.expires_at < func.now()))
    db.execute(delete(EmailToken).where(EmailToken.expires_at < func.now() - timedelta(days=7)))
    db.execute(delete(LoginAttempt).where(LoginAttempt.created_at < func.now() - timedelta(days=2)))
    db.commit()

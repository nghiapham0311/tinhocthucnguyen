"""Chuẩn hóa và kiểm tra dữ liệu học viên nhập vào."""
import re
import unicodedata

from .errors import ApiError

EMAIL_RE = re.compile(r'^[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}$')
# Di động Việt Nam: 10 số, đầu 03/05/07/08/09
PHONE_RE = re.compile(r'^0[35789]\d{8}$')


def normalize_email(value: str) -> str | None:
    email = (value or '').strip().lower()
    if len(email) > 254 or not EMAIL_RE.match(email) or '..' in email:
        return None
    return email


def normalize_phone(value: str) -> str | None:
    """'+84 912.345.678' / '84912345678' / '0912 345 678' → '0912345678'."""
    raw = (value or '').strip()
    if not re.fullmatch(r'[0-9+ .\-()]{9,20}', raw):
        return None
    digits = re.sub(r'\D', '', raw)
    if digits.startswith('84') and len(digits) == 11:
        digits = '0' + digits[2:]
    return digits if PHONE_RE.match(digits) else None


def looks_like_email(identifier: str) -> bool:
    return '@' in (identifier or '')


def clean_name(value: str) -> str:
    name = ' '.join(unicodedata.normalize('NFC', value or '').split())
    if not 2 <= len(name) <= 120:
        raise ApiError(422, 'Họ tên cần từ 2 đến 120 ký tự.', 'full_name')
    return name


def require_email(value: str, field: str = 'email') -> str:
    email = normalize_email(value)
    if not email:
        raise ApiError(422, 'Email chưa đúng định dạng.', field)
    return email


def require_phone(value: str, field: str = 'phone') -> str:
    phone = normalize_phone(value)
    if not phone:
        raise ApiError(422, 'Số điện thoại di động chưa hợp lệ (10 số, ví dụ 0912 345 678).', field)
    return phone


def check_password(password: str, field: str = 'password', *, email: str = '', phone: str = '') -> None:
    if not 8 <= len(password or '') <= 128:
        raise ApiError(422, 'Mật khẩu cần từ 8 đến 128 ký tự.', field)
    lowered = password.lower()
    if len(set(password)) < 4 or lowered in {email.lower(), phone} or (phone and phone in password):
        raise ApiError(422, 'Mật khẩu quá dễ đoán. Anh chị chọn mật khẩu khác nhé.', field)

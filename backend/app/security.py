import hashlib
import secrets

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

# Tham số vừa phải cho VPS 2GB: ~50ms mỗi lần băm, 32MB RAM.
_hasher = PasswordHasher(time_cost=3, memory_cost=32 * 1024, parallelism=2)


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerificationError, InvalidHashError):
        return False


def needs_rehash(password_hash: str) -> bool:
    return _hasher.check_needs_rehash(password_hash)


def new_token() -> str:
    """Token ngẫu nhiên gửi cho người dùng (cookie phiên, link email)."""
    return secrets.token_urlsafe(32)


def token_hash(token: str) -> str:
    """Chỉ lưu bản băm của token trong database."""
    return hashlib.sha256(token.encode()).hexdigest()

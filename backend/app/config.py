"""Cấu hình đọc từ biến môi trường. Mật khẩu đọc từ file (Docker secrets), không để trong code."""
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


def _read_secret(path: str | None) -> str | None:
    if not path:
        return None
    p = Path(path)
    return p.read_text(encoding='utf-8').strip() if p.is_file() else None


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix='', extra='ignore')

    db_host: str = 'postgres'
    db_port: int = 5432
    db_name: str = 'tinhoc'
    db_user: str = 'tinhoc'
    db_password: str | None = None
    db_password_file: str | None = '/run/secrets/db_password'
    # Có DATABASE_URL thì dùng luôn (chạy test)
    database_url: str | None = None

    # Tài khoản admin đầu tiên: chỉ tạo khi chưa có admin này, không ghi đè mật khẩu đã đổi
    admin_username: str = 'thucnguyenadmin'
    admin_password_file: str | None = '/run/secrets/admin_password'

    # Địa chỉ gốc của website (dùng cho link trong email, cookie Secure, kiểm tra Origin)
    public_origin: str = 'http://localhost:8080'

    # Email: 'brevo' (gửi thật qua Brevo API) | 'console' (ghi ra log, dùng khi phát triển) | 'memory' (test)
    mail_backend: str = 'console'
    brevo_api_key_file: str | None = '/run/secrets/brevo_api_key'
    mail_from_email: str = 'no-reply@example.com'
    mail_from_name: str = 'Tin học Thức Nguyễn Edu'

    # Google Sheets qua Apps Script (để trống URL = tắt)
    sheets_webhook_url: str | None = None
    sheets_webhook_secret_file: str | None = '/run/secrets/sheets_webhook_secret'
    # Tiền tố mã dòng (ví dụ "DEV-" trên máy local) để không trùng mã với VPS khi ghi chung một bảng tính
    sheets_id_prefix: str = ''

    # Tài liệu học tập: thư mục lưu tệp (volume Docker). nginx phục vụ tệp qua X-Accel-Redirect.
    materials_dir: str = '/data/materials'
    content_dir: str = '/app/content'
    accel_redirect: bool = True
    max_upload_mb: int = 50

    # Thời hạn (giờ / phút)
    student_session_days: int = 30
    verify_token_hours: int = 48
    reset_token_minutes: int = 30

    @property
    def sheets_webhook_secret(self) -> str | None:
        return _read_secret(self.sheets_webhook_secret_file)

    @property
    def brevo_api_key(self) -> str | None:
        return _read_secret(self.brevo_api_key_file)

    @property
    def secure_cookies(self) -> bool:
        return self.public_origin.startswith('https://')

    @property
    def sqlalchemy_url(self) -> str:
        if self.database_url:
            return self.database_url
        password = self.db_password or _read_secret(self.db_password_file) or ''
        return (
            f'postgresql+psycopg://{self.db_user}:{password}'
            f'@{self.db_host}:{self.db_port}/{self.db_name}'
        )

    @property
    def admin_password(self) -> str | None:
        return _read_secret(self.admin_password_file)


@lru_cache
def get_settings() -> Settings:
    return Settings()

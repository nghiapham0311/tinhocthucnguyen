"""Dữ liệu ban đầu, chạy mỗi lần container khởi động (an toàn khi chạy lại).

- Khóa học mặc định: thêm nếu chưa có, không sửa khóa đã có.
- Admin đầu tiên: chỉ tạo khi chưa có username này. Không bao giờ ghi đè mật khẩu
  (admin đổi mật khẩu trong trang quản trị thì lần deploy sau vẫn giữ mật khẩu mới).
"""
import logging
import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import get_settings
from .db import SessionLocal
from .models import Admin, Course
from .security import hash_password

log = logging.getLogger('seed')

DEFAULT_COURSES = [
    ('basic', 'CNTT cơ bản', 'Ôn thi chứng chỉ Ứng dụng CNTT cơ bản', 10),
    ('advanced', 'CNTT nâng cao', 'Ôn thi chứng chỉ Ứng dụng CNTT nâng cao', 20),
    ('office', 'Tin học văn phòng', 'Word, Excel, PowerPoint và in ấn cho người đi làm', 30),
]


def seed_courses(db: Session) -> int:
    existing = set(db.scalars(select(Course.code)))
    added = 0
    for code, title, desc, order in DEFAULT_COURSES:
        if code not in existing:
            db.add(Course(code=code, title=title, description=desc, sort_order=order))
            added += 1
    return added


def seed_admin(db: Session, username: str, password: str | None) -> bool:
    if db.scalar(select(Admin.id).where(Admin.username == username)):
        return False
    if not password:
        raise RuntimeError(
            f'Chưa có admin "{username}" và thiếu file mật khẩu admin (ADMIN_PASSWORD_FILE).'
        )
    db.add(Admin(username=username, password_hash=hash_password(password)))
    return True


def install_bundled_pages() -> None:
    """Trang tài liệu có sẵn trong image (content/) → chép vào thư mục tài liệu nếu chưa có."""
    from .materials import install_bundled_page

    try:
        install_bundled_page('cntt-co-ban.html')
    except FileNotFoundError:
        log.warning('không tìm thấy content/cntt-co-ban.html')


def main() -> None:
    logging.basicConfig(level=logging.INFO, format='[seed] %(message)s')
    s = get_settings()
    with SessionLocal() as db:
        courses = seed_courses(db)
        admin = seed_admin(db, s.admin_username, s.admin_password)
        db.commit()
    install_bundled_pages()
    log.info('thêm %d khóa học; %s', courses, f'tạo admin {s.admin_username}' if admin else 'admin đã có')


if __name__ == '__main__':
    try:
        main()
    except RuntimeError as e:
        print(f'[seed] LỖI: {e}', file=sys.stderr)
        sys.exit(1)

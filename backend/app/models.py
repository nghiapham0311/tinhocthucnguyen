"""Bảng dữ liệu. Đổi cấu trúc → tạo migration mới trong alembic/versions."""
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import INET, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def _now():
    return mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class Student(Base):
    __tablename__ = 'students'

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    full_name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(254), unique=True)  # luôn lưu chữ thường
    phone: Mapped[str] = mapped_column(String(15), unique=True)  # chuẩn hóa dạng 0xxxxxxxxx
    password_hash: Mapped[str] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(16), server_default='active')
    email_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = _now()
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    enrollments: Mapped[list['Enrollment']] = relationship(
        back_populates='student', cascade='all, delete-orphan'
    )

    __table_args__ = (
        CheckConstraint("status IN ('active', 'locked')", name='students_status_check'),
        CheckConstraint('email = lower(email)', name='students_email_lower'),
    )


class Course(Base):
    __tablename__ = 'courses'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(32), unique=True)  # basic, advanced, office…
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str | None] = mapped_column(Text)
    sort_order: Mapped[int] = mapped_column(Integer, server_default='0')
    created_at: Mapped[datetime] = _now()


class Enrollment(Base):
    """Học viên được gán khóa học → mở tài liệu của khóa đó."""

    __tablename__ = 'enrollments'

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey('students.id', ondelete='CASCADE'))
    course_id: Mapped[int] = mapped_column(ForeignKey('courses.id', ondelete='CASCADE'))
    granted_by: Mapped[int | None] = mapped_column(ForeignKey('admins.id', ondelete='SET NULL'))
    granted_at: Mapped[datetime] = _now()
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    student: Mapped[Student] = relationship(back_populates='enrollments')
    course: Mapped[Course] = relationship()

    __table_args__ = (UniqueConstraint('student_id', 'course_id', name='enrollments_student_course'),)


class Material(Base):
    """Tài liệu của một khóa: đề trắc nghiệm, bài thực hành, file, đường dẫn."""

    __tablename__ = 'materials'

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    course_id: Mapped[int] = mapped_column(ForeignKey('courses.id', ondelete='CASCADE'), index=True)
    kind: Mapped[str] = mapped_column(String(16))
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text)
    body: Mapped[dict | None] = mapped_column(JSONB)  # nội dung đề / bài thực hành
    file_path: Mapped[str | None] = mapped_column(String(500))  # đường dẫn tương đối trong MATERIALS_DIR
    file_name: Mapped[str | None] = mapped_column(String(255))  # tên gốc khi tải về
    file_size: Mapped[int | None] = mapped_column(BigInteger)
    mime: Mapped[str | None] = mapped_column(String(120))
    url: Mapped[str | None] = mapped_column(String(1000))  # link ngoài (Drive…)
    sort_order: Mapped[int] = mapped_column(Integer, server_default='0')
    published: Mapped[bool] = mapped_column(Boolean, server_default='true')
    created_at: Mapped[datetime] = _now()
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    __table_args__ = (
        CheckConstraint("kind IN ('quiz', 'practice', 'file', 'link', 'page', 'embed')", name='materials_kind_check'),
    )


class Admin(Base):
    __tablename__ = 'admins'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    username: Mapped[str] = mapped_column(String(64), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    password_changed_at: Mapped[datetime] = _now()
    created_at: Mapped[datetime] = _now()
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AuthSession(Base):
    """Phiên đăng nhập (cookie). Chỉ lưu bản băm SHA-256 của token."""

    __tablename__ = 'sessions'

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey('students.id', ondelete='CASCADE'))
    admin_id: Mapped[int | None] = mapped_column(ForeignKey('admins.id', ondelete='CASCADE'))
    created_at: Mapped[datetime] = _now()
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    last_seen_at: Mapped[datetime] = _now()
    ip: Mapped[str | None] = mapped_column(INET)
    user_agent: Mapped[str | None] = mapped_column(String(300))

    __table_args__ = (
        CheckConstraint(
            '(student_id IS NULL) <> (admin_id IS NULL)', name='sessions_one_owner'
        ),
        Index('sessions_student_idx', 'student_id'),
        Index('sessions_admin_idx', 'admin_id'),
    )


class EmailToken(Base):
    """Token gửi qua email: xác thực email hoặc đặt lại mật khẩu. Dùng một lần, có hạn."""

    __tablename__ = 'email_tokens'

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey('students.id', ondelete='CASCADE'), index=True)
    purpose: Mapped[str] = mapped_column(String(16))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = _now()
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    __table_args__ = (
        CheckConstraint("purpose IN ('verify', 'reset')", name='email_tokens_purpose_check'),
    )


class LoginAttempt(Base):
    """Ghi lần đăng nhập sai để tạm khóa khi sai quá nhiều (theo tài khoản và IP)."""

    __tablename__ = 'login_attempts'

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    scope: Mapped[str] = mapped_column(String(16))  # student | admin
    identifier: Mapped[str] = mapped_column(String(254))
    ip: Mapped[str | None] = mapped_column(INET)
    created_at: Mapped[datetime] = _now()

    __table_args__ = (Index('login_attempts_lookup', 'scope', 'identifier', 'created_at'),)


class AuditLog(Base):
    __tablename__ = 'audit_logs'

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    admin_id: Mapped[int | None] = mapped_column(ForeignKey('admins.id', ondelete='SET NULL'))
    action: Mapped[str] = mapped_column(String(64))
    target_type: Mapped[str | None] = mapped_column(String(32))
    target_id: Mapped[int | None] = mapped_column(BigInteger)
    detail: Mapped[dict | None] = mapped_column(JSONB)
    created_at: Mapped[datetime] = _now()

    __table_args__ = (Index('audit_logs_target', 'target_type', 'target_id'),)


class Consultation(Base):
    """Form "Đăng ký tư vấn" trên website."""

    __tablename__ = 'consultations'

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    full_name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(15))
    course: Mapped[str | None] = mapped_column(String(120))
    note: Mapped[str | None] = mapped_column(Text)
    source_page: Mapped[str | None] = mapped_column(String(200))
    status: Mapped[str] = mapped_column(String(16), server_default='new')
    created_at: Mapped[datetime] = _now()

    __table_args__ = (
        CheckConstraint("status IN ('new', 'contacted', 'done')", name='consultations_status_check'),
    )

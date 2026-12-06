import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.main import app
from app.models import Admin, Course, Student
from app.security import hash_password, needs_rehash, new_token, token_hash, verify_password
from app.seed import DEFAULT_COURSES, seed_admin, seed_courses


def test_health_ok():
    with TestClient(app) as client:
        r = client.get('/api/health')
    assert r.status_code == 200
    assert r.json() == {'status': 'ok', 'database': 'ok'}


def test_password_hash_roundtrip():
    h = hash_password('Mat-khau-1')
    assert h.startswith('$argon2id$')
    assert verify_password(h, 'Mat-khau-1')
    assert not verify_password(h, 'mat-khau-1')
    assert not verify_password('khong-phai-hash', 'x')
    assert not needs_rehash(h)


def test_tokens_are_random_and_hashed():
    a, b = new_token(), new_token()
    assert a != b and len(a) >= 40
    assert token_hash(a) == token_hash(a) and len(token_hash(a)) == 64


def test_seed_courses_is_idempotent(db):
    seed_courses(db)
    db.flush()
    assert seed_courses(db) == 0
    codes = set(db.scalars(select(Course.code)))
    assert {c[0] for c in DEFAULT_COURSES} <= codes


def test_seed_admin_creates_once_and_never_overwrites(db):
    assert seed_admin(db, 'admin-test', 'Mat-khau-dau') is True
    db.flush()
    # Lần chạy sau với mật khẩu khác: giữ nguyên mật khẩu đã có
    assert seed_admin(db, 'admin-test', 'Mat-khau-khac') is False
    admin = db.scalar(select(Admin).where(Admin.username == 'admin-test'))
    assert verify_password(admin.password_hash, 'Mat-khau-dau')


def test_seed_admin_requires_password_on_first_run(db):
    with pytest.raises(RuntimeError):
        seed_admin(db, 'admin-thieu-mat-khau', None)


def test_student_constraints(db):
    db.add(Student(full_name='A', email='rang-buoc@example.com', phone='0399999998', password_hash='x'))
    db.flush()
    assert db.scalar(select(func.count()).select_from(Student).where(Student.phone == '0399999998')) == 1
    # Email phải lưu chữ thường
    db.add(Student(full_name='B', email='B@Example.com', phone='0399999997', password_hash='x'))
    with pytest.raises(Exception):
        db.flush()

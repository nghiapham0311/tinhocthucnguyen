import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete

from app import sheets
from app.config import get_settings
from app.db import SessionLocal
from app.main import app
from app.models import Admin, Consultation, LoginAttempt, Student
from app.seed import seed_admin


@pytest.fixture
def sent(monkeypatch, tmp_path):
    calls = []
    secret = tmp_path / 'secret'
    secret.write_text('s' * 40)
    s = get_settings()
    monkeypatch.setattr(s, 'sheets_webhook_url', 'https://script.example/exec')
    monkeypatch.setattr(s, 'sheets_webhook_secret_file', str(secret))
    monkeypatch.setattr(s, 'sheets_id_prefix', '')
    monkeypatch.setattr(sheets, '_post', lambda url, body: calls.append(body) or {'saved': True})
    with SessionLocal() as db:
        for m in (LoginAttempt, Student, Consultation):
            db.execute(delete(m))
        db.execute(delete(Admin).where(Admin.username == 'quantri-sheets'))
        seed_admin(db, 'quantri-sheets', 'MatKhauAdmin-2026')
        db.commit()
    return calls


def test_consultation_pushed_with_schedule_split(sent):
    with TestClient(app) as c:
        r = c.post('/api/consultations', json={
            'full_name': 'Phụ huynh B', 'phone': '+84 912 111 222', 'course': 'Tin học văn phòng · Excel',
            'note': 'Ca tối muốn học: Tối 2-4-6\nĐã có máy tính', 'source_page': '/khoa-hoc/tin-hoc-van-phong'})
    assert r.status_code == 201
    (body,) = sent
    assert body['type'] == 'consultation' and body['id'].startswith('TV-') and body['secret'] == 's' * 40
    assert body['phone'] == '0912111222' and body['schedule'] == 'Tối 2-4-6' and body['note'] == 'Đã có máy tính'


def test_register_and_admin_create_pushed(sent):
    with TestClient(app) as c:
        c.post('/api/auth/register', json={'full_name': 'Học viên C', 'email': 'c@example.com', 'phone': '0911222333', 'password': 'MatKhau123'})
    with TestClient(app) as a:
        a.post('/api/admin/login', json={'username': 'quantri-sheets', 'password': 'MatKhauAdmin-2026'})
        a.post('/api/admin/students', json={'full_name': 'Học viên D', 'email': 'd@example.com', 'phone': '0911222444', 'send_invite': False})
    assert [(b['type'], b['email'], b['source']) for b in sent] == [
        ('student', 'c@example.com', 'Tự đăng ký trên web'),
        ('student', 'd@example.com', 'Admin tạo (quantri-sheets)'),
    ]
    assert all(b['id'].startswith('HV-') for b in sent)


def test_disabled_without_url(monkeypatch):
    monkeypatch.setattr(get_settings(), 'sheets_webhook_url', None)
    monkeypatch.setattr(sheets, '_post', lambda *a: pytest.fail('không được gọi'))
    assert sheets.push({'type': 'student', 'id': 'HV-1'}) is False


def test_rejected_is_not_retried(monkeypatch, tmp_path):
    secret = tmp_path / 's'
    secret.write_text('x' * 40)
    monkeypatch.setattr(get_settings(), 'sheets_webhook_url', 'https://script.example/exec')
    monkeypatch.setattr(get_settings(), 'sheets_webhook_secret_file', str(secret))
    calls = []
    monkeypatch.setattr(sheets, '_post', lambda url, body: calls.append(1) or {'saved': False, 'message': 'forbidden'})
    assert sheets.push({'type': 'student', 'id': 'HV-1'}) is False and len(calls) == 1


def test_id_prefix(monkeypatch, tmp_path):
    secret = tmp_path / 's'
    secret.write_text('x' * 40)
    s = get_settings()
    monkeypatch.setattr(s, 'sheets_webhook_url', 'https://script.example/exec')
    monkeypatch.setattr(s, 'sheets_webhook_secret_file', str(secret))
    monkeypatch.setattr(s, 'sheets_id_prefix', 'DEV-')
    calls = []
    monkeypatch.setattr(sheets, '_post', lambda url, body: calls.append(body) or {'saved': True})
    sheets.push({'type': 'student', 'id': 'HV-1'})
    assert calls[0]['id'] == 'DEV-HV-1'

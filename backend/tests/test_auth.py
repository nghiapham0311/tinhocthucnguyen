import re

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select, update

from app import mailer
from app.db import SessionLocal
from app.main import app
from app.models import AuthSession, EmailToken, LoginAttempt, Student


@pytest.fixture(autouse=True)
def _clean():
    mailer.OUTBOX.clear()
    with SessionLocal() as db:
        db.execute(delete(LoginAttempt))
        db.execute(delete(Student))
        db.commit()
    yield


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def register(client, **over):
    data = {'full_name': 'Nguyễn Văn An', 'email': 'An@Example.com', 'phone': '+84 912 345 678', 'password': 'MatKhau123'}
    data.update(over)
    return client.post('/api/auth/register', json=data)


def link_token(kind: str) -> str:
    mail = mailer.OUTBOX[-1]
    m = re.search(rf'/{kind}\?token=([\w-]+)', mail.text)
    assert m, mail.text
    return m.group(1)


def test_register_normalizes_and_logs_in(client):
    r = register(client)
    assert r.status_code == 201, r.text
    me = r.json()
    assert me['email'] == 'an@example.com' and me['phone'] == '0912345678'
    assert me['email_verified'] is False and me['courses'] == []
    assert client.get('/api/auth/me').status_code == 200
    assert 'tn_session' in r.headers['set-cookie'] and 'HttpOnly' in r.headers['set-cookie']
    assert mailer.OUTBOX[-1].to_email == 'an@example.com'


def test_register_duplicates_and_validation(client):
    register(client)
    with TestClient(app) as other:
        r = register(other, phone='0987654321')
        assert r.status_code == 409 and r.json()['field'] == 'email'
        r = register(other, email='khac@example.com')
        assert r.status_code == 409 and r.json()['field'] == 'phone'
        assert register(other, email='sai-email', phone='0987654321').json()['field'] == 'email'
        assert register(other, email='b@x.vn', phone='012345').json()['field'] == 'phone'
        assert register(other, email='b@x.vn', phone='0987654321', password='ngan').json()['field'] == 'password'
        assert register(other, email='b@x.vn', phone='0987654321', full_name='A').json()['field'] == 'full_name'


def test_login_by_email_or_phone(client):
    register(client)
    client.post('/api/auth/logout', json={})
    assert client.get('/api/auth/me').status_code == 401
    for ident in ['an@example.com', 'AN@EXAMPLE.COM', '0912345678', '0912.345.678', '+84912345678']:
        r = client.post('/api/auth/login', json={'identifier': ident, 'password': 'MatKhau123'})
        assert r.status_code == 200, (ident, r.text)
    r = client.post('/api/auth/login', json={'identifier': 'an@example.com', 'password': 'sai'})
    assert r.status_code == 401 and 'Sai' in r.json()['detail']
    r = client.post('/api/auth/login', json={'identifier': 'khongco@example.com', 'password': 'x'})
    assert r.status_code == 401


def test_login_rate_limit(client):
    register(client)
    for _ in range(5):
        assert client.post('/api/auth/login', json={'identifier': '0912345678', 'password': 'sai'}).status_code == 401
    r = client.post('/api/auth/login', json={'identifier': '0912345678', 'password': 'MatKhau123'})
    assert r.status_code == 429


def test_locked_account_cannot_login(client):
    register(client)
    with SessionLocal() as db:
        db.execute(update(Student).values(status='locked'))
        db.commit()
    assert client.get('/api/auth/me').status_code == 401
    r = client.post('/api/auth/login', json={'identifier': '0912345678', 'password': 'MatKhau123'})
    assert r.status_code == 403


def test_verify_email_flow(client):
    register(client)
    token = link_token('xac-thuc-email')
    assert client.post('/api/auth/verify-email', json={'token': 'sai'}).status_code == 400
    assert client.post('/api/auth/verify-email', json={'token': token}).json() == {'ok': True}
    assert client.get('/api/auth/me').json()['email_verified'] is True
    # Link chỉ dùng một lần
    assert client.post('/api/auth/verify-email', json={'token': token}).status_code == 400


def test_resend_verification_limit(client):
    register(client)  # 1 email
    assert client.post('/api/auth/resend-verification', json={}).status_code == 204
    assert client.post('/api/auth/resend-verification', json={}).status_code == 204
    assert client.post('/api/auth/resend-verification', json={}).status_code == 429
    # Link cũ bị vô hiệu khi một link mới được dùng
    newest = link_token('xac-thuc-email')
    assert client.post('/api/auth/verify-email', json={'token': newest}).status_code == 200


def test_forgot_and_reset_password(client):
    register(client)
    with TestClient(app) as other:  # phiên thứ hai, sẽ bị đăng xuất
        other.post('/api/auth/login', json={'identifier': '0912345678', 'password': 'MatKhau123'})
        assert other.get('/api/auth/me').status_code == 200

        r = client.post('/api/auth/forgot-password', json={'email': 'khongco@example.com'})
        assert r.status_code == 202 and len(mailer.OUTBOX) == 1  # không gửi, câu trả lời như nhau
        r = client.post('/api/auth/forgot-password', json={'email': 'AN@example.com'})
        assert r.status_code == 202
        token = link_token('dat-lai-mat-khau')

        # Mật khẩu yếu: báo lỗi, link vẫn dùng được
        r = client.post('/api/auth/reset-password', json={'token': token, 'password': 'ngan'})
        assert r.status_code == 422
        r = client.post('/api/auth/reset-password', json={'token': token, 'password': 'MatKhauMoi9'})
        assert r.status_code == 204
        assert 'vừa được đổi' in mailer.OUTBOX[-1].subject
        assert client.post('/api/auth/reset-password', json={'token': token, 'password': 'MatKhauMoi9'}).status_code == 400

        assert other.get('/api/auth/me').status_code == 401  # mọi phiên bị đăng xuất
        assert client.get('/api/auth/me').status_code == 401
        assert client.post('/api/auth/login', json={'identifier': 'an@example.com', 'password': 'MatKhau123'}).status_code == 401
        me = client.post('/api/auth/login', json={'identifier': 'an@example.com', 'password': 'MatKhauMoi9'}).json()
        assert me['email_verified'] is True  # đặt lại qua email = đã xác nhận email


def test_reset_token_expired(client):
    register(client)
    client.post('/api/auth/forgot-password', json={'email': 'an@example.com'})
    token = link_token('dat-lai-mat-khau')
    with SessionLocal() as db:
        db.execute(update(EmailToken).values(expires_at=EmailToken.created_at))
        db.commit()
    assert client.post('/api/auth/reset-password', json={'token': token, 'password': 'MatKhauMoi9'}).status_code == 400


def test_change_password_keeps_current_session_only(client):
    register(client)
    with TestClient(app) as other:
        other.post('/api/auth/login', json={'identifier': '0912345678', 'password': 'MatKhau123'})
        r = client.post('/api/auth/change-password', json={'current_password': 'sai', 'new_password': 'MatKhauMoi9'})
        assert r.status_code == 400 and r.json()['field'] == 'current_password'
        r = client.post('/api/auth/change-password', json={'current_password': 'MatKhau123', 'new_password': 'MatKhauMoi9'})
        assert r.status_code == 204
        assert client.get('/api/auth/me').status_code == 200
        assert other.get('/api/auth/me').status_code == 401


def test_rejects_cross_site_and_form_posts(client):
    r = client.post('/api/auth/login', data={'identifier': 'a', 'password': 'b'})
    assert r.status_code == 403
    r = client.post('/api/auth/login', json={'identifier': 'a', 'password': 'b'}, headers={'Origin': 'https://evil.example'})
    assert r.status_code == 403
    r = client.post('/api/auth/login', json={'identifier': 'a', 'password': 'b'}, headers={'Origin': 'http://testserver'})
    assert r.status_code == 401


def test_logout_removes_session(client):
    register(client)
    assert client.post('/api/auth/logout', json={}).status_code == 204
    with SessionLocal() as db:
        assert db.scalar(select(AuthSession.id).where(AuthSession.student_id.is_not(None))) is None

import re

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete

from app import mailer
from app.db import SessionLocal
from app.main import app
from app.models import Admin, AuditLog, Consultation, LoginAttempt, Student
from app.seed import seed_admin, seed_courses

ADMIN_USER, ADMIN_PW = 'quantri-test', 'MatKhauAdmin-2026'


@pytest.fixture(autouse=True)
def _setup():
    mailer.OUTBOX.clear()
    with SessionLocal() as db:
        for m in (LoginAttempt, Student, Consultation, AuditLog):
            db.execute(delete(m))
        db.execute(delete(Admin).where(Admin.username == ADMIN_USER))
        seed_courses(db)
        seed_admin(db, ADMIN_USER, ADMIN_PW)
        db.commit()
    yield


@pytest.fixture
def admin():
    with TestClient(app) as c:
        r = c.post('/api/admin/login', json={'username': ADMIN_USER, 'password': ADMIN_PW})
        assert r.status_code == 200, r.text
        yield c


@pytest.fixture
def student_client():
    with TestClient(app) as c:
        r = c.post('/api/auth/register', json={
            'full_name': 'Trần Thị Bình', 'email': 'binh@example.com', 'phone': '0987654321', 'password': 'MatKhau123',
        })
        assert r.status_code == 201
        yield c


def sid():
    with SessionLocal() as db:
        return db.query(Student.id).filter_by(email='binh@example.com').scalar()


def test_admin_login_required_and_rate_limit():
    with TestClient(app) as c:
        assert c.get('/api/admin/me').status_code == 401
        assert c.get('/api/admin/students').status_code == 401
        for _ in range(5):
            assert c.post('/api/admin/login', json={'username': ADMIN_USER, 'password': 'sai'}).status_code == 401
        assert c.post('/api/admin/login', json={'username': ADMIN_USER, 'password': ADMIN_PW}).status_code == 429


def test_student_session_is_not_admin(student_client):
    assert student_client.get('/api/admin/students').status_code == 401


def test_list_search_filter_and_stats(admin, student_client):
    r = admin.get('/api/admin/students').json()
    assert r['total'] == 1 and r['items'][0]['email'] == 'binh@example.com'
    for q in ['bình', 'BINH@', '0987', '+84987']:
        assert admin.get('/api/admin/students', params={'q': q}).json()['total'] == 1, q
    assert admin.get('/api/admin/students', params={'q': 'khongco'}).json()['total'] == 0
    assert admin.get('/api/admin/students', params={'course': 'none'}).json()['total'] == 1
    assert admin.get('/api/admin/students', params={'verified': 'false'}).json()['total'] == 1
    st = admin.get('/api/admin/stats').json()
    assert st['students_total'] == 1 and st['students_new_7d'] == 1
    assert {c['code'] for c in st['courses']} >= {'basic', 'advanced', 'office'}


def test_grant_course_shows_for_student_and_revoke(admin, student_client):
    i = sid()
    r = admin.put(f'/api/admin/students/{i}/courses/basic', json={'expires_at': None})
    assert r.status_code == 200 and r.json()['courses'][0]['code'] == 'basic'
    assert [c['code'] for c in student_client.get('/api/auth/me').json()['courses']] == ['basic']
    assert admin.get('/api/admin/students', params={'course': 'basic'}).json()['total'] == 1
    # Hạn trong quá khứ → học viên không còn thấy khóa
    r = admin.put(f'/api/admin/students/{i}/courses/basic', json={'expires_at': '2020-01-01'})
    assert r.json()['courses'][0]['active'] is False
    assert student_client.get('/api/auth/me').json()['courses'] == []
    r = admin.request('DELETE', f'/api/admin/students/{i}/courses/basic', json={})
    assert r.status_code == 200 and r.json()['courses'] == []
    assert admin.put(f'/api/admin/students/{i}/courses/khongco', json={}).status_code == 404
    actions = [a['action'] for a in admin.get(f'/api/admin/students/{i}').json()['audit']]
    assert actions[:3] == ['course.revoke', 'course.grant', 'course.grant']


def test_lock_logs_student_out(admin, student_client):
    i = sid()
    assert admin.get(f'/api/admin/students/{i}').json()['sessions_active'] == 1
    assert admin.post(f'/api/admin/students/{i}/lock', json={}).json()['status'] == 'locked'
    assert student_client.get('/api/auth/me').status_code == 401
    r = student_client.post('/api/auth/login', json={'identifier': '0987654321', 'password': 'MatKhau123'})
    assert r.status_code == 403
    admin.post(f'/api/admin/students/{i}/unlock', json={})
    r = student_client.post('/api/auth/login', json={'identifier': '0987654321', 'password': 'MatKhau123'})
    assert r.status_code == 200


def test_update_student_and_duplicates(admin, student_client):
    i = sid()
    admin.post(f'/api/admin/students/{i}/verify-email', json={})
    r = admin.patch(f'/api/admin/students/{i}', json={'full_name': 'Trần Bình', 'email': 'Moi@Example.com', 'phone': '0911 222 333'})
    body = r.json()
    assert r.status_code == 200 and body['email'] == 'moi@example.com' and body['phone'] == '0911222333'
    assert body['email_verified'] is False  # đổi email → cần xác nhận lại
    assert mailer.OUTBOX[-1].to_email == 'moi@example.com'
    admin.post('/api/admin/students', json={'full_name': 'Người Khác', 'email': 'khac@example.com', 'phone': '0933444555', 'send_invite': False})
    r = admin.patch(f'/api/admin/students/{i}', json={'phone': '0933444555'})
    assert r.status_code == 409 and r.json()['field'] == 'phone'


def test_create_with_invite_then_student_sets_password(admin):
    r = admin.post('/api/admin/students', json={
        'full_name': 'Lê Văn Cường', 'email': 'cuong@example.com', 'phone': '0901 234 567', 'send_invite': True,
    })
    assert r.status_code == 201
    assert 'đã được tạo' in mailer.OUTBOX[-1].subject
    token = re.search(r'dat-lai-mat-khau\?token=([\w-]+)', mailer.OUTBOX[-1].text).group(1)
    with TestClient(app) as st:
        assert st.post('/api/auth/reset-password', json={'token': token, 'password': 'CuongMatKhau1'}).status_code == 204
        me = st.post('/api/auth/login', json={'identifier': '0901234567', 'password': 'CuongMatKhau1'}).json()
        assert me['email_verified'] is True
    r = admin.post('/api/admin/students', json={'full_name': 'X Y', 'email': 'cuong@example.com', 'phone': '0901234568'})
    assert r.status_code == 409 and r.json()['field'] == 'email'


def test_send_reset_and_delete(admin, student_client):
    i = sid()
    assert admin.post(f'/api/admin/students/{i}/send-reset', json={}).status_code == 204
    assert 'Đặt lại mật khẩu' in mailer.OUTBOX[-1].subject
    assert admin.request('DELETE', f'/api/admin/students/{i}', json={}).status_code == 204
    assert admin.get(f'/api/admin/students/{i}').status_code == 404
    assert student_client.get('/api/auth/me').status_code == 401
    log = admin.get('/api/admin/audit').json()['items']
    assert log[0]['action'] == 'student.delete' and 'binh@example.com' in log[0]['target_label']


def test_export_csv(admin, student_client):
    r = admin.get('/api/admin/students/export.csv')
    assert r.status_code == 200 and r.headers['content-type'].startswith('text/csv')
    text = r.content.decode('utf-8-sig')
    assert 'Họ tên' in text and 'binh@example.com' in text


def test_consultation_public_and_admin(admin):
    with TestClient(app) as web:
        r = web.post('/api/consultations', json={'full_name': 'Phụ huynh A', 'phone': '+84 912 000 111', 'course': 'Tin học thiếu nhi', 'note': 'Bé đang học lớp: 4', 'source_page': '/khoa-hoc/tin-hoc-thieu-nhi'})
        assert r.status_code == 201
        r = web.post('/api/consultations', json={'full_name': '', 'phone': '0912000111'})
        assert r.status_code == 422 and r.json()['field'] == 'full_name'
        r = web.post('/api/consultations', json={'full_name': 'Ai đó', 'phone': '123'})
        assert r.status_code == 422 and r.json()['field'] == 'phone'
    items = admin.get('/api/admin/consultations', params={'status': 'new'}).json()['items']
    assert len(items) == 1 and items[0]['phone'] == '0912000111'
    assert admin.get('/api/admin/stats').json()['consultations_new'] == 1
    r = admin.patch(f"/api/admin/consultations/{items[0]['id']}", json={'status': 'contacted'})
    assert r.json()['status'] == 'contacted'
    assert admin.patch(f"/api/admin/consultations/{items[0]['id']}", json={'status': 'xyz'}).status_code == 422


def test_admin_change_password(admin):
    r = admin.post('/api/admin/change-password', json={'current_password': 'sai', 'new_password': 'MoiMoiMoi-123'})
    assert r.status_code == 400 and r.json()['field'] == 'current_password'
    r = admin.post('/api/admin/change-password', json={'current_password': ADMIN_PW, 'new_password': 'ngan'})
    assert r.status_code == 422 and r.json()['field'] == 'new_password'
    assert admin.post('/api/admin/change-password', json={'current_password': ADMIN_PW, 'new_password': 'MatKhauMoi-2027'}).status_code == 204
    assert admin.get('/api/admin/me').status_code == 200
    with TestClient(app) as c:
        assert c.post('/api/admin/login', json={'username': ADMIN_USER, 'password': 'MatKhauMoi-2027'}).status_code == 200

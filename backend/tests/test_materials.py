import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select, update

from app.config import get_settings
from app.db import SessionLocal
from app.main import app
from app.models import Admin, LoginAttempt, Material, Student
from app.seed import install_bundled_pages, seed_admin

ADMIN_USER, ADMIN_PW = 'quantri-tl', 'MatKhauAdmin-2026'
ORIGIN = {'Origin': 'http://testserver'}


@pytest.fixture(autouse=True, scope='module')
def _files(tmp_path_factory):
    s = get_settings()
    old = (s.materials_dir, s.accel_redirect)
    s.materials_dir = str(tmp_path_factory.mktemp('materials'))
    s.accel_redirect = False
    install_bundled_pages()
    yield
    s.materials_dir, s.accel_redirect = old


@pytest.fixture(autouse=True)
def _clean():
    with SessionLocal() as db:
        db.execute(delete(LoginAttempt))
        db.execute(delete(Student))
        db.execute(delete(Admin).where(Admin.username == ADMIN_USER))
        seed_admin(db, ADMIN_USER, ADMIN_PW)
        db.commit()
    yield


@pytest.fixture
def admin():
    with TestClient(app) as c:
        assert c.post('/api/admin/login', json={'username': ADMIN_USER, 'password': ADMIN_PW}).status_code == 200
        yield c


@pytest.fixture
def student():
    with TestClient(app) as c:
        r = c.post('/api/auth/register', json={'full_name': 'Học Viên', 'email': 'hv@example.com', 'phone': '0977000111', 'password': 'MatKhau123'})
        assert r.status_code == 201
        yield c


def sid():
    with SessionLocal() as db:
        return db.scalar(select(Student.id).where(Student.email == 'hv@example.com'))


def verify(student_id):
    with SessionLocal() as db:
        db.execute(update(Student).where(Student.id == student_id).values(email_verified_at=Student.created_at))
        db.commit()


def test_demo_content_migrated(admin):
    basic = admin.get('/api/admin/courses/basic/materials').json()
    assert [m['kind'] for m in basic] == ['quiz', 'page']
    assert len(basic[0]['body']['questions']) == 5 and basic[0]['body']['guide']
    assert basic[1]['file_name'] == 'cntt-co-ban.html' and basic[1]['preview_url']
    assert admin.get('/api/admin/courses/advanced/materials').json()[0]['kind'] == 'quiz'
    office = admin.get('/api/admin/courses/office/materials').json()[0]
    assert office['kind'] == 'practice' and len(office['body']['rows']) == 3


def test_access_rules(admin, student):
    assert TestClient(app).get('/api/learning/basic').status_code == 401
    r = student.get('/api/learning/basic')
    assert r.status_code == 403 and r.json()['code'] == 'unverified'
    verify(sid())
    r = student.get('/api/learning/basic')
    assert r.status_code == 403 and r.json()['code'] == 'not_enrolled'
    admin.put(f'/api/admin/students/{sid()}/courses/basic', json={'expires_at': '2020-01-01'})
    assert student.get('/api/learning/basic').json()['code'] == 'expired'
    admin.put(f'/api/admin/students/{sid()}/courses/basic', json={'expires_at': None})
    data = student.get('/api/learning/basic').json()
    assert data['course']['code'] == 'basic'
    kinds = {m['kind']: m for m in data['materials']}
    assert kinds['quiz']['body']['questions'][0]['answer'] in (0, 1, 2)
    assert kinds['page']['url'].endswith('/view')
    # Khóa khác vẫn bị chặn
    assert student.get('/api/learning/office').json()['code'] == 'not_enrolled'
    assert student.get('/api/learning/khongco').status_code == 404


def test_page_view_and_redirect(admin, student):
    page = admin.get('/api/admin/courses/basic/materials').json()[1]
    view = f"/api/learning/materials/{page['id']}/view"
    r = student.get(view, follow_redirects=False)
    assert r.status_code == 303 and r.headers['location'].startswith('/hoc-vien?next=')
    verify(sid())
    admin.put(f'/api/admin/students/{sid()}/courses/basic', json={})
    r = student.get(view)
    assert r.status_code == 200 and 'text/html' in r.headers['content-type']
    assert "default-src 'none'" in r.headers['content-security-policy']
    assert 'Tin học cơ bản' in r.text and 'href="/hoc-vien"' in r.text
    # Admin xem trước không cần quyền học viên
    assert admin.get(page['preview_url']).status_code == 200


def test_export_txt(admin, student):
    verify(sid())
    admin.put(f'/api/admin/students/{sid()}/courses/office', json={})
    r = student.get('/api/learning/office/export.txt')
    assert r.status_code == 200 and 'Vận chuyển' in r.text and 'attachment' in r.headers['content-disposition']


def test_admin_crud_quiz_link_order(admin, student):
    bad = admin.post('/api/admin/courses/advanced/materials', json={
        'kind': 'quiz', 'title': 'Đề lỗi', 'body': {'questions': [{'q': 'Câu?', 'options': ['A'], 'answer': 0}]}})
    assert bad.status_code == 422 and bad.json()['field'] == 'questions'
    q = admin.post('/api/admin/courses/advanced/materials', json={
        'kind': 'quiz', 'title': 'Đề số 2', 'published': False,
        'body': {'questions': [{'q': 'Phím tắt in?', 'options': ['Ctrl + P', 'Ctrl + S'], 'answer': 0}], 'guide': ['  ', 'Làm lại 2 lần']}})
    assert q.status_code == 201 and q.json()['body']['guide'] == ['Làm lại 2 lần']
    link = admin.post('/api/admin/courses/advanced/materials', json={'kind': 'link', 'title': 'Đề Azota', 'url': 'https://azota.vn/de-thi/abc'})
    assert link.status_code == 201
    assert admin.post('/api/admin/courses/advanced/materials', json={'kind': 'link', 'title': 'X', 'url': 'javascript:alert(1)'}).json()['field'] == 'url'

    verify(sid())
    admin.put(f'/api/admin/students/{sid()}/courses/advanced', json={})
    titles = [m['title'] for m in student.get('/api/learning/advanced').json()['materials']]
    assert 'Đề số 2' not in titles and 'Đề Azota' in titles  # bản nháp bị ẩn
    admin.patch(f"/api/admin/materials/{q.json()['id']}", json={'published': True})
    ids = [m['id'] for m in admin.get('/api/admin/courses/advanced/materials').json()]
    r = admin.put('/api/admin/courses/advanced/materials/order', json={'ids': list(reversed(ids))})
    assert [m['id'] for m in r.json()] == list(reversed(ids))
    assert admin.put('/api/admin/courses/advanced/materials/order', json={'ids': ids[:1]}).status_code == 422
    assert student.get('/api/learning/advanced').json()['materials'][0]['title'] == 'Đề Azota'
    assert admin.request('DELETE', f"/api/admin/materials/{link.json()['id']}", json={}).status_code == 204


def test_upload_download_replace_delete(admin, student):
    files = {'file': ('Đề cương ôn tập.pdf', b'%PDF-1.4 thu nghiem', 'application/pdf')}
    # Thiếu Origin → bị chặn (chống giả mạo từ trang khác)
    assert admin.post('/api/admin/courses/basic/materials/upload', files=files, data={'title': 'Đề cương'}).status_code == 403
    r = admin.post('/api/admin/courses/basic/materials/upload', files=files, data={'title': 'Đề cương', 'kind': 'file'}, headers=ORIGIN)
    assert r.status_code == 201, r.text
    m = r.json()
    assert m['file_name'] == 'Đề cương ôn tập.pdf' and m['file_size'] == 19
    bad = admin.post('/api/admin/courses/basic/materials/upload', files={'file': ('virus.exe', b'MZ', 'application/octet-stream')}, data={'title': 'x'}, headers=ORIGIN)
    assert bad.status_code == 422 and bad.json()['field'] == 'file'
    # Multipart vào endpoint khác vẫn bị chặn
    assert admin.post('/api/admin/students', files=files, headers=ORIGIN).status_code == 403

    verify(sid())
    admin.put(f'/api/admin/students/{sid()}/courses/basic', json={})
    item = next(x for x in student.get('/api/learning/basic').json()['materials'] if x['kind'] == 'file')
    r = student.get(item['url'])
    assert r.status_code == 200 and r.content == b'%PDF-1.4 thu nghiem'
    assert 'attachment' in r.headers['content-disposition']

    with SessionLocal() as db:
        old = db.get(Material, m['id']).file_path
    r = admin.post(f"/api/admin/materials/{m['id']}/replace-file", files={'file': ('moi.pdf', b'%PDF moi', 'application/pdf')}, headers=ORIGIN)
    assert r.status_code == 200 and r.json()['file_name'] == 'moi.pdf'
    assert not os.path.exists(os.path.join(get_settings().materials_dir, old))
    assert admin.request('DELETE', f"/api/admin/materials/{m['id']}", json={}).status_code == 204
    assert student.get(item['url']).status_code == 404


def test_accel_redirect_header(admin):
    files = {'file': ('de.pdf', b'%PDF-1.4', 'application/pdf')}
    m = admin.post('/api/admin/courses/basic/materials/upload', files=files, data={'title': 'Đề'}, headers=ORIGIN).json()
    s = get_settings()
    s.accel_redirect = True
    try:
        r = admin.get(m['preview_url'])
        assert r.headers['x-accel-redirect'].startswith('/protected-materials/files/')
    finally:
        s.accel_redirect = False
        admin.request('DELETE', f"/api/admin/materials/{m['id']}", json={})

def test_embed_google_sites(admin, student):
    site = 'https://sites.google.com/view/tinhcthcnguyn-cng1/trang-ch%E1%BB%A7'
    bad = admin.post('/api/admin/courses/advanced/materials', json={'kind': 'embed', 'title': 'X', 'url': 'https://evil.example/page'})
    assert bad.status_code == 422 and bad.json()['field'] == 'url'
    assert admin.post('/api/admin/courses/advanced/materials', json={'kind': 'embed', 'title': 'X', 'url': 'http://sites.google.com/view/a'}).status_code == 422
    r = admin.post('/api/admin/courses/advanced/materials', json={'kind': 'embed', 'title': 'Tin Nâng cao TDMU', 'url': site})
    assert r.status_code == 201 and r.json()['kind'] == 'embed'
    assert admin.patch(f"/api/admin/materials/{r.json()['id']}", json={'url': 'https://www.youtube.com/embed/abc'}).status_code == 200
    assert admin.patch(f"/api/admin/materials/{r.json()['id']}", json={'url': 'https://example.com'}).status_code == 422
    verify(sid())
    admin.put(f'/api/admin/students/{sid()}/courses/advanced', json={})
    items = student.get('/api/learning/advanced').json()['materials']
    emb = next(m for m in items if m['kind'] == 'embed')
    assert emb['url'] == 'https://www.youtube.com/embed/abc' and emb['title'] == 'Tin Nâng cao TDMU'


def test_catalog(admin, student):
    assert TestClient(app).get('/api/learning').status_code == 401
    d = student.get('/api/learning').json()
    assert d['email_verified'] is False
    assert {c['code']: c['enrolled'] for c in d['courses']} == {'basic': False, 'advanced': False, 'office': False}
    admin.put(f'/api/admin/students/{sid()}/courses/advanced', json={})
    admin.put(f'/api/admin/students/{sid()}/courses/office', json={'expires_at': '2020-01-01'})
    by = {c['code']: c for c in student.get('/api/learning').json()['courses']}
    assert by['advanced']['active'] is True and by['advanced']['materials'] >= 1
    assert by['office']['enrolled'] is True and by['office']['active'] is False
    assert by['basic']['enrolled'] is False


SITES_PAGE = (
    '<html><body><div data-code="&lt;!DOCTYPE html&gt;&lt;html&gt;&lt;body&gt;&lt;h1&gt;Ôn thi nâng cao&lt;/h1&gt;'
    + 'x' * 600 + '&lt;/body&gt;&lt;/html&gt;"></div><div title="nhỏ"></div></body></html>'
)


def test_import_sites_and_inline_view(admin, student, monkeypatch):
    import io
    import urllib.request

    calls = []

    def fake_urlopen(req, timeout=0):
        calls.append(req.full_url)
        return io.BytesIO(SITES_PAGE.encode())

    monkeypatch.setattr(urllib.request, 'urlopen', fake_urlopen)
    bad = admin.post('/api/admin/courses/advanced/materials/import-sites', json={'title': 'X', 'url': 'https://example.com/a'})
    assert bad.status_code == 422 and bad.json()['field'] == 'url'
    r = admin.post('/api/admin/courses/advanced/materials/import-sites', json={'title': 'Tài liệu ôn thi nâng cao', 'url': 'https://sites.google.com/view/abc/trang-chu'})
    assert r.status_code == 201, r.text
    m = r.json()
    assert m['kind'] == 'page' and m['url'] == 'https://sites.google.com/view/abc/trang-chu'
    verify(sid())
    admin.put(f'/api/admin/students/{sid()}/courses/advanced', json={})
    item = next(x for x in student.get('/api/learning/advanced').json()['materials'] if x['id'] == m['id'])
    assert item['url'] == f"/api/learning/materials/{m['id']}/view"  # không lộ link Sites gốc
    plain = student.get(item['url'])
    embedded = student.get(item['url'] + '?embed=1')
    assert 'Ôn thi nâng cao' in plain.text and 'tnPageHeight' not in plain.text
    assert 'tnPageHeight' in embedded.text
    csp = embedded.headers['content-security-policy']
    assert csp.startswith('sandbox allow-scripts') and "connect-src 'none'" in csp
    r = admin.post(f"/api/admin/materials/{m['id']}/refresh-sites", json={})
    assert r.status_code == 200 and len(calls) == 2

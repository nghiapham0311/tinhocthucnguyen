"""Admin quản lý tài liệu học tập theo khóa: trắc nghiệm, bài thực hành, liên kết, tệp tải về, trang HTML."""
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, Response, UploadFile
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..auth import current_admin
from ..db import get_db
from ..errors import ApiError
from ..materials import (
    clean_body,
    clean_embed_url,
    clean_url,
    delete_stored,
    fetch_sites_html,
    serve_material,
    serve_page_html,
    store_page_text,
    store_upload,
)
from ..models import Admin, Course, Material
from .admin import audit

router = APIRouter(prefix='/api/admin', tags=['admin-materials'])


class AdminMaterial(BaseModel):
    id: int
    course_code: str
    kind: str
    title: str
    description: str | None
    body: dict | None
    url: str | None
    file_name: str | None
    file_size: int | None
    published: bool
    sort_order: int
    created_at: datetime
    updated_at: datetime
    preview_url: str | None


class MaterialIn(BaseModel):
    kind: Literal['quiz', 'practice', 'link', 'embed']
    title: str
    description: str | None = None
    body: dict | None = None
    url: str | None = None
    published: bool = True


class MaterialPatch(BaseModel):
    title: str | None = None
    description: str | None = None
    body: dict | None = None
    url: str | None = None
    published: bool | None = None


class SitesIn(BaseModel):
    title: str
    url: str
    description: str | None = None
    published: bool = True


class OrderIn(BaseModel):
    ids: list[int]


def out(m: Material, code: str) -> AdminMaterial:
    return AdminMaterial(
        id=m.id, course_code=code, kind=m.kind, title=m.title, description=m.description, body=m.body,
        url=m.url, file_name=m.file_name, file_size=m.file_size, published=m.published,
        sort_order=m.sort_order, created_at=m.created_at, updated_at=m.updated_at,
        preview_url=f'/api/admin/materials/{m.id}/preview' if m.kind in ('page', 'file') else None,
    )


def course_by_code(db: Session, code: str) -> Course:
    c = db.scalar(select(Course).where(Course.code == code))
    if not c:
        raise ApiError(404, 'Không tìm thấy khóa học.')
    return c


def material(db: Session, mid: int) -> tuple[Material, Course]:
    m = db.get(Material, mid)
    if not m:
        raise ApiError(404, 'Không tìm thấy tài liệu.')
    return m, db.get(Course, m.course_id)


def clean_title(v) -> str:
    v = (v or '').strip()
    if not 1 <= len(v) <= 200:
        raise ApiError(422, 'Tiêu đề cần từ 1 đến 200 ký tự.', 'title')
    return v


def clean_desc(v) -> str | None:
    v = (v or '').strip()
    if len(v) > 1000:
        raise ApiError(422, 'Mô tả tối đa 1000 ký tự.', 'description')
    return v or None


def next_order(db: Session, course: Course) -> int:
    return (db.scalar(select(func.max(Material.sort_order)).where(Material.course_id == course.id)) or 0) + 10


def course_list(db: Session, course: Course) -> list[AdminMaterial]:
    items = db.scalars(
        select(Material).where(Material.course_id == course.id).order_by(Material.sort_order, Material.id)
    ).all()
    return [out(m, course.code) for m in items]


@router.get('/courses/{code}/materials', response_model=list[AdminMaterial])
def list_materials(code: str, _: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    return course_list(db, course_by_code(db, code))


@router.post('/courses/{code}/materials', status_code=201, response_model=AdminMaterial)
def create_material(code: str, body: MaterialIn, admin: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    course = course_by_code(db, code)
    m = Material(
        course_id=course.id,
        kind=body.kind,
        title=clean_title(body.title),
        description=clean_desc(body.description),
        body=clean_body(body.kind, body.body),
        url=clean_embed_url(body.url) if body.kind == 'embed' else clean_url(body.url) if body.kind == 'link' else None,
        published=body.published,
        sort_order=next_order(db, course),
    )
    db.add(m)
    db.flush()
    audit(db, admin, 'material.create', _target_type='material', _target_id=m.id, course=course.title, course_code=course.code, title=m.title, kind=m.kind)
    db.commit()
    db.refresh(m)
    return out(m, course.code)


@router.post('/courses/{code}/materials/upload', status_code=201, response_model=AdminMaterial)
async def upload_material(
    code: str,
    file: UploadFile = File(...),
    title: str = Form(...),
    kind: Literal['file', 'page'] = Form('file'),
    description: str | None = Form(None),
    published: bool = Form(True),
    admin: Admin = Depends(current_admin),
    db: Session = Depends(get_db),
):
    course = course_by_code(db, code)
    t, d = clean_title(title), clean_desc(description)
    rel, name, size, mime = await store_upload(file, kind)
    m = Material(
        course_id=course.id, kind=kind, title=t, description=d, file_path=rel, file_name=name,
        file_size=size, mime=mime, published=published, sort_order=next_order(db, course),
    )
    db.add(m)
    db.flush()
    audit(db, admin, 'material.create', _target_type='material', _target_id=m.id, course=course.title, course_code=course.code, title=t, kind=kind, file=name)
    db.commit()
    db.refresh(m)
    return out(m, course.code)


@router.post('/courses/{code}/materials/import-sites', status_code=201, response_model=AdminMaterial)
def import_sites(code: str, body: SitesIn, admin: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    """Lấy khối "Nhúng mã" HTML của một trang Google Sites → trang tài liệu của khóa (hiện liền mạch trong lớp)."""
    course = course_by_code(db, code)
    t, d = clean_title(body.title), clean_desc(body.description)
    html_text = fetch_sites_html(body.url)
    rel, size = store_page_text(html_text)
    m = Material(
        course_id=course.id, kind='page', title=t, description=d, url=clean_url(body.url), file_path=rel,
        file_name=f'{course.code}-google-sites.html', file_size=size, mime='text/html',
        published=body.published, sort_order=next_order(db, course),
    )
    db.add(m)
    db.flush()
    audit(db, admin, 'material.create', _target_type='material', _target_id=m.id, course=course.title,
          course_code=course.code, title=t, kind='page', source=m.url)
    db.commit()
    db.refresh(m)
    return out(m, course.code)


@router.post('/materials/{mid}/refresh-sites', response_model=AdminMaterial)
def refresh_sites(mid: int, admin: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    """Lấy lại nội dung mới nhất từ Google Sites cho trang tài liệu đã nhập."""
    m, course = material(db, mid)
    if m.kind != 'page' or not m.url:
        raise ApiError(422, 'Tài liệu này không được lấy từ Google Sites.', 'url')
    rel, size = store_page_text(fetch_sites_html(m.url))
    old = m.file_path
    m.file_path, m.file_size = rel, size
    audit(db, admin, 'material.update', _target_type='material', _target_id=m.id, course=course.title,
          course_code=course.code, title=m.title, fields=['sites'])
    db.commit()
    delete_stored(old)
    db.refresh(m)
    return out(m, course.code)


@router.post('/materials/{mid}/replace-file', response_model=AdminMaterial)
async def replace_file(mid: int, file: UploadFile = File(...), admin: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    m, course = material(db, mid)
    if m.kind not in ('file', 'page'):
        raise ApiError(422, 'Tài liệu này không có tệp để thay.', 'file')
    rel, name, size, mime = await store_upload(file, m.kind)
    old = m.file_path
    m.file_path, m.file_name, m.file_size, m.mime = rel, name, size, mime
    audit(db, admin, 'material.update', _target_type='material', _target_id=m.id, course=course.title, course_code=course.code, title=m.title, file=name)
    db.commit()
    delete_stored(old)
    db.refresh(m)
    return out(m, course.code)


@router.patch('/materials/{mid}', response_model=AdminMaterial)
def update_material(mid: int, body: MaterialPatch, admin: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    m, course = material(db, mid)
    changed = []
    if body.title is not None:
        m.title = clean_title(body.title)
        changed.append('title')
    if body.description is not None:
        m.description = clean_desc(body.description)
        changed.append('description')
    if body.body is not None:
        if m.kind not in ('quiz', 'practice'):
            raise ApiError(422, 'Loại tài liệu này không có nội dung để sửa.', 'body')
        m.body = clean_body(m.kind, body.body)
        changed.append('body')
    if body.url is not None:
        if m.kind not in ('link', 'embed'):
            raise ApiError(422, 'Chỉ liên kết hoặc trang nhúng mới có địa chỉ URL.', 'url')
        m.url = clean_embed_url(body.url) if m.kind == 'embed' else clean_url(body.url)
        changed.append('url')
    if body.published is not None and body.published != m.published:
        m.published = body.published
        changed.append('published')
    if changed:
        audit(db, admin, 'material.update', _target_type='material', _target_id=m.id, course=course.title, course_code=course.code, title=m.title, fields=changed)
        db.commit()
        db.refresh(m)
    return out(m, course.code)


@router.put('/courses/{code}/materials/order', response_model=list[AdminMaterial])
def reorder(code: str, body: OrderIn, admin: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    course = course_by_code(db, code)
    items = {m.id: m for m in db.scalars(select(Material).where(Material.course_id == course.id))}
    if sorted(body.ids) != sorted(items):
        raise ApiError(422, 'Danh sách sắp xếp không khớp tài liệu của khóa.', 'ids')
    for i, mid in enumerate(body.ids, 1):
        items[mid].sort_order = i * 10
    audit(db, admin, 'material.reorder', _target_type='course', _target_id=course.id, course=course.title, course_code=course.code)
    db.commit()
    return course_list(db, course)


@router.delete('/materials/{mid}', status_code=204)
def delete_material(mid: int, admin: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    m, course = material(db, mid)
    path = m.file_path
    audit(db, admin, 'material.delete', _target_type='material', _target_id=m.id, course=course.title, course_code=course.code, title=m.title, kind=m.kind)
    db.delete(m)
    db.commit()
    delete_stored(path)
    return Response(status_code=204)


@router.get('/materials/{mid}/preview')
def preview(mid: int, _: Admin = Depends(current_admin), db: Session = Depends(get_db)):
    m, _course = material(db, mid)
    if m.kind == 'page':
        return serve_page_html(m, embed=False)
    return serve_material(m, inline_page=True)

"""Form "Đăng ký tư vấn" trên website → lưu database, xem trong trang quản trị."""
from datetime import timedelta

from fastapi import APIRouter, BackgroundTasks, Depends, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .. import sheets
from ..auth import client_ip, rate_limit, record_attempt
from ..db import get_db
from ..errors import ApiError
from ..models import Consultation
from ..validators import clean_name, require_phone

router = APIRouter(prefix='/api/consultations', tags=['consultations'])


class ConsultationIn(BaseModel):
    full_name: str
    phone: str
    course: str | None = None
    note: str | None = None
    source_page: str | None = None


def _short(value: str | None, limit: int, field: str) -> str | None:
    text = (value or '').strip()
    if len(text) > limit:
        raise ApiError(422, f'Nội dung quá dài (tối đa {limit} ký tự).', field)
    return text or None


@router.post('', status_code=201)
def create(body: ConsultationIn, request: Request, tasks: BackgroundTasks, db: Session = Depends(get_db)):
    ip = client_ip(request) or 'unknown'
    rate_limit(db, 'consult-ip', ip, 5, timedelta(hours=1), 'Anh chị đã gửi nhiều lần. Thầy sẽ liên hệ sớm, hoặc nhắn Zalo 097 3987939 nhé.')
    try:
        name = clean_name(body.full_name)
    except ApiError:
        raise ApiError(422, 'Anh chị nhập họ tên giúp thầy nhé.', 'full_name')
    try:
        phone = require_phone(body.phone)
    except ApiError:
        raise ApiError(422, 'Số điện thoại cần 9 đến 11 chữ số.', 'phone')
    c = Consultation(
        full_name=name,
        phone=phone,
        course=_short(body.course, 120, 'course'),
        note=_short(body.note, 1000, 'note'),
        source_page=_short(body.source_page, 200, 'source_page'),
    )
    db.add(c)
    record_attempt(db, 'consult-ip', ip, client_ip(request))
    db.commit()
    tasks.add_task(sheets.push_consultation, c)
    return {'ok': True}

"""Đẩy dữ liệu sang Google Sheets qua Apps Script (integrations/google-sheets/Code.gs).

Chạy trong BackgroundTasks: lỗi ở đây không ảnh hưởng người dùng — dữ liệu luôn đã lưu trong database
và xem được ở trang quản trị. Thiếu SHEETS_WEBHOOK_URL hoặc secret → bỏ qua.
"""
import json
import logging
import re
import time
import urllib.request

from .config import get_settings
from .models import Consultation, Student

log = logging.getLogger('sheets')

# Dòng trong ghi chú form tư vấn được tách sang cột "Thời gian muốn học"
SCHEDULE_RE = re.compile(r'^(Thời gian muốn học|Ca tối muốn học|Ca học)\s*:\s*(.+)$', re.I)

# Test thay hàm này để không gọi mạng
def _post(url: str, payload: dict) -> dict:
    req = urllib.request.Request(
        url, data=json.dumps(payload).encode(), headers={'Content-Type': 'application/json'}, method='POST'
    )
    # Apps Script trả 302 sang googleusercontent.com; urllib tự theo (chuyển thành GET) để lấy kết quả
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode() or '{}')


def push(payload: dict, attempts: int = 3) -> bool:
    s = get_settings()
    url, secret = s.sheets_webhook_url, s.sheets_webhook_secret
    if not url or not secret:
        return False
    body = {**payload, 'id': f'{s.sheets_id_prefix}{payload["id"]}', 'secret': secret}
    for i in range(attempts):
        try:
            result = _post(url, body)
            if result.get('saved'):
                return True
            log.error('Apps Script từ chối %s %s: %s', payload['type'], payload['id'], result.get('message'))
            return False  # dữ liệu/secret sai — thử lại cũng vậy
        except Exception as e:  # mạng lỗi tạm thời
            log.warning('gửi Google Sheets lỗi (lần %d): %s', i + 1, e)
            time.sleep(2 * (i + 1))
    log.error('không ghi được %s %s vào Google Sheets', payload['type'], payload['id'])
    return False


def consultation_payload(c: Consultation) -> dict:
    schedule, notes = [], []
    for line in (c.note or '').splitlines():
        m = SCHEDULE_RE.match(line.strip())
        (schedule.append(m.group(2).strip()) if m else notes.append(line))
    return {
        'type': 'consultation',
        'id': f'TV-{c.id}',
        'full_name': c.full_name,
        'phone': c.phone,
        'course': c.course or 'Chưa rõ / cần tư vấn',
        'schedule': '; '.join(schedule)[:160],
        'note': '\n'.join(notes).strip()[:1000],
        'source_page': c.source_page or '',
    }


def student_payload(st: Student, source: str) -> dict:
    return {
        'type': 'student',
        'id': f'HV-{st.id}',
        'full_name': st.full_name,
        'phone': st.phone,
        'email': st.email,
        'source': source,
        'courses': '',
    }


def push_consultation(c: Consultation) -> None:
    push(consultation_payload(c))


def push_student(st: Student, source: str) -> None:
    push(student_payload(st, source))

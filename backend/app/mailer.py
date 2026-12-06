"""Gửi email. Chạy trong BackgroundTasks để request trả về ngay (và không lộ thời gian xử lý).

MAIL_BACKEND:
  brevo   – gửi thật qua Brevo Transactional Email API (cần secret brevo_api_key)
  console – ghi nội dung email ra log (phát triển trên máy)
  memory  – lưu vào OUTBOX (test)
"""
import json
import logging
import urllib.error
import urllib.request
from dataclasses import dataclass

from .config import get_settings

log = logging.getLogger('mailer')
BREVO_URL = 'https://api.brevo.com/v3/smtp/email'


@dataclass
class Mail:
    to_email: str
    to_name: str
    subject: str
    html: str
    text: str


OUTBOX: list[Mail] = []


def send(mail: Mail) -> None:
    s = get_settings()
    backend = s.mail_backend
    if backend == 'memory':
        OUTBOX.append(mail)
        return
    if backend == 'brevo':
        key = s.brevo_api_key
        if not key:
            log.error('MAIL_BACKEND=brevo nhưng thiếu API key; không gửi được email tới %s', mail.to_email)
            return
        payload = {
            'sender': {'name': s.mail_from_name, 'email': s.mail_from_email},
            'to': [{'email': mail.to_email, 'name': mail.to_name}],
            'subject': mail.subject,
            'htmlContent': mail.html,
            'textContent': mail.text,
        }
        req = urllib.request.Request(
            BREVO_URL,
            data=json.dumps(payload).encode(),
            headers={'api-key': key, 'content-type': 'application/json', 'accept': 'application/json'},
            method='POST',
        )
        try:
            with urllib.request.urlopen(req, timeout=15) as r:
                log.info('đã gửi email "%s" tới %s (%s)', mail.subject, mail.to_email, r.status)
        except urllib.error.HTTPError as e:
            log.error('Brevo từ chối email tới %s: %s %s', mail.to_email, e.code, e.read()[:300])
        except Exception as e:  # mạng lỗi tạm thời
            log.error('không gửi được email tới %s: %s', mail.to_email, e)
        return
    # console
    log.warning('[EMAIL] tới %s | %s\n%s', mail.to_email, mail.subject, mail.text)

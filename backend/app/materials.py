"""Tài liệu học tập: kiểm tra nội dung, lưu tệp, phục vụ tệp.

Tệp nằm trong MATERIALS_DIR (volume Docker). Trên VPS, backend chỉ kiểm tra quyền rồi trả header
X-Accel-Redirect để nginx gửi tệp (nhanh, không giữ tiến trình Python); khi chạy test thì trả tệp trực tiếp.
"""
import mimetypes
import os
import re
import secrets
import shutil
import unicodedata
from pathlib import Path
from urllib.parse import quote

from fastapi import UploadFile
from fastapi.responses import FileResponse, Response

from .config import get_settings
from .errors import ApiError
from .models import Material

FILE_EXT = {'.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.zip', '.rar', '.txt', '.png', '.jpg', '.jpeg'}
PAGE_EXT = {'.html', '.htm'}
ACCEL_PREFIX = '/protected-materials/'

# Trang HTML tài liệu (bộ ôn thi…): chạy trong "hộp cát" — có script nội bộ (chuyển mục, hiện lịch)
# nhưng không đọc được cookie, không gọi API/mạng (connect-src 'none'), không gửi form, chỉ nhúng trong web mình.
PAGE_CSP = (
    "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox; "
    "default-src 'none'; script-src 'unsafe-inline'; "
    "style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; "
    "img-src data: https:; media-src https:; "
    "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://drive.google.com https://docs.google.com; "
    "connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'"
)

# Chèn vào trang khi hiện ngay trong lớp học: báo chiều cao cho trang cha (tự giãn khung, không có
# thanh cuộn thứ hai) và mở liên kết ra ngoài trong tab mới.
EMBED_HELPER = '''<script>(function(){
var last=0;function send(){var h=Math.ceil(Math.max(document.documentElement.scrollHeight,document.body?document.body.scrollHeight:0));
if(h!==last){last=h;parent.postMessage({tnPageHeight:h},'*');}}
window.addEventListener('load',send);window.addEventListener('resize',send);
if(window.ResizeObserver){new ResizeObserver(send).observe(document.documentElement);}setInterval(send,1000);send();
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a)return;
var h=a.getAttribute('href')||'';if(h.charAt(0)==='#'){var t=document.getElementById(h.slice(1));if(t){e.preventDefault();
parent.postMessage({tnScrollTo:t.getBoundingClientRect().top+window.scrollY},'*');}return;}
a.target='_blank';a.rel='noopener noreferrer';},true);
})();</script>'''


# ---------- Kiểm tra nội dung trắc nghiệm / thực hành ----------

def _text(value, limit: int, field: str, *, required: bool = True) -> str:
    if not isinstance(value, str):
        value = '' if value is None else str(value)
    value = value.strip()
    if required and not value:
        raise ApiError(422, 'Còn ô bắt buộc chưa nhập.', field)
    if len(value) > limit:
        raise ApiError(422, f'Nội dung quá dài (tối đa {limit} ký tự).', field)
    return value


def _guide(value) -> list[str]:
    if value in (None, ''):
        return []
    if not isinstance(value, list) or len(value) > 50:
        raise ApiError(422, 'Hướng dẫn tối đa 50 dòng.', 'guide')
    return [g for g in (_text(x, 500, 'guide', required=False) for x in value) if g]


def clean_quiz(body) -> dict:
    if not isinstance(body, dict):
        raise ApiError(422, 'Nội dung trắc nghiệm chưa hợp lệ.', 'body')
    questions = body.get('questions')
    if not isinstance(questions, list) or not 1 <= len(questions) <= 200:
        raise ApiError(422, 'Cần từ 1 đến 200 câu hỏi.', 'questions')
    out = []
    for i, item in enumerate(questions, 1):
        if not isinstance(item, dict):
            raise ApiError(422, f'Câu {i} chưa hợp lệ.', 'questions')
        q = _text(item.get('q'), 1000, 'questions')
        options = item.get('options')
        if not isinstance(options, list) or not 2 <= len(options) <= 6:
            raise ApiError(422, f'Câu {i} cần từ 2 đến 6 lựa chọn.', 'questions')
        options = [_text(o, 300, 'questions') for o in options]
        answer = item.get('answer')
        if not isinstance(answer, int) or isinstance(answer, bool) or not 0 <= answer < len(options):
            raise ApiError(422, f'Câu {i} chưa chọn đáp án đúng.', 'questions')
        out.append({'q': q, 'options': options, 'answer': answer})
    return {'questions': out, 'guide': _guide(body.get('guide'))}


CELL_RE = re.compile(r'^[A-Za-z]{1,3}\d{1,5}$')


def clean_practice(body) -> dict:
    if not isinstance(body, dict):
        raise ApiError(422, 'Nội dung bài thực hành chưa hợp lệ.', 'body')
    rows = body.get('rows')
    if not isinstance(rows, list) or not 1 <= len(rows) <= 30:
        raise ApiError(422, 'Bảng cần từ 1 đến 30 dòng.', 'rows')
    clean_rows = []
    for i, r in enumerate(rows, 1):
        if not isinstance(r, dict):
            raise ApiError(422, f'Dòng {i} chưa hợp lệ.', 'rows')
        cell = _text(r.get('cell'), 10, 'rows').upper()
        if not CELL_RE.match(cell):
            raise ApiError(422, f'Dòng {i}: ô "{cell}" chưa đúng dạng (ví dụ B2).', 'rows')
        amount = r.get('amount')
        if not isinstance(amount, int) or isinstance(amount, bool) or not 0 <= amount <= 10**12:
            raise ApiError(422, f'Dòng {i}: số tiền phải là số nguyên không âm.', 'rows')
        clean_rows.append({'cell': cell, 'name': _text(r.get('name'), 120, 'rows'), 'amount': amount})
    out = {
        'instructions': _text(body.get('instructions'), 2000, 'instructions'),
        'rows': clean_rows,
        'guide': _guide(body.get('guide')),
    }
    title = _text(body.get('title'), 200, 'title', required=False)
    if title:
        out['title'] = title
    return out


def clean_body(kind: str, body):
    if kind == 'quiz':
        return clean_quiz(body)
    if kind == 'practice':
        return clean_practice(body)
    return None


def clean_url(url) -> str:
    url = _text(url, 1000, 'url')
    if not re.match(r'^https?://[^\s/$.?#].[^\s]*$', url, re.I):
        raise ApiError(422, 'Liên kết cần bắt đầu bằng http:// hoặc https://', 'url')
    return url


# Trang được phép nhúng (iframe) trong mục tài liệu: chỉ dịch vụ Google và YouTube
EMBED_HOSTS = {
    'sites.google.com', 'docs.google.com', 'drive.google.com',
    'www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com',
}


def clean_embed_url(url) -> str:
    from urllib.parse import urlsplit

    url = clean_url(url)
    parts = urlsplit(url)
    if parts.scheme != 'https' or (parts.hostname or '').lower() not in EMBED_HOSTS:
        raise ApiError(
            422,
            'Chỉ nhúng được trang https của Google Sites, Google Docs/Drive hoặc YouTube.',
            'url',
        )
    return url


# ---------- Lưu tệp ----------

def materials_root() -> Path:
    root = Path(get_settings().materials_dir)
    root.mkdir(parents=True, exist_ok=True)
    return root


def safe_name(name: str) -> str:
    """Tên tệp để hiển thị/tải về: bỏ đường dẫn, ký tự điều khiển."""
    name = unicodedata.normalize('NFC', os.path.basename(name or 'tai-lieu')).strip()
    name = re.sub(r'[\x00-\x1f"\\/]', '', name)[:200]
    return name or 'tai-lieu'


async def store_upload(upload: UploadFile, kind: str) -> tuple[str, str, int, str]:
    """Lưu tệp tải lên → (đường dẫn tương đối, tên gốc, kích thước, mime). Kiểm tra đuôi và dung lượng."""
    name = safe_name(upload.filename or '')
    ext = Path(name).suffix.lower()
    allowed = PAGE_EXT if kind == 'page' else FILE_EXT
    if ext not in allowed:
        kinds = ', '.join(sorted(e.lstrip('.') for e in allowed))
        raise ApiError(422, f'Loại tệp không được hỗ trợ. Chấp nhận: {kinds}.', 'file')
    limit = get_settings().max_upload_mb * 1024 * 1024
    rel = f'{"pages" if kind == "page" else "files"}/{secrets.token_hex(12)}{ext}'
    dest = materials_root() / rel
    dest.parent.mkdir(parents=True, exist_ok=True)
    size = 0
    try:
        with open(dest, 'wb') as f:
            while chunk := await upload.read(1024 * 1024):
                size += len(chunk)
                if size > limit:
                    raise ApiError(413, f'Tệp quá lớn (tối đa {get_settings().max_upload_mb} MB).', 'file')
                f.write(chunk)
    except BaseException:
        dest.unlink(missing_ok=True)
        raise
    if size == 0:
        dest.unlink(missing_ok=True)
        raise ApiError(422, 'Tệp rỗng.', 'file')
    mime = 'text/html' if kind == 'page' else (mimetypes.guess_type(name)[0] or 'application/octet-stream')
    return rel, name, size, mime


def delete_stored(rel: str | None) -> None:
    if rel:
        path = (materials_root() / rel).resolve()
        if path.is_relative_to(materials_root().resolve()):
            path.unlink(missing_ok=True)


def install_bundled_page(filename: str) -> tuple[str, int]:
    """Chép trang có sẵn (content/) vào MATERIALS_DIR nếu chưa có. Dùng khi seed."""
    rel = f'pages/{filename}'
    dest = materials_root() / rel
    if not dest.exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(Path(get_settings().content_dir) / filename, dest)
    return rel, dest.stat().st_size


# ---------- Phục vụ tệp ----------

def serve_page_html(m: Material, *, embed: bool) -> Response:
    """Trang HTML tài liệu: đọc tệp, (khi nhúng) chèn script báo chiều cao, gửi kèm CSP hộp cát."""
    root = materials_root().resolve()
    path = (root / (m.file_path or '')).resolve()
    if not m.file_path or not path.is_relative_to(root) or not path.is_file():
        raise ApiError(404, 'Không tìm thấy tệp tài liệu.')
    text = path.read_text(encoding='utf-8', errors='replace')
    if embed:
        i = text.lower().rfind('</body>')
        text = text[:i] + EMBED_HELPER + text[i:] if i >= 0 else text + EMBED_HELPER
    return Response(
        text,
        media_type='text/html; charset=utf-8',
        headers={
            'Content-Security-Policy': PAGE_CSP,
            'Cache-Control': 'private, no-store',
            'X-Robots-Tag': 'noindex',
            'X-Content-Type-Options': 'nosniff',
            'Referrer-Policy': 'no-referrer',
        },
    )


# ---------- Lấy khối "Nhúng mã" HTML từ Google Sites ----------

SITES_ATTR_RE = re.compile(r'="([^"]*?(?:&lt;!DOCTYPE html|&lt;html)[^"]*)"', re.I | re.S)


def fetch_sites_html(url: str) -> str:
    """Trang Google Sites công khai → nội dung HTML của khối "Nhúng mã" lớn nhất trên trang."""
    import urllib.request
    from html import unescape
    from urllib.parse import urlsplit

    url = clean_url(url)
    parts = urlsplit(url)
    if parts.scheme != 'https' or (parts.hostname or '').lower() != 'sites.google.com':
        raise ApiError(422, 'Cần đường dẫn https://sites.google.com/… của trang đã xuất bản.', 'url')
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (tinhoc-materials)'})
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            page = r.read(8 * 1024 * 1024).decode('utf-8', 'replace')
    except Exception:
        raise ApiError(502, 'Không tải được trang Google Sites. Kiểm tra trang đã xuất bản công khai chưa.', 'url')
    blocks = [unescape(b) for b in SITES_ATTR_RE.findall(page)]
    blocks = [b for b in blocks if '<html' in b.lower() and len(b) > 500]
    if not blocks:
        raise ApiError(422, 'Trang Sites không có khối "Nhúng mã" HTML. Dùng "Thêm trang nhúng" cho trang Sites thường.', 'url')
    return max(blocks, key=len)


def store_page_text(text: str) -> tuple[str, int]:
    rel = f'pages/{secrets.token_hex(12)}.html'
    dest = materials_root() / rel
    dest.parent.mkdir(parents=True, exist_ok=True)
    data = text.encode('utf-8')
    dest.write_bytes(data)
    return rel, len(data)


def serve_material(m: Material, *, inline_page: bool) -> Response:
    if not m.file_path:
        raise ApiError(404, 'Tài liệu không có tệp.')
    root = materials_root().resolve()
    path = (root / m.file_path).resolve()
    if not path.is_relative_to(root) or not path.is_file():
        raise ApiError(404, 'Không tìm thấy tệp tài liệu.')
    is_page = m.kind == 'page'
    name = m.file_name or path.name
    disposition = 'inline' if (is_page and inline_page) else 'attachment'
    headers = {
        'Content-Disposition': f"{disposition}; filename*=UTF-8''{quote(name)}",
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
    }
    if is_page:
        headers['Content-Security-Policy'] = PAGE_CSP
    media = 'text/html; charset=utf-8' if is_page else (m.mime or 'application/octet-stream')
    if get_settings().accel_redirect:
        headers['X-Accel-Redirect'] = ACCEL_PREFIX + m.file_path
        return Response(status_code=200, headers=headers, media_type=media)
    return FileResponse(path, headers=headers, media_type=media)


def to_public(m: Material) -> dict:
    """Tài liệu trả cho học viên (đã có quyền)."""
    url = m.url
    if m.kind == 'page':
        url = f'/api/learning/materials/{m.id}/view'
    elif m.kind == 'file':
        url = f'/api/learning/materials/{m.id}/download'
    return {
        'id': m.id,
        'kind': m.kind,
        'title': m.title,
        'description': m.description,
        'body': m.body,
        'url': url,
        'file_name': m.file_name if m.kind in ('file', 'page') else None,
        'file_size': m.file_size if m.kind in ('file', 'page') else None,
    }

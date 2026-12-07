#!/usr/bin/env python3
"""Đọc danh sách ảnh trong các thư mục Google Drive công khai và ghi ra images.json.
Đồng thời đọc thông báo lịch thi chứng chỉ CNTT của ĐH Thủ Dầu Một → exam-schedule.json
(cùng thư mục với images.json).

Website đọc file này để biết ID của từng ảnh trên Drive, rồi nhúng ảnh qua
https://lh3.googleusercontent.com/d/<id>. Thay ảnh trên Drive → lần đồng bộ sau
(mặc định 5 phút) web tự dùng ảnh mới, không cần build lại.

Dùng trang embeddedfolderview công khai của Drive nên không cần API key.
Thư mục phải được chia sẻ "Bất kỳ ai có đường liên kết".

  python3 sync.py <file-json-đầu-ra> [--loop GIÂY]
  Biến môi trường DRIVE_FOLDERS: các ID thư mục gốc, cách nhau bằng dấu phẩy.
"""
import html
import json
import os
import re
import sys
import time
import urllib.request
from datetime import datetime, timezone

IMAGE_EXT = {'.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.heic', '.heif'}
MAX_DEPTH = 4
LOCAL_CERTIFICATES = {'cert-co-ban', 'cert-nang-cao', 'chung-chi-co-ban', 'chung-chi-nang-cao'}
FILE_RE = re.compile(r'/file/d/([\w-]+)/view.*?flip-entry-title">([^<]*)<', re.S)
FOLDER_RE = re.compile(r'/drive/folders/([\w-]+)"[^>]*>.*?flip-entry-title">([^<]*)<', re.S)
TITLE_RE = re.compile(r'<title>([^<]*)</title>')


def fetch(folder_id):
    url = f'https://drive.google.com/embeddedfolderview?id={folder_id}'
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (drive-sync)'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode('utf-8', 'replace')


def crawl(folder_id, path, depth, out, seen):
    if folder_id in seen or depth > MAX_DEPTH:
        return
    seen.add(folder_id)
    page = fetch(folder_id)
    if depth == 0:
        m = TITLE_RE.search(page)
        path = html.unescape(m.group(1)).strip() if m else folder_id
    if 'ket-qua-thi' in path.casefold().split('/'):
        return
    for fid, name in FILE_RE.findall(page):
        name = html.unescape(name).strip()
        stem, ext = os.path.splitext(name.casefold())
        if ext in IMAGE_EXT and stem not in LOCAL_CERTIFICATES:
            out.append({'id': fid, 'name': name, 'path': path})
    for sub_id, sub_name in FOLDER_RE.findall(page):
        crawl(sub_id, f'{path}/{html.unescape(sub_name).strip()}', depth + 1, out, seen)


EXAM_SOURCE = 'https://dtc.tdmu.edu.vn/danhsachkhoathi'
EXAM_LINK_RE = re.compile(r'<a\b[^>]*\bhref=["\'](/p/\d+)["\'][^>]*>([\s\S]*?)</a>', re.I)
EXAM_DATE_RE = re.compile(
    r'tổ chức thi.*chứng chỉ ứng dụng CNTT.*ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(\d{4})', re.I)
DEADLINE = r'(\d{1,2}:\d{2}\s+ngày\s+\d{1,2}/\d{1,2}/\d{4})'
IN_PERSON_RE = re.compile(r'Tại trung tâm\s*:\s*' + DEADLINE, re.I)
ONLINE_RE = re.compile(r'Trực tuyến(?:\s*\(online\))?\s*:\s*' + DEADLINE, re.I)


def plain_text(markup):
    import unicodedata
    text = html.unescape(re.sub(r'<[^>]*>', ' ', markup)).replace('\xa0', ' ')
    return unicodedata.normalize('NFC', re.sub(r'\s+', ' ', text).strip())


def parse_exam_notices(page):
    """Chuyển từ exam-schedule.mjs của bản demo: lấy các đợt thi chứng chỉ ứng dụng CNTT."""
    rows = {}
    for path, markup in EXAM_LINK_RE.findall(page):
        strong = re.search(r'<strong\b[^>]*>([\s\S]*?)</strong>', markup, re.I)
        title = plain_text(strong.group(1) if strong else '')
        m = EXAM_DATE_RE.search(title)
        if not m:
            continue
        day, month, year = m.groups()
        try:
            date = datetime(int(year), int(month), int(day)).strftime('%Y-%m-%d')
        except ValueError:
            continue
        details = plain_text(markup)
        in_person = IN_PERSON_RE.search(details)
        online = ONLINE_RE.search(details)
        rows[path] = {
            'date': date,
            'url': 'https://dtc.tdmu.edu.vn' + path,
            'online': online.group(1) if online else None,
            'inPerson': in_person.group(1) if in_person else None,
        }
    return sorted(rows.values(), key=lambda r: r['date'])


def write_json(dest, data):
    tmp = dest + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(tmp, dest)


def sync_exams(dest_dir):
    req = urllib.request.Request(EXAM_SOURCE, headers={'User-Agent': 'Mozilla/5.0 (drive-sync)'})
    with urllib.request.urlopen(req, timeout=20) as r:
        notices = parse_exam_notices(r.read().decode('utf-8', 'replace'))
    if not notices:
        raise RuntimeError('chưa đọc được đợt thi nào')
    now = datetime.now(timezone.utc).isoformat(timespec='seconds')
    write_json(os.path.join(dest_dir, 'exam-schedule.json'), {'checkedAt': now, 'notices': notices})
    print(f'[drive-sync] {now} {len(notices)} đợt thi → exam-schedule.json', flush=True)


def sync(dest, folders):
    files, seen = [], set()
    for fid in folders:
        crawl(fid, '', 0, files, seen)
    data = {'updatedAt': datetime.now(timezone.utc).isoformat(timespec='seconds'), 'files': files}
    os.makedirs(os.path.dirname(os.path.abspath(dest)), exist_ok=True)
    write_json(dest, data)
    print(f'[drive-sync] {data["updatedAt"]} {len(files)} ảnh → {dest}', flush=True)


def main():
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    dest = args[0]
    interval = int(args[args.index('--loop') + 1]) if '--loop' in args else 0
    folders = [f.strip() for f in os.environ.get('DRIVE_FOLDERS', '').split(',') if f.strip()]
    if not folders:
        sys.exit('Thiếu biến môi trường DRIVE_FOLDERS')
    while True:
        failed = False
        # Lỗi tạm thời → giữ file cũ, lần sau thử lại
        try:
            sync(dest, folders)
        except Exception as e:
            failed = True
            print(f'[drive-sync] lỗi ảnh Drive: {e}', file=sys.stderr, flush=True)
        try:
            sync_exams(os.path.dirname(os.path.abspath(dest)))
        except Exception as e:
            print(f'[drive-sync] lỗi lịch thi: {e}', file=sys.stderr, flush=True)
        if failed and not interval:
            sys.exit(1)
        if not interval:
            break
        time.sleep(interval)


if __name__ == '__main__':
    main()

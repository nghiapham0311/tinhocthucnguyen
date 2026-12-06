"""Nội dung email gửi học viên (HTML đơn giản, tương thích hộp thư phổ biến + bản chữ thuần)."""
from html import escape

from .config import get_settings
from .mailer import Mail

INK = '#02323d'
AQUA = '#85ced1'
BUTTON = '#097f8c'


def _layout(title: str, paragraphs: list[str], button: tuple[str, str] | None, footnote: str) -> str:
    body = ''.join(f'<p style="margin:0 0 14px;line-height:1.6">{p}</p>' for p in paragraphs)
    if button:
        label, url = button
        body += (
            f'<p style="margin:22px 0"><a href="{escape(url)}" '
            f'style="display:inline-block;padding:12px 22px;border-radius:999px;background:{BUTTON};'
            f'color:#ffffff;font-weight:700;text-decoration:none">{escape(label)}</a></p>'
            f'<p style="margin:0 0 14px;font-size:13px;color:#4a6a6e">Nếu nút không bấm được, '
            f'chép đường dẫn này vào trình duyệt:<br><a href="{escape(url)}" style="color:{BUTTON};'
            f'word-break:break-all">{escape(url)}</a></p>'
        )
    return f'''<!doctype html><html lang="vi"><body style="margin:0;background:#ecf9fb;font-family:Arial,Helvetica,sans-serif;color:{INK}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;border-top:6px solid {AQUA}">
<tr><td style="padding:28px 28px 8px">
<p style="margin:0 0 6px;font-size:13px;font-weight:700;letter-spacing:.06em;color:{BUTTON}">TIN HỌC THỨC NGUYỄN EDU</p>
<h1 style="margin:0 0 18px;font-size:22px;line-height:1.3">{escape(title)}</h1>
{body}
<p style="margin:18px 0 22px;font-size:13px;color:#4a6a6e">{footnote}</p>
</td></tr></table>
<p style="font-size:12px;color:#4a6a6e;margin:14px 0 0">244/33/32 Phú Lợi, Thủ Dầu Một · Zalo 097 3987939</p>
</td></tr></table></body></html>'''


def verify_email(to_email: str, name: str, token: str) -> Mail:
    s = get_settings()
    url = f'{s.public_origin}/xac-thuc-email?token={token}'
    hours = s.verify_token_hours
    return Mail(
        to_email,
        name,
        'Xác nhận email tài khoản học viên',
        _layout(
            'Xác nhận email của anh chị',
            [f'Chào {escape(name)},', 'Anh chị vừa tạo tài khoản học viên. Bấm nút dưới đây để xác nhận email.'],
            ('Xác nhận email', url),
            f'Link có hiệu lực trong {hours} giờ. Nếu anh chị không đăng ký, hãy bỏ qua email này.',
        ),
        f'Chào {name},\n\nBấm link sau để xác nhận email tài khoản học viên ({hours} giờ):\n{url}\n\n'
        'Nếu anh chị không đăng ký, hãy bỏ qua email này.\n\nTin học Thức Nguyễn Edu',
    )


def reset_password(to_email: str, name: str, token: str) -> Mail:
    s = get_settings()
    url = f'{s.public_origin}/dat-lai-mat-khau?token={token}'
    minutes = s.reset_token_minutes
    return Mail(
        to_email,
        name,
        'Đặt lại mật khẩu tài khoản học viên',
        _layout(
            'Đặt lại mật khẩu',
            [f'Chào {escape(name)},', 'Có yêu cầu đặt lại mật khẩu cho tài khoản học viên của anh chị.'],
            ('Đặt mật khẩu mới', url),
            f'Link dùng được một lần trong {minutes} phút. Nếu anh chị không yêu cầu, hãy bỏ qua email này — '
            'mật khẩu hiện tại vẫn giữ nguyên.',
        ),
        f'Chào {name},\n\nBấm link sau để đặt mật khẩu mới (dùng một lần, {minutes} phút):\n{url}\n\n'
        'Nếu anh chị không yêu cầu, hãy bỏ qua email này.\n\nTin học Thức Nguyễn Edu',
    )


def password_changed(to_email: str, name: str) -> Mail:
    return Mail(
        to_email,
        name,
        'Mật khẩu tài khoản học viên vừa được đổi',
        _layout(
            'Mật khẩu vừa được đổi',
            [
                f'Chào {escape(name)},',
                'Mật khẩu tài khoản học viên của anh chị vừa được thay đổi, và các thiết bị khác đã được đăng xuất.',
            ],
            None,
            'Nếu không phải anh chị thực hiện, hãy dùng chức năng "Quên mật khẩu" ngay và nhắn Zalo cho thầy.',
        ),
        f'Chào {name},\n\nMật khẩu tài khoản học viên vừa được thay đổi. Nếu không phải anh chị thực hiện, '
        'hãy dùng chức năng "Quên mật khẩu" ngay và nhắn Zalo 097 3987939.\n\nTin học Thức Nguyễn Edu',
    )


def invite(to_email: str, name: str, token: str, days: int) -> Mail:
    """Admin tạo tài khoản hộ học viên → học viên tự đặt mật khẩu."""
    s = get_settings()
    url = f'{s.public_origin}/dat-lai-mat-khau?token={token}'
    return Mail(
        to_email,
        name,
        'Tài khoản học viên của anh chị đã được tạo',
        _layout(
            'Chào mừng anh chị đến với lớp',
            [
                f'Chào {escape(name)},',
                'Thầy đã tạo tài khoản học viên cho anh chị. Bấm nút dưới đây để đặt mật khẩu, '
                'sau đó đăng nhập bằng email hoặc số điện thoại để xem tài liệu học tập.',
            ],
            ('Đặt mật khẩu', url),
            f'Link có hiệu lực trong {days} ngày và chỉ dùng được một lần.',
        ),
        f'Chào {name},\n\nThầy đã tạo tài khoản học viên cho anh chị. Đặt mật khẩu tại ({days} ngày):\n{url}\n\n'
        'Tin học Thức Nguyễn Edu',
    )

# Mật khẩu cho Docker (KHÔNG commit)

Cần 2 file, mỗi file chỉ chứa mật khẩu, không xuống dòng:

- `db_password` — mật khẩu PostgreSQL (chuỗi ngẫu nhiên)
- `brevo_api_key` — API key Brevo (Brevo → SMTP & API → API Keys). Để trống khi chạy local với MAIL_BACKEND=console
- `sheets_webhook_secret` — mã bí mật dùng chung với Apps Script Google Sheets (≥ 32 ký tự ngẫu nhiên)
- `admin_password` — mật khẩu ban đầu của admin `thucnguyenadmin`
  (chỉ dùng lần đầu tạo admin; đổi mật khẩu trong trang quản trị thì file này không còn tác dụng)

Tạo nhanh mật khẩu database: `python3 -c 'import secrets;print(secrets.token_urlsafe(24),end="")' > db_password`

Trên VPS các file này nằm ở `/etc/tinhocthucnguyen/` (quyền 600), và `.env` cạnh docker-compose.yml có
`SECRETS_DIR=/etc/tinhocthucnguyen`, `PUBLIC_ORIGIN=https://<tên miền>`, `MAIL_BACKEND=brevo`,
`MAIL_FROM_EMAIL=<email người gửi đã xác thực trong Brevo>`.

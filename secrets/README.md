# Mật khẩu cho Docker (KHÔNG commit)

Cần 2 file, mỗi file chỉ chứa mật khẩu, không xuống dòng:

- `db_password` — mật khẩu PostgreSQL (chuỗi ngẫu nhiên)
- `admin_password` — mật khẩu ban đầu của admin `thucnguyenadmin`
  (chỉ dùng lần đầu tạo admin; đổi mật khẩu trong trang quản trị thì file này không còn tác dụng)

Tạo nhanh mật khẩu database: `python3 -c 'import secrets;print(secrets.token_urlsafe(24),end="")' > db_password`

Trên VPS các file này nằm ở `/etc/tinhocthucnguyen/` (quyền 600), và `.env` cạnh docker-compose.yml có
`SECRETS_DIR=/etc/tinhocthucnguyen`.

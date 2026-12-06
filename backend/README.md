# Backend (FastAPI + PostgreSQL)

API cho học viên và trang quản trị. Chạy cùng frontend bằng Docker Compose; nginx của frontend
chuyển `/api/*` vào đây.

| Thành phần | Ghi chú |
|---|---|
| `app/main.py` | Ứng dụng FastAPI. Tài liệu API: `/api/docs` |
| `app/models.py` | Các bảng: students, courses, enrollments, materials, admins, sessions, email_tokens, login_attempts, audit_logs, consultations |
| `app/seed.py` | Dữ liệu ban đầu (khóa học, admin đầu tiên). Chạy mỗi lần khởi động, không ghi đè mật khẩu admin đã đổi |
| `alembic/versions/` | Migration. Đổi `models.py` → tạo migration mới (lệnh bên dưới) |
| `entrypoint.sh` | Khi container khởi động: `alembic upgrade head` → seed → uvicorn (2 worker) |

## Mật khẩu

Đọc từ file, không nằm trong code: `../secrets/db_password`, `../secrets/admin_password`
(trên VPS: `/etc/tinhocthucnguyen/`). Xem `../secrets/README.md`.

## Lệnh thường dùng (chạy ở thư mục gốc dự án)

```sh
export PATH=/Applications/Docker.app/Contents/Resources/bin:$PATH   # macOS, nếu chưa có lệnh docker

docker compose -p tinhoc-local up -d --build          # chạy toàn bộ
curl http://localhost:8080/api/health                 # kiểm tra

# Chạy test (database test riêng, tự tạo và xóa)
docker compose -p tinhoc-local run --rm --no-deps --user root -v "$PWD/backend:/app" \
  --entrypoint sh backend -c "pip install -q -r requirements-dev.txt && python -m pytest -q -p no:cacheprovider tests"

# Tạo migration sau khi sửa models.py
docker compose -p tinhoc-local run --rm --no-deps --user root -v "$PWD/backend:/app" \
  --entrypoint alembic backend revision --autogenerate -m "mô tả thay đổi"

# Vào database
docker exec -it tinhoc-local-postgres-1 psql -U tinhoc -d tinhoc
```

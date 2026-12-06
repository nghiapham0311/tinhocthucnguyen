#!/bin/sh
# Khởi động backend: cập nhật cấu trúc database → dữ liệu ban đầu → chạy API.
set -e

echo "[entrypoint] alembic upgrade head"
alembic upgrade head

echo "[entrypoint] seed"
python -m app.seed

# 2 worker là đủ cho VPS 2GB; proxy-headers để lấy IP thật của người dùng qua nginx.
exec uvicorn app.main:app \
  --host 0.0.0.0 --port 8000 \
  --workers "${WEB_CONCURRENCY:-2}" \
  --proxy-headers --forwarded-allow-ips='*' \
  --no-server-header

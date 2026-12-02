# Ảnh của website

Mỗi ảnh trên web có một **tên vị trí** (ví dụ `phong-may`, `the-khoa-thieu-nhi`, `hero-thieu-nhi-tach-nen`).
Web tìm ảnh theo thứ tự:

1. **Google Drive**: file có tên đúng tên vị trí (đuôi tùy ý) trong 2 thư mục Drive dưới đây.
2. File trong thư mục này: `src/assets/images/<tên-vị-trí>.<đuôi>` (ảnh gốc từ bản demo).

- Logo: https://drive.google.com/drive/folders/1BlTjnVZt2-7uHcA5cLoeSedW6dOsxShs
- Ảnh lớp học: https://drive.google.com/drive/folders/1-jZzAmp1P9kTM7sViLU_2REb8W0NmqWU

Muốn thay một ảnh mà không cần deploy: tải ảnh mới lên Drive, đặt tên đúng tên vị trí
(vd. `phong-may.jpg`). Dịch vụ `drive-sync` cập nhật danh sách ảnh 5 phút/lần.
Tên vị trí = tên file trong thư mục này, bỏ đuôi.

Logo mặc định lấy `logo-ngang.svg` / `logo-ngang-nen-toi.svg` trên Drive (xem `SLOTS` trong `src/images.js`).

Ảnh kết quả thi (đã ẩn danh) nằm ở `public/img/ket-qua-thi/` và **không** lấy từ Drive,
vì thư mục "Kết quả thi" trên Drive là ảnh chưa ẩn danh.

## Chạy ở máy local

`npm run drive:sync` tải danh sách ảnh Drive và lịch thi về `public/drive/` (không commit).

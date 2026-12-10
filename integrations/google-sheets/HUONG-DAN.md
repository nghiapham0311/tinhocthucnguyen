# Ghi form tư vấn và học viên mới vào Google Sheets (Apps Script)

Website lưu mọi dữ liệu trong database (xem ở `/quan-tri`). Script này ghi thêm một bản sang Google Sheets:

| Sự kiện trên website | Tab trong bảng tính | Email báo |
|---|---|---|
| Ai đó gửi form "Đăng ký tư vấn" | **Đăng ký tư vấn** | Có |
| Học viên tự tạo tài khoản, hoặc admin thêm học viên | **Quản lý học viên** | Tùy chọn (`NOTIFY_STUDENTS`) |

Bảng tính: "Đăng ký học Trung tâm"
`https://docs.google.com/spreadsheets/d/1frkYlHSVuO9I8HiHXE42WuCibqHkQ-cPHxbeuEr7Dy4`

## Bước 1 — Khóa quyền xem bảng tính
Bảng tính sẽ chứa họ tên, số điện thoại, email của phụ huynh và học viên.
**Chia sẻ** → *Quyền truy cập chung* → chọn **Bị hạn chế**. Chỉ thêm email những người cần xem.
(Script chạy bằng tài khoản của bạn nên vẫn ghi được khi bảng tính đã khóa.)

## Bước 2 — Dọn tab "Quản lý học viên"
Tab này đang có một ô `93987939` lẻ. Xóa trống toàn bộ tab (giữ lại tab, chỉ xóa nội dung).
Script sẽ tự tạo dòng tiêu đề. Tab "Đăng ký tư vấn" giữ nguyên (tiêu đề đã đúng); dòng thử "ẻdtf" có thể xóa.

## Bước 3 — Dán code
1. Trong bảng tính: **Tiện ích mở rộng → Apps Script**.
2. Mở tệp `Code.gs`, **xóa hết code cũ** (nếu có), dán toàn bộ nội dung file
   `integrations/google-sheets/Code.gs` trong dự án. Bấm 💾 **Lưu**.

## Bước 4 — Điền cấu hình (Script properties)
Bánh răng **Cài đặt dự án** (bên trái) → kéo xuống **Thuộc tính tập lệnh** → **Thêm thuộc tính tập lệnh**:

| Thuộc tính | Giá trị |
|---|---|
| `WEBHOOK_SECRET` | Mã bí mật lấy từ máy chủ (bên dưới) |
| `NOTIFICATION_EMAIL` | Email nhận thông báo, ví dụ `thayth...@gmail.com` (nhiều email cách nhau bằng dấu phẩy) |
| `NOTIFY_STUDENTS` | `true` nếu muốn nhận email cả khi có học viên tạo tài khoản; bỏ trống = không |

Lấy `WEBHOOK_SECRET` (không gửi mã này qua chat). Mở Terminal:
```sh
ssh root@180.93.43.86 'cat /etc/tinhocthucnguyen/sheets_webhook_secret; echo'
```
Chép chuỗi 48 ký tự in ra, dán vào ô giá trị. Bấm **Lưu thuộc tính tập lệnh**.

## Bước 5 — Chạy thử và cấp quyền
1. Quay lại **Trình chỉnh sửa** (biểu tượng `< >`). Ở thanh trên chọn hàm **`testWrite`** → **Chạy**.
2. Google hỏi cấp quyền → chọn tài khoản → nếu thấy "Google chưa xác minh ứng dụng này":
   **Nâng cao → Đi tới … (không an toàn)** → **Cho phép**. (Đây là script của chính bạn.)
3. Kiểm tra: mỗi tab có thêm 1 "Dòng thử", hộp thư nhận email "Đăng ký tư vấn mới: Dòng thử".
   Xóa 2 dòng thử đi.

## Bước 6 — Triển khai thành Ứng dụng web
1. **Triển khai → Tùy chọn triển khai mới**.
2. Bánh răng cạnh "Chọn loại" → **Ứng dụng web**.
3. Mô tả: `website`. **Thực thi dưới dạng: Tôi**. **Người có quyền truy cập: Bất kỳ ai**.
   ("Bất kỳ ai" chỉ là ai cũng gọi được link; script từ chối mọi yêu cầu không có đúng mã bí mật.)
4. **Triển khai** → chép **URL ứng dụng web** (dạng `https://script.google.com/macros/s/…/exec`).
5. Gửi URL này cho người quản trị kỹ thuật (URL không phải bí mật, mã bí mật mới là thứ cần giữ).

## Bước 7 — Bật trên máy chủ (người quản trị kỹ thuật)
Thêm vào `/opt/tinhocthucnguyen/.env` trên VPS:
```
SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/…/exec
```
rồi khởi động lại backend. Thử gửi form tư vấn trên website → dòng mới xuất hiện trong ~5 giây.

## Khi sửa script sau này
Sửa code xong: **Triển khai → Quản lý các bản triển khai** → ✏️ bản đang dùng → *Phiên bản*: **Phiên bản mới** →
**Triển khai**. Làm vậy URL giữ nguyên (tạo "Tùy chọn triển khai mới" sẽ ra URL khác).

## Xử lý sự cố
- Cột *Trạng thái email* là `Gửi lỗi`: chạy hàm **`retryEmails`** trong trình soạn script.
- Không thấy dòng mới: xem log backend (`docker logs tinhocthucnguyen-backend-1 | grep sheets`).
  `forbidden` = mã bí mật không khớp; `Dòng tiêu đề … không khớp` = tab bị sửa tiêu đề (xóa trống tab).
- Dữ liệu vẫn luôn có trong trang quản trị `/quan-tri`, kể cả khi Google Sheets lỗi.

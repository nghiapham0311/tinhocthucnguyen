// Gọi API quản trị. Dùng lại api() của site (cookie, JSON, lỗi {detail, field}).
// Mọi lỗi 401 (trừ lúc đăng nhập) = phiên quản trị hết hạn → báo cho AdminAuth để quay về màn đăng nhập.
import { api } from '../api.js';

let onUnauthorized = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

export async function adminApi(path, opts = {}) {
  try {
    return await api(`/api/admin${path}`, opts);
  } catch (err) {
    if (err.status === 401 && path !== '/login' && onUnauthorized) onUnauthorized();
    throw err;
  }
}

// Tải tệp (multipart) bằng XMLHttpRequest để có tiến độ tải lên.
// Không tự đặt Content-Type — trình duyệt tự thêm boundary. Lỗi trả về giống api(): {status, detail, field}.
export function adminUpload(path, formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/admin${path}`);
    xhr.setRequestHeader('Accept', 'application/json');
    if (onProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)));
      };
    }
    const fail = (status, detail, field) => {
      const err = new Error(detail);
      err.status = status;
      err.detail = detail;
      err.field = field || null;
      if (status === 401 && onUnauthorized) onUnauthorized();
      reject(err);
    };
    xhr.onerror = () => fail(0, 'Chưa kết nối được máy chủ. Vui lòng thử lại.');
    xhr.onabort = () => fail(0, 'Đã hủy tải tệp.');
    xhr.onload = () => {
      let data = null;
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        data = null;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
        return;
      }
      let detail = typeof data?.detail === 'string' && data.detail ? data.detail : '';
      if (!detail) detail = xhr.status === 413 ? 'Tệp quá lớn (tối đa 50 MB).' : 'Có lỗi xảy ra. Vui lòng thử lại.';
      fail(xhr.status, detail, typeof data?.field === 'string' ? data.field : null);
    };
    xhr.send(formData);
  });
}

// Tạo chuỗi query, bỏ các giá trị rỗng.
export function toQuery(params) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
}

// ===== Ngày giờ: dd/mm/yyyy HH:mm theo giờ Việt Nam =====
const TZ = 'Asia/Ho_Chi_Minh';
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function parseDate(value) {
  if (!value) return null;
  let s = String(value);
  // Chuỗi ngày giờ không kèm múi giờ → coi là UTC (máy chủ lưu UTC).
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) s = `${s.replace(' ', 'T')}Z`;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

const dtFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function fmtDateTime(value) {
  const d = parseDate(value);
  if (!d) return '—';
  const p = Object.fromEntries(dtFmt.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
}

// Ngày (hạn khóa học): "YYYY-MM-DD" hiển thị nguyên ngày, không đổi múi giờ.
export function fmtDate(value) {
  if (!value) return '—';
  const s = String(value);
  const head = s.slice(0, 10);
  if (DATE_ONLY.test(s) || DATE_ONLY.test(head)) {
    const [y, m, d] = head.split('-');
    return `${d}/${m}/${y}`;
  }
  return fmtDateTime(value).slice(0, 10);
}

// Giá trị cho <input type="date">
export function toDateInput(value) {
  if (!value) return '';
  const head = String(value).slice(0, 10);
  return DATE_ONLY.test(head) ? head : '';
}

export const ACTION_LABELS = {
  'student.create': 'Tạo học viên',
  'student.update': 'Sửa thông tin học viên',
  'student.lock': 'Khóa tài khoản',
  'student.unlock': 'Mở khóa tài khoản',
  'student.delete': 'Xóa tài khoản',
  'student.send_reset': 'Gửi email đặt lại mật khẩu',
  'student.verify_email': 'Đánh dấu đã xác nhận email',
  'course.grant': 'Cấp / gia hạn khóa học',
  'course.revoke': 'Thu hồi khóa học',
  'consultation.update': 'Cập nhật đăng ký tư vấn',
  'material.create': 'Thêm tài liệu',
  'material.upload': 'Tải tệp tài liệu lên',
  'material.update': 'Sửa tài liệu',
  'material.replace_file': 'Thay tệp tài liệu',
  'material.reorder': 'Sắp xếp tài liệu',
  'material.delete': 'Xóa tài liệu',
  'admin.login': 'Quản trị viên đăng nhập',
  'admin.change_password': 'Quản trị viên đổi mật khẩu',
};

export function actionLabel(action) {
  return ACTION_LABELS[action] || action;
}

export function detailText(detail) {
  if (detail === null || detail === undefined || detail === '') return '';
  if (typeof detail === 'string') return detail;
  if (typeof detail === 'object') {
    return Object.entries(detail)
      .map(([k, v]) => `${k}: ${typeof v === 'object' && v !== null ? JSON.stringify(v) : v}`)
      .join(' · ');
  }
  return String(detail);
}

export const CONSULT_STATUS = {
  new: 'Mới',
  contacted: 'Đã liên hệ',
  done: 'Xong',
};

export function errText(err) {
  return err?.detail || err?.message || 'Có lỗi xảy ra. Vui lòng thử lại.';
}

// ===== Kiểm tra dữ liệu (máy chủ vẫn là nơi quyết định) =====
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function vName(v) {
  const n = String(v || '').trim().length;
  if (!n) return 'Nhập họ tên học viên.';
  if (n < 2 || n > 120) return 'Họ tên cần từ 2 đến 120 ký tự.';
  return null;
}
export function vEmail(v) {
  const s = String(v || '').trim();
  if (!s) return 'Nhập email.';
  if (!EMAIL_RE.test(s)) return 'Email chưa đúng định dạng.';
  return null;
}
export function vPhone(v) {
  let p = String(v || '').replace(/[\s.\-()]/g, '');
  if (!p) return 'Nhập số điện thoại.';
  if (p.startsWith('+84')) p = `0${p.slice(3)}`;
  if (!/^0\d{9}$/.test(p)) return 'Số điện thoại cần 10 số, ví dụ 0973 987 939.';
  return null;
}

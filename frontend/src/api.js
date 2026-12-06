// Gọi API tài khoản học viên (cùng origin, phiên đăng nhập bằng cookie).
// Lỗi từ máy chủ có dạng {"detail": "...", "field": "..."} — detail đã là câu tiếng Việt để hiện ra.

const NETWORK_ERROR = 'Chưa kết nối được máy chủ. Anh chị thử lại giúp thầy nhé.';
const UNKNOWN_ERROR = 'Có lỗi xảy ra. Anh chị thử lại sau ít phút giúp thầy nhé.';

function apiError(status, detail, field, code) {
  const err = new Error(detail);
  err.status = status;
  err.detail = detail;
  err.field = field || null;
  err.code = code || null;
  return err;
}

export async function api(path, { method = 'GET', body } = {}) {
  const upper = method.toUpperCase();
  const init = { method: upper, credentials: 'same-origin', headers: { Accept: 'application/json' } };
  if (upper !== 'GET' && upper !== 'HEAD') {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body ?? {});
  }

  let res;
  try {
    res = await fetch(path, init);
  } catch {
    throw apiError(0, NETWORK_ERROR);
  }

  let data = null;
  if (res.status !== 204) {
    const text = await res.text().catch(() => '');
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
  }

  if (!res.ok) {
    const detail = typeof data?.detail === 'string' && data.detail ? data.detail : UNKNOWN_ERROR;
    throw apiError(
      res.status,
      detail,
      typeof data?.field === 'string' ? data.field : null,
      typeof data?.code === 'string' ? data.code : null
    );
  }
  return data;
}

// ===== Kiểm tra dữ liệu phía trình duyệt (máy chủ vẫn là nơi quyết định) =====

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizePhone(raw) {
  let p = String(raw || '').replace(/[\s.\-()]/g, '');
  if (p.startsWith('+84')) p = `0${p.slice(3)}`;
  else if (p.startsWith('84') && p.length === 11) p = `0${p.slice(2)}`;
  return p;
}

export function checkFullName(v) {
  const n = v.trim().length;
  if (!n) return 'Anh chị nhập họ tên giúp thầy nhé.';
  if (n < 2 || n > 120) return 'Họ tên cần từ 2 đến 120 ký tự.';
  return null;
}

export function checkEmail(v) {
  const s = v.trim();
  if (!s) return 'Anh chị nhập email giúp thầy nhé.';
  if (!EMAIL_RE.test(s)) return 'Email chưa đúng định dạng.';
  return null;
}

export function checkPhone(v) {
  if (!v.trim()) return 'Anh chị nhập số điện thoại giúp thầy nhé.';
  if (!/^0(3|5|7|8|9)\d{8}$/.test(normalizePhone(v))) return 'Số điện thoại di động chưa đúng (10 số, ví dụ 0973 987 939).';
  return null;
}

export function checkPassword(v) {
  if (!v) return 'Anh chị nhập mật khẩu giúp thầy nhé.';
  if (v.length < 8) return 'Mật khẩu cần tối thiểu 8 ký tự.';
  if (v.length > 128) return 'Mật khẩu tối đa 128 ký tự.';
  return null;
}

export function checkConfirm(password, confirm) {
  if (!confirm) return 'Anh chị nhập lại mật khẩu giúp thầy nhé.';
  if (password !== confirm) return 'Hai mật khẩu chưa khớp nhau.';
  return null;
}

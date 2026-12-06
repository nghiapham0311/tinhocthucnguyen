import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { api } from './api.js';

// ===== Trạng thái đăng nhập học viên =====
// status: 'loading' (đang hỏi máy chủ) | 'in' (đã đăng nhập) | 'out' (chưa đăng nhập)

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', me: null });

  const setMe = useCallback((me) => {
    setState({ status: me ? 'in' : 'out', me: me || null });
  }, []);

  const refresh = useCallback(async () => {
    try {
      const me = await api('/api/auth/me');
      setMe(me);
      return me;
    } catch {
      // 401 = chưa đăng nhập; lỗi mạng cũng coi như chưa đăng nhập để hiện form.
      setMe(null);
      return null;
    }
  }, [setMe]);

  const logout = useCallback(async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      if (err.status !== 401) throw err;
    }
    setMe(null);
  }, [setMe]);

  // Chỉ hỏi máy chủ một lần khi mở trang (StrictMode chạy effect 2 lần nên có cờ chặn).
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({ status: state.status, me: state.me, refresh, setMe, logout }),
    [state, refresh, setMe, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải dùng bên trong <AuthProvider>');
  return ctx;
}

// ===== Form dùng chung cho các trang tài khoản =====

export function useForm(initial) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null); // { type: 'success' | 'error', text }
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const formRef = useRef(null);

  const focusField = (name) => {
    const el = formRef.current?.elements.namedItem(name);
    if (el && typeof el.focus === 'function') el.focus();
  };

  const bind = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e) => {
      const v = e.target.value;
      setValues((prev) => ({ ...prev, [name]: v }));
      setErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev));
    },
  });

  // validate(values) → { tênÔ: 'lỗi' | null } theo thứ tự ô trên form
  // action(values)   → câu báo thành công (hoặc không trả gì)
  const submit = (validate, action) => async (e) => {
    e.preventDefault();
    if (busyRef.current) return;
    const found = Object.entries(validate ? validate(values) : {}).filter(([, msg]) => msg);
    setResult(null);
    setErrors(Object.fromEntries(found));
    if (found.length) {
      focusField(found[0][0]);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      const text = await action(values);
      if (text) setResult({ type: 'success', text });
    } catch (err) {
      const detail = err?.detail || 'Có lỗi xảy ra. Anh chị thử lại sau ít phút giúp thầy nhé.';
      if (err?.field && Object.prototype.hasOwnProperty.call(values, err.field)) {
        setErrors({ [err.field]: detail });
        focusField(err.field);
      } else {
        setResult({ type: 'error', text: detail });
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return { values, setValues, errors, result, setResult, busy, formRef, bind, submit };
}

export function Field({ label, hint, error, type = 'text', ...input }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [errId, hintId].filter(Boolean).join(' ') || undefined;
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      {error && (
        <p id={errId} className="auth-field__error">
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="auth-field__hint">
          {hint}
        </p>
      )}
    </div>
  );
}

export function PasswordField({ label, hint, error, ...input }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [errId, hintId].filter(Boolean).join(' ') || undefined;
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="auth-password">
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          {...input}
        />
        <button
          type="button"
          className="auth-password__toggle"
          aria-controls={id}
          aria-pressed={shown}
          onClick={() => setShown((v) => !v)}
        >
          {shown ? 'Ẩn' : 'Hiện'}
          <span className="auth-sr"> mật khẩu</span>
        </button>
      </div>
      {error && (
        <p id={errId} className="auth-field__error">
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="auth-field__hint">
          {hint}
        </p>
      )}
    </div>
  );
}

// Hai vùng thông báo luôn có mặt trong DOM để trình đọc màn hình đọc được khi nội dung đổi.
export function FormResult({ result }) {
  return (
    <>
      <p className="auth-msg auth-msg--success" role="status">
        {result?.type === 'success' ? result.text : ''}
      </p>
      <p className="auth-msg auth-msg--error" role="alert">
        {result?.type === 'error' ? result.text : ''}
      </p>
    </>
  );
}

export function SubmitButton({ busy, children, busyText, className = 'auth-btn' }) {
  return (
    <button type="submit" className={className} disabled={busy} aria-busy={busy}>
      {busy ? busyText || 'Đang gửi…' : children}
    </button>
  );
}

// Lấy tên gọi (chữ cuối của họ tên tiếng Việt), ví dụ "Nguyễn Văn Thức" → "Thức".
export function givenName(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : '';
}

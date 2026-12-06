import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { fmtDate } from './adminApi.js';

// ===== Vòng quay chờ =====
export function Spinner({ label = 'Đang tải…', inline = false }) {
  return (
    <span className={inline ? 'adm-spinner adm-spinner--inline' : 'adm-spinner'} role="status">
      <span className="adm-spinner__dot" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

// Khung xám giả bảng trong lúc chờ dữ liệu
export function SkeletonRows({ rows = 5, cols = 5 }) {
  return (
    <div className="adm-skeleton" aria-hidden="true">
      {Array.from({ length: rows }, (_, r) => (
        <div className="adm-skeleton__row" key={r} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
          {Array.from({ length: cols }, (_, c) => (
            <span key={c} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="adm-empty">
      <p className="adm-empty__title">{title}</p>
      {children && <div className="adm-empty__text">{children}</div>}
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="adm-alert adm-alert--error" role="alert">
      <span>{error}</span>
      {onRetry && (
        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={onRetry}>
          Thử lại
        </button>
      )}
    </div>
  );
}

// Nút có trạng thái bận
export function Btn({ busy = false, busyText, variant = 'primary', size, className = '', children, disabled, type = 'button', ...rest }) {
  const cls = ['adm-btn', `adm-btn--${variant}`, size ? `adm-btn--${size}` : '', className].filter(Boolean).join(' ');
  return (
    <button type={type} className={cls} disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
      {busy && <span className="adm-spinner__dot adm-spinner__dot--btn" aria-hidden="true" />}
      {busy && busyText ? busyText : children}
    </button>
  );
}

// ===== Hộp thoại (thẻ <dialog> gốc: giữ focus bên trong, Esc để đóng) =====
export function Modal({ open, onClose, title, children, size = 'md', busy = false }) {
  const ref = useRef(null);
  const returnFocus = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      returnFocus.current = document.activeElement;
      d.showModal();
      const target = d.querySelector('[data-autofocus]');
      if (target) target.focus();
    } else if (!open && d.open) {
      d.close();
      const el = returnFocus.current;
      returnFocus.current = null;
      if (el && document.contains(el)) el.focus();
    }
  }, [open]);

  // Gỡ trang khi hộp thoại đang mở → trả focus
  useEffect(
    () => () => {
      const el = returnFocus.current;
      if (el && document.contains(el)) el.focus();
    },
    []
  );

  const requestClose = () => {
    if (!busy) onClose();
  };

  return (
    <dialog
      ref={ref}
      className={`adm-dialog adm-dialog--${size}`}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      onMouseDown={(e) => {
        // Bấm ra vùng tối bên ngoài → đóng
        if (e.target === ref.current) requestClose();
      }}
    >
      {open && (
        <div className="adm-dialog__inner">
          <div className="adm-dialog__head">
            <h2 id={titleId} className="no-display adm-dialog__title">
              {title}
            </h2>
            <button type="button" className="adm-dialog__close" onClick={requestClose} disabled={busy} aria-label="Đóng">
              ×
            </button>
          </div>
          <div className="adm-dialog__body">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function ConfirmDialog({ open, title, children, confirmText = 'Xác nhận', danger = false, busy = false, onConfirm, onClose, confirmDisabled = false }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm" busy={busy}>
      <div className="adm-confirm">{children}</div>
      <div className="adm-dialog__actions">
        <Btn variant="ghost" onClick={onClose} disabled={busy} data-autofocus={danger ? true : undefined}>
          Hủy
        </Btn>
        <Btn variant={danger ? 'danger' : 'primary'} busy={busy} disabled={confirmDisabled} onClick={onConfirm} data-autofocus={danger ? undefined : true}>
          {confirmText}
        </Btn>
      </div>
    </Modal>
  );
}

// ===== Thông báo nổi (toast) =====
const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const seq = useRef(0);

  const dismiss = useCallback((id) => setItems((prev) => prev.filter((t) => t.id !== id)), []);

  const toast = useCallback(
    (text, type = 'success') => {
      const id = ++seq.current;
      setItems((prev) => [...prev.slice(-3), { id, text, type }]);
      setTimeout(() => dismiss(id), type === 'error' ? 8000 : 5000);
    },
    [dismiss]
  );

  const value = useMemo(() => toast, [toast]);
  const render = (type) =>
    items
      .filter((t) => (type === 'error' ? t.type === 'error' : t.type !== 'error'))
      .map((t) => (
        <div key={t.id} className={`adm-toast adm-toast--${t.type}`}>
          <span>{t.text}</span>
          <button type="button" className="adm-toast__close" onClick={() => dismiss(t.id)} aria-label="Đóng thông báo">
            ×
          </button>
        </div>
      ));

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="adm-toasts">
        <div role="status" aria-live="polite">
          {render('success')}
        </div>
        <div role="alert" aria-live="assertive">
          {render('error')}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast phải dùng bên trong <ToastProvider>');
  return ctx;
}

// ===== Phân trang =====
export function Pagination({ page, pageSize, total, onPage, disabled = false }) {
  const pages = Math.max(1, Math.ceil((total || 0) / (pageSize || 1)));
  if (!total) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav className="adm-pager" aria-label="Phân trang">
      <span className="adm-pager__info">
        {from}–{to} / {total.toLocaleString('vi-VN')}
      </span>
      <div className="adm-pager__btns">
        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}>
          ← Trước
        </button>
        <span className="adm-pager__page" aria-current="page">
          Trang {page} / {pages}
        </span>
        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" disabled={disabled || page >= pages} onClick={() => onPage(page + 1)}>
          Sau →
        </button>
      </div>
    </nav>
  );
}

// ===== Nhãn trạng thái / khóa học =====
export function StatusBadges({ student }) {
  return (
    <span className="adm-badges">
      {student.status === 'locked' ? (
        <span className="adm-badge adm-badge--danger">Bị khóa</span>
      ) : (
        <span className="adm-badge adm-badge--ok">Đang hoạt động</span>
      )}
      {!student.email_verified && <span className="adm-badge adm-badge--warn">Chưa xác nhận email</span>}
    </span>
  );
}

export function CourseChips({ courses }) {
  if (!courses?.length) return <span className="adm-muted">—</span>;
  return (
    <ul className="adm-chips">
      {courses.map((c) => (
        <li
          key={c.code}
          className={c.active ? 'adm-chip' : 'adm-chip adm-chip--off'}
          title={`${c.title}${c.expires_at ? ` · hạn ${fmtDate(c.expires_at)}` : ''}${c.active ? '' : ' (đã hết hạn)'}`}
        >
          {c.title || c.code}
          {!c.active && <span className="sr-only"> (đã hết hạn)</span>}
        </li>
      ))}
    </ul>
  );
}

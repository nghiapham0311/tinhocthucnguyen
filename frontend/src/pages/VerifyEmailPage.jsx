import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ROUTES } from '../data.js';
import { api } from '../api.js';
import { FormResult, useAuth } from '../auth.jsx';
import './listing.css';
import './auth.css';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { status, me, refresh, setMe } = useAuth();
  const [state, setState] = useState(token ? 'pending' : 'missing'); // pending | ok | error | missing
  const [error, setError] = useState('');
  const sent = useRef(false);

  // Gửi token đúng một lần (StrictMode chạy effect 2 lần ở chế độ dev).
  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    api('/api/auth/verify-email', { method: 'POST', body: { token } })
      .then(() => {
        setState('ok');
        refresh();
      })
      .catch((err) => {
        setError(err.detail);
        setState('error');
      });
  }, [token, refresh]);

  const [resendBusy, setResendBusy] = useState(false);
  const [resendResult, setResendResult] = useState(null);
  const resend = async () => {
    if (resendBusy) return;
    setResendBusy(true);
    setResendResult(null);
    try {
      await api('/api/auth/resend-verification', { method: 'POST' });
      setResendResult({ type: 'success', text: `Đã gửi lại email xác nhận tới ${me?.email || 'email của anh chị'}.` });
    } catch (err) {
      if (err.status === 401) setMe(null);
      setResendResult({ type: 'error', text: err.detail });
    } finally {
      setResendBusy(false);
    }
  };

  return (
    <div className="course-shell pg-listing pg-auth">
      <section className="auth-page wrap" aria-labelledby="verify-title">
        <h1 id="verify-title">Xác nhận email</h1>
        <div className="auth-card" aria-busy={state === 'pending'}>
          <div role="status">
            {state === 'pending' && <p className="auth-lead">Thầy đang xác nhận email của anh chị…</p>}
            {state === 'ok' && (
              <p className="auth-result auth-result--ok">Đã xác nhận email. Anh chị có thể mở tài liệu học rồi.</p>
            )}
          </div>
          <div role="alert">
            {state === 'error' && <p className="auth-result auth-result--error">{error}</p>}
            {state === 'missing' && (
              <p className="auth-result auth-result--error">
                Link xác nhận bị thiếu. Anh chị mở lại link trong email giúp thầy nhé.
              </p>
            )}
          </div>

          {state === 'ok' && (
            <Link className="auth-btn" to={ROUTES.student}>
              Vào trang học viên
            </Link>
          )}

          {(state === 'error' || state === 'missing') &&
            (status === 'in' && !me?.email_verified ? (
              <div className="auth-actions">
                <button
                  type="button"
                  className="auth-btn"
                  onClick={resend}
                  disabled={resendBusy}
                  aria-busy={resendBusy}
                >
                  {resendBusy ? 'Đang gửi…' : 'Gửi lại email xác nhận'}
                </button>
                <FormResult result={resendResult} />
              </div>
            ) : (
              <p className="auth-switch">
                {status === 'in' ? (
                  <Link to={ROUTES.student}>Về trang học viên</Link>
                ) : (
                  <>
                    Anh chị <Link to={ROUTES.student}>đăng nhập</Link> để gửi lại email xác nhận.
                  </>
                )}
              </p>
            ))}
        </div>
      </section>
    </div>
  );
}

import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Field, FormResult, PasswordField, SubmitButton, useForm } from '../../auth.jsx';
import { adminApi } from '../adminApi.js';
import { useAdmin } from '../AdminAuth.jsx';
import { Spinner } from '../ui.jsx';

function safeFrom(from) {
  return typeof from === 'string' && from.startsWith('/quan-tri') && !from.startsWith('/quan-tri/dang-nhap') ? from : '/quan-tri';
}

export default function LoginPage() {
  const { status, expired, setMe } = useAdmin();
  const location = useLocation();
  const navigate = useNavigate();
  const from = safeFrom(location.state?.from);
  const form = useForm({ username: '', password: '' });
  const { bind, submit, busy, result, formRef } = form;

  if (status === 'loading') {
    return (
      <div className="adm-center">
        <Spinner />
      </div>
    );
  }
  if (status === 'in') return <Navigate to={from} replace />;

  const onSubmit = submit(
    (v) => ({
      username: v.username.trim() ? null : 'Nhập tên đăng nhập.',
      password: v.password ? null : 'Nhập mật khẩu.',
    }),
    async (v) => {
      const me = await adminApi('/login', { method: 'POST', body: { username: v.username.trim(), password: v.password } });
      setMe(me);
      navigate(from, { replace: true });
    }
  );

  return (
    <div className="adm-login">
      <div className="adm-login__card">
        <p className="adm-login__brand">Tin học Thức Nguyễn Edu</p>
        <h1 className="no-display adm-login__title">Đăng nhập quản trị</h1>
        {expired && !result && (
          <p className="adm-alert adm-alert--info" role="status">
            Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.
          </p>
        )}
        <form ref={formRef} onSubmit={onSubmit} noValidate className="adm-form">
          <FormResult result={result} />
          <Field label="Tên đăng nhập" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus {...bind('username')} />
          <PasswordField label="Mật khẩu" autoComplete="current-password" {...bind('password')} />
          <SubmitButton busy={busy} busyText="Đang đăng nhập…" className="adm-btn adm-btn--primary adm-btn--block">
            Đăng nhập
          </SubmitButton>
        </form>
        <p className="adm-login__back">
          <a href="/">← Về website</a>
        </p>
      </div>
    </div>
  );
}

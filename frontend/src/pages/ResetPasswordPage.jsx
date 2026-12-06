import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ROUTES } from '../data.js';
import { api, checkConfirm, checkPassword } from '../api.js';
import { FormResult, PasswordField, SubmitButton, useAuth, useForm } from '../auth.jsx';
import './listing.css';
import './auth.css';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const { setMe } = useAuth();
  // "password" là tên trường máy chủ trả về khi mật khẩu yếu (422).
  const form = useForm({ password: '', confirm: '' });

  const onSubmit = form.submit(
    (v) => ({
      password: checkPassword(v.password),
      confirm: checkConfirm(v.password, v.confirm),
    }),
    async (v) => {
      await api('/api/auth/reset-password', { method: 'POST', body: { token, password: v.password } });
      // Máy chủ đã đăng xuất mọi phiên → về trang đăng nhập.
      setMe(null);
      navigate(ROUTES.student, { state: { notice: 'Đã đặt lại mật khẩu. Anh chị đăng nhập lại nhé.' } });
    }
  );

  return (
    <div className="course-shell pg-listing pg-auth">
      <section className="auth-page wrap" aria-labelledby="reset-title">
        <h1 id="reset-title">Đặt lại mật khẩu</h1>
        <div className="auth-card">
          {token ? (
            <>
              <h2 className="no-display auth-card__title">Tạo mật khẩu mới</h2>
              <form ref={form.formRef} onSubmit={onSubmit} noValidate>
                <PasswordField
                  label="Mật khẩu mới"
                  autoComplete="new-password"
                  hint="Tối thiểu 8 ký tự"
                  maxLength={128}
                  {...form.bind('password')}
                />
                <PasswordField
                  label="Nhập lại mật khẩu mới"
                  autoComplete="new-password"
                  maxLength={128}
                  {...form.bind('confirm')}
                />
                <SubmitButton busy={form.busy} busyText="Đang lưu…">
                  Lưu mật khẩu mới
                </SubmitButton>
                <FormResult result={form.result} />
              </form>
              {form.result?.type === 'error' && (
                <p className="auth-switch">
                  Link hết hạn? <Link to={ROUTES.forgot}>Gửi lại link đặt mật khẩu</Link>
                </p>
              )}
            </>
          ) : (
            <>
              <h2 className="no-display auth-card__title">Link chưa đúng</h2>
              <p className="auth-lead">
                Link đặt lại mật khẩu bị thiếu hoặc không đầy đủ. Anh chị mở lại link trong email, hoặc xin link mới nhé.
              </p>
              <Link className="auth-btn" to={ROUTES.forgot}>
                Xin link mới
              </Link>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

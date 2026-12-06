import { Link } from 'react-router-dom';
import { ROUTES } from '../data.js';
import { api, checkEmail } from '../api.js';
import { Field, FormResult, SubmitButton, useForm } from '../auth.jsx';
import './listing.css';
import './auth.css';

const SENT = 'Nếu email có trong hệ thống, bạn sẽ nhận được link đặt lại mật khẩu trong vài phút.';

export default function ForgotPasswordPage() {
  const form = useForm({ email: '' });

  const onSubmit = form.submit(
    (v) => ({ email: checkEmail(v.email) }),
    async (v) => {
      await api('/api/auth/forgot-password', { method: 'POST', body: { email: v.email.trim() } });
      return SENT;
    }
  );

  return (
    <div className="course-shell pg-listing pg-auth">
      <section className="auth-page wrap" aria-labelledby="forgot-title">
        <h1 id="forgot-title">Quên mật khẩu</h1>
        <div className="auth-card">
          <h2 className="no-display auth-card__title">Lấy lại mật khẩu</h2>
          <p className="auth-lead">Anh chị nhập email đã đăng ký. Thầy sẽ gửi link để đặt mật khẩu mới.</p>
          <form ref={form.formRef} onSubmit={onSubmit} noValidate>
            <Field
              label="Email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              {...form.bind('email')}
            />
            <SubmitButton busy={form.busy}>Gửi link đặt lại</SubmitButton>
            <FormResult result={form.result} />
          </form>
          <p className="auth-switch">
            Nhớ ra rồi? <Link to={ROUTES.student}>Quay lại đăng nhập</Link>
          </p>
        </div>
      </section>
    </div>
  );
}

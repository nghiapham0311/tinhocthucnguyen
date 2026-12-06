import { Link, useNavigate } from 'react-router-dom';
import { ROUTES } from '../data.js';
import { api, checkConfirm, checkEmail, checkFullName, checkPassword, checkPhone } from '../api.js';
import { Field, FormResult, PasswordField, SubmitButton, useAuth, useForm } from '../auth.jsx';
import './listing.css';
import './auth.css';

export default function RegisterPage() {
  const { setMe } = useAuth();
  const navigate = useNavigate();
  const form = useForm({ full_name: '', phone: '', email: '', password: '', confirm: '' });

  const onSubmit = form.submit(
    (v) => ({
      full_name: checkFullName(v.full_name),
      phone: checkPhone(v.phone),
      email: checkEmail(v.email),
      password: checkPassword(v.password),
      confirm: checkConfirm(v.password, v.confirm),
    }),
    async (v) => {
      const me = await api('/api/auth/register', {
        method: 'POST',
        body: {
          full_name: v.full_name.trim(),
          email: v.email.trim(),
          phone: v.phone.trim(),
          password: v.password,
        },
      });
      setMe(me);
      const email = me?.email || v.email.trim();
      navigate(ROUTES.student, {
        state: {
          notice: `Đã tạo tài khoản. Thầy đã gửi email xác nhận tới ${email} — anh chị mở email và bấm vào link để xác nhận nhé.`,
        },
      });
    }
  );

  return (
    <div className="course-shell pg-listing pg-auth">
      <section className="auth-page wrap" aria-labelledby="register-title">
        <h1 id="register-title">Đăng ký tài khoản</h1>
        <div className="auth-card">
          <h2 className="no-display auth-card__title">Tạo tài khoản học viên</h2>
          <p className="auth-lead">Anh chị điền thông tin bên dưới. Thầy sẽ cấp quyền học sau khi anh chị đăng ký lớp.</p>
          <form ref={form.formRef} onSubmit={onSubmit} noValidate>
            <Field label="Họ và tên" autoComplete="name" maxLength={120} {...form.bind('full_name')} />
            <Field label="Số điện thoại" type="tel" inputMode="tel" autoComplete="tel" {...form.bind('phone')} />
            <Field
              label="Email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              {...form.bind('email')}
            />
            <PasswordField
              label="Mật khẩu"
              autoComplete="new-password"
              hint="Tối thiểu 8 ký tự"
              maxLength={128}
              {...form.bind('password')}
            />
            <PasswordField label="Nhập lại mật khẩu" autoComplete="new-password" maxLength={128} {...form.bind('confirm')} />
            <SubmitButton busy={form.busy} busyText="Đang tạo tài khoản…">
              Đăng ký
            </SubmitButton>
            <FormResult result={form.result} />
          </form>
          <p className="auth-switch">
            Đã có tài khoản? <Link to={ROUTES.student}>Đăng nhập</Link>
          </p>
        </div>
      </section>
    </div>
  );
}

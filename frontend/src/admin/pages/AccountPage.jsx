import { FormResult, PasswordField, SubmitButton, useForm } from '../../auth.jsx';
import { adminApi, fmtDateTime } from '../adminApi.js';
import { useAdmin } from '../AdminAuth.jsx';

const EMPTY = { current_password: '', new_password: '', confirm: '' };

export default function AccountPage() {
  const { me } = useAdmin();
  const form = useForm(EMPTY);
  const { bind, submit, busy, result, formRef, setValues } = form;

  const onSubmit = submit(
    (v) => ({
      current_password: v.current_password ? null : 'Nhập mật khẩu hiện tại.',
      new_password: !v.new_password
        ? 'Nhập mật khẩu mới.'
        : v.new_password.length < 10
          ? 'Mật khẩu mới cần tối thiểu 10 ký tự.'
          : v.new_password === v.current_password
            ? 'Mật khẩu mới cần khác mật khẩu hiện tại.'
            : null,
      confirm: !v.confirm ? 'Nhập lại mật khẩu mới.' : v.confirm !== v.new_password ? 'Hai mật khẩu mới chưa khớp nhau.' : null,
    }),
    async (v) => {
      await adminApi('/change-password', {
        method: 'POST',
        body: { current_password: v.current_password, new_password: v.new_password },
      });
      setValues(EMPTY);
      return 'Đã đổi mật khẩu quản trị.';
    }
  );

  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <h1 className="no-display adm-h1">Tài khoản quản trị</h1>
      </header>
      <div className="adm-grid-2">
        <section className="adm-card" aria-labelledby="acc-info">
          <h2 id="acc-info" className="no-display adm-h2">
            Thông tin
          </h2>
          <dl className="adm-dl">
            <dt>Tên đăng nhập</dt>
            <dd>{me?.username}</dd>
            <dt>Đăng nhập gần nhất</dt>
            <dd>{me?.last_login_at ? fmtDateTime(me.last_login_at) : '—'}</dd>
          </dl>
        </section>
        <section className="adm-card" aria-labelledby="acc-pw">
          <h2 id="acc-pw" className="no-display adm-h2">
            Đổi mật khẩu
          </h2>
          <form ref={formRef} onSubmit={onSubmit} noValidate className="adm-form">
            <FormResult result={result} />
            <input type="text" name="username" autoComplete="username" value={me?.username || ''} readOnly hidden />
            <PasswordField label="Mật khẩu hiện tại" autoComplete="current-password" {...bind('current_password')} />
            <PasswordField label="Mật khẩu mới" autoComplete="new-password" hint="Tối thiểu 10 ký tự." {...bind('new_password')} />
            <PasswordField label="Nhập lại mật khẩu mới" autoComplete="new-password" {...bind('confirm')} />
            <div className="adm-actions">
              <SubmitButton busy={busy} busyText="Đang lưu…" className="adm-btn adm-btn--primary">
                Đổi mật khẩu
              </SubmitButton>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}

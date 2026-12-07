import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import CourseMaterials from '../components/CourseMaterials.jsx';
import { CONTACT, COURSE_MATERIAL_LINKS, ROUTES } from '../data.js';
import { api, checkConfirm, checkPassword } from '../api.js';
import { Field, FormResult, PasswordField, SubmitButton, givenName, useAuth, useForm } from '../auth.jsx';
import './listing.css';
import './auth.css';

// ?next= chỉ nhận đường dẫn nội bộ ("/..." nhưng không phải "//..." hay "/\...").
function safeNext(raw) {
  if (typeof raw !== 'string' || !raw.startsWith('/')) return null;
  if (raw.startsWith('//') || raw.startsWith('/\\')) return null;
  return raw;
}

// Trang /hoc-vien: chưa đăng nhập → form đăng nhập; đã đăng nhập → trang tài khoản.
// Thông báo từ trang khác (đăng ký, đặt lại mật khẩu…) gửi qua navigate(..., { state: { notice } }).
export default function StudentPage() {
  const { status, me } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get('next'));
  const [notice, setNotice] = useState(() => location.state?.notice || null);

  // Xóa notice khỏi lịch sử để tải lại trang không hiện lại.
  useEffect(() => {
    if (location.state?.notice) {
      setNotice(location.state.notice);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, location.pathname, navigate]);

  const loggedIn = status === 'in' && me;

  const signedOut = status === 'out';

  return (
    <div className={signedOut ? 'pg-auth pg-student-login' : 'course-shell pg-listing pg-auth'}>
      <section className="auth-page wrap" aria-labelledby="student-title">
        {signedOut ? (
          <div className="student-login__intro">
            <p className="student-login__eyebrow">E-learning · Tin học Thức Nguyễn Edu</p>
            <h1 id="student-title">Lớp học trực tuyến của học viên</h1>
            <p>Đăng nhập để vào các khóa học bạn đã ghi danh.</p>
          </div>
        ) : (
          <h1 id="student-title">{loggedIn ? 'Tài khoản học viên' : 'Đăng nhập học viên'}</h1>
        )}
        {!signedOut && <p className="auth-notice" role="status">{notice || ''}</p>}

        {status === 'loading' && (
          <div className="auth-card auth-card--placeholder" aria-busy="true">
            <span className="auth-sr">Đang tải thông tin tài khoản…</span>
            <span className="auth-skeleton" />
            <span className="auth-skeleton auth-skeleton--short" />
            <span className="auth-skeleton" />
          </div>
        )}
        {signedOut && (
          <LoginCard
            notice={notice}
            onLoggedIn={() => {
              setNotice(null);
              if (!next) return;
              // Trang ôn thi do máy chủ trả (/api/...) cần tải lại cả trang, không qua router.
              if (next.startsWith('/api/')) window.location.assign(next);
              else navigate(next, { replace: true });
            }}
          />
        )}
        {loggedIn && <Dashboard me={me} onLoggedOut={() => setNotice(null)} />}

        <p className="auth-extra">
          <Link to={`${ROUTES.kids}#luyen-go`}>Luyện gõ 10 ngón</Link>
        </p>
      </section>
    </div>
  );
}

function LoginCard({ notice, onLoggedIn }) {
  const { setMe } = useAuth();
  const form = useForm({ identifier: '', password: '' });

  const onSubmit = form.submit(
    (v) => ({
      identifier: v.identifier.trim() ? null : 'Anh chị nhập email hoặc số điện thoại giúp thầy nhé.',
      password: v.password ? null : 'Anh chị nhập mật khẩu giúp thầy nhé.',
    }),
    async (v) => {
      const me = await api('/api/auth/login', {
        method: 'POST',
        body: { identifier: v.identifier.trim(), password: v.password },
      });
      onLoggedIn();
      setMe(me);
    }
  );

  return (
    <div className="auth-card" data-zalo-avoid>
      <h2 className="auth-card__title">Đăng nhập</h2>
      <p className="auth-notice" role="status">{notice || ''}</p>
      <form ref={form.formRef} onSubmit={onSubmit} noValidate>
        <Field
          label="Email hoặc số điện thoại"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          {...form.bind('identifier')}
        />
        <PasswordField label="Mật khẩu" autoComplete="current-password" {...form.bind('password')} />
        <p className="auth-forgot">
          <Link to={ROUTES.forgot}>Quên mật khẩu?</Link>
        </p>
        <SubmitButton busy={form.busy} busyText="Đang đăng nhập…">
          Đăng nhập
        </SubmitButton>
        <FormResult result={form.result} />
      </form>
      <p className="auth-switch">
        Chưa có tài khoản? <Link to={ROUTES.register}>Đăng ký</Link>
      </p>
    </div>
  );
}

const dateFmt = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

function courseExpiry(expiresAt) {
  if (!expiresAt) return { text: 'Không giới hạn thời gian', expired: false };
  const d = new Date(expiresAt);
  if (Number.isNaN(d.getTime())) return { text: '', expired: false };
  if (d.getTime() < Date.now()) return { text: `Đã hết hạn ngày ${dateFmt.format(d)}`, expired: true };
  return { text: `Hạn học đến ${dateFmt.format(d)}`, expired: false };
}

function Dashboard({ me, onLoggedOut }) {
  const { logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const courses = Array.isArray(me.courses) ? me.courses : [];
  const name = givenName(me.full_name);

  const onLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError('');
    try {
      await logout();
      onLoggedOut();
    } catch (err) {
      setLogoutError(err.detail || 'Chưa đăng xuất được. Anh chị thử lại giúp thầy nhé.');
      setLoggingOut(false);
    }
  };

  return (
    <div className="auth-card auth-card--wide">
      <div className="auth-profile">
        <h2 className="no-display auth-card__title">Chào {name || me.full_name}!</h2>
        <dl className="auth-profile__info">
          <div>
            <dt>Họ tên</dt>
            <dd>{me.full_name}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>
              {me.email}{' '}
              {me.email_verified ? (
                <span className="auth-badge auth-badge--ok">Đã xác nhận</span>
              ) : (
                <span className="auth-badge">Chưa xác nhận</span>
              )}
            </dd>
          </div>
          <div>
            <dt>Số điện thoại</dt>
            <dd>{me.phone}</dd>
          </div>
        </dl>
      </div>

      {!me.email_verified && <VerifyBanner email={me.email} />}

      <section className="auth-section" aria-labelledby="my-courses">
        <h3 id="my-courses" className="no-display">
          Khóa học của bạn
        </h3>
        {courses.length ? (
          <ul className="auth-courses">
            {courses.map((c) => {
              const exp = courseExpiry(c.expires_at);
              const pageLink = COURSE_MATERIAL_LINKS[c.code];
              return (
                <li key={c.code} className={exp.expired ? 'is-expired' : undefined}>
                  <span className="auth-courses__title">{c.title}</span>
                  {exp.text && <span className="auth-courses__meta">{exp.text}</span>}
                  {!exp.expired && pageLink && (
                    <CourseMaterials
                      code={c.code}
                      intro={null}
                      openLabel="Mở tài liệu"
                      closeLabel="Đóng tài liệu"
                      className="course-materials--inline"
                    >
                      <Link to={pageLink}>Xem trên trang khóa học</Link>
                    </CourseMaterials>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="auth-empty">
            Chưa có khóa học nào. Thầy sẽ cấp quyền sau khi anh chị đăng ký lớp — nhắn{' '}
            <a href={CONTACT.zaloHref} target="_blank" rel="noopener noreferrer">
              Zalo {CONTACT.phone}
            </a>{' '}
            nếu cần.
          </p>
        )}
      </section>

      <ChangePassword email={me.email} />

      <div className="auth-logout">
        <button
          type="button"
          className="auth-btn auth-btn--ghost"
          onClick={onLogout}
          disabled={loggingOut}
          aria-busy={loggingOut}
        >
          {loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
        </button>
        <p className="auth-msg auth-msg--error" role="alert">
          {logoutError}
        </p>
      </div>
    </div>
  );
}

function VerifyBanner({ email }) {
  const { setMe } = useAuth();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const resend = async () => {
    if (busy) return;
    setBusy(true);
    setResult(null);
    try {
      await api('/api/auth/resend-verification', { method: 'POST' });
      setResult({ type: 'success', text: `Đã gửi lại email xác nhận tới ${email}. Anh chị kiểm tra cả mục Spam nhé.` });
    } catch (err) {
      if (err.status === 401) {
        setMe(null);
        return;
      }
      setResult({ type: 'error', text: err.detail });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-banner">
      <p className="auth-banner__text">
        <strong>Anh chị cần xác nhận email trước khi mở tài liệu.</strong> Thầy đã gửi link xác nhận tới {email}.
      </p>
      <button type="button" className="auth-btn auth-btn--small" onClick={resend} disabled={busy} aria-busy={busy}>
        {busy ? 'Đang gửi…' : 'Gửi lại email xác nhận'}
      </button>
      <FormResult result={result} />
    </div>
  );
}

function ChangePassword({ email }) {
  const form = useForm({ current_password: '', new_password: '', confirm: '' });

  const onSubmit = form.submit(
    (v) => ({
      current_password: v.current_password ? null : 'Anh chị nhập mật khẩu hiện tại giúp thầy nhé.',
      new_password: checkPassword(v.new_password),
      confirm: checkConfirm(v.new_password, v.confirm),
    }),
    async (v) => {
      await api('/api/auth/change-password', {
        method: 'POST',
        body: { current_password: v.current_password, new_password: v.new_password },
      });
      form.setValues({ current_password: '', new_password: '', confirm: '' });
      return 'Đã đổi mật khẩu. Lần sau anh chị đăng nhập bằng mật khẩu mới nhé.';
    }
  );

  return (
    <details className="auth-section auth-details">
      <summary>Đổi mật khẩu</summary>
      <form ref={form.formRef} onSubmit={onSubmit} noValidate className="auth-details__body">
        {/* Ô ẩn giúp trình quản lý mật khẩu biết đang đổi mật khẩu cho tài khoản nào */}
        <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
        <PasswordField label="Mật khẩu hiện tại" autoComplete="current-password" {...form.bind('current_password')} />
        <PasswordField
          label="Mật khẩu mới"
          autoComplete="new-password"
          hint="Tối thiểu 8 ký tự"
          {...form.bind('new_password')}
        />
        <PasswordField label="Nhập lại mật khẩu mới" autoComplete="new-password" {...form.bind('confirm')} />
        <SubmitButton busy={form.busy} busyText="Đang lưu…">
          Lưu mật khẩu mới
        </SubmitButton>
        <FormResult result={form.result} />
      </form>
    </details>
  );
}

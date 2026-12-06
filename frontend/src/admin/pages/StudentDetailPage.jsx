import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Field, FormResult, SubmitButton, useForm } from '../../auth.jsx';
import { actionLabel, adminApi, detailText, errText, fmtDate, fmtDateTime, toDateInput, vEmail, vName, vPhone } from '../adminApi.js';
import { useCourses } from '../useCourses.js';
import { Btn, ConfirmDialog, EmptyState, ErrorBox, Modal, Spinner, StatusBadges, useToast } from '../ui.jsx';

// ===== Sửa thông tin =====
function EditInfoForm({ student, onSaved, onCancel }) {
  const toast = useToast();
  const form = useForm({ full_name: student.full_name || '', email: student.email || '', phone: student.phone || '' });
  const { values, bind, submit, busy, result, formRef } = form;
  const emailChanged = values.email.trim().toLowerCase() !== String(student.email || '').toLowerCase();

  const onSubmit = submit(
    (v) => ({ full_name: vName(v.full_name), email: vEmail(v.email), phone: vPhone(v.phone) }),
    async (v) => {
      const body = {};
      if (v.full_name.trim() !== student.full_name) body.full_name = v.full_name.trim();
      if (v.email.trim() !== student.email) body.email = v.email.trim();
      if (v.phone.trim() !== (student.phone || '')) body.phone = v.phone.trim();
      if (!Object.keys(body).length) {
        onCancel();
        return;
      }
      const row = await adminApi(`/students/${student.id}`, { method: 'PATCH', body });
      toast(body.email ? 'Đã lưu. Email mới cần được xác nhận — hệ thống đã gửi email xác nhận.' : 'Đã lưu thông tin học viên.');
      onSaved(row);
    }
  );

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="adm-form">
      <FormResult result={result} />
      <Field label="Họ và tên" autoFocus {...bind('full_name')} />
      <Field
        label="Email"
        type="email"
        autoCapitalize="none"
        spellCheck={false}
        hint={emailChanged ? 'Đổi email sẽ đánh dấu email là chưa xác nhận và gửi email xác nhận tới địa chỉ mới.' : undefined}
        {...bind('email')}
      />
      <Field label="Số điện thoại" type="tel" inputMode="tel" {...bind('phone')} />
      <div className="adm-actions">
        <SubmitButton busy={busy} busyText="Đang lưu…" className="adm-btn adm-btn--primary">
          Lưu thay đổi
        </SubmitButton>
        <button type="button" className="adm-btn adm-btn--ghost" onClick={onCancel} disabled={busy}>
          Hủy
        </button>
      </div>
    </form>
  );
}

// ===== Một dòng khóa học =====
function CourseRow({ course, grant, busy, onSave, onRevoke }) {
  const id = useId();
  const initial = toDateInput(grant?.expires_at);
  const [expiry, setExpiry] = useState(initial);
  const granted = !!grant;
  const changed = expiry !== initial;

  let state;
  if (!granted) state = <span className="adm-muted">Chưa cấp</span>;
  else if (grant.active)
    state = (
      <span className="adm-badge adm-badge--ok">
        Đang học · {grant.expires_at ? `hạn ${fmtDate(grant.expires_at)}` : 'không thời hạn'}
      </span>
    );
  else state = <span className="adm-badge adm-badge--muted">Đã hết hạn {grant.expires_at ? fmtDate(grant.expires_at) : ''}</span>;

  return (
    <li className={granted ? 'adm-course is-granted' : 'adm-course'}>
      <div className="adm-course__info">
        <p className="adm-course__title">{course.title}</p>
        <p className="adm-course__meta">
          <code>{course.code}</code> {state}
        </p>
      </div>
      <div className="adm-course__controls">
        <div className="adm-course__date">
          <label htmlFor={id}>Hạn dùng</label>
          <div className="adm-course__date-row">
            <input id={id} type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} disabled={busy} aria-describedby={`${id}-h`} />
            {expiry && (
              <button type="button" className="adm-linkbtn" onClick={() => setExpiry('')} disabled={busy}>
                Bỏ hạn
              </button>
            )}
          </div>
          <span id={`${id}-h`} className="adm-hint">
            Để trống = không thời hạn
          </span>
        </div>
        <div className="adm-course__btns">
          {granted ? (
            <>
              <Btn size="sm" busy={busy === 'save'} disabled={!!busy || !changed} onClick={() => onSave(course, expiry || null)}>
                Lưu hạn
              </Btn>
              <Btn size="sm" variant="danger-ghost" disabled={!!busy} onClick={() => onRevoke(course)}>
                Thu hồi
              </Btn>
            </>
          ) : (
            <Btn size="sm" busy={busy === 'save'} disabled={!!busy} onClick={() => onSave(course, expiry || null)}>
              Cấp khóa học
            </Btn>
          )}
        </div>
      </div>
    </li>
  );
}

export default function StudentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { courses, error: coursesError } = useCourses();

  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(''); // khóa thao tác đang chạy
  const [confirm, setConfirm] = useState(null); // {type: 'lock'|'revoke'|'delete', course?}
  const [deleteText, setDeleteText] = useState('');
  const reqId = useRef(0);
  const deleteInputId = useId();

  const load = useCallback(
    async (silent = false) => {
      const rid = ++reqId.current;
      if (!silent) {
        setLoading(true);
        setError('');
      }
      try {
        const s = await adminApi(`/students/${encodeURIComponent(id)}`);
        if (rid === reqId.current) {
          setStudent(s);
          setNotFound(false);
        }
      } catch (err) {
        if (rid !== reqId.current || err.status === 401) return;
        if (err.status === 404) setNotFound(true);
        else if (!silent) setError(errText(err));
      } finally {
        if (rid === reqId.current && !silent) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    setStudent(null);
    setEditing(false);
    load();
  }, [load]);

  // Gộp StudentRow trả về (không có sessions_active/audit) rồi tải lại ngầm để cập nhật nhật ký
  const applyRow = (row) => {
    if (row && typeof row === 'object') setStudent((prev) => ({ ...prev, ...row }));
    load(true);
  };

  const run = async (key, fn, success) => {
    if (busy) return false;
    setBusy(key);
    try {
      const row = await fn();
      applyRow(row);
      if (success) toast(success);
      return true;
    } catch (err) {
      if (err.status !== 401) toast(errText(err), 'error');
      return false;
    } finally {
      setBusy('');
    }
  };

  const base = `/students/${encodeURIComponent(id)}`;
  const post = (path) => adminApi(`${base}${path}`, { method: 'POST', body: {} });

  const doLock = async () => {
    const ok = await run('lock', () => post('/lock'), 'Đã khóa tài khoản và đăng xuất học viên khỏi mọi thiết bị.');
    if (ok) setConfirm(null);
  };
  const doUnlock = () => run('unlock', () => post('/unlock'), 'Đã mở khóa tài khoản.');
  const doSendReset = () => run('reset', () => post('/send-reset'), `Đã gửi email đặt lại mật khẩu tới ${student.email}.`);
  const doVerify = () => run('verify', () => post('/verify-email'), 'Đã đánh dấu email là đã xác nhận.');

  const doSaveCourse = (course, expires_at) =>
    run(
      `course:${course.code}:save`,
      () => adminApi(`${base}/courses/${encodeURIComponent(course.code)}`, { method: 'PUT', body: { expires_at } }),
      `Đã cập nhật khóa “${course.title}”${expires_at ? ` (hạn ${fmtDate(expires_at)})` : ' (không thời hạn)'}.`
    );
  const doRevoke = async () => {
    const course = confirm?.course;
    if (!course) return;
    const ok = await run(
      `course:${course.code}:revoke`,
      () => adminApi(`${base}/courses/${encodeURIComponent(course.code)}`, { method: 'DELETE', body: {} }),
      `Đã thu hồi khóa “${course.title}”.`
    );
    if (ok) setConfirm(null);
  };

  const doDelete = async () => {
    if (busy) return;
    setBusy('delete');
    try {
      await adminApi(base, { method: 'DELETE', body: {} });
      toast(`Đã xóa tài khoản ${student.full_name}.`);
      setConfirm(null);
      navigate('/quan-tri/hoc-vien', { replace: true });
    } catch (err) {
      if (err.status !== 401) toast(errText(err), 'error');
      setBusy('');
    }
  };

  if (loading && !student) {
    return (
      <div className="adm-page">
        <Spinner label="Đang tải thông tin học viên…" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="adm-page">
        <p className="adm-back">
          <Link to="/quan-tri/hoc-vien">← Danh sách học viên</Link>
        </p>
        <EmptyState title="Không tìm thấy học viên.">Tài khoản có thể đã bị xóa.</EmptyState>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="adm-page">
        <p className="adm-back">
          <Link to="/quan-tri/hoc-vien">← Danh sách học viên</Link>
        </p>
        <ErrorBox error={error || 'Không tải được thông tin học viên.'} onRetry={() => load()} />
      </div>
    );
  }

  const grants = Object.fromEntries((student.courses || []).map((c) => [c.code, c]));
  const allCourses = [...(courses || [])];
  (student.courses || []).forEach((c) => {
    if (!allCourses.some((x) => x.code === c.code)) allCourses.push({ code: c.code, title: c.title });
  });
  const locked = student.status === 'locked';
  const deleteMatches = deleteText.trim().toLowerCase() === String(student.email || '').toLowerCase();

  return (
    <div className="adm-page">
      <p className="adm-back">
        <Link to="/quan-tri/hoc-vien">← Danh sách học viên</Link>
      </p>
      <header className="adm-page__head">
        <div>
          <h1 className="no-display adm-h1">{student.full_name}</h1>
          <StatusBadges student={student} />
        </div>
      </header>

      <div className="adm-grid-2">
        <section className="adm-card" aria-labelledby="st-info">
          <div className="adm-card__head">
            <h2 id="st-info" className="no-display adm-h2">
              Thông tin
            </h2>
            {!editing && (
              <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setEditing(true)}>
                Sửa thông tin
              </button>
            )}
          </div>
          {editing ? (
            <EditInfoForm
              student={student}
              onCancel={() => setEditing(false)}
              onSaved={(row) => {
                setEditing(false);
                applyRow(row);
              }}
            />
          ) : (
            <>
              <dl className="adm-dl">
                <dt>Họ tên</dt>
                <dd>{student.full_name}</dd>
                <dt>Email</dt>
                <dd className="adm-break">
                  <a href={`mailto:${student.email}`}>{student.email}</a>{' '}
                  {student.email_verified ? <span className="adm-badge adm-badge--ok">Đã xác nhận</span> : <span className="adm-badge adm-badge--warn">Chưa xác nhận</span>}
                </dd>
                <dt>Số điện thoại</dt>
                <dd>{student.phone ? <a href={`tel:${student.phone.replace(/[^\d+]/g, '')}`}>{student.phone}</a> : '—'}</dd>
                <dt>Ngày đăng ký</dt>
                <dd>{fmtDateTime(student.created_at)}</dd>
                <dt>Đăng nhập gần nhất</dt>
                <dd>{student.last_login_at ? fmtDateTime(student.last_login_at) : 'Chưa đăng nhập'}</dd>
                <dt>Phiên đang mở</dt>
                <dd>{typeof student.sessions_active === 'number' ? `${student.sessions_active} thiết bị` : '—'}</dd>
              </dl>
              <p className="adm-hint">Đổi email sẽ đánh dấu email là chưa xác nhận và gửi email xác nhận mới cho học viên.</p>
            </>
          )}
        </section>

        <section className="adm-card" aria-labelledby="st-actions">
          <h2 id="st-actions" className="no-display adm-h2">
            Tài khoản
          </h2>
          <ul className="adm-actionlist">
            <li>
              {locked ? (
                <Btn busy={busy === 'unlock'} disabled={!!busy} onClick={doUnlock}>
                  Mở khóa tài khoản
                </Btn>
              ) : (
                <Btn variant="danger-ghost" disabled={!!busy} onClick={() => setConfirm({ type: 'lock' })}>
                  Khóa tài khoản
                </Btn>
              )}
              <span className="adm-hint">{locked ? 'Học viên đang bị khóa, không đăng nhập được.' : 'Khóa sẽ đăng xuất học viên khỏi mọi thiết bị.'}</span>
            </li>
            <li>
              <Btn variant="ghost" busy={busy === 'reset'} busyText="Đang gửi…" disabled={!!busy} onClick={doSendReset}>
                Gửi email đặt lại mật khẩu
              </Btn>
              <span className="adm-hint">Học viên nhận đường dẫn để tự đặt mật khẩu mới.</span>
            </li>
            {!student.email_verified && (
              <li>
                <Btn variant="ghost" busy={busy === 'verify'} disabled={!!busy} onClick={doVerify}>
                  Đánh dấu đã xác nhận email
                </Btn>
                <span className="adm-hint">Dùng khi đã xác minh email với học viên qua kênh khác.</span>
              </li>
            )}
          </ul>
        </section>
      </div>

      <section className="adm-card" aria-labelledby="st-courses">
        <h2 id="st-courses" className="no-display adm-h2">
          Khóa học
        </h2>
        <ErrorBox error={coursesError} />
        {courses === null ? (
          <Spinner label="Đang tải danh sách khóa học…" />
        ) : allCourses.length === 0 ? (
          <EmptyState title="Chưa có khóa học nào trong hệ thống." />
        ) : (
          <ul className="adm-courses">
            {allCourses.map((c) => {
              const g = grants[c.code];
              const rowBusy = busy.startsWith(`course:${c.code}:`) ? busy.split(':')[2] : busy ? 'other' : '';
              return (
                <CourseRow
                  key={`${c.code}|${g ? g.expires_at || 'none' : 'no'}`}
                  course={c}
                  grant={g}
                  busy={rowBusy}
                  onSave={doSaveCourse}
                  onRevoke={(course) => setConfirm({ type: 'revoke', course })}
                />
              );
            })}
          </ul>
        )}
      </section>

      <section className="adm-card" aria-labelledby="st-audit">
        <h2 id="st-audit" className="no-display adm-h2">
          Lịch sử thao tác
        </h2>
        {student.audit?.length ? (
          <ol className="adm-timeline">
            {student.audit.map((a) => (
              <li key={a.id}>
                <span className="adm-timeline__time">{fmtDateTime(a.created_at)}</span>
                <span className="adm-timeline__body">
                  <strong>{actionLabel(a.action)}</strong>
                  {a.admin_username && <span className="adm-muted"> · bởi {a.admin_username}</span>}
                  {detailText(a.detail) && <span className="adm-timeline__detail">{detailText(a.detail)}</span>}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <EmptyState title="Chưa có thao tác nào." />
        )}
      </section>

      <section className="adm-card adm-danger" aria-labelledby="st-danger">
        <h2 id="st-danger" className="no-display adm-h2">
          Vùng nguy hiểm
        </h2>
        <p>Xóa vĩnh viễn tài khoản cùng toàn bộ quyền học. Không thể hoàn tác.</p>
        <Btn
          variant="danger"
          disabled={!!busy}
          onClick={() => {
            setDeleteText('');
            setConfirm({ type: 'delete' });
          }}
        >
          Xóa tài khoản
        </Btn>
      </section>

      <ConfirmDialog
        open={confirm?.type === 'lock'}
        title="Khóa tài khoản?"
        confirmText="Khóa tài khoản"
        danger
        busy={busy === 'lock'}
        onConfirm={doLock}
        onClose={() => setConfirm(null)}
      >
        <p>
          <strong>{student.full_name}</strong> sẽ bị đăng xuất khỏi mọi thiết bị và không đăng nhập được cho tới khi mở khóa.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm?.type === 'revoke'}
        title="Thu hồi khóa học?"
        confirmText="Thu hồi"
        danger
        busy={!!confirm?.course && busy === `course:${confirm.course.code}:revoke`}
        onConfirm={doRevoke}
        onClose={() => setConfirm(null)}
      >
        <p>
          Học viên <strong>{student.full_name}</strong> sẽ không còn truy cập khóa “{confirm?.course?.title}”.
        </p>
      </ConfirmDialog>

      <Modal open={confirm?.type === 'delete'} onClose={() => setConfirm(null)} title="Xóa tài khoản vĩnh viễn" size="sm" busy={busy === 'delete'}>
        <form
          className="adm-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (deleteMatches) doDelete();
          }}
        >
          <p className="adm-confirm">
            Thao tác này xóa vĩnh viễn tài khoản <strong>{student.full_name}</strong>, các khóa học đã cấp và phiên đăng nhập. Không thể hoàn tác.
          </p>
          <div className="auth-field">
            <label htmlFor={deleteInputId}>
              Gõ email <strong className="adm-break">{student.email}</strong> để xác nhận
            </label>
            <input
              id={deleteInputId}
              type="email"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={deleteText}
              onChange={(e) => setDeleteText(e.target.value)}
              data-autofocus
            />
          </div>
          <div className="adm-dialog__actions">
            <Btn variant="ghost" onClick={() => setConfirm(null)} disabled={busy === 'delete'}>
              Hủy
            </Btn>
            <Btn type="submit" variant="danger" busy={busy === 'delete'} busyText="Đang xóa…" disabled={!deleteMatches}>
              Xóa vĩnh viễn
            </Btn>
          </div>
        </form>
      </Modal>
    </div>
  );
}

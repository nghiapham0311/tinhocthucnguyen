import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Field, FormResult, SubmitButton, useForm } from '../../auth.jsx';
import { adminApi, errText, fmtDateTime, toQuery, vEmail, vName, vPhone } from '../adminApi.js';
import { useCourses } from '../useCourses.js';
import { CourseChips, EmptyState, ErrorBox, Modal, Pagination, SkeletonRows, StatusBadges, useToast } from '../ui.jsx';

const PAGE_SIZE = 20;
const FILTER_KEYS = ['q', 'course', 'status', 'verified', 'sort'];

const SORTS = [
  { value: 'created_desc', label: 'Mới đăng ký trước' },
  { value: 'created_asc', label: 'Cũ trước' },
  { value: 'name', label: 'Theo tên' },
  { value: 'last_login', label: 'Đăng nhập gần nhất' },
];

function readFilters(sp) {
  const f = {};
  FILTER_KEYS.forEach((k) => {
    f[k] = sp.get(k) || '';
  });
  const page = parseInt(sp.get('page') || '1', 10);
  f.page = Number.isFinite(page) && page > 0 ? page : 1;
  return f;
}

function SelectField({ label, value, onChange, children }) {
  const id = useId();
  return (
    <div className="adm-filter">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </div>
  );
}

function CreateStudentForm({ onDone, onBusy }) {
  const toast = useToast();
  const form = useForm({ full_name: '', email: '', phone: '', send_invite: true });
  const { values, setValues, bind, submit, busy, result, formRef } = form;

  useEffect(() => onBusy(busy), [busy, onBusy]);

  const onSubmit = submit(
    (v) => ({ full_name: vName(v.full_name), email: vEmail(v.email), phone: vPhone(v.phone) }),
    async (v) => {
      const row = await adminApi('/students', {
        method: 'POST',
        body: { full_name: v.full_name.trim(), email: v.email.trim(), phone: v.phone.trim(), send_invite: !!v.send_invite },
      });
      toast(v.send_invite ? `Đã tạo học viên ${row.full_name} và gửi email mời tạo mật khẩu.` : `Đã tạo học viên ${row.full_name}.`);
      onDone(row);
    }
  );

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="adm-form">
      <FormResult result={result} />
      <Field label="Họ và tên" autoComplete="off" data-autofocus {...bind('full_name')} />
      <Field label="Email" type="email" autoComplete="off" autoCapitalize="none" spellCheck={false} {...bind('email')} />
      <Field label="Số điện thoại" type="tel" inputMode="tel" autoComplete="off" {...bind('phone')} />
      <label className="adm-check">
        <input type="checkbox" checked={!!values.send_invite} onChange={(e) => setValues((p) => ({ ...p, send_invite: e.target.checked }))} />
        <span>
          Gửi email mời học viên tự tạo mật khẩu
          <small>Đường dẫn trong email có hiệu lực 7 ngày.</small>
        </span>
      </label>
      <div className="adm-dialog__actions">
        <SubmitButton busy={busy} busyText="Đang tạo…" className="adm-btn adm-btn--primary">
          Thêm học viên
        </SubmitButton>
      </div>
    </form>
  );
}

export default function StudentsPage() {
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const filters = readFilters(sp);
  const key = sp.toString();
  const { courses } = useCourses();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState(filters.q);
  const [createOpen, setCreateOpen] = useState(!!location.state?.openCreate);
  const [createBusy, setCreateBusy] = useState(false);
  const reqId = useRef(0);

  // Mở form thêm từ lối tắt ở trang tổng quan → xóa state để F5 không mở lại
  useEffect(() => {
    if (location.state?.openCreate) navigate(location.pathname + location.search, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = useCallback(
    (changes, resetPage = true) => {
      setSp(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(changes).forEach(([k, v]) => {
            if (v === '' || v === null || v === undefined) next.delete(k);
            else next.set(k, String(v));
          });
          if (resetPage) next.delete('page');
          return next;
        },
        { replace: true }
      );
    },
    [setSp]
  );

  // Ô tìm kiếm: chờ 300ms sau lần gõ cuối mới lọc
  useEffect(() => {
    if (q.trim() === filters.q) return undefined;
    const t = setTimeout(() => update({ q: q.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  // URL đổi từ bên ngoài (nút Quay lại) → cập nhật ô tìm kiếm
  useEffect(() => {
    setQ((cur) => (cur.trim() === filters.q ? cur : filters.q));
  }, [filters.q]);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError('');
    const f = readFilters(new URLSearchParams(key));
    try {
      const res = await adminApi(`/students${toQuery({ ...f, page_size: PAGE_SIZE })}`);
      if (id !== reqId.current) return;
      setData(res);
    } catch (err) {
      if (id !== reqId.current) return;
      if (err.status !== 401) setError(errText(err));
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [key]);

  useEffect(() => {
    load();
  }, [load]);

  const exportHref = `/api/admin/students/export.csv${toQuery({
    q: filters.q,
    course: filters.course,
    status: filters.status,
    verified: filters.verified,
    sort: filters.sort,
  })}`;
  const hasFilters = FILTER_KEYS.some((k) => k !== 'sort' && filters[k]);
  const items = data?.items || [];

  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <h1 className="no-display adm-h1">Học viên</h1>
        <div className="adm-page__actions">
          <a className="adm-btn adm-btn--ghost" href={exportHref} download>
            Xuất CSV
          </a>
          <button type="button" className="adm-btn adm-btn--primary" onClick={() => setCreateOpen(true)}>
            + Thêm học viên
          </button>
        </div>
      </header>

      <section className="adm-card adm-toolbar" aria-label="Tìm kiếm và lọc">
        <div className="adm-filter adm-filter--search">
          <label htmlFor="adm-student-q">Tìm kiếm</label>
          <input
            id="adm-student-q"
            type="search"
            placeholder="Tên, email hoặc số điện thoại"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoComplete="off"
          />
        </div>
        <SelectField label="Khóa học" value={filters.course} onChange={(v) => update({ course: v })}>
          <option value="">Tất cả</option>
          <option value="none">Chưa có khóa</option>
          {(courses || []).map((c) => (
            <option key={c.code} value={c.code}>
              {c.title}
            </option>
          ))}
        </SelectField>
        <SelectField label="Trạng thái" value={filters.status} onChange={(v) => update({ status: v })}>
          <option value="">Tất cả</option>
          <option value="active">Đang hoạt động</option>
          <option value="locked">Bị khóa</option>
        </SelectField>
        <SelectField label="Xác nhận email" value={filters.verified} onChange={(v) => update({ verified: v })}>
          <option value="">Tất cả</option>
          <option value="true">Đã xác nhận</option>
          <option value="false">Chưa xác nhận</option>
        </SelectField>
        <SelectField label="Sắp xếp" value={filters.sort || 'created_desc'} onChange={(v) => update({ sort: v === 'created_desc' ? '' : v })}>
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </SelectField>
        {hasFilters && (
          <button
            type="button"
            className="adm-btn adm-btn--ghost adm-btn--sm adm-toolbar__clear"
            onClick={() => {
              setQ('');
              update({ q: '', course: '', status: '', verified: '' });
            }}
          >
            Xóa bộ lọc
          </button>
        )}
      </section>

      <p className="adm-sr-live" role="status">
        {!loading && data ? `Tìm thấy ${data.total} học viên.` : ''}
      </p>

      <ErrorBox error={error} onRetry={load} />

      <section className="adm-card adm-card--flush" aria-label="Danh sách học viên" aria-busy={loading || undefined}>
        {loading && !data ? (
          <SkeletonRows rows={6} cols={6} />
        ) : items.length === 0 && !error ? (
          <EmptyState title={hasFilters ? 'Không có học viên khớp bộ lọc.' : 'Chưa có học viên nào.'}>
            {hasFilters ? 'Thử bỏ bớt điều kiện lọc.' : 'Bấm “Thêm học viên” để tạo tài khoản đầu tiên.'}
          </EmptyState>
        ) : (
          <div className={loading ? 'adm-table-wrap is-loading' : 'adm-table-wrap'}>
            <table className="adm-table adm-table--students">
              <thead>
                <tr>
                  <th scope="col">Họ tên</th>
                  <th scope="col">Email</th>
                  <th scope="col">SĐT</th>
                  <th scope="col">Khóa học</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Ngày đăng ký</th>
                  <th scope="col">Đăng nhập gần nhất</th>
                </tr>
              </thead>
              <tbody>
                {items.map((s) => (
                  <tr
                    key={s.id}
                    className="adm-row-link"
                    onClick={(e) => {
                      if (e.target.closest('a, button')) return;
                      if (window.getSelection()?.toString()) return;
                      navigate(`/quan-tri/hoc-vien/${s.id}`);
                    }}
                  >
                    <td data-label="Họ tên">
                      <Link to={`/quan-tri/hoc-vien/${s.id}`} className="adm-strong-link">
                        {s.full_name}
                      </Link>
                    </td>
                    <td data-label="Email" className="adm-break">
                      {s.email}
                    </td>
                    <td data-label="SĐT" className="adm-nowrap">
                      {s.phone || '—'}
                    </td>
                    <td data-label="Khóa học">
                      <CourseChips courses={s.courses} />
                    </td>
                    <td data-label="Trạng thái">
                      <StatusBadges student={s} />
                    </td>
                    <td data-label="Ngày đăng ký" className="adm-nowrap">
                      {fmtDateTime(s.created_at)}
                    </td>
                    <td data-label="Đăng nhập gần nhất" className="adm-nowrap">
                      {s.last_login_at ? fmtDateTime(s.last_login_at) : <span className="adm-muted">Chưa đăng nhập</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && (
          <Pagination page={data.page || filters.page} pageSize={data.page_size || PAGE_SIZE} total={data.total} disabled={loading} onPage={(p) => update({ page: p > 1 ? p : '' }, false)} />
        )}
      </section>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Thêm học viên" busy={createBusy}>
        <CreateStudentForm onBusy={setCreateBusy} onDone={(row) => {
          setCreateOpen(false);
          navigate(`/quan-tri/hoc-vien/${row.id}`);
        }} />
      </Modal>
    </div>
  );
}

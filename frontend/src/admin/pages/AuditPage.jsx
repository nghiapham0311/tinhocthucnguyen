import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { actionLabel, adminApi, detailText, errText, fmtDateTime, toQuery } from '../adminApi.js';
import { EmptyState, ErrorBox, Pagination, SkeletonRows } from '../ui.jsx';

const PAGE_SIZE = 50;

function Target({ a }) {
  const label = a.target_label || (a.target_id != null ? `#${a.target_id}` : '');
  if (!label) return <span className="adm-muted">—</span>;
  if (a.target_type === 'student' && a.target_id != null && a.action !== 'student.delete') {
    return <Link to={`/quan-tri/hoc-vien/${a.target_id}`}>{label}</Link>;
  }
  if (a.target_type === 'material' || a.target_type === 'course') {
    const course = typeof a.detail?.course_code === 'string' ? a.detail.course_code : '';
    return <Link to={course ? `/quan-tri/tai-lieu/${encodeURIComponent(course)}` : '/quan-tri/tai-lieu'}>{label}</Link>;
  }
  if (a.target_type === 'consultation') return <Link to="/quan-tri/tu-van?status=all">{label}</Link>;
  return <span>{label}</span>;
}

export default function AuditPage() {
  const [sp, setSp] = useSearchParams();
  const page = Math.max(1, parseInt(sp.get('page') || '1', 10) || 1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const reqId = useRef(0);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError('');
    try {
      const res = await adminApi(`/audit${toQuery({ page, page_size: PAGE_SIZE })}`);
      if (id === reqId.current) setData(res);
    } catch (err) {
      if (id === reqId.current && err.status !== 401) setError(errText(err));
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  const items = data?.items || [];

  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <h1 className="no-display adm-h1">Nhật ký thao tác</h1>
        <div className="adm-page__actions">
          <button type="button" className="adm-btn adm-btn--ghost" onClick={load} disabled={loading} aria-busy={loading || undefined}>
            Tải lại
          </button>
        </div>
      </header>
      <ErrorBox error={error} onRetry={load} />
      <section className="adm-card adm-card--flush" aria-label="Nhật ký" aria-busy={loading || undefined}>
        {loading && !data ? (
          <SkeletonRows rows={8} cols={5} />
        ) : items.length === 0 && !error ? (
          <EmptyState title="Chưa có thao tác nào được ghi lại." />
        ) : (
          <div className={loading ? 'adm-table-wrap is-loading' : 'adm-table-wrap'}>
            <table className="adm-table">
              <thead>
                <tr>
                  <th scope="col">Thời gian</th>
                  <th scope="col">Quản trị viên</th>
                  <th scope="col">Thao tác</th>
                  <th scope="col">Đối tượng</th>
                  <th scope="col">Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a.id}>
                    <td data-label="Thời gian" className="adm-nowrap">
                      {fmtDateTime(a.created_at)}
                    </td>
                    <td data-label="Quản trị viên">{a.admin_username || '—'}</td>
                    <td data-label="Thao tác">
                      <span className={`adm-action adm-action--${String(a.action || '').split('.')[1] || ''}`}>{actionLabel(a.action)}</span>
                    </td>
                    <td data-label="Đối tượng" className="adm-break">
                      <Target a={a} />
                    </td>
                    <td data-label="Chi tiết" className="adm-break adm-muted">
                      {detailText(a.detail) || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && (
          <Pagination
            page={data.page || page}
            pageSize={data.page_size || PAGE_SIZE}
            total={data.total}
            disabled={loading}
            onPage={(p) => setSp(p > 1 ? { page: String(p) } : {})}
          />
        )}
      </section>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, errText } from '../adminApi.js';
import { EmptyState, ErrorBox, Spinner } from '../ui.jsx';

const n = (v) => (typeof v === 'number' ? v.toLocaleString('vi-VN') : '—');

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setStats(await adminApi('/stats'));
    } catch (err) {
      if (err.status !== 401) setError(errText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const cards = stats
    ? [
        { label: 'Tổng học viên', value: stats.students_total, to: '/quan-tri/hoc-vien' },
        { label: 'Đã xác nhận email', value: stats.students_verified, to: '/quan-tri/hoc-vien?verified=true' },
        { label: 'Mới trong 7 ngày', value: stats.students_new_7d, to: '/quan-tri/hoc-vien?sort=created_desc' },
        { label: 'Bị khóa', value: stats.students_locked, to: '/quan-tri/hoc-vien?status=locked', tone: 'danger' },
        { label: 'Tư vấn mới', value: stats.consultations_new, to: '/quan-tri/tu-van?status=new', tone: 'accent' },
      ]
    : [];

  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <h1 className="no-display adm-h1">Tổng quan</h1>
      </header>

      <ErrorBox error={error} onRetry={load} />
      {loading && !stats && <Spinner />}

      {stats && (
        <>
          <ul className="adm-stats" aria-label="Số liệu chính">
            {cards.map((c) => (
              <li key={c.label}>
                <Link to={c.to} className={`adm-stat ${c.tone ? `adm-stat--${c.tone}` : ''}`}>
                  <span className="adm-stat__value">{n(c.value)}</span>
                  <span className="adm-stat__label">{c.label}</span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="adm-grid-2">
            <section className="adm-card" aria-labelledby="dash-courses">
              <h2 id="dash-courses" className="no-display adm-h2">
                Học viên theo khóa học
              </h2>
              {stats.courses?.length ? (
                <ul className="adm-bars">
                  {stats.courses.map((c) => {
                    const max = Math.max(1, ...stats.courses.map((x) => x.students || 0));
                    return (
                      <li key={c.code}>
                        <Link to={`/quan-tri/hoc-vien?course=${encodeURIComponent(c.code)}`} className="adm-bars__row">
                          <span className="adm-bars__name">{c.title}</span>
                          <span className="adm-bars__track" aria-hidden="true">
                            <span style={{ width: `${((c.students || 0) / max) * 100}%` }} />
                          </span>
                          <span className="adm-bars__num">{n(c.students)}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <EmptyState title="Chưa có khóa học nào." />
              )}
            </section>

            <section className="adm-card" aria-labelledby="dash-links">
              <h2 id="dash-links" className="no-display adm-h2">
                Lối tắt
              </h2>
              <ul className="adm-quick">
                <li>
                  <Link to="/quan-tri/hoc-vien" state={{ openCreate: true }}>
                    + Thêm học viên
                  </Link>
                </li>
                <li>
                  <Link to="/quan-tri/tu-van?status=new">Xem đăng ký tư vấn mới</Link>
                </li>
                <li>
                  <Link to="/quan-tri/hoc-vien?verified=false">Học viên chưa xác nhận email</Link>
                </li>
                <li>
                  <Link to="/quan-tri/hoc-vien?course=none">Học viên chưa có khóa học</Link>
                </li>
                <li>
                  <a href="/api/admin/students/export.csv" download>
                    Xuất danh sách học viên (CSV)
                  </a>
                </li>
                <li>
                  <Link to="/quan-tri/nhat-ky">Nhật ký thao tác</Link>
                </li>
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

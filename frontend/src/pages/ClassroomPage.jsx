import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { MaterialList, Notice } from '../components/CourseMaterials.jsx';
import { ROUTES } from '../data.js';
import './listing.css';
import './auth.css';

// Lớp học của một khóa: /hoc-vien/khoa/:code — trang Google Sites (trang nhúng) và tài liệu của khóa.
export default function ClassroomPage() {
  const { code } = useParams();
  const { status, setMe } = useAuth();
  const location = useLocation();
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    if (status !== 'in') return undefined;
    let alive = true;
    setState({ loading: true });
    api(`/api/learning/${encodeURIComponent(code)}`)
      .then((d) => {
        if (!alive) return;
        setState({ data: d });
        document.title = `${d.course.title} · Lớp học trực tuyến`;
      })
      .catch((err) => {
        if (!alive) return;
        if (err.status === 401) setMe(null);
        else if (err.status === 403) setState({ notice: { kind: 'denied', detail: err.detail, code: err.code } });
        else if (err.status === 404) setState({ notice: { kind: 'error', detail: 'Không tìm thấy khóa học này.' } });
        else setState({ notice: { kind: 'error', detail: err.detail } });
      });
    return () => {
      alive = false;
    };
  }, [code, status, setMe]);

  if (status === 'out') {
    return <Navigate to={`${ROUTES.student}?next=${encodeURIComponent(location.pathname)}`} replace />;
  }

  const course = state.data?.course;
  return (
    <div className="course-shell pg-listing pg-auth">
      <section className="classroom wrap" aria-labelledby="classroom-title">
        <nav className="classroom__nav" aria-label="Điều hướng lớp học">
          <Link to={ROUTES.student}>
            <span aria-hidden="true">←</span> Chọn khóa khác
          </Link>
        </nav>
        <p className="classroom__eyebrow">Lớp học trực tuyến</p>
        <h1 id="classroom-title">{course ? course.title : 'Lớp học'}</h1>

        {(status === 'loading' || state.loading) && !state.notice && (
          <div className="auth-card auth-card--placeholder" aria-busy="true">
            <span className="auth-sr">Đang mở lớp học…</span>
            <span className="auth-skeleton" />
            <span className="auth-skeleton auth-skeleton--short" />
          </div>
        )}
        {state.notice && (
          <div className="auth-card classroom__notice" role="alert">
            <Notice notice={state.notice} next={location.pathname} />
          </div>
        )}
        {state.data && (
          <div className="classroom__body learning-tool">
            <MaterialList code={code} materials={state.data.materials} />
          </div>
        )}
      </section>
    </div>
  );
}

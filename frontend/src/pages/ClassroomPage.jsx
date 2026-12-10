import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import InlinePage from '../components/InlinePage.jsx';
import { MaterialList, Notice } from '../components/CourseMaterials.jsx';
import { ROUTES } from '../data.js';
import './listing.css';
import './auth.css';

// Lớp học của một khóa: /hoc-vien/khoa/:code.
// Trang tài liệu (bộ ôn thi / nội dung lấy từ Google Sites) và trang nhúng hiện liền mạch toàn chiều rộng;
// trắc nghiệm, bài thực hành, tệp, liên kết nằm bên dưới.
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
  const materials = state.data?.materials || [];
  const main = materials.filter((m) => (m.kind === 'page' || m.kind === 'embed') && m.url);
  const rest = materials.filter((m) => !main.includes(m));

  return (
    <div className="pg-auth pg-classroom">
      <div className="classroom-bar">
        <div className="classroom-bar__in">
          <Link className="classroom-bar__back" to={ROUTES.student}>
            <span aria-hidden="true">←</span> Chọn khóa khác
          </Link>
          <h1 className="no-display classroom-bar__title">{course ? course.title : 'Lớp học'}</h1>
        </div>
      </div>

      {(status === 'loading' || state.loading) && !state.notice && (
        <div className="classroom-wrap">
          <div className="auth-card auth-card--placeholder" aria-busy="true">
            <span className="auth-sr">Đang mở lớp học…</span>
            <span className="auth-skeleton" />
            <span className="auth-skeleton auth-skeleton--short" />
          </div>
        </div>
      )}
      {state.notice && (
        <div className="classroom-wrap">
          <div className="auth-card classroom__notice" role="alert">
            <Notice notice={state.notice} next={location.pathname} />
          </div>
        </div>
      )}

      {main.map((m) =>
        m.kind === 'page' ? (
          <InlinePage key={m.id} material={m} />
        ) : (
          <iframe
            key={m.id}
            className="inline-page inline-page--site"
            src={m.url}
            title={m.title}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="fullscreen; clipboard-write"
            allowFullScreen
          />
        )
      )}

      {state.data && (rest.length > 0 || main.length === 0) && (
        <section className="classroom-wrap" aria-labelledby="classroom-more">
          {main.length > 0 && (
            <h2 id="classroom-more" className="classroom__more">
              Bài tập và tài liệu khác
            </h2>
          )}
          <div className="classroom__body learning-tool">
            <MaterialList code={code} materials={rest} />
          </div>
        </section>
      )}
    </div>
  );
}

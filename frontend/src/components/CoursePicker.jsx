import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { CONTACT, ROUTES } from '../data.js';

const dateFmt = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

// Trang e-learning: học viên chọn khóa để vào lớp. Lấy từ GET /api/learning.
export default function CoursePicker() {
  const { setMe } = useAuth();
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let alive = true;
    api('/api/learning')
      .then((d) => alive && setState({ courses: d.courses || [] }))
      .catch((err) => {
        if (!alive) return;
        if (err.status === 401) setMe(null);
        setState({ error: err.detail || 'Chưa tải được danh sách khóa học.' });
      });
    return () => {
      alive = false;
    };
  }, [setMe]);

  if (state.loading) {
    return (
      <div className="course-pick" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className="course-pick__card course-pick__card--skeleton" />
        ))}
      </div>
    );
  }
  if (state.error) return <p className="auth-empty">{state.error}</p>;

  const courses = state.courses;
  const anyActive = courses.some((c) => c.active);

  return (
    <>
      {!anyActive && (
        <p className="auth-empty">
          Anh chị chưa được cấp quyền khóa nào. Thầy sẽ mở lớp sau khi anh chị đăng ký — nhắn{' '}
          <a href={CONTACT.zaloHref} target="_blank" rel="noopener noreferrer">
            Zalo {CONTACT.phone}
          </a>{' '}
          nếu cần.
        </p>
      )}
      <ul className="course-pick">
        {courses.map((c) => (
          <li key={c.code}>
            <CourseCard course={c} />
          </li>
        ))}
      </ul>
    </>
  );
}

function CourseCard({ course: c }) {
  const expires = c.expires_at ? dateFmt.format(new Date(c.expires_at)) : null;
  if (c.active) {
    return (
      <Link className="course-pick__card is-open" to={`${ROUTES.student}/khoa/${encodeURIComponent(c.code)}`}>
        <span className="course-pick__badge">Đã ghi danh</span>
        <strong className="course-pick__title">{c.title}</strong>
        {c.description && <span className="course-pick__desc">{c.description}</span>}
        <span className="course-pick__meta">{expires ? `Học đến ${expires}` : 'Không giới hạn thời gian'}</span>
        <span className="course-pick__cta">
          Vào lớp <span aria-hidden="true">→</span>
        </span>
      </Link>
    );
  }
  return (
    <div className="course-pick__card is-locked" aria-disabled="true">
      <span className="course-pick__badge">{c.enrolled ? 'Đã hết hạn' : 'Chưa đăng ký'}</span>
      <strong className="course-pick__title">{c.title}</strong>
      {c.description && <span className="course-pick__desc">{c.description}</span>}
      <span className="course-pick__meta">
        {c.enrolled && expires ? `Hết hạn ngày ${expires}. ` : ''}
        <a href={CONTACT.zaloHref} target="_blank" rel="noopener noreferrer">
          {c.enrolled ? 'Nhắn Zalo để gia hạn' : 'Nhắn Zalo để đăng ký'}
        </a>
      </span>
    </div>
  );
}

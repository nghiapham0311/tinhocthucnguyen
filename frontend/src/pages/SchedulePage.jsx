import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../data.js';
import './listing.css';

// Lịch thi do dịch vụ drive-sync đọc từ trang thông báo của ĐH Thủ Dầu Một → /drive/exam-schedule.json
const SOURCE = '/drive/exam-schedule.json';
const HOUR = 60 * 60 * 1000;
const STALE_AFTER = 3 * HOUR; // dịch vụ đồng bộ 5 phút/lần; quá 3 giờ chưa cập nhật coi như cũ
const schoolToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format();

function useExamSchedule() {
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch(SOURCE, { cache: 'no-cache' });
        if (!r.ok) throw new Error();
        const { notices, checkedAt } = await r.json();
        if (!notices?.length) throw new Error();
        const today = schoolToday();
        const upcoming = notices.find((n) => n.date >= today) ?? null;
        if (alive)
          setState({
            upcoming,
            notice: upcoming || notices.at(-1),
            stale: Date.now() - Date.parse(checkedAt) >= STALE_AFTER,
          });
      } catch {
        if (alive) setState({ failed: true });
      }
    };
    load();
    const t = setInterval(() => {
      if (!document.hidden) load();
    }, HOUR);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return state;
}

export default function SchedulePage() {
  const s = useExamSchedule();
  const status = s.loading
    ? 'Xem thông báo của trường để kiểm tra lịch mới nhất.'
    : s.failed
      ? 'Chưa tải được lịch tự động. Vui lòng xem danh sách thông báo của trường.'
      : s.stale
        ? 'Đang hiển thị dữ liệu từ lần kiểm tra thành công gần nhất.'
        : s.upcoming
          ? 'Đợt thi sắp tới gần nhất theo thông báo của trường.'
          : 'Chưa thấy đợt thi sắp tới trên danh sách của trường.';
  const n = s.notice;

  return (
    <div className="course-shell">
      <section className="pg-listing exam-schedule wrap" aria-labelledby="exam-schedule-title">
        <header className="exam-schedule__intro">
          <h1 id="exam-schedule-title">Lịch thi chứng chỉ CNTT</h1>
          <p>Đại học Thủ Dầu Một · Chứng chỉ Ứng dụng CNTT cơ bản và nâng cao</p>
        </header>
        <div className="exam-schedule__grid">
          <section className="exam-schedule__card" aria-labelledby="upcoming-exam-title">
            <h2 id="upcoming-exam-title">Thông báo tổ chức thi</h2>
            <p role="status">{status}</p>
            {n && (
              <div className="exam-notice">
                <div className="exam-notice__date">
                  <h3>{s.upcoming ? 'Ngày thi sắp tới' : 'Đợt thi đã qua gần nhất'}</h3>
                  <time dateTime={n.date}>{n.date.split('-').reverse().join('/')}</time>
                </div>
                <div className="exam-notice__deadlines">
                  {n.online && (
                    <div>
                      <span>Hạn nộp trực tuyến</span>
                      <strong>{n.online}</strong>
                    </div>
                  )}
                  {n.inPerson && (
                    <div>
                      <span>Hạn nộp tại trung tâm</span>
                      <strong>{n.inPerson}</strong>
                    </div>
                  )}
                </div>
                <a href={n.url} target="_blank" rel="noopener noreferrer">
                  Đọc thông báo gốc
                </a>
              </div>
            )}
          </section>
          <section className="exam-schedule__card exam-schedule__registration" aria-labelledby="exam-register-title">
            <h2 id="exam-register-title">Đăng ký dự thi</h2>
            <p>Nộp hồ sơ trên cổng đăng ký của Đại học Thủ Dầu Một khi có đợt mở.</p>
            <div className="exam-schedule__actions">
              <a
                className="exam-schedule__primary"
                href="https://itcsoft.tdmu.edu.vn/dangkythionline"
                target="_blank"
                rel="noopener noreferrer"
              >
                Đăng ký thi tại trường <span aria-hidden="true">↗</span>
              </a>
              <a href="https://dtc.tdmu.edu.vn/danhsachkhoathi" target="_blank" rel="noopener noreferrer">
                Tất cả thông báo thi <span aria-hidden="true">↗</span>
              </a>
              <Link to={`${ROUTES.cert}#lich-hoc`}>
                Xem lịch ôn thi <span aria-hidden="true">→</span>
              </Link>
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}

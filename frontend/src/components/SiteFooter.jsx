import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import { CONTACT, COURSES, ROUTES } from '../data.js';

export default function SiteFooter() {
  return (
    <footer className="site-ft">
      <div className="wrap site-ft__grid">
        <div>
          <Logo height={55} />
          <p>Lớp tin học thực hành tại Thủ Dầu Một.</p>
        </div>
        <nav aria-label="Khám phá">
          <strong>Khám phá</strong>
          <Link to={ROUTES.home}>Trang chủ</Link>
          <Link to={ROUTES.courses}>Khóa học</Link>
          <Link to={ROUTES.schedule}>Lịch thi</Link>
          <Link to="/#gioi-thieu">Giới thiệu</Link>
        </nav>
        <nav aria-label="Các khóa học">
          <strong>Các khóa học</strong>
          {COURSES.map((c) => (
            <Link key={c.key} to={c.path}>
              {c.title}
            </Link>
          ))}
        </nav>
        <div className="site-ft__contact">
          <strong>Liên hệ</strong>
          <p>{CONTACT.address}</p>
          <a href={CONTACT.phoneHref}>Gọi {CONTACT.phoneDisplay}</a>
          <a href={CONTACT.zaloHref} target="_blank" rel="noopener noreferrer">
            Nhắn Zalo
          </a>
          <span>Facebook: {CONTACT.facebook}</span>
        </div>
      </div>
      <div className="wrap site-ft__end">© Tin học Thức Nguyễn Edu</div>
    </footer>
  );
}

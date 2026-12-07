import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import footerLogo from '../assets/images/logo.svg';
import { CONTACT, COURSES, ROUTES } from '../data.js';
import desktopBackground from '../assets/footer-water-desktop.webp';
import mobileBackground from '../assets/footer-water-mobile.webp';

export default function SiteFooter() {
  return (
    <footer className="site-ft" id="chan-trang">
      <picture className="site-ft__background" aria-hidden="true">
        <source media="(max-width: 700px)" srcSet={mobileBackground} />
        <img src={desktopBackground} alt="" width="2160" height="1215" loading="lazy" decoding="async" />
      </picture>
      <div className="wrap site-ft__grid">
        <div className="site-ft__brand">
          <Logo height={55} imageSource={footerLogo} />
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
          <div className="site-ft__actions">
            <a href={CONTACT.phoneHref}>Gọi {CONTACT.phoneDisplay}</a>
            <a className="site-ft__chat" href={CONTACT.zaloHref} target="_blank" rel="noopener noreferrer">
              Nhắn Zalo
            </a>
          </div>
          <span>Facebook: {CONTACT.facebook}</span>
        </div>
      </div>
      <div className="wrap site-ft__end">© Tin học Thức Nguyễn Edu</div>
    </footer>
  );
}

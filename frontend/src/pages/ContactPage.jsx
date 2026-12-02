import { Link } from 'react-router-dom';
import { CONTACT } from '../data.js';
import './listing.css';

export default function ContactPage() {
  return (
    <div className="pg-contact">
      <section className="wrap contact-location" id="lien-he" aria-labelledby="contact-location-title">
        <h1 id="contact-location-title">Liên hệ</h1>
        <div className="contact-channels">
          <Link to="/#dang-ky">
            <strong>Đăng ký tư vấn</strong>
            <span>
              Xem biểu mẫu <span aria-hidden="true">→</span>
            </span>
          </Link>
          <a href={CONTACT.phoneHref}>
            <strong>Gọi thầy Thức</strong>
            <span>
              {CONTACT.phone} <span aria-hidden="true">→</span>
            </span>
          </a>
          <a href={CONTACT.zaloHref} target="_blank" rel="noopener noreferrer">
            <strong>Nhắn Zalo</strong>
            <span>
              {CONTACT.phone} <span aria-hidden="true">↗</span>
            </span>
          </a>
        </div>
        <div className="contact-map">
          <iframe
            title="Bản đồ vị trí lớp Tin học Thức Nguyễn Edu"
            src={CONTACT.mapEmbed}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
          <div className="contact-map-card">
            <h3 className="no-display">Tin học Thức Nguyễn Edu</h3>
            <address>{CONTACT.address}</address>
            <p>Phòng học đối diện cổng 1 Đại học Thủ Dầu Một.</p>
            <a href={CONTACT.mapDirections} target="_blank" rel="noopener noreferrer">
              Chỉ đường đến lớp học <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

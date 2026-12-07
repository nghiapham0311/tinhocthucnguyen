import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CONTACT } from '../data.js';

// Nút Zalo nổi. Tự ẩn khi một vùng cần bấm chính xác hiện ra:
// - footer (đã có nút Gọi / Nhắn Zalo riêng),
// - bảng chọn ca ở trang Luyện thi (nút nổi dễ che ô ca góc dưới phải).
// Muốn thêm vùng khác, gắn thuộc tính data-zalo-avoid vào phần tử đó.
const AVOID = '#chan-trang, [data-zalo-avoid]';

export default function ZaloFloat() {
  const { pathname } = useLocation();
  const [tucked, setTucked] = useState(false);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    const visible = new Set();
    const watched = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
      setTucked(visible.size > 0);
    }, { rootMargin: '0px 0px -72px 0px' });

    // Trang có thể tải chậm (lazy), nên dò lại vài lần sau khi đổi trang.
    const scan = () => document.querySelectorAll(AVOID).forEach((el) => {
      if (!watched.has(el)) { watched.add(el); io.observe(el); }
    });
    scan();
    const timers = [300, 1000, 2500].map((ms) => setTimeout(scan, ms));
    setTucked(false);
    return () => { timers.forEach(clearTimeout); io.disconnect(); };
  }, [pathname]);

  return (
    <a
      className={`zalo-float ${tucked ? 'is-tucked' : ''}`}
      href={CONTACT.zaloHref}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Nhắn Zalo ${CONTACT.phone}`}
      aria-hidden={tucked ? 'true' : undefined}
      tabIndex={tucked ? -1 : undefined}
    >
      <i aria-hidden="true">Zalo</i>
      <b>Tư vấn ngay</b>
    </a>
  );
}

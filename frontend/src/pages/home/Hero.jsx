import { useCallback, useEffect, useRef, useState } from 'react';
import Img from '../../components/Img.jsx';
import { useImage } from '../../images.js';
import { ROUTES } from '../../data.js';
import { RollButton, useReducedMotion } from './shared.jsx';

const SLIDE_LABELS = ['Thông báo khai giảng', 'Luyện thi chứng chỉ CNTT', 'Tin học thiếu nhi', 'Tin học văn phòng'];

const Check = () => (
  <i>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  </i>
);

const pillIcon = (paths) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {paths}
  </svg>
);

const SLIDES = [
  {
    badge: 'THÔNG BÁO',
    title: 'Khai giảng lớp mới mỗi tháng',
    t2: 'TIN HỌC THIẾU NHI · LUYỆN THI CNTT · VĂN PHÒNG',
    cta: { label: 'ĐĂNG KÝ NGAY', href: '#dang-ky' },
  },
  {
    badge: 'LUYỆN THI',
    title: 'Chứng chỉ ứng dụng CNTT',
    t2: 'CƠ BẢN VÀ NÂNG CAO',
    sub: 'Cập nhật đề thi và lý thuyết mới. Thi tại Đại học Thủ Dầu Một.',
    pillIcon: pillIcon(
      <>
        <circle cx="12" cy="9" r="6" />
        <path d="m9 14-2 8 5-3 5 3-2-8" />
      </>,
    ),
    pill: 'CHỨNG CHỈ DO BỘ GD&ĐT CẤP',
    chips: ['Ôn theo định dạng đề thi của trường', 'Thi thử trực tuyến theo cấu trúc đề thi'],
    note: { strong: 'Dành cho sinh viên và người đi làm cần ôn thi chứng chỉ CNTT.' },
    cta: { label: 'XEM KHÓA LUYỆN THI', to: ROUTES.cert },
  },
  {
    badge: 'THIẾU NHI',
    title: 'Tin học cho bé lớp 3–9',
    t2: 'WORD · EXCEL · POWERPOINT · CANVA',
    sub: 'Nắm vững nền tảng máy tính, tự tin học tập ở trường',
    pillIcon: pillIcon(
      <>
        <rect x="3" y="6" width="18" height="13" rx="2" />
        <path d="M3 10h18M7 15h4" />
      </>,
    ),
    pill: 'Học phí: hỏi khi tư vấn',
    chips: ['HỌC THỰC HÀNH', 'HỖ TRỢ SAU KHÓA HỌC'],
    note: { strong: 'Phụ huynh có thể đến xem lớp trước khi đăng ký.', span: 'Liên hệ để biết lịch học.' },
    cta: { label: 'XEM KHÓA THIẾU NHI', to: ROUTES.kids },
  },
  {
    badge: 'NGƯỜI ĐI LÀM',
    title: 'Tin học văn phòng',
    t2: 'WORD · EXCEL · POWERPOINT · IN ẤN',
    sub: 'Làm việc nhanh, chính xác, chuyên nghiệp',
    pillIcon: pillIcon(
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </>,
    ),
    pill: 'KHAI GIẢNG: [NGÀY]',
    chips: ['THỰC HÀNH TRÊN MÁY', 'KỸ NĂNG IN ẤN'],
    note: { strong: 'Dành cho sinh viên mới ra trường và người đi làm.', span: 'Liên hệ để hỏi ca học.' },
    cta: { label: 'XEM KHÓA VĂN PHÒNG', to: ROUTES.office },
  },
];

const ART = [
  { cls: 'hero-art-opening', name: 'hero-khai-giang-laptop-3d', alt: 'Laptop 3D với logo TN cùng các biểu tượng Word, Excel và PowerPoint', w: 1254, h: 1254 },
  { cls: 'hero-art-certificate', name: 'hero-chung-chi-cntt-tach-nen', alt: 'Bìa chứng chỉ Ứng dụng CNTT cơ bản và nâng cao', w: 1280, h: 853 },
  { cls: 'hero-art-kids', name: 'hero-thieu-nhi-tach-nen', alt: 'Hai học sinh sử dụng máy tính cùng biểu tượng Word, Excel, PowerPoint và Canva', w: 1240, h: 1000 },
  { cls: 'hero-art-office', name: 'hero-van-phong-tach-nen', alt: 'Kính, bút và tập báo cáo có biểu đồ minh họa tin học văn phòng', w: 1000, h: 856 },
];

const pad2 = (n) => String(n).padStart(2, '0');

export default function Hero() {
  const reduced = useReducedMotion();
  const [st, setSt] = useState({ slide: 0, artTurn: 0, booted: false });
  const [timerKey, setTimerKey] = useState(0);
  const pausedRef = useRef(false);
  const touchX = useRef(null);
  const artRef = useRef(null);
  const bgLarge = useImage('nen-thu-dau-mot-3840').src;
  const bgSmall = useImage('nen-thu-dau-mot-1600').src;

  // Chuyển slide; khối ảnh 3D quay theo hướng ngắn nhất (kể cả khi vòng lại đầu).
  const show = useCallback((pick) => {
    setSt((s) => {
      const slide = (pick(s.slide) + 4) % 4;
      const movement = ((slide - s.slide + 6) % 4) - 2;
      return { slide, artTurn: s.artTurn + movement, booted: true };
    });
  }, []);

  useEffect(() => {
    if (reduced) return undefined;
    const id = setInterval(() => {
      if (!pausedRef.current) show((cur) => cur + 1);
    }, 5000);
    return () => clearInterval(id);
  }, [reduced, timerKey, show]);

  const go = (pick) => {
    show(pick);
    setTimerKey((k) => k + 1);
  };

  const onTouchStart = (e) => {
    touchX.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 50) go((cur) => cur + (dx < 0 ? 1 : -1));
    touchX.current = null;
  };

  // Nghiêng khối ảnh theo vị trí chuột.
  const onArtMove = (event) => {
    if (event.pointerType !== 'mouse' || reduced) return;
    const art = artRef.current;
    const bounds = art.getBoundingClientRect();
    const horizontal = (event.clientX - bounds.left) / bounds.width - 0.5;
    const vertical = (event.clientY - bounds.top) / bounds.height - 0.5;
    art.style.setProperty('--art-tilt-x', (7 - vertical * 18).toFixed(1) + 'deg');
    art.style.setProperty('--art-tilt-y', (-12 + horizontal * 24).toFixed(1) + 'deg');
  };
  const onArtLeave = () => {
    artRef.current?.style.removeProperty('--art-tilt-x');
    artRef.current?.style.removeProperty('--art-tilt-y');
  };

  const cur = st.slide;
  const heroStyle = {
    ...(bgLarge ? { '--hero-bg-lg': `url("${bgLarge}")` } : {}),
    ...(bgSmall ? { '--hero-bg-sm': `url("${bgSmall}")` } : {}),
  };

  return (
    <section
      className={`hero ${st.booted ? 'booted' : ''}`}
      id="hero"
      style={heroStyle}
      onMouseEnter={() => (pausedRef.current = true)}
      onMouseLeave={() => (pausedRef.current = false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      aria-roledescription="carousel"
      aria-label="Thông báo nổi bật"
    >
      <div className="wrap hero-in">
        <div className="slides" id="slides" aria-live="polite">
          {SLIDES.map((s, i) => {
            const Title = i === 0 ? 'h1' : 'h2';
            return (
              <div key={s.badge} className={`slide ${i === cur ? 'on' : ''}`} aria-hidden={i === cur ? 'false' : 'true'}>
                <span className="badge a" style={{ '--d': 0 }}>
                  {s.badge}
                </span>
                <Title className="a" style={{ '--d': 1 }}>
                  {s.title}
                </Title>
                <span className="t2 a" style={{ '--d': 2 }}>
                  {s.t2}
                </span>
                {s.sub && (
                  <span className="sub a" style={{ '--d': 3 }}>
                    {s.sub}
                  </span>
                )}
                {s.pill && (
                  <span className="pill a" style={{ '--d': 4 }}>
                    {s.pillIcon}
                    <i />
                    {s.pill}
                  </span>
                )}
                {s.chips && (
                  <div className="chips a" style={{ '--d': 5 }}>
                    {s.chips.map((c) => (
                      <span className="chip" key={c}>
                        <Check />
                        {c}
                      </span>
                    ))}
                  </div>
                )}
                {s.note && (
                  <div className="note a" style={{ '--d': 6 }}>
                    <strong>{s.note.strong}</strong>
                    {s.note.span && <span>{s.note.span}</span>}
                  </div>
                )}
                <div className="cta-row a" style={{ '--d': 7 }}>
                  <RollButton to={s.cta.to} href={s.cta.href}>
                    {s.cta.label}
                  </RollButton>
                </div>
              </div>
            );
          })}
        </div>

        <div className="hero-art" ref={artRef} onPointerMove={onArtMove} onPointerLeave={onArtLeave}>
          <div className="hero-art-scene">
            <div className="hero-art-rotor" style={{ '--art-angle': `${st.artTurn * -90}deg` }}>
              {ART.map((a, i) => (
                <div key={a.cls} className={`hero-art-face ${a.cls}`} aria-hidden={i === cur ? 'false' : 'true'}>
                  <Img name={a.name} alt={a.alt} width={a.w} height={a.h} className="hero-art-img" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="slider-ui">
          <div className="hero-pagination">
            <div className="hero-count" aria-hidden="true">
              <span>{pad2(cur + 1)}</span>
              <span className="hero-count-rule" />
              <span>{pad2(SLIDE_LABELS.length)}</span>
            </div>
            <div className="arrows">
              <button className="arw" id="prev" onClick={() => go((c) => c - 1)} type="button" aria-label="Xem mục trước">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M19 12H5m6-6-6 6 6 6" />
                </svg>
              </button>
              <button className="arw" id="next" onClick={() => go((c) => c + 1)} type="button" aria-label="Xem mục tiếp theo">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14m-6-6 6 6-6 6" />
                </svg>
              </button>
            </div>
          </div>
          <div className="dots" id="dots" role="group" aria-label="Chọn nội dung giới thiệu">
            {SLIDE_LABELS.map((label, i) => (
              <button key={label} className="dot" type="button" aria-current={String(i === cur)} aria-label={label} onClick={() => go(() => i)} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

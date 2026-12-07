import { useCallback, useEffect, useRef, useState } from 'react';
import Img from '../../components/Img.jsx';
import { ROUTES } from '../../data.js';
import { PHONE_QUERY, RollButton, useMediaQuery, useReducedMotion } from './shared.jsx';
import mobileBackground from '../../assets/home-mobile/nen-thu-dau-mot-1600.webp';
// Laptop khai giảng: ảnh đã bỏ tay và ly, nền trong suốt. Dùng file local cho mọi màn hình
// để ảnh cũ cùng tên trên Google Drive không ghi đè.
import openingLaptop from '../../assets/hero/hero-khai-giang-laptop-tn.webp';
import mobileCertificate from '../../assets/home-mobile/hero-chung-chi-cntt-tach-nen.webp';
import mobileKids from '../../assets/home-mobile/hero-thieu-nhi-tach-nen.webp';
import mobileOffice from '../../assets/home-mobile/hero-van-phong-tach-nen.webp';

const SLIDE_LABELS = ['Thông báo khai giảng', 'Luyện thi chứng chỉ CNTT', 'Tin học thiếu nhi', 'Tin học văn phòng'];

const SLIDES = [
  {
    badge: 'THÔNG BÁO',
    title: 'Khai giảng lớp mới mỗi tháng',
    t2: 'TIN HỌC THIẾU NHI · LUYỆN THI CNTT · VĂN PHÒNG',
    sub: 'Lớp tin học thực hành tại Thủ Dầu Một.',
    cta: { label: 'XEM KHÓA HỌC', href: '#h-courses' },
    secondary: { label: 'Đăng ký tư vấn', href: '#dang-ky' },
  },
  {
    badge: 'LUYỆN THI',
    title: 'Chứng chỉ ứng dụng CNTT',
    t2: 'CƠ BẢN VÀ NÂNG CAO',
    sub: 'Ôn đề mới, thi tại Đại học Thủ Dầu Một. Trường cấp chứng chỉ.',
    cta: { label: 'XEM KHÓA LUYỆN THI', to: ROUTES.cert },
  },
  {
    badge: 'THIẾU NHI',
    title: 'Tin học cho bé lớp 3–9',
    t2: 'WORD · EXCEL · POWERPOINT · CANVA',
    sub: 'Học thực hành trên máy. Phụ huynh có thể đến xem lớp trước khi đăng ký.',
    cta: { label: 'XEM KHÓA THIẾU NHI', to: ROUTES.kids },
  },
  {
    badge: 'NGƯỜI ĐI LÀM',
    title: 'Tin học văn phòng',
    t2: 'WORD · EXCEL · POWERPOINT · IN ẤN',
    sub: 'Thực hành kỹ năng dùng trong công việc. Liên hệ để chọn ca học phù hợp.',
    cta: { label: 'XEM KHÓA VĂN PHÒNG', to: ROUTES.office },
  },
];

const ART = [
  { cls: 'hero-art-opening', alt: 'Laptop 3D với logo TN cùng các biểu tượng Word, Excel và PowerPoint', w: 1254, h: 1254, localOnly: openingLaptop },
  { cls: 'hero-art-certificate', name: 'hero-chung-chi-cntt-tach-nen', alt: 'Bìa chứng chỉ Ứng dụng CNTT cơ bản và nâng cao', w: 1280, h: 853, mobile: mobileCertificate },
  { cls: 'hero-art-kids', name: 'hero-thieu-nhi-tach-nen', alt: 'Hai học sinh sử dụng máy tính cùng biểu tượng Word, Excel, PowerPoint và Canva', w: 1240, h: 1000, mobile: mobileKids },
  { cls: 'hero-art-office', name: 'hero-van-phong-tach-nen', alt: 'Kính, bút và tập báo cáo có biểu đồ minh họa tin học văn phòng', w: 1000, h: 856, mobile: mobileOffice },
];

const pad2 = (n) => String(n).padStart(2, '0');

export default function Hero() {
  const reduced = useReducedMotion();
  const phone = useMediaQuery(PHONE_QUERY);
  const [st, setSt] = useState({ slide: 0, artTurn: 0, seen: [0], booted: false });
  const [timerKey, setTimerKey] = useState(0);
  const pausedRef = useRef(false);
  const touchX = useRef(null);
  const artRef = useRef(null);

  // Chuyển slide; khối ảnh 3D quay theo hướng ngắn nhất (kể cả khi vòng lại đầu).
  const show = useCallback((pick) => {
    setSt((s) => {
      const slide = (pick(s.slide) + 4) % 4;
      const movement = ((slide - s.slide + 6) % 4) - 2;
      return {
        slide,
        artTurn: s.artTurn + movement,
        seen: s.seen.includes(slide) ? s.seen : [...s.seen, slide],
        booted: true,
      };
    });
  }, []);

  useEffect(() => {
    if (reduced || phone) return undefined;
    const id = setInterval(() => {
      if (!pausedRef.current && !document.hidden) show((cur) => cur + 1);
    }, 5000);
    return () => clearInterval(id);
  }, [reduced, phone, timerKey, show]);

  const go = (pick) => {
    show(pick);
    setTimerKey((k) => k + 1);
  };

  const onTouchStart = (e) => {
    const { clientX, clientY } = e.touches[0];
    touchX.current = { clientX, clientY };
  };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current.clientX;
    const dy = e.changedTouches[0].clientY - touchX.current.clientY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go((cur) => cur + (dx < 0 ? 1 : -1));
    touchX.current = null;
  };

  // Nghiêng khối ảnh theo vị trí chuột.
  const onArtMove = (event) => {
    if (event.pointerType !== 'mouse' || reduced || phone) return;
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

  return (
    <section
      className={`hero ${st.booted ? 'booted' : ''}`}
      id="hero"
      onMouseEnter={() => (pausedRef.current = true)}
      onMouseLeave={() => (pausedRef.current = false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onTouchCancel={() => (touchX.current = null)}
      aria-roledescription="carousel"
      aria-label="Thông báo nổi bật"
    >
      <Img
        name={phone ? 'nen-thu-dau-mot-1600' : 'nen-thu-dau-mot-3840'}
        className="hero-background"
        waitForDrive
        driveSize={phone ? 'w768-rw' : 'w1600-rw'}
        fallbackSrc={phone ? mobileBackground : undefined}
        placeholder={false}
        loading="eager"
      />
      <div className="wrap hero-in">
        <div className="slides" id="slides" aria-live="polite">
          {SLIDES.map((s, i) => {
            const Title = i === 0 ? 'h1' : 'h2';
            return (
              <div key={s.badge} className={`slide ${i === cur ? 'on' : ''}`} aria-hidden={i !== cur} inert={i === cur ? undefined : ''}>
                <span className="badge a" style={{ '--d': 0 }}>
                  {s.badge}
                </span>
                <Title className="a" style={{ '--d': 1 }}>
                  {s.title}
                </Title>
                <span className="t2 a" style={{ '--d': 2 }}>
                  {s.t2}
                </span>
                <p className="sub a" style={{ '--d': 3 }}>
                  {s.sub}
                </p>
                <div className="cta-row a" style={{ '--d': 4 }}>
                  <RollButton to={s.cta.to} href={s.cta.href}>
                    {s.cta.label}
                  </RollButton>
                  {s.secondary && (
                    <a className="hero-courses" href={s.secondary.href}>
                      {s.secondary.label}
                    </a>
                  )}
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
                  {st.seen.includes(i) && a.localOnly && (
                    <img
                      src={a.localOnly}
                      alt={a.alt}
                      width={a.w}
                      height={a.h}
                      className="hero-art-img"
                      decoding="async"
                      fetchPriority={i === cur ? 'high' : 'auto'}
                    />
                  )}
                  {st.seen.includes(i) && !a.localOnly && (
                    <Img
                      name={a.name}
                      alt={a.alt}
                      width={a.w}
                      height={a.h}
                      className="hero-art-img"
                      waitForDrive
                      driveSize={phone ? 'w768-rw' : 'w1024-rw'}
                      fallbackSrc={phone ? a.mobile : undefined}
                      loading="eager"
                      fetchPriority={i === cur ? 'high' : 'auto'}
                    />
                  )}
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

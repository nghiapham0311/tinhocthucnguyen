import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import Img from '../components/Img.jsx';
import { CONTACT, ROUTES } from '../data.js';
import './cert.css';

// ===== Dữ liệu trang =====

const MARQUEE = [
  'Ôn sát đề thi',
  'Thi thử có chấm điểm',
  'Chứng chỉ Bộ GD&ĐT',
  'Thi tại ĐH Thủ Dầu Một',
  'Lớp nhiều trợ giảng kèm bài hướng dẫn ',
  'Khai giảng hàng tháng',
  'Ôn sát đề thi',
  'Thi thử có chấm điểm',
  'Chứng chỉ Bộ GD&ĐT',
  'Thi tại ĐH Thủ Dầu Một',
  'Lớp nhỏ, kèm riêng',
  'Khai giảng 02/12',
];

const SLOT_LABELS = {
  bsaa: 'Cơ bản · Sáng · Thứ 2, 4, 6 · 9h30 – 11h30',
  bsac: 'Cơ bản · Sáng · Thứ 3, 5, 7 · 9h30 – 11h30',
  bcha: 'Cơ bản · Chiều · Thứ 2, 4, 6 · 15h30 – 17h30',
  bt1a: 'Cơ bản · Tối · Ca 1 · Thứ 2, 4, 6 · 17h30 – 19h30',
  bt1c: 'Cơ bản · Tối · Ca 1 · Thứ 3, 5, 7 · 17h30 – 19h30',
  bt2a: 'Cơ bản · Tối · Ca 2 · Thứ 2, 4, 6 · 19h30 – 21h30',
  nsaa: 'Nâng cao · Sáng · Thứ 2, 4, 6 · 9h30 – 11h30',
  nsac: 'Nâng cao · Sáng · Thứ 3, 5, 7 · 9h30 – 11h30',
  nchc: 'Nâng cao · Chiều · Thứ 3, 5, 7 · 15h30 – 17h30',
  nt1a: 'Nâng cao · Tối · Ca 1 · Thứ 2, 4, 6 · 17h30 – 19h30',
  nt1c: 'Nâng cao · Tối · Ca 1 · Thứ 3, 5, 7 · 17h30 – 19h30',
  nt2a: 'Nâng cao · Tối · Ca 2 · Thứ 2, 4, 6 · 19h30 – 21h30',
  nt2c: 'Nâng cao · Tối · Ca 2 · Thứ 3, 5, 7 · 19h30 – 21h30',
};

const DAYS = ['Thứ 2, 4, 6', 'Thứ 3, 5, 7'];

// Mỗi hàng: [icon, tên buổi, giờ, [ca Thứ 2-4-6, ca Thứ 3-5-7]] — null = không mở lớp
const SCHEDULES = [
  [
    ['sun', 'Sáng', '9h30 – 11h30', ['bsaa', 'bsac']],
    ['dusk', 'Chiều', '15h30 – 17h30', ['bcha', null]],
    ['moon', 'Tối · Ca 1', '17h30 – 19h30', ['bt1a', 'bt1c']],
    ['moon', 'Tối · Ca 2', '19h30 – 21h30', ['bt2a', null]],
  ],
  [
    ['sun', 'Sáng', '9h30 – 11h30', ['nsaa', 'nsac']],
    ['dusk', 'Chiều', '15h30 – 17h30', [null, 'nchc']],
    ['moon', 'Tối · Ca 1', '17h30 – 19h30', ['nt1a', 'nt1c']],
    ['moon', 'Tối · Ca 2', '19h30 – 21h30', ['nt2a', 'nt2c']],
  ],
];

const CARDS = [
  { img: 'cert-co-ban', alt: 'Chứng chỉ Ứng dụng CNTT cơ bản', title: 'CNTT cơ bản', sub: '6 mô đun bắt buộc' },
  { img: 'cert-nang-cao', alt: 'Chứng chỉ Ứng dụng CNTT nâng cao', title: 'CNTT nâng cao', sub: 'Cơ bản + 3 mô đun nâng cao' },
];

const CARD_ON = { transform: 'translateZ(70px) rotateY(0deg) rotateX(0deg)', opacity: 1, zIndex: 2, boxShadow: '0 40px 70px rgba(2, 50, 61,0.28)' };
const CARD_OFF = (dir) => ({
  transform: `translateZ(-90px) rotateY(${dir * 32}deg) rotateX(6deg) scale(.92)`,
  opacity: 0.65,
  zIndex: 1,
  boxShadow: '0 16px 30px rgba(2, 50, 61,0.12)',
});

const INFO = [
  {
    title: 'Khóa CNTT cơ bản ôn 6 mô đun',
    mods: [
      ['IU01', 'Hiểu biết về CNTT cơ bản'],
      ['IU02', 'Sử dụng máy tính cơ bản'],
      ['IU03', 'Xử lý văn bản cơ bản (Word)'],
      ['IU04', 'Sử dụng bảng tính cơ bản (Excel)'],
      ['IU05', 'Sử dụng trình chiếu cơ bản (PowerPoint)'],
      ['IU06', 'Sử dụng Internet cơ bản'],
    ],
    note: 'Phù hợp sinh viên cần chứng chỉ để xét tốt nghiệp. Ôn lý thuyết trắc nghiệm và thực hành trên máy, làm đề thi thử có chấm điểm.',
    duration: '12 buổi',
    cta: 'Đăng ký ôn cơ bản',
  },
  {
    title: 'Khóa CNTT nâng cao: cơ bản + 3 mô đun nâng cao',
    mods: [
      ['IU07', 'Xử lý văn bản nâng cao (Word)'],
      ['IU08', 'Sử dụng bảng tính nâng cao (Excel)'],
      ['IU09', 'Sử dụng trình chiếu nâng cao (PowerPoint)'],
    ],
    note: 'Dành cho sinh viên ngành hoặc trường yêu cầu chứng chỉ nâng cao. Học viên cần nắm vững phần cơ bản, sau đó ôn chuyên sâu 3 mô đun nâng cao và luyện đề thực hành.',
    duration: 'Liên hệ để biết số buổi',
    cta: 'Đăng ký ôn nâng cao',
  },
];

const PHOTOS = [
  ['lop-hoc-1', 'Lớp học với máy chiếu'],
  ['lop-hoc-2', 'Sinh viên thực hành trên máy'],
  ['phong-may', 'Toàn cảnh phòng máy'],
  ['poster-chieu-sinh', 'Thông báo chiêu sinh tháng 12'],
];

// ===== Biểu tượng =====

function Arrow() {
  return (
    <span className="arr">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f56043" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
    </span>
  );
}

function TimeIcon({ kind }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kind === 'sun' && (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </>
      )}
      {kind === 'dusk' && (
        <>
          <path d="M12 3v2M5.6 5.6l1.4 1.4M3 12h2M19 12h2M17 7l1.4-1.4" />
          <path d="M8 12a4 4 0 0 1 8 0" />
          <path d="M4 17h16M7 21h10" />
        </>
      )}
      {kind === 'moon' && <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />}
    </svg>
  );
}

// ===== Các phần của trang =====

function Hero() {
  return (
    <section className="cert-hero" aria-label="Luyện thi chứng chỉ ứng dụng CNTT">
      <div className="wrap cert-hero-inner">
        <span className="rise cert-crumb">
          <Link to={ROUTES.courses}>Khóa học</Link> › Luyện thi chứng chỉ CNTT
        </span>
        <span className="rise cert-audience" style={{ animationDelay: '.05s' }}>
          Sinh viên đại học, cao đẳng và người đi làm cần chứng chỉ CNTT · Thi tại Đại học Thủ Dầu Một
        </span>
        <h1 className="h1 rise cert-h1" style={{ animationDelay: '.1s' }}>
          Luyện thi chứng chỉ <span>Ứng dụng CNTT</span> cơ bản và nâng cao
        </h1>
        <p className="rise cert-lead" style={{ animationDelay: '.2s' }}>
          Hệ thống thi thử trực tuyến bám sát cấu trúc đề thi. Tệp thực hành theo định dạng đề thi của Đại học Thủ Dầu Một.
        </p>
        <div className="cert-hero-visual rise" style={{ animationDelay: '.3s' }}>
          <div className="cert-hero-covers">
            <figure>
              <Img name="chung-chi-co-ban" alt="Bìa đỏ chứng chỉ cơ bản" className="cert-cover" width="850" height="566" />
              <figcaption>Ứng dụng công nghệ thông tin cơ bản</figcaption>
            </figure>
            <figure>
              <Img name="chung-chi-nang-cao" alt="Bìa đỏ chứng chỉ nâng cao" className="cert-cover" width="850" height="566" />
              <figcaption>Ứng dụng công nghệ thông tin nâng cao</figcaption>
            </figure>
          </div>
          <p className="cert-hero-location">Thi tại Đại học Thủ Dầu Một</p>
        </div>
      </div>
    </section>
  );
}

function Marquee() {
  return (
    <div
      className="mq"
      aria-label="Ôn sát đề thi, Thi thử có chấm điểm, Chứng chỉ Bộ GD&ĐT, Thi tại ĐH Thủ Dầu Một, Lớp nhỏ, kèm riêng, Khai giảng 02/12"
    >
      <div className="mq-in" aria-hidden="true">
        {MARQUEE.map((text, i) => (
          <span key={i}>
            {text}
            <b aria-hidden="true">✦</b>
          </span>
        ))}
      </div>
    </div>
  );
}

function CertPicker({ level, setLevel }) {
  const info = INFO[level];
  return (
    <section className="sec cert-pick">
      <div className="wrap">
        <div className="cert-sec-head">
          <span className="cert-chip">Chọn chứng chỉ</span>
          <h2 className="h2 rv cert-h2">Chọn khóa học chứng chỉ tin học</h2>
          <p className="cert-sec-intro">
            Trung tâm tổ chức ôn luyện Cơ bản và Nâng cao. Xem{' '}
            <Link to={ROUTES.schedule}>lịch thi và hướng dẫn đăng ký của Đại học Thủ Dầu Một</Link>. Nếu cần chứng chỉ để
            đáp ứng chuẩn đầu ra, hãy xác nhận yêu cầu với trường của bạn.
          </p>
        </div>

        <div className="stage">
          {CARDS.map((card, i) => {
            const on = level === i;
            return (
              <button
                key={card.img}
                type="button"
                className={`pc${on ? ' on' : ''}`}
                onClick={() => setLevel(i)}
                aria-pressed={on}
                style={on ? CARD_ON : CARD_OFF(i === 0 ? 1 : -1)}
              >
                <Img name={card.img} alt={card.alt} className="pc-img" />
                <span className="pc-bar">
                  <span className="pc-copy">
                    <strong>{card.title}</strong>
                    <span>{card.sub}</span>
                  </span>
                  <span className="pc-cta">Xem khóa</span>
                </span>
                <span className="gl" aria-hidden="true" />
              </button>
            );
          })}
        </div>

        <div key={level} className={`pop info-g${level === 1 ? ' info-g--adv' : ''}`}>
          <div className="info-main">
            <h3>{info.title}</h3>
            <div className="info-mods">
              {info.mods.map(([code, name]) => (
                <div className="mod" key={code}>
                  <b>{code}</b>
                  <span>{name}</span>
                </div>
              ))}
            </div>
            <p className="info-note">{info.note}</p>
          </div>
          <aside className="info-card">
            <div className="info-row">
              <span>Thời lượng</span>
              <strong>{info.duration}</strong>
            </div>
            <div className="info-row">
              <span>Khai giảng</span>
              <strong>02/12 · sáng, chiều, tối</strong>
            </div>
            <div className="info-row">
              <span>Lịch thi</span>
              <strong>
                <Link to={ROUTES.schedule}>Tháng 12 (dự kiến)</Link>
              </strong>
            </div>
            <div className="info-row">
              <span>Học phí</span>
              <strong>Liên hệ để biết học phí</strong>
            </div>
            <a href="#dang-ky" className="btn btn--split">
              {info.cta}
              <Arrow />
            </a>
          </aside>
        </div>
      </div>
    </section>
  );
}

function Schedule({ level, setLevel, slot, setSlot, pickedLabel }) {
  return (
    <section className="sec" id="lich-hoc">
      <div className="wrap cert-sched-wrap">
        <div className="cert-sec-head cert-sched-head">
          <span className="cert-chip">Lịch học tháng 12</span>
          <h2 className="h2 rv cert-h2">Đăng ký chọn ca học</h2>
          <p className="cert-sched-sub">Khai giảng 02/12 · Thi tháng 12 · Mỗi buổi 2 tiếng</p>
        </div>
        <div className="cert-step">
          <b className="stp">1</b>
          <strong>Chọn lớp</strong>
        </div>
        <div role="tablist" aria-label="Chọn lớp" className="cert-tabs">
          {['CNTT cơ bản', 'CNTT nâng cao'].map((label, i) => (
            <button key={label} type="button" role="tab" className="seg" onClick={() => setLevel(i)} aria-selected={level === i}>
              {label}
            </button>
          ))}
        </div>
        <div className="cert-step">
          <b className="stp">2</b>
          <strong>Chọn ca trong bảng</strong>
        </div>
        <div className="rv cert-table-box">
          <table className="tt" key={level}>
            <thead>
              <tr>
                <th scope="col">
                  <span className="vh">Buổi</span>
                </th>
                {DAYS.map((day) => (
                  <th scope="col" key={day}>
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SCHEDULES[level].map(([icon, name, time, ids]) => (
                <tr key={name}>
                  <th scope="row">
                    <span className="rh">
                      <span className="ri">
                        <TimeIcon kind={icon} />
                      </span>
                      <span>
                        <strong>{name}</strong>
                        <small>{time}</small>
                      </span>
                    </span>
                  </th>
                  {ids.map((id, d) => (
                    <td key={d}>
                      {id ? (
                        <button
                          type="button"
                          className="cell"
                          onClick={() => setSlot(id)}
                          aria-pressed={slot === id}
                          aria-label={`${name} ${DAYS[d]} ${time}`}
                        >
                          <span className="ck" aria-hidden="true" />
                          <span className="cl">Chọn ca</span>
                        </button>
                      ) : (
                        <span className="cell off">Không mở lớp</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="cert-picked">
          <span className="cert-picked-l">
            <b className="stp">3</b>
            <span className="cert-picked-copy">
              <span>Ca bạn đã chọn</span>
              <strong>{pickedLabel}</strong>
            </span>
          </span>
          <a href="#dang-ky" className="btn">
            Giữ chỗ ca này
            <Arrow />
          </a>
        </div>
      </div>
    </section>
  );
}

function Gallery() {
  const count = PHOTOS.length;
  const [{ photo, previous }, setState] = useState({ photo: 0, previous: 0 });
  const touchStart = useRef(null);

  const photoSlot = (index, current) => ((index - current + count + 2) % count) - 2;
  const select = (index) => setState((s) => ({ photo: (index + count) % count, previous: s.photo }));
  const move = (by) => select(photo + by);

  const items = PHOTOS.map(([name, alt], index) => {
    const slot = photoSlot(index, photo);
    const moved = Math.abs(slot - photoSlot(index, previous));
    return { name, alt, index, slot, wrap: moved > 2, poster: index === count - 1, active: slot === 0 };
  });

  const onKeyDown = (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  };
  const onTouchStart = (event) => {
    touchStart.current = [event.touches[0].clientX, event.touches[0].clientY];
  };
  const onTouchEnd = (event) => {
    if (!touchStart.current) return;
    const dx = event.changedTouches[0].clientX - touchStart.current[0];
    const dy = event.changedTouches[0].clientY - touchStart.current[1];
    touchStart.current = null;
    if (Math.abs(dx) > Math.max(40, Math.abs(dy))) move(dx < 0 ? 1 : -1);
  };

  return (
    <section className="cert-gallery" aria-labelledby="cert-gallery-heading" aria-roledescription="băng ảnh">
      <div className="wrap cert-gallery-head">
        <h2 id="cert-gallery-heading">Lớp học rộng rãi, hiện đại</h2>
        <p>Phòng máy đối diện cổng 1 Đại học Thủ Dầu Một. Khai giảng 2/12, thi tháng 12.</p>
      </div>
      <div className="cert-gallery-track" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onKeyDown={onKeyDown}>
        {items.map((p) => (
          <button
            key={p.name}
            type="button"
            className="cert-gallery-photo"
            style={{ '--slot': p.slot }}
            data-wrap={String(p.wrap)}
            data-poster={String(p.poster)}
            tabIndex={p.active ? 0 : -1}
            aria-label={p.alt}
            aria-current={String(p.active)}
            onClick={() => select(p.index)}
          >
            <Img name={p.name} alt="" className="cert-gallery-img" draggable="false" />
          </button>
        ))}
        <button type="button" className="cert-gallery-control prev" aria-label="Ảnh trước" onClick={() => move(-1)}>
          ‹
        </button>
        <button type="button" className="cert-gallery-control next" aria-label="Ảnh tiếp theo" onClick={() => move(1)}>
          ›
        </button>
      </div>
      <div className="cert-gallery-dots" role="group" aria-label="Chọn ảnh lớp học">
        {items.map((p) => (
          <button
            key={p.name}
            type="button"
            className="cert-gallery-dot"
            aria-label={p.alt}
            aria-current={String(p.active)}
            onClick={() => select(p.index)}
          />
        ))}
      </div>
    </section>
  );
}

// Thẻ tài liệu: mở tệp học cần đăng nhập học viên (/api/learning) — chưa làm ở đây.
function LearningTool({ course, children }) {
  const [needLogin, setNeedLogin] = useState(false);
  return (
    <div className="learning-tool" data-course={course}>
      <p className="tool-intro">Tài liệu dành cho học viên đã được cấp quyền khóa này.</p>
      <div className="tool-actions">
        {children}
        <button type="button" className="course-open" onClick={() => setNeedLogin(true)}>
          Mở tệp học
        </button>
      </div>
      <p className="tool-result" role="status">
        {needLogin && (
          <>
            Cần đăng nhập học viên để mở tài liệu. <Link to={ROUTES.student}>Đăng nhập học viên</Link>
          </>
        )}
      </p>
      <div className="course-material" />
    </div>
  );
}

function Materials() {
  return (
    <section id="tai-lieu" className="course-learning" aria-labelledby="learning-title">
      <div className="wrap">
        <h2 id="learning-title">Tài liệu học tập</h2>
        <section id="cntt-co-ban" className="learning-group" aria-labelledby="basic-heading">
          <h3 id="basic-heading">CNTT cơ bản</h3>
          <LearningTool course="basic">
            <Link to="/hoc-vien">Mở bộ ôn thi Cơ bản</Link>
          </LearningTool>
        </section>
        <section id="cntt-nang-cao" className="learning-group" aria-labelledby="advanced-heading">
          <h3 id="advanced-heading">CNTT nâng cao</h3>
          <LearningTool course="advanced" />
        </section>
      </div>
    </section>
  );
}

function Register({ slot, pickedLabel }) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const value = (name) => form.elements[name].value.trim();
    const data = {
      name: value('name'),
      phone: value('phone'),
      course: 'Luyện thi chứng chỉ · ' + value('level'),
      schedule: slot ? SLOT_LABELS[slot] : '',
      notes: value('school'),
    };
    setError('');
    if (!data.name) return setError('Anh chị nhập họ tên giúp thầy nhé.');
    if (!/^\d{9,11}$/.test(data.phone.replace(/\D/g, ''))) return setError('Số điện thoại cần 9 đến 11 chữ số.');

    setBusy(true);
    try {
      await api('/api/consultations', {
        method: 'POST',
        body: {
          full_name: data.name,
          phone: data.phone,
          course: data.course,
          note: [data.schedule && `Ca học: ${data.schedule}`, data.notes && `Trường, ngành: ${data.notes}`].filter(Boolean).join('\n'),
          source_page: window.location.pathname,
        },
      });
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="dang-ky" aria-label="Đăng ký ôn thi">
      <span aria-hidden="true" className="reg-blob reg-blob--l" />
      <span aria-hidden="true" className="reg-blob reg-blob--r" />
      <div className="wrap">
        <div className="reg-copy">
          <h2 className="reg-title">
            <span className="reg-title-a">
              Sắp tới hạn nộp bằng đại học cao đẳng ?<br />
              Cần chứng chỉ tin học chuẩn bộ giáo dục đề đi làm hay xét tuyển{' '}
            </span>
            <span className="h2 reg-title-b">Đăng ký ôn thi ngay</span>
          </h2>
          <p className="reg-lead">Để lại số điện thoại, thầy Thức gọi lại báo lịch ôn, lịch thi gần nhất và học phí.</p>
          <div className="reg-actions">
            <a href={CONTACT.zaloHref} className="reg-zalo">
              Nhắn Zalo {CONTACT.phone}
            </a>
            <a href={CONTACT.phoneHref} className="reg-call">
              Gọi ngay
            </a>
          </div>
        </div>
        <div className="reg-box">
          {sent ? (
            <div className="reg-done">
              <strong>Đã nhận đăng ký</strong>
              <span>Thầy Thức sẽ gọi lại cho bạn sớm nhất.</span>
              <button type="button" onClick={() => setSent(false)}>
                Đăng ký thêm
              </button>
            </div>
          ) : (
            <form className="reg-form" onSubmit={send} aria-busy={busy || undefined} noValidate>
              <h3>
                Đăng ký <strong>ôn thi chứng chỉ</strong>
              </h3>
              <div className="reg-slot">
                Ca đã chọn: <strong>{pickedLabel}</strong> · <a href="#lich-hoc">đổi ca</a>
              </div>
              <label className="fl" htmlFor="c-level">
                <span>
                  <strong>Chứng chỉ</strong>
                  <select id="c-level" name="level">
                    <option>CNTT cơ bản</option>
                    <option>CNTT nâng cao</option>
                    <option>Chưa biết, cần tư vấn</option>
                  </select>
                </span>
              </label>
              <div className="reg-pair">
                <label className="fl" htmlFor="c-name">
                  <span>
                    <strong>Họ tên</strong>
                    <input id="c-name" name="name" type="text" placeholder="Nhập họ tên" />
                  </span>
                </label>
                <label className="fl" htmlFor="c-phone">
                  <span>
                    <strong>Điện thoại</strong>
                    <input id="c-phone" name="phone" type="tel" placeholder="SĐT / Zalo" />
                  </span>
                </label>
              </div>
              <label className="fl" htmlFor="c-school">
                <span>
                  <strong>Trường, ngành</strong>
                  <input id="c-school" name="school" type="text" placeholder="Ví dụ: ĐH Thủ Dầu Một, Kế toán" />
                </span>
              </label>
              <p role="alert" className="reg-error" hidden={!error}>
                {error}
              </p>
              <button type="submit" className="reg-submit" disabled={busy}>
                Gửi đăng ký
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

// ===== Trang =====

export default function CertPage() {
  const [level, setLevel] = useState(0);
  const [slot, setSlot] = useState(null);
  const pickedLabel = slot ? SLOT_LABELS[slot] : 'Chưa chọn ca, bấm "Chọn ca" trong bảng';

  return (
    <div className="pg-cert">
      <Hero />
      <Marquee />
      <CertPicker level={level} setLevel={setLevel} />
      <Schedule level={level} setLevel={setLevel} slot={slot} setSlot={setSlot} pickedLabel={pickedLabel} />
      <Gallery />
      <Materials />
      <Register slot={slot} pickedLabel={pickedLabel} />
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import Img from '../components/Img.jsx';
import { CONTACT, ROUTES } from '../data.js';
import './kids.css';

/* ===== Dữ liệu ===== */

// Khối kỹ năng trên sân khấu "gắp khối": nhãn, góc nghiêng lúc nằm yên, độ trễ nhún.
const BLOCKS = [
  { label: 'Máy tính', rest: 'rotate(-6deg)', delay: '0s' },
  { label: 'Word', rest: 'rotate(9deg)', delay: '.6s' },
  { label: 'Excel', rest: 'rotate(-3deg)', delay: '1.1s' },
  { label: 'Trình chiếu', rest: 'rotate(24deg)', delay: '.3s' },
  { label: 'Tìm kiếm học tập', rest: 'rotate(11deg)', delay: '.9s' },
];

// Bảng kỹ năng hiện ra khi gắp một khối (cùng thứ tự với BLOCKS).
const SKILLS = [
  {
    kicker: '01 / KỸ NĂNG NỀN TẢNG',
    title: 'Sử dụng thành thạo ',
    accent: 'máy tính.',
    text: 'Bật tắt máy đúng cách, dùng chuột và bàn phím, gõ 10 ngón đúng tư thế, sắp xếp thư mục và dùng Internet an toàn.',
    chips: ['Gõ 10 ngón', 'Thư mục, tệp', 'An toàn mạng'],
  },
  {
    kicker: '02 / SOẠN THẢO',
    title: 'Kỹ năng ',
    accent: 'Word.',
    text: 'Soạn bài văn, trình bày đoạn văn đẹp, chèn hình và bảng, tự làm thiệp, báo tường và bài tập ở trường.',
    chips: ['Soạn thảo', 'Chèn hình', 'Bảng biểu'],
  },
  {
    kicker: '03 / BẢNG TÍNH',
    title: 'Kỹ năng ',
    accent: 'Excel.',
    text: 'Lập bảng điểm, bảng chi tiêu, dùng công thức đơn giản, sắp xếp dữ liệu và vẽ biểu đồ cho bài học.',
    chips: ['Công thức', 'Sắp xếp', 'Biểu đồ'],
  },
  {
    kicker: '04 / THUYẾT TRÌNH',
    title: 'Tạo bài trình chiếu ',
    accent: 'cho học tập.',
    text: 'Làm slide PowerPoint và thiết kế trên Canva: chọn bố cục, hình ảnh, hiệu ứng vừa đủ, rồi tự tin đứng lên thuyết trình trước lớp.',
    chips: ['PowerPoint', 'Canva', 'Thuyết trình'],
  },
  {
    kicker: '05 / TỰ HỌC',
    title: 'Tìm kiếm ',
    accent: 'công cụ học tập.',
    text: 'Tìm thông tin trên Google đúng cách, dùng từ điển và công cụ dịch, chọn ứng dụng học tập phù hợp và biết tránh trang web không an toàn.',
    chips: ['Tìm kiếm thông minh', 'Từ điển, dịch', 'Học online an toàn'],
  },
];

const MARQUEE = [
  'Gõ 10 ngón',
  'Word',
  'Excel',
  'PowerPoint',
  'Canva',
  'Tìm kiếm thông minh',
  'An toàn mạng',
  'Thuyết trình tự tin',
];

// Chữ lớn "THIẾU NHI" nhấp nhô từng chữ (null = khoảng trắng).
const BIG_LETTERS = [
  ['T', '0.00s'],
  ['H', '0.12s'],
  ['I', '0.24s'],
  ['Ế', '0.36s'],
  ['U', '0.48s'],
  null,
  ['N', '0.72s'],
  ['H', '0.84s'],
  ['I', '0.96s'],
];

const INFO = [
  ['Đối tượng', 'Học sinh lớp 3–9'],
  ['Thời lượng', '12  buổi'],
  ['Ca học', 'Liên hệ để biết ca học'],
  ['Học phí', 'Liên hệ để biết học phí'],
];

const TOPICS = [
  {
    choice: 'Kỹ năng máy tính',
    title: 'Kỹ năng máy tính',
    img: 'icon-may-tinh',
    accent: '#6540a6',
    surface: '#f0e7ff',
    text: 'Bé làm quen với thư mục, tìm thông tin và dùng từ điển trực tuyến để học online an toàn.',
    points: [
      'Hiểu cách máy tính, phần mềm và Internet vận hành',
      'Tổ chức, lưu trữ và tìm kiếm thông tin một cách khoa học',
      'Tự tin sử dụng công nghệ trong học tập và cuộc sống',
    ],
  },
  {
    choice: 'Chuột',
    title: 'Luyện chuột',
    img: 'icon-chuot',
    accent: '#a64a37',
    surface: '#ffe9c7',
    text: 'Bé làm quen với các thao tác chuột để sử dụng máy tính thành thạo.',
    points: [
      'Làm chủ thao tác chuột chính xác, linh hoạt',
      'Rèn sự phối hợp tay – mắt và khả năng tập trung',
      'Bước khởi đầu để sử dụng thành thạo mọi phần mềm',
    ],
  },
  {
    choice: 'Gõ 10 ngón',
    title: 'Luyện gõ phím',
    img: 'icon-ban-phim',
    accent: '#056674',
    surface: '#d9f2f6',
    text: 'Bé luyện gõ 10 ngón, bắt đầu từ cách đặt tay và tìm đúng phím.',
    points: [
      'Hình thành thói quen gõ phím đúng tư thế, đúng ngón',
      'Tăng dần tốc độ và độ chính xác qua luyện tập đều đặn',
      'Nền tảng cho mọi hoạt động học tập và làm việc trên máy tính',
    ],
  },
  {
    choice: 'Word',
    title: 'Soạn thảo Word',
    img: 'icon-word',
    accent: '#065f6d',
    surface: '#d8f0f3',
    text: 'Bé soạn bài, chèn hình và bảng, làm thiệp hoặc báo tường.',
    points: [
      'Trình bày văn bản rõ ràng, khoa học và có thẩm mỹ',
      'Biết lựa chọn công cụ phù hợp với từng mục đích',
      'Kĩ năng văn phòng thiết yếu cho học tập và công việc sau này',
    ],
  },
  {
    choice: 'Excel',
    title: 'Bảng tính Excel',
    img: 'icon-excel',
    accent: '#1c7155',
    surface: '#dbf2e5',
    text: 'Bé lập bảng điểm, dùng công thức đơn giản, sắp xếp dữ liệu và vẽ biểu đồ.',
    points: [
      'Tổ chức dữ liệu một cách có hệ thống',
      'Dùng công thức để tính toán, so sánh và rút ra nhận xét',
      'Bước đầu hình thành tư duy dữ liệu',
    ],
  },
  {
    choice: 'PowerPoint & Canva',
    title: 'Trình chiếu PowerPoint',
    img: 'icon-powerpoint',
    accent: '#ac4834',
    surface: '#ffe5dc',
    text: 'Bé tạo bài trình chiếu bằng PowerPoint và Canva, rồi luyện thuyết trình trước lớp.',
    points: [
      'Trình bày ý tưởng mạch lạc bằng chữ và hình ảnh',
      'Phát triển óc sáng tạo và cảm nhận thẩm mỹ',
      'Tự tin thuyết trình, chia sẻ trước tập thể',
    ],
  },
];

const GRADES = ['Lớp 3', 'Lớp 4', 'Lớp 5', 'Lớp 6', 'Lớp 7', 'Lớp 8', 'Lớp 9'];

/* ===== Sân khấu "gắp từng khối" ===== */

function ClawStage() {
  const [picked, setPicked] = useState(0);

  return (
    <section aria-label="Gắp khối kỹ năng" className="stage">
      <div className="kids-stage-heading">
        <span className="kids-crumb">
          <Link to={ROUTES.courses}>Khóa học</Link> › Tin học thiếu nhi
        </span>
        <h1>Tin học thiếu nhi · Lớp 3–9</h1>
      </div>
      <span className="kids-stage-hint">BẤM VÀO MỘT KHỐI ĐỂ GẮP ↓</span>

      <div className="kids-stage-rail" aria-hidden="true" />
      <div className="kids-stage-rail kids-stage-rail--marks" aria-hidden="true" />
      <div className="kids-stage-hook" aria-hidden="true">
        <span />
        <span />
      </div>

      <span className="fl-d fl-d--cursor" aria-hidden="true">
        <svg width="54" height="54" viewBox="0 0 24 24" fill="#f3ebdd" stroke="#02323d" strokeWidth="1.2" strokeLinejoin="round">
          <path d="M4 3l14 7-6 1.5L9.5 18z" />
        </svg>
      </span>
      <span className="fl-d fl-d--aa" aria-hidden="true">
        <span>Aa</span>
      </span>
      <span className="fl-d fl-d--grade" aria-hidden="true">
        <span>A+</span>
      </span>
      <span className="fl-d fl-d--mouse" aria-hidden="true">
        <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="6" y="3" width="12" height="18" rx="6" />
          <path d="M12 7v3" />
        </svg>
      </span>
      <span className="tw tw--1" aria-hidden="true">✦</span>
      <span className="tw tw--2" aria-hidden="true">✦</span>
      <span className="tw tw--3" aria-hidden="true">✦</span>

      <span className="big" aria-hidden="true">
        {BIG_LETTERS.map((letter, i) =>
          letter ? (
            <span key={i} className="wv" style={{ animationDelay: letter[1] }}>
              {letter[0]}
            </span>
          ) : (
            ' '
          ),
        )}
      </span>

      {BLOCKS.map((block, k) => {
        const on = k === picked;
        return (
          <button
            key={block.label}
            type="button"
            className={`bx bx${k}`}
            onClick={() => setPicked(k)}
            aria-pressed={on}
            style={{
              animationDelay: block.delay,
              transform: on ? 'translateY(-340px) rotate(0deg) scale(.7)' : block.rest,
              opacity: on ? 0 : 1,
              pointerEvents: on ? 'none' : undefined,
            }}
          >
            <span className="top" />
            <span className="side" />
            <span className="lbl">{block.label}</span>
          </button>
        );
      })}

      {SKILLS.map((skill, k) => {
        const on = k === picked;
        return (
          <div
            key={skill.kicker}
            className="hz"
            style={
              on
                ? {
                    transform: 'translateX(-50%) translateY(0)',
                    opacity: 1,
                    zIndex: 4,
                    transitionDelay: '.25s',
                    animation: 'kids-sway 4s ease-in-out 1.2s infinite',
                  }
                : {
                    transform: 'translateX(-50%) translateY(-140%)',
                    opacity: 0,
                    zIndex: 1,
                    pointerEvents: 'none',
                  }
            }
          >
            <div className="hz-wire" aria-hidden="true" />
            <div className="hz-in">
              <span className="hz-k">{skill.kicker}</span>
              <strong className="hz-t">
                {skill.title}
                <span>{skill.accent}</span>
              </strong>
              <span className="hz-d">{skill.text}</span>
              <div className="hz-chips">
                {skill.chips.map((chip) => (
                  <span key={chip} className="chip">
                    {chip}
                  </span>
                ))}
              </div>
            </div>
            <div
              className="door l"
              aria-hidden="true"
              style={on ? { transform: 'rotateY(-112deg)', transitionDelay: '.85s' } : { transform: 'rotateY(0deg)' }}
            />
            <div
              className="door r"
              aria-hidden="true"
              style={on ? { transform: 'rotateY(112deg)', transitionDelay: '.85s' } : { transform: 'rotateY(0deg)' }}
            />
          </div>
        );
      })}

      <span className="kids-stage-caption">THỨC NGUYỄN EDU · 5 KHỐI KỸ NĂNG · LỚP 3–9</span>
    </section>
  );
}

/* ===== Băng chữ chạy ===== */

function Marquee() {
  return (
    <div className="mq" aria-label={MARQUEE.join(', ')}>
      <div className="mq-in" aria-hidden="true">
        {[...MARQUEE, ...MARQUEE].map((item, i) => (
          <span key={i}>
            {item}
            <b aria-hidden="true">✦</b>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ===== Thông tin nhanh ===== */

function InfoBar() {
  return (
    <section className="kids-info">
      <div className="wrap info">
        {INFO.map(([label, value]) => (
          <div key={label} className="info-item">
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
        <a href="#dang-ky" className="btn">
          Đăng ký cho bé
          <span className="arr">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f56043" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
        </a>
      </div>
    </section>
  );
}

/* ===== Bé học gì trong khóa? ===== */

function Curriculum() {
  const [topic, setTopic] = useState(0);

  return (
    <section id="noi-dung-hoc-tap" className="sec curriculum" aria-labelledby="curriculum-title">
      <div className="wrap">
        <div className="curriculum-shell">
          <div className="curriculum-intro">
            <h2 id="curriculum-title">Bé học gì trong khóa?</h2>
            <p>Chọn một hình để khám phá nội dung học tập.</p>
          </div>
          <div className="curriculum-choices" role="group" aria-label="Chọn phân môn">
            {TOPICS.map((t, i) => (
              <button
                key={t.img}
                type="button"
                className="curriculum-choice"
                onClick={() => setTopic(i)}
                aria-pressed={topic === i}
                aria-controls={`learning-panel-${i}`}
                style={{ '--topic-accent': t.accent, '--topic-surface': t.surface }}
              >
                <Img name={t.img} alt="" width="256" height="256" />
                <span>{t.choice}</span>
              </button>
            ))}
          </div>
          <div className="curriculum-panels" aria-live="polite">
            {TOPICS.map((t, i) => (
              <article
                key={t.img}
                className="curriculum-panel"
                id={`learning-panel-${i}`}
                data-active={topic === i ? 'true' : 'false'}
                aria-labelledby={`learning-title-${i}`}
                style={{ '--topic-accent': t.accent, '--topic-surface': t.surface }}
              >
                <div className="curriculum-illustration" aria-hidden="true">
                  <Img name={t.img} alt="" width="256" height="256" />
                </div>
                <div className="curriculum-description">
                  <h3 id={`learning-title-${i}`}>{t.title}</h3>
                  <p>{t.text}</p>
                  <ul>
                    {t.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
          <div className="curriculum-notes">
            <p>
              <strong>Lớp học hiện đại</strong> Mỗi bé một máy, học thực hành trực tiếp.
            </p>
            <p>
              <strong>Kèm riêng từng bé</strong> Bé chậm hay nhanh đều được thầy theo sát.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ===== Tài liệu học tập (luyện gõ 10 ngón) ===== */

function LearningMaterials() {
  const typingRef = useRef(null);
  const { hash } = useLocation();

  // Mở khung luyện gõ khi địa chỉ có #luyen-go (cả khi đổi hash sau đó).
  useEffect(() => {
    const openTyping = () => {
      if (window.location.hash === '#luyen-go' && typingRef.current) typingRef.current.open = true;
    };
    openTyping();
    window.addEventListener('hashchange', openTyping);
    return () => window.removeEventListener('hashchange', openTyping);
  }, [hash]);

  return (
    <section id="tai-lieu" className="course-learning" aria-labelledby="learning-title">
      <div className="wrap">
        <h2 id="learning-title">Tài liệu học tập</h2>
        <div className="learning-group">
          <details ref={typingRef} className="learning-guide learning-typing" open>
            <summary id="typing-title">Luyện gõ 10 ngón</summary>
            <div id="luyen-go" className="learning-typing-app">
              <a href={ROUTES.typing} target="_blank" rel="noopener">
                Mở KeyLab trong tab mới
              </a>
              <iframe src={ROUTES.typing} title="KeyLab Tin Học – Luyện gõ 10 ngón" loading="lazy" />
            </div>
          </details>
        </div>
      </div>
    </section>
  );
}

/* ===== Đăng ký cho bé ===== */

const EMPTY_FORM = { name: '', phone: '', grade: 'Chọn lớp' };

function Register() {
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const update = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setError('');
  };

  const send = async (e) => {
    e.preventDefault();
    if (busyRef.current) return;
    if (!form.name.trim()) return setError('Anh chị nhập họ tên giúp thầy nhé.');
    if (!/^\d{9,11}$/.test(form.phone.replace(/\D/g, ''))) return setError('Số điện thoại cần 9 đến 11 chữ số.');
    busyRef.current = true;
    setBusy(true);
    try {
      await api('/api/consultations', {
        method: 'POST',
        body: {
          full_name: form.name.trim(),
          phone: form.phone.trim(),
          course: 'Tin học thiếu nhi',
          note: form.grade !== 'Chọn lớp' ? `Bé đang học lớp: ${form.grade}` : '',
          source_page: window.location.pathname,
        },
      });
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const reset = () => {
    setForm(EMPTY_FORM);
    setError('');
    setSent(false);
  };

  return (
    <section id="dang-ky" aria-label="Đăng ký cho bé">
      <span className="hill hill--1" aria-hidden="true" />
      <span className="hill hill--2" aria-hidden="true" />
      <div className="wrap">
        <div className="reg-copy">
          <h2>
            <span className="reg-kicker">Cho bé học thử?</span>
            <span className="h2">Giữ chỗ lớp thiếu nhi</span>
          </h2>
          <p>Để lại số điện thoại, thầy Thức gọi lại báo lịch khai giảng, ca học và học phí.</p>
          <div className="reg-actions">
            <a href={CONTACT.zaloHref} className="reg-zalo">
              Nhắn Zalo {CONTACT.phone}
            </a>
            <a href={CONTACT.phoneHref} className="reg-call">
              Gọi ngay
            </a>
          </div>
        </div>
        <div className="reg-card">
          {sent ? (
            <div className="reg-done" role="status">
              <strong>Đã nhận đăng ký</strong>
              <span>Thầy Thức sẽ gọi lại cho ba mẹ sớm nhất.</span>
              <button type="button" onClick={reset}>
                Đăng ký thêm
              </button>
            </div>
          ) : (
            <form className="reg-form" onSubmit={send} noValidate aria-busy={busy ? 'true' : undefined}>
              <h3>
                Đăng ký <strong>cho bé</strong>
              </h3>
              <div className="reg-grid">
                <label className="fl" htmlFor="t-name">
                  <span className="fl-body">
                    <strong>Tên phụ huynh</strong>
                    <input id="t-name" type="text" placeholder="Nhập họ tên" autoComplete="name" value={form.name} onChange={update('name')} />
                  </span>
                </label>
                <label className="fl" htmlFor="t-phone">
                  <span className="fl-body">
                    <strong>Điện thoại</strong>
                    <input id="t-phone" type="tel" placeholder="SĐT / Zalo" autoComplete="tel" value={form.phone} onChange={update('phone')} />
                  </span>
                </label>
              </div>
              <label className="fl" htmlFor="t-grade">
                <span className="fl-body">
                  <strong>Bé đang học lớp</strong>
                  <select id="t-grade" value={form.grade} onChange={update('grade')}>
                    <option>Chọn lớp</option>
                    {GRADES.map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </select>
                </span>
              </label>
              {error && (
                <p className="reg-error" role="alert">
                  {error}
                </p>
              )}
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

/* ===== Trang ===== */

export default function KidsPage() {
  useEffect(() => {
    document.title = 'Tin học cho học sinh lớp 3–9 tại Thủ Dầu Một | Tin học Thức Nguyễn Edu';
  }, []);

  return (
    <div className="pg-kids">
      <ClawStage />
      <Marquee />
      <InfoBar />
      <Curriculum />
      <LearningMaterials />
      <Register />
    </div>
  );
}

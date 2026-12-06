import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import Img from '../components/Img.jsx';
import { CONTACT, ROUTES } from '../data.js';
import { useImage } from '../images.js';
import './office.css';

const TABS = [
  { label: 'Word', icon: 'W', color: '#026472', file: 'Cong-van-so-12.docx' },
  { label: 'Excel', icon: 'X', color: '#217346', file: 'Bang-luong-thang-11.xlsx' },
  { label: 'PowerPoint', icon: 'P', color: '#c43d23', file: 'Bao-cao-quy-4.pptx' },
  { label: 'In ấn', icon: 'In', color: '#3b5a60', file: 'In-tai-lieu.pdf' },
];

const CHECKS = [
  'Soạn văn bản đúng chuẩn căn lề, font chữ',
  'Tạo mục lục, đánh số trang tự động trong Word',
  'Dùng hàm SUM, IF, VLOOKUP trong Excel',
  'Lọc, sắp xếp dữ liệu và vẽ biểu đồ',
  'Làm slide báo cáo gọn, đẹp trong PowerPoint',
  'In 2 mặt, in đúng trang, xuất file PDF',
];

const ADVICE = [
  {
    title: 'Gợi ý: học trọn gói từ đầu',
    text: 'Bắt đầu từ Word, Excel, PowerPoint căn bản đến in ấn. Thầy kèm từng bước, học xong làm được việc ngay.',
  },
  {
    title: 'Gợi ý: tập trung Excel và báo cáo',
    text: 'Bạn đã có nền. Nên học sâu hàm Excel, xử lý dữ liệu và làm slide báo cáo cho công việc.',
  },
  {
    title: 'Gợi ý: học nâng cao theo công việc',
    text: 'Bạn khá vững rồi. Thầy sẽ kèm theo đúng bài toán ở cơ quan bạn để làm nhanh và chuyên nghiệp hơn.',
  },
];

const MODULES = [
  { name: 'Word', icon: 'W', color: '#026472', bg: '#ebf5f6', text: 'Công văn, hợp đồng, báo cáo đúng thể thức. Mục lục, trộn thư, bảng biểu.' },
  { name: 'Excel', icon: 'X', color: '#217346', bg: '#eaf5ef', text: 'Hàm thông dụng, bảng lương, thống kê, lọc dữ liệu, biểu đồ.' },
  { name: 'PowerPoint', icon: 'P', color: '#c43d23', bg: '#fbede8', text: 'Slide báo cáo, thuyết trình gọn gàng, chuyên nghiệp.' },
  { name: 'In ấn', icon: 'In', color: '#3b5a60', bg: '#ecf1f2', text: 'Căn lề, chia trang, in 2 mặt, xuất PDF đúng ý.', small: true },
];

const FACTS = [
  ['Hình thức', 'Trọn gói hoặc từng phần'],
  ['Thời lượng', 'Liên hệ để biết số buổi'],
  ['Ca học', 'Liên hệ để biết ca học'],
  ['Học phí', 'Liên hệ để biết học phí'],
];

const PARTS = [
  'Trọn gói Word, Excel, PowerPoint, in ấn',
  'Chỉ Word',
  'Chỉ Excel',
  'Chỉ PowerPoint',
  'Chưa biết, cần tư vấn',
];

function Arrow() {
  return (
    <span className="arr">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f56043" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
    </span>
  );
}

/* ---------- Cửa sổ phần mềm: Word / Excel / PowerPoint / In ấn ---------- */

function WordPane() {
  return (
    <div className="fade pane pane-word">
      <div className="doc">
        <div className="doc-head"><span>CÔNG TY ABC</span><span>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</span></div>
        <strong className="doc-title">CÔNG VĂN</strong>
        <div className="line" style={{ width: '100%' }} />
        <div className="line" style={{ width: '94%' }} />
        <div className="line" style={{ width: '98%' }} />
        <div className="doc-typing"><div className="line" /><span className="cursor" /></div>
        <div className="chips"><span>Căn lề chuẩn</span><span>Mục lục tự động</span><span>Trộn thư</span></div>
      </div>
    </div>
  );
}

function ExcelPane() {
  const bars = [
    [62, '#34A26B'],
    [54, '#217346'],
    [82, '#34A26B'],
    [46, '#217346'],
    [70, '#34A26B'],
  ];
  return (
    <div className="fade pane pane-excel">
      <div className="fx"><strong>fx</strong><span>=SUM(B2:C2)</span></div>
      <table className="xl">
        <tbody>
          <tr><th>Nhân viên</th><th>Lương</th><th>Thưởng</th><th>Tổng</th></tr>
          <tr><td>An</td><td>8.000</td><td>1.200</td><td className="sum sum-active">9.200</td></tr>
          <tr><td>Bình</td><td>7.500</td><td>900</td><td className="sum">8.400</td></tr>
          <tr><td>Chi</td><td>9.000</td><td>1.500</td><td className="sum">10.500</td></tr>
        </tbody>
      </table>
      <div className="chart">
        {bars.map(([h, c], i) => (
          <div key={i} className="bar" style={{ height: `${h}%`, background: c, animationDelay: `${(i + 1) / 10}s` }} />
        ))}
      </div>
    </div>
  );
}

function PptPane() {
  return (
    <div className="fade pane pane-ppt">
      <div className="thumbs"><span className="on" /><span /><span /></div>
      <div className="slide">
        <strong>Báo cáo kết quả quý 4</strong>
        <div className="slide-body">
          <span className="pie" aria-hidden="true" />
          <div className="legend">
            <span><i style={{ background: '#c43d23' }} />Kinh doanh 46%</span>
            <span><i style={{ background: '#F59E0B' }} />Dịch vụ 28%</span>
            <span><i style={{ background: '#89a9ab' }} />Khác 26%</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PrintPane() {
  return (
    <div className="fade pane pane-print">
      <div className="printer">
        <div className="printer-top"><span /></div>
        <div className="paper-slot">
          <div className="paper">
            <div className="line" style={{ width: '60%', background: '#c6d8da' }} />
            <div className="line" style={{ width: '100%' }} />
            <div className="line" style={{ width: '90%' }} />
            <div className="line" style={{ width: '96%' }} />
          </div>
        </div>
      </div>
      <div className="print-chips"><span>Khổ A4</span><span>In 2 mặt</span><span>Không lệch trang</span><span>Xuất PDF</span></div>
    </div>
  );
}

const PANES = [WordPane, ExcelPane, PptPane, PrintPane];

function OfficePreview() {
  const [tab, setTab] = useState(0);
  const [auto, setAuto] = useState(true);

  // Tự chuyển tab mỗi 4 giây cho tới khi người xem tự bấm chọn.
  useEffect(() => {
    if (!auto) return undefined;
    const timer = setInterval(() => setTab((t) => (t + 1) % TABS.length), 4000);
    return () => clearInterval(timer);
  }, [auto]);

  const Pane = PANES[tab];
  return (
    <div className="rise office-preview">
      <div className="win-bar">
        <span className="win-dot" style={{ background: '#F87171' }} />
        <span className="win-dot" style={{ background: '#FBBF24' }} />
        <span className="win-dot" style={{ background: '#34D399' }} />
        <span className="win-file">{TABS[tab].file}</span>
      </div>
      <div role="tablist" aria-label="Phần mềm" className="tabs">
        {TABS.map((t, i) => (
          <button
            key={t.label}
            type="button"
            role="tab"
            className="tab"
            aria-selected={tab === i ? 'true' : 'false'}
            onClick={() => {
              setTab(i);
              setAuto(false);
            }}
          >
            <i style={{ background: t.color }}>{t.icon}</i>
            <span>{t.label}</span>
          </button>
        ))}
      </div>
      <div className="win-body">
        <Pane key={tab} />
      </div>
    </div>
  );
}

/* ---------- Trước và sau ---------- */

function BeforeAfter() {
  const [pos, setPos] = useState(50);
  return (
    <section className="sec sec-white">
      <div className="wrap">
        <div className="ba-head">
          <span className="pill" style={{ background: '#f56043' }}>Trước và sau</span>
          <h2 className="h2">Kéo thanh trượt để thấy sự khác biệt</h2>
          <p>Cùng một bản báo cáo, trước khi học và sau khi học tin học văn phòng.</p>
        </div>
        <div className="ba">
          <div className="ba-before">
            <span className="b1">bao cao doanh thu thang 11!!!</span>
            <span className="b2">nguoi lam: ......</span>
            <span className="b3">{'Doanh thu thang nay tang so voi thang truoc , chi tiet o bang duoi    ( xem ky )'}</span>
            <div className="ba-grid">
              <span className="bd">Thang10</span>
              <span className="bd">120tr</span>
              <span>{'   '}</span>
              <span>thang 11</span>
              <span className="bd" style={{ textAlign: 'right' }}>135 tr</span>
            </div>
            <span className="ba-tag ba-tag-before">TRƯỚC KHI HỌC</span>
          </div>
          <div className="ba-after" style={{ width: `${pos}%` }}>
            <div className="ba-after-inner">
              <span className="ba-kicker">PHÒNG KINH DOANH · THÁNG 11/2026</span>
              <strong className="ba-title">Báo cáo doanh thu tháng 11</strong>
              <span className="ba-text">Doanh thu tháng 11 đạt 135 triệu đồng, tăng 12,5% so với tháng 10. Chi tiết theo bảng dưới.</span>
              <table className="xl">
                <tbody>
                  <tr><th>Tháng</th><th>Doanh thu</th><th>Thay đổi</th></tr>
                  <tr><td>Tháng 10</td><td>120.000.000</td><td>–</td></tr>
                  <tr><td>Tháng 11</td><td style={{ fontWeight: 700 }}>135.000.000</td><td className="ba-up">+12,5%</td></tr>
                </tbody>
              </table>
              <span className="ba-tag ba-tag-after">SAU KHI HỌC</span>
            </div>
          </div>
        </div>
        <div className="ba-ctrl">
          <label htmlFor="ba-range" className="sr-only">Kéo để so sánh trước và sau</label>
          <input
            id="ba-range"
            className="range"
            type="range"
            min="0"
            max="100"
            value={pos}
            onChange={(e) => setPos(+e.target.value)}
          />
        </div>
      </div>
    </section>
  );
}

/* ---------- Tự kiểm tra 30 giây ---------- */

function SelfCheck() {
  const [checks, setChecks] = useState(() => CHECKS.map(() => false));
  const n = checks.filter(Boolean).length;
  const level = n <= 2 ? 0 : n <= 4 ? 1 : 2;
  const advice = ADVICE[level];

  return (
    <section id="muc-do" className="sec">
      <div className="wrap two">
        <div className="check-list">
          <span className="pill">Tự kiểm tra 30 giây</span>
          <h2 className="h2">Bạn đã làm được những việc nào?</h2>
          <p>Tích vào việc bạn đã tự làm được, thầy gợi ý lộ trình phù hợp.</p>
          {CHECKS.map((label, i) => (
            <button
              key={label}
              type="button"
              className="chk"
              aria-pressed={checks[i] ? 'true' : 'false'}
              onClick={() => setChecks((c) => c.map((v, j) => (j === i ? !v : v)))}
            >
              <span className="bx" />
              {label}
            </button>
          ))}
        </div>
        <div className="score">
          <span className="score-label">Bạn đã làm được</span>
          <strong className="score-num">
            {n}
            <span>/6</span>
          </strong>
          <div className="meter">
            <div style={{ width: `${Math.round((n / 6) * 100)}%` }} />
          </div>
          <div className="fade advice" key={level}>
            <strong>{advice.title}</strong>
            <span>{advice.text}</span>
          </div>
          <a href="#dang-ky" className="btn">
            Đăng ký theo gợi ý
            <Arrow />
          </a>
        </div>
      </div>
    </section>
  );
}

/* ---------- Tài liệu học tập (cần đăng nhập — chưa nối API) ---------- */

function LearningMaterials() {
  const [needLogin, setNeedLogin] = useState(false);
  return (
    <section id="tai-lieu" className="course-learning" aria-labelledby="learning-title">
      <div className="wrap">
        <h2 id="learning-title">Tài liệu học tập</h2>
        <div className="learning-group">
          <div className="learning-tool" data-course="office">
            <p className="tool-intro">Tài liệu dành cho học viên đã được cấp quyền khóa này.</p>
            <div className="tool-actions">
              <button type="button" className="course-open" onClick={() => setNeedLogin(true)}>
                Mở tệp học
              </button>
            </div>
            <p className="tool-result" role="status">
              {needLogin && (
                <>
                  Cần đăng nhập học viên để mở tài liệu.{' '}
                  <Link to={ROUTES.student}>Đăng nhập học viên</Link>
                </>
              )}
            </p>
            <div className="course-material" />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Đăng ký ---------- */

function RegistrationForm() {
  const [sent, setSent] = useState(false);
  const [schedule, setSchedule] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const busyRef = useRef(false);

  async function send(event) {
    event.preventDefault();
    if (busyRef.current) return;
    const form = event.currentTarget;
    const fields = {
      name: form.elements.name.value,
      phone: form.elements.phone.value,
      course: 'Tin học văn phòng · ' + form.elements.part.value,
      schedule: form.elements.schedule.value,
    };
    const data = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.trim()]));
    setError('');
    if (!data.name) {
      setError('Anh chị nhập họ tên giúp thầy nhé.');
      return;
    }
    if (!/^\d{9,11}$/.test(data.phone.replace(/\D/g, ''))) {
      setError('Số điện thoại cần 9 đến 11 chữ số.');
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      await api('/api/consultations', {
        method: 'POST',
        body: {
          full_name: data.name,
          phone: data.phone,
          course: data.course,
          note: data.schedule ? `Ca tối muốn học: ${data.schedule}` : '',
          source_page: window.location.pathname,
        },
      });
      setSchedule(data.schedule);
      setSent(true);
    } catch (err) {
      setError(err.message || 'Chưa gửi được đăng ký.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="reg-done">
        <strong>Đã nhận đăng ký</strong>
        <span>{'Ca tối ' + schedule.toLowerCase()}. Thầy Thức sẽ liên hệ để xác nhận ca học.</span>
        <button type="button" onClick={() => setSent(false)}>Đăng ký thêm</button>
      </div>
    );
  }

  return (
    <form className="reg-form" onSubmit={send} aria-busy={busy ? 'true' : undefined}>
      <h3>
        Đăng ký <strong>tin học văn phòng</strong>
      </h3>
      <label className="fl" htmlFor="v-part">
        <span>
          <strong>Muốn học</strong>
          <select id="v-part" name="part">
            {PARTS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </span>
      </label>
      <div className="reg-pair">
        <label className="fl" htmlFor="v-name">
          <span>
            <strong>Họ tên</strong>
            <input id="v-name" name="name" type="text" placeholder="Nhập họ tên" />
          </span>
        </label>
        <label className="fl" htmlFor="v-phone">
          <span>
            <strong>Điện thoại</strong>
            <input id="v-phone" name="phone" type="tel" placeholder="SĐT / Zalo" />
          </span>
        </label>
      </div>
      <label className="fl" htmlFor="v-time">
        <span>
          <strong>Ca tối muốn học</strong>
          <select id="v-time" name="schedule" required defaultValue="">
            <option value="">Chọn ca tối</option>
            <option>Thứ 2, 4, 6</option>
            <option>Thứ 3, 5, 7</option>
          </select>
        </span>
      </label>
      <p role="alert" className="reg-error" hidden={!error}>
        {error}
      </p>
      <button type="submit" className="reg-submit" disabled={busy}>
        Xác nhận ca học
      </button>
    </form>
  );
}

function Registration() {
  const { src: bg } = useImage('hero-van-phong-bao-cao');
  return (
    <section
      id="dang-ky"
      aria-label="Đăng ký học"
      className="office-registration"
      style={bg ? { '--office-reg-img': `url("${bg}")` } : undefined}
    >
      <div className="wrap">
        <div className="reg-copy">
          <h2>
            <span className="reg-l1">Đi làm bận rộn?</span>
            <span className="reg-l2">
              <span>Ca tối thứ 2, 4, 6</span> <span>hoặc thứ 3, 5, 7</span>
            </span>
          </h2>
          <p>Chọn ca phù hợp và để lại số điện thoại để thầy Thức tư vấn lịch học, học phí và hình thức kèm riêng.</p>
          <div className="reg-links">
            <a className="reg-zalo" href={CONTACT.zaloHref}>
              Nhắn Zalo {CONTACT.phone}
            </a>
            <a className="office-contact-secondary" href={CONTACT.phoneHref}>
              Gọi ngay
            </a>
          </div>
        </div>
        <div className="reg-card">
          <RegistrationForm />
        </div>
      </div>
    </section>
  );
}

/* ---------- Trang ---------- */

export default function OfficePage() {
  return (
    <div className="pg-office">
      <section aria-label="Tin học văn phòng" className="office-hero">
        <div className="wrap office-hero-grid">
          <div className="hero-copy">
            <span className="rise crumb">
              <Link to={ROUTES.courses}>Khóa học</Link> › Tin học văn phòng
            </span>
            <span className="rise hero-badge">NGƯỜI ĐI LÀM · SINH VIÊN MỚI RA TRƯỜNG</span>
            <h1 className="h1 rise">Khóa tin học ứng dụng văn phòng</h1>
            <p className="rise hero-lead">
              Học các kỹ năng văn phòng: Word cơ bản, Excel, trình chiếu PowerPoint và in ấn. Chọn học trọn gói hoặc từng công cụ.
            </p>
            <div className="rise hero-cta">
              <a href="#dang-ky" className="btn">
                Giữ chỗ lớp mới
                <Arrow />
              </a>
            </div>
          </div>
          <OfficePreview />
        </div>
      </section>

      <BeforeAfter />

      <SelfCheck />

      <section className="sec sec-white">
        <div className="wrap">
          <h2 className="h2 mods-title">Nội dung khóa học</h2>
          <div className="mods">
            {MODULES.map((m) => (
              <div key={m.name} className="mod" style={{ background: m.bg }}>
                <span className="mod-ico" style={{ background: m.color, fontSize: m.small ? 14 : undefined }}>
                  {m.icon}
                </span>
                <strong>{m.name}</strong>
                <span>{m.text}</span>
              </div>
            ))}
          </div>
          <div className="facts">
            {FACTS.map(([k, v]) => (
              <span key={k}>
                <span>{k}</span>
                <strong>{v}</strong>
              </span>
            ))}
          </div>
        </div>
      </section>

      <LearningMaterials />

      <section aria-label="Lớp học thực hành" className="gallery-sec">
        <div className="wrap">
          <div className="gal-head">
            <h2 className="h2 rv">Lớp học thực hành</h2>
            <p className="rv">Mỗi học viên một máy, thầy kèm riêng từng người.</p>
          </div>
          <div className="gal">
            <figure className="gal-f big rv">
              <Img name="phong-may" alt="Toàn cảnh lớp tin học" className="gal-img" />
            </figure>
            <figure className="gal-f rv">
              <Img name="lop-hoc-thuc-hanh-2" alt="Học viên thực hành Excel" className="gal-img" />
            </figure>
            <figure className="gal-f rv">
              <Img name="lop-hoc-2" alt="Lớp học buổi tối" className="gal-img" />
            </figure>
          </div>
        </div>
      </section>

      <Registration />
    </div>
  );
}

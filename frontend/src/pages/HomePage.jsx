import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Img from '../components/Img.jsx';
import { ROUTES } from '../data.js';
import Hero from './home/Hero.jsx';
import ClassReel from './home/ClassReel.jsx';
import ExamResults from './home/ExamResults.jsx';
import Consultation from './home/Consultation.jsx';
import { RollButton, useReducedMotion } from './home/shared.jsx';
import './home.css';

const MARQUEE = ['WORD', 'EXCEL', 'POWERPOINT', 'CANVA', 'CNTT CƠ BẢN', 'CNTT NÂNG CAO', 'KỸ NĂNG IN ẤN'];

const COURSE_TILES = [
  {
    to: ROUTES.kids,
    img: 'the-khoa-thieu-nhi',
    alt: 'Hai bạn nhỏ học máy tính với Word, Excel, PowerPoint và Canva',
    w: 1050,
    h: 784,
    small: 'Học sinh lớp 3–9',
    title: 'Tin học thiếu nhi',
    text: 'Làm quen với máy tính, luyện gõ phím và thực hành Word, Excel, PowerPoint, Canva.',
  },
  {
    to: ROUTES.cert,
    img: 'the-khoa-chung-chi',
    alt: 'Poster luyện thi chứng chỉ Ứng dụng CNTT cơ bản và nâng cao tại ĐH TDM',
    w: 1050,
    h: 700,
    certificate: true,
    small: 'Cơ bản · Nâng cao',
    title: 'Luyện thi chứng chỉ CNTT',
    text: 'Ôn lý thuyết và thực hành theo đề thi tại ĐH Thủ Dầu Một.',
  },
  {
    to: ROUTES.office,
    img: 'the-khoa-van-phong',
    alt: 'Minh họa gõ văn bản Word trên máy tính và xử lý bảng tính',
    w: 1050,
    h: 787,
    small: 'Người đi làm',
    title: 'Tin học văn phòng',
    text: 'Soạn thảo văn bản, làm báo cáo Excel, tạo bài trình chiếu và in ấn.',
  },
];

// Video nền mục khóa học: chỉ phát khi người dùng không bật giảm chuyển động.
function CourseVideo() {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.muted = true;
    if (reduced) video.pause();
    else video.play().catch(() => {});
  }, [reduced]);

  return (
    <video
      ref={ref}
      className="course-background"
      src="/video/nen-khoa-hoc-sach.mp4"
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      data-ready={ready ? '' : undefined}
      onPlaying={() => setReady(true)}
    />
  );
}

function Courses() {
  return (
    <section className="course-shell" id="h-courses" aria-labelledby="course-title">
      <div className="course-stage">
        <CourseVideo />
        <div className="wrap course-main">
          <div className="course-toolbar">
            <Link className="course-home" to={ROUTES.home}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 10 12 3l9 7M5 9v11h14V9M10 20v-6h4v6" />
              </svg>
              Quay lại trang chủ
            </Link>
          </div>
          <h2 id="course-title">Tham khảo 3 khóa học</h2>
          <div className="course-grid">
            {COURSE_TILES.map((c) => (
              <Link key={c.to} className="course-tile" to={c.to}>
                <div className={`course-media ${c.certificate ? 'course-media--certificate' : ''}`}>
                  <Img name={c.img} alt={c.alt} width={c.w} height={c.h} className="course-media-img" />
                </div>
                <div className="course-tile-copy">
                  <small>{c.small}</small>
                  <h3>{c.title}</h3>
                  <p>{c.text}</p>
                </div>
                <span className="course-tile-cta">
                  Xem chi tiết<span className="sr-only"> khóa {c.title}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const hiddenLabel = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' };

export default function HomePage() {
  useEffect(() => {
    document.title = 'Lớp tin học tại Thủ Dầu Một | Tin học Thức Nguyễn Edu';
  }, []);

  return (
    <div className="pg-home">
      <Hero />

      <div className="marquee" aria-hidden="true">
        <div className="track">
          {[...MARQUEE, ...MARQUEE].map((m, i) => (
            <span key={i}>{m}</span>
          ))}
        </div>
      </div>

      <Courses />

      <section className="wrap about" id="gioi-thieu" aria-labelledby="h-about">
        <div className="about-intro">
          <div>
            <span className="tag rv">
              <b>02</b>Giới thiệu lớp học
            </span>
            <h2 className="big rv" id="h-about">
              Phòng học hiện đại, <span className="it">học vui cùng giáo viên nhiệt tình</span>
            </h2>
          </div>
          <div className="ab-txt">
            <p>Mỗi học viên có một máy tính để thực hành. Phòng học có máy lạnh, máy chiếu và nhiều giáo viên cùng kèm bài, giải đáp thắc mắc.</p>
            <p>Lớp nằm đối diện cổng 1 Trường Đại học Thủ Dầu Một.</p>
            <a className="class-reel-contact" href="#dang-ky">
              Hỏi về lớp học
            </a>
          </div>
        </div>
        <ClassReel />
      </section>

      <section className="wrap res" aria-labelledby="h-res">
        <div className="res-box">
          <div className="res-top">
            <div className="res-l">
              <span className="tag rv">
                <b>03</b>Kết quả thi của học viên
              </span>
              <h2 className="rv" id="h-res">
                Cập nhật kết quả thi hằng tháng và <span className="it">trao thưởng</span>
              </h2>
              <p className="result-reward rv">Học viên đạt kết quả thực hành cao được nhận thưởng tiền mặt.</p>
              <div className="ask rv" id="askForm">
                <label htmlFor="d-find" style={hiddenLabel}>
                  Bạn muốn học gì?
                </label>
                <input id="d-find" type="text" placeholder="Bạn muốn học gì? Ví dụ: Excel" />
                <RollButton href="#dang-ky">Tư vấn</RollButton>
              </div>
            </div>
            <ExamResults />
          </div>
        </div>
      </section>

      <Consultation />
    </div>
  );
}

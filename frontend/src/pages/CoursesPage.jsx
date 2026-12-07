import { Link } from 'react-router-dom';
import CourseBackground from '../components/CourseBackground.jsx';
import Img from '../components/Img.jsx';
import { ROUTES } from '../data.js';
import { PHONE_QUERY, useMediaQuery } from './home/shared.jsx';
import './listing.css';

const COURSES = [
  {
    to: ROUTES.kids,
    img: 'the-khoa-thieu-nhi',
    alt: 'Hai bạn nhỏ học máy tính với Word, Excel, PowerPoint và Canva',
    size: [1050, 784],
    imgClass: 'course-kids-photo',
    small: 'Học sinh lớp 3–9',
    title: 'Tin học thiếu nhi',
    desc: 'Làm quen với máy tính, luyện gõ phím và thực hành Word, Excel, PowerPoint, Canva.',
  },
  {
    to: ROUTES.cert,
    img: 'the-khoa-chung-chi',
    alt: 'Poster luyện thi chứng chỉ Ứng dụng CNTT cơ bản và nâng cao tại ĐH TDM',
    size: [1050, 700],
    mediaClass: 'course-media--certificate',
    small: 'Cơ bản · Nâng cao',
    title: 'Luyện thi chứng chỉ CNTT',
    desc: 'Ôn lý thuyết và thực hành theo đề thi tại ĐH Thủ Dầu Một.',
  },
  {
    to: ROUTES.office,
    img: 'the-khoa-van-phong',
    alt: 'Minh họa gõ văn bản Word trên máy tính và xử lý bảng tính',
    size: [1050, 787],
    small: 'Người đi làm',
    title: 'Tin học văn phòng',
    desc: 'Soạn thảo văn bản, làm báo cáo Excel, tạo bài trình chiếu và in ấn.',
  },
];

export function HomeLink() {
  return (
    <Link className="course-home" to={ROUTES.home}>
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 10 12 3l9 7M5 9v11h14V9M10 20v-6h4v6" />
      </svg>
      Quay lại trang chủ
    </Link>
  );
}

export default function CoursesPage() {
  const phone = useMediaQuery(PHONE_QUERY);

  return (
    <div className="course-shell pg-listing">
      <div className="course-stage">
        <CourseBackground />
        <div className="wrap course-main">
          <div className="course-toolbar">
            <HomeLink />
          </div>
          <h1 id="course-title">Tham khảo 3 khóa học</h1>
          <div className="course-grid">
            {COURSES.map((c) => (
              <Link key={c.to} className="course-tile" to={c.to}>
                <div className={`course-media ${c.mediaClass || ''}`}>
                  <Img
                    name={c.img}
                    alt={c.alt}
                    width={c.size[0]}
                    height={c.size[1]}
                    className={c.imgClass}
                    waitForDrive
                    driveSize={phone ? 'w640-rw' : 'w800-rw'}
                  />
                </div>
                <div className="course-tile-copy">
                  <small>{c.small}</small>
                  <h2>{c.title}</h2>
                  <p>{c.desc}</p>
                </div>
                <span className="course-tile-cta">
                  Xem chi tiết<span className="sr-only"> khóa {c.title}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

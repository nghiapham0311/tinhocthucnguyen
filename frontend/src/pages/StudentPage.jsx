import { Link } from 'react-router-dom';
import { CONTACT, ROUTES } from '../data.js';
import './listing.css';

// Đăng nhập học viên cần máy chủ tài khoản (phần quản trị) — làm sau.
// Tạm thời hiện thông báo và các đường dẫn công khai.
export default function StudentPage() {
  return (
    <div className="course-shell pg-listing">
      <section className="course-learning student-portal wrap" aria-labelledby="student-title">
        <h1 id="student-title">Tài liệu học viên</h1>
        <div className="learning-tool">
          <h2 className="no-display">Đăng nhập học viên</h2>
          <p>
            Tính năng đăng nhập học viên đang được hoàn thiện. Anh chị cần tài liệu học tập, vui lòng nhắn Zalo cho
            thầy Thức để được gửi trực tiếp.
          </p>
          <div className="tool-actions">
            <a href={CONTACT.zaloHref} target="_blank" rel="noopener noreferrer">
              Nhắn Zalo {CONTACT.phone}
            </a>
          </div>
        </div>
        <p>
          <Link to={`${ROUTES.kids}#luyen-go`}>Luyện gõ 10 ngón</Link>
        </p>
      </section>
    </div>
  );
}

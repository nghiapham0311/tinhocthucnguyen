import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <>
      <section className="notfound">
        <h1>Không tìm thấy trang</h1>
        <p>Trang bạn tìm không tồn tại hoặc đã được chuyển.</p>
        <Link to="/">Về trang chủ</Link>
      </section>
    </>
  );
}

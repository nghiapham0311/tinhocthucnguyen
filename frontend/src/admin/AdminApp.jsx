import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AdminAuthProvider, LOGIN_PATH, RequireAdmin, useAdmin } from './AdminAuth.jsx';
import { ToastProvider, useToast } from './ui.jsx';
import { errText } from './adminApi.js';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import StudentsPage from './pages/StudentsPage.jsx';
import StudentDetailPage from './pages/StudentDetailPage.jsx';
import MaterialsPage from './pages/MaterialsPage.jsx';
import ConsultationsPage from './pages/ConsultationsPage.jsx';
import AuditPage from './pages/AuditPage.jsx';
import AccountPage from './pages/AccountPage.jsx';
import './admin.css';

const TITLE = 'Quản trị · Tin học Thức Nguyễn';

// Tiêu đề tab + thẻ robots noindex trong khu quản trị (máy chủ cũng gửi header X-Robots-Tag).
function useAdminDocument() {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = TITLE;
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      document.title = prevTitle;
      meta.remove();
    };
  }, []);
}

const NAV = [
  { to: '/quan-tri', label: 'Tổng quan', end: true },
  { to: '/quan-tri/hoc-vien', label: 'Học viên' },
  { to: '/quan-tri/tai-lieu', label: 'Tài liệu' },
  { to: '/quan-tri/tu-van', label: 'Đăng ký tư vấn' },
  { to: '/quan-tri/nhat-ky', label: 'Nhật ký' },
  { to: '/quan-tri/tai-khoan', label: 'Tài khoản' },
];

function AdminLayout() {
  const { me, logout } = useAdmin();
  const toast = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const mainRef = useRef(null);
  const first = useRef(true);

  // Đổi trang: đóng menu di động, lên đầu trang, đưa focus vào vùng nội dung
  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
    if (first.current) {
      first.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  const onLogout = async () => {
    setBusy(true);
    try {
      await logout();
      navigate(LOGIN_PATH, { replace: true });
    } catch (err) {
      toast(errText(err), 'error');
      setBusy(false);
    }
  };

  return (
    <div className="adm-shell">
      <a className="adm-skip" href="#adm-main">
        Bỏ qua tới nội dung
      </a>
      <aside className="adm-side">
        <div className="adm-side__top">
          <Link to="/quan-tri" className="adm-brand">
            Quản trị · Tin học Thức Nguyễn
          </Link>
          <button
            type="button"
            className="adm-menu-btn"
            aria-expanded={menuOpen}
            aria-controls="adm-nav"
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? 'Đóng' : 'Menu'}
          </button>
        </div>
        <div id="adm-nav" className={menuOpen ? 'adm-side__body is-open' : 'adm-side__body'}>
          <nav aria-label="Quản trị">
            <ul className="adm-nav">
              {NAV.map((n) => (
                <li key={n.to}>
                  <NavLink to={n.to} end={n.end} className={({ isActive }) => (isActive ? 'adm-nav__link is-active' : 'adm-nav__link')}>
                    {n.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="adm-side__foot">
            <a href="/" className="adm-side__back">
              ← Về website
            </a>
            <p className="adm-side__user">
              <span className="adm-side__user-label">Đăng nhập:</span> <strong>{me?.username}</strong>
            </p>
            <button type="button" className="adm-side__logout" onClick={onLogout} disabled={busy} aria-busy={busy || undefined}>
              {busy ? 'Đang đăng xuất…' : 'Đăng xuất'}
            </button>
          </div>
        </div>
      </aside>
      <main id="adm-main" className="adm-main" ref={mainRef} tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}

function NotFound() {
  return (
    <div className="adm-page">
      <h1 className="no-display adm-h1">Không tìm thấy trang</h1>
      <p>
        <Link to="/quan-tri">Về trang tổng quan</Link>
      </p>
    </div>
  );
}

export default function AdminApp() {
  useAdminDocument();
  return (
    <div className="adm">
      <AdminAuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="dang-nhap" element={<LoginPage />} />
            <Route
              element={
                <RequireAdmin>
                  <AdminLayout />
                </RequireAdmin>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="hoc-vien" element={<StudentsPage />} />
              <Route path="hoc-vien/:id" element={<StudentDetailPage />} />
              <Route path="tai-lieu" element={<MaterialsPage />} />
              <Route path="tai-lieu/:code" element={<MaterialsPage />} />
              <Route path="tu-van" element={<ConsultationsPage />} />
              <Route path="nhat-ky" element={<AuditPage />} />
              <Route path="tai-khoan" element={<AccountPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </ToastProvider>
      </AdminAuthProvider>
    </div>
  );
}

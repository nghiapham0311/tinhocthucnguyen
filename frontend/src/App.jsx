import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import ScrollManager from './components/ScrollManager.jsx';
import SiteHeader from './components/SiteHeader.jsx';
import SiteFooter from './components/SiteFooter.jsx';
import ZaloFloat from './components/ZaloFloat.jsx';
import HomePage from './pages/HomePage.jsx';
import CoursesPage from './pages/CoursesPage.jsx';
import KidsPage from './pages/KidsPage.jsx';
import CertPage from './pages/CertPage.jsx';
import OfficePage from './pages/OfficePage.jsx';
import SchedulePage from './pages/SchedulePage.jsx';
import ContactPage from './pages/ContactPage.jsx';
import StudentPage from './pages/StudentPage.jsx';
import ClassroomPage from './pages/ClassroomPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';
import VerifyEmailPage from './pages/VerifyEmailPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import { ROUTES } from './data.js';
import { AuthProvider } from './auth.jsx';

// Khu quản trị tải riêng (không nằm trong bundle của website).
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

export default function App() {
  const { pathname } = useLocation();
  if (pathname === '/quan-tri' || pathname.startsWith('/quan-tri/')) {
    return (
      <Suspense fallback={<p style={{ padding: 24 }}>Đang tải trang quản trị…</p>}>
        <Routes>
          <Route path="/quan-tri/*" element={<AdminApp />} />
        </Routes>
      </Suspense>
    );
  }
  return (
    <AuthProvider>
      <ScrollManager />
      <SiteHeader />
      {/* key = đường dẫn → mỗi lần chuyển trang chạy lại hiệu ứng hiện trang */}
      <main className="route-view" key={pathname}>
        <Routes>
          <Route path={ROUTES.home} element={<HomePage />} />
          <Route path={ROUTES.courses} element={<CoursesPage />} />
          <Route path={ROUTES.kids} element={<KidsPage />} />
          <Route path={ROUTES.cert} element={<CertPage />} />
          <Route path={ROUTES.office} element={<OfficePage />} />
          <Route path={ROUTES.schedule} element={<SchedulePage />} />
          <Route path={ROUTES.contact} element={<ContactPage />} />
          <Route path={ROUTES.student} element={<StudentPage />} />
          <Route path={`${ROUTES.student}/khoa/:code`} element={<ClassroomPage />} />
          <Route path="/lms" element={<Navigate to={ROUTES.student} replace />} />
          <Route path={ROUTES.register} element={<RegisterPage />} />
          <Route path={ROUTES.forgot} element={<ForgotPasswordPage />} />
          <Route path={ROUTES.reset} element={<ResetPasswordPage />} />
          <Route path={ROUTES.verify} element={<VerifyEmailPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <SiteFooter />
      <ZaloFloat />
    </AuthProvider>
  );
}

import { Route, Routes, useLocation } from 'react-router-dom';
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
import NotFoundPage from './pages/NotFoundPage.jsx';
import { ROUTES } from './data.js';

export default function App() {
  const { pathname } = useLocation();
  return (
    <>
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
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <SiteFooter />
      <ZaloFloat />
    </>
  );
}

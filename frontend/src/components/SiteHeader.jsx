import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import Logo from './Logo.jsx';
import { COURSES, ROUTES } from '../data.js';
import { givenName, useAuth } from '../auth.jsx';

const LINKS = [
  { to: ROUTES.home, label: 'Trang chủ', end: true },
  { to: ROUTES.courses, label: 'Khóa học', sub: COURSES },
  { to: ROUTES.student, label: 'E-learning' },
  { to: ROUTES.schedule, label: 'Lịch thi' },
  { to: ROUTES.contact, label: 'Liên hệ' },
];

// Header dùng chung cho mọi trang (dính trên cùng). App render một lần.
export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const ref = useRef(null);
  const toggleRef = useRef(null);
  const { pathname } = useLocation();
  const { status, me } = useAuth();
  const accountName = status === 'in' && me ? givenName(me.full_name) || 'Tài khoản' : '';

  useEffect(() => {
    setOpen(false);
    setSubOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open && !subOpen) return undefined;
    const onDoc = (e) => {
      if (!ref.current?.contains(e.target)) {
        setOpen(false);
        setSubOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (subOpen) setSubOpen(false);
      else {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener('click', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, subOpen]);

  return (
    <header className="site-nav" ref={ref}>
      <div className="site-nav__bar">
        <Logo />
        <button
          ref={toggleRef}
          className="site-nav__toggle"
          type="button"
          aria-label="Menu chính"
          aria-controls="site-menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <nav className={`site-nav__links ${open ? 'is-open' : ''}`} id="site-menu" aria-label="Menu chính">
          <div className="site-nav__items">
            {LINKS.map((l) =>
              l.sub ? (
                // Mục có menu con: máy tính rê chuột / bấm mũi tên để xổ xuống;
                // điện thoại hiện sẵn 3 khóa thụt vào dưới "Khóa học".
                <div key={l.to} className={`site-nav__group ${subOpen ? 'is-open' : ''}`}>
                  <NavLink to={l.to} end={l.end} className="site-nav__link" onClick={() => setOpen(false)}>
                    {l.label}
                  </NavLink>
                  <button
                    type="button"
                    className="site-nav__caret"
                    aria-label={`Danh sách ${l.label.toLowerCase()}`}
                    aria-expanded={subOpen}
                    aria-controls="site-menu-courses"
                    onClick={() => setSubOpen((v) => !v)}
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </button>
                  <div className="site-nav__sub" id="site-menu-courses">
                    {l.sub.map((c) => (
                      <NavLink key={c.path} to={c.path} className="site-nav__sublink" onClick={() => setOpen(false)}>
                        {c.title}
                      </NavLink>
                    ))}
                  </div>
                </div>
              ) : (
                <NavLink key={l.to} to={l.to} end={l.end} className="site-nav__link" onClick={() => setOpen(false)}>
                  {l.label}
                </NavLink>
              ),
            )}
          </div>
          <NavLink to={ROUTES.student} className="site-nav__register" onClick={() => setOpen(false)}
            aria-label={accountName ? `Tài khoản học viên: ${accountName}` : undefined}
          >
            {accountName || 'Đăng nhập học viên'}
            <span>
              <svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 18 18 6M7 6h11v11" />
              </svg>
            </span>
          </NavLink>
        </nav>
      </div>
    </header>
  );
}

import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import Logo from './Logo.jsx';
import { ROUTES } from '../data.js';
import { givenName, useAuth } from '../auth.jsx';

const LINKS = [
  { to: ROUTES.home, label: 'Trang chủ', end: true },
  { to: ROUTES.courses, label: 'Khóa học' },
  { to: ROUTES.schedule, label: 'Lịch thi' },
  { to: ROUTES.contact, label: 'Liên hệ' },
];

// Header dùng chung cho mọi trang (dính trên cùng). App render một lần.
export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const toggleRef = useRef(null);
  const { pathname } = useLocation();
  const { status, me } = useAuth();
  const accountName = status === 'in' && me ? givenName(me.full_name) || 'Tài khoản' : '';

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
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
  }, [open]);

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
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className="site-nav__link">
                {l.label}
              </NavLink>
            ))}
          </div>
          <NavLink
            to={ROUTES.student}
            className="site-nav__register"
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

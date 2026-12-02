import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

function readReduced() {
  try {
    return window.matchMedia(REDUCED_QUERY).matches;
  } catch {
    return false;
  }
}

// Theo dõi prefers-reduced-motion (cập nhật khi người dùng đổi cài đặt).
export function useReducedMotion() {
  const [reduced, setReduced] = useState(readReduced);
  useEffect(() => {
    let mq;
    try {
      mq = window.matchMedia(REDUCED_QUERY);
    } catch {
      return undefined;
    }
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

export function Arrow() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  );
}

// Nút bo tròn với chữ cuộn lên khi rê chuột (.btn .roll + .arr).
export function RollButton({ to, href, children, className = '' }) {
  const inner = (
    <>
      <span className="roll">
        <span>
          <span>{children}</span>
          <span aria-hidden="true">{children}</span>
        </span>
      </span>
      <span className="arr">
        <Arrow />
      </span>
    </>
  );
  const cls = `btn ${className}`.trim();
  if (to) {
    return (
      <Link className={cls} to={to}>
        {inner}
      </Link>
    );
  }
  return (
    <a className={cls} href={href}>
      {inner}
    </a>
  );
}

// Phím mũi tên trái/phải → bước -1 / +1.
export function arrowKeyStep(event, onStep) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  onStep(event.key === 'ArrowRight' ? 1 : -1);
}

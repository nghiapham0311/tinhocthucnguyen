import { useEffect, useRef, useState } from 'react';

// Trang tài liệu HTML (bộ ôn thi, nội dung lấy từ Google Sites…) hiện liền mạch trong lớp học:
// khung không viền, tự giãn theo chiều cao nội dung (trang con báo chiều cao qua postMessage),
// chạy trong hộp cát: có script của trang nhưng không đọc được cookie hay gọi API của web.
export default function InlinePage({ material: m }) {
  const ref = useRef(null);
  const [height, setHeight] = useState(null);

  useEffect(() => {
    const onMessage = (e) => {
      const frame = ref.current;
      if (!frame || e.source !== frame.contentWindow || !e.data || typeof e.data !== 'object') return;
      const h = Number(e.data.tnPageHeight);
      if (Number.isFinite(h) && h > 0 && h < 100000) setHeight(Math.ceil(h));
      const y = Number(e.data.tnScrollTo);
      if (Number.isFinite(y)) {
        const top = frame.getBoundingClientRect().top + window.scrollY + y - 96;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <iframe
      ref={ref}
      className="inline-page"
      src={`${m.url}${m.url.includes('?') ? '&' : '?'}embed=1`}
      title={m.title}
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="no-referrer"
      style={height ? { height } : undefined}
      scrolling={height ? 'no' : 'auto'}
    />
  );
}

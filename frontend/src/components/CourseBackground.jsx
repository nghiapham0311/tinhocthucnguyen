import { useEffect, useRef, useState } from 'react';
import { PHONE_QUERY, useMediaQuery, useReducedMotion } from '../pages/home/shared.jsx';

export default function CourseBackground() {
  const phone = useMediaQuery(PHONE_QUERY);
  const reduced = useReducedMotion();
  return phone || reduced ? null : <BackgroundVideo />;
}

function BackgroundVideo() {
  const ref = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const video = ref.current;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.play().catch(() => {});
      else video.pause();
    }, { rootMargin: '240px 0px' });
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      className="course-background"
      src="/video/nen-khoa-hoc-sach.mp4"
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      data-ready={ready ? '' : undefined}
      onPlaying={() => setReady(true)}
    />
  );
}

import { useEffect, useRef, useState } from 'react';
import Img from '../../components/Img.jsx';
import { PHONE_QUERY, arrowKeyStep } from './shared.jsx';

const PHOTOS = [
  { name: 'phong-may', label: 'Toàn cảnh phòng máy' },
  { name: 'lop-hoc-thuc-hanh-2', label: 'Học viên thực hành tại lớp' },
  { name: 'lop-hoc-1', label: 'Lớp học với máy chiếu' },
  { name: 'lop-hoc-2', label: 'Học viên thực hành trong giờ học' },
  { name: 'lop-hoc-thuc-hanh', label: 'Một buổi thực hành tại phòng máy' },
];

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const isReduced = () => {
  try {
    return window.matchMedia(REDUCED_QUERY).matches;
  } catch {
    return false;
  }
};

// Băng ảnh lớp học xoay vòng 3D: tự chạy khi đang trong khung nhìn, kéo/vuốt, phím mũi tên, bấm ảnh để đưa ra giữa.
// Vị trí từng ảnh được tính mỗi khung hình (requestAnimationFrame) và gán qua biến CSS trên ref.
export default function ClassReel() {
  const galleryRef = useRef(null);
  const trackRef = useRef(null);
  const photoRefs = useRef([]);
  const api = useRef(null);
  const [ready, setReady] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const gallery = galleryRef.current;
    const track = trackRef.current;
    const photos = photoRefs.current;
    const count = PHOTOS.length;
    const half = count / 2;
    const wrap = (value) => ((value % count) + count) % count;
    const distanceFrom = (index, center) => wrap(index - center + half) - half;
    let reducedMq;
    try {
      reducedMq = window.matchMedia(REDUCED_QUERY);
    } catch {
      reducedMq = null;
    }
    const phoneMq = window.matchMedia(PHONE_QUERY);
    let activeIdx = -1;
    let position = 0;
    let target = null;
    let frame = 0;
    let lastFrame = 0;
    let gesture = null;
    let suppressClick = false;
    let inView = false;
    let autoPlaying = false;
    let resumeAt = 0;
    let resumeTimer = 0;
    let disposed = false;

    function draw() {
      const current = wrap(Math.round(position));
      if (current !== activeIdx) {
        activeIdx = current;
        setActive(current);
      }
      photos.forEach((photo, index) => {
        if (!photo) return;
        const offset = distanceFrom(index, position);
        const depth = Math.abs(offset);
        photo.style.setProperty('--offset', (offset * (1 - depth * 0.037)).toFixed(4));
        photo.style.setProperty('--arc', (depth * depth * 10).toFixed(2) + 'px');
        photo.style.setProperty('--depth', (-(Math.hypot(depth, 0.32) - 0.32) * 128).toFixed(2) + 'px');
        photo.style.setProperty('--yaw', (-offset * 14).toFixed(2) + 'deg');
        photo.style.opacity = String(Math.min(1 - depth * 0.15, (half - depth) ** 1.25));
        photo.style.zIndex = String(100 - Math.round(depth * 30));
      });
    }

    function requestFrame() {
      if (!frame && !disposed) frame = requestAnimationFrame(animate);
    }

    function animate(time) {
      frame = 0;
      const elapsed = lastFrame ? Math.min(time - lastFrame, 40) : 0;
      lastFrame = time;
      if (gesture?.dragging) {
        position = gesture.position;
      } else if (target !== null) {
        const gap = target - position;
        if (isReduced() || Math.abs(gap) < 0.002) {
          position = wrap(target);
          target = null;
        } else {
          position += gap * (1 - Math.exp(-elapsed / 104));
        }
      } else if (autoPlaying) {
        position = wrap(position + elapsed / 3100);
      }
      draw();
      if (!gesture?.dragging && (target !== null || autoPlaying)) requestFrame();
      else lastFrame = 0;
    }

    function updatePlayback() {
      clearTimeout(resumeTimer);
      autoPlaying = false;
      if (disposed) return;
      const focus = document.activeElement;
      if (!inView || gesture || isReduced() || phoneMq.matches || document.hidden ||
          (gallery.contains(focus) && focus.matches(':focus-visible'))) return;
      const remaining = resumeAt - performance.now();
      if (remaining > 0) {
        resumeTimer = window.setTimeout(updatePlayback, remaining);
        return;
      }
      autoPlaying = true;
      requestFrame();
    }

    function show(index) {
      target = index;
      resumeAt = performance.now() + 1800;
      updatePlayback();
      requestFrame();
    }

    const selection = () => target ?? Math.round(position);
    const move = (step) => show(selection() + step);

    function strideFor(width) {
      return window.matchMedia('(max-width: 620px)').matches
        ? Math.max(84, Math.min(width * 0.29, 145))
        : Math.max(112, Math.min(width * 0.25, 308));
    }

    function release(event) {
      if (gesture?.id !== event.pointerId) return;
      const finished = gesture;
      gesture = null;
      setDragging(false);
      suppressClick = finished.dragging;
      if (!finished.dragging) {
        updatePlayback();
        return;
      }
      const distance = event.clientX - finished.x;
      let nextIndex = finished.selection;
      if (event.type === 'pointerup' && Math.abs(distance) > 32) {
        const step = distance < 0 ? 1 : -1;
        const nearest = Math.round(finished.position);
        nextIndex = nearest === nextIndex ? nextIndex + step : nearest;
      }
      show(nextIndex);
    }

    api.current = {
      move,
      pointerDown(event) {
        if (!event.isPrimary || event.button !== 0) return;
        gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
        suppressClick = false;
        updatePlayback();
      },
      pointerMove(event) {
        if (gesture?.id !== event.pointerId) return;
        const distance = event.clientX - gesture.x;
        if (!gesture.dragging) {
          if (Math.abs(distance) < Math.max(9, Math.abs(event.clientY - gesture.y))) return;
          track.setPointerCapture(event.pointerId);
          gesture.dragging = true;
          gesture.start = gesture.position = position;
          gesture.selection = selection();
          setDragging(true);
        }
        if (isReduced()) return;
        gesture.position = gesture.start - distance / strideFor(track.clientWidth);
        requestFrame();
      },
      release,
      lostCapture(event) {
        if (event.target === track) release(event);
      },
      pointerLeave(event) {
        if (!gesture?.dragging) release(event);
      },
      photoClick(index, event) {
        const center = selection();
        if (!suppressClick || event.detail === 0) show(center + distanceFrom(index, center));
        suppressClick = false;
      },
      focusIn: updatePlayback,
      focusOut: () => requestAnimationFrame(updatePlayback),
    };

    reducedMq?.addEventListener('change', updatePlayback);
    phoneMq.addEventListener('change', updatePlayback);
    document.addEventListener('visibilitychange', updatePlayback);
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.intersectionRatio >= 0.4;
        updatePlayback();
      },
      { threshold: 0.4 },
    );
    observer.observe(gallery);

    draw();
    setReady(true);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      clearTimeout(resumeTimer);
      observer.disconnect();
      reducedMq?.removeEventListener('change', updatePlayback);
      phoneMq.removeEventListener('change', updatePlayback);
      document.removeEventListener('visibilitychange', updatePlayback);
      api.current = null;
    };
  }, []);

  const call = (name, ...args) => api.current?.[name]?.(...args);

  return (
    <div
      className="class-reel"
      ref={galleryRef}
      role="region"
      aria-roledescription="băng ảnh"
      aria-label="Ảnh lớp học"
      onFocus={() => call('focusIn')}
      onBlur={() => call('focusOut')}
    >
      <div
        className="class-reel-track"
        ref={trackRef}
        tabIndex={0}
        aria-label="Lướt để xem ảnh lớp học"
        data-ready={ready ? '' : undefined}
        data-dragging={dragging ? '' : undefined}
        onPointerDown={(e) => call('pointerDown', e)}
        onPointerMove={(e) => call('pointerMove', e)}
        onPointerUp={(e) => call('release', e)}
        onPointerCancel={(e) => call('release', e)}
        onLostPointerCapture={(e) => call('lostCapture', e)}
        onPointerLeave={(e) => call('pointerLeave', e)}
        onKeyDown={(e) => arrowKeyStep(e, (step) => call('move', step))}
      >
        {PHOTOS.map((p, i) => (
          <button
            key={p.name}
            ref={(el) => (photoRefs.current[i] = el)}
            type="button"
            className="class-reel-photo"
            aria-label={p.label}
            aria-current={String(i === active)}
            onClick={(e) => call('photoClick', i, e)}
          >
            <Img name={p.name} alt="" className="class-reel-img" waitForDrive driveSize="w768-rw" draggable={false} />
          </button>
        ))}
      </div>
      <div className="media-toolbar">
        <button className="media-step" type="button" aria-label="Ảnh lớp học trước" onClick={() => call('move', -1)}>
          ‹
        </button>
        <button className="media-step" type="button" aria-label="Ảnh lớp học tiếp theo" onClick={() => call('move', 1)}>
          ›
        </button>
      </div>
    </div>
  );
}

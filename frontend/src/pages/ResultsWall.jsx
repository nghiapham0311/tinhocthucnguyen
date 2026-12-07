import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EXAM_SESSIONS } from './home/ExamResults.jsx';
import { useReducedMotion } from './home/shared.jsx';
import ResultPhotoRunway, { prepareResultPhotos } from './ResultPhotoRunway.jsx';
import './results-wall.css';

const PALETTE = ['#0e7c86', '#e0a526', '#e4572e', '#2b579a', '#3a7d44', '#6a3d9a', '#c43e1c', '#14213d'];
const EASE = 'cubic-bezier(.2,.8,.2,1)';
const fmt = (d) => d.split('-').reverse().join('/');
const monthOf = (d) => `Tháng ${Number(d.slice(5, 7))}/${d.slice(0, 4)}`;

export default function ResultsWall() {
  const sessions = EXAM_SESSIONS;
  return (
    <section className="rf-sec" aria-labelledby="rf-heading">
      <div className="wrap rf-head">
        <h2 id="rf-heading">Cập nhật kết quả thi hàng tháng</h2>
        <p>Kết quả thi tại Trường ĐH Thủ Dầu Một. Chọn tệp bên dưới để đổi đợt thi hoặc bấm vào ảnh để xem rõ hơn.</p>
      </div>
      <div className="wrap">
        {sessions?.length ? <ResultsGallery sessions={sessions} /> : <div className="rf-photo-stage" aria-busy="true" />}
      </div>
    </section>
  );
}

function ResultsGallery({ sessions }) {
  const reduced = useReducedMotion();
  const list = useMemo(
    () => sessions.map((session, index) => ({ ...session, color: PALETTE[index % PALETTE.length] })).reverse(),
    [sessions],
  );
  const [requested, setRequested] = useState(null);
  const [selection, setSelection] = useState({ date: null, previous: null });
  const [view, setView] = useState(null);
  const tabs = useRef([]);
  const current = list.find((session) => session.date === selection.date) ?? list[0];
  const pending = list.find((session) => session.date === requested && requested !== current.date);

  const finishDeparture = () => {
    setSelection((state) => state.previous ? { ...state, previous: null } : state);
  };

  useEffect(() => {
    if (reduced && selection.previous) finishDeparture();
  }, [reduced, selection.previous]);

  useEffect(() => {
    if (!pending || selection.previous) return undefined;
    let active = true;
    const activate = () => {
      if (!active) return;
      active = false;
      setSelection({ date: pending.date, previous: reduced ? null : current });
    };
    const deadline = setTimeout(activate, 1600);
    prepareResultPhotos(pending).then(activate);
    return () => {
      active = false;
      clearTimeout(deadline);
    };
  }, [current, pending, reduced, selection.previous]);

  const moveTabFocus = (event, index) => {
    const positions = {
      ArrowLeft: (index - 1 + list.length) % list.length,
      ArrowRight: (index + 1) % list.length,
      Home: 0,
      End: list.length - 1,
    };
    if (event.altKey || event.ctrlKey || event.metaKey || !Object.hasOwn(positions, event.key)) return;
    event.preventDefault();
    tabs.current[positions[event.key]]?.focus();
  };

  const openPhoto = (index, trigger) => {
    const card = trigger?.matches('.rf-photo-flight__item') ? trigger : null;
    const rect = card?.getBoundingClientRect();
    const from = rect ? { x: rect.left, y: rect.top, w: rect.width, h: rect.height } : null;
    setView({ i: index, from, card, trigger, session: current });
  };

  const closeViewer = () => {
    view.trigger?.focus({ preventScroll: true });
    setView(null);
  };

  return (
    <>
      <div
        className="rf-gallery"
        id="rf-gallery"
        role="tabpanel"
        aria-busy={Boolean(pending)}
        aria-labelledby={`rf-tab-${current.date}`}
      >
        <div className="rf-gallery__head" aria-live="polite" aria-atomic="true">
          <h3>Đợt thi {fmt(current.date)}</h3>
          <span>{current.photos.length} ảnh</span>
        </div>
        <ResultPhotoRunway
          session={current}
          previous={selection.previous}
          onDeparture={finishDeparture}
          onOpen={openPhoto}
          reduced={reduced}
          suspended={Boolean(view)}
        />
      </div>

      <div className="rf-folder-list" role="tablist" aria-label="Chọn đợt thi">
        {list.map((session, index) => {
          const active = session.date === current.date;
          return (
            <button
              key={session.date}
              id={`rf-tab-${session.date}`}
              ref={(el) => { tabs.current[index] = el; }}
              className="rf-folder-tab"
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="rf-gallery"
              tabIndex={active ? 0 : -1}
              style={{ '--c': session.color }}
              data-pending={session === pending || undefined}
              onClick={() => setRequested(session.date)}
              onKeyDown={(event) => moveTabFocus(event, index)}
            >
              <span className="rf-folder-tab__icon" aria-hidden="true" />
              <strong>Đợt {fmt(session.date)}</strong>
              <small>{monthOf(session.date)} · {session.photos.length} ảnh</small>
            </button>
          );
        })}
      </div>

      {view && (
        <Viewer
          key={view.session.date}
          session={view.session}
          start={view}
          reduced={reduced}
          thumbRect={(index) => index === view.i && view.card?.isConnected ? view.card.getBoundingClientRect() : null}
          onClose={closeViewer}
        />
      )}
    </>
  );
}

// ---- Xem ảnh lớn: phóng từ ô ảnh, chuyển ảnh kiểu xấp thẻ ----
function Viewer({ session, start, reduced, thumbRect, onClose }) {
  const photos = session.photos;
  const [state, setState] = useState({ i: start.i, dir: 0, prev: null });
  const [leaving, setLeaving] = useState(false);
  const imgRef = useRef(null);
  const ghostRef = useRef(null);
  const swipe = useRef(null);
  const closeBtn = useRef(null);
  const stripRef = useRef(null);
  const { i, dir } = state;

  // Mở: khoá cuộn trang, ảnh phóng ra từ ô ảnh trong lưới
  useLayoutEffect(() => {
    closeBtn.current?.focus({ preventScroll: true });
    const html = document.documentElement;
    const old = html.style.overflow;
    html.style.overflow = 'hidden';
    const el = imgRef.current;
    if (!reduced && start.from && el?.animate) {
      const r = el.getBoundingClientRect();
      if (r.width && r.height) {
        el.animate(
          [
            { transform: `translate(${start.from.x - r.left}px, ${start.from.y - r.top}px) scale(${start.from.w / r.width}, ${start.from.h / r.height})` },
            { transform: 'none' },
          ],
          { duration: 560, easing: EASE },
        );
      }
    }
    return () => {
      html.style.overflow = old;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Chuyển ảnh: ảnh cũ văng ra như lật thẻ, ảnh mới trồi lên từ xấp
  useLayoutEffect(() => {
    const strip = stripRef.current;
    const th = strip?.children[i];
    if (strip && th) strip.scrollTo({ left: th.offsetLeft - strip.clientWidth / 2 + th.clientWidth / 2, behavior: reduced ? 'auto' : 'smooth' });
    if (!dir || reduced) return;
    imgRef.current?.animate(
      [
        { transform: `translateX(${dir * 80}px) rotate(${dir * 5}deg) scale(.9)`, opacity: 0, filter: 'blur(4px)' },
        { transform: 'none', opacity: 1, filter: 'blur(0)' },
      ],
      { duration: 540, easing: EASE },
    );
    const g = ghostRef.current;
    if (g && state.prev) {
      g.src = state.prev;
      g.animate(
        [
          { transform: 'none', opacity: 1 },
          { transform: `translate(${-dir * 60}%, -4%) rotate(${-dir * 16}deg) scale(.84)`, opacity: 0 },
        ],
        { duration: 540, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const goTo = (k, d) => setState((s) => ({ i: (k + photos.length) % photos.length, dir: d, prev: photos[s.i].src }));
  const go = (by) => goTo(i + by, by);

  const close = () => {
    if (leaving) return;
    const to = thumbRect(i);
    const el = imgRef.current;
    if (reduced || !to || !el?.animate) {
      onClose();
      return;
    }
    setLeaving(true);
    const r = el.getBoundingClientRect();
    el.animate(
      [
        { transform: 'none' },
        { transform: `translate(${to.left - r.left}px, ${to.top - r.top}px) scale(${to.width / r.width}, ${to.height / r.height})` },
      ],
      { duration: 440, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' },
    );
    setTimeout(onClose, 430);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const p = photos[i];
  return createPortal(
    <div className={`rf-view ${leaving ? 'is-leaving' : ''}`} role="dialog" aria-modal="true" aria-label={`Ảnh kết quả đợt ${fmt(session.date)}`} style={{ '--c': session.color }}>
      <button type="button" className="rf-view__bg" aria-label="Đóng" tabIndex={-1} onClick={close} />
      <div className="rf-view__top">
        <span>
          <b>Đợt {fmt(session.date)}</b> · Ảnh {i + 1} trong {photos.length}
        </span>
        <span className="rf-view__acts">
          <a href={p.full || p.src} target="_blank" rel="noopener noreferrer">Ảnh gốc ↗</a>
          <button ref={closeBtn} type="button" onClick={close} aria-label="Đóng">✕</button>
        </span>
      </div>
      <div
        className="rf-view__stage"
        onPointerDown={(e) => {
          swipe.current = e.clientX;
        }}
        onPointerUp={(e) => {
          if (swipe.current == null) return;
          const dx = e.clientX - swipe.current;
          swipe.current = null;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        }}
      >
        <img ref={ghostRef} className="rf-view__ghost" alt="" aria-hidden="true" referrerPolicy="no-referrer" />
        <img ref={imgRef} key={p.src} className="rf-view__img" src={p.src} alt={`Kết quả thi đợt ${fmt(session.date)}, ảnh ${i + 1}`} referrerPolicy="no-referrer" draggable="false" />
        <button type="button" className="rf-view__nav prev" onClick={() => go(-1)} aria-label="Ảnh trước">‹</button>
        <button type="button" className="rf-view__nav next" onClick={() => go(1)} aria-label="Ảnh sau">›</button>
      </div>
      <div className="rf-view__strip" ref={stripRef} role="group" aria-label="Chọn ảnh">
        {photos.map((ph, k) => (
          <button key={ph.src} type="button" aria-current={k === i} aria-label={`Ảnh ${k + 1}`} onClick={() => k !== i && goTo(k, k > i ? 1 : -1)}>
            <img src={ph.src} alt="" loading="lazy" referrerPolicy="no-referrer" />
          </button>
        ))}
      </div>
    </div>,
    document.body,
  );
}

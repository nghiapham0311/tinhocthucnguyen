import { useEffect, useMemo, useRef, useState } from 'react';
import { arrowKeyStep, useReducedMotion } from './shared.jsx';

// Các ảnh minh họa trong public/img/ket-qua-thi.
const EXAM_SESSIONS = [
  { date: '2026-09-12', count: 25 },
  { date: '2026-09-26', count: 10 },
  { date: '2026-10-10', count: 9 },
  { date: '2026-11-07', count: 24 },
].map(({ date, count }) => ({
  date,
  photos: Array.from({ length: count }, (_, i) => {
    const src = `/img/ket-qua-thi/${date}/${String(i + 1).padStart(2, '0')}.jpg`;
    return { src, full: src };
  }),
}));

const formatDate = (date) => date.split('-').reverse().join('/');
const monthKey = (date) => date.slice(0, 7);
const monthLabel = (key) => `Tháng ${Number(key.slice(5))}/${key.slice(0, 4)}`;

export { EXAM_SESSIONS };

export default function ExamResults() {
  const reduced = useReducedMotion();
  return <Viewer all={EXAM_SESSIONS} reduced={reduced} />;
}

function Viewer({ all, reduced }) {
  const months = useMemo(() => [...new Set(all.map((e) => monthKey(e.date)))], [all]);
  const latest = all[all.length - 1].date;
  const findSession = (date) => all.find((s) => s.date === date) || all[all.length - 1];

  const [month, setMonth] = useState(monthKey(latest));
  const [sel, setSel] = useState({ date: latest, index: 0, dir: 0 });
  // Ảnh đang hiển thị (chỉ đổi sau khi ảnh mới đã tải xong, như bản gốc).
  const [shown, setShown] = useState(() => ({ ...sel, src: findSession(latest).photos[0].src, previous: null, n: 0 }));
  const [autoplay, setAutoplay] = useState(true);
  const [onscreen, setOnscreen] = useState(false);
  const [pageVisible, setPageVisible] = useState(() => !document.hidden);
  const stageRef = useRef(null);
  const imgRef = useRef(null);
  const startX = useRef(null);
  const suppressClick = useRef(false);

  const exam = findSession(sel.date);
  const sessions = all.filter((e) => monthKey(e.date) === month);

  useEffect(() => {
    const onVisibilityChange = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibilityChange);
    const observer = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => setOnscreen(entry.isIntersecting), { threshold: .35 })
      : null;
    if (observer) observer.observe(stageRef.current);
    else setOnscreen(true);
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const nextPath = exam.photos[sel.index]?.src;
  useEffect(() => {
    if (!nextPath) return undefined;
    let cancelled = false;
    const commit = () => {
      if (cancelled) return;
      setShown((current) => current.date === sel.date && current.index === sel.index
        ? current
        : { ...sel, src: nextPath, previous: current.src === nextPath ? null : current.src, n: current.n + 1 });
    };
    if (imgRef.current?.getAttribute('src') === nextPath) {
      commit();
    } else {
      const incoming = new Image();
      incoming.referrerPolicy = 'no-referrer';
      incoming.src = nextPath;
      incoming.decode().catch(() => {}).then(commit);
    }
    return () => { cancelled = true; };
  }, [nextPath, sel]);

  const running = !reduced && autoplay && onscreen && pageVisible && exam.photos.length > 1;
  useEffect(() => {
    if (!running || shown.date !== sel.date || shown.index !== sel.index) return undefined;
    const timer = setTimeout(() => {
      setSel({ date: sel.date, index: (sel.index + 1) % exam.photos.length, dir: 1 });
    }, 5000);
    return () => clearTimeout(timer);
  }, [running, sel, shown, exam.photos.length]);

  const selectExam = (date) => setSel({ date, index: 0, dir: 0 });

  const chooseMonth = (key) => {
    if (key === month) return;
    setMonth(key);
    selectExam(all.find((e) => monthKey(e.date) === key).date);
  };

  const move = (step) =>
    setSel((s) => {
      const total = findSession(s.date).photos.length;
      return { date: s.date, index: (s.index + step + total) % total, dir: step };
    });

  const shownPhoto = findSession(shown.date).photos[shown.index] || findSession(shown.date).photos[0];
  const shownCount = findSession(shown.date).photos.length;

  return (
    <div className="results-library">
      <div className="results-folders" role="group" aria-label="Chọn tháng thi">
        {months.map((key) => (
          <button key={key} className="result-folder" type="button" aria-pressed={String(key === month)} onClick={() => chooseMonth(key)}>
            <span className="folder-art" aria-hidden="true" />
            {monthLabel(key)}
          </button>
        ))}
      </div>
      <div className="result-viewer">
        <div className="result-viewer-head">
          <h3 id="result-date">Đợt thi ngày {formatDate(exam.date)}</h3>
          <label className="result-choose-date" hidden={sessions.length < 2}>
            Đợt thi{' '}
            <select aria-label="Chọn ngày thi" value={sel.date} onChange={(e) => selectExam(e.target.value)}>
              {sessions.map((s) => (
                <option key={s.date} value={s.date}>
                  {formatDate(s.date)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="result-stage" ref={stageRef}>
          <button className="media-step" type="button" aria-label="Ảnh kết quả trước" onClick={() => move(-1)} disabled={exam.photos.length < 2}>
            ‹
          </button>
          <button
            className="result-photo"
            type="button"
            aria-label="Lật sang ảnh kết quả tiếp theo"
            onClick={(event) => {
              if (!suppressClick.current || event.detail === 0) move(1);
              suppressClick.current = false;
            }}
            onKeyDown={(e) => arrowKeyStep(e, move)}
            onPointerDown={(event) => {
              suppressClick.current = false;
              if (event.pointerType === 'touch') startX.current = event.clientX;
            }}
            onPointerCancel={() => {
              startX.current = null;
            }}
            onPointerUp={(event) => {
              if (startX.current === null) return;
              const distance = event.clientX - startX.current;
              startX.current = null;
              if (Math.abs(distance) < 35) return;
              suppressClick.current = true;
              move(distance < 0 ? 1 : -1);
            }}
          >
            {!reduced && shown.previous && (
              <img key={`out-${shown.n}`} className="result-photo__out" src={shown.previous} alt="" aria-hidden="true"
                referrerPolicy="no-referrer" draggable={false} />
            )}
            <img
              key={shown.n}
              ref={imgRef}
              className={!reduced && shown.previous ? 'result-photo__in' : undefined}
              style={{ '--result-slide': `${shown.dir * 10}px` }}
              src={shown.src}
              alt={`Ảnh kết quả thi ngày ${formatDate(shown.date)}, ảnh ${shown.index + 1}`}
              loading="lazy"
              referrerPolicy="no-referrer"
              draggable={false}
            />
          </button>
          <button className="media-step" type="button" aria-label="Ảnh kết quả tiếp theo" onClick={() => move(1)} disabled={exam.photos.length < 2}>
            ›
          </button>
        </div>
        <div className="media-toolbar result-toolbar">
          <span className="result-count" aria-live={running ? 'off' : 'polite'}>
            Ảnh {shown.index + 1} / {shownCount}
          </span>
          {!reduced && exam.photos.length > 1 && (
            <button className="result-toggle" type="button" onClick={() => setAutoplay((value) => !value)}>
              {autoplay ? 'Tạm dừng' : 'Tự chuyển'}
            </button>
          )}
          <a className="result-open" href={shownPhoto.full} target="_blank" rel="noopener noreferrer">
            Mở ảnh lớn
          </a>
        </div>
      </div>
    </div>
  );
}

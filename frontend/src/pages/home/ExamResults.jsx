import { useEffect, useMemo, useRef, useState } from 'react';
import { useExamPhotos } from '../../images.js';
import { arrowKeyStep, useReducedMotion } from './shared.jsx';

// Ảnh kết quả thi lấy từ Google Drive (thư mục ket-qua-thi/<yyyy-mm-dd>/, xem src/images.js).
// Drive chưa có / chưa tải được → dùng thẻ thay thế trong public/img/ket-qua-thi/.
const FALLBACK = [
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

export default function ExamResults() {
  const reduced = useReducedMotion();
  const { exams: driveExams, loading } = useExamPhotos();
  const all = driveExams.length ? driveExams : loading ? null : FALLBACK;
  if (!all) return <div className="results-library" aria-busy="true" />;
  return <Viewer key={all === FALLBACK ? 'local' : 'drive'} all={all} reduced={reduced} />;
}

function Viewer({ all, reduced }) {
  const months = useMemo(() => [...new Set(all.map((e) => monthKey(e.date)))], [all]);
  const latest = all[all.length - 1].date;
  const findSession = (date) => all.find((s) => s.date === date) || all[all.length - 1];
  const pathFor = (date, index) => findSession(date).photos[index]?.src;

  const [month, setMonth] = useState(monthKey(latest));
  const [sel, setSel] = useState({ date: latest, index: 0, dir: 0 });
  // Ảnh đang hiển thị (chỉ đổi sau khi ảnh mới đã tải xong, như bản gốc).
  const [shown, setShown] = useState({ date: latest, index: 0, dir: 0, n: 0 });
  const imgRef = useRef(null);
  const turnRef = useRef(null);
  const startX = useRef(null);
  const suppressClick = useRef(false);

  const exam = findSession(sel.date);
  const sessions = all.filter((e) => monthKey(e.date) === month);

  useEffect(() => {
    let cancelled = false;
    const path = pathFor(sel.date, sel.index);
    const commit = () => {
      if (!cancelled) setShown((s) => ({ date: sel.date, index: sel.index, dir: sel.dir, n: s.n + 1 }));
    };
    if (imgRef.current?.getAttribute('src') === path) {
      commit();
    } else {
      const incoming = new Image();
      incoming.referrerPolicy = 'no-referrer';
      incoming.src = path;
      incoming.decode().catch(() => {}).then(commit);
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel]);

  // Hiệu ứng lật trang khi chuyển ảnh.
  useEffect(() => {
    turnRef.current?.cancel();
    if (reduced || !shown.dir || !imgRef.current?.animate) return;
    const d = shown.dir;
    turnRef.current = imgRef.current.animate(
      [
        { transform: `perspective(850px) rotateY(${d * 32}deg) translateX(${d * 24}px)`, opacity: 0.38 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 420, easing: 'cubic-bezier(.2,.72,.23,1)' },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown.n]);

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
  const shownPath = shownPhoto.src;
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
          <img
            ref={imgRef}
            src={shownPath}
            alt={`Ảnh kết quả thi ngày ${formatDate(shown.date)}, ảnh ${shown.index + 1}`}
            loading="lazy"
            referrerPolicy="no-referrer"
            draggable={false}
          />
        </button>
        <div className="media-toolbar">
          <button className="media-step" type="button" aria-label="Ảnh kết quả trước" onClick={() => move(-1)}>
            ‹
          </button>
          <span className="result-count" role="status">
            Ảnh {shown.index + 1} / {shownCount}
          </span>
          <button className="media-step" type="button" aria-label="Ảnh kết quả tiếp theo" onClick={() => move(1)}>
            ›
          </button>
        </div>
        <a className="result-open" href={shownPhoto.full} target="_blank" rel="noopener noreferrer">
          Mở ảnh lớn
        </a>
      </div>
    </div>
  );
}

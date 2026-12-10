import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { CONTACT, ROUTES } from '../data.js';

// Tài liệu học tập của một khóa (basic | advanced | office), lấy từ GET /api/learning/{code}.
// Giữ cách dùng của bản demo: bấm "Mở tệp học" → tải lần đầu, hiện tài liệu; bấm lại → "Đóng tệp học".
export default function CourseMaterials({
  code,
  intro = 'Tài liệu dành cho học viên đã được cấp quyền khóa này.',
  openLabel = 'Mở tệp học',
  closeLabel = 'Đóng tệp học',
  className = 'learning-tool',
  children,
}) {
  const { status, me, setMe } = useAuth();
  const location = useLocation();
  const rootRef = useRef(null);
  const materialId = useId();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  // notice: { kind: 'login' } | { kind: 'denied', detail, code } | { kind: 'error', detail }
  const [notice, setNotice] = useState(null);
  const version = useRef(0);

  // Đăng xuất hoặc đổi tài khoản → bỏ tài liệu đã tải.
  const userId = status === 'in' ? (me?.id ?? me?.email ?? 'me') : null;
  const prevUser = useRef(userId);
  useEffect(() => {
    const prev = prevUser.current;
    prevUser.current = userId;
    if (prev === userId || prev === null) {
      // Vừa đăng nhập: chỉ xóa lời nhắc "cần đăng nhập".
      if (userId !== null) setNotice((n) => (n?.kind === 'login' ? null : n));
      return;
    }
    version.current++;
    setData(null);
    setOpen(false);
    setLoading(false);
    setNotice(null);
  }, [userId]);

  const toggle = async () => {
    if (loading) return;
    if (open) {
      setOpen(false);
      setNotice(null);
      return;
    }
    setNotice(null);
    if (status === 'out') {
      setNotice({ kind: 'login' });
      return;
    }
    if (data) {
      setOpen(true);
      return;
    }
    const v = ++version.current;
    setLoading(true);
    try {
      const res = await api(`/api/learning/${encodeURIComponent(code)}`);
      if (v !== version.current) return;
      setData(res);
      setOpen(true);
    } catch (err) {
      if (v !== version.current) return;
      if (err.status === 401) {
        setNotice({ kind: 'login' });
        if (status === 'in') setMe(null);
      } else if (err.status === 403) {
        setNotice({ kind: 'denied', detail: err.detail, code: err.code });
      } else if (err.status === 404) {
        setNotice({ kind: 'error', detail: 'Khóa học này chưa có tài liệu.' });
      } else {
        setNotice({ kind: 'error', detail: err.detail });
      }
    } finally {
      if (v === version.current) setLoading(false);
    }
  };

  const sectionId = rootRef.current?.closest('section[id]')?.id;
  const next = location.pathname + (sectionId ? `#${sectionId}` : location.hash);

  return (
    <div ref={rootRef} className={className} data-course={code}>
      {intro && <p className="tool-intro">{intro}</p>}
      <div className="tool-actions">
        {children}
        <button
          type="button"
          className="course-open"
          onClick={toggle}
          disabled={loading}
          aria-busy={loading}
          aria-expanded={open}
          aria-controls={materialId}
        >
          {loading ? 'Đang mở…' : open ? closeLabel : openLabel}
        </button>
      </div>
      <div className="tool-result" role="status" data-tone={notice && notice.kind !== 'login' ? 'error' : undefined}>
        {notice && <Notice notice={notice} next={next} />}
      </div>
      <div className="course-material" id={materialId}>
        {open && data && <MaterialList code={code} materials={data.materials} />}
      </div>
    </div>
  );
}

export function Notice({ notice, next }) {
  if (notice.kind === 'login') {
    return (
      <>
        Cần đăng nhập học viên để mở tài liệu.{' '}
        <Link to={`${ROUTES.student}?next=${encodeURIComponent(next)}`}>Đăng nhập học viên</Link>
      </>
    );
  }
  if (notice.kind === 'denied') {
    return (
      <>
        {notice.detail}
        {notice.code === 'unverified' && <ResendVerification />}
        {(notice.code === 'not_enrolled' || notice.code === 'expired') && (
          <>
            {' '}
            <a href={CONTACT.zaloHref} target="_blank" rel="noopener noreferrer">
              Nhắn Zalo {CONTACT.phone}
            </a>
          </>
        )}
      </>
    );
  }
  return notice.detail;
}

function ResendVerification() {
  const { setMe } = useAuth();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const resend = async () => {
    if (busy) return;
    setBusy(true);
    setMsg('');
    try {
      await api('/api/auth/resend-verification', { method: 'POST', body: {} });
      setMsg('Đã gửi lại email xác nhận. Anh chị kiểm tra cả mục Spam nhé.');
    } catch (err) {
      if (err.status === 401) setMe(null);
      else setMsg(err.detail);
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="material-resend">
      <button type="button" className="material-btn material-btn--small" onClick={resend} disabled={busy} aria-busy={busy}>
        {busy ? 'Đang gửi…' : 'Gửi lại email xác nhận'}
      </button>
      {msg && <span className="material-resend__msg">{msg}</span>}
    </span>
  );
}

// ===== Danh sách tài liệu =====

const RESOURCE_KINDS = ['page', 'file', 'link'];
const EXERCISE_KINDS = ['quiz', 'practice'];

export function MaterialList({ code, materials }) {
  const list = Array.isArray(materials) ? materials : [];
  const resources = list.filter((m) => RESOURCE_KINDS.includes(m.kind) && m.url);
  const exercises = list.filter((m) => EXERCISE_KINDS.includes(m.kind) && m.body);
  const embeds = list.filter((m) => m.kind === 'embed' && m.url);

  if (!resources.length && !exercises.length && !embeds.length) {
    return <p className="material-empty">Khóa này chưa có tài liệu. Thầy sẽ cập nhật sớm.</p>;
  }

  // Giữ đúng thứ tự admin sắp xếp; các tệp/liên kết liền nhau gom vào một danh sách.
  const blocks = [];
  for (const m of list) {
    if (resources.includes(m)) {
      const last = blocks[blocks.length - 1];
      if (last?.type === 'links') last.items.push(m);
      else blocks.push({ type: 'links', key: `links-${m.id}`, items: [m] });
    } else if (exercises.includes(m)) {
      blocks.push({ type: 'exercise', key: m.id, item: m });
    } else if (embeds.includes(m)) {
      blocks.push({ type: 'embed', key: m.id, item: m });
    }
  }

  return (
    <>
      {blocks.map((b) =>
        b.type === 'links' ? (
          <ul key={b.key} className="material-links">
            {b.items.map((m) => (
              <li key={m.id}>
                <Resource material={m} />
                {m.description && <p className="material-desc">{m.description}</p>}
              </li>
            ))}
          </ul>
        ) : b.type === 'embed' ? (
          <Embed key={b.key} material={b.item} />
        ) : b.item.kind === 'quiz' ? (
          <Quiz key={b.key} material={b.item} />
        ) : (
          <Practice key={b.key} material={b.item} />
        )
      )}
      {exercises.length > 0 && (
        <p className="material-export">
          <a href={`/api/learning/${encodeURIComponent(code)}/export.txt`} download>
            Tải bài tập (.txt)
          </a>
        </p>
      )}
    </>
  );
}

// Trang nhúng (Google Sites / Docs / YouTube). Máy chủ chỉ cho phép các địa chỉ https của các dịch vụ này.
function Embed({ material: m }) {
  return (
    <section className="material-embed" aria-label={m.title}>
      <div className="material-embed__head">
        <h4 className="no-display">{m.title}</h4>
        <a href={m.url} target="_blank" rel="noopener noreferrer">
          Mở trong tab mới<span className="sr-only"> (mở tab mới)</span>
        </a>
      </div>
      {m.description && <p className="material-desc">{m.description}</p>}
      <iframe
        className="material-embed__frame"
        src={m.url}
        title={m.title}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allow="fullscreen; clipboard-write"
        allowFullScreen
      />
    </section>
  );
}

function formatSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

function Resource({ material: m }) {
  if (m.kind === 'page') {
    return (
      <a className="material-btn" href={m.url} target="_blank" rel="noopener">
        Mở {m.title}
        <span className="sr-only"> (mở tab mới)</span>
      </a>
    );
  }
  if (m.kind === 'file') {
    const size = formatSize(m.file_size);
    return (
      <>
        <a href={m.url} download={m.file_name || true}>
          {m.title}
        </a>
        {size && <span className="material-size"> ({size})</span>}
      </>
    );
  }
  return (
    <a href={m.url} target="_blank" rel="noopener noreferrer">
      {m.title}
      <span className="sr-only"> (mở tab mới)</span>
    </a>
  );
}

function Guide({ lines, title }) {
  if (!Array.isArray(lines) || !lines.length) return null;
  return (
    <details className="learning-guide">
      <summary>{title}</summary>
      <ol>
        {lines.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ol>
    </details>
  );
}

// ===== Trắc nghiệm (chép initQuiz của bản demo) =====

function Quiz({ material: m }) {
  const name = useId();
  const questions = Array.isArray(m.body.questions) ? m.body.questions : [];
  const [answers, setAnswers] = useState({});
  const [graded, setGraded] = useState(false);

  const score = questions.reduce((s, q, i) => s + (answers[i] === q.answer ? 1 : 0), 0);

  return (
    <div className="material-item">
      <form
        className="learning-quiz"
        onSubmit={(e) => {
          e.preventDefault();
          setGraded(true);
        }}
        onReset={() => {
          setAnswers({});
          setGraded(false);
        }}
      >
        <h4>{m.title}</h4>
        {m.description && <p className="tool-intro">{m.description}</p>}
        <div className="quiz-questions">
          {questions.map((q, i) => {
            const correct = answers[i] === q.answer;
            return (
              <fieldset key={i} data-mark={graded ? (correct ? 'correct' : 'incorrect') : undefined}>
                <legend>
                  {i + 1}. {q.q}
                </legend>
                {q.options.map((opt, j) => (
                  <label key={j}>
                    <input
                      type="radio"
                      name={`${name}-${i}`}
                      value={j}
                      required
                      checked={answers[i] === j}
                      onChange={() => {
                        setAnswers((prev) => ({ ...prev, [i]: j }));
                        setGraded(false);
                      }}
                    />
                    {opt}
                  </label>
                ))}
                <p className="quiz-feedback">
                  {graded ? (correct ? 'Đúng.' : `Đáp án đúng là ${q.options[q.answer]}.`) : ''}
                </p>
              </fieldset>
            );
          })}
        </div>
        <div className="tool-actions">
          <button type="submit">Chấm bài</button>
          <button type="reset">Làm lại</button>
        </div>
        <p className="tool-result" role="status">
          {graded ? `Đúng ${score} / ${questions.length} câu.` : ''}
        </p>
      </form>
      <Guide lines={m.body.guide} title="Bài thực hành Word" />
    </div>
  );
}

// ===== Bài tính trên bảng chi tiêu (chép initOffice của bản demo) =====

function parseAmount(value) {
  const text = value.trim();
  if (/^\d+$/.test(text)) return Number(text);
  if (/^\d{1,3}([., ])\d{3}(?:\1\d{3})*$/.test(text)) return Number(text.replace(/[., ]/g, ''));
  return NaN;
}

const amountFmt = new Intl.NumberFormat('vi-VN');

const PRACTICE_FIELDS = [
  { name: 'total', label: 'Tổng chi', fn: 'SUM' },
  { name: 'average', label: 'Chi trung bình', fn: 'AVERAGE' },
  { name: 'maximum', label: 'Khoản chi cao nhất', fn: 'MAX' },
];
const EMPTY_PRACTICE = { total: '', average: '', maximum: '' };

function Practice({ material: m }) {
  const rows = Array.isArray(m.body.rows) ? m.body.rows : [];
  const amounts = rows.map((r) => Number(r.amount));
  const total = amounts.reduce((s, a) => s + a, 0);
  const expected = {
    total,
    average: amounts.length ? total / amounts.length : NaN,
    maximum: amounts.length ? Math.max(...amounts) : NaN,
  };
  const [values, setValues] = useState(EMPTY_PRACTICE);
  const [marks, setMarks] = useState(null); // { total: bool, … } sau khi chấm

  const score = marks ? PRACTICE_FIELDS.filter((f) => marks[f.name]).length : 0;

  return (
    <div className="material-item">
      <form
        className="office-practice"
        onSubmit={(e) => {
          e.preventDefault();
          setMarks(Object.fromEntries(PRACTICE_FIELDS.map((f) => [f.name, parseAmount(values[f.name]) === expected[f.name]])));
        }}
        onReset={() => {
          setValues(EMPTY_PRACTICE);
          setMarks(null);
        }}
      >
        <h4>{m.body.title || m.title}</h4>
        {m.description && <p className="tool-intro">{m.description}</p>}
        {m.body.instructions && <p className="tool-intro">{m.body.instructions}</p>}
        <div className="material-table">
          <table>
            <thead>
              <tr>
                <th scope="col">Ô Excel</th>
                <th scope="col">Khoản chi</th>
                <th scope="col">Số tiền (đồng)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <th scope="row">{r.cell}</th>
                  <td>{r.name}</td>
                  <td>{amountFmt.format(r.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="office-answers">
          {PRACTICE_FIELDS.map((f) => {
            const mark = marks ? (marks[f.name] ? 'correct' : 'incorrect') : undefined;
            return (
              <label key={f.name}>
                <span>
                  {f.label} (<code>{f.fn}</code>)
                </span>
                <input
                  name={f.name}
                  type="text"
                  inputMode="numeric"
                  required
                  autoComplete="off"
                  placeholder="Nhập số tiền"
                  value={values[f.name]}
                  data-mark={mark}
                  aria-invalid={marks ? String(!marks[f.name]) : undefined}
                  onChange={(e) => {
                    const v = e.target.value;
                    setValues((prev) => ({ ...prev, [f.name]: v }));
                    setMarks(null);
                  }}
                />
              </label>
            );
          })}
        </div>
        <div className="tool-actions">
          <button type="submit">Kiểm tra kết quả</button>
          <button type="reset">Làm lại</button>
        </div>
        <p className="tool-result" role="status">
          {marks
            ? `Đúng ${score} / ${PRACTICE_FIELDS.length} kết quả.` +
              (score === PRACTICE_FIELDS.length ? '' : ' Các ô cần xem lại được đánh dấu.')
            : ''}
        </p>
      </form>
      <Guide lines={m.body.guide} title="Thực hành thêm trên bảng chi tiêu" />
    </div>
  );
}

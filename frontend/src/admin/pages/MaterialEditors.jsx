// Các form soạn tài liệu học tập: trắc nghiệm, bài thực hành Excel, liên kết, tải tệp lên, thay tệp.
// Kiểm tra phía trình duyệt bám theo giới hạn của máy chủ (máy chủ vẫn là nơi quyết định).
import { useId, useRef, useState } from 'react';
import { adminApi, adminUpload, errText } from '../adminApi.js';
import { Btn, useToast } from '../ui.jsx';

export const MAX_UPLOAD = 50 * 1024 * 1024;
export const FILE_EXTS = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'rar', 'txt', 'png', 'jpg', 'jpeg'];
export const PAGE_EXTS = ['html'];

let keySeq = 0;
const nextKey = () => `k${++keySeq}`;

export function fmtSize(bytes) {
  if (typeof bytes !== 'number' || bytes < 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} KB`;
  return `${(bytes / 1024 / 1024).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} MB`;
}

const extOf = (name) => {
  const m = /\.([^.]+)$/.exec(String(name || ''));
  return m ? m[1].toLowerCase() : '';
};

export function checkUploadFile(file, kind) {
  if (!file) return 'Chọn tệp cần tải lên.';
  const allowed = kind === 'page' ? PAGE_EXTS : FILE_EXTS;
  if (!allowed.includes(extOf(file.name))) {
    return kind === 'page' ? 'Trang tài liệu chỉ nhận tệp .html.' : `Định dạng chưa hỗ trợ. Cho phép: ${FILE_EXTS.join(', ')}.`;
  }
  if (file.size > MAX_UPLOAD) return `Tệp ${fmtSize(file.size)} vượt quá giới hạn 50 MB.`;
  if (file.size === 0) return 'Tệp rỗng.';
  return null;
}

const linesOf = (text) =>
  String(text || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

function checkGuide(lines) {
  if (lines.length > 50) return `Hướng dẫn tối đa 50 dòng (đang có ${lines.length}).`;
  const i = lines.findIndex((l) => l.length > 500);
  if (i >= 0) return `Dòng hướng dẫn số ${i + 1} dài quá 500 ký tự.`;
  return null;
}

function checkTitle(v) {
  const n = v.trim().length;
  if (!n) return 'Nhập tiêu đề.';
  if (n > 200) return 'Tiêu đề tối đa 200 ký tự.';
  return null;
}

// Tên trường lỗi từ máy chủ → trường trên form (chỉ các trường cấp trên cùng)
function serverFieldErrors(err) {
  const f = String(err?.field || '').split(/[.[]/)[0];
  return ['title', 'description', 'url', 'file', 'kind'].includes(f) ? { [f]: errText(err) } : {};
}

// ===== Ô nhập dùng chung =====
function Input({ label, error, hint, className = 'auth-field', ...input }) {
  const id = useId();
  const describedBy = [error ? `${id}-e` : '', hint ? `${id}-h` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      {error && (
        <p id={`${id}-e`} className="auth-field__error">
          {error}
        </p>
      )}
      {hint && (
        <p id={`${id}-h`} className="auth-field__hint">
          {hint}
        </p>
      )}
    </div>
  );
}

function Area({ label, error, hint, rows = 3, ...input }) {
  const id = useId();
  const describedBy = [error ? `${id}-e` : '', hint ? `${id}-h` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={rows} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      {error && (
        <p id={`${id}-e`} className="auth-field__error">
          {error}
        </p>
      )}
      {hint && (
        <p id={`${id}-h`} className="auth-field__hint">
          {hint}
        </p>
      )}
    </div>
  );
}

function FormError({ text, boxRef }) {
  return (
    <p className="auth-msg auth-msg--error" role="alert" tabIndex={-1} ref={boxRef}>
      {text || ''}
    </p>
  );
}

function PublishedCheck({ checked, onChange, disabled }) {
  return (
    <label className="adm-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
      <span>Hiện ngay cho học viên</span>
    </label>
  );
}

// Phần chung: tiêu đề + mô tả + lưu/hủy; gọi API tạo hoặc sửa
function useSave({ courseCode, material, onSaved, onClose }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [errors, setErrors] = useState({});
  const errRef = useRef(null);

  const showErrors = (errs, general) => {
    setErrors(errs);
    setFormError(general);
    requestAnimationFrame(() => {
      const box = errRef.current?.closest('form');
      const first = box?.querySelector('[aria-invalid="true"]');
      if (first) first.focus();
      else errRef.current?.focus();
    });
  };

  // payload: {title, description, body?, url?, published?}; kind dùng khi tạo mới
  const save = async (kind, payload, okText) => {
    if (busy) return;
    setBusy(true);
    setFormError('');
    setErrors({});
    try {
      let row;
      if (material) {
        const { published: _p, ...patch } = payload;
        row = await adminApi(`/materials/${material.id}`, { method: 'PATCH', body: patch });
      } else {
        const body = { kind, ...payload };
        if (!body.description) delete body.description;
        row = await adminApi(`/courses/${encodeURIComponent(courseCode)}/materials`, { method: 'POST', body });
      }
      toast(okText || (material ? 'Đã lưu tài liệu.' : 'Đã thêm tài liệu.'));
      onSaved(row, !material);
      onClose();
    } catch (err) {
      if (err.status === 401) return;
      showErrors(serverFieldErrors(err), errText(err));
    } finally {
      setBusy(false);
    }
  };

  return { busy, formError, errors, errRef, save, showErrors };
}

function Actions({ busy, onClose, label }) {
  return (
    <div className="adm-dialog__actions">
      <Btn variant="ghost" onClick={onClose} disabled={busy}>
        Hủy
      </Btn>
      <Btn type="submit" busy={busy} busyText="Đang lưu…">
        {label}
      </Btn>
    </div>
  );
}

// ===== Trắc nghiệm =====
const toQuestions = (body) =>
  (Array.isArray(body?.questions) && body.questions.length ? body.questions : [{ q: '', options: ['', ''], answer: 0 }]).map((q) => ({
    key: nextKey(),
    q: q.q || '',
    options: Array.isArray(q.options) && q.options.length >= 2 ? [...q.options] : ['', ''],
    answer: Number.isInteger(q.answer) ? q.answer : 0,
  }));

function checkQuestions(questions) {
  const errs = {};
  if (questions.length < 1) return { errs, general: 'Cần ít nhất 1 câu hỏi.' };
  if (questions.length > 200) return { errs, general: 'Tối đa 200 câu hỏi.' };
  questions.forEach((q, i) => {
    const t = q.q.trim().length;
    const msgs = [];
    if (!t) msgs.push('Nhập nội dung câu hỏi.');
    else if (t > 1000) msgs.push('Câu hỏi tối đa 1000 ký tự.');
    if (q.options.length < 2 || q.options.length > 6) msgs.push('Cần từ 2 đến 6 phương án.');
    q.options.forEach((o, j) => {
      const n = o.trim().length;
      if (!n) msgs.push(`Phương án ${String.fromCharCode(65 + j)} đang trống.`);
      else if (n > 300) msgs.push(`Phương án ${String.fromCharCode(65 + j)} quá 300 ký tự.`);
    });
    if (!(q.answer >= 0 && q.answer < q.options.length)) msgs.push('Chọn một đáp án đúng.');
    if (msgs.length) errs[i] = msgs.join(' ');
  });
  return { errs, general: Object.keys(errs).length ? `Có ${Object.keys(errs).length} câu hỏi cần sửa.` : '' };
}

function QuestionCard({ q, index, total, error, onChange, onMove, onRemove, disabled }) {
  const id = useId();
  const set = (patch) => onChange({ ...q, ...patch });
  const setOpt = (j, v) => set({ options: q.options.map((o, k) => (k === j ? v : o)) });
  const removeOpt = (j) => {
    const options = q.options.filter((_, k) => k !== j);
    let answer = q.answer;
    if (answer === j) answer = 0;
    else if (answer > j) answer -= 1;
    set({ options, answer });
  };
  return (
    <fieldset className={error ? 'adm-qcard is-invalid' : 'adm-qcard'} disabled={disabled}>
      <legend className="adm-qcard__legend">Câu {index + 1}</legend>
      <div className="adm-qcard__tools">
        <button type="button" className="adm-iconbtn" onClick={() => onMove(-1)} disabled={index === 0} aria-label={`Đưa câu ${index + 1} lên`}>
          ↑
        </button>
        <button type="button" className="adm-iconbtn" onClick={() => onMove(1)} disabled={index === total - 1} aria-label={`Đưa câu ${index + 1} xuống`}>
          ↓
        </button>
        <button type="button" className="adm-linkbtn adm-linkbtn--danger" onClick={onRemove} disabled={total <= 1}>
          Xóa câu
        </button>
      </div>
      <div className="auth-field">
        <label htmlFor={`${id}-q`}>Nội dung câu hỏi</label>
        <textarea
          id={`${id}-q`}
          rows={2}
          value={q.q}
          maxLength={1000}
          aria-invalid={error && !q.q.trim() ? true : undefined}
          onChange={(e) => set({ q: e.target.value })}
        />
      </div>
      <div className="adm-opts" role="radiogroup" aria-label={`Phương án câu ${index + 1} — chọn đáp án đúng`}>
        {q.options.map((o, j) => {
          const letter = String.fromCharCode(65 + j);
          return (
            <div key={j} className={q.answer === j ? 'adm-opt is-correct' : 'adm-opt'}>
              <label className="adm-opt__radio" title="Đáp án đúng">
                <input type="radio" name={`${id}-ans`} checked={q.answer === j} onChange={() => set({ answer: j })} />
                <span className="sr-only">Phương án {letter} là đáp án đúng</span>
                <span aria-hidden="true">{letter}</span>
              </label>
              <input
                type="text"
                className="adm-opt__input"
                value={o}
                maxLength={300}
                aria-label={`Phương án ${letter}`}
                aria-invalid={error && !o.trim() ? true : undefined}
                onChange={(e) => setOpt(j, e.target.value)}
              />
              <button type="button" className="adm-iconbtn" onClick={() => removeOpt(j)} disabled={q.options.length <= 2} aria-label={`Xóa phương án ${letter}`}>
                ×
              </button>
            </div>
          );
        })}
      </div>
      <div className="adm-qcard__foot">
        <button type="button" className="adm-linkbtn" onClick={() => set({ options: [...q.options, ''] })} disabled={q.options.length >= 6}>
          + Thêm phương án
        </button>
        <span className="adm-hint">Chấm tròn = đáp án đúng · 2–6 phương án</span>
      </div>
      {error && <p className="auth-field__error">{error}</p>}
    </fieldset>
  );
}

export function QuizEditor({ courseCode, material, onSaved, onClose }) {
  const [title, setTitle] = useState(material?.title || '');
  const [description, setDescription] = useState(material?.description || '');
  const [published, setPublished] = useState(true);
  const [questions, setQuestions] = useState(() => toQuestions(material?.body));
  const [guide, setGuide] = useState(() => (material?.body?.guide || []).join('\n'));
  const [qErrors, setQErrors] = useState({});
  const listEnd = useRef(null);
  const { busy, formError, errors, errRef, save, showErrors } = useSave({ courseCode, material, onSaved, onClose });

  const update = (i, q) => setQuestions((prev) => prev.map((x, k) => (k === i ? q : x)));
  const move = (i, d) =>
    setQuestions((prev) => {
      const j = i + d;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const remove = (i) => setQuestions((prev) => prev.filter((_, k) => k !== i));
  const add = () => {
    setQuestions((prev) => [...prev, { key: nextKey(), q: '', options: ['', '', '', ''], answer: 0 }]);
    requestAnimationFrame(() => {
      const cards = listEnd.current?.parentElement?.querySelectorAll('.adm-qcard textarea');
      cards?.[cards.length - 1]?.focus();
    });
  };

  const onSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    const t = checkTitle(title);
    if (t) errs.title = t;
    const lines = linesOf(guide);
    const g = checkGuide(lines);
    if (g) errs.guide = g;
    const qc = checkQuestions(questions);
    setQErrors(qc.errs);
    if (Object.keys(errs).length || qc.general) {
      showErrors(errs, qc.general || 'Kiểm tra lại các ô được đánh dấu.');
      return;
    }
    const body = {
      questions: questions.map((q) => ({ q: q.q.trim(), options: q.options.map((o) => o.trim()), answer: q.answer })),
      guide: lines,
    };
    save('quiz', { title: title.trim(), description: description.trim() || null, body, published });
  };

  return (
    <form className="adm-form" onSubmit={onSubmit} noValidate>
      <FormError text={formError} boxRef={errRef} />
      <Input label="Tiêu đề" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} maxLength={200} data-autofocus />
      <Area label="Mô tả (không bắt buộc)" value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description} rows={2} />

      <div className="adm-qlist">
        <p className="adm-qlist__head">
          <strong>Câu hỏi</strong> <span className="adm-muted">({questions.length}/200)</span>
        </p>
        {questions.map((q, i) => (
          <QuestionCard
            key={q.key}
            q={q}
            index={i}
            total={questions.length}
            error={qErrors[i]}
            disabled={busy}
            onChange={(v) => update(i, v)}
            onMove={(d) => move(i, d)}
            onRemove={() => remove(i)}
          />
        ))}
        <span ref={listEnd} />
        <div>
          <Btn variant="ghost" size="sm" onClick={add} disabled={busy || questions.length >= 200}>
            + Thêm câu hỏi
          </Btn>
        </div>
      </div>

      <Area
        label="Hướng dẫn thực hành (không bắt buộc)"
        hint="Mỗi dòng là một bước · tối đa 50 dòng, mỗi dòng ≤ 500 ký tự"
        value={guide}
        onChange={(e) => setGuide(e.target.value)}
        error={errors.guide}
        rows={4}
      />
      {!material && <PublishedCheck checked={published} onChange={setPublished} disabled={busy} />}
      <Actions busy={busy} onClose={onClose} label={material ? 'Lưu thay đổi' : 'Thêm trắc nghiệm'} />
    </form>
  );
}

// ===== Bài thực hành Excel =====
const toRows = (body) =>
  (Array.isArray(body?.rows) && body.rows.length ? body.rows : [{ cell: 'B2', name: '', amount: '' }]).map((r) => ({
    key: nextKey(),
    cell: r.cell || '',
    name: r.name || '',
    amount: r.amount === undefined || r.amount === null ? '' : String(r.amount),
  }));

export function PracticeEditor({ courseCode, material, onSaved, onClose }) {
  const [title, setTitle] = useState(material?.title || '');
  const [description, setDescription] = useState(material?.description || '');
  const [published, setPublished] = useState(true);
  const [bodyTitle, setBodyTitle] = useState(material?.body?.title || '');
  const [instructions, setInstructions] = useState(material?.body?.instructions || '');
  const [rows, setRows] = useState(() => toRows(material?.body));
  const [guide, setGuide] = useState(() => (material?.body?.guide || []).join('\n'));
  const [rowErrors, setRowErrors] = useState({});
  const { busy, formError, errors, errRef, save, showErrors } = useSave({ courseCode, material, onSaved, onClose });

  const setRow = (i, patch) => setRows((prev) => prev.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  const onSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    const t = checkTitle(title);
    if (t) errs.title = t;
    if (bodyTitle.trim().length > 200) errs.bodyTitle = 'Tên bảng tối đa 200 ký tự.';
    if (!instructions.trim()) errs.instructions = 'Nhập yêu cầu bài thực hành.';
    else if (instructions.trim().length > 2000) errs.instructions = 'Yêu cầu tối đa 2000 ký tự.';
    const lines = linesOf(guide);
    const g = checkGuide(lines);
    if (g) errs.guide = g;
    const re = {};
    rows.forEach((r, i) => {
      const m = [];
      const c = r.cell.trim();
      if (!c) m.push('Nhập ô (ví dụ B2).');
      else if (c.length > 10) m.push('Ô tối đa 10 ký tự.');
      const n = r.name.trim();
      if (!n) m.push('Nhập tên.');
      else if (n.length > 120) m.push('Tên tối đa 120 ký tự.');
      if (!/^\d+$/.test(r.amount.trim())) m.push('Số tiền là số nguyên ≥ 0.');
      if (m.length) re[i] = m.join(' ');
    });
    setRowErrors(re);
    let general = '';
    if (rows.length < 1 || rows.length > 30) general = 'Bảng dữ liệu cần từ 1 đến 30 dòng.';
    else if (Object.keys(re).length) general = `Có ${Object.keys(re).length} dòng dữ liệu cần sửa.`;
    if (Object.keys(errs).length || general) {
      showErrors(errs, general || 'Kiểm tra lại các ô được đánh dấu.');
      return;
    }
    const body = {
      instructions: instructions.trim(),
      rows: rows.map((r) => ({ cell: r.cell.trim().toUpperCase(), name: r.name.trim(), amount: parseInt(r.amount.trim(), 10) })),
      guide: lines,
    };
    if (bodyTitle.trim()) body.title = bodyTitle.trim();
    save('practice', { title: title.trim(), description: description.trim() || null, body, published });
  };

  return (
    <form className="adm-form" onSubmit={onSubmit} noValidate>
      <FormError text={formError} boxRef={errRef} />
      <Input label="Tiêu đề" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} maxLength={200} data-autofocus />
      <Area label="Mô tả (không bắt buộc)" value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description} rows={2} />
      <Input label="Tên bảng tính (không bắt buộc)" value={bodyTitle} onChange={(e) => setBodyTitle(e.target.value)} error={errors.bodyTitle} maxLength={200} />
      <Area
        label="Yêu cầu bài làm"
        value={instructions}
        onChange={(e) => setInstructions(e.target.value)}
        error={errors.instructions}
        hint={`${instructions.trim().length}/2000 ký tự`}
        rows={4}
      />

      <fieldset className="adm-rows" disabled={busy}>
        <legend>
          Bảng dữ liệu <span className="adm-muted">({rows.length}/30 dòng)</span>
        </legend>
        <div className="adm-table-wrap">
          <table className="adm-table adm-table--edit">
            <thead>
              <tr>
                <th scope="col">Ô</th>
                <th scope="col">Tên</th>
                <th scope="col">Số tiền</th>
                <th scope="col">
                  <span className="sr-only">Xóa</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.key} className={rowErrors[i] ? 'is-invalid' : undefined}>
                  <td data-label="Ô">
                    <input
                      type="text"
                      value={r.cell}
                      maxLength={10}
                      aria-label={`Ô dòng ${i + 1}`}
                      aria-invalid={rowErrors[i] && (!r.cell.trim() || r.cell.trim().length > 10) ? true : undefined}
                      onChange={(e) => setRow(i, { cell: e.target.value })}
                      className="adm-cell-input adm-cell-input--sm"
                    />
                  </td>
                  <td data-label="Tên">
                    <input
                      type="text"
                      value={r.name}
                      maxLength={120}
                      aria-label={`Tên dòng ${i + 1}`}
                      aria-invalid={rowErrors[i] && !r.name.trim() ? true : undefined}
                      onChange={(e) => setRow(i, { name: e.target.value })}
                      className="adm-cell-input"
                    />
                    {rowErrors[i] && <p className="auth-field__error">{rowErrors[i]}</p>}
                  </td>
                  <td data-label="Số tiền">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={r.amount}
                      aria-label={`Số tiền dòng ${i + 1}`}
                      aria-invalid={rowErrors[i] && !/^\d+$/.test(r.amount.trim()) ? true : undefined}
                      onChange={(e) => setRow(i, { amount: e.target.value })}
                      className="adm-cell-input"
                    />
                  </td>
                  <td data-label="">
                    <button
                      type="button"
                      className="adm-iconbtn"
                      onClick={() => setRows((prev) => prev.filter((_, k) => k !== i))}
                      disabled={rows.length <= 1}
                      aria-label={`Xóa dòng ${i + 1}`}
                    >
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <Btn
            variant="ghost"
            size="sm"
            disabled={rows.length >= 30}
            onClick={() =>
              setRows((prev) => {
                // Gợi ý ô kế tiếp: B2 → B3
                const m = /^([A-Za-z]+)(\d+)$/.exec(prev[prev.length - 1]?.cell.trim() || '');
                const cell = m ? `${m[1].toUpperCase()}${Number(m[2]) + 1}` : '';
                return [...prev, { key: nextKey(), cell, name: '', amount: '' }];
              })
            }
          >
            + Thêm dòng
          </Btn>
        </div>
      </fieldset>

      <Area
        label="Hướng dẫn thực hành (không bắt buộc)"
        hint="Mỗi dòng là một bước · tối đa 50 dòng, mỗi dòng ≤ 500 ký tự"
        value={guide}
        onChange={(e) => setGuide(e.target.value)}
        error={errors.guide}
        rows={4}
      />
      {!material && <PublishedCheck checked={published} onChange={setPublished} disabled={busy} />}
      <Actions busy={busy} onClose={onClose} label={material ? 'Lưu thay đổi' : 'Thêm bài thực hành'} />
    </form>
  );
}

// ===== Liên kết =====
const EMBED_HOSTS = ['sites.google.com', 'docs.google.com', 'drive.google.com', 'www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com'];

// embed = "Trang nhúng": hiện thẳng trang (Google Sites / Docs / Drive / YouTube) trong mục tài liệu
export function LinkEditor({ courseCode, material, onSaved, onClose, embed = false }) {
  const [title, setTitle] = useState(material?.title || '');
  const [description, setDescription] = useState(material?.description || '');
  const [url, setUrl] = useState(material?.url || '');
  const [published, setPublished] = useState(true);
  const { busy, formError, errors, errRef, save, showErrors } = useSave({ courseCode, material, onSaved, onClose });

  const onSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    const t = checkTitle(title);
    if (t) errs.title = t;
    const u = url.trim();
    let ok = false;
    let embeddable = false;
    try {
      const p = new URL(u);
      ok = p.protocol === 'http:' || p.protocol === 'https:';
      embeddable = p.protocol === 'https:' && EMBED_HOSTS.includes(p.hostname.toLowerCase());
    } catch {
      ok = false;
    }
    if (!u) errs.url = 'Nhập đường dẫn.';
    else if (!ok) errs.url = 'Đường dẫn cần bắt đầu bằng http:// hoặc https://';
    else if (embed && !embeddable) errs.url = 'Chỉ nhúng được trang https của Google Sites, Google Docs/Drive hoặc YouTube.';
    else if (u.length > 2000) errs.url = 'Đường dẫn quá dài.';
    if (Object.keys(errs).length) {
      showErrors(errs, 'Kiểm tra lại các ô được đánh dấu.');
      return;
    }
    save(embed ? 'embed' : 'link', { title: title.trim(), description: description.trim() || null, url: u, published });
  };

  return (
    <form className="adm-form" onSubmit={onSubmit} noValidate>
      <FormError text={formError} boxRef={errRef} />
      <Input label="Tiêu đề" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} maxLength={200} data-autofocus />
      <Input
        label="Đường dẫn (URL)"
        type="url"
        inputMode="url"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="https://"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        error={errors.url}
      />
      <Area label="Mô tả (không bắt buộc)" value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description} rows={2} />
      {embed && (
        <p className="adm-hint">
          Trang sẽ hiện ngay trong mục tài liệu của học viên được gán khóa. Dùng được Google Sites, Google Docs/Sheets/Slides, Google Drive và YouTube.
          Lưu ý: trang Google Sites để công khai thì ai có link cũng xem được trực tiếp.
        </p>
      )}
      {!material && <PublishedCheck checked={published} onChange={setPublished} disabled={busy} />}
      <Actions busy={busy} onClose={onClose} label={material ? 'Lưu thay đổi' : embed ? 'Thêm trang nhúng' : 'Thêm liên kết'} />
    </form>
  );
}

// ===== Lấy trang tài liệu từ Google Sites (khối "Nhúng mã" HTML) =====
export function SitesEditor({ courseCode, onSaved, onClose }) {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');
  const [published, setPublished] = useState(true);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [errors, setErrors] = useState({});
  const errRef = useRef(null);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const errs = {};
    const t = checkTitle(title);
    if (t) errs.title = t;
    const u = url.trim();
    let ok = false;
    try {
      const p = new URL(u);
      ok = p.protocol === 'https:' && p.hostname === 'sites.google.com';
    } catch {
      ok = false;
    }
    if (!ok) errs.url = 'Dán đường dẫn https://sites.google.com/… của trang đã xuất bản.';
    if (Object.keys(errs).length) {
      setErrors(errs);
      setFormError('Kiểm tra lại các ô được đánh dấu.');
      return;
    }
    setBusy(true);
    setErrors({});
    setFormError('');
    try {
      const body = { title: title.trim(), url: u, published };
      if (description.trim()) body.description = description.trim();
      const row = await adminApi(`/courses/${encodeURIComponent(courseCode)}/materials/import-sites`, { method: 'POST', body });
      toast('Đã lấy nội dung từ Google Sites.');
      onSaved(row, true);
      onClose();
    } catch (err) {
      if (err.status === 401) return;
      setErrors(serverFieldErrors(err));
      setFormError(errText(err));
      errRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="adm-form" onSubmit={onSubmit} noValidate>
      <FormError text={formError} boxRef={errRef} />
      <Input label="Tiêu đề" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} maxLength={200} data-autofocus />
      <Input
        label="Đường dẫn trang Google Sites"
        type="url"
        inputMode="url"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="https://sites.google.com/view/…"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        error={errors.url}
      />
      <Area label="Mô tả (không bắt buộc)" value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description} rows={2} />
      <p className="adm-hint">
        Lấy khối “Nhúng mã” HTML trên trang Sites và hiện liền mạch trong lớp học (không có thanh tiêu đề của Google). Khi sửa trang Sites,
        bấm “Cập nhật từ Sites” ở danh sách để lấy bản mới. Trang Sites không có khối Nhúng mã thì dùng “Thêm trang nhúng”.
      </p>
      <PublishedCheck checked={published} onChange={setPublished} disabled={busy} />
      <Actions busy={busy} onClose={onClose} label={busy ? 'Đang lấy…' : 'Lấy từ Google Sites'} />
    </form>
  );
}

// ===== Sửa tiêu đề/mô tả của tệp hoặc trang tài liệu =====
export function MetaEditor({ material, onSaved, onClose }) {
  const [title, setTitle] = useState(material.title || '');
  const [description, setDescription] = useState(material.description || '');
  const { busy, formError, errors, errRef, save, showErrors } = useSave({ material, onSaved, onClose });

  const onSubmit = (e) => {
    e.preventDefault();
    const t = checkTitle(title);
    if (t) {
      showErrors({ title: t }, 'Kiểm tra lại các ô được đánh dấu.');
      return;
    }
    save(material.kind, { title: title.trim(), description: description.trim() || null });
  };

  return (
    <form className="adm-form" onSubmit={onSubmit} noValidate>
      <FormError text={formError} boxRef={errRef} />
      <Input label="Tiêu đề" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} maxLength={200} data-autofocus />
      <Area label="Mô tả (không bắt buộc)" value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description} rows={3} />
      <p className="adm-hint">
        Tệp hiện tại: <strong className="adm-break">{material.file_name || '—'}</strong>
        {material.file_size ? ` · ${fmtSize(material.file_size)}` : ''}. Dùng “Thay tệp” trong danh sách để đổi tệp.
      </p>
      <Actions busy={busy} onClose={onClose} label="Lưu thay đổi" />
    </form>
  );
}

// ===== Ô chọn tệp + thanh tiến độ =====
function FileInput({ kind, file, onFile, error, disabled }) {
  const id = useId();
  const accept = kind === 'page' ? '.html,text/html' : FILE_EXTS.map((x) => `.${x}`).join(',');
  return (
    <div className="auth-field">
      <label htmlFor={id}>Tệp</label>
      <input
        id={id}
        type="file"
        accept={accept}
        className="adm-file"
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-h${error ? ` ${id}-e` : ''}`}
        onChange={(e) => onFile(e.target.files?.[0] || null)}
      />
      {error && (
        <p id={`${id}-e`} className="auth-field__error">
          {error}
        </p>
      )}
      <p id={`${id}-h`} className="auth-field__hint">
        {kind === 'page' ? 'Chỉ nhận tệp .html' : `Cho phép: ${FILE_EXTS.join(', ')}`} · tối đa 50 MB
        {file ? ` · Đã chọn: ${file.name} (${fmtSize(file.size)})` : ''}
      </p>
    </div>
  );
}

function Progress({ value }) {
  if (value === null) return null;
  return (
    <div className="adm-progress">
      <progress max={100} value={value} aria-label="Tiến độ tải lên">
        {value}%
      </progress>
      <span role="status">{value < 100 ? `Đang tải lên… ${value}%` : 'Đang xử lý trên máy chủ…'}</span>
    </div>
  );
}

// ===== Tải tệp lên (tạo tài liệu mới) =====
export function UploadEditor({ courseCode, onSaved, onClose, onBusy }) {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState('file');
  const [published, setPublished] = useState(true);
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [busy, setBusyState] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const errRef = useRef(null);
  const kindId = useId();

  const setBusy = (v) => {
    setBusyState(v);
    onBusy?.(v);
  };

  const onPickFile = (f) => {
    setFile(f);
    if (f && !title.trim()) setTitle(f.name.replace(/\.[^.]+$/, '').slice(0, 200));
    if (f && extOf(f.name) === 'html' && kind !== 'page') setKind('page');
    setErrors((e) => ({ ...e, file: undefined }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const errs = {};
    const t = checkTitle(title);
    if (t) errs.title = t;
    const fe = checkUploadFile(file, kind);
    if (fe) errs.file = fe;
    if (Object.keys(errs).length) {
      setErrors(errs);
      setFormError('Kiểm tra lại các ô được đánh dấu.');
      requestAnimationFrame(() => errRef.current?.closest('form')?.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    const fd = new FormData();
    fd.append('file', file);
    fd.append('title', title.trim());
    if (description.trim()) fd.append('description', description.trim());
    fd.append('kind', kind);
    fd.append('published', published ? 'true' : 'false');
    setBusy(true);
    setErrors({});
    setFormError('');
    setProgress(0);
    try {
      const row = await adminUpload(`/courses/${encodeURIComponent(courseCode)}/materials/upload`, fd, setProgress);
      toast(`Đã tải lên “${row?.title || title.trim()}”.`);
      setBusy(false);
      onSaved(row, true);
      onClose();
    } catch (err) {
      setBusy(false);
      setProgress(null);
      if (err.status === 401) return;
      setErrors(serverFieldErrors(err));
      setFormError(errText(err));
      requestAnimationFrame(() => errRef.current?.focus());
    }
  };

  return (
    <form className="adm-form" onSubmit={onSubmit} noValidate>
      <FormError text={formError} boxRef={errRef} />
      <div className="auth-field">
        <label htmlFor={kindId}>Loại tài liệu</label>
        <select id={kindId} value={kind} onChange={(e) => setKind(e.target.value)} disabled={busy}>
          <option value="file">Tệp tải về</option>
          <option value="page">Trang tài liệu HTML</option>
        </select>
        {errors.kind && <p className="auth-field__error">{errors.kind}</p>}
      </div>
      <FileInput kind={kind} file={file} onFile={onPickFile} error={errors.file} disabled={busy} />
      <Input label="Tiêu đề" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} maxLength={200} disabled={busy} />
      <Area label="Mô tả (không bắt buộc)" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} disabled={busy} error={errors.description} />
      <PublishedCheck checked={published} onChange={setPublished} disabled={busy} />
      <Progress value={progress} />
      <div className="adm-dialog__actions">
        <Btn variant="ghost" onClick={onClose} disabled={busy}>
          Hủy
        </Btn>
        <Btn type="submit" busy={busy} busyText="Đang tải lên…">
          Tải lên
        </Btn>
      </div>
    </form>
  );
}

// ===== Thay tệp cho tài liệu tệp/trang =====
export function ReplaceFileEditor({ material, onSaved, onClose, onBusy }) {
  const toast = useToast();
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [busy, setBusyState] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const errRef = useRef(null);

  const setBusy = (v) => {
    setBusyState(v);
    onBusy?.(v);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const fe = checkUploadFile(file, material.kind);
    if (fe) {
      setError(fe);
      return;
    }
    const fd = new FormData();
    fd.append('file', file);
    setBusy(true);
    setError('');
    setFormError('');
    setProgress(0);
    try {
      const row = await adminUpload(`/materials/${material.id}/replace-file`, fd, setProgress);
      toast(`Đã thay tệp cho “${material.title}”.`);
      setBusy(false);
      onSaved(row, false);
      onClose();
    } catch (err) {
      setBusy(false);
      setProgress(null);
      if (err.status === 401) return;
      setFormError(errText(err));
      requestAnimationFrame(() => errRef.current?.focus());
    }
  };

  return (
    <form className="adm-form" onSubmit={onSubmit} noValidate>
      <FormError text={formError} boxRef={errRef} />
      <p className="adm-confirm">
        Tài liệu <strong>{material.title}</strong>
        <br />
        <span className="adm-muted">
          Tệp hiện tại: {material.file_name || '—'}
          {material.file_size ? ` (${fmtSize(material.file_size)})` : ''}
        </span>
      </p>
      <FileInput kind={material.kind} file={file} onFile={(f) => (setFile(f), setError(''))} error={error} disabled={busy} />
      <Progress value={progress} />
      <div className="adm-dialog__actions">
        <Btn variant="ghost" onClick={onClose} disabled={busy}>
          Hủy
        </Btn>
        <Btn type="submit" busy={busy} busyText="Đang tải lên…">
          Thay tệp
        </Btn>
      </div>
    </form>
  );
}

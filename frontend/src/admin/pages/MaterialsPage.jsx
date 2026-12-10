import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { adminApi, errText, fmtDateTime } from '../adminApi.js';
import { useCourses } from '../useCourses.js';
import { Btn, ConfirmDialog, EmptyState, ErrorBox, Modal, SkeletonRows, Spinner, useToast } from '../ui.jsx';
import { LinkEditor, MetaEditor, PracticeEditor, QuizEditor, ReplaceFileEditor, SitesEditor, UploadEditor, fmtSize } from './MaterialEditors.jsx';

export const KIND_LABELS = {
  quiz: 'Trắc nghiệm',
  practice: 'Thực hành Excel',
  page: 'Trang tài liệu',
  file: 'Tệp',
  link: 'Liên kết',
  embed: 'Trang nhúng',
};

const EDITOR_TITLES = {
  quiz: ['Thêm trắc nghiệm', 'Sửa trắc nghiệm'],
  practice: ['Thêm bài thực hành Excel', 'Sửa bài thực hành'],
  link: ['Thêm liên kết', 'Sửa liên kết'],
  embed: ['Thêm trang nhúng', 'Sửa trang nhúng'],
  file: ['Tải tệp lên', 'Sửa thông tin tệp'],
  page: ['Tải tệp lên', 'Sửa thông tin trang tài liệu'],
};

// Đường dẫn "Xem": tệp/trang dùng địa chỉ xem trước dành cho quản trị
function viewUrl(m) {
  if (m.kind === 'link' || m.kind === 'embed') return m.url || null;
  if (m.kind === 'page' || m.kind === 'file') return m.preview_url || `/api/admin/materials/${m.id}/preview`;
  return null;
}

function MaterialRow({ m, index, total, busy, onEdit, onReplace, onRefresh, onToggle, onMove, onDelete }) {
  const href = viewUrl(m);
  const rowBusy = busy && busy.endsWith(`:${m.id}`);
  const locked = !!busy;
  return (
    <li className={m.published ? 'adm-mat' : 'adm-mat is-hidden'}>
      <div className="adm-mat__order" aria-hidden="true">
        {index + 1}
      </div>
      <div className="adm-mat__main">
        <p className="adm-mat__top">
          <span className={`adm-kind adm-kind--${m.kind}`}>{KIND_LABELS[m.kind] || m.kind}</span>
          <strong className="adm-mat__title adm-break">{m.title}</strong>
        </p>
        {m.description && <p className="adm-mat__desc">{m.description}</p>}
        <p className="adm-mat__meta">
          {m.kind === 'page' && m.url && <span className="adm-break">Nguồn Google Sites: {m.url}</span>}
          {(m.kind === 'file' || (m.kind === 'page' && !m.url)) && m.file_name && (
            <span className="adm-break">
              {m.file_name}
              {typeof m.file_size === 'number' ? ` · ${fmtSize(m.file_size)}` : ''}
            </span>
          )}
          {(m.kind === 'link' || m.kind === 'embed') && m.url && <span className="adm-break">{m.url}</span>}
          {m.kind === 'quiz' && <span>{m.body?.questions?.length || 0} câu hỏi</span>}
          {m.kind === 'practice' && <span>{m.body?.rows?.length || 0} dòng dữ liệu</span>}
          <span>Cập nhật {fmtDateTime(m.updated_at)}</span>
        </p>
      </div>
      <div className="adm-mat__side">
        <button
          type="button"
          className={m.published ? 'adm-toggle is-on' : 'adm-toggle'}
          aria-pressed={m.published}
          disabled={locked}
          aria-busy={busy === `toggle:${m.id}` || undefined}
          onClick={() => onToggle(m)}
          title={m.published ? 'Bấm để ẩn với học viên' : 'Bấm để hiện cho học viên'}
        >
          <span className="adm-toggle__dot" aria-hidden="true" />
          {m.published ? 'Đang hiện' : 'Đang ẩn'}
          <span className="sr-only"> — {m.title}</span>
        </button>
        <div className="adm-mat__btns">
          <Btn size="sm" variant="ghost" disabled={locked} onClick={() => onEdit(m)}>
            Sửa<span className="sr-only"> {m.title}</span>
          </Btn>
          {m.kind === 'page' && m.url ? (
            <Btn size="sm" variant="ghost" disabled={locked} aria-busy={busy === `sites:${m.id}` || undefined} onClick={() => onRefresh(m)}>
              Cập nhật từ Sites<span className="sr-only"> {m.title}</span>
            </Btn>
          ) : (
            (m.kind === 'file' || m.kind === 'page') && (
              <Btn size="sm" variant="ghost" disabled={locked} onClick={() => onReplace(m)}>
                Thay tệp
              </Btn>
            )
          )}
          {href && (
            <a className="adm-btn adm-btn--ghost adm-btn--sm" href={href} target="_blank" rel="noopener noreferrer">
              Xem<span className="sr-only"> {m.title} (mở tab mới)</span>
            </a>
          )}
          <button type="button" className="adm-iconbtn" disabled={locked || index === 0} onClick={() => onMove(index, -1)} data-move={`${m.id}:up`} aria-label={`Đưa “${m.title}” lên`}>
            ↑
          </button>
          <button type="button" className="adm-iconbtn" disabled={locked || index === total - 1} onClick={() => onMove(index, 1)} data-move={`${m.id}:down`} aria-label={`Đưa “${m.title}” xuống`}>
            ↓
          </button>
          <Btn size="sm" variant="danger-ghost" disabled={locked} onClick={() => onDelete(m)}>
            Xóa<span className="sr-only"> {m.title}</span>
          </Btn>
        </div>
        {rowBusy && <Spinner inline label="Đang lưu…" />}
      </div>
    </li>
  );
}

export default function MaterialsPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { courses, error: coursesError } = useCourses();

  const [items, setItems] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(''); // 'toggle:id' | 'order:id' | 'delete:id'
  const [editor, setEditor] = useState(null); // {kind, material?} | {kind:'upload'} | {kind:'replace', material}
  const [editorBusy, setEditorBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);
  const [live, setLive] = useState('');
  const reqId = useRef(0);

  const course = courses?.find((c) => c.code === code) || null;

  const load = useCallback(async () => {
    if (!code) return;
    const rid = ++reqId.current;
    setLoading(true);
    setError('');
    try {
      const rows = await adminApi(`/courses/${encodeURIComponent(code)}/materials`);
      if (rid === reqId.current) setItems(Array.isArray(rows) ? rows : []);
    } catch (err) {
      if (rid === reqId.current && err.status !== 401) setError(errText(err));
    } finally {
      if (rid === reqId.current) setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    setItems(null);
    setEditor(null);
    load();
  }, [load]);

  if (!code) {
    if (courses === null) {
      return (
        <div className="adm-page">
          <Spinner label="Đang tải danh sách khóa học…" />
        </div>
      );
    }
    if (courses.length) return <Navigate to={`/quan-tri/tai-lieu/${encodeURIComponent(courses[0].code)}`} replace />;
    return (
      <div className="adm-page">
        <h1 className="no-display adm-h1">Tài liệu học tập</h1>
        <ErrorBox error={coursesError} />
        {!coursesError && <EmptyState title="Chưa có khóa học nào trong hệ thống." />}
      </div>
    );
  }

  const onSaved = (row, created) => {
    if (!row || typeof row !== 'object') {
      load();
      return;
    }
    setItems((prev) => {
      const list = prev || [];
      if (created) return [...list, row];
      return list.map((x) => (x.id === row.id ? row : x));
    });
  };

  const onToggle = async (m) => {
    if (busy) return;
    setBusy(`toggle:${m.id}`);
    try {
      const row = await adminApi(`/materials/${m.id}`, { method: 'PATCH', body: { published: !m.published } });
      onSaved(row && typeof row === 'object' ? row : { ...m, published: !m.published }, false);
      toast(!m.published ? `Đã hiện “${m.title}” cho học viên.` : `Đã ẩn “${m.title}” với học viên.`);
    } catch (err) {
      if (err.status !== 401) toast(errText(err), 'error');
    } finally {
      setBusy('');
    }
  };

  const onRefresh = async (m) => {
    if (busy) return;
    setBusy(`sites:${m.id}`);
    try {
      const row = await adminApi(`/materials/${m.id}/refresh-sites`, { method: 'POST', body: {} });
      onSaved(row, false);
      toast(`Đã cập nhật “${m.title}” từ Google Sites.`);
    } catch (err) {
      if (err.status !== 401) toast(errText(err), 'error');
    } finally {
      setBusy('');
    }
  };

  const onMove = async (index, delta) => {
    if (busy || !items) return;
    const j = index + delta;
    if (j < 0 || j >= items.length) return;
    const prev = items;
    const next = [...items];
    [next[index], next[j]] = [next[j], next[index]];
    const moved = prev[index];
    setItems(next);
    setBusy(`order:${moved.id}`);
    try {
      const rows = await adminApi(`/courses/${encodeURIComponent(code)}/materials/order`, { method: 'PUT', body: { ids: next.map((x) => x.id) } });
      if (Array.isArray(rows)) setItems(rows);
      setLive(`Đã chuyển “${moved.title}” tới vị trí ${j + 1}.`);
      // Giữ focus trên đúng nút mũi tên của mục vừa di chuyển
      requestAnimationFrame(() => {
        const btn = document.querySelector(`[data-move="${moved.id}:${delta < 0 ? 'up' : 'down'}"]`);
        if (btn && !btn.disabled) btn.focus();
      });
    } catch (err) {
      setItems(prev);
      if (err.status !== 401) toast(errText(err), 'error');
    } finally {
      setBusy('');
    }
  };

  const onDelete = async () => {
    const m = confirmDel;
    if (!m || busy) return;
    setBusy(`delete:${m.id}`);
    try {
      await adminApi(`/materials/${m.id}`, { method: 'DELETE', body: {} });
      setItems((prev) => (prev || []).filter((x) => x.id !== m.id));
      toast(`Đã xóa “${m.title}”.`);
      setConfirmDel(null);
    } catch (err) {
      if (err.status !== 401) toast(errText(err), 'error');
    } finally {
      setBusy('');
    }
  };

  const openEdit = (m) => setEditor({ kind: m.kind, material: m });
  const closeEditor = () => {
    if (!editorBusy) setEditor(null);
  };

  let editorTitle = '';
  let editorBody = null;
  if (editor) {
    const props = { courseCode: code, material: editor.material, onSaved, onClose: () => setEditor(null) };
    const isEdit = !!editor.material;
    if (editor.kind === 'upload') {
      editorTitle = 'Tải tệp lên';
      editorBody = <UploadEditor {...props} onBusy={setEditorBusy} />;
    } else if (editor.kind === 'sites') {
      editorTitle = 'Lấy trang từ Google Sites';
      editorBody = <SitesEditor {...props} />;
    } else if (editor.kind === 'replace') {
      editorTitle = 'Thay tệp';
      editorBody = <ReplaceFileEditor {...props} onBusy={setEditorBusy} />;
    } else {
      editorTitle = (EDITOR_TITLES[editor.kind] || ['Tài liệu', 'Sửa tài liệu'])[isEdit ? 1 : 0];
      if (editor.kind === 'quiz') editorBody = <QuizEditor {...props} />;
      else if (editor.kind === 'practice') editorBody = <PracticeEditor {...props} />;
      else if (editor.kind === 'link') editorBody = <LinkEditor {...props} />;
      else if (editor.kind === 'embed') editorBody = <LinkEditor {...props} embed />;
      else if (isEdit) editorBody = <MetaEditor {...props} />;
    }
  }
  const wide = editor && (editor.kind === 'quiz' || editor.kind === 'practice');
  const shown = items ? items.filter((m) => m.published).length : 0;

  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <div>
          <h1 className="no-display adm-h1">Tài liệu học tập</h1>
          <p className="adm-hint">Tài liệu hiện ở mục “Tài liệu học tập” cho học viên đã được cấp khóa học, theo đúng thứ tự dưới đây.</p>
        </div>
      </header>

      <ErrorBox error={coursesError} />
      {courses === null ? (
        <Spinner label="Đang tải danh sách khóa học…" />
      ) : (
        <div className="adm-tabs" role="group" aria-label="Chọn khóa học">
          {courses.map((c) => (
            <button
              key={c.code}
              type="button"
              className={c.code === code ? 'adm-tab is-active' : 'adm-tab'}
              aria-pressed={c.code === code}
              onClick={() => navigate(`/quan-tri/tai-lieu/${encodeURIComponent(c.code)}`)}
            >
              {c.title || c.code}
            </button>
          ))}
        </div>
      )}

      <p className="adm-sr-live" role="status">
        {live}
      </p>

      <section className="adm-card" aria-labelledby="mat-list">
        <div className="adm-card__head adm-mat-head">
          <div>
            <h2 id="mat-list" className="no-display adm-h2">
              {course ? course.title : <code>{code}</code>}
            </h2>
            {items && (
              <p className="adm-hint adm-mat-count">
                {items.length} tài liệu · {shown} đang hiện
              </p>
            )}
          </div>
          <div className="adm-page__actions">
            <Btn size="sm" onClick={() => setEditor({ kind: 'quiz' })} disabled={!items}>
              Thêm trắc nghiệm
            </Btn>
            <Btn size="sm" onClick={() => setEditor({ kind: 'practice' })} disabled={!items}>
              Thêm bài thực hành
            </Btn>
            <Btn size="sm" variant="ghost" onClick={() => setEditor({ kind: 'link' })} disabled={!items}>
              Thêm liên kết
            </Btn>
            <Btn size="sm" variant="ghost" onClick={() => setEditor({ kind: 'sites' })} disabled={!items}>
              Lấy từ Google Sites
            </Btn>
            <Btn size="sm" variant="ghost" onClick={() => setEditor({ kind: 'embed' })} disabled={!items}>
              Thêm trang nhúng
            </Btn>
            <Btn size="sm" variant="ghost" onClick={() => setEditor({ kind: 'upload' })} disabled={!items}>
              Tải tệp lên
            </Btn>
          </div>
        </div>

        <ErrorBox error={error} onRetry={load} />
        {courses && !course && !coursesError && <p className="adm-alert">Không thấy khóa học “{code}” trong danh sách khóa học.</p>}
        {loading && !items ? (
          <SkeletonRows rows={4} cols={4} />
        ) : items && items.length === 0 ? (
          <EmptyState title="Khóa học này chưa có tài liệu.">Bấm các nút ở trên để thêm trắc nghiệm, bài thực hành, liên kết hoặc tải tệp lên.</EmptyState>
        ) : items ? (
          <ol className={loading ? 'adm-mats is-loading' : 'adm-mats'}>
            {items.map((m, i) => (
              <MaterialRow
                key={m.id}
                m={m}
                index={i}
                total={items.length}
                busy={busy}
                onEdit={openEdit}
                onReplace={(x) => setEditor({ kind: 'replace', material: x })}
                onRefresh={onRefresh}
                onToggle={onToggle}
                onMove={onMove}
                onDelete={setConfirmDel}
              />
            ))}
          </ol>
        ) : null}
      </section>

      <Modal open={!!editor} onClose={closeEditor} title={editorTitle} size={wide ? 'lg' : 'md'} busy={editorBusy}>
        {editorBody}
      </Modal>

      <ConfirmDialog
        open={!!confirmDel}
        title="Xóa tài liệu?"
        confirmText="Xóa tài liệu"
        danger
        busy={!!confirmDel && busy === `delete:${confirmDel.id}`}
        onConfirm={onDelete}
        onClose={() => setConfirmDel(null)}
      >
        <p>
          Xóa vĩnh viễn <strong>{confirmDel?.title}</strong> ({KIND_LABELS[confirmDel?.kind] || confirmDel?.kind}) khỏi khóa học
          {confirmDel?.file_name ? ', kèm tệp đã tải lên' : ''}. Không thể hoàn tác.
        </p>
      </ConfirmDialog>
    </div>
  );
}

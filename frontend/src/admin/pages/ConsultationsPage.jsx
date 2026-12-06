import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CONSULT_STATUS, adminApi, errText, fmtDateTime, toQuery } from '../adminApi.js';
import { EmptyState, ErrorBox, Pagination, SkeletonRows, useToast } from '../ui.jsx';

const PAGE_SIZE = 20;
const TABS = [
  { value: 'new', label: 'Mới' },
  { value: 'contacted', label: 'Đã liên hệ' },
  { value: 'done', label: 'Xong' },
  { value: 'all', label: 'Tất cả' },
];

function digits(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('84') && d.length === 11) d = `0${d.slice(2)}`;
  return d;
}

function ConsultRow({ item, onChange, busy }) {
  const d = digits(item.phone);
  return (
    <li className={`adm-consult adm-consult--${item.status}`}>
      <div className="adm-consult__main">
        <p className="adm-consult__name">{item.full_name}</p>
        <p className="adm-consult__contact">
          {item.phone ? (
            <>
              <a href={`tel:${d}`} className="adm-strong-link">
                {item.phone}
              </a>
              {d && (
                <a href={`https://zalo.me/${d}`} target="_blank" rel="noopener noreferrer" className="adm-zalo">
                  Zalo<span className="sr-only"> {item.full_name} (mở tab mới)</span>
                </a>
              )}
            </>
          ) : (
            <span className="adm-muted">Không có SĐT</span>
          )}
        </p>
        {item.course && (
          <p className="adm-consult__course">
            <span className="adm-muted">Khóa quan tâm:</span> {item.course}
          </p>
        )}
        {item.note && <p className="adm-consult__note">{item.note}</p>}
        <p className="adm-consult__meta">
          {fmtDateTime(item.created_at)}
          {item.source_page && (
            <>
              {' · từ trang '}
              <code className="adm-break">{item.source_page}</code>
            </>
          )}
        </p>
      </div>
      <div className="adm-consult__side">
        <label htmlFor={`cs-${item.id}`}>Trạng thái</label>
        <select id={`cs-${item.id}`} value={item.status} disabled={busy} aria-busy={busy || undefined} onChange={(e) => onChange(item, e.target.value)}>
          {Object.entries(CONSULT_STATUS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
    </li>
  );
}

export default function ConsultationsPage() {
  const [sp, setSp] = useSearchParams();
  const toast = useToast();
  const status = TABS.some((t) => t.value === sp.get('status')) ? sp.get('status') : 'new';
  const page = Math.max(1, parseInt(sp.get('page') || '1', 10) || 1);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const reqId = useRef(0);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError('');
    try {
      const res = await adminApi(`/consultations${toQuery({ status: status === 'all' ? '' : status, page, page_size: PAGE_SIZE })}`);
      if (id === reqId.current) setData(res);
    } catch (err) {
      if (id === reqId.current && err.status !== 401) setError(errText(err));
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    load();
  }, [load]);

  const setTab = (v) => setSp(v === 'new' ? {} : { status: v }, { replace: true });

  const onChange = async (item, next) => {
    setBusyId(item.id);
    try {
      const updated = await adminApi(`/consultations/${item.id}`, { method: 'PATCH', body: { status: next } });
      setData((prev) => prev && { ...prev, items: prev.items.map((x) => (x.id === item.id ? { ...x, ...(updated || { status: next }) } : x)) });
      toast(`Đã chuyển “${item.full_name}” sang “${CONSULT_STATUS[next]}”.`);
    } catch (err) {
      if (err.status !== 401) toast(errText(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const items = data?.items || [];

  return (
    <div className="adm-page">
      <header className="adm-page__head">
        <h1 className="no-display adm-h1">Đăng ký tư vấn</h1>
      </header>

      <div className="adm-tabs" role="group" aria-label="Lọc theo trạng thái">
        {TABS.map((t) => (
          <button key={t.value} type="button" className={t.value === status ? 'adm-tab is-active' : 'adm-tab'} aria-pressed={t.value === status} onClick={() => setTab(t.value)}>
            {t.label}
          </button>
        ))}
      </div>

      <p className="adm-sr-live" role="status">
        {!loading && data ? `${data.total} đăng ký.` : ''}
      </p>
      <ErrorBox error={error} onRetry={load} />

      <section className="adm-card adm-card--flush" aria-label="Danh sách đăng ký tư vấn" aria-busy={loading || undefined}>
        {loading && !data ? (
          <SkeletonRows rows={5} cols={3} />
        ) : items.length === 0 && !error ? (
          <EmptyState title={status === 'new' ? 'Không có đăng ký mới.' : 'Không có đăng ký nào.'} />
        ) : (
          <ul className={loading ? 'adm-consults is-loading' : 'adm-consults'}>
            {items.map((it) => (
              <ConsultRow key={it.id} item={it} busy={busyId === it.id} onChange={onChange} />
            ))}
          </ul>
        )}
        {data && (
          <Pagination
            page={data.page || page}
            pageSize={data.page_size || PAGE_SIZE}
            total={data.total}
            disabled={loading}
            onPage={(p) => {
              const next = new URLSearchParams(sp);
              if (p > 1) next.set('page', String(p));
              else next.delete('page');
              setSp(next);
            }}
          />
        )}
      </section>
    </div>
  );
}

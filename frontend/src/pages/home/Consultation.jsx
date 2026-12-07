import { useState } from 'react';
import { api } from '../../api.js';
import { CONTACT } from '../../data.js';
import { Arrow } from './shared.jsx';

const EMPTY = { name: '', course: '', phone: '', schedule: '' };

// Kiểm tra giống consultation.js của bản demo; ném lỗi kèm thông báo tiếng Việt.
async function sendConsultation(fields) {
  const data = Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value.trim()]));
  if (!data.name) throw Error('Anh chị nhập họ tên giúp thầy nhé.');
  if (!/^\d{9,11}$/.test(data.phone.replace(/\D/g, ''))) throw Error('Số điện thoại cần 9 đến 11 chữ số.');
  await api('/api/consultations', {
    method: 'POST',
    body: {
      full_name: data.name,
      phone: data.phone,
      course: data.course,
      note: data.schedule ? `Thời gian muốn học: ${data.schedule}` : '',
      source_page: window.location.pathname,
    },
  });
  return true;
}

export default function Consultation() {
  const [fields, setFields] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const set = (key) => (e) => setFields((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const { name, phone } = fields;
    const nextErr = !name.trim() ? 'name' : !/^\d{9,11}$/.test(phone.replace(/\D/g, '')) ? 'phone' : '';
    setBusy(true);
    try {
      if (await sendConsultation(fields)) {
        setSent(true);
        setErr('');
        setMsg('');
        setFields(EMPTY);
      }
    } catch (error) {
      setErr(error.field === 'full_name' ? 'name' : error.field === 'phone' ? 'phone' : error.status ? '' : nextErr);
      setMsg(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="contact" id="dang-ky" aria-labelledby="h-ct">
      <div className="wrap ct-in">
        <div className="contact-panel">
          <div className="contact-intro">
            <h2 id="h-ct">Đăng ký tư vấn</h2>
            <p>Để lại thông tin để được tư vấn và tham khảo thông tin chi tiết. Xin cảm ơn!</p>
          </div>

          <form className="contact-form" id="regForm" data-zalo-avoid noValidate onSubmit={submit} aria-busy={busy ? 'true' : undefined}>
            {!sent ? (
              <div id="formBody" className="contact-fields">
                <label className={`contact-field ${err === 'name' ? 'err' : ''}`} htmlFor="w-name">
                  <span>Xin chào! Mình là</span>
                  <input id="w-name" type="text" placeholder="Họ và tên" aria-label="Họ và tên" autoComplete="name" required value={fields.name} onChange={set('name')} />
                </label>
                <label className="contact-field" htmlFor="w-course">
                  <span>Mình quan tâm đến</span>
                  <select id="w-course" aria-label="Khóa học" value={fields.course} onChange={set('course')}>
                    <option value="">Chọn khóa học</option>
                    <option>Tin học thiếu nhi (lớp 3–9)</option>
                    <option>Luyện thi chứng chỉ CNTT</option>
                    <option>Tin học văn phòng</option>
                    <option>Chưa biết, cần tư vấn</option>
                  </select>
                </label>
                <label className={`contact-field ${err === 'phone' ? 'err' : ''}`} htmlFor="w-phone">
                  <span>Liên hệ với mình qua</span>
                  <input
                    id="w-phone"
                    type="tel"
                    placeholder="Số điện thoại / Zalo"
                    aria-label="Số điện thoại hoặc Zalo"
                    autoComplete="tel"
                    inputMode="tel"
                    required
                    value={fields.phone}
                    onChange={set('phone')}
                  />
                </label>
                <label className="contact-field" htmlFor="w-time">
                  <span>Mình muốn học vào</span>
                  <input id="w-time" type="text" placeholder="Ví dụ: tối thứ 2, 4, 6" aria-label="Thời gian muốn học" value={fields.schedule} onChange={set('schedule')} />
                </label>
                <p className="contact-message" id="msg" role="alert">
                  {msg}
                </p>
                <button className="btn contact-send" type="submit" disabled={busy}>
                  Gửi đăng ký tư vấn
                  <span className="arr">
                    <Arrow />
                  </span>
                </button>
              </div>
            ) : (
              <div className="contact-done" id="done">
                <strong>Đã nhận đăng ký tư vấn</strong>
                <p>Thầy Thức sẽ liên hệ để tư vấn lịch học và học phí.</p>
                <button className="btn ghost" type="button" id="again" onClick={() => setSent(false)}>
                  Đăng ký thêm
                </button>
              </div>
            )}
          </form>

          <div className="contact-direct">
            <p>{CONTACT.address}</p>
            <a href={CONTACT.zaloHref} target="_blank" rel="noopener">
              Nhắn Zalo
            </a>
            <a href={CONTACT.phoneHref}>Gọi {CONTACT.phone}</a>
          </div>
        </div>
      </div>
    </section>
  );
}

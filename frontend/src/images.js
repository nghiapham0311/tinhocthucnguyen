// Ảnh của site lấy từ Google Drive (qua /drive/images.json do dịch vụ drive-sync tạo),
// dự phòng bằng file trong src/assets/images/.
//
// Thứ tự tìm ảnh cho một vị trí (slot), ví dụ 'phong-may':
//   1. File trên Drive có tên đúng slot: phong-may.jpg / phong-may.png ... (đuôi tùy ý)
//   2. File mặc định khai báo trong SLOTS bên dưới (tên file gốc trên Drive)
//   3. File src/assets/images/phong-may.*
//   4. Không có → khung chờ ghi tên slot
// Muốn đổi ảnh: trên Drive, đổi tên ảnh mới thành tên slot (hoặc thay file mặc định).
import { useSyncExternalStore } from 'react';

const local = import.meta.glob('./assets/images/*.{png,jpg,jpeg,webp,svg}', {
  eager: true,
  import: 'default',
});
const localByName = {};
for (const path of Object.keys(local)) {
  localByName[path.split('/').pop().replace(/\.[^.]+$/, '').toLowerCase()] = local[path];
}

// default: tên file gốc trên Drive dùng khi Drive chưa có file đặt đúng tên slot.
// size: tham số kích thước của Google (s0 = ảnh gốc, giữ nền trong suốt cho logo).
// Slot không khai báo ở đây vẫn dùng được: tìm file Drive cùng tên, rồi src/assets/images/<tên>.*
export const SLOTS = {
  logo: { label: 'Logo nền sáng', default: 'logo-ngang.svg', size: 's0' },
  'logo-white': { label: 'Logo nền tối', default: 'logo-ngang-nen-toi.svg', size: 's0' },
};

const driveUrl = (id, size = 'w2000') => `https://lh3.googleusercontent.com/d/${id}=${size}`;

// ---- Kho manifest Drive (tải một lần khi mở trang) ----
let state = { status: 'loading', bySlot: {}, byFile: {}, exams: [] };
const listeners = new Set();

// Ảnh kết quả thi: thư mục Drive .../ket-qua-thi/<yyyy-mm-dd>/ → một đợt thi, ảnh xếp theo tên file.
const EXAM_DIR = /(?:^|\/)ket-qua-thi\/(\d{4}-\d{2}-\d{2})$/;

function setManifest(files) {
  const bySlot = {};
  const byFile = {};
  const examMap = {};
  for (const f of files) {
    const exam = (f.path || '').normalize('NFC').match(EXAM_DIR);
    if (exam) {
      (examMap[exam[1]] ??= []).push(f);
      continue; // tên 01.jpg, 02.jpg… không dùng làm tên vị trí
    }
    byFile[f.name.toLowerCase()] ??= f;
    bySlot[f.name.replace(/\.[^.]+$/, '').toLowerCase()] ??= f;
  }
  const exams = Object.keys(examMap)
    .sort()
    .map((date) => ({
      date,
      photos: examMap[date]
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
        .map((f) => ({ src: driveUrl(f.id, 'w1200'), full: driveUrl(f.id, 's0') })),
    }));
  state = { status: 'ready', bySlot, byFile, exams };
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  fetch('/drive/images.json', { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : { files: [] }))
    .catch(() => ({ files: [] }))
    .then((d) => setManifest(Array.isArray(d.files) ? d.files : []));
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function resolveImage(name, s = state) {
  const slot = SLOTS[name] || {};
  const f = s.bySlot[name] || (slot.default && s.byFile[slot.default.toLowerCase()]);
  // Google đổi ảnh thu nhỏ sang JPEG → PNG/SVG (nền trong suốt) phải lấy bản gốc (s0)
  if (f) return driveUrl(f.id, slot.size || (/\.(png|svg|gif|webp)$/i.test(f.name) ? 's0' : undefined));
  return localByName[name] || null;
}

// Trả về { src, loading }. loading = đang chờ danh sách ảnh từ Drive.
export function useImage(name) {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  const src = resolveImage(name, s);
  return { src, loading: !src && s.status === 'loading' };
}

// Danh sách đợt thi có ảnh trên Drive: [{ date, photos: [{ src, full }] }]. Rỗng khi chưa tải xong.
export function useExamPhotos() {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  return { exams: s.exams, loading: s.status === 'loading' };
}

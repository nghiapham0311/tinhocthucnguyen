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
let state = { status: 'loading', bySlot: {}, byFile: {} };
const listeners = new Set();

function setManifest(files) {
  const bySlot = {};
  const byFile = {};
  for (const f of files) {
    byFile[f.name.toLowerCase()] ??= f.id;
    bySlot[f.name.replace(/\.[^.]+$/, '').toLowerCase()] ??= f.id;
  }
  state = { status: 'ready', bySlot, byFile };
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
  const id = s.bySlot[name] || (slot.default && s.byFile[slot.default.toLowerCase()]);
  if (id) return driveUrl(id, slot.size);
  return localByName[name] || null;
}

// Trả về { src, loading }. loading = đang chờ danh sách ảnh từ Drive.
export function useImage(name) {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  const src = resolveImage(name, s);
  return { src, loading: !src && s.status === 'loading' };
}

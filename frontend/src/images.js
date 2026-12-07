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

const PRIVATE_EXAM_DIR = /(?:^|\/)ket-qua-thi(?:\/|$)/i;
const LOCAL_CERTIFICATES = new Set(['cert-co-ban', 'cert-nang-cao', 'chung-chi-co-ban', 'chung-chi-nang-cao']);

function setManifest(files) {
  const bySlot = {};
  const byFile = {};
  for (const f of files) {
    const slot = f.name.replace(/\.[^.]+$/, '').toLowerCase();
    if (PRIVATE_EXAM_DIR.test((f.path || '').normalize('NFC')) || LOCAL_CERTIFICATES.has(slot)) continue;
    byFile[f.name.toLowerCase()] ??= f;
    bySlot[slot] ??= f;
  }
  state = { status: 'ready', bySlot, byFile };
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 2500);
  fetch('/drive/images.json', { cache: 'no-cache', signal: controller.signal })
    .then((r) => (r.ok ? r.json() : { files: [] }))
    .catch(() => ({ files: [] }))
    .then((d) => setManifest(Array.isArray(d?.files) ? d.files : []))
    .finally(() => clearTimeout(deadline));
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function resolveImage(name, s = state, { driveSize, fallbackSrc = localByName[name] } = {}) {
  const slot = SLOTS[name] || {};
  const f = s.bySlot[name] || (slot.default && s.byFile[slot.default.toLowerCase()]);
  if (!f) return fallbackSrc ?? null;
  // Bản WebP thu nhỏ giữ nền trong suốt. Giữ nguyên ảnh động và vectơ.
  if (driveSize && /\.(jpe?g|png|webp)$/i.test(f.name)) return driveUrl(f.id, driveSize);
  return driveUrl(f.id, slot.size || (/\.(png|svg|gif|webp)$/i.test(f.name) ? 's0' : undefined));
}

export function useImage(name, { waitForDrive = false, driveSize, fallbackSrc = localByName[name] } = {}) {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  const waiting = s.status === 'loading' && waitForDrive;
  const src = waiting ? null : resolveImage(name, s, { driveSize, fallbackSrc });
  return { src, fallbackSrc, loading: !src && s.status === 'loading' };
}

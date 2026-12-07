import { useEffect, useRef, useState } from 'react';

const SLOT_COUNT = 12;
const FLIGHT_SECONDS = 16;
const FLIGHT_ANIMATION = 'rf-photo-outward';

function decodePhoto(src) {
  const image = new Image();
  image.referrerPolicy = 'no-referrer';
  image.src = src;
  return image.decode().then(() => true, () => false);
}

export function prepareResultPhotos(session) {
  return Promise.all(session.photos.slice(0, SLOT_COUNT).map((photo) => decodePhoto(photo.src)));
}

function PhotoFlight({ session, paused, onscreen, leaving, entering, onDeparture, onOpen }) {
  const { photos } = session;
  const count = Math.min(photos.length, SLOT_COUNT);
  const [pool, setPool] = useState(() => ({
    indices: Array.from({ length: count }, (_, index) => index),
    next: count,
  }));
  const prepared = useRef(new Map());
  const ready = useRef(new Set());
  const date = session.date.split('-').reverse().join('/');

  // Thay ảnh ở điểm tụ sau khi ảnh kế tiếp đã giải mã xong.
  useEffect(() => {
    if (!onscreen || leaving || count === photos.length) return undefined;
    let active = true;
    async function prepareNext() {
      let remaining = 4;
      for (let offset = 0; active && remaining > 0 && offset < photos.length; offset++) {
        const index = (pool.next + offset) % photos.length;
        if (pool.indices.includes(index)) continue;
        if (!prepared.current.has(index)) {
          const result = decodePhoto(photos[index].src).then((decoded) => {
            if (decoded) ready.current.add(index);
            return decoded;
          });
          prepared.current.set(index, result);
        }
        if (await prepared.current.get(index)) remaining--;
      }
    }
    prepareNext();
    return () => { active = false; };
  }, [count, leaving, onscreen, photos, pool]);

  const replacePhoto = (event, slot) => {
    if (leaving || event.target !== event.currentTarget || event.animationName !== FLIGHT_ANIMATION || count === photos.length) return;
    setPool((state) => {
      const { indices, next } = state;
      for (let offset = 0; offset < photos.length; offset++) {
        const index = (next + offset) % photos.length;
        if (indices.includes(index) || !ready.current.has(index)) continue;
        const updated = indices.slice();
        updated[slot] = index;
        return { indices: updated, next: (index + 1) % photos.length };
      }
      return state;
    });
  };

  return (
    <div
      className="rf-photo-flight"
      data-count={count}
      data-paused={paused || !onscreen}
      data-leaving={leaving || undefined}
      data-entering={entering || undefined}
      aria-hidden={leaving || undefined}
      inert={leaving || undefined}
      style={{ '--rf-flight-duration': `${FLIGHT_SECONDS}s` }}
      onAnimationEnd={(event) => {
        if (leaving && event.target === event.currentTarget) onDeparture();
      }}
    >
      {pool.indices.map((index, slot) => {
        const left = slot % 2 === 0;
        const laneSize = left ? Math.ceil(count / 2) : Math.floor(count / 2);
        const phase = (Math.floor(slot / 2) + 0.5) / laneSize;

        return (
          <button
            key={slot}
            type="button"
            className="rf-photo-flight__item"
            tabIndex={-1}
            data-side={left ? 'left' : 'right'}
            aria-label={`Xem ảnh ${index + 1} trong ${photos.length}, đợt ${date}`}
            style={{
              '--rf-flight-side': left ? -1 : 1,
              '--rf-flight-delay': `-${phase * FLIGHT_SECONDS}s`,
            }}
            onClick={(event) => onOpen(index, event.currentTarget)}
            onAnimationIteration={(event) => replacePhoto(event, slot)}
          >
            <img
              src={photos[index].src}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              draggable="false"
            />
          </button>
        );
      })}
    </div>
  );
}

export default function ResultPhotoRunway({ session, previous, onDeparture, onOpen, reduced, suspended = false }) {
  const [paused, setPaused] = useState(false);
  const [onscreen, setOnscreen] = useState(true);
  const stage = useRef(null);

  useEffect(() => {
    if (!stage.current || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([entry]) => setOnscreen(entry.isIntersecting));
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  if (!session?.photos.length) return null;
  const layers = previous ? [previous, session] : [session];

  return (
    <div className="rf-photo-runway" role="group" aria-label="Ảnh kết quả thi">
      <div ref={stage} className="rf-photo-stage">
        {layers.map((layer) => (
          <PhotoFlight
            key={`${layer.date}-${layer.photos.length}`}
            session={layer}
            paused={paused || reduced || suspended}
            onscreen={onscreen}
            leaving={layer === previous}
            entering={Boolean(previous) && layer === session}
            onDeparture={onDeparture}
            onOpen={onOpen}
          />
        ))}
      </div>
      <div className="rf-photo-runway__controls">
        {!reduced && session.photos.length > 1 && (
          <button className="rf-photo-runway__toggle" type="button" onClick={() => setPaused((value) => !value)}>
            {paused ? 'Tiếp tục' : 'Tạm dừng'}
          </button>
        )}
        <button className="rf-photo-runway__open" type="button" onClick={(event) => onOpen(0, event.currentTarget)}>
          Xem ảnh
        </button>
      </div>
    </div>
  );
}

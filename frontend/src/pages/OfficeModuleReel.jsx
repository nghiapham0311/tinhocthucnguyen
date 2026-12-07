import { useLayoutEffect, useRef, useState } from 'react';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

export default function OfficeModuleReel({ modules }) {
  const cards = useRef([]);
  const motion = useRef({ position: 0, target: 0, frame: 0, time: 0, pointer: null, active: 0 });
  const [active, setActive] = useState(0);
  const state = motion.current;
  const count = modules.length;
  const wrap = (index) => ((index % count) + count) % count;
  const offsetFrom = (index, center) => wrap(index - center + count / 2) - count / 2;
  const reduced = () => window.matchMedia(REDUCED_MOTION).matches;

  function draw(position, bend = 0) {
    const current = wrap(Math.round(position));
    if (current !== state.active) {
      state.active = current;
      setActive(current);
    }

    cards.current.forEach((card, index) => {
      const offset = offsetFrom(index, position);
      const depth = Math.abs(offset);
      const opacity = Math.max(0, Math.min(1 - depth * .24, (2 - depth) * 1.35));
      card.style.setProperty('--mod-offset', offset);
      card.style.setProperty('--mod-yaw', `${offset * -15}deg`);
      card.style.setProperty('--mod-scale', 1 - depth * .18);
      card.style.setProperty('--mod-skew', `${bend * (1 - depth * .22)}deg`);
      card.style.opacity = opacity;
      card.style.zIndex = Math.round(100 - depth * 32);
      card.style.pointerEvents = opacity > .22 ? '' : 'none';
    });
  }

  function requestFrame() {
    if (!state.frame) state.frame = requestAnimationFrame(animate);
  }

  function animate(time) {
    state.frame = 0;
    const elapsed = state.time ? Math.min(time - state.time, 40) : 16;
    const previous = state.position;
    state.time = time;
    if (state.pointer?.dragging) {
      state.position = state.pointer.position;
    } else {
      const diff = state.target - previous;
      if (reduced() || Math.abs(diff) < .003) {
        state.position = state.target = wrap(state.target);
        state.time = 0;
        draw(state.position);
        return;
      }
      state.position += diff * (1 - Math.exp(-elapsed / 93));
      requestFrame();
    }
    const skew = (state.position - previous) / Math.max(elapsed, 10) * 640;
    draw(state.position, Math.max(-8, Math.min(8, skew)));
  }

  useLayoutEffect(() => {
    draw(state.position);
    return () => {
      cancelAnimationFrame(state.frame);
      state.frame = 0;
      state.time = 0;
    };
  }, []);

  function goTo(index) {
    state.target = index;
    if (reduced()) {
      cancelAnimationFrame(state.frame);
      state.frame = state.time = 0;
      state.position = state.target = wrap(index);
      draw(state.position);
    } else {
      requestFrame();
    }
  }

  function step(direction) {
    goTo(state.target + direction);
  }

  function down(event) {
    if (event.button !== 0 || !event.isPrimary) return;
    state.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function move(event) {
    const pointer = state.pointer;
    if (pointer?.id !== event.pointerId) return;
    const delta = event.clientX - pointer.x;
    if (!pointer.dragging) {
      if (Math.abs(delta) < Math.max(8, Math.abs(event.clientY - pointer.y))) return;
      event.currentTarget.setPointerCapture(pointer.id);
      event.currentTarget.dataset.dragging = '';
      pointer.dragging = true;
      pointer.start = pointer.position = state.position;
      pointer.index = Math.round(state.position);
      const stepPercent = Number.parseFloat(getComputedStyle(event.currentTarget).getPropertyValue('--mod-step'));
      pointer.stride = cards.current[0].offsetWidth * stepPercent / 100;
      state.target = pointer.index;
    }
    if (reduced()) return;
    pointer.position = pointer.start - delta / pointer.stride;
    requestFrame();
  }

  function end(event) {
    const pointer = state.pointer;
    if (pointer?.id !== event.pointerId) return;
    state.pointer = null;
    if (!pointer.dragging) return;
    delete event.currentTarget.dataset.dragging;
    const delta = event.clientX - pointer.x;
    const nearest = Math.round(pointer.position);
    const change = nearest === pointer.index ? (delta < 0 ? 1 : -1) : nearest - pointer.index;
    const selected = event.type === 'pointerup' && Math.abs(delta) >= 26 ? pointer.index + change : pointer.index;
    if (!reduced()) state.position = pointer.position;
    goTo(selected);
  }

  function select(index) {
    if (state.pointer?.dragging) return;
    const center = Math.round(state.position);
    goTo(center + offsetFrom(index, center));
  }

  return (
    <div className="office-mod-reel" role="group" aria-roledescription="băng thẻ" aria-label="Các học phần">
      <div
        id="office-mod-track"
        className="office-mod-track"
        tabIndex={0}
        aria-label="Dùng phím mũi tên để chuyển học phần"
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          step(event.key === 'ArrowLeft' ? -1 : 1);
        }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={(event) => {
          if (event.target === event.currentTarget) end(event);
        }}
        onPointerLeave={(event) => {
          if (!state.pointer?.dragging) end(event);
        }}
      >
        {modules.map((module, index) => (
          <button
            key={module.name}
            ref={(button) => { cards.current[index] = button; }}
            type="button"
            className="office-mod-card"
            tabIndex={-1}
            aria-current={index === active ? 'true' : undefined}
            aria-hidden={index === wrap(active + count / 2) ? 'true' : undefined}
            style={{ '--mod-color': module.color, '--mod-bg': module.bg }}
            onClick={() => select(index)}
          >
            <span className="mod-ico" aria-hidden="true">{module.icon}</span>
            <strong>{module.name}</strong>
            <span className="office-mod-detail">{module.text}</span>
          </button>
        ))}
      </div>
      <div className="office-mod-controls">
        <button type="button" aria-label="Học phần trước" aria-controls="office-mod-track" onClick={() => step(-1)}>
          <span aria-hidden="true">←</span>
        </button>
        <span role="status" aria-atomic="true">
          <span className="sr-only">{modules[active].name}, học phần </span>{active + 1} / {count}
        </span>
        <button type="button" aria-label="Học phần tiếp theo" aria-controls="office-mod-track" onClick={() => step(1)}>
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  );
}

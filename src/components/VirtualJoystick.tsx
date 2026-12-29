import { useCallback, useRef, useState } from 'react';

interface VirtualJoystickProps {
  scale: number;
  opacity: number;
  alignSide?: 'left' | 'right';
  onChange: (x: number, y: number, sprintLock: boolean) => void;
}

const BASE_RADIUS = 52;
const KNOB_MAX = 36;

/**
 * Multi-touch-safe analog virtual joystick for mobile portrait & landscape gameplay.
 * Captures its own pointer ID so the player can simultaneously drag the camera
 * with the right thumb and press ability/action buttons.
 */
export function VirtualJoystick({ scale, opacity, alignSide = 'left', onChange }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean; sprint: boolean }>({
    x: 0,
    y: 0,
    active: false,
    sprint: false,
  });

  const updateFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const el = baseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const maxPx = KNOB_MAX * (rect.width / (BASE_RADIUS * 2));
      const dist = Math.hypot(dx, dy);
      if (dist > maxPx && dist > 0) {
        dx = (dx / dist) * maxPx;
        dy = (dy / dist) * maxPx;
      }
      const nx = maxPx > 0 ? dx / maxPx : 0;
      const ny = maxPx > 0 ? -dy / maxPx : 0;
      const normMag = Math.hypot(nx, ny);
      const sprint = normMag > 0.88;
      setKnob({
        x: dx / Math.max(0.5, rect.width / (BASE_RADIUS * 2)),
        y: dy / Math.max(0.5, rect.width / (BASE_RADIUS * 2)),
        active: true,
        sprint,
      });
      onChange(nx, ny, sprint);
    },
    [onChange],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    e.stopPropagation();
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const release = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false, sprint: false });
    onChange(0, 0, false);
  };

  return (
    <div
      ref={baseRef}
      role="application"
      data-testid="virtual-joystick"
      aria-label="Virtual movement joystick"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={release}
      onPointerCancel={release}
      style={{
        width: BASE_RADIUS * 2,
        height: BASE_RADIUS * 2,
        transform: `scale(${scale})`,
        opacity,
      }}
      className={`pointer-events-auto relative touch-none rounded-full border-2 transition-colors ${
        alignSide === 'right' ? 'origin-bottom-right' : 'origin-bottom-left'
      } ${
        knob.sprint
          ? 'border-amber-400/80 bg-[#0b161c]/75'
          : knob.active
            ? 'border-teal-300/75 bg-[#0b161c]/72'
            : 'border-slate-400/45 bg-[#0b161c]/55'
      }`}
    >
      {/* Directional crosshair ticks */}
      <span className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 text-[9px] font-bold text-slate-300/60">
        ▲
      </span>
      <span className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 text-[9px] font-bold text-slate-300/60">
        ▼
      </span>
      <span className="pointer-events-none absolute top-1/2 left-1.5 -translate-y-1/2 text-[9px] font-bold text-slate-300/60">
        ◀
      </span>
      <span className="pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2 text-[9px] font-bold text-slate-300/60">
        ▶
      </span>

      {/* Inner sprint-threshold ring */}
      <div className="pointer-events-none absolute inset-[14px] rounded-full border border-dashed border-slate-300/20" />

      {/* Draggable thumb knob */}
      <div
        className={`pointer-events-none absolute top-1/2 left-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border shadow-lg transition-colors ${
          knob.sprint
            ? 'border-amber-200 bg-amber-400/90'
            : knob.active
              ? 'border-teal-100 bg-teal-400/85'
              : 'border-slate-200/70 bg-slate-200/45'
        }`}
        style={{
          transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))`,
        }}
      />
    </div>
  );
}

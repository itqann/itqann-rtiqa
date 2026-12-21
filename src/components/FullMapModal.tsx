import { useEffect, useRef } from 'react';
import { DISTRICTS, WORLD_HALF_SIZE } from '../core/catalog';
import { MatchSnapshot } from '../core/matchEngine';
import {
  BRIDGE_X_CENTERS,
  CITY_BUILDINGS,
  RECALL_STATIONS,
  RIVER_HALF_WIDTH,
  RIVER_Z_CENTER,
} from '../world/cityLayout';

interface FullMapModalProps {
  snapshot: MatchSnapshot;
  arabic: boolean;
  onPlacePin: (x: number, z: number) => void;
  onClose: () => void;
}

export function FullMapModal({ snapshot, arabic, onPlacePin, onClose }: FullMapModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const size = 460;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const toX = (wx: number) => ((wx + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * size;
    const toY = (wz: number) => ((wz + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * size;
    const scale = size / (WORLD_HALF_SIZE * 2);

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = snapshot.mapId === 'island' ? '#2c7e8c' : '#1b352e';
    ctx.fillRect(0, 0, size, size);

    if (snapshot.mapId === 'island') {
      ctx.fillStyle = '#8b7b55';
      ctx.fillRect(14, 14, size - 28, size - 28);
    }

    // River
    ctx.fillStyle = snapshot.mapId === 'island' ? '#14a6bf' : '#1f6f8e';
    ctx.fillRect(0, toY(RIVER_Z_CENTER - RIVER_HALF_WIDTH), size, RIVER_HALF_WIDTH * 2 * scale);

    // Bridges
    ctx.fillStyle = '#d1cbb9';
    for (const bx of BRIDGE_X_CENTERS) {
      ctx.fillRect(
        toX(bx - 4.5),
        toY(RIVER_Z_CENTER - RIVER_HALF_WIDTH - 1),
        9 * scale,
        (RIVER_HALF_WIDTH * 2 + 2) * scale,
      );
    }

    // Roads
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, toY(26) - 5, size, 10);
    ctx.fillRect(0, toY(-21) - 5, size, 10);
    ctx.fillRect(toX(-22.5) - 5, 0, 10, size);
    ctx.fillRect(toX(22.5) - 5, 0, 10, size);

    // Buildings (enterable highlighted in teal!)
    for (const b of CITY_BUILDINGS) {
      ctx.fillStyle = b.enterable ? '#0d9488' : 'rgba(148, 163, 184, 0.55)';
      ctx.fillRect(
        toX(b.x - b.halfW),
        toY(b.z - b.halfD),
        b.halfW * 2 * scale,
        b.halfD * 2 * scale,
      );
      if (b.enterable) {
        ctx.strokeStyle = '#99f6e4';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(
          toX(b.x - b.halfW),
          toY(b.z - b.halfD),
          b.halfW * 2 * scale,
          b.halfD * 2 * scale,
        );
      }
    }

    // District labels
    ctx.font = 'bold 11px "Cairo", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    for (const d of DISTRICTS) {
      ctx.fillText(arabic ? d.nameAr : d.nameEn, toX(d.x), toY(d.z) - 8);
    }

    // Recall Stations (emerald diamonds)
    for (const st of RECALL_STATIONS) {
      const rx = toX(st.x);
      const ry = toY(st.z);
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.moveTo(rx, ry - 6);
      ctx.lineTo(rx + 6, ry);
      ctx.lineTo(rx, ry + 6);
      ctx.lineTo(rx - 6, ry);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ecfdf5';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Safe Zone rings
    if (snapshot.mode !== 'explore') {
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.78)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(
        toX(snapshot.zone.targetCenterX),
        toY(snapshot.zone.targetCenterZ),
        Math.max(3, snapshot.zone.targetRadius * scale),
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(
        toX(snapshot.zone.centerX),
        toY(snapshot.zone.centerZ),
        Math.max(3, snapshot.zone.radius * scale),
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }

    // Airship flight path
    if (snapshot.airship.active) {
      ctx.strokeStyle = '#f8fafc';
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(toX(snapshot.airship.startX), toY(snapshot.airship.startZ));
      ctx.lineTo(toX(snapshot.airship.endX), toY(snapshot.airship.endZ));
      ctx.stroke();
      ctx.setLineDash([]);

      // Skyship marker
      const sx = toX(snapshot.airship.x);
      const sy = toY(snapshot.airship.z);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(sx, sy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Air drops / golden treasures
    for (const l of snapshot.loot) {
      if (l.opened || l.kind !== 'treasure') continue;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(toX(l.x), toY(l.z), 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Team Pings & Landing Pin
    for (const pg of snapshot.teamPings) {
      const px = toX(pg.x);
      const py = toY(pg.z);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(px, py, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Teammates & revealed rivals
    for (const e of snapshot.explorers) {
      if (e.isPlayer || e.status === 'eliminated') continue;
      const isMate = e.teamId === snapshot.player.teamId;
      if (!isMate && e.revealTimer <= 0) continue;
      ctx.fillStyle = isMate ? (e.status === 'downed' ? '#fbbf24' : '#38bdf8') : '#fb7185';
      ctx.beginPath();
      ctx.arc(toX(e.x), toY(e.z), isMate ? 5 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player heading arrow
    const px = toX(snapshot.player.x);
    const py = toY(snapshot.player.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-snapshot.player.heading + Math.PI);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [snapshot, arabic]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const wx = nx * (WORLD_HALF_SIZE * 2) - WORLD_HALF_SIZE;
    const wz = ny * (WORLD_HALF_SIZE * 2) - WORLD_HALF_SIZE;
    onPlacePin(wx, wz);
  };

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060f14]/82 p-4">
      <div
        dir={arabic ? 'rtl' : 'ltr'}
        className="w-full max-w-[520px] rounded-xl border border-teal-400/35 bg-[#0e1f27] p-4 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-50">
              {arabic ? 'الخريطة التكتيكية (M)' : 'Tactical Map (M)'}
            </h2>
            <p className="text-[11px] text-slate-300">
              {snapshot.phase === 'airship'
                ? arabic
                  ? 'انقر في أي مكان لتحديد نقطة الهبوط قبل القفز'
                  : 'Click anywhere to mark your Drop Pin'
                : arabic
                  ? 'انقر لوضع إشارة ضوئية لفريقك داخل العالم'
                  : 'Click to place a 3D Team Ping in the world'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700"
          >
            {arabic ? 'إغلاق' : 'Close'}
          </button>
        </div>

        <div className="flex justify-center">
          <canvas
            ref={canvasRef}
            width={size}
            height={size}
            onClick={handleClick}
            className="h-auto w-full max-w-[460px] cursor-crosshair rounded-lg border border-slate-700/70"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-teal-500" />
            {arabic ? 'مبانٍ قابلة للدخول' : 'Enterable Buildings'}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rotate-45 bg-emerald-400" />
            {arabic ? 'محطة استدعاء' : 'Recall Station'}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-400" />
            {arabic ? 'إمداد جوي / إشارة' : 'Air Drop / Ping'}
          </span>
        </div>
      </div>
    </div>
  );
}

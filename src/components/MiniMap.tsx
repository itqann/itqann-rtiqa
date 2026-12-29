import { useEffect, useRef } from 'react';
import { computeLoadoutStats, DISTRICTS, WORLD_HALF_SIZE } from '../core/catalog';
import { MatchSnapshot } from '../core/matchEngine';
import {
  BRIDGE_X_CENTERS,
  getTrainPose,
  RECALL_STATIONS,
  RIVER_HALF_WIDTH,
  RIVER_Z_CENTER,
  TRAIN_LOOP_HALF_X,
  TRAIN_LOOP_HALF_Z,
  WORLD_SKYTRAIN_STATIONS,
} from '../world/cityLayout';

interface MiniMapProps {
  snapshot: MatchSnapshot;
  arabic: boolean;
  isTouch?: boolean;
  onOpenFullMap?: () => void;
}

export function MiniMap({ snapshot, arabic, isTouch = false, onOpenFullMap }: MiniMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 148;
    const toX = (wx: number) => ((wx + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * size;
    const toY = (wz: number) => ((wz + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * size;
    const scale = size / (WORLD_HALF_SIZE * 2);

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = snapshot.mapId === 'island' ? '#2c7e8c' : '#1b352e';
    ctx.fillRect(0, 0, size, size);

    // Rail loop & moving train dot
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      toX(-TRAIN_LOOP_HALF_X),
      toY(-TRAIN_LOOP_HALF_Z),
      TRAIN_LOOP_HALF_X * 2 * scale,
      TRAIN_LOOP_HALF_Z * 2 * scale,
    );
    const train = getTrainPose(snapshot.elapsedSeconds);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(toX(train.x) - 2, toY(train.z) - 2, 4, 4);

    ctx.fillStyle = snapshot.mapId === 'island' ? '#14a6bf' : '#1f6f8e';
    ctx.fillRect(
      0,
      toY(RIVER_Z_CENTER - RIVER_HALF_WIDTH),
      size,
      RIVER_HALF_WIDTH * 2 * scale,
    );

    ctx.fillStyle = '#c8c3b3';
    for (const bx of BRIDGE_X_CENTERS) {
      ctx.fillRect(
        toX(bx - 4.2),
        toY(RIVER_Z_CENTER - RIVER_HALF_WIDTH - 1),
        8.4 * scale,
        (RIVER_HALF_WIDTH * 2 + 2) * scale,
      );
    }

    ctx.fillStyle = '#475569';
    ctx.fillRect(0, toY(26) - 2, size, 4);
    ctx.fillRect(0, toY(-21) - 2, size, 4);
    ctx.fillRect(toX(-22.5) - 2, 0, 4, size);
    ctx.fillRect(toX(22.5) - 2, 0, 4, size);
    // Outer regional avenues & beltways
    ctx.fillRect(toX(-84) - 1.5, 0, 3, size);
    ctx.fillRect(toX(84) - 1.5, 0, 3, size);
    ctx.fillRect(toX(-116), toY(-70) - 1.5, 232 * scale, 3);
    ctx.fillRect(toX(-116), toY(72) - 1.5, 232 * scale, 3);

    // 4 Sky-Train Station Platforms
    ctx.fillStyle = '#0ea5e9';
    for (const st of WORLD_SKYTRAIN_STATIONS) {
      ctx.fillRect(toX(st.x) - 2.5, toY(st.z) - 2.5, 5, 5);
    }

    ctx.fillStyle = 'rgba(226, 232, 240, 0.32)';
    for (const d of DISTRICTS) {
      ctx.beginPath();
      ctx.arc(toX(d.x), toY(d.z), d.id === 'home' ? 3.2 : 2.5, 0, Math.PI * 2);
      ctx.fillStyle = d.id === 'home' ? '#fbbf24' : 'rgba(226, 232, 240, 0.32)';
      ctx.fill();
    }

    // Recall stations
    ctx.fillStyle = '#10b981';
    for (const st of RECALL_STATIONS) {
      ctx.fillRect(toX(st.x) - 2.5, toY(st.z) - 2.5, 5, 5);
    }

    const player = snapshot.player;
    const stats = computeLoadoutStats(player.backpack, player.tools);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(toX(player.x), toY(player.z), stats.scanRange * scale, 0, Math.PI * 2);
    ctx.stroke();

    if (snapshot.mode !== 'explore') {
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.65)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(
        toX(snapshot.zone.targetCenterX),
        toY(snapshot.zone.targetCenterZ),
        Math.max(2, snapshot.zone.targetRadius * scale),
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(
        toX(snapshot.zone.centerX),
        toY(snapshot.zone.centerZ),
        Math.max(2, snapshot.zone.radius * scale),
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }

    if (snapshot.airship.active) {
      ctx.strokeStyle = 'rgba(248,250,252,0.75)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(toX(snapshot.airship.startX), toY(snapshot.airship.startZ));
      ctx.lineTo(toX(snapshot.airship.endX), toY(snapshot.airship.endZ));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    for (const l of snapshot.loot) {
      if (l.opened) continue;
      const d = Math.hypot(l.x - player.x, l.z - player.z);
      if (l.kind === 'treasure') {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(toX(l.x), toY(l.z), 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (d <= stats.scanRange) {
        ctx.fillStyle =
          l.kind === 'consumable' ? '#38bdf8' : l.kind === 'drop' ? '#a78bfa' : '#34d399';
        ctx.fillRect(toX(l.x) - 2, toY(l.z) - 2, 4, 4);
      }
    }

    for (const pg of snapshot.teamPings) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(toX(pg.x), toY(pg.z), 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const e of snapshot.explorers) {
      if (e.isPlayer || e.status === 'eliminated') continue;
      const isMate = e.teamId === player.teamId;
      const d = Math.hypot(e.x - player.x, e.z - player.z);
      if (!isMate && d > stats.scanRange && e.revealTimer <= 0) continue;
      ctx.fillStyle = isMate ? (e.status === 'downed' ? '#fbbf24' : '#38bdf8') : '#fb7185';
      ctx.beginPath();
      ctx.arc(toX(e.x), toY(e.z), isMate ? 3.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    }

    const px = toX(player.x);
    const py = toY(player.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-player.heading + Math.PI);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(4, 4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [snapshot]);

  const stats = computeLoadoutStats(snapshot.player.backpack, snapshot.player.tools);

  return (
    <button
      type="button"
      onClick={onOpenFullMap}
      className="cursor-pointer rounded-lg border border-teal-300/25 bg-[#0b161c]/90 p-1.5 text-left shadow-lg transition hover:border-teal-300/60"
      title={
        isTouch
          ? arabic ? 'افتح الخريطة الكاملة' : 'Open Tactical Map'
          : arabic ? 'افتح الخريطة الكاملة (M)' : 'Open Tactical Map (M)'
      }
    >
      <canvas
        ref={canvasRef}
        width={148}
        height={148}
        className="block h-[92px] w-[92px] rounded sm:h-[126px] sm:w-[126px] md:h-[144px] md:w-[144px]"
      />
      <div className="mt-1 flex items-center justify-between px-0.5 text-[9px] text-slate-300 font-mono-num sm:text-[10px]">
        <span>{arabic ? `كشف ${stats.scanRange}م` : `Scan ${stats.scanRange}m`}</span>
        <span className="text-teal-300">
          {isTouch
            ? arabic ? 'خريطة' : 'Map'
            : arabic ? 'خريطة (M)' : 'Map (M)'}
        </span>
      </div>
    </button>
  );
}

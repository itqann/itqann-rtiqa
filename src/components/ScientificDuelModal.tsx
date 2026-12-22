import { useEffect, useMemo, useState } from 'react';
import {
  BridgeChallenge,
  ChallengeKind,
  ChemistryChallenge,
  CodingChallenge,
  computeChemistryPh,
  DifficultyLevel,
  EnergyChallenge,
  generateChallenge,
  LinguisticsChallenge,
  OpticsChallenge,
  RoverCommand,
  ScientificChallenge,
  simulateRoverProgram,
  TriangulationChallenge,
  WaterChallenge,
} from '../core/challenges';
import { ExplorerState } from '../core/matchEngine';

interface ScientificDuelModalProps {
  rival: ExplorerState;
  playerKnowledgePower: number;
  rivalKnowledgePower: number;
  arabic: boolean;
  difficulty?: DifficultyLevel;
  forcedKind?: ChallengeKind;
  questContext?: {
    titleAr: string;
    titleEn: string;
    subtitleAr: string;
    subtitleEn: string;
  } | null;
  hideRivalTimer?: boolean;
  onFinish: (playerWon: boolean) => void;
  onCancel: () => void;
}

function BridgeSim({
  challenge,
  arabic,
  showHint,
  onSolved,
}: {
  challenge: BridgeChallenge;
  arabic: boolean;
  showHint: boolean;
  onSolved: () => void;
}) {
  const [mass, setMass] = useState(challenge.initialPlayerMass);
  const [dist, setDist] = useState(challenge.initialPlayerDist);
  const playerTorque = mass * dist;
  const diff = playerTorque - challenge.targetTorque;
  const balanced = diff === 0;
  const tiltDeg = Math.max(-18, Math.min(18, diff * 0.65));

  useEffect(() => {
    if (balanced) {
      const t = window.setTimeout(onSolved, 420);
      return () => window.clearTimeout(t);
    }
  }, [balanced, onSolved]);

  return (
    <div className="space-y-4">
      <div className="text-center text-sm text-slate-300">
        {arabic
          ? `وازن عزم العارضة! الحمل المقابل: ${challenge.rivalMass} كجم × ${challenge.rivalDist} م`
          : `Balance the beam torque! Left load: ${challenge.rivalMass} kg × ${challenge.rivalDist} m`}
      </div>

      {/* Interactive Physics Seesaw Beam */}
      <div className="relative flex h-44 items-center justify-center rounded-lg border border-teal-400/25 bg-[#0a1a22] overflow-hidden">
        {/* Subtle blueprint grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(to right, #38bdf8 1px, transparent 1px), linear-gradient(to bottom, #38bdf8 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
        <div
          className="relative h-3 w-72 rounded-full bg-gradient-to-r from-amber-400/80 via-teal-400 to-sky-400/80 shadow-lg transition-transform duration-200"
          style={{ transform: `rotate(${tiltDeg}deg)` }}
        >
          {/* Scale tick marks */}
          {[-4, -2, 0, 2, 4].map((t) => (
            <div
              key={t}
              className="absolute top-3 h-2 w-0.5 -translate-x-1/2 bg-slate-300/60"
              style={{ left: `${50 + (t / 6) * 44}%` }}
            />
          ))}
          {/* Left rival load */}
          <div
            className="absolute -top-9 flex h-9 w-11 -translate-x-1/2 items-center justify-center rounded-md border border-amber-200/70 bg-amber-500 text-xs font-bold text-slate-950 font-mono-num shadow"
            style={{ left: `${50 - (challenge.rivalDist / 6) * 44}%` }}
          >
            {challenge.rivalMass}kg
          </div>
          {/* Right player load */}
          <div
            className="absolute -top-9 flex h-9 w-11 -translate-x-1/2 items-center justify-center rounded-md border border-sky-200/70 bg-sky-400 text-xs font-bold text-slate-950 font-mono-num shadow"
            style={{ left: `${50 + (dist / 6) * 44}%` }}
          >
            {mass}kg
          </div>
        </div>
        {/* Fulcrum triangle */}
        <div
          className="absolute top-[52%] h-0 w-0"
          style={{
            borderLeft: '14px solid transparent',
            borderRight: '14px solid transparent',
            borderBottom: '26px solid #475569',
          }}
        />
        <div className="absolute bottom-2 flex items-center gap-4 text-xs font-mono-num">
          <span className="text-amber-300">
            {arabic ? 'المطلوب' : 'Target'}: {challenge.targetTorque} N·m
          </span>
          <span className={balanced ? 'text-emerald-400 font-bold' : 'text-sky-300'}>
            {arabic ? 'عزمك' : 'Yours'}: {playerTorque} N·m {balanced ? '✓' : ''}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block rounded border border-slate-700/60 bg-slate-900/60 p-3 text-xs">
          <div className="mb-1.5 flex justify-between">
            <span>{arabic ? 'كتلتك الموازنة' : 'Counterweight Mass'}</span>
            <span className="font-mono-num text-sky-300">{mass} kg</span>
          </div>
          <input
            type="range"
            min={2}
            max={12}
            step={1}
            value={mass}
            onChange={(e) => setMass(Number(e.target.value))}
            className="w-full accent-teal-400"
          />
        </label>
        <label className="block rounded border border-slate-700/60 bg-slate-900/60 p-3 text-xs">
          <div className="mb-1.5 flex justify-between">
            <span>{arabic ? 'المسافة من الارتكاز' : 'Lever Distance'}</span>
            <span className="font-mono-num text-sky-300">{dist} m</span>
          </div>
          <input
            type="range"
            min={1}
            max={6}
            step={1}
            value={dist}
            onChange={(e) => setDist(Number(e.target.value))}
            className="w-full accent-teal-400"
          />
        </label>
      </div>
      {showHint && (
        <div className="rounded border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {arabic
            ? `تلميح رافق: ابحث عن رقمين حاصل ضربهما ${challenge.targetTorque}.`
            : `Buddy hint: pick mass × distance equal to ${challenge.targetTorque}.`}
        </div>
      )}
    </div>
  );
}

function OpticsSim({
  challenge,
  arabic,
  showHint,
  onSolved,
}: {
  challenge: OpticsChallenge;
  arabic: boolean;
  showHint: boolean;
  onSolved: () => void;
}) {
  const [m1Slash, setM1Slash] = useState<'/' | '\\'>(challenge.m1.initialSlash);
  const [m2Slash, setM2Slash] = useState<'/' | '\\'>(challenge.m2.initialSlash);

  const path = useMemo(() => {
    const pts: [number, number][] = [];
    let c = 0;
    let r = challenge.startRow;
    let dc = 1;
    let dr = 0;
    pts.push([0, r + 0.5]);

    for (let step = 0; step < 12; step++) {
      pts.push([c + 0.5, r + 0.5]);
      if (c === challenge.m1.col && r === challenge.m1.row) {
        if (m1Slash === '\\') [dc, dr] = [dr, dc];
        else [dc, dr] = [-dr, -dc];
      } else if (c === challenge.m2.col && r === challenge.m2.row) {
        if (m2Slash === '\\') [dc, dr] = [dr, dc];
        else [dc, dr] = [-dr, -dc];
      }
      if (c === challenge.targetCol && r === challenge.targetRow) {
        return { pts, hit: true };
      }
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nc > 3 || nr < 0 || nr > 3) {
        pts.push([c + 0.5 + dc * 0.5, r + 0.5 + dr * 0.5]);
        return { pts, hit: false };
      }
      c = nc;
      r = nr;
    }
    return { pts, hit: false };
  }, [challenge, m1Slash, m2Slash]);

  useEffect(() => {
    if (path.hit) {
      const t = window.setTimeout(onSolved, 420);
      return () => window.clearTimeout(t);
    }
  }, [path.hit, onSolved]);

  const cellSize = 66;
  const poly = path.pts.map(([x, y]) => `${x * cellSize},${y * cellSize}`).join(' ');

  return (
    <div className="space-y-3">
      <div className="text-center text-sm text-slate-300">
        {arabic
          ? 'انقر على المرايا لتدويرها وتوجيه شعاع الضوء نحو المستقبِل الشمسي.'
          : 'Click the mirrors to rotate them and guide the beam into the solar receptor.'}
      </div>
      <div className="flex justify-center">
        <div
          className="relative rounded-lg border border-slate-700/70 bg-[#0d2028]"
          style={{ width: cellSize * 4, height: cellSize * 4 }}
        >
          {/* Grid lines */}
          <svg
            width={cellSize * 4}
            height={cellSize * 4}
            className="pointer-events-none absolute inset-0"
          >
            {[1, 2, 3].map((i) => (
              <g key={i} stroke="rgba(148,163,184,0.18)" strokeWidth="1">
                <line x1={i * cellSize} y1={0} x2={i * cellSize} y2={cellSize * 4} />
                <line x1={0} y1={i * cellSize} x2={cellSize * 4} y2={i * cellSize} />
              </g>
            ))}
            <polyline
              points={poly}
              fill="none"
              stroke={path.hit ? '#34d399' : '#38bdf8'}
              strokeWidth="10"
              strokeOpacity="0.22"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points={poly}
              fill="none"
              stroke={path.hit ? '#34d399' : '#7dd3fc'}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          {/* Laser Emitter */}
          <div
            className="absolute left-0 flex h-8 w-4 -translate-y-1/2 items-center justify-center rounded-r bg-sky-400"
            style={{ top: (challenge.startRow + 0.5) * cellSize }}
          />
          {/* Target Receptor */}
          <div
            className={`absolute flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 font-bold text-xs ${
              path.hit
                ? 'border-emerald-300 bg-emerald-500/40 text-emerald-100'
                : 'border-amber-400 bg-amber-500/20 text-amber-200'
            }`}
            style={{
              left: (challenge.targetCol + 0.5) * cellSize,
              top: (challenge.targetRow + 0.5) * cellSize,
            }}
          >
            ☼
          </div>

          {/* Mirror 1 */}
          <button
            type="button"
            onClick={() => setM1Slash((s) => (s === '\\' ? '/' : '\\'))}
            aria-label="Rotate mirror 1"
            className="absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded border border-teal-400/50 bg-slate-800/85 hover:bg-slate-700"
            style={{
              left: (challenge.m1.col + 0.5) * cellSize,
              top: (challenge.m1.row + 0.5) * cellSize,
            }}
          >
            <div
              className="h-1 w-9 rounded bg-teal-300 transition-transform duration-150"
              style={{ transform: `rotate(${m1Slash === '\\' ? 45 : -45}deg)` }}
            />
          </button>

          {/* Mirror 2 */}
          <button
            type="button"
            onClick={() => setM2Slash((s) => (s === '\\' ? '/' : '\\'))}
            aria-label="Rotate mirror 2"
            className="absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded border border-teal-400/50 bg-slate-800/85 hover:bg-slate-700"
            style={{
              left: (challenge.m2.col + 0.5) * cellSize,
              top: (challenge.m2.row + 0.5) * cellSize,
            }}
          >
            <div
              className="h-1 w-9 rounded bg-teal-300 transition-transform duration-150"
              style={{ transform: `rotate(${m2Slash === '\\' ? 45 : -45}deg)` }}
            />
          </button>
        </div>
      </div>
      {showHint && (
        <div className="rounded border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {arabic
            ? 'تلميح رافق: المرآة العلوية تعكس الشعاع للأسفل، والسفلية توجهه لليمين نحو الهدف.'
            : 'Buddy hint: top mirror reflects beam downward; bottom mirror sends it right.'}
        </div>
      )}
    </div>
  );
}

function WaterSim({
  challenge,
  arabic,
  showHint,
  onSolved,
}: {
  challenge: WaterChallenge;
  arabic: boolean;
  showHint: boolean;
  onSolved: () => void;
}) {
  const [intake, setIntake] = useState(challenge.initialIntake);
  const [filter, setFilter] = useState(challenge.initialFilter);
  const [drain, setDrain] = useState(challenge.initialDrain);

  const level = Math.max(0, Math.min(100, Math.round(50 + (intake - drain) * 0.65)));
  const purity = Math.max(
    0,
    Math.min(100, Math.round(filter * 0.85 + (100 - Math.abs(intake - 55)) * 0.25)),
  );
  const okLevel = Math.abs(level - challenge.targetLevel) <= 6;
  const okPurity = purity >= challenge.targetPurity;

  useEffect(() => {
    if (okLevel && okPurity) {
      const t = window.setTimeout(onSolved, 420);
      return () => window.clearTimeout(t);
    }
  }, [okLevel, okPurity, onSolved]);

  return (
    <div className="space-y-4">
      <div className="text-center text-sm text-slate-300">
        {arabic
          ? `اضبط الصمامات للوصول إلى منسوب ${challenge.targetLevel}% (±6) ونقاء ≥ ${challenge.targetPurity}%`
          : `Tune valves to reach level ${challenge.targetLevel}% (±6) and purity ≥ ${challenge.targetPurity}%`}
      </div>
      <div className="grid grid-cols-2 gap-4 rounded-lg border border-slate-700/70 bg-[#0d2028] p-4">
        <div className="flex flex-col items-center">
          <div className="relative h-28 w-20 overflow-hidden rounded-b-lg border-2 border-slate-500 bg-slate-950 shadow-inner">
            <div
              className={`absolute bottom-0 w-full transition-all duration-200 ${okLevel ? 'bg-gradient-to-t from-emerald-600/90 to-emerald-300/85' : 'bg-gradient-to-t from-sky-600/90 to-cyan-300/85'}`}
              style={{ height: `${level}%` }}
            >
              <div className="h-1.5 w-full bg-white/45 animate-pulse" />
            </div>
            <div
              className="absolute left-0 right-0 border-t-2 border-dashed border-amber-400"
              style={{ bottom: `${challenge.targetLevel}%` }}
            />
          </div>
          <div className="mt-2 text-xs font-mono-num">
            {arabic ? 'المنسوب' : 'Level'}: {level}% {okLevel ? '✓' : ''}
          </div>
        </div>
        <div className="flex flex-col items-center justify-center">
          <div className="text-3xl font-bold font-mono-num text-teal-300">{purity}%</div>
          <div className="text-xs text-slate-300">
            {arabic ? 'نقاء المياه' : 'Water Purity'} {okPurity ? '✓' : ''}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <label className="rounded border border-slate-700/60 bg-slate-900/60 p-2.5 text-xs">
          <div className="mb-1 flex justify-between">
            <span>{arabic ? 'الدخول' : 'Intake'}</span>
            <span className="font-mono-num">{intake}%</span>
          </div>
          <input type="range" min={0} max={100} value={intake} onChange={(e) => setIntake(Number(e.target.value))} className="w-full accent-sky-400" />
        </label>
        <label className="rounded border border-slate-700/60 bg-slate-900/60 p-2.5 text-xs">
          <div className="mb-1 flex justify-between">
            <span>{arabic ? 'الترشيح' : 'Filter'}</span>
            <span className="font-mono-num">{filter}%</span>
          </div>
          <input type="range" min={0} max={100} value={filter} onChange={(e) => setFilter(Number(e.target.value))} className="w-full accent-emerald-400" />
        </label>
        <label className="rounded border border-slate-700/60 bg-slate-900/60 p-2.5 text-xs">
          <div className="mb-1 flex justify-between">
            <span>{arabic ? 'التصريف' : 'Drain'}</span>
            <span className="font-mono-num">{drain}%</span>
          </div>
          <input type="range" min={0} max={100} value={drain} onChange={(e) => setDrain(Number(e.target.value))} className="w-full accent-amber-400" />
        </label>
      </div>
      {showHint && (
        <div className="rounded border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {arabic
            ? 'تلميح رافق: ارفع الترشيح فوق 80% واجعل الدخول أكبر قليلًا من التصريف.'
            : 'Buddy hint: push Filter above 80% and keep Intake slightly higher than Drain.'}
        </div>
      )}
    </div>
  );
}

function EnergySim({
  challenge,
  arabic,
  showHint,
  onSolved,
}: {
  challenge: EnergyChallenge;
  arabic: boolean;
  showHint: boolean;
  onSolved: () => void;
}) {
  const [voltage, setVoltage] = useState(challenge.initialVoltage);
  const [resistance, setResistance] = useState(challenge.initialResistance);
  const current = Number((voltage / Math.max(1, resistance)).toFixed(1));
  const ok = Math.abs(current - challenge.targetAmps) <= 0.15;

  useEffect(() => {
    if (ok) {
      const t = window.setTimeout(onSolved, 420);
      return () => window.clearTimeout(t);
    }
  }, [ok, onSolved]);

  return (
    <div className="space-y-4">
      <div className="text-center text-sm text-slate-300">
        {arabic
          ? `طبّق قانون أوم (I = V / R) لإيصال التيار إلى ${challenge.targetAmps} A بأمان`
          : `Use Ohm's Law (I = V / R) to stabilize current at ${challenge.targetAmps} A`}
      </div>
      <div className="flex items-center justify-around rounded-lg border border-slate-700/70 bg-[#0d2028] p-5 font-mono-num">
        <div className="text-center">
          <div className="text-xs text-slate-400">{arabic ? 'التيار الحالي' : 'Current'}</div>
          <div className={`text-3xl font-bold ${ok ? 'text-emerald-400' : 'text-sky-300'}`}>
            {current} A
          </div>
        </div>
        <div className="text-slate-500 text-2xl">=</div>
        <div className="text-center">
          <div className="text-xs text-slate-400">{arabic ? 'المستهدف' : 'Target'}</div>
          <div className="text-3xl font-bold text-amber-300">{challenge.targetAmps} A</div>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="rounded border border-slate-700/60 bg-slate-900/60 p-3 text-xs">
          <div className="mb-1 flex justify-between">
            <span>{arabic ? 'الجهد (V)' : 'Voltage (V)'}</span>
            <span className="font-mono-num text-amber-300">{voltage} V</span>
          </div>
          <input type="range" min={challenge.minVoltage} max={challenge.maxVoltage} step={1} value={voltage} onChange={(e) => setVoltage(Number(e.target.value))} className="w-full accent-amber-400" />
        </label>
        <label className="rounded border border-slate-700/60 bg-slate-900/60 p-3 text-xs">
          <div className="mb-1 flex justify-between">
            <span>{arabic ? 'المقاومة (Ω)' : 'Resistance (Ω)'}</span>
            <span className="font-mono-num text-teal-300">{resistance} Ω</span>
          </div>
          <input type="range" min={2} max={12} step={1} value={resistance} onChange={(e) => setResistance(Number(e.target.value))} className="w-full accent-teal-400" />
        </label>
      </div>
      {showHint && (
        <div className="rounded border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {arabic
            ? `تلميح رافق: اختر جهدًا يساوي تقريبًا المقاومة × ${challenge.targetAmps}.`
            : `Buddy hint: pick voltage close to resistance × ${challenge.targetAmps}.`}
        </div>
      )}
    </div>
  );
}

function TriangulationSim({
  challenge,
  arabic,
  showHint,
  onSolved,
}: {
  challenge: TriangulationChallenge;
  arabic: boolean;
  showHint: boolean;
  onSolved: () => void;
}) {
  const [picked, setPicked] = useState<{ x: number; y: number } | null>(null);
  const solved = picked && picked.x === challenge.targetX && picked.y === challenge.targetY;

  useEffect(() => {
    if (solved) {
      const t = window.setTimeout(onSolved, 420);
      return () => window.clearTimeout(t);
    }
  }, [solved, onSolved]);

  const cells = [];
  for (let y = 0; y < challenge.gridSize; y++) {
    for (let x = 0; x < challenge.gridSize; x++) {
      const isA = x === challenge.beaconA.x && y === challenge.beaconA.y;
      const isB = x === challenge.beaconB.x && y === challenge.beaconB.y;
      const isPick = picked && picked.x === x && picked.y === y;
      const dA = Math.hypot(x - challenge.beaconA.x, y - challenge.beaconA.y).toFixed(1);
      cells.push(
        <button
          key={`${x}-${y}`}
          type="button"
          onClick={() => setPicked({ x, y })}
          className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded border text-[11px] font-mono-num transition-colors ${
            isA || isB
              ? 'border-amber-400 bg-amber-500/25 text-amber-200 font-bold'
              : isPick
                ? solved
                  ? 'border-emerald-300 bg-emerald-500/40 text-emerald-100'
                  : 'border-rose-400 bg-rose-500/30 text-rose-100'
                : 'border-slate-700/70 bg-slate-900/70 text-slate-400 hover:bg-slate-800'
          }`}
          title={`(${x},${y}) dA=${dA}`}
        >
          {isA ? 'A' : isB ? 'B' : isPick ? (solved ? '✓' : '×') : `${x},${y}`}
        </button>,
      );
    }
  }

  return (
    <div className="space-y-3">
      <div className="text-center text-xs text-slate-300 sm:text-sm">
        {arabic
          ? `حدّد الإحداثي الذي يبعد ${challenge.beaconA.dist.toFixed(1)} عن (A) و ${challenge.beaconB.dist.toFixed(1)} عن (B)`
          : `Plot the point at distance ${challenge.beaconA.dist.toFixed(1)} from A and ${challenge.beaconB.dist.toFixed(1)} from B`}
      </div>
      <div className="flex justify-center">
        <div className="grid grid-cols-7 gap-1 rounded-lg border border-slate-700/70 bg-[#0d2028] p-2.5">
          {cells}
        </div>
      </div>
      {picked && !solved && (
        <div className="text-center text-xs font-mono-num text-rose-300">
          {arabic
            ? `الموقع (${picked.x},${picked.y}): بُعد A = ${Math.hypot(picked.x, picked.y).toFixed(1)} · بُعد B = ${Math.hypot(picked.x - 6, picked.y).toFixed(1)}`
            : `(${picked.x},${picked.y}): dA = ${Math.hypot(picked.x, picked.y).toFixed(1)} · dB = ${Math.hypot(picked.x - 6, picked.y).toFixed(1)}`}
        </div>
      )}
      {showHint && (
        <div className="rounded border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {arabic
            ? `تلميح رافق: العمود الصحيح قريب من X = ${challenge.targetX}.`
            : `Buddy hint: target column is X = ${challenge.targetX}.`}
        </div>
      )}
    </div>
  );
}

function ChemistrySim({
  challenge,
  arabic,
  showHint,
  onSolved,
}: {
  challenge: ChemistryChallenge;
  arabic: boolean;
  showHint: boolean;
  onSolved: () => void;
}) {
  const [baseDrops, setBaseDrops] = useState(challenge.initialBaseDrops);
  const [acidDrops, setAcidDrops] = useState(challenge.initialAcidDrops);
  const [catalyst, setCatalyst] = useState(challenge.initialCatalyst);

  const ph = computeChemistryPh(baseDrops, acidDrops);
  const phOk = Math.abs(ph - challenge.targetPh) <= 0.1;
  const catOk = catalyst === challenge.targetCatalyst;
  const solved = phOk && catOk;

  useEffect(() => {
    if (solved) {
      const t = window.setTimeout(onSolved, 420);
      return () => window.clearTimeout(t);
    }
  }, [solved, onSolved]);

  const liquidColor =
    ph < 6.4
      ? 'from-rose-500/90 to-amber-400/85'
      : ph > 7.6
        ? 'from-indigo-500/90 to-sky-400/85'
        : 'from-emerald-500/90 to-teal-300/85';

  return (
    <div className="space-y-4">
      <div className="text-center text-xs text-slate-300 sm:text-sm">
        {arabic
          ? `اضبط التفاعل للوصول إلى pH = ${challenge.targetPh.toFixed(1)} وقطرات المحفز = ${challenge.targetCatalyst}`
          : `Reach reaction equilibrium: target pH = ${challenge.targetPh.toFixed(1)} and Catalyst = ${challenge.targetCatalyst} drops`}
      </div>
      <div className="grid grid-cols-2 gap-4 rounded-lg border border-slate-700/70 bg-[#0d2028] p-4">
        <div className="flex flex-col items-center justify-center">
          <div className="relative h-28 w-20 overflow-hidden rounded-b-xl border-2 border-slate-400/70 bg-slate-950">
            <div
              className={`absolute bottom-0 w-full bg-gradient-to-t transition-all duration-200 ${liquidColor}`}
              style={{ height: `${Math.min(92, 24 + (baseDrops + acidDrops) * 3.5)}%` }}
            >
              <div className="h-1.5 w-full bg-white/40 animate-pulse" />
            </div>
          </div>
          <div className="mt-2 text-xs font-mono-num">
            pH: <span className={phOk ? 'font-bold text-emerald-400' : 'text-sky-300'}>{ph.toFixed(1)}</span>{' '}
            {phOk ? '✓' : `/ ${challenge.targetPh.toFixed(1)}`}
          </div>
        </div>
        <div className="flex flex-col items-center justify-center text-center">
          <div className="text-xs text-slate-400">{arabic ? 'نشاط المحفز' : 'Catalyst State'}</div>
          <div className={`mt-1 text-3xl font-bold font-mono-num ${catOk ? 'text-emerald-400' : 'text-amber-300'}`}>
            {catalyst} / {challenge.targetCatalyst}
          </div>
          <div className="mt-1 text-[11px] text-slate-300">
            {solved
              ? arabic ? 'تفاعل مستقر ✓' : 'Equilibrium Reached ✓'
              : arabic ? 'عدّل القطرات أدناه' : 'Adjust drops below'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <label className="rounded border border-slate-700/60 bg-slate-900/60 p-2.5 text-xs">
          <div className="mb-1 flex justify-between">
            <span>{arabic ? 'قطرات القلوي (+pH)' : 'Base (+pH)'}</span>
            <span className="font-mono-num text-sky-300">{baseDrops}</span>
          </div>
          <input type="range" min={0} max={10} step={1} value={baseDrops} onChange={(e) => setBaseDrops(Number(e.target.value))} className="w-full accent-sky-400" />
        </label>
        <label className="rounded border border-slate-700/60 bg-slate-900/60 p-2.5 text-xs">
          <div className="mb-1 flex justify-between">
            <span>{arabic ? 'قطرات الحمض (-pH)' : 'Acid (-pH)'}</span>
            <span className="font-mono-num text-rose-300">{acidDrops}</span>
          </div>
          <input type="range" min={0} max={10} step={1} value={acidDrops} onChange={(e) => setAcidDrops(Number(e.target.value))} className="w-full accent-rose-400" />
        </label>
        <label className="rounded border border-slate-700/60 bg-slate-900/60 p-2.5 text-xs">
          <div className="mb-1 flex justify-between">
            <span>{arabic ? 'المحفز' : 'Catalyst'}</span>
            <span className="font-mono-num text-amber-300">{catalyst}</span>
          </div>
          <input type="range" min={0} max={5} step={1} value={catalyst} onChange={(e) => setCatalyst(Number(e.target.value))} className="w-full accent-amber-400" />
        </label>
      </div>
      {showHint && (
        <div className="rounded border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {arabic
            ? `تلميح رافق: كل زيادة بقطرة قلوي عن الحمض ترفع pH بمقدار 0.5 عن التعادل 7.0.`
            : `Buddy hint: each excess Base drop raises pH by +0.5 from neutral 7.0 (Acid lowers by -0.5).`}
        </div>
      )}
    </div>
  );
}

function CodingSim({
  challenge,
  arabic,
  showHint,
  onSolved,
}: {
  challenge: CodingChallenge;
  arabic: boolean;
  showHint: boolean;
  onSolved: () => void;
}) {
  const [commands, setCommands] = useState<RoverCommand[]>([]);
  const sim = useMemo(() => simulateRoverProgram(challenge, commands), [challenge, commands]);

  useEffect(() => {
    if (sim.reachedGoal) {
      const t = window.setTimeout(onSolved, 420);
      return () => window.clearTimeout(t);
    }
  }, [sim.reachedGoal, onSolved]);

  const dirGlyph = ['→', '↓', '←', '↑'][sim.finalDir] ?? '→';
  const obsSet = new Set(challenge.obstacles.map(([ox, oy]) => `${ox},${oy}`));
  const pathSet = new Set(sim.path.map(([px, py]) => `${px},${py}`));

  const appendCmd = (c: RoverCommand) => {
    setCommands((prev) => (prev.length >= challenge.maxSteps ? prev : [...prev, c]));
  };

  return (
    <div className="space-y-3">
      <div className="text-center text-xs text-slate-300 sm:text-sm">
        {arabic
          ? `برمج الروبوت للوصول إلى النجمة ★ خلال ${challenge.maxSteps} خطوات دون اصطدام`
          : `Program the rover to reach the Goal ★ within ${challenge.maxSteps} instructions`}
      </div>

      <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
        <div className="grid grid-cols-5 gap-1.5 rounded-lg border border-slate-700/70 bg-[#0d2028] p-2.5">
          {Array.from({ length: challenge.gridSize * challenge.gridSize }, (_, idx) => {
            const x = idx % challenge.gridSize;
            const y = Math.floor(idx / challenge.gridSize);
            const isRover = sim.finalX === x && sim.finalY === y;
            const isGoal = challenge.goalX === x && challenge.goalY === y;
            const isObs = obsSet.has(`${x},${y}`);
            const onPath = pathSet.has(`${x},${y}`);
            return (
              <div
                key={`${x}-${y}`}
                className={`flex h-10 w-10 items-center justify-center rounded border text-sm font-bold ${
                  isObs
                    ? 'border-rose-500/40 bg-rose-950/60 text-rose-300'
                    : isRover
                      ? sim.reachedGoal
                        ? 'border-emerald-300 bg-emerald-500 text-slate-950'
                        : 'border-sky-300 bg-sky-500 text-slate-950'
                      : isGoal
                        ? 'border-amber-400 bg-amber-500/25 text-amber-300'
                        : onPath
                          ? 'border-teal-400/50 bg-teal-500/15 text-teal-200'
                          : 'border-slate-700/60 bg-slate-900/70 text-slate-500'
                }`}
              >
                {isObs ? '■' : isRover ? dirGlyph : isGoal ? '★' : onPath ? '·' : ''}
              </div>
            );
          })}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => appendCmd('F')}
              className="cursor-pointer rounded bg-sky-500 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-sky-400"
            >
              {arabic ? 'تقدّم ↑' : 'Forward ↑'}
            </button>
            <button
              type="button"
              onClick={() => appendCmd('L')}
              className="cursor-pointer rounded bg-teal-500 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-teal-400"
            >
              {arabic ? 'يسار ↺' : 'Left ↺'}
            </button>
            <button
              type="button"
              onClick={() => appendCmd('R')}
              className="cursor-pointer rounded bg-amber-400 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
            >
              {arabic ? 'يمين ↻' : 'Right ↻'}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded border border-slate-700/70 bg-slate-900/70 p-2 min-h-[42px] max-w-[230px]">
            {commands.length === 0 ? (
              <span className="text-[11px] text-slate-400">
                {arabic ? 'أضف أوامر الحركة هنا...' : 'Queue commands here...'}
              </span>
            ) : (
              commands.map((c, i) => (
                <span key={i} className="rounded bg-slate-700 px-1.5 py-0.5 text-[11px] font-mono-num font-bold text-teal-200">
                  {c}
                </span>
              ))
            )}
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setCommands((p) => p.slice(0, -1))}
              className="cursor-pointer rounded bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
            >
              {arabic ? 'تراجع' : 'Undo'}
            </button>
            <button
              type="button"
              onClick={() => setCommands([])}
              className="cursor-pointer rounded bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
            >
              {arabic ? 'مسح' : 'Clear'}
            </button>
          </div>
          {sim.hitObstacle && (
            <div className="text-[11px] font-bold text-rose-300">
              {arabic ? 'اصطدم المسار بعائق — تراجع أو عدّل الاتجاه!' : 'Hit obstacle or boundary — adjust route!'}
            </div>
          )}
        </div>
      </div>

      {showHint && (
        <div className="rounded border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {arabic
            ? `تلميح رافق: استدر بالسهم ↺ أو ↻ لمواجهة الخانة المفتوحة أولًا ثم استخدم «تقدّم ↑».`
            : `Buddy hint: orient the rover arrow toward clear cells first, then step Forward.`}
        </div>
      )}
    </div>
  );
}

function LinguisticsSim({
  challenge,
  arabic,
  showHint,
  onSolved,
}: {
  challenge: LinguisticsChallenge;
  arabic: boolean;
  showHint: boolean;
  onSolved: () => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const solved = picked === challenge.correctIndex;

  useEffect(() => {
    if (solved) {
      const t = window.setTimeout(onSolved, 420);
      return () => window.clearTimeout(t);
    }
  }, [solved, onSolved]);

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-amber-400/30 bg-[#0d2028] p-4 text-center">
        <p className="text-sm font-bold text-slate-100 leading-relaxed">
          {arabic ? challenge.promptAr : challenge.promptEn}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {challenge.options.map((opt, idx) => {
          const isPick = picked === idx;
          const isCorrect = isPick && idx === challenge.correctIndex;
          const isWrong = isPick && idx !== challenge.correctIndex;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => setPicked(idx)}
              className={`cursor-pointer rounded-lg border p-3 text-start text-xs font-bold transition ${
                isCorrect
                  ? 'border-emerald-300 bg-emerald-500/30 text-emerald-100'
                  : isWrong
                    ? 'border-rose-400 bg-rose-500/25 text-rose-100'
                    : 'border-slate-700 bg-slate-900/75 text-slate-200 hover:border-teal-400/60 hover:bg-slate-800'
              }`}
            >
              {arabic ? opt.ar : opt.en}
            </button>
          );
        })}
      </div>
      {showHint && (
        <div className="rounded border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {arabic ? `تلميح رافق: ${challenge.clueAr}` : `Buddy hint: ${challenge.clueEn}`}
        </div>
      )}
    </div>
  );
}

export function ScientificDuelModal({
  rival,
  playerKnowledgePower,
  rivalKnowledgePower,
  arabic,
  difficulty = 'scholar',
  forcedKind,
  questContext,
  hideRivalTimer = false,
  onFinish,
  onCancel,
}: ScientificDuelModalProps) {
  const challenge: ScientificChallenge = useMemo(
    () => generateChallenge(forcedKind, difficulty),
    [forcedKind, difficulty],
  );
  const [rivalProgress, setRivalProgress] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [resolved, setResolved] = useState(false);

  // Player's knowledgePower slows rival slightly and gives more time!
  const rivalRate = useMemo(() => {
    const advantage = Math.max(-0.35, Math.min(0.45, (rivalKnowledgePower - playerKnowledgePower) / 90));
    return 4.6 * (1 + advantage); // ~20-26 seconds normally
  }, [playerKnowledgePower, rivalKnowledgePower]);

  useEffect(() => {
    if (resolved || hideRivalTimer) return;
    const timer = window.setInterval(() => {
      setRivalProgress((prev) => {
        const next = Math.min(100, prev + rivalRate * 0.15);
        if (next >= 100 && !resolved) {
          setResolved(true);
          window.setTimeout(() => onFinish(false), 300);
        }
        return next;
      });
    }, 150);
    return () => window.clearInterval(timer);
  }, [rivalRate, resolved, hideRivalTimer, onFinish]);

  const handlePlayerWin = () => {
    if (resolved) return;
    setResolved(true);
    onFinish(true);
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060f14]/82 p-4">
      <div
        dir={arabic ? 'rtl' : 'ltr'}
        className="w-full max-w-[600px] rounded-xl border border-teal-400/35 bg-[#0e1f27] p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-teal-300">
              {questContext
                ? arabic ? questContext.titleAr : questContext.titleEn
                : arabic ? 'مواجهة علمية تفاعلية' : 'Interactive Scientific Duel'}
              <span className="mx-1.5 text-slate-500">·</span>
              <span className="text-slate-300">
                {arabic ? rival.nameAr : rival.nameEn}
              </span>
            </div>
            <h2 className="mt-0.5 text-xl font-bold text-slate-50">
              {arabic ? challenge.titleAr : challenge.titleEn}
            </h2>
            {questContext && (
              <p className="mt-1 text-xs text-amber-200/90">
                {arabic ? questContext.subtitleAr : questContext.subtitleEn}
              </p>
            )}
          </div>
          {!hideRivalTimer && (
            <div className="text-end font-mono-num text-xs text-slate-300">
              <div>{arabic ? 'قوتك المعرفية' : 'Your Power'}: {playerKnowledgePower}</div>
              <div className="text-amber-300">
                {arabic ? 'المنافس' : 'Rival'}: {rivalKnowledgePower}
              </div>
            </div>
          )}
        </div>

        {/* Live rival progress bar */}
        {!hideRivalTimer && (
          <div className="mt-3 mb-4">
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-slate-300">
                {arabic ? 'تقدم المنافس نحو الحل' : 'Rival solving progress'}
              </span>
              <span className="font-mono-num text-rose-300">{Math.round(rivalProgress)}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-rose-400 transition-all duration-150"
                style={{ width: `${rivalProgress}%` }}
              />
            </div>
          </div>
        )}

        <div className={hideRivalTimer ? 'mt-4' : ''}>
          {challenge.kind === 'bridge' && (
            <BridgeSim challenge={challenge} arabic={arabic} showHint={showHint} onSolved={handlePlayerWin} />
          )}
          {challenge.kind === 'optics' && (
            <OpticsSim challenge={challenge} arabic={arabic} showHint={showHint} onSolved={handlePlayerWin} />
          )}
          {challenge.kind === 'water' && (
            <WaterSim challenge={challenge} arabic={arabic} showHint={showHint} onSolved={handlePlayerWin} />
          )}
          {challenge.kind === 'energy' && (
            <EnergySim challenge={challenge} arabic={arabic} showHint={showHint} onSolved={handlePlayerWin} />
          )}
          {challenge.kind === 'triangulation' && (
            <TriangulationSim challenge={challenge} arabic={arabic} showHint={showHint} onSolved={handlePlayerWin} />
          )}
          {challenge.kind === 'chemistry' && (
            <ChemistrySim challenge={challenge} arabic={arabic} showHint={showHint} onSolved={handlePlayerWin} />
          )}
          {challenge.kind === 'coding' && (
            <CodingSim challenge={challenge} arabic={arabic} showHint={showHint} onSolved={handlePlayerWin} />
          )}
          {challenge.kind === 'linguistics' && (
            <LinguisticsSim challenge={challenge} arabic={arabic} showHint={showHint} onSolved={handlePlayerWin} />
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-700/60 pt-3">
          <button
            type="button"
            onClick={() => setShowHint(true)}
            className="cursor-pointer rounded bg-amber-500/20 px-3.5 py-2 text-xs font-semibold text-amber-200 border border-amber-400/35 hover:bg-amber-500/30"
          >
            {arabic ? 'تلميح من رافق' : 'Buddy Hint'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            {questContext ? (arabic ? 'عودة' : 'Close') : arabic ? 'انسحاب تكتيكي' : 'Retreat'}
          </button>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { ResonanceElement, RESONANCE_META } from '../core/matchEngine';

interface LabPulseModalProps {
  arabic: boolean;
  onFinish: (success: boolean, element: ResonanceElement) => void;
  onClose: () => void;
}

type LabKind = 'ohm' | 'torque' | 'buoyancy';

/**
 * Fast, hands-on interactive field calibration (8–12s).
 * Not a school quiz: the player physically tunes real scientific variables
 * (Ohm's Law, Torque Equilibrium, or Archimedes Buoyancy) to earn a tactical Overcharge!
 */
export function LabPulseModal({ arabic, onFinish, onClose }: LabPulseModalProps) {
  const lab = useMemo(() => {
    const kinds: LabKind[] = ['ohm', 'torque', 'buoyancy'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    if (kind === 'ohm') {
      const targetR = [4, 5, 6, 8][Math.floor(Math.random() * 4)];
      const targetI = [2, 3, 4][Math.floor(Math.random() * 3)];
      return {
        kind: 'ohm' as const,
        element: 'energy' as ResonanceElement,
        targetV: targetR * targetI,
        resistance: targetR,
        targetI,
      };
    }
    if (kind === 'torque') {
      const mass = [4, 6, 8][Math.floor(Math.random() * 3)];
      const dist = [2, 3, 4][Math.floor(Math.random() * 3)];
      return {
        kind: 'torque' as const,
        element: 'physics' as ResonanceElement,
        leftTorque: mass * dist,
        leftMass: mass,
        leftDist: dist,
        counterMass: [4, 6, 8][Math.floor(Math.random() * 3)],
      };
    }
    // Archimedes buoyancy: object density vs fluid salinity density
    const targetDensity = [1.05, 1.15, 1.25][Math.floor(Math.random() * 3)];
    return {
      kind: 'buoyancy' as const,
      element: 'optics' as ResonanceElement,
      targetDensity,
    };
  }, []);

  const [valA, setValA] = useState(
    lab.kind === 'ohm' ? 6 : lab.kind === 'torque' ? 1 : 0.9,
  );
  const [done, setDone] = useState(false);

  const solved = useMemo(() => {
    if (lab.kind === 'ohm') {
      const current = valA / lab.resistance;
      return Math.abs(current - lab.targetI) < 0.08;
    }
    if (lab.kind === 'torque') {
      return Math.abs(lab.counterMass * valA - lab.leftTorque) < 0.5;
    }
    return Math.abs(valA - lab.targetDensity) < 0.03;
  }, [lab, valA]);

  useEffect(() => {
    if (solved && !done) {
      setDone(true);
      const t = window.setTimeout(() => onFinish(true, lab.element), 380);
      return () => window.clearTimeout(t);
    }
  }, [solved, done, lab.element, onFinish]);

  const elMeta = RESONANCE_META[lab.element];

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#050e12]/72 p-3">
      <div
        dir={arabic ? 'rtl' : 'ltr'}
        className="w-full max-w-[440px] rounded-xl border bg-[#0e1f27] p-4 shadow-2xl"
        style={{ borderColor: elMeta.color }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold" style={{ color: elMeta.color }}>
              {arabic
                ? `معايرة مختبرية ميدانية · ${elMeta.nameAr}`
                : `Field Lab Calibration · ${elMeta.nameEn}`}
            </div>
            <h3 className="mt-0.5 text-base font-extrabold text-slate-50">
              {lab.kind === 'ohm'
                ? arabic
                  ? `اضبط الجهد لتوليد ${lab.targetI} A`
                  : `Tune Voltage for ${lab.targetI} A`
                : lab.kind === 'torque'
                  ? arabic
                    ? `وازن عزم الرافعة (${lab.leftTorque} N·m)`
                    : `Balance Lever Torque (${lab.leftTorque} N·m)`
                  : arabic
                    ? `اضبط كثافة السائل (${lab.targetDensity.toFixed(2)} g/cm³)`
                    : `Tune Fluid Density (${lab.targetDensity.toFixed(2)} g/cm³)`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            {arabic ? 'إغلاق' : 'Close'}
          </button>
        </div>

        <div className="mt-3 rounded-lg border border-slate-700/70 bg-[#09161c] p-3 font-mono-num">
          {lab.kind === 'ohm' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>I = V / R ({lab.resistance}Ω)</span>
                <span className={`text-base font-extrabold ${solved ? 'text-emerald-400' : 'text-sky-300'}`}>
                  {(valA / lab.resistance).toFixed(2)} A / {lab.targetI}.00 A
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all ${solved ? 'bg-emerald-400' : 'bg-sky-400'}`}
                  style={{ width: `${Math.min(100, (valA / Math.max(1, lab.targetV * 1.4)) * 100)}%` }}
                />
              </div>
              <label className="block text-xs text-slate-200">
                <div className="mb-1 flex justify-between">
                  <span>{arabic ? 'الجهد الكهربائي (V)' : 'Voltage (V)'}</span>
                  <span className="font-bold text-amber-300">{valA} V</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={36}
                  step={1}
                  value={valA}
                  onChange={(e) => setValA(Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
              </label>
            </div>
          )}

          {lab.kind === 'torque' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>{lab.leftMass}kg × {lab.leftDist}m = {lab.leftTorque}</span>
                <span className={`text-base font-extrabold ${solved ? 'text-emerald-400' : 'text-sky-300'}`}>
                  {lab.counterMass}kg × {valA.toFixed(1)}m = {(lab.counterMass * valA).toFixed(1)}
                </span>
              </div>
              <div className="flex h-12 items-center justify-center">
                <div
                  className="h-2 w-56 rounded-full bg-gradient-to-r from-amber-400 via-teal-300 to-sky-400 transition-transform duration-150"
                  style={{
                    transform: `rotate(${Math.max(-18, Math.min(18, (lab.counterMass * valA - lab.leftTorque) * 0.9))}deg)`,
                  }}
                />
              </div>
              <label className="block text-xs text-slate-200">
                <div className="mb-1 flex justify-between">
                  <span>{arabic ? 'ذراع الرافعة (م)' : 'Lever Arm (m)'}</span>
                  <span className="font-bold text-sky-300">{valA.toFixed(1)} m</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={8}
                  step={0.5}
                  value={valA}
                  onChange={(e) => setValA(Number(e.target.value))}
                  className="w-full accent-sky-400"
                />
              </label>
            </div>
          )}

          {lab.kind === 'buoyancy' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>{arabic ? 'مبدأ أرخميدس للطفو' : 'Archimedes Neutral Buoyancy'}</span>
                <span className={`text-base font-extrabold ${solved ? 'text-emerald-400' : 'text-amber-300'}`}>
                  {valA.toFixed(2)} / {lab.targetDensity.toFixed(2)}
                </span>
              </div>
              <div className="relative h-14 overflow-hidden rounded-lg border border-slate-700 bg-sky-950/70">
                <div
                  className="absolute left-1/2 h-5 w-10 -translate-x-1/2 rounded bg-amber-400 transition-all duration-150"
                  style={{
                    top: `${Math.max(4, Math.min(72, 38 + (lab.targetDensity - valA) * 140))}%`,
                  }}
                />
              </div>
              <label className="block text-xs text-slate-200">
                <div className="mb-1 flex justify-between">
                  <span>{arabic ? 'كثافة المحلول (g/cm³)' : 'Fluid Density (g/cm³)'}</span>
                  <span className="font-bold text-amber-300">{valA.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.85}
                  max={1.45}
                  step={0.05}
                  value={valA}
                  onChange={(e) => setValA(Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </label>
            </div>
          )}
        </div>

        <div className="mt-2.5 text-center text-[11px] text-teal-200">
          {solved
            ? arabic
              ? 'معايرة ناجحة! تفعيل فرط المعرفة ×1.45...'
              : 'Calibrated! Activating Overcharge ×1.45...'
            : arabic
              ? 'المكافأة: +45% قوة علمية · +30 درع · +38% شحن الإلهام'
              : 'Reward: +45% Science Power · +30 Shield · +38% Eureka Gauge'}
        </div>
      </div>
    </div>
  );
}

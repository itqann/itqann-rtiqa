import React, { useMemo, useState } from 'react';
import {
  ControlChallengeKind,
  evaluateAppliedControl,
  evaluateCognitiveMastery,
  evaluateWorldEventModifier,
  generateAppliedControlScenario,
  getAllDynamicRegions,
  getAllInnovationRecipes,
  getAllWorldEvents,
  INNOVATION_ELEMENTS,
  synthesizeInnovationPair,
  WorldEventDef,
} from '../core/dynamicPhenomenaAndInventionEngine';
import { DISCIPLINE_META, ScientificDiscipline } from '../core/scientificCombatEngine';

export interface DynamicProgressMetrics {
  recallAccuracy: number;
  controlAccuracy: number;
  unseenTransferSuccesses: number;
  discoveredInventions: string[];
}

interface DynamicLabEncounterModalProps {
  arabic: boolean;
  activeEvent: WorldEventDef;
  metrics: DynamicProgressMetrics;
  onSelectWorldEvent: (eventId: string) => void;
  onControlVerified: (payload: {
    discipline: ScientificDiscipline;
    accuracyRatio: number;
    shieldCharge: number;
    xpAwarded: number;
    seedId: string;
  }) => void;
  onInventionUnlocked: (payload: {
    recipeId: string;
    discipline: ScientificDiscipline;
    xpAwarded: number;
    nameAr: string;
    nameEn: string;
  }) => void;
  onClose: () => void;
}

type LabTab = 'control' | 'synthesis' | 'regions';

export const DynamicLabEncounterModal: React.FC<DynamicLabEncounterModalProps> = ({
  arabic,
  activeEvent,
  metrics,
  onSelectWorldEvent,
  onControlVerified,
  onInventionUnlocked,
  onClose,
}) => {
  const L = (ar: string, en: string) => (arabic ? ar : en);
  const [tab, setTab] = useState<LabTab>('control');
  const [ctrlKind, setCtrlKind] = useState<ControlChallengeKind>('prism_mirror_angle');
  const [ctrlSeed, setCtrlSeed] = useState(() => Math.floor(Date.now() % 100) + 1);
  const scenario = useMemo(() => generateAppliedControlScenario(ctrlKind, ctrlSeed), [ctrlKind, ctrlSeed]);
  const [dialValue, setDialValue] = useState<number>(() =>
    Math.round((scenario.minInput + scenario.maxInput) / 2),
  );
  const [ctrlFeedback, setCtrlFeedback] = useState<ReturnType<typeof evaluateAppliedControl> | null>(null);

  const [selA, setSelA] = useState<string>('elem-coil');
  const [selB, setSelB] = useState<string>('elem-magnet');
  const [synthResult, setSynthResult] = useState<ReturnType<typeof synthesizeInnovationPair> | null>(null);

  const allEvents = useMemo(() => getAllWorldEvents(), []);
  const allRegions = useMemo(() => getAllDynamicRegions(), []);
  const allRecipes = useMemo(() => getAllInnovationRecipes(), []);
  const cognitive = useMemo(
    () =>
      evaluateCognitiveMastery({
        recallAccuracy: metrics.recallAccuracy,
        controlAccuracy: metrics.controlAccuracy,
        unseenTransferSuccesses: metrics.unseenTransferSuccesses,
        discoveredInventionsCount: metrics.discoveredInventions.length,
      }),
    [metrics],
  );

  const switchControl = (kind: ControlChallengeKind, nextSeed = ctrlSeed + 3) => {
    const nextScenario = generateAppliedControlScenario(kind, nextSeed);
    setCtrlKind(kind);
    setCtrlSeed(nextSeed);
    setDialValue(Math.round((nextScenario.minInput + nextScenario.maxInput) / 2));
    setCtrlFeedback(null);
  };

  const handleEngageTool = () => {
    const res = evaluateAppliedControl(scenario, dialValue);
    setCtrlFeedback(res);
    if (res.success) {
      onControlVerified({
        discipline: scenario.discipline,
        accuracyRatio: res.accuracyRatio,
        shieldCharge: res.shieldCharge,
        xpAwarded: 48,
        seedId: scenario.id,
      });
    }
  };

  const handleSynthesize = () => {
    const out = synthesizeInnovationPair(selA, selB);
    setSynthResult(out);
    if (out.matched && out.recipe && !metrics.discoveredInventions.includes(out.recipe.id)) {
      onInventionUnlocked({
        recipeId: out.recipe.id,
        discipline: out.recipe.discipline,
        xpAwarded: out.discoveryXp,
        nameAr: out.recipe.nameAr,
        nameEn: out.recipe.nameEn,
      });
    }
  };

  // Live visual preview metrics
  const previewEval = evaluateAppliedControl(scenario, dialValue);
  const mirrorOutRad = ((dialValue - 90) * Math.PI) / 180;
  const targetOutRad = ((scenario.targetValue - 90) * Math.PI) / 180;
  const leverTiltDeg =
    ctrlKind === 'lever_fulcrum_balance'
      ? Math.max(-18, Math.min(18, ((previewEval.computedOutput - previewEval.targetOutput) / Math.max(1, previewEval.targetOutput)) * 30))
      : 0;

  return (
    <div
      dir={arabic ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040a10]/92 p-3 sm:p-4"
    >
      <div className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-teal-400/45 bg-[#08151f] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-teal-500/25 bg-[#061019] px-4 py-3">
          <div>
            <h2 className="text-sm font-black text-teal-200 sm:text-base">
              {L('المختبر الديناميكي والاكتشافات العلمية', 'Dynamic Lab, Physics Control & Inventions')}
            </h2>
            <p className="text-[11px] text-slate-400">
              {L(
                'تحكم مباشر بالأدوات، تركيب آمن للاختراعات، وتقييم الفهم الحقيقي دون عقوبات على التوقف',
                'Tune live physics controls, synthesize safe gadgets, and track genuine transfer mastery',
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-sky-400/40 bg-sky-950/60 px-2.5 py-1 text-[11px] font-bold text-sky-200">
              {activeEvent.icon} {L(activeEvent.nameAr, activeEvent.nameEn)}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label={L('إغلاق المختبر', 'Close Lab')}
              className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-800 bg-[#06111a] px-4 py-2">
          {[
            { id: 'control' as const, ar: 'التحكم الفيزيائي المباشر', en: 'Applied Control' },
            { id: 'synthesis' as const, ar: `اكتشاف وتركيب (${metrics.discoveredInventions.length}/${allRecipes.length})`, en: `Synthesis (${metrics.discoveredInventions.length}/${allRecipes.length})` },
            { id: 'regions' as const, ar: 'المناطق والأحداث + الإتقان', en: 'Regions, Events & Mastery' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                tab === t.id
                  ? 'border-teal-400 bg-teal-500 text-slate-950'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {L(t.ar, t.en)}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 sm:p-5">
          {tab === 'control' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'prism_mirror_angle' as const, ar: '◈ زاوية المرآة', en: '◈ Mirror Aim' },
                  { id: 'circuit_resistor_tuning' as const, ar: '⚡ مقاومة الدائرة', en: '⚡ Ohm Resistor' },
                  { id: 'lever_fulcrum_balance' as const, ar: '⚙ توازن الرافعة', en: '⚙ Lever Balance' },
                ].map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => switchControl(k.id)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${
                      ctrlKind === k.id
                        ? 'border-amber-300 bg-amber-500/20 text-amber-100'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {L(k.ar, k.en)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => switchControl(ctrlKind, ctrlSeed + 7)}
                  className="ms-auto cursor-pointer rounded-lg border border-sky-400/50 bg-sky-950/60 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-900"
                >
                  ↻ {L('سيناريو جديد', 'New Unseen Seed')}
                </button>
              </div>

              <div className="rounded-xl border border-teal-500/30 bg-[#0b1d2a] p-4">
                <div className="text-sm font-black text-slate-50">{L(scenario.titleAr, scenario.titleEn)}</div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{L(scenario.briefAr, scenario.briefEn)}</p>
                <div className="mt-1.5 text-[11px] text-teal-300">{L(scenario.formulaHintAr, scenario.formulaHintEn)}</div>

                {/* Live Interactive SVG Visualizer */}
                <div className="mt-3 flex items-center justify-center rounded-xl border border-slate-700/80 bg-[#061018] p-3">
                  {ctrlKind === 'prism_mirror_angle' && (
                    <svg viewBox="0 0 320 120" className="h-28 w-full max-w-[360px]">
                      <line x1="160" y1="20" x2="160" y2="100" stroke="#334155" strokeDasharray="4 4" strokeWidth="1.5" />
                      <rect x="128" y="96" width="64" height="8" rx="4" fill="#38bdf8" />
                      {/* Incoming beam */}
                      <line
                        x1={160 - Math.cos(targetOutRad) * 90}
                        y1={96 + Math.sin(targetOutRad) * 90}
                        x2="160"
                        y2="96"
                        stroke="#fbbf24"
                        strokeWidth="2.5"
                      />
                      {/* Target sensor */}
                      <circle
                        cx={160 + Math.cos(targetOutRad) * 84}
                        cy={96 + Math.sin(targetOutRad) * 84}
                        r="8"
                        fill={previewEval.success ? '#10b981' : '#f43f5e'}
                        opacity="0.9"
                      />
                      {/* Player tuned bounced beam */}
                      <line
                        x1="160"
                        y1="96"
                        x2={160 + Math.cos(mirrorOutRad) * 90}
                        y2={96 + Math.sin(mirrorOutRad) * 90}
                        stroke={previewEval.success ? '#34d399' : '#38bdf8'}
                        strokeWidth="3"
                      />
                      <text x="160" y="14" textAnchor="middle" fill="#94a3b8" fontSize="10">
                        {dialValue}° / Normal
                      </text>
                    </svg>
                  )}

                  {ctrlKind === 'circuit_resistor_tuning' && (
                    <div className="w-full max-w-[360px] space-y-2 text-center">
                      <div className="flex justify-between text-[11px] font-mono-num">
                        <span className="text-amber-300">V = {scenario.givenA}V</span>
                        <span className={previewEval.overloaded ? 'text-rose-400 font-black' : previewEval.success ? 'text-emerald-300 font-black' : 'text-sky-300'}>
                          I = {previewEval.computedOutput}A (Target {scenario.givenB}A)
                        </span>
                      </div>
                      <div className="relative h-4 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full transition-all duration-150 ${
                            previewEval.overloaded ? 'bg-rose-500' : previewEval.success ? 'bg-emerald-400' : 'bg-sky-400'
                          }`}
                          style={{ width: `${Math.min(100, (previewEval.computedOutput / Math.max(1, scenario.givenB * 1.8)) * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {ctrlKind === 'lever_fulcrum_balance' && (
                    <svg viewBox="0 0 320 110" className="h-28 w-full max-w-[360px]">
                      <polygon points="160,64 146,98 174,98" fill="#475569" />
                      <g transform={`rotate(${leverTiltDeg} 160 64)`}>
                        <rect x="44" y="59" width="232" height="10" rx="5" fill="#fb923c" />
                        <rect x="64" y="39" width="28" height="20" rx="3" fill="#64748b" />
                        <text x="78" y="53" textAnchor="middle" fill="#fff" fontSize="9">{scenario.givenA}</text>
                        <rect x="228" y="39" width="28" height="20" rx="3" fill={previewEval.success ? '#10b981' : '#0284c7'} />
                        <text x="242" y="53" textAnchor="middle" fill="#fff" fontSize="9">{previewEval.computedOutput}</text>
                      </g>
                    </svg>
                  )}
                </div>

                {/* Tactile Slider Control */}
                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>{L(scenario.parameterLabelAr, scenario.parameterLabelEn)}</span>
                    <span className="font-mono-num text-amber-300">
                      {dialValue} {scenario.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={scenario.minInput}
                    max={scenario.maxInput}
                    step={scenario.step}
                    value={dialValue}
                    onChange={(e) => {
                      setDialValue(Number(e.target.value));
                      setCtrlFeedback(null);
                    }}
                    className="w-full cursor-pointer accent-teal-400"
                  />
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleEngageTool}
                      className="cursor-pointer rounded-xl bg-teal-500 px-4 py-2 text-xs font-black text-slate-950 hover:bg-teal-400"
                    >
                      {L('تفعيل الأداة واختبار النتيجة ⚡', 'Engage Tool & Test ⚡')}
                    </button>
                  </div>
                </div>

                {ctrlFeedback && (
                  <div
                    className={`mt-3 rounded-xl border p-3 text-xs ${
                      ctrlFeedback.success
                        ? 'border-emerald-400/60 bg-emerald-950/60 text-emerald-100'
                        : 'border-amber-400/60 bg-amber-950/60 text-amber-100'
                    }`}
                  >
                    <div className="font-black">{L(ctrlFeedback.tacticalEffectAr, ctrlFeedback.tacticalEffectEn)}</div>
                    <div className="mt-1 opacity-90">{L(ctrlFeedback.explanationAr, ctrlFeedback.explanationEn)}</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'synthesis' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-700 bg-[#0b1d2a] p-3">
                  <div className="mb-2 text-xs font-bold text-teal-200">{L('العنصر الأول', 'Component A')}</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {INNOVATION_ELEMENTS.map((el) => (
                      <button
                        key={el.id}
                        type="button"
                        onClick={() => setSelA(el.id)}
                        className={`cursor-pointer rounded-lg border px-2 py-2 text-start text-[11px] font-bold ${
                          selA === el.id
                            ? 'border-teal-400 bg-teal-500/25 text-white'
                            : 'border-slate-700 bg-slate-900 text-slate-300'
                        }`}
                      >
                        {el.icon} {L(el.nameAr, el.nameEn)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-700 bg-[#0b1d2a] p-3">
                  <div className="mb-2 text-xs font-bold text-sky-200">{L('العنصر الثاني', 'Component B')}</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {INNOVATION_ELEMENTS.map((el) => (
                      <button
                        key={el.id}
                        type="button"
                        onClick={() => setSelB(el.id)}
                        className={`cursor-pointer rounded-lg border px-2 py-2 text-start text-[11px] font-bold ${
                          selB === el.id
                            ? 'border-sky-400 bg-sky-500/25 text-white'
                            : 'border-slate-700 bg-slate-900 text-slate-300'
                        }`}
                      >
                        {el.icon} {L(el.nameAr, el.nameEn)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSynthesize}
                className="w-full cursor-pointer rounded-xl bg-amber-400 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-300"
              >
                {L('تجربة الدمج العلمي الآمن 🔬', 'Simulate Safe Synthesis 🔬')}
              </button>

              {synthResult && (
                <div
                  className={`rounded-xl border p-3.5 text-xs ${
                    synthResult.matched
                      ? 'border-emerald-400/60 bg-emerald-950/60 text-emerald-100'
                      : 'border-slate-600 bg-slate-900/90 text-slate-200'
                  }`}
                >
                  {synthResult.recipe && (
                    <div className="mb-1 text-sm font-black text-amber-200">
                      ✨ {L(synthResult.recipe.nameAr, synthResult.recipe.nameEn)}
                    </div>
                  )}
                  <p className="leading-relaxed">{L(synthResult.explanationAr, synthResult.explanationEn)}</p>
                  {synthResult.recipe && (
                    <p className="mt-1 text-teal-200">{L(synthResult.recipe.combatUseAr, synthResult.recipe.combatUseEn)}</p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {allRecipes.map((r) => {
                  const unlocked = metrics.discoveredInventions.includes(r.id);
                  return (
                    <div
                      key={r.id}
                      className={`rounded-xl border p-3 text-xs ${
                        unlocked
                          ? 'border-emerald-400/50 bg-[#0b231e] text-slate-100'
                          : 'border-slate-800 bg-slate-900/70 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>{unlocked ? '✓ ' : '🔒 '}{L(r.nameAr, r.nameEn)}</span>
                        <span className="text-[10px] uppercase text-amber-300">{r.rarity}</span>
                      </div>
                      <p className="mt-1 text-[11px]">{unlocked ? L(r.combatUseAr, r.combatUseEn) : L('اكتشف التركيب في المختبر أعلاه.', 'Discover pair in simulator above.')}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'regions' && (
            <div className="space-y-4">
              {/* 4-Tier Cognitive Mastery Report */}
              <div className="rounded-xl border border-teal-400/40 bg-[#0b1d2a] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-teal-300">{L('تقييم الفهم الحقيقي (بدون عقوبة على التوقف)', 'True Mastery Report (Zero Break Penalties)')}</div>
                    <h3 className="text-base font-black text-slate-50">{L(cognitive.labelAr, cognitive.labelEn)}</h3>
                  </div>
                  <span className="rounded-xl bg-teal-500/20 px-3 py-1.5 font-mono-num text-sm font-black text-teal-200">
                    {cognitive.score}/100
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-200">{L(cognitive.reasonAr, cognitive.reasonEn)}</p>
                <p className="mt-1 text-[11px] text-amber-200">→ {L(cognitive.nextStepAr, cognitive.nextStepEn)}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div className="rounded-lg bg-slate-900 p-2">
                    <div className="text-slate-400">{L('التحكم العملي', 'Control')}</div>
                    <div className="font-mono-num font-black text-sky-300">{Math.round(metrics.controlAccuracy * 100)}%</div>
                  </div>
                  <div className="rounded-lg bg-slate-900 p-2">
                    <div className="text-slate-400">{L('مواقف جديدة', 'Transfer')}</div>
                    <div className="font-mono-num font-black text-emerald-300">{metrics.unseenTransferSuccesses}</div>
                  </div>
                  <div className="rounded-lg bg-slate-900 p-2">
                    <div className="text-slate-400">{L('اختراعات', 'Inventions')}</div>
                    <div className="font-mono-num font-black text-amber-300">{metrics.discoveredInventions.length}</div>
                  </div>
                </div>
              </div>

              {/* Dynamic World Events Switcher */}
              <div>
                <div className="mb-2 text-xs font-black text-slate-100">{L('الأحداث العالمية المتجددة (عادلة ومتماثلة للجميع)', 'Symmetrical Dynamic World Events')}</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {allEvents.map((ev) => {
                    const active = ev.id === activeEvent.id;
                    const boostInfo = evaluateWorldEventModifier(ev, ev.boostedDisciplines[0]);
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => onSelectWorldEvent(ev.id)}
                        className={`cursor-pointer rounded-xl border p-3 text-start text-xs transition ${
                          active
                            ? 'border-teal-400 bg-[#0d2d30] text-slate-50'
                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between font-black">
                          <span>{ev.icon} {L(ev.nameAr, ev.nameEn)}</span>
                          <span className="text-[10px] text-teal-300">{active ? L('نشط الآن', 'Active') : L('تفعيل', 'Preview')}</span>
                        </div>
                        <p className="mt-1 text-[11px] opacity-90">{L(ev.descriptionAr, ev.descriptionEn)}</p>
                        <div className="mt-1 text-[10px] text-amber-200">{L(boostInfo.tagAr, boostInfo.tagEn)}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 6 Scientific Regions */}
              <div>
                <div className="mb-2 text-xs font-black text-slate-100">{L('المناطق العلمية المتنوعة في العالم', 'Distinct Scientific World Regions')}</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {allRegions.map((reg) => {
                    const dMeta = DISCIPLINE_META[reg.specialtyDiscipline];
                    return (
                      <div key={reg.id} className="rounded-xl border border-slate-700 bg-[#0b1d2a] p-3 text-xs">
                        <div className="flex items-center justify-between font-black">
                          <span>{reg.icon} {L(reg.nameAr, reg.nameEn)}</span>
                          <span style={{ color: dMeta.colorHex }} className="text-[10px]">{dMeta.shortIcon} {L(dMeta.nameAr, dMeta.nameEn)}</span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-300">{L(reg.resourceAr, reg.resourceEn)}</p>
                        <p className="mt-0.5 text-[10px] text-teal-200">{L(reg.tacticAr, reg.tacticEn)}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

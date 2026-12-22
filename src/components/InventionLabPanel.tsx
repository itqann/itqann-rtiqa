import { useState } from 'react';
import { soundEngine } from '../core/audio';
import {
  evaluateLabPrototype,
  GRAND_EXPEDITIONS,
  LAB_BLUEPRINTS,
  LAB_COMPONENTS,
  PrototypeEvalResult,
} from '../core/advancedAiSystems';
import { getRobotPower } from '../core/progressionSystems';
import {
  advanceGrandExpedition,
  craftLabPrototype,
  PlayerProfile,
} from '../core/profileStore';

interface InventionLabPanelProps {
  profile: PlayerProfile;
  L: (ar: string, en: string) => string;
  onUpdateProfile: (
    updater: (prev: PlayerProfile) => PlayerProfile,
    announcement?: { ar: string; en: string },
  ) => void;
  onFastTravel: (x: number, z: number, label: string) => void;
  onFlash: (text: string, tone?: 'ok' | 'warn') => void;
}

export function InventionLabPanel({
  profile,
  L,
  onUpdateProfile,
  onFastTravel,
  onFlash,
}: InventionLabPanelProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [evalResult, setEvalResult] = useState<PrototypeEvalResult | null>(null);
  const robotPower = getRobotPower(profile.robotState).total;

  const toggleComponent = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const handleTestBuild = () => {
    if (selectedIds.length < 3) {
      setEvalResult(evaluateLabPrototype(selectedIds));
      return;
    }
    const out = craftLabPrototype(profile, selectedIds);
    setEvalResult(out.evalResult);
    if (out.evalResult.matchedBlueprint) {
      soundEngine.playQuestComplete();
      onUpdateProfile(
        (prev) => craftLabPrototype(prev, selectedIds).profile,
        out.newlyCrafted
          ? {
              ar: `اخترع «${out.evalResult.matchedBlueprint.titleAr}» في المختبر!`,
              en: `Invented "${out.evalResult.matchedBlueprint.titleEn}" in the Lab!`,
            }
          : undefined,
      );
      onFlash(
        out.newlyCrafted
          ? L(
              `تم اختراع «${out.evalResult.matchedBlueprint.titleAr}» وإضافة الأداة لحقيبتك!`,
              `Invented "${out.evalResult.matchedBlueprint.titleEn}"! Tool added to your kit.`,
            )
          : L('تم اختبار النموذج بنجاح (+15 خبرة)!', 'Prototype verified (+15 XP)!'),
      );
    } else {
      onFlash(L(out.evalResult.summaryAr, out.evalResult.summaryEn), 'warn');
    }
  };

  const handleAdvanceExpedition = (expeditionId: string) => {
    const check = advanceGrandExpedition(profile, expeditionId, robotPower);
    if (!check.ok) {
      if (check.reason === 'missing_tool') {
        onFlash(
          L(
            `تحتاج أولًا لاختراع «${check.missingToolAr ?? ''}» من المختبر أعلاه!`,
            `Craft "${check.missingToolEn ?? ''}" in the Lab above first!`,
          ),
          'warn',
        );
      } else if (check.reason === 'low_robot_power') {
        onFlash(
          L(
            'ارفع قدرة الروبوت «رافق» بالتدريب أو الوحدات لتأمين هذه المرحلة.',
            'Train or upgrade Robot Rafeq to safely pass this expedition stage.',
          ),
          'warn',
        );
      }
      return;
    }
    soundEngine.playQuestComplete();
    onUpdateProfile((prev) => advanceGrandExpedition(prev, expeditionId, robotPower).profile);
    onFlash(
      L(
        `أنجزت المرحلة! +${check.xpGain ?? 0} خبرة · +${check.coinsGain ?? 0} عملة`,
        `Stage complete! +${check.xpGain ?? 0} XP · +${check.coinsGain ?? 0} Coins`,
      ),
    );
  };

  const categories = [
    { id: 'power' as const, ar: 'الطاقة', en: 'Power' },
    { id: 'sensor' as const, ar: 'الحساسات', en: 'Sensors' },
    { id: 'structure' as const, ar: 'الهياكل', en: 'Structure' },
  ];

  return (
    <div className="space-y-4">
      {/* 1. Hands-on Invention Workbench */}
      <div className="rounded-xl border border-teal-400/35 bg-slate-900/65 p-3.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold text-teal-200">
              {L('مختبر الاختراع والتجربة العملية', 'Hands-on Invention & Experiment Lab')}
            </div>
            <p className="text-[10px] text-slate-300">
              {L(
                'ادمج 3 مكونات (طاقة + حساس + هيكل) لاختراع أدوات حقيقية تُستخدم في البعثات الكبرى.',
                'Combine 3 parts (Power + Sensor + Structure) to craft real tools for Grand Expeditions.',
              )}
            </p>
          </div>
          <span className="font-mono-num text-[10px] font-bold text-emerald-300">
            {profile.craftedInventions.length}/{LAB_BLUEPRINTS.length} {L('مخترع', 'Crafted')}
          </span>
        </div>

        <div className="grid gap-2 md:grid-cols-3">
          {categories.map((cat) => (
            <div key={cat.id} className="rounded-lg border border-slate-700/70 bg-slate-950/55 p-2">
              <div className="mb-1.5 text-[10px] font-bold text-sky-300">{L(cat.ar, cat.en)}</div>
              <div className="space-y-1">
                {LAB_COMPONENTS.filter((c) => c.category === cat.id).map((comp) => {
                  const chosen = selectedIds.includes(comp.id);
                  return (
                    <button
                      key={comp.id}
                      type="button"
                      onClick={() => toggleComponent(comp.id)}
                      className={`flex w-full cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-start text-[10px] font-semibold transition ${
                        chosen
                          ? 'bg-teal-500 text-slate-950'
                          : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm border border-white/25"
                        style={{ backgroundColor: comp.colorHex }}
                      />
                      <span>{L(comp.nameAr, comp.nameEn)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[10px] text-slate-300">
            {L(`المكونات المختارة (${selectedIds.length}/3):`, `Selected (${selectedIds.length}/3):`)}{' '}
            <span className="font-bold text-amber-200">
              {selectedIds
                .map((id) => {
                  const c = LAB_COMPONENTS.find((x) => x.id === id);
                  return c ? L(c.nameAr, c.nameEn) : id;
                })
                .join(' + ') || L('لا يوجد', 'None')}
            </span>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedIds([]);
                setEvalResult(null);
              }}
              className="cursor-pointer rounded bg-slate-800 px-3 py-1.5 text-[10px] font-bold text-slate-300 hover:bg-slate-700"
            >
              {L('تفريغ', 'Clear')}
            </button>
            <button
              type="button"
              onClick={handleTestBuild}
              className="cursor-pointer rounded bg-teal-500 px-3.5 py-1.5 text-[10px] font-extrabold text-slate-950 hover:bg-teal-400"
            >
              {L('تركيب واختبار النموذج', 'Assemble & Test')}
            </button>
          </div>
        </div>

        {evalResult && (
          <div className="mt-3 rounded-lg border border-slate-700 bg-slate-950/80 p-3">
            <div className="text-xs font-bold text-slate-100">{L(evalResult.summaryAr, evalResult.summaryEn)}</div>
            {evalResult.efficiency > 0 && (
              <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[10px] font-mono-num">
                <div className="rounded bg-slate-900 p-1.5">
                  <div className="text-sky-300">{L('الكفاءة', 'Efficiency')}</div>
                  <div className="text-sm font-extrabold text-slate-50">{evalResult.efficiency}%</div>
                </div>
                <div className="rounded bg-slate-900 p-1.5">
                  <div className="text-emerald-300">{L('الاستقرار', 'Stability')}</div>
                  <div className="text-sm font-extrabold text-slate-50">{evalResult.stability}%</div>
                </div>
                <div className="rounded bg-slate-900 p-1.5">
                  <div className="text-amber-300">{L('الأثر البيئي', 'Eco-Score')}</div>
                  <div className="text-sm font-extrabold text-slate-50">{evalResult.ecoScore}%</div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Quick Blueprint Hint Chips */}
        <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {LAB_BLUEPRINTS.map((bp) => {
            const crafted = profile.craftedInventions.includes(bp.id);
            return (
              <button
                key={bp.id}
                type="button"
                onClick={() => setSelectedIds([...bp.recipe])}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-start text-[10px] ${
                  crafted
                    ? 'border-emerald-400/50 bg-emerald-950/25 text-emerald-100'
                    : 'border-slate-700/60 bg-slate-950/50 text-slate-300 hover:border-teal-400/50'
                }`}
              >
                <span className="font-bold">{L(bp.titleAr, bp.titleEn)}</span>
                <span className="font-mono-num text-[9px] text-amber-300">
                  {crafted ? L('مخترع ✓', 'Owned ✓') : L('تحميل المخطط', 'Load Plan')}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Grand Multi-Stage Expeditions */}
      <div className="rounded-xl border border-amber-400/35 bg-slate-900/65 p-3.5">
        <div className="mb-2 flex items-center justify-between">
          <div className="text-xs font-extrabold text-amber-200">
            {L('البعثات الكبرى (بحرية / جوية / كهوف / آثار)', 'Grand Multi-Stage Expeditions')}
          </div>
          <span className="font-mono-num text-[10px] text-cyan-300">
            {L(`قدرة رافق الحالية: ${robotPower}`, `Rafeq Power: ${robotPower}`)}
          </span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {GRAND_EXPEDITIONS.map((exp) => {
            const stageIdx = profile.expeditionProgress[exp.id] ?? 0;
            const done = stageIdx >= exp.stages.length;
            const curStage = exp.stages[stageIdx];
            const hasTool =
              !curStage?.requiredToolId || profile.expeditionTools.includes(curStage.requiredToolId);
            const hasPower = !curStage || robotPower >= curStage.minRobotPower;
            const modeTag =
              exp.modeIcon === 'sea'
                ? L('بحرية', 'Sea')
                : exp.modeIcon === 'air'
                  ? L('جوية', 'Air')
                  : exp.modeIcon === 'cave'
                    ? L('كهوف', 'Cave')
                    : L('آثار', 'Ruins');
            return (
              <div
                key={exp.id}
                className={`rounded-lg border p-3 ${
                  done ? 'border-emerald-400/45 bg-emerald-950/20' : 'border-slate-700/70 bg-slate-950/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold text-teal-300">
                        {modeTag}
                      </span>
                      <span className="text-xs font-bold text-slate-100">{L(exp.titleAr, exp.titleEn)}</span>
                    </div>
                    <p className="mt-1 text-[10px] text-slate-300">{L(exp.summaryAr, exp.summaryEn)}</p>
                  </div>
                  <span className="shrink-0 font-mono-num text-[10px] font-bold text-amber-300">
                    {done ? '✓' : `${stageIdx + 1}/${exp.stages.length}`}
                  </span>
                </div>

                {!done && curStage && (
                  <div className="mt-2.5 space-y-1.5 rounded bg-slate-900/80 p-2 text-[10px]">
                    <div className="font-bold text-sky-200">{L(curStage.titleAr, curStage.titleEn)}</div>
                    <div className="text-slate-300">{L(curStage.descAr, curStage.descEn)}</div>
                    <div className="flex flex-wrap gap-1.5 pt-0.5 font-mono-num text-[9px]">
                      {curStage.requiredToolId && (
                        <span className={hasTool ? 'text-emerald-300' : 'text-amber-300'}>
                          {hasTool ? '✓' : '•'} {L(curStage.requiredToolNameAr ?? '', curStage.requiredToolNameEn ?? '')}
                        </span>
                      )}
                      <span className={hasPower ? 'text-emerald-300' : 'text-rose-300'}>
                        {hasPower ? '✓' : '•'} {L(`قدرة رافق ${curStage.minRobotPower}`, `Rafeq ${curStage.minRobotPower}`)}
                      </span>
                    </div>
                    <div className="flex gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onFastTravel(curStage.targetX, curStage.targetZ, L(curStage.titleAr, curStage.titleEn))}
                        className="flex-1 cursor-pointer rounded border border-sky-400/40 bg-sky-500/15 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-500/30"
                      >
                        {L('انتقال للموقع', 'Travel')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdvanceExpedition(exp.id)}
                        className="flex-1 cursor-pointer rounded bg-amber-400 py-1 text-[10px] font-extrabold text-slate-950 hover:bg-amber-300"
                      >
                        {L('تنفيذ المرحلة', 'Execute Stage')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

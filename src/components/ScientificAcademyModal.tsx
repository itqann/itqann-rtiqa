import { useMemo, useState } from 'react';
import {
  ALL_DISCIPLINES,
  DISCIPLINE_META,
  getZoneAt,
  ScientificDiscipline,
  WORLD_ZONES,
} from '../core/scientificCombatEngine';
import {
  getAdaptiveHint,
  getLessonForDiscipline,
  getOverallMasterySummary,
  LEARNER_TIERS,
  LearnerTier,
  LEARNING_STAGES,
  LearningStageId,
} from '../core/smartLearningEngine';
import { onlineClient } from '../core/onlineClient';
import { PlayerProfile } from '../core/profileStore';
import { getTacticalMechanic, SCIENTIFIC_COMBOS } from '../core/combatMechanicsRegistry';
import { FoundationsLabView } from './FoundationsLabView';
import { KnowledgeTreePanel } from './KnowledgeTreePanel';
import { ToolWorkbenchPanel } from './ToolWorkbenchPanel';
import { DynamicAdventureCard } from './DynamicAdventureCard';
import { KnowledgeDomainId } from '../core/knowledgeTreeEngine';
import { WeatherKind } from '../core/catalog';

interface ScientificAcademyModalProps {
  profile: PlayerProfile;
  arabic: boolean;
  playerX: number;
  playerZ: number;
  weather?: WeatherKind;
  initialTab?: 'learn' | 'foundations' | 'clash' | 'mastery' | 'tree' | 'workbench' | 'dynamic';
  initialDiscipline?: ScientificDiscipline;
  initialTreeDomain?: KnowledgeDomainId;
  initialTreeNodeId?: string | null;
  onChangeTier: (tier: LearnerTier) => void;
  onCompleteLearningStage: (
    discipline: ScientificDiscipline,
    stage: LearningStageId,
    accuracy: number,
  ) => void;
  onCompleteKnowledgeNode: (nodeId: string, accuracy: number) => void;
  onCraftCustomTool: (baseItemId: string, modAId: string, modBId: string) => { ok: boolean; reason?: string };
  onSelectActiveCustomTool: (toolId: string | null) => void;
  onCompleteDynamicAdventure: (xpGain: number, coinsGain: number, summaryMsg: string) => void;
  onRecordAssist: (discipline: ScientificDiscipline) => void;
  onClashComplete: (
    discipline: ScientificDiscipline,
    won: boolean,
    masteryXpGain: number,
    coinsGain: number,
  ) => void;
  onFastTravel?: (x: number, z: number) => void;
  isTouch?: boolean;
  onClose: () => void;
}

type AcademyTab = 'tree' | 'learn' | 'foundations' | 'workbench' | 'dynamic' | 'clash' | 'mastery';

export function ScientificAcademyModal({
  profile,
  arabic,
  playerX,
  playerZ,
  weather = 'clear',
  initialTab = 'tree',
  initialDiscipline = 'electricity',
  initialTreeDomain = 'physics',
  initialTreeNodeId = null,
  onChangeTier,
  onCompleteLearningStage,
  onCompleteKnowledgeNode,
  onCraftCustomTool,
  onSelectActiveCustomTool,
  onCompleteDynamicAdventure,
  onRecordAssist,
  onClashComplete,
  onFastTravel,
  isTouch = false,
  onClose,
}: ScientificAcademyModalProps) {
  const L = (ar: string, en: string) => (arabic ? ar : en);
  const [tab, setTab] = useState<AcademyTab>(initialTab);
  const [discipline, setDiscipline] = useState<ScientificDiscipline>(initialDiscipline);
  const [speaking, setSpeaking] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [learnToast, setLearnToast] = useState<string | null>(null);

  // Live Clash state
  const [clashRivalShield, setClashRivalShield] = useState(100);
  const [clashPlayerFocus, setClashPlayerFocus] = useState(100);
  const [clashRound, setClashRound] = useState(1);
  const [useBorrowedTool, setUseBorrowedTool] = useState(false);
  const [clashBusy, setClashBusy] = useState(false);
  const [clashStartTime, setClashStartTime] = useState(() => Date.now());
  const [clashLog, setClashLog] = useState<{
    won: boolean;
    msg: string;
    detail: string;
    loot?: string;
    equalized?: boolean;
  } | null>(null);

  const lesson = useMemo(() => getLessonForDiscipline(discipline), [discipline]);
  const [sliderVals, setSliderVals] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const s of lesson.sliders) init[s.id] = s.defaultValue;
    return init;
  });

  const switchDiscipline = (next: ScientificDiscipline) => {
    const nextLesson = getLessonForDiscipline(next);
    const init: Record<string, number> = {};
    for (const s of nextLesson.sliders) init[s.id] = s.defaultValue;
    setDiscipline(next);
    setSliderVals(init);
    setShowHint(false);
    setLearnToast(null);
    setClashStartTime(Date.now());
  };

  const evalRes = useMemo(
    () => lesson.evaluate(sliderVals, profile.learnerTier),
    [lesson, sliderVals, profile.learnerTier],
  );

  const currentZone = useMemo(() => getZoneAt(playerX, playerZ), [playerX, playerZ]);
  const tacticalSpec = useMemo(() => getTacticalMechanic(discipline), [discipline]);
  const masteryEntry = profile.disciplineMastery[discipline] ?? {
    masteryXp: 0,
    level: 1,
    stagesCompleted: [],
    correctStreak: 0,
    assistedUses: 0,
  };
  const summary = useMemo(
    () => getOverallMasterySummary(profile.disciplineMastery),
    [profile.disciplineMastery],
  );

  const rivalDiscipline = useMemo(() => {
    const idx = (ALL_DISCIPLINES.indexOf(discipline) + clashRound) % ALL_DISCIPLINES.length;
    return ALL_DISCIPLINES[idx];
  }, [discipline, clashRound]);

  const speakLesson = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setLearnToast(L('التشغيل الصوتي غير مدعوم في هذا المتصفح.', 'Speech synthesis not supported here.'));
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(arabic ? lesson.voiceScriptAr : lesson.voiceScriptEn);
      utter.lang = arabic ? 'ar-SA' : 'en-US';
      utter.rate = profile.learnerTier === 'kids' ? 0.88 : 0.98;
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeaking(false);
    }
  };

  const handleApplyLearning = (stage: LearningStageId) => {
    onCompleteLearningStage(discipline, stage, evalRes.accuracy);
    setLearnToast(
      evalRes.passed
        ? L(
            `ممتاز! أتقنت خطوة «${LEARNING_STAGES.find((s) => s.id === stage)?.labelAr}» واكتسبت خبرة مستقلة.`,
            `Awesome! Completed "${LEARNING_STAGES.find((s) => s.id === stage)?.labelEn}" and earned independent mastery.`,
          )
        : L(
            `سُجلت محاولتك (${Math.round(evalRes.accuracy * 100)}%). راجع تلميح «رافق» لتحقيق الإتقان الكامل.`,
            `Attempt logged (${Math.round(evalRes.accuracy * 100)}%). Check Rafeq's hint to reach full mastery.`,
          ),
    );
  };

  const handleFireScientificClash = async () => {
    if (clashBusy) return;
    setClashBusy(true);
    const elapsedSec = Math.max(2, Math.round((Date.now() - clashStartTime) / 1000));
    const arenaX = currentZone.duelsAllowed ? playerX : 0;
    const arenaZ = currentZone.duelsAllowed ? playerZ : 0;

    const api = await onlineClient.runScientificExchange({
      discipline,
      rivalDiscipline,
      accuracy: evalRes.accuracy,
      responseTimeSec: elapsedSec,
      gearBonusRatio: useBorrowedTool ? 0.12 : 0.16,
      x: arenaX,
      z: arenaZ,
      rivalLevel: Math.max(1, profile.level),
      isTemporaryBorrowedTool: useBorrowedTool,
    });

    setClashBusy(false);
    setClashStartTime(Date.now());

    if (!api.ok || !api.result) {
      setClashLog({
        won: false,
        msg: L('تعذر بدء المواجهة مباشرة الآن.', 'Could not execute clash exchange.'),
        detail: String(api.error || 'offline'),
      });
      return;
    }

    const r = api.result;
    setClashRivalShield((s) => Math.max(0, s - r.shieldDamageToRival));
    setClashPlayerFocus((f) => Math.max(15, Math.min(100, f + r.focusDelta)));
    setClashRound((n) => n + 1);
    onClashComplete(discipline, r.won, r.masteryXpGain, r.coinsGain);

    setClashLog({
      won: r.won,
      msg: arabic ? r.summaryAr : r.summaryEn,
      detail: L(
        `قوتك ${r.playerPower} ضد المنافس ${r.rivalPower} · رنين ×${r.resonanceMultiplier.toFixed(2)} · تأثير العتاد ${r.gearInfluencePercent}%`,
        `Power ${r.playerPower} vs ${r.rivalPower} · Resonance ×${r.resonanceMultiplier.toFixed(2)} · Gear ${r.gearInfluencePercent}%`,
      ),
      loot: api.temporaryLoot?.[0] ? (arabic ? api.temporaryLoot[0].labelAr : api.temporaryLoot[0].labelEn) : undefined,
      equalized: api.equalized,
    });
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060f14]/88 p-2 sm:p-4">
      <div
        dir={arabic ? 'rtl' : 'ltr'}
        className="flex max-h-[92vh] w-full max-w-[980px] flex-col overflow-hidden rounded-xl border border-teal-400/35 bg-[#0c1d25] shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-700/70 px-4 py-2.5 sm:px-5 sm:py-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-50 sm:text-lg">
              {L('الأكاديمية العلمية والمعركة المعرفية', 'Scientific Academy & Knowledge Clash')}
            </h2>
            <div className="text-[11px] text-teal-300 font-mono-num">
              {L(
                `تخصصات متقنة ${summary.masteredCount}/${summary.totalDisciplines} · متوسط الإتقان ${summary.avgLevel} · المنطقة: ${currentZone.nameAr}`,
                `Mastered ${summary.masteredCount}/${summary.totalDisciplines} · Avg Lv.${summary.avgLevel} · Zone: ${currentZone.nameEn}`,
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              try {
                window.speechSynthesis?.cancel();
              } catch {
                // ignore
              }
              onClose();
            }}
            className="cursor-pointer rounded bg-slate-800 px-3.5 py-1.5 text-xs font-bold text-slate-100 hover:bg-slate-700"
          >
            {L('إغلاق', 'Close')}
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-slate-700/60 bg-[#09151b] px-4 py-2">
          {([
            { id: 'tree', ar: 'شجرة المعرفة (10 مجالات)', en: 'Knowledge Tree (10 Domains)' },
            { id: 'learn', ar: 'التعليم التفاعلي (8 مراحل)', en: 'Smart Learning' },
            { id: 'workbench', ar: 'ورشة الأدوات', en: 'Tool Workbench' },
            { id: 'dynamic', ar: 'مغامرة متجددة', en: 'Dynamic Quest' },
            { id: 'foundations', ar: 'التأسيس الشامل', en: 'Foundations' },
            { id: 'clash', ar: 'المواجهة والتكتيك', en: 'Live Clash' },
            { id: 'mastery', ar: 'الإتقان والمناطق', en: 'Mastery & Zones' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              data-academy-tab={t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-teal-500 text-slate-950'
                  : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {L(t.ar, t.en)}
            </button>
          ))}
        </div>

        {/* Content Body */}
        <div className="rtiqa-scroll flex-1 overflow-y-auto p-3.5 sm:p-5">
          {tab === 'tree' && (
            <KnowledgeTreePanel
              profile={profile}
              arabic={arabic}
              initialDomain={initialTreeDomain}
              recommendedNodeId={initialTreeNodeId}
              onCompleteNode={onCompleteKnowledgeNode}
            />
          )}

          {tab === 'workbench' && (
            <ToolWorkbenchPanel
              profile={profile}
              arabic={arabic}
              onCraftCustomTool={onCraftCustomTool}
              onSelectActiveTool={onSelectActiveCustomTool}
            />
          )}

          {tab === 'dynamic' && (
            <DynamicAdventureCard
              arabic={arabic}
              weather={weather}
              onCompleteMission={onCompleteDynamicAdventure}
              onFastTravel={
                onFastTravel
                  ? (x, z) => {
                      onFastTravel(x, z);
                      onClose();
                    }
                  : undefined
              }
            />
          )}

          {/* Discipline Selector Strip (shared for Learn & Clash) */}
          {(tab === 'learn' || tab === 'clash') && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {ALL_DISCIPLINES.map((d) => {
                const m = DISCIPLINE_META[d];
                const active = discipline === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => switchDiscipline(d)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                      active
                        ? 'border-teal-300 bg-teal-500/25 text-slate-50'
                        : 'border-slate-700/70 bg-slate-900/70 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span>{m.shortIcon} </span>
                    <span>{L(m.nameAr, m.nameEn)}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* TAB 1: SMART LEARNING ENGINE */}
          {tab === 'learn' && (
            <div className="space-y-3.5">
              {/* Age / Level Tier Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700/60 bg-slate-900/60 p-2.5">
                <span className="text-[11px] font-semibold text-slate-300">
                  {L('المستوى التعليمي (تكييف الصعوبة والشرح):', 'Learner Tier (Adaptive Difficulty):')}
                </span>
                <div className="flex flex-wrap gap-1">
                  {LEARNER_TIERS.map((tier) => (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => onChangeTier(tier.id)}
                      className={`cursor-pointer rounded px-2.5 py-1 text-[11px] font-bold ${
                        profile.learnerTier === tier.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {L(tier.labelAr, tier.labelEn)} ({L(tier.skillBadgeAr, tier.skillBadgeEn)})
                    </button>
                  ))}
                </div>
              </div>

              {/* 8-Stage Learning Track */}
              <div className="flex flex-wrap gap-1">
                {LEARNING_STAGES.map((st, idx) => {
                  const done = masteryEntry.stagesCompleted.includes(st.id);
                  return (
                    <span
                      key={st.id}
                      className={`rounded border px-2 py-1 text-[10px] font-bold ${
                        done
                          ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-700 bg-slate-900/50 text-slate-400'
                      }`}
                    >
                      {idx + 1}. {L(st.labelAr, st.labelEn)} {done ? '✓' : ''}
                    </span>
                  );
                })}
              </div>

              {/* Discovery + Voice Card */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-sky-400/30 bg-[#0d222e] p-3.5">
                  <div className="mb-1 flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-sky-200">
                      {L(lesson.titleAr, lesson.titleEn)}
                    </h3>
                    <span className="rounded bg-slate-950/70 px-2 py-0.5 font-mono-num text-[11px] text-amber-300">
                      {lesson.formulaLabel}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-200">
                    {L(lesson.discoverAr, lesson.discoverEn)}
                  </p>
                  <p className="mt-2 rounded bg-slate-950/50 p-2 text-xs text-teal-200">
                    {L(lesson.explainAr, lesson.explainEn)}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={speakLesson}
                      className="cursor-pointer rounded bg-sky-500/25 border border-sky-400/50 px-3 py-1.5 text-[11px] font-bold text-sky-100 hover:bg-sky-500/35"
                    >
                      {speaking
                        ? L('جارٍ الشرح الصوتي...', 'Speaking...')
                        : L('استماع للشرح الصوتي', 'Listen (Voice)')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowHint((h) => !h)}
                      className="cursor-pointer rounded bg-amber-500/20 border border-amber-400/50 px-3 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30"
                    >
                      {L('تلميح «رافق» الذكي', 'Rafeq Smart Hint')}
                    </button>
                  </div>
                  {showHint && (
                    <div className="mt-2 rounded border border-amber-400/40 bg-amber-950/40 p-2 text-[11px] text-amber-100">
                      {getAdaptiveHint(discipline, evalRes.accuracy, arabic)}
                    </div>
                  )}
                </div>

                {/* Hands-on Interactive Simulation */}
                <div className="rounded-xl border border-teal-400/30 bg-[#0d2229] p-3.5">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-bold text-teal-200">
                      {L(lesson.goalLabelAr, lesson.goalLabelEn)}
                    </span>
                    <span className="font-mono-num text-amber-300">
                      {L(evalRes.targetTextAr, evalRes.targetTextEn)}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {lesson.sliders.map((s) => (
                      <label key={s.id} className="block text-xs">
                        <div className="mb-1 flex justify-between text-slate-200">
                          <span>{L(s.labelAr, s.labelEn)}</span>
                          <span dir="ltr" className="font-mono-num font-bold text-sky-300">
                            {sliderVals[s.id] ?? s.defaultValue} {s.unit}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={s.min}
                          max={s.max}
                          step={s.step}
                          value={sliderVals[s.id] ?? s.defaultValue}
                          onChange={(e) =>
                            setSliderVals((prev) => ({ ...prev, [s.id]: Number(e.target.value) }))
                          }
                          className="w-full accent-teal-400"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-950/70 px-3 py-2 text-xs font-mono-num">
                    <span className={evalRes.passed ? 'font-bold text-emerald-300' : 'text-sky-200'}>
                      {L(evalRes.readoutAr, evalRes.readoutEn)}
                    </span>
                    <span className={evalRes.passed ? 'text-emerald-400' : 'text-amber-300'}>
                      {Math.round(evalRes.accuracy * 100)}%
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleApplyLearning(evalRes.passed ? 'apply' : 'experiment')}
                      className="cursor-pointer rounded bg-teal-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-teal-300"
                    >
                      {evalRes.passed
                        ? L('تأكيد التطبيق واكتساب الإتقان', 'Confirm Mastery')
                        : L('تسجيل التجربة', 'Log Experiment')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleApplyLearning('transfer');
                        setTab('clash');
                      }}
                      className="cursor-pointer rounded border border-violet-400/60 bg-violet-500/20 px-3 py-1.5 text-xs font-bold text-violet-100 hover:bg-violet-500/30"
                    >
                      {L('اختبر مهاراتك في مواجهة', 'Enter Live Clash')}
                    </button>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 px-3 py-2 text-[11px] text-slate-300">
                <strong className="text-violet-300">{L('التطبيق في مواقف جديدة: ', 'Transfer Challenge: ')}</strong>
                {L(lesson.transferPromptAr, lesson.transferPromptEn)}
              </div>

              {learnToast && (
                <div className="rounded-lg border border-emerald-400/45 bg-emerald-950/50 px-3 py-2 text-xs font-semibold text-emerald-200">
                  {learnToast}
                </div>
              )}
            </div>
          )}

          {/* TAB 1.5: ZERO-TO-PRO FOUNDATIONS */}
          {tab === 'foundations' && (
            <FoundationsLabView
              arabic={arabic}
              learnerTier={profile.learnerTier}
              onCompleteStage={onCompleteLearningStage}
            />
          )}

          {/* TAB 2: LIVE SCIENTIFIC CLASH */}
          {tab === 'clash' && (
            <div className="space-y-3.5">
              {/* Arena Status Header */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="rounded-lg border border-teal-400/40 bg-slate-900/75 p-3">
                  <div className="mb-1 flex justify-between text-xs font-bold text-teal-200">
                    <span>{L('تركيزك العلمي', 'Your Scientific Focus')}</span>
                    <span className="font-mono-num">{clashPlayerFocus}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-teal-400 transition-all"
                      style={{ width: `${clashPlayerFocus}%` }}
                    />
                  </div>
                </div>
                <div className="rounded-lg border border-amber-400/40 bg-slate-900/75 p-3">
                  <div className="mb-1 flex justify-between text-xs font-bold text-amber-200">
                    <span>
                      {L(
                        `درع المنافس (${DISCIPLINE_META[rivalDiscipline].nameAr})`,
                        `Rival Shield (${DISCIPLINE_META[rivalDiscipline].nameEn})`,
                      )}
                    </span>
                    <span className="font-mono-num">{clashRivalShield}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-amber-400 transition-all"
                      style={{ width: `${clashRivalShield}%` }}
                    />
                  </div>
                </div>
              </div>

              {!currentZone.duelsAllowed && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-400/40 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-100">
                  <span>
                    {L(
                      'أنت داخل منطقة آمنة للتعلم — سيتم احتساب هذه الجولة داخل ساحة المواجهات المعرفية.',
                      'You are inside a Safe Learning zone — this live bout routes to the Grand Clash Arena.',
                    )}
                  </span>
                  {onFastTravel && (
                    <button
                      type="button"
                      onClick={() => {
                        onFastTravel(0, 4);
                        onClose();
                      }}
                      className="cursor-pointer rounded bg-emerald-400 px-2.5 py-1 text-[11px] font-bold text-slate-950"
                    >
                      {L('الانتقال للساحة التنافسية', 'Go to Clash Arena')}
                    </button>
                  )}
                </div>
              )}

              {/* Live Parameter Input for Non-Violent Scientific Action */}
              <div className="rounded-xl border border-amber-400/35 bg-[#121f28] p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-extrabold text-amber-200">
                    {L(`الجولة ${clashRound}: طبّق ${lesson.titleAr}`, `Round ${clashRound}: Apply ${lesson.titleEn}`)}
                  </div>
                  <span className="rounded bg-slate-950 px-2 py-0.5 font-mono-num text-[11px] text-sky-300">
                    {L(evalRes.targetTextAr, evalRes.targetTextEn)}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {lesson.sliders.map((s) => (
                    <label key={s.id} className="block rounded border border-slate-700/70 bg-slate-900/60 p-2.5 text-xs">
                      <div className="mb-1 flex justify-between">
                        <span>{L(s.labelAr, s.labelEn)}</span>
                        <span dir="ltr" className="font-mono-num font-bold text-sky-300">
                          {sliderVals[s.id] ?? s.defaultValue} {s.unit}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={s.min}
                        max={s.max}
                        step={s.step}
                        value={sliderVals[s.id] ?? s.defaultValue}
                        onChange={(e) =>
                          setSliderVals((prev) => ({ ...prev, [s.id]: Number(e.target.value) }))
                        }
                        className="w-full accent-amber-400"
                      />
                    </label>
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={useBorrowedTool}
                      onChange={(e) => setUseBorrowedTool(e.target.checked)}
                    />
                    {L(
                      'استخدام أداة مستعارة مؤقتة (محدودة ≤ 12% دون نقل الإتقان)',
                      'Use temporary borrowed tool (capped ≤ 12%, zero mastery transfer)',
                    )}
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs text-teal-200">
                      {L(`دقة التطبيق: ${Math.round(evalRes.accuracy * 100)}%`, `Accuracy: ${Math.round(evalRes.accuracy * 100)}%`)}
                    </span>
                    <button
                      type="button"
                      disabled={clashBusy}
                      onClick={handleFireScientificClash}
                      className="cursor-pointer rounded-lg bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
                    >
                      {clashBusy
                        ? L('جارٍ التحقق بالخادم...', 'Verifying on server...')
                        : L('إطلاق الموجة العلمية', 'Launch Scientific Pulse')}
                    </button>
                  </div>
                </div>
              </div>

              {clashLog && (
                <div
                  className={`rounded-xl border p-3.5 text-xs ${
                    clashLog.won
                      ? 'border-emerald-400/50 bg-emerald-950/40 text-emerald-100'
                      : 'border-rose-400/45 bg-rose-950/35 text-rose-100'
                  }`}
                >
                  <div className="font-extrabold">{clashLog.msg}</div>
                  <div className="mt-1 font-mono-num text-[11px] opacity-90">{clashLog.detail}</div>
                  {clashLog.loot && (
                    <div className="mt-1.5 rounded bg-slate-950/60 px-2.5 py-1 text-[11px] text-amber-200">
                      {L(`غنيمة مؤقتة من المباراة: ${clashLog.loot} (المقتنيات الدائمة محمية)`, `Temp Match Loot: ${clashLog.loot} (Permanent items protected)`)}
                    </div>
                  )}
                  {!clashLog.won && (
                    <button
                      type="button"
                      onClick={() => setTab('learn')}
                      className="mt-2 cursor-pointer rounded bg-sky-400 px-3 py-1 text-[11px] font-bold text-slate-950"
                    >
                      {L('راجع الدرس مع «رافق» وعُد للمواجهة', 'Review with Rafeq & Rematch')}
                    </button>
                  )}
                </div>
              )}

              {clashRivalShield <= 0 && (
                <div className="rounded-xl border border-amber-300/60 bg-amber-500/20 p-3 text-center text-sm font-extrabold text-amber-100">
                  {L('انتصار علمي حاسم! كسرت درع المنافس بمهارتك ومعرفتك.', 'Decisive Scientific Victory! You overcame the rival shield by skill.')}
                  <button
                    type="button"
                    onClick={() => {
                      setClashRivalShield(100);
                      setClashPlayerFocus(100);
                      setClashRound(1);
                      setClashLog(null);
                    }}
                    className="ms-3 cursor-pointer rounded bg-amber-300 px-3 py-1 text-xs font-bold text-slate-950"
                  >
                    {L('مواجهة جديدة', 'New Clash')}
                  </button>
                </div>
              )}

              {/* Discipline Tactical Mechanics & Synergy Combos Breakdown */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-sky-400/30 bg-slate-900/70 p-3 text-xs">
                  <div className="font-extrabold text-sky-200">
                    {L(tacticalSpec.titleAr, tacticalSpec.titleEn)} ·{' '}
                    <span className="font-mono-num text-[11px] text-amber-300">
                      {L(`مدى ${tacticalSpec.rangeMeters}م`, `${tacticalSpec.rangeMeters}m range`)}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-200">{L(tacticalSpec.howItWorksAr, tacticalSpec.howItWorksEn)}</p>
                  <div className="mt-2 space-y-1 text-[11px]">
                    <div className="text-emerald-300">
                      <strong>{L('الميزة: ', 'Advantage: ')}</strong>
                      {L(tacticalSpec.advantageAr, tacticalSpec.advantageEn)}
                    </div>
                    <div className="text-rose-300">
                      <strong>{L('نقطة الضعف: ', 'Weakness: ')}</strong>
                      {L(tacticalSpec.weaknessAr, tacticalSpec.weaknessEn)}
                    </div>
                    <div className="text-amber-200">
                      <strong>{L('المواجهة المضادة: ', 'Counterplay: ')}</strong>
                      {L(tacticalSpec.counterPlayAr, tacticalSpec.counterPlayEn)}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-amber-400/30 bg-slate-900/70 p-3 text-xs">
                  <div className="font-extrabold text-amber-200">
                    {isTouch
                      ? L('استراتيجيات الدمج والتآزر داخل القتال', 'In-World Tool Combos')
                      : L('استراتيجيات الدمج والتآزر داخل القتال [Tab]', 'In-World Tool Combos [Tab]')}
                  </div>
                  <div className="mt-2 space-y-1.5 text-[11px] text-slate-200">
                    {SCIENTIFIC_COMBOS.map((cb) => (
                      <div key={cb.id} className="border-b border-slate-800 pb-1 last:border-none">
                        <span className="font-bold text-teal-300">{L(cb.nameAr, cb.nameEn)}</span>
                        {' · '}
                        <span className="text-slate-300">{L(cb.effectAr, cb.effectEn)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: OWNERSHIP VS MASTERY & ZONES */}
          {tab === 'mastery' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-sky-400/35 bg-sky-950/35 p-3 text-xs text-sky-100">
                {L(
                  'مبدأ رتقاء التربوي: امتلاك أداة أو عبور جسر بناه لاعب آخر لا يمنحك الإتقان العلمي — الإتقان يُكتسب فقط بالفهم والتجربة والتطبيق المستقل.',
                  "Rtiqa's Core Rule: Holding a looted tool or crossing another player's bridge NEVER grants mastery — mastery comes only from independent learning and application.",
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {ALL_DISCIPLINES.map((d) => {
                  const m = DISCIPLINE_META[d];
                  const entry = profile.disciplineMastery[d] ?? {
                    masteryXp: 0,
                    level: 1,
                    stagesCompleted: [],
                    correctStreak: 0,
                    assistedUses: 0,
                  };
                  return (
                    <div key={d} className="rounded-lg border border-slate-700/70 bg-slate-900/70 p-3">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-100">
                        <span>{m.shortIcon} {L(m.nameAr, m.nameEn)}</span>
                        <span className="font-mono-num text-teal-300">Lv.{entry.level}</span>
                      </div>
                      <div className="mt-1 font-mono-num text-[11px] text-slate-300">
                        {L(`خبرة الإتقان: ${entry.masteryXp}`, `Mastery XP: ${entry.masteryXp}`)} · {entry.stagesCompleted.length}/8
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-amber-300">
                        <span>
                          {L(`استخدام بمساعدة غيرك: ${entry.assistedUses}`, `Assisted uses: ${entry.assistedUses}`)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRecordAssist(d)}
                          className="cursor-pointer rounded border border-slate-600 px-1.5 py-0.5 text-[10px] text-slate-200 hover:bg-slate-800"
                        >
                          {L('تجربة عبور', 'Log Assist')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <h3 className="mb-2 text-xs font-bold text-slate-200">
                  {L('خريطة تصنيف مناطق العالم (الآمنة / الاستكشافية / التنافسية)', 'World Zones Classification')}
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {WORLD_ZONES.map((z) => (
                    <div
                      key={z.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-700/70 bg-slate-900/65 p-3"
                    >
                      <div>
                        <div className="text-xs font-bold" style={{ color: z.colorHex }}>
                          {L(z.nameAr, z.nameEn)}
                        </div>
                        <div className="text-[11px] text-slate-300">{L(z.descAr, z.descEn)}</div>
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          {z.duelsAllowed
                            ? L('مواجهات مسموحة · غنائم مؤقتة فقط', 'Duels allowed · Temp loot only')
                            : L('منطقة آمنة للتعلم دون إقصاء', 'Safe Learning · No elimination')}
                        </div>
                      </div>
                      {onFastTravel && (
                        <button
                          type="button"
                          onClick={() => {
                            onFastTravel(z.centerX, z.centerZ);
                            onClose();
                          }}
                          className="shrink-0 cursor-pointer rounded bg-slate-700 px-2.5 py-1.5 text-[11px] font-bold text-slate-100 hover:bg-teal-600"
                        >
                          {L('انتقال', 'Go')}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

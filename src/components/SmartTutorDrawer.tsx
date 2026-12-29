import React, { useEffect, useMemo, useState } from 'react';
import { soundEngine } from '../core/audio';
import { KnowledgeDomainId, KnowledgeProgressMap } from '../core/knowledgeTreeEngine';
import { WeaknessStatsMap } from '../core/dynamicAdventuresAndTutor';
import { WeatherKind } from '../core/catalog';
import {
  buildTutorDiagnosticPlan,
  buildTutorLessons,
  diagnoseLearnerError,
  getLessonFactVsAbilityNote,
  TutorTier,
} from '../core/smartTutorCompanion';

interface SmartTutorDrawerProps {
  arabic: boolean;
  weaknessStats: WeaknessStatsMap;
  knowledgeProgress: KnowledgeProgressMap;
  weather: WeatherKind;
  seed: number;
  isTouch?: boolean;
  onPracticeDomain: (domainId: KnowledgeDomainId) => void;
  onOpenFoundations?: () => void;
  onClose: () => void;
}

const TIER_META: Record<TutorTier, { ar: string; en: string; color: string }> = {
  zero: { ar: 'من الصفر', en: 'From Zero', color: 'border-emerald-400/50 text-emerald-200 bg-emerald-500/15' },
  intermediate: { ar: 'متوسط', en: 'Intermediate', color: 'border-sky-400/50 text-sky-200 bg-sky-500/15' },
  pro: { ar: 'متقدم', en: 'Pro Loop', color: 'border-amber-400/50 text-amber-200 bg-amber-500/15' },
};

export const SmartTutorDrawer: React.FC<SmartTutorDrawerProps> = ({
  arabic,
  weaknessStats,
  knowledgeProgress,
  weather,
  seed,
  isTouch = false,
  onPracticeDomain,
  onOpenFoundations,
  onClose,
}) => {
  const L = (ar: string, en: string) => (arabic ? ar : en);

  const lessons = useMemo(() => buildTutorLessons(seed, weather), [seed, weather]);
  const plan = useMemo(
    () => buildTutorDiagnosticPlan(weaknessStats, knowledgeProgress, seed, weather),
    [weaknessStats, knowledgeProgress, seed, weather],
  );

  const [selectedLessonId, setSelectedLessonId] = useState<string>(plan.recommendedLessonId);
  const [sliderValue, setSliderValue] = useState<number>(() => {
    const initial = lessons.find((l) => l.id === plan.recommendedLessonId) ?? lessons[0];
    return initial.microSim.defaultVal;
  });
  const [showHint, setShowHint] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const activeLesson = useMemo(
    () => lessons.find((l) => l.id === selectedLessonId) ?? lessons[0],
    [lessons, selectedLessonId],
  );

  const simResult = activeLesson.microSim.evaluate(sliderValue);
  const errorDiagnosis = diagnoseLearnerError(activeLesson, sliderValue);
  const factVsAbility = getLessonFactVsAbilityNote(activeLesson);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleSelectLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId);
    const next = lessons.find((l) => l.id === lessonId);
    if (next) setSliderValue(next.microSim.defaultVal);
    setShowHint(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  };

  const handleToggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(
      arabic ? activeLesson.voiceScriptAr : activeLesson.voiceScriptEn,
    );
    utter.lang = arabic ? 'ar-SA' : 'en-US';
    utter.rate = 0.96;
    utter.volume = soundEngine.getTutorVoiceVolume();
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  return (
    <div
      data-testid="smart-tutor-drawer"
      dir={arabic ? 'rtl' : 'ltr'}
      className={`safe-hud-inset pointer-events-auto fixed bottom-[182px] top-14 z-40 flex w-[min(94vw,410px)] flex-col overflow-hidden rounded-2xl border border-sky-400/40 bg-[#07131a]/96 text-slate-100 shadow-2xl sm:bottom-[168px] sm:top-16 ${
        arabic ? 'right-3' : 'left-3'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/80 px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/15 text-lg">
            🎓
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-extrabold text-sky-100">
              {L('المعلم الذكي — رافق', 'Rafeq — Smart Tutor')}
            </h2>
            <p className="truncate text-[10px] text-slate-400">
              {isTouch
                ? L('مرافق تعليمي محلي بدون خدمات مدفوعة', 'Zero-cost local guide · Hints without spoilers')
                : L('مرافق تعليمي محلي بدون خدمات مدفوعة · [B]', 'Zero-cost local guide · Hints without spoilers [B]')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700"
          aria-label={L('إغلاق المعلم الذكي', 'Close Smart Tutor')}
        >
          ✕
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-xs">
        {/* Diagnostic Plan */}
        <div
          data-testid="tutor-diagnostic-banner"
          className="rounded-xl border border-teal-400/35 bg-teal-500/10 p-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-extrabold text-teal-200">
              {L('التشخيص التكيفي لمستواك', 'Adaptive Weakness Check')}
            </span>
            <span className="rounded border border-teal-400/40 bg-slate-950/60 px-2 py-0.5 font-mono-num text-[10px] font-bold text-teal-200">
              {L(plan.weakestDomainNameAr, plan.weakestDomainNameEn)} · {plan.accuracyPct}%
            </span>
          </div>
          <p className="mt-1.5 leading-relaxed text-slate-200">
            {L(plan.coachingAr, plan.coachingEn)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className={`rounded border px-2 py-0.5 text-[10px] font-bold ${TIER_META[plan.recommendedTier].color}`}>
              {L('المستوى المقترح:', 'Suggested Tier:')} {L(TIER_META[plan.recommendedTier].ar, TIER_META[plan.recommendedTier].en)}
            </span>
            <button
              type="button"
              onClick={() => handleSelectLesson(plan.recommendedLessonId)}
              className="cursor-pointer rounded bg-teal-500/20 px-2 py-0.5 text-[10px] font-bold text-teal-200 hover:bg-teal-500/35"
            >
              {L('افتح التمرين المقترح', 'Open Recommended Drill')}
            </button>
          </div>
        </div>

        {/* Lesson Tabs */}
        <div className="grid grid-cols-2 gap-1.5">
          {lessons.map((lesson) => {
            const active = lesson.id === activeLesson.id;
            const meta = TIER_META[lesson.tier];
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => handleSelectLesson(lesson.id)}
                className={`cursor-pointer rounded-lg border p-2 text-start transition ${
                  active
                    ? 'border-sky-400 bg-sky-500/20 text-white'
                    : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${meta.color}`}>
                    {L(meta.ar, meta.en)}
                  </span>
                </div>
                <div className="mt-1 line-clamp-2 text-[11px] font-bold leading-snug">
                  {L(lesson.titleAr, lesson.titleEn)}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Lesson Content */}
        <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/75 p-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-white">
                {L(activeLesson.titleAr, activeLesson.titleEn)}
              </h3>
              <p className="mt-1 leading-relaxed text-slate-300">
                {L(activeLesson.explanationAr, activeLesson.explanationEn)}
              </p>
            </div>
            {speechSupported && (
              <button
                type="button"
                onClick={handleToggleSpeech}
                className={`shrink-0 cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                  speaking
                    ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                    : 'border-sky-400/50 bg-sky-500/15 text-sky-200 hover:bg-sky-500/30'
                }`}
                title={L('استمع للشرح الصوتي', 'Listen to Voice Explanation')}
              >
                {speaking ? '⏹' : '🔊'} {speaking ? L('إيقاف', 'Stop') : L('استمع', 'Listen')}
              </button>
            )}
          </div>

          <div className="rounded-lg border border-slate-700/70 bg-slate-950/70 px-2.5 py-2 text-[11px] text-amber-200">
            <span className="font-bold">{L('مثال عملي:', 'Live Example:')} </span>
            {L(activeLesson.exampleAr, activeLesson.exampleEn)}
          </div>

          {/* Interactive Micro-Simulation */}
          <div
            className={`rounded-xl border p-3 transition ${
              simResult.ok
                ? 'border-emerald-400/60 bg-emerald-500/15'
                : 'border-slate-700 bg-slate-950/80'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="tutor-sim-slider" className="font-bold text-slate-100">
                {L(activeLesson.microSim.labelAr, activeLesson.microSim.labelEn)}
              </label>
              <span
                data-testid="tutor-sim-output"
                className={`rounded px-2 py-0.5 font-mono-num text-xs font-extrabold ${
                  simResult.ok
                    ? 'bg-emerald-500/30 text-emerald-200'
                    : 'bg-slate-800 text-sky-200'
                }`}
              >
                {simResult.outputDisplay}
                {activeLesson.microSim.unit && !simResult.outputDisplay.endsWith(activeLesson.microSim.unit)
                  ? ` ${activeLesson.microSim.unit}`
                  : ''}
              </span>
            </div>

            <div dir="ltr" className="mt-1 text-left font-mono-num text-[10px] text-slate-400">
              {L(activeLesson.microSim.formulaAr, activeLesson.microSim.formulaEn)}
            </div>

            <input
              id="tutor-sim-slider"
              data-testid="tutor-sim-slider"
              type="range"
              min={activeLesson.microSim.min}
              max={activeLesson.microSim.max}
              step={activeLesson.microSim.step}
              value={sliderValue}
              onChange={(e) => setSliderValue(Number(e.target.value))}
              className="mt-2.5 h-2 w-full cursor-pointer accent-sky-400"
            />
            <div className="mt-1 flex justify-between font-mono-num text-[9px] text-slate-500">
              <span>{activeLesson.microSim.min}</span>
              <span>{activeLesson.microSim.max}</span>
            </div>

            <p
              data-testid="tutor-sim-feedback"
              className={`mt-2 text-[11px] font-bold leading-snug ${
                simResult.ok ? 'text-emerald-200' : 'text-slate-300'
              }`}
            >
              {simResult.ok ? '✓ ' : ''}
              {L(simResult.feedbackAr, simResult.feedbackEn)}
            </p>
            <div
              data-testid="tutor-error-diagnosis"
              className={`mt-2 rounded-lg border px-2.5 py-1.5 text-[10px] leading-snug ${
                errorDiagnosis.category === 'aligned'
                  ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-100'
                  : 'border-amber-400/35 bg-amber-500/10 text-amber-100'
              }`}
            >
              <span className="font-extrabold">
                {L('تشخيص السبب: ', 'Error Diagnosis: ')}
              </span>
              {L(errorDiagnosis.causeAr, errorDiagnosis.causeEn)}{' '}
              <span className="text-slate-300">
                {L(errorDiagnosis.nextStepAr, errorDiagnosis.nextStepEn)}
              </span>
            </div>
          </div>

          {/* Science Fact vs Game Ability Separation */}
          <div
            data-testid="tutor-fact-vs-game"
            className="grid gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/70 p-2.5 text-[10px] leading-snug sm:grid-cols-2"
          >
            <div className="rounded-lg border border-sky-400/30 bg-sky-500/10 p-2 text-sky-100">
              {L(factVsAbility.factAr, factVsAbility.factEn)}
            </div>
            <div className="rounded-lg border border-purple-400/30 bg-purple-500/10 p-2 text-purple-100">
              {L(factVsAbility.gameAr, factVsAbility.gameEn)}
            </div>
          </div>

          {/* Non-spoiling Hint Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowHint((h) => !h)}
              className="cursor-pointer rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/20"
            >
              💡 {showHint ? L('إخفاء التلميح', 'Hide Hint') : L('تلميح بدون كشف الحل', 'Guided Hint')}
            </button>
            <div className="flex flex-wrap items-center gap-1.5">
              {onOpenFoundations && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenFoundations();
                    onClose();
                  }}
                  className="cursor-pointer rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-extrabold text-emerald-200 hover:bg-emerald-500/35"
                >
                  {L('معمل التأسيس والحروف', 'Foundations Lab')}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onPracticeDomain(plan.weakestDomainId);
                  onClose();
                }}
                className="cursor-pointer rounded-lg bg-sky-500 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 hover:bg-sky-400"
              >
                {L('تدرّب في شجرة المعرفة', 'Practice in Tree')}
              </button>
            </div>
          </div>
          {showHint && (
            <div className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-100">
              {L(activeLesson.hintAr, activeLesson.hintEn)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

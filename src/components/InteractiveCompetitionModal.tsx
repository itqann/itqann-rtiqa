import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CompetitionRound,
  evaluateCompetitionAnswer,
  generateCompetitionPlaylist,
} from '../core/interactiveCompetitionEngine';
import { DISCIPLINE_META, ScientificDiscipline } from '../core/scientificCombatEngine';
import { LEARNER_TIERS, LearnerTier } from '../core/smartLearningEngine';

interface InteractiveCompetitionModalProps {
  initialTier: LearnerTier;
  arabic: boolean;
  onTierChange: (tier: LearnerTier) => void;
  onRoundScored: (payload: {
    discipline: ScientificDiscipline;
    correct: boolean;
    xpAwarded: number;
    coinsAwarded: number;
    shieldDelta: number;
    damageMultiplier: number;
    masteryCredit: number;
  }) => void;
  onClose: () => void;
}

export const InteractiveCompetitionModal: React.FC<InteractiveCompetitionModalProps> = ({
  initialTier,
  arabic,
  onTierChange,
  onRoundScored,
  onClose,
}) => {
  const L = (ar: string, en: string) => (arabic ? ar : en);
  const [tier, setTier] = useState<LearnerTier>(initialTier);
  const [seed, setSeed] = useState(() => Math.floor(Date.now() % 1000));
  const [roundIdx, setRoundIdx] = useState(0);
  const [streak, setStreak] = useState(0);
  const [totalXp, setTotalXp] = useState(0);
  const [totalShield, setTotalShield] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [answered, setAnswered] = useState<{
    optionId: string;
    correct: boolean;
    feedbackAr: string;
    feedbackEn: string;
    shieldDelta: number;
    xpAwarded: number;
    comboMultiplier: number;
  } | null>(null);
  const [timeLeft, setTimeLeft] = useState(20);
  const [finished, setFinished] = useState(false);
  const startedAtRef = useRef<number>(Date.now());

  const playlist: CompetitionRound[] = useMemo(
    () => generateCompetitionPlaylist(tier, 4, seed),
    [tier, seed],
  );
  const round = playlist[roundIdx];
  const discMeta = round ? DISCIPLINE_META[round.discipline] : null;

  useEffect(() => {
    if (!round || answered || finished) return;
    setTimeLeft(round.timeLimitSec);
    startedAtRef.current = Date.now();
    const id = window.setInterval(() => {
      const elapsed = (Date.now() - startedAtRef.current) / 1000;
      const left = Math.max(0, round.timeLimitSec - elapsed);
      setTimeLeft(left);
      if (left <= 0) {
        window.clearInterval(id);
        const res = evaluateCompetitionAnswer(round, '__timeout__', round.timeLimitSec, streak);
        setStreak(0);
        setAnswered({
          optionId: '__timeout__',
          correct: false,
          feedbackAr: res.feedbackAr,
          feedbackEn: res.feedbackEn,
          shieldDelta: 0,
          xpAwarded: 0,
          comboMultiplier: 1,
        });
        onRoundScored({
          discipline: round.discipline,
          correct: false,
          xpAwarded: 0,
          coinsAwarded: 0,
          shieldDelta: 0,
          damageMultiplier: 1,
          masteryCredit: 0,
        });
      }
    }, 150);
    return () => window.clearInterval(id);
  }, [round, answered, finished, streak, onRoundScored]);

  const speakRound = () => {
    if (!round?.speakText) return;
    try {
      window.speechSynthesis?.cancel();
      const u = new SpeechSynthesisUtterance(round.speakText);
      u.lang = round.speakLang ?? (arabic ? 'ar-SA' : 'en-US');
      u.rate = 0.88;
      window.speechSynthesis?.speak(u);
    } catch {
      // Ignore speech synthesis errors on restricted platforms
    }
  };

  const handleSelectOption = (optionId: string) => {
    if (!round || answered || finished) return;
    const elapsed = (Date.now() - startedAtRef.current) / 1000;
    const res = evaluateCompetitionAnswer(round, optionId, elapsed, streak);
    if (res.correct) {
      setStreak((s) => s + 1);
      setCorrectCount((c) => c + 1);
      setTotalXp((x) => x + res.xpAwarded);
      setTotalShield((sh) => sh + res.shieldDelta);
    } else {
      setStreak(0);
    }
    setAnswered({
      optionId,
      correct: res.correct,
      feedbackAr: res.feedbackAr,
      feedbackEn: res.feedbackEn,
      shieldDelta: res.shieldDelta,
      xpAwarded: res.xpAwarded,
      comboMultiplier: res.comboMultiplier,
    });
    onRoundScored({
      discipline: round.discipline,
      correct: res.correct,
      xpAwarded: res.xpAwarded,
      coinsAwarded: res.coinsAwarded,
      shieldDelta: res.shieldDelta,
      damageMultiplier: res.damageMultiplier,
      masteryCredit: res.masteryCredit,
    });
  };

  const handleNext = () => {
    if (roundIdx + 1 >= playlist.length) {
      setFinished(true);
      return;
    }
    setRoundIdx((i) => i + 1);
    setAnswered(null);
    setShowHint(false);
  };

  const handleRestart = (nextTier: LearnerTier) => {
    setTier(nextTier);
    onTierChange(nextTier);
    setSeed((s) => s + 17);
    setRoundIdx(0);
    setStreak(0);
    setTotalXp(0);
    setTotalShield(0);
    setCorrectCount(0);
    setAnswered(null);
    setShowHint(false);
    setFinished(false);
  };

  const progressPct = round ? Math.max(0, Math.min(100, (timeLeft / Math.max(1, round.timeLimitSec)) * 100)) : 0;

  return (
    <div
      dir={arabic ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040a10]/92 p-3 sm:p-4"
    >
      <div className="relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-teal-400/45 bg-[#08151f] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-teal-500/25 bg-[#061019] px-4 py-3">
          <div>
            <h2 className="text-sm font-black text-teal-200 sm:text-base">
              {L('ساحة المنافسات العلمية التفاعلية', 'Interactive Scientific Competition Arena')}
            </h2>
            <p className="text-[11px] text-slate-400">
              {L(
                'كل إجابة صحيحة تشحن درعك وترفع قوة قدراتك داخل العالم ثلاثي الأبعاد',
                'Every accurate strike charges your shield & amplifies your 3D abilities',
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-amber-400/40 bg-amber-950/60 px-2.5 py-1 text-[11px] font-bold text-amber-200 font-mono-num">
              🔥 ×{(1 + streak * 0.25).toFixed(2)}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700"
              aria-label={L('إغلاق', 'Close')}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Tier Selector */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 bg-[#06111a] px-4 py-2">
          {LEARNER_TIERS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleRestart(t.id)}
              className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                tier === t.id
                  ? 'border-teal-400 bg-teal-500 text-slate-950'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {L(t.labelAr, t.labelEn)} ({L(t.skillBadgeAr, t.skillBadgeEn)})
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 sm:p-5">
          {finished ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-500/20 text-3xl">
                🏆
              </div>
              <h3 className="text-lg font-black text-teal-200">
                {L('انتهت جولة المنافسة العلمية!', 'Competition Round Complete!')}
              </h3>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-3">
                  <div className="text-[10px] text-slate-400">{L('الدقة', 'Accuracy')}</div>
                  <div className="mt-1 text-lg font-black text-emerald-300 font-mono-num">
                    {correctCount}/{playlist.length}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-3">
                  <div className="text-[10px] text-slate-400">{L('شحن الدرع', 'Shield Boost')}</div>
                  <div className="mt-1 text-lg font-black text-sky-300 font-mono-num">
                    +{totalShield}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-3">
                  <div className="text-[10px] text-slate-400">{L('خبرة مكتسبة', 'Practice XP')}</div>
                  <div className="mt-1 text-lg font-black text-amber-300 font-mono-num">
                    +{totalXp}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleRestart(tier)}
                  className="cursor-pointer rounded-xl bg-teal-500 px-5 py-2.5 text-sm font-black text-slate-950 hover:bg-teal-400"
                >
                  {L('جولة جديدة', 'Play Another Round')}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="cursor-pointer rounded-xl border border-slate-600 bg-slate-800 px-5 py-2.5 text-sm font-bold text-slate-100 hover:bg-slate-700"
                >
                  {L('العودة للعالم ثلاثي الأبعاد', 'Return to 3D World')}
                </button>
              </div>
            </div>
          ) : round && discMeta ? (
            <div className="space-y-3.5">
              {/* Round Meta & Energy Timer */}
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="rounded-lg border px-2 py-0.5 text-[11px] font-bold"
                    style={{
                      borderColor: discMeta.colorHex,
                      color: discMeta.colorHex,
                      backgroundColor: '#07131d',
                    }}
                  >
                    {discMeta.shortIcon} {L(discMeta.nameAr, discMeta.nameEn)}
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    {L(`تحدٍّ ${roundIdx + 1}/${playlist.length}`, `Round ${roundIdx + 1}/${playlist.length}`)}
                  </span>
                </div>
                <span className={`font-mono-num text-xs font-extrabold ${timeLeft < 5 ? 'text-rose-400' : 'text-teal-300'}`}>
                  ⏱ {Math.ceil(timeLeft)}s
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all duration-150 ${timeLeft < 5 ? 'bg-rose-400' : 'bg-teal-400'}`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {/* Prompt Card */}
              <div className="rounded-xl border border-teal-500/30 bg-[#0b1d2a] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-black text-slate-50">
                    {L(round.titleAr, round.titleEn)}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {round.speakText && (
                      <button
                        type="button"
                        onClick={speakRound}
                        className="cursor-pointer rounded-lg border border-sky-400/50 bg-sky-950/70 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-900"
                      >
                        🔊 {L('اسمع النطق', 'Listen')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowHint((h) => !h)}
                      className="cursor-pointer rounded-lg border border-amber-400/40 bg-amber-950/60 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-900"
                    >
                      💡 {L('تلميح رافق', 'Rafeq Hint')}
                    </button>
                  </div>
                </div>
                <p className="mt-2.5 text-sm font-semibold leading-relaxed text-slate-100 sm:text-base">
                  {L(round.promptAr, round.promptEn)}
                </p>
                <p className="mt-1.5 text-[11px] text-teal-300">
                  {L(round.combatContextAr, round.combatContextEn)}
                </p>
                {showHint && (
                  <div className="mt-2.5 rounded-lg border border-amber-400/30 bg-amber-950/40 px-3 py-2 text-xs text-amber-100">
                    🤖 {L(round.hintAr, round.hintEn)}
                  </div>
                )}
              </div>

              {/* Options Grid */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {round.options.map((opt) => {
                  const isPicked = answered?.optionId === opt.id;
                  const isRight = opt.id === round.correctOptionId;
                  let style = 'border-slate-700 bg-slate-900 text-slate-100 hover:border-teal-400 hover:bg-[#0e2432]';
                  if (answered) {
                    if (isRight) {
                      style = 'border-emerald-400 bg-emerald-950/80 text-emerald-100';
                    } else if (isPicked && !isRight) {
                      style = 'border-rose-400 bg-rose-950/80 text-rose-100';
                    } else {
                      style = 'border-slate-800 bg-slate-900/60 text-slate-500';
                    }
                  }
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(answered)}
                      onClick={() => handleSelectOption(opt.id)}
                      className={`cursor-pointer rounded-xl border px-3.5 py-3 text-start text-sm font-bold transition ${style}`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span>{L(opt.labelAr, opt.labelEn)}</span>
                        {opt.badge && <span>{opt.badge}</span>}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Live Feedback & Next Action */}
              {answered && (
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                    answered.correct
                      ? 'border-emerald-400/60 bg-emerald-950/50 text-emerald-100'
                      : 'border-rose-400/60 bg-rose-950/50 text-rose-100'
                  }`}
                >
                  <div className="min-w-0 flex-1 text-xs leading-relaxed">
                    <div className="font-black">
                      {L(answered.feedbackAr, answered.feedbackEn)}
                    </div>
                    {answered.correct && (
                      <div className="mt-1 text-[11px] text-emerald-300 font-mono-num">
                        +{answered.xpAwarded} XP · +{answered.shieldDelta} {L('درع', 'Shield')}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="cursor-pointer rounded-lg bg-teal-400 px-4 py-2 text-xs font-black text-slate-950 hover:bg-teal-300"
                  >
                    {roundIdx + 1 >= playlist.length
                      ? L('عرض النتيجة', 'View Results')
                      : L('التحدي التالي', 'Next Strike')}
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

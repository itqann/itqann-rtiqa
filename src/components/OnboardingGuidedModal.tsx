import { useState } from 'react';
import { OUTFIT_OPTIONS, OutfitStyleId } from '../core/catalog';
import { DifficultyLevel } from '../core/challenges';
import {
  AGE_SAFETY_BRACKETS,
  AgeSafetyBracket,
  CHALLENGE_LEVEL_META,
} from '../core/deviceAndHudConfig';
import { ScientificDiscipline } from '../core/scientificCombatEngine';
import { DISCIPLINE_PLAYSTYLES } from '../core/combatStrategyEngine';

interface OnboardingGuidedModalProps {
  arabic: boolean;
  isTouch?: boolean;
  initialOutfit?: OutfitStyleId;
  initialJacketColor?: string;
  initialDifficulty?: DifficultyLevel;
  initialAgeBracket?: AgeSafetyBracket;
  onSelectLang?: (arabic: boolean) => void;
  onSelectAppearance?: (patch: { outfitStyle?: OutfitStyleId; jacketColor?: string }) => void;
  onSelectDifficulty?: (d: DifficultyLevel) => void;
  onSelectAgeBracket?: (b: AgeSafetyBracket) => void;
  onClose: () => void;
  onComplete: (doctrine: ScientificDiscipline, destination: 'school' | 'battle' | 'world') => void;
}

const JACKET_CHOICES = ['#1f6f7e', '#0ea5e9', '#10b981', '#d97706', '#6366f1', '#e11d48'] as const;

export function OnboardingGuidedModal({
  arabic,
  isTouch = false,
  initialOutfit = 'explorer-jacket',
  initialJacketColor = '#1f6f7e',
  initialDifficulty = 'scholar',
  initialAgeBracket = 'child',
  onSelectLang,
  onSelectAppearance,
  onSelectDifficulty,
  onSelectAgeBracket,
  onClose,
  onComplete,
}: OnboardingGuidedModalProps) {
  const L = (ar: string, en: string) => (arabic ? ar : en);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [chosenDoctrine, setChosenDoctrine] = useState<ScientificDiscipline>('electricity');
  const [outfit, setOutfit] = useState<OutfitStyleId>(initialOutfit);
  const [jacketColor, setJacketColor] = useState<string>(initialJacketColor);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(initialDifficulty);
  const [ageBracket, setAgeBracket] = useState<AgeSafetyBracket>(initialAgeBracket);
  const [testedSound, setTestedSound] = useState(false);

  const speakText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = arabic ? 'ar-SA' : 'en-US';
      u.rate = 0.94;
      window.speechSynthesis.speak(u);
    } catch {
      // ignore TTS error
    }
  };

  const activeStyle = DISCIPLINE_PLAYSTYLES[chosenDoctrine];

  return (
    <div
      data-testid="onboarding-modal"
      dir={arabic ? 'rtl' : 'ltr'}
      className="safe-hud-inset fixed inset-0 z-50 flex items-center justify-center bg-[#050c12]/88 p-3 sm:p-4"
    >
      <div className="rtiqa-scroll relative max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-teal-400/40 bg-gradient-to-b from-[#0e2130] to-[#08131e] p-4 text-slate-100 shadow-2xl sm:p-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-teal-500/20 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500 text-lg font-black text-slate-950">
              🎓
            </span>
            <div>
              <h2 className="text-sm font-black text-teal-100">
                {L('انطلاقتك الأولى في رتقاء', 'Welcome to Rtiqa World')}
              </h2>
              <p className="text-[11px] text-slate-400">
                {L(`خطوة ${step} من 3 · بدون تعقيد أو إعلانات`, `Step ${step} of 3 · Zero clutter, pure play`)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={L('تخطي الجولة', 'Skip onboarding')}
            className="cursor-pointer rounded-lg bg-slate-800/80 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            {L('تخطي ✕', 'Skip ✕')}
          </button>
        </div>

        {/* Step Indicator */}
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={`h-1.5 rounded-full transition-colors ${
                step >= n ? 'bg-teal-400' : 'bg-slate-800'
              }`}
            />
          ))}
        </div>

        {/* Step 1: Language + Character Appearance + Learning Level */}
        {step === 1 && (
          <div className="mt-4 space-y-4">
            {/* Language */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-700/70 bg-slate-900/70 p-2.5">
              <span className="text-xs font-bold text-slate-200">
                {L('اختر لغتك', 'Choose Language')}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectLang?.(true)}
                  className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold transition ${
                    arabic ? 'bg-teal-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  العربية
                </button>
                <button
                  type="button"
                  onClick={() => onSelectLang?.(false)}
                  className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold transition ${
                    !arabic ? 'bg-teal-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  English
                </button>
              </div>
            </div>

            {/* Character Outfit & Color */}
            <div className="space-y-2 rounded-xl border border-slate-700/70 bg-slate-900/60 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200">
                  {L('شخصيتك ومظهرك', 'Character & Outfit')}
                </span>
                <div className="flex items-center gap-1.5">
                  {JACKET_CHOICES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={hex}
                      onClick={() => {
                        setJacketColor(hex);
                        onSelectAppearance?.({ jacketColor: hex });
                      }}
                      className={`h-5 w-5 cursor-pointer rounded-full border-2 transition ${
                        jacketColor === hex ? 'scale-110 border-white' : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {OUTFIT_OPTIONS.slice(0, 3).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setOutfit(opt.id);
                      onSelectAppearance?.({ outfitStyle: opt.id });
                    }}
                    className={`cursor-pointer rounded-lg border px-2 py-2 text-[11px] font-bold transition ${
                      outfit === opt.id
                        ? 'border-teal-300 bg-teal-500/20 text-teal-100'
                        : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {L(opt.nameAr, opt.nameEn)}
                  </button>
                ))}
              </div>
            </div>

            {/* Learning Challenge Level — Decoupled from Age */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-200">
                {L('مستوى التحدي العلمي (متاح للجميع ويمكن تغييره بأي وقت):', 'Educational Challenge Level (Open to All Ages):')}
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {CHALLENGE_LEVEL_META.map((lvl, idx) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => {
                      setDifficulty(lvl.id);
                      onSelectDifficulty?.(lvl.id);
                    }}
                    className={`min-h-[54px] cursor-pointer rounded-xl border p-2.5 text-center transition ${
                      difficulty === lvl.id
                        ? 'border-emerald-300 bg-emerald-500/20 text-emerald-100'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-base">{idx === 0 ? '🌱' : idx === 1 ? '🔬' : '🚀'}</div>
                    <div className="mt-0.5 text-xs font-extrabold">{L(lvl.titleAr, lvl.titleEn)}</div>
                    <div className="text-[10px] text-slate-300">{L(lvl.subtitleAr, lvl.subtitleEn)}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Child Safety & Moderation Bracket ONLY */}
            <div className="space-y-2 rounded-xl border border-slate-700/70 bg-slate-900/55 p-3">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-200">
                  {L('فئة الأمان وحماية الخصوصية (لا تقيد مستواك العلمي)', 'Safety & Chat Guardrails (Independent of Skill)')}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {AGE_SAFETY_BRACKETS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setAgeBracket(b.id);
                      onSelectAgeBracket?.(b.id);
                    }}
                    className={`min-h-[40px] cursor-pointer rounded-lg border px-2 py-1.5 text-center text-[11px] font-bold transition ${
                      ageBracket === b.id
                        ? 'border-sky-300 bg-sky-500/20 text-sky-100'
                        : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {L(b.badgeAr, b.badgeEn)}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-slate-400">
                {L(
                  AGE_SAFETY_BRACKETS.find((x) => x.id === ageBracket)?.descAr ?? '',
                  AGE_SAFETY_BRACKETS.find((x) => x.id === ageBracket)?.descEn ?? '',
                )}
              </p>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                data-testid="onboarding-next-1"
                onClick={() => setStep(2)}
                className="min-h-[44px] cursor-pointer rounded-xl bg-teal-400 px-5 py-2.5 text-xs font-black text-slate-950 transition hover:bg-teal-300"
              >
                {L('التالي: أسلوب لعبك والتحكم ←', 'Next: Playstyle & Controls →')}
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Science Playstyle + Hands-On Controls & Smart Tutor Preview */}
        {step === 2 && (
          <div className="mt-4 space-y-3.5">
            <div>
              <span className="text-xs font-bold text-slate-200">
                {L('اختر تخصصك التكتيكي للانطلاق:', 'Pick Your Starting Tactical Discipline:')}
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {([
                  { id: 'electricity', icon: '⚡', ar: 'الكهرباء', en: 'Electricity' },
                  { id: 'optics', icon: '🌈', ar: 'البصريات', en: 'Optics' },
                  { id: 'chemistry', icon: '⚗️', ar: 'الكيمياء', en: 'Chemistry' },
                  { id: 'mechanics', icon: '⚙️', ar: 'الميكانيكا', en: 'Mechanics' },
                ] as const).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setChosenDoctrine(d.id)}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border p-2.5 text-xs font-bold transition ${
                      chosenDoctrine === d.id
                        ? 'border-amber-300 bg-amber-400/20 text-amber-100'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className="text-lg">{d.icon}</span>
                    <span>{L(d.ar, d.en)}</span>
                  </button>
                ))}
              </div>
              <div className="mt-2 rounded-lg border border-sky-400/30 bg-sky-950/35 px-3 py-2 text-[11px] text-sky-100">
                <span className="font-extrabold">{L(activeStyle.roleLabelAr, activeStyle.roleLabelEn)}: </span>
                {L(activeStyle.signatureAr, activeStyle.signatureEn)}
              </div>
            </div>

            {/* Compact Controls & Smart Tutor Cue */}
            <div className="grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2">
              <div className="rounded-lg border border-slate-700/70 bg-slate-950/75 p-2.5">
                <div className="font-extrabold text-teal-200">
                  {isTouch ? L('التحكم باللمس', 'Touch Controls') : L('التحكم السريع', 'Quick Controls')}
                </div>
                <div className="mt-1 text-slate-300">
                  {isTouch
                    ? L(
                        'مقبض اليسار للحركة · اسحب الشاشة للكاميرا · أزرار اليمين للقفز والجري والمراوغة',
                        'Left stick to move · Drag screen to look · Right buttons to Jump, Run & Dodge',
                      )
                    : L(
                        'WASD / العصا · Space قفز · C مراوغة · Z تمويه ساتر',
                        'WASD / Stick · Space Jump · C Dodge · Z Cover',
                      )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTestedSound(true);
                  speakText(
                    isTouch
                      ? L(
                          'مرحبًا! اضغط زر المعلم الذكي رافق في أي وقت للحصول على تلميحات ذكية دون إجابات جاهزة.',
                          'Tap Rafeq Smart Tutor anytime for guided hints without spoilers.',
                        )
                      : L(
                          'مرحبًا! اضغط B في أي وقت لاستدعاء المعلم الذكي رافق دون إجابات جاهزة.',
                          'Press B anytime to summon Rafeq Smart Tutor for guided hints without spoilers.',
                        ),
                  );
                }}
                className={`min-h-[48px] cursor-pointer rounded-lg border p-2.5 text-start transition ${
                  testedSound
                    ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-100'
                    : 'border-sky-400/40 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25'
                }`}
              >
                <div className="font-extrabold">
                  {testedSound ? '✓ ' : '🔊 '}
                  {isTouch
                    ? L('جرّب المعلم الذكي رافق', 'Hear Rafeq Smart Tutor')
                    : L('جرّب المعلم الذكي [B]', 'Hear Rafeq Tutor [B]')}
                </div>
                <div className="mt-1 text-[10px] opacity-85">
                  {L('انقر لسماع إرشاد صوتي فوري', 'Tap for instant voice cue')}
                </div>
              </button>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[40px] cursor-pointer px-2 text-xs text-slate-400 hover:text-white"
              >
                {L('رجوع', 'Back')}
              </button>
              <button
                type="button"
                data-testid="onboarding-next-2"
                onClick={() => setStep(3)}
                className="min-h-[44px] cursor-pointer rounded-xl bg-teal-400 px-5 py-2.5 text-xs font-black text-slate-950 transition hover:bg-teal-300"
              >
                {L('التالي: اختر وجهتك الأولى ←', 'Next: Launch Destination →')}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Launch Directly Into World / School / Battle */}
        {step === 3 && (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-amber-400/35 bg-gradient-to-r from-amber-500/15 to-teal-500/15 p-3.5 text-center">
              <div className="text-sm font-black text-amber-200 font-mono-num">
                {L('جاهز للاستكشاف! (+50 خبرة و+30 عملة ترحيبية)', 'Ready to Explore! (+50 XP & +30 Coins)')}
              </div>
              <p className="mt-1 text-[11px] text-slate-300">
                {L(
                  'مكافأة بداية متساوية للجميع — الفوز يعتمد على المعرفة والمهارة فقط.',
                  'Fair starter pack for everyone — victory rewards skill & real science.',
                )}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                data-testid="onboarding-launch-world"
                onClick={() => onComplete(chosenDoctrine, 'world')}
                className="cursor-pointer rounded-xl border border-teal-400/60 bg-teal-500/15 p-3 text-center transition hover:bg-teal-500/30"
              >
                <span className="text-2xl">🌍</span>
                <div className="mt-1 text-xs font-black text-teal-100">{L('العالم المفتوح', 'Open World')}</div>
                <div className="mt-0.5 text-[10px] text-slate-300">{L('ابدأ من منزلك', 'Start at Home')}</div>
              </button>

              <button
                type="button"
                data-testid="onboarding-launch-school"
                onClick={() => onComplete(chosenDoctrine, 'school')}
                className="cursor-pointer rounded-xl border border-sky-400/50 bg-slate-900 p-3 text-center transition hover:bg-sky-950/50"
              >
                <span className="text-2xl">🏫</span>
                <div className="mt-1 text-xs font-black text-sky-200">{L('التعلم من الصفر', 'Learn First')}</div>
                <div className="mt-0.5 text-[10px] text-slate-400">{L('الأكاديمية والمعامل', 'Academy & Labs')}</div>
              </button>

              <button
                type="button"
                data-testid="onboarding-launch-battle"
                onClick={() => onComplete(chosenDoctrine, 'battle')}
                className="cursor-pointer rounded-xl border border-amber-400/50 bg-slate-900 p-3 text-center transition hover:bg-amber-950/50"
              >
                <span className="text-2xl">⚔️</span>
                <div className="mt-1 text-xs font-black text-amber-200">{L('مواجهة علمية', 'Science Duel')}</div>
                <div className="mt-0.5 text-[10px] text-slate-400">{L('تحدٍ تكتيكي مباشر', 'Tactical Clash')}</div>
              </button>
            </div>

            <div className="flex justify-start">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="cursor-pointer text-xs text-slate-400 hover:text-white"
              >
                {L('رجوع', 'Back')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

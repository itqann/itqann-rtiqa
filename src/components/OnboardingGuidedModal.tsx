import { useState } from 'react';
import { ScientificDiscipline } from '../core/scientificCombatEngine';

interface OnboardingGuidedModalProps {
  arabic: boolean;
  onClose: () => void;
  onComplete: (doctrine: ScientificDiscipline, destination: 'school' | 'battle' | 'world') => void;
}

export function OnboardingGuidedModal({ arabic, onClose, onComplete }: OnboardingGuidedModalProps) {
  const L = (ar: string, en: string) => (arabic ? ar : en);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [chosenDoctrine, setChosenDoctrine] = useState<ScientificDiscipline>('electricity');
  const [testedItems, setTestedItems] = useState<{ letter: boolean; number: boolean; shape: boolean }>({
    letter: false,
    number: false,
    shape: false,
  });
  const [chargeSimulated, setChargeSimulated] = useState(false);

  const speakText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = arabic ? 'ar-SA' : 'en-US';
      u.rate = 0.88;
      window.speechSynthesis.speak(u);
    } catch {
      // ignore TTS error
    }
  };

  const handleFinish = (dest: 'school' | 'battle' | 'world') => {
    onComplete(chosenDoctrine, dest);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050c12]/92 p-4">
      <div className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-teal-400/40 bg-gradient-to-b from-[#0e2130] to-[#08131e] p-6 text-slate-100 shadow-2xl">
        {/* Header with Steps */}
        <div className="flex items-center justify-between border-b border-teal-500/20 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500 text-slate-950 font-black text-lg">
              🤖
            </span>
            <div>
              <h2 className="text-sm font-black text-teal-200">
                {L('رحلة البداية التفاعلية مع «رافق»', 'Interactive Onboarding with Rafeq')}
              </h2>
              <p className="text-[11px] text-slate-400">
                {L(`المرحلة ${step} من 4`, `Step ${step} of 4`)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg bg-slate-800/80 px-2.5 py-1 text-xs text-slate-400 hover:text-white"
          >
            ✕
          </button>
        </div>

        {/* Step 1: Welcome & Doctrine Selection */}
        {step === 1 && (
          <div className="mt-4 space-y-4">
            <div className="flex items-center gap-3 rounded-xl bg-teal-950/40 border border-teal-500/30 p-3.5">
              <span className="text-3xl animate-bounce">👋</span>
              <div className="text-xs leading-relaxed text-teal-100">
                <p className="font-bold">
                  {L('أهلًا بك يا بطل في عالم رتقاء! أنا رافق، مرشدك العلمي الآلي.', 'Welcome champion to Rtiqa World! I am Rafeq, your science mentor.')}
                </p>
                <p className="text-teal-300 mt-1">
                  {L('هنا لا تفوز بالضغط العشوائي، بل بالمعرفة الحقيقية والتجارب الذكية!', 'Here you triumph not by button mashing, but by real knowledge and clever science!')}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  speakText(
                    L(
                      'أهلًا بك يا بطل في عالم رتقاء! أنا رافق، مرشدك العلمي الآلي. هنا المعرفة الحقيقية هي سر قوتك!',
                      'Welcome to Rtiqa World! Knowledge is your greatest power in our scientific battles.',
                    ),
                  )
                }
                className="cursor-pointer shrink-0 rounded-lg bg-teal-400 px-2.5 py-1.5 text-xs font-black text-slate-950 hover:bg-teal-300"
              >
                🔊 {L('استمع', 'Listen')}
              </button>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300">
                {L('اختر شغفك العلمي المفضل للبدء به:', 'Pick your primary science interest to start:')}
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {([
                  { id: 'electricity', icon: '⚡', ar: 'الكهرباء والطاقة', en: 'Electricity & Energy' },
                  { id: 'optics', icon: '🌈', ar: 'البصريات والضوء', en: 'Optics & Light' },
                  { id: 'chemistry', icon: '⚗️', ar: 'الكيمياء والتفاعلات', en: 'Chemistry & Reactions' },
                  { id: 'language_logic', icon: '💻', ar: 'البرمجة واللغات والمنطق', en: 'Code & Logic' },
                ] as const).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setChosenDoctrine(d.id)}
                    className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs font-bold transition cursor-pointer ${
                      chosenDoctrine === d.id
                        ? 'border-amber-300 bg-amber-400/20 text-amber-200 shadow-md'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className="text-lg">{d.icon}</span>
                    <span>{L(d.ar, d.en)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="cursor-pointer rounded-xl bg-teal-400 px-5 py-2 text-xs font-black text-slate-950 hover:bg-teal-300 transition"
              >
                {L('التالي: جرّب الحواس والصوت ➔', 'Next: Sensory Phonics ➔')}
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Sensory Touch & Phonics */}
        {step === 2 && (
          <div className="mt-4 space-y-4">
            <p className="text-xs text-slate-300 leading-relaxed">
              {L(
                'المعرفة تبدأ بلمسة وصوت! انقر على البطاقات الثلاث لتنشيط رادار الاكتشاف وسماع نطقها:',
                'Knowledge starts with touch and sound! Tap all 3 cards to activate discovery radar:',
              )}
            </p>

            <div className="grid grid-cols-3 gap-3">
              {/* Card 1: Letter */}
              <button
                type="button"
                onClick={() => {
                  setTestedItems((s) => ({ ...s, letter: true }));
                  speakText(L('ألف.. أرنب.. استكشاف!', 'A... Alpha... Science!'));
                }}
                className={`flex flex-col items-center justify-center rounded-xl border p-3 text-center transition cursor-pointer ${
                  testedItems.letter
                    ? 'border-emerald-400 bg-emerald-950/40 text-emerald-200'
                    : 'border-sky-400/50 bg-slate-900 text-sky-200 hover:bg-sky-950/30'
                }`}
              >
                <span className="text-2xl font-black">أ</span>
                <span className="text-[11px] font-bold mt-1">{L('الحروف والنطق', 'Letters')}</span>
                <span className="text-[10px] text-slate-400">{testedItems.letter ? '✓ تم' : '🔊 انقر'}</span>
              </button>

              {/* Card 2: Number */}
              <button
                type="button"
                onClick={() => {
                  setTestedItems((s) => ({ ...s, number: true }));
                  speakText(L('خمسة مكعبات طاقة مشحونة!', 'Five energy cubes charged!'));
                }}
                className={`flex flex-col items-center justify-center rounded-xl border p-3 text-center transition cursor-pointer ${
                  testedItems.number
                    ? 'border-emerald-400 bg-emerald-950/40 text-emerald-200'
                    : 'border-amber-400/50 bg-slate-900 text-amber-200 hover:bg-amber-950/30'
                }`}
              >
                <span className="text-2xl font-black">5</span>
                <span className="text-[11px] font-bold mt-1">{L('الأرقام والعدّ', 'Numbers')}</span>
                <span className="text-[10px] text-slate-400">{testedItems.number ? '✓ تم' : '🔊 انقر'}</span>
              </button>

              {/* Card 3: Shape */}
              <button
                type="button"
                onClick={() => {
                  setTestedItems((s) => ({ ...s, shape: true }));
                  speakText(L('الشكل السداسي.. أمتن درع دفاعي نانوي!', 'Hexagon.. strongest nanoshield!'));
                }}
                className={`flex flex-col items-center justify-center rounded-xl border p-3 text-center transition cursor-pointer ${
                  testedItems.shape
                    ? 'border-emerald-400 bg-emerald-950/40 text-emerald-200'
                    : 'border-teal-400/50 bg-slate-900 text-teal-200 hover:bg-teal-950/30'
                }`}
              >
                <span className="text-2xl font-black">⬡</span>
                <span className="text-[11px] font-bold mt-1">{L('الأشكال والهندسة', 'Shapes')}</span>
                <span className="text-[10px] text-slate-400">{testedItems.shape ? '✓ تم' : '🔊 انقر'}</span>
              </button>
            </div>

            <div className="flex justify-between items-center pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="cursor-pointer text-xs text-slate-400 hover:text-white"
              >
                {L('رجوع', 'Back')}
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="cursor-pointer rounded-xl bg-teal-400 px-5 py-2 text-xs font-black text-slate-950 hover:bg-teal-300 transition"
              >
                {L('التالي: تحويل العلم إلى قوة ➔', 'Next: Science Powers Combat ➔')}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Science Powers Combat Demo */}
        {step === 3 && (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-sky-400/30 bg-slate-900/80 p-3.5 space-y-2">
              <h4 className="text-xs font-black text-sky-200">
                {L('كيف يتحول تعلمك إلى تفوق وقتال حقيقي؟', 'How Knowledge Becomes Combat Supremacy')}
              </h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                {L(
                  'عندما تجيب إجابات صحيحة في معامل الأكاديمية أو شجرة المعرفة، تشحن قدراتك الدفاعية والهجومية تلقائيًا!',
                  'Solving scientific challenges recharges your tactical shields and powers unique abilities!',
                )}
              </p>
            </div>

            {/* Interactive Combat Shield Charge Simulation */}
            <div className="rounded-xl border border-teal-500/30 bg-slate-950 p-4 space-y-3 text-center">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-teal-200">{L('درع المعرفة التكتيكي', 'Knowledge Tactical Shield')}</span>
                <span className="font-mono-num font-black text-amber-300">
                  {chargeSimulated ? '100% / 100%' : '15% / 100%'}
                </span>
              </div>
              <div className="h-4 w-full overflow-hidden rounded-full border border-slate-700 bg-slate-900 p-0.5">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    chargeSimulated
                      ? 'w-full bg-gradient-to-r from-teal-400 via-emerald-300 to-amber-300 shadow-lg'
                      : 'w-[15%] bg-teal-500/40'
                  }`}
                />
              </div>

              {!chargeSimulated ? (
                <button
                  type="button"
                  onClick={() => {
                    setChargeSimulated(true);
                    speakText(L('درع المعرفة شحن بالكامل! تم تفعيل نبضة الطاقة العلمية.', 'Shield fully charged with science power!'));
                  }}
                  className="cursor-pointer rounded-lg bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 hover:bg-amber-300 transition"
                >
                  ⚡ {L('جرّب محاكاة شحن الدرع بحل مسألة', 'Simulate Shield Recharging')}
                </button>
              ) : (
                <div className="rounded border border-emerald-400/40 bg-emerald-950/40 p-2 text-xs text-emerald-200 font-bold">
                  ✓ {L('تم الشحن بنجاح! جاهز لخوض المعارك والمغامرات الكبرى.', 'Charged successfully! Ready for Grand Battles & Adventures.')}
                </div>
              )}
            </div>

            <div className="flex justify-between items-center pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="cursor-pointer text-xs text-slate-400 hover:text-white"
              >
                {L('رجوع', 'Back')}
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="cursor-pointer rounded-xl bg-teal-400 px-5 py-2 text-xs font-black text-slate-950 hover:bg-teal-300 transition"
              >
                {L('التالي: استلام مكافأة البداية ➔', 'Next: Claim Starter Rewards ➔')}
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Final Reward & Launch Point */}
        {step === 4 && (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-amber-400/40 bg-gradient-to-r from-amber-500/20 to-teal-500/20 p-4 text-center">
              <span className="text-4xl">🎁</span>
              <h3 className="mt-2 text-sm font-black text-amber-200">
                {L('مبارك! استلمت حزمة المستكشف المبتدئ', 'Congratulations! Starter Explorer Pack Unlocked')}
              </h3>
              <div className="mt-2 flex justify-center gap-4 text-xs font-mono-num font-extrabold text-teal-200">
                <span className="rounded-lg bg-slate-900/80 px-3 py-1 border border-teal-400/30">
                  +50 XP {L('خبرة علمية', 'Scientific XP')}
                </span>
                <span className="rounded-lg bg-slate-900/80 px-3 py-1 border border-amber-400/30">
                  +30 🪙 {L('قرش رتقاء', 'Rtiqa Coins')}
                </span>
              </div>
            </div>

            <div>
              <p className="text-xs text-slate-300 text-center mb-3">
                {L('إلى أين ترغب بالذهاب أولًا؟', 'Where would you like to travel first?')}
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleFinish('school')}
                  className="cursor-pointer rounded-xl border border-sky-400/50 bg-slate-900 p-3 text-center hover:border-sky-300 hover:bg-sky-950/40 transition"
                >
                  <span className="text-2xl">🏫</span>
                  <div className="text-xs font-black text-sky-200 mt-1">{L('المدارس والمعامل', 'Schools & Labs')}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{L('للتعلم والتمارين', 'Learn & Practice')}</div>
                </button>

                <button
                  type="button"
                  onClick={() => handleFinish('battle')}
                  className="cursor-pointer rounded-xl border border-amber-400/50 bg-slate-900 p-3 text-center hover:border-amber-300 hover:bg-amber-950/40 transition"
                >
                  <span className="text-2xl">⚔️</span>
                  <div className="text-xs font-black text-amber-200 mt-1">{L('المعركة الكبرى', 'Grand Battle')}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{L('بقاء وسيطرة وسباق', 'Multiplayer Arena')}</div>
                </button>

                <button
                  type="button"
                  onClick={() => handleFinish('world')}
                  className="cursor-pointer rounded-xl border border-teal-400/50 bg-slate-900 p-3 text-center hover:border-teal-300 hover:bg-teal-950/40 transition"
                >
                  <span className="text-2xl">🌍</span>
                  <div className="text-xs font-black text-teal-200 mt-1">{L('عالم رتقاء المفتوح', 'Open 3D World')}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{L('مغامرة واستكشاف', 'Explore & Discover')}</div>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

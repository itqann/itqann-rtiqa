import React, { useMemo, useRef, useState } from 'react';
import {
  ARABIC_HARAKAT,
  ARABIC_LETTERS,
  ArabicHarakaDef,
  CODING_PUZZLES,
  COLORS_CURRICULUM,
  ENGLISH_LETTERS,
  evaluateWritingStrokeQuality,
  formatLetterWithHaraka,
  generateArithmeticChallenge,
  generateEquationChallenge,
  generateFractionChallenge,
  generateLetterRecognitionQuiz,
  GEOMETRY_SHAPES,
  LetterEntry,
  simulateRoverCommands,
  WORLD_ATLAS_MILESTONES,
} from '../core/foundationsCurriculum';
import { ScientificDiscipline } from '../core/scientificCombatEngine';
import { LearnerTier, LearningStageId } from '../core/smartLearningEngine';

interface FoundationsLabViewProps {
  arabic: boolean;
  learnerTier: LearnerTier;
  onCompleteStage: (discipline: ScientificDiscipline, stage: LearningStageId, accuracy: number) => void;
}

type TrackTab = 'letters' | 'numbers' | 'fractions_equations' | 'shapes_colors' | 'coding';

export function FoundationsLabView({ arabic, learnerTier, onCompleteStage }: FoundationsLabViewProps) {
  const L = (ar: string, en: string) => (arabic ? ar : en);
  const [track, setTrack] = useState<TrackTab>('letters');
  const [langMode, setLangMode] = useState<'ar' | 'en'>(arabic ? 'ar' : 'en');
  const [letterIdx, setLetterIdx] = useState(0);
  const [harakaId, setHarakaId] = useState<ArabicHarakaDef['id']>('fatha');
  const [builtSyllables, setBuiltSyllables] = useState<string[]>([]);
  const [syllableError, setSyllableError] = useState<string | null>(null);
  const [quizSeed, setQuizSeed] = useState(1);
  const [quizFeedback, setQuizFeedback] = useState<{ passed: boolean; msg: string } | null>(null);
  const [strokeFeedback, setStrokeFeedback] = useState<{ passed: boolean; msg: string } | null>(null);

  // Writing Canvas state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokePointsRef = useRef<{ x: number; y: number }[]>([]);
  const drawingRef = useRef(false);

  // Numbers & Arithmetic state
  const [arithSeed, setArithSeed] = useState(0);
  const [arithInput, setArithInput] = useState('');
  const [arithFeedback, setArithFeedback] = useState<{ passed: boolean; msg: string } | null>(null);
  const [showArithHint, setShowArithHint] = useState(false);

  // Fractions & Equations state
  const [fracSeed, setFracSeed] = useState(0);
  const [fracFeedback, setFracFeedback] = useState<{ passed: boolean; msg: string } | null>(null);
  const [eqSeed, setEqSeed] = useState(0);
  const [eqInput, setEqInput] = useState('');
  const [eqFeedback, setEqFeedback] = useState<{ passed: boolean; msg: string } | null>(null);
  const [showEqHint, setShowEqHint] = useState(false);

  // Shapes & Colors state
  const [selectedShapeId, setSelectedShapeId] = useState<string>('triangle');
  const [primaryColorA, setPrimaryColorA] = useState<string>('yellow');
  const [primaryColorB, setPrimaryColorB] = useState<string>('blue');

  // Rover Coding & Atlas state
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [commands, setCommands] = useState<('F' | 'L' | 'R')[]>([]);
  const [roverResult, setRoverResult] = useState<ReturnType<typeof simulateRoverCommands> | null>(null);

  const letters = langMode === 'ar' ? ARABIC_LETTERS : ENGLISH_LETTERS;
  const activeLetter: LetterEntry = letters[letterIdx % letters.length];
  const letterQuiz = useMemo(() => generateLetterRecognitionQuiz(langMode, quizSeed), [langMode, quizSeed]);
  const arith = useMemo(() => generateArithmeticChallenge(learnerTier, arithSeed), [learnerTier, arithSeed]);
  const fraction = useMemo(() => generateFractionChallenge(learnerTier, fracSeed), [learnerTier, fracSeed]);
  const equation = useMemo(() => generateEquationChallenge(learnerTier, eqSeed), [learnerTier, eqSeed]);
  const puzzle = CODING_PUZZLES[puzzleIdx % CODING_PUZZLES.length];

  const speakText = (text: string, lang: 'ar-SA' | 'en-US') => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      u.rate = learnerTier === 'kids' ? 0.85 : 0.96;
      window.speechSynthesis.speak(u);
    } catch {
      // ignore unsupported TTS
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    strokePointsRef.current = [];
    setStrokeFeedback(null);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    drawingRef.current = true;
    strokePointsRef.current.push({ x, y });
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    strokePointsRef.current.push({ x, y });
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const handleCheckStroke = () => {
    const res = evaluateWritingStrokeQuality(strokePointsRef.current);
    setStrokeFeedback({ passed: res.passed, msg: L(res.feedbackAr, res.feedbackEn) });
    if (res.passed) {
      onCompleteStage('language_logic', 'apply', res.score);
    }
  };

  const handleTapSyllable = (syl: string) => {
    const expectedNext = activeLetter.syllables[builtSyllables.length];
    if (syl === expectedNext) {
      const next = [...builtSyllables, syl];
      setBuiltSyllables(next);
      setSyllableError(null);
      if (next.length === activeLetter.syllables.length) {
        onCompleteStage('language_logic', 'experiment', 1);
        speakText(langMode === 'ar' ? activeLetter.sampleWordAr : activeLetter.sampleWordEn, langMode === 'ar' ? 'ar-SA' : 'en-US');
      }
    } else {
      setSyllableError(
        L(
          `ابدأ بالمقطع رقم ${builtSyllables.length + 1}: «${expectedNext}»`,
          `Start with step ${builtSyllables.length + 1}: "${expectedNext}"`,
        ),
      );
      setBuiltSyllables([]);
    }
  };

  const handleCheckQuizLetter = (chosenGlyph: string) => {
    if (chosenGlyph === letterQuiz.targetGlyph) {
      setQuizFeedback({
        passed: true,
        msg: L(`أحسنت! الحرف «${chosenGlyph}» مطابق تمامًا.`, `Exact match! "${chosenGlyph}" is right.`),
      });
      onCompleteStage('language_logic', 'discover', 1);
      speakText(letterQuiz.speechText, langMode === 'ar' ? 'ar-SA' : 'en-US');
    } else {
      setQuizFeedback({
        passed: false,
        msg: L('اقتربت! استمع للنطق أو راقب الكلمة المثالية ثم اختر مجددًا.', 'Close! Listen again or check the keyword clue.'),
      });
    }
  };

  const handleCheckArithmetic = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(arithInput.trim());
    if (!Number.isFinite(val) || arithInput.trim() === '') {
      setArithFeedback({ passed: false, msg: L('أدخل الناتج الرقمي أولًا.', 'Enter a numeric answer first.') });
      return;
    }
    if (Math.abs(val - arith.expected) < 0.01) {
      setArithFeedback({
        passed: true,
        msg: L(`صحيح! ${arith.leftValue} ${arith.operator} ${arith.rightValue} = ${arith.expected}`, `Correct! ${arith.leftValue} ${arith.operator} ${arith.rightValue} = ${arith.expected}`),
      });
      onCompleteStage('math_geo', 'apply', 1);
    } else {
      setArithFeedback({
        passed: false,
        msg: L('تحقق من العدّ مرة أخرى أو اطلب تلميح «رافق».', 'Recount carefully or view Rafeq hint.'),
      });
    }
  };

  const handleCheckFraction = (choice: string) => {
    if (choice === fraction.expected) {
      setFracFeedback({
        passed: true,
        msg: L(`إجابة صحيحة ومتقنة! الكسر يمثل ${fraction.expected}`, `Accurate! Fraction represents ${fraction.expected}`),
      });
      onCompleteStage('math_geo', 'apply', 1);
    } else {
      setFracFeedback({
        passed: false,
        msg: L('حاول مرة أخرى: احسب الأجزاء النشطة مقارنة بإجمالي الأجزاء.', 'Try again: count active parts over total parts.'),
      });
    }
  };

  const handleCheckEquation = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(eqInput.trim());
    if (!Number.isFinite(val) || eqInput.trim() === '') {
      setEqFeedback({ passed: false, msg: L('أدخل قيمة المتغير x أولًا.', 'Enter the variable x value first.') });
      return;
    }
    if (Math.abs(val - equation.expectedX) < 0.01) {
      setEqFeedback({
        passed: true,
        msg: L(`صحيح! x = ${equation.expectedX} تُحقق توازن الدائرة والمحطة.`, `Correct! x = ${equation.expectedX} balances the station.`),
      });
      onCompleteStage('math_geo', 'transfer', 1);
    } else {
      setEqFeedback({
        passed: false,
        msg: L('المعادلة غير متوازنة، استخدم تلميح «رافق» لتصفية المتغير.', 'Unbalanced. Use Rafeq hint to isolate x.'),
      });
    }
  };

  const mixedColor = useMemo(() => {
    if (primaryColorA === primaryColorB) {
      return COLORS_CURRICULUM.find((c) => c.id === primaryColorA) ?? COLORS_CURRICULUM[0];
    }
    const pair = [primaryColorA, primaryColorB].sort().join('+');
    if (pair === 'blue+yellow') return COLORS_CURRICULUM.find((c) => c.id === 'green')!;
    if (pair === 'blue+red') return COLORS_CURRICULUM.find((c) => c.id === 'purple')!;
    if (pair === 'red+yellow') return COLORS_CURRICULUM.find((c) => c.id === 'orange')!;
    if (pair === 'blue+green') return COLORS_CURRICULUM.find((c) => c.id === 'teal')!;
    if (pair === 'orange+yellow') return COLORS_CURRICULUM.find((c) => c.id === 'gold')!;
    return COLORS_CURRICULUM.find((c) => c.id === 'teal')!;
  }, [primaryColorA, primaryColorB]);

  const activeShape = useMemo(
    () => GEOMETRY_SHAPES.find((s) => s.id === selectedShapeId) ?? GEOMETRY_SHAPES[0],
    [selectedShapeId],
  );

  const handleRunRover = () => {
    const sim = simulateRoverCommands(puzzle, commands);
    setRoverResult(sim);
    if (sim.reachedGoal) {
      onCompleteStage('language_logic', 'transfer', 1);
    }
  };

  const trailSet = useMemo(() => {
    const s = new Set<string>();
    if (roverResult) {
      for (const [x, y] of roverResult.trail) s.add(`${x},${y}`);
    }
    return s;
  }, [roverResult]);

  return (
    <div className="space-y-3.5">
      {/* Track Switcher */}
      <div className="flex flex-wrap gap-2">
        {([
          { id: 'letters', ar: 'الحروف والقراءة والكتابة والنطق', en: 'Letters, Writing & Speech' },
          { id: 'numbers', ar: 'الأرقام والعدّ والحساب', en: 'Numbers & Arithmetic' },
          { id: 'fractions_equations', ar: 'الكسور والمعادلات المتوازنة', en: 'Fractions & Equations' },
          { id: 'shapes_colors', ar: 'الأشكال والألوان والهندسة', en: 'Shapes & Colors' },
          { id: 'coding', ar: 'البرمجة وتاريخ الحضارات', en: 'Coding & World Atlas' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTrack(t.id)}
            className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
              track === t.id
                ? 'border-teal-300 bg-teal-500 text-slate-950'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
            }`}
          >
            {L(t.ar, t.en)}
          </button>
        ))}
      </div>

      {/* TRACK 1: LETTERS, PRONUNCIATION, WRITING & WORD ASSEMBLY */}
      {track === 'letters' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-sky-400/30 bg-[#0d222e] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setLangMode('ar');
                    setLetterIdx(0);
                    setBuiltSyllables([]);
                  }}
                  className={`cursor-pointer rounded px-2.5 py-1 text-xs font-bold ${
                    langMode === 'ar' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200'
                  }`}
                >
                  {L('الأبجدية العربية', 'Arabic Letters')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLangMode('en');
                    setLetterIdx(0);
                    setBuiltSyllables([]);
                  }}
                  className={`cursor-pointer rounded px-2.5 py-1 text-xs font-bold ${
                    langMode === 'en' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200'
                  }`}
                >
                  {L('الأبجدية الإنجليزية', 'English Phonics')}
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  speakText(
                    langMode === 'ar' ? activeLetter.soundAr : `${activeLetter.glyph}, ${activeLetter.sampleWordEn}`,
                    langMode === 'ar' ? 'ar-SA' : 'en-US',
                  )
                }
                className="cursor-pointer rounded border border-sky-400/60 bg-sky-500/20 px-2.5 py-1 text-xs font-bold text-sky-100 hover:bg-sky-500/35"
              >
                {L('استماع للنطق', 'Pronounce')}
              </button>
            </div>

            {/* Letter Grid */}
            <div className="flex flex-wrap gap-1.5">
              {letters.map((item, idx) => (
                <button
                  key={item.glyph}
                  type="button"
                  onClick={() => {
                    setLetterIdx(idx);
                    setBuiltSyllables([]);
                    clearCanvas();
                  }}
                  className={`h-10 w-10 cursor-pointer rounded-lg border text-base font-extrabold transition ${
                    letterIdx % letters.length === idx
                      ? 'border-teal-300 bg-teal-500 text-slate-950'
                      : 'border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800'
                  }`}
                >
                  {item.glyph}
                </button>
              ))}
            </div>

            <div className="rounded-lg bg-slate-950/60 p-2.5 text-xs text-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-amber-300">
                  {activeLetter.nameAr} · {activeLetter.soundAr}
                </div>
                {langMode === 'ar' && (
                  <span className="rounded border border-teal-400/50 bg-teal-500/15 px-2.5 py-0.5 text-sm font-extrabold text-teal-200">
                    {formatLetterWithHaraka(activeLetter.glyph, harakaId)}
                  </span>
                )}
              </div>
              <div className="mt-1 text-[11px] text-slate-300">
                {L(activeLetter.strokeHintAr, activeLetter.strokeHintEn)}
              </div>
              {langMode === 'ar' && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ARABIC_HARAKAT.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => {
                        setHarakaId(h.id);
                        speakText(formatLetterWithHaraka(activeLetter.glyph, h.id), 'ar-SA');
                      }}
                      className={`cursor-pointer rounded border px-2 py-0.5 text-[11px] font-bold transition ${
                        harakaId === h.id
                          ? 'border-amber-300 bg-amber-400 text-slate-950'
                          : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                      }`}
                      title={L(h.descAr, h.descEn)}
                    >
                      {formatLetterWithHaraka(activeLetter.glyph, h.id)} · {L(h.nameAr, h.nameEn)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Syllable Reading Assembly */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-teal-200">
                {L(
                  `ركّب مقاطع الكلمة بالترتيب (${activeLetter.sampleWordAr}):`,
                  `Assemble syllables in order (${activeLetter.sampleWordEn}):`,
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {activeLetter.syllables.map((syl, i) => (
                  <button
                    key={`${syl}-${i}`}
                    type="button"
                    onClick={() => handleTapSyllable(syl)}
                    className="cursor-pointer rounded border border-teal-400/50 bg-slate-800 px-3 py-1.5 text-sm font-extrabold text-teal-200 hover:bg-teal-600/30"
                  >
                    {syl}
                  </button>
                ))}
                <span className="ms-2 font-mono-num text-sm font-extrabold text-emerald-300">
                  {builtSyllables.join('') || '—'}
                </span>
              </div>
              {syllableError && (
                <div className="text-[11px] font-semibold text-amber-300">{syllableError}</div>
              )}
            </div>

            {/* Quick Recognition Match Quiz */}
            <div className="space-y-2 rounded-lg border border-sky-400/30 bg-slate-950/75 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-sky-200">
                  {L('اختبار التعرّف السريع على الحرف', 'Quick Letter Match Check')}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => speakText(letterQuiz.speechText, langMode === 'ar' ? 'ar-SA' : 'en-US')}
                    className="cursor-pointer rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500/35"
                  >
                    🔊 {L('انطق', 'Speak')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuizSeed((s) => s + 1);
                      setQuizFeedback(null);
                    }}
                    className="cursor-pointer rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:bg-slate-700"
                  >
                    {L('سؤال آخر', 'Next')}
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-slate-200">{L(letterQuiz.promptAr, letterQuiz.promptEn)}</p>
              <div className="flex flex-wrap gap-1.5">
                {letterQuiz.choices.map((ch) => (
                  <button
                    key={ch.glyph}
                    type="button"
                    onClick={() => handleCheckQuizLetter(ch.glyph)}
                    className="min-w-[44px] cursor-pointer rounded-lg border border-sky-400/45 bg-slate-900 px-3 py-1.5 text-sm font-extrabold text-white hover:bg-sky-600/30"
                  >
                    {ch.glyph}
                  </button>
                ))}
              </div>
              {quizFeedback && (
                <div
                  className={`text-[11px] font-bold ${
                    quizFeedback.passed ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {quizFeedback.msg}
                </div>
              )}
            </div>
          </div>

          {/* Interactive Writing Pad Canvas */}
          <div className="space-y-2.5 rounded-xl border border-teal-400/30 bg-[#0d2229] p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-teal-200">
                {L(`لوح التمرّن على كتابة «${activeLetter.glyph}»`, `Trace & Write "${activeLetter.glyph}"`)}
              </span>
              <button
                type="button"
                onClick={clearCanvas}
                className="cursor-pointer rounded bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
              >
                {L('مسح اللوح', 'Clear Pad')}
              </button>
            </div>
            <div className="relative overflow-hidden rounded-lg border border-slate-700 bg-slate-950">
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-8xl font-extrabold text-slate-800/70 select-none">
                {activeLetter.glyph}
              </div>
              <canvas
                ref={canvasRef}
                width={320}
                height={180}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                className="relative z-10 h-[170px] w-full cursor-crosshair touch-none"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleCheckStroke}
                className="cursor-pointer rounded bg-teal-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-teal-300"
              >
                {L('تحقق من خط الحرف', 'Verify Writing Stroke')}
              </button>
              {strokeFeedback && (
                <span className={`text-[11px] font-bold ${strokeFeedback.passed ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {strokeFeedback.msg}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TRACK 2: VISUAL NUMBERS & ADAPTIVE ARITHMETIC */}
      {track === 'numbers' && (
        <div className="space-y-3 rounded-xl border border-teal-400/35 bg-[#0d2229] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-teal-200">{L(arith.promptAr, arith.promptEn)}</h3>
            <button
              type="button"
              onClick={() => {
                setArithSeed((s) => s + 1);
                setArithInput('');
                setArithFeedback(null);
                setShowArithHint(false);
              }}
              className="cursor-pointer rounded bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700"
            >
              {L('تحدٍّ جديد', 'Next Exercise')}
            </button>
          </div>

          {/* Visual Counting Representation (Scales intuitively from zero!) */}
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-950/60 p-3 text-sm">
            <div className="flex max-w-[260px] flex-wrap gap-1">
              {Array.from({ length: Math.min(24, arith.leftValue) }).map((_, i) => (
                <span key={i} className="inline-block h-4 w-4 rounded bg-sky-400/80" />
              ))}
            </div>
            <span className="font-mono-num text-lg font-extrabold text-amber-300">{arith.operator}</span>
            <div className="flex max-w-[220px] flex-wrap gap-1">
              {Array.from({ length: Math.min(18, arith.rightValue) }).map((_, i) => (
                <span key={i} className="inline-block h-4 w-4 rounded bg-teal-400/80" />
              ))}
            </div>
          </div>

          <form onSubmit={handleCheckArithmetic} className="flex flex-wrap items-center gap-2">
            <label className="text-xs text-slate-200">
              {L('الإجابة:', 'Answer:')}
              <input
                type="number"
                value={arithInput}
                onChange={(e) => setArithInput(e.target.value)}
                placeholder="?"
                className="ms-2 w-24 rounded border border-slate-600 bg-slate-950 px-2.5 py-1.5 font-mono-num text-sm font-bold text-slate-100"
              />
            </label>
            <button
              type="submit"
              className="cursor-pointer rounded bg-teal-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-teal-300"
            >
              {L('تحقق من الحل', 'Check Solution')}
            </button>
            <button
              type="button"
              onClick={() => setShowArithHint((v) => !v)}
              className="cursor-pointer rounded border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-200"
            >
              {L('تلميح «رافق»', 'Rafeq Hint')}
            </button>
          </form>

          {showArithHint && (
            <div className="rounded border border-amber-400/40 bg-amber-950/40 p-2 text-xs text-amber-100">
              {L(arith.hintAr, arith.hintEn)}
            </div>
          )}
          {arithFeedback && (
            <div
              className={`rounded-lg px-3 py-2 text-xs font-bold ${
                arithFeedback.passed ? 'bg-emerald-950/60 text-emerald-200' : 'bg-rose-950/50 text-rose-200'
              }`}
            >
              {arithFeedback.msg}
            </div>
          )}
        </div>
      )}

      {/* TRACK: FRACTIONS & BALANCED EQUATIONS */}
      {track === 'fractions_equations' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {/* Fractions & Energy Sectors */}
          <div className="space-y-3 rounded-xl border border-sky-400/35 bg-[#0d222e] p-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-sky-200">
                {L('الكسور وتمثيل خلايا الطاقة', 'Fractions & Energy Sectors')}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setFracSeed((s) => s + 1);
                  setFracFeedback(null);
                }}
                className="cursor-pointer rounded bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200"
              >
                {L('كسر جديد', 'Next Fraction')}
              </button>
            </div>

            <p className="text-xs text-slate-200">{L(fraction.promptAr, fraction.promptEn)}</p>

            {/* Visual Fraction Segment Display */}
            <div className="flex items-center justify-center rounded-lg bg-slate-950/70 p-3">
              <div className="flex flex-col items-center gap-2">
                <div className="flex h-10 w-48 overflow-hidden rounded-md border border-sky-400/50 bg-slate-900">
                  {Array.from({ length: fraction.visualTotalParts }).map((_, idx) => (
                    <div
                      key={idx}
                      className={`flex flex-1 items-center justify-center border-r border-slate-950/60 font-mono-num text-[11px] font-bold transition-all ${
                        idx < fraction.visualActiveParts
                          ? 'bg-gradient-to-t from-sky-500 to-teal-300 text-slate-950 shadow-inner'
                          : 'bg-slate-900 text-slate-600'
                      }`}
                    >
                      {idx + 1}
                    </div>
                  ))}
                </div>
                <div className="text-[11px] font-mono-num text-sky-300">
                  {L(
                    `${fraction.visualActiveParts} أجزاء نشطة من إجمالي ${fraction.visualTotalParts}`,
                    `${fraction.visualActiveParts} active parts of ${fraction.visualTotalParts} total`,
                  )}
                </div>
              </div>
            </div>

            {/* Fraction Answer Choices */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-300">
                {L('اختر الكسر الصحيح لتوجيه الشحنة:', 'Select the correct fraction to channel energy:')}
              </div>
              <div className="flex flex-wrap gap-2">
                {fraction.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleCheckFraction(opt)}
                    className="cursor-pointer rounded-lg border border-sky-400/50 bg-slate-900 px-3.5 py-1.5 font-mono-num text-sm font-extrabold text-sky-100 hover:border-sky-300 hover:bg-sky-600/30"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {fracFeedback && (
              <div
                className={`rounded-lg px-3 py-2 text-xs font-bold ${
                  fracFeedback.passed ? 'bg-emerald-950/60 text-emerald-200' : 'bg-rose-950/50 text-rose-200'
                }`}
              >
                {fracFeedback.msg}
              </div>
            )}
            <div className="rounded border border-sky-400/20 bg-sky-950/30 p-2 text-[11px] text-sky-200/90">
              💡 {L(fraction.hintAr, fraction.hintEn)}
            </div>
          </div>

          {/* Balanced Linear Equations */}
          <div className="space-y-3 rounded-xl border border-amber-400/35 bg-[#171f28] p-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-amber-200">
                {L('المعادلات وموازنة المحطات', 'Equilibrium & Balance Equations')}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEqSeed((s) => s + 1);
                  setEqInput('');
                  setEqFeedback(null);
                  setShowEqHint(false);
                }}
                className="cursor-pointer rounded bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200"
              >
                {L('معادلة أخرى', 'Next Equation')}
              </button>
            </div>

            <p className="text-xs text-slate-200">{L(equation.promptAr, equation.promptEn)}</p>

            {/* Balance Scale representation */}
            <div className="flex items-center justify-center gap-3 rounded-lg bg-slate-950/70 p-3">
              <span className="text-2xl">{equation.visualIcon}</span>
              <div className="rounded-md border border-amber-400/60 bg-amber-950/40 px-3.5 py-1.5 font-mono-num text-base font-extrabold text-amber-200">
                {equation.equationDisplay}
              </div>
            </div>

            <form onSubmit={handleCheckEquation} className="flex flex-wrap items-center gap-2">
              <label className="text-xs text-slate-200">
                <span className="font-mono-num font-bold text-amber-300">x = </span>
                <input
                  type="number"
                  value={eqInput}
                  onChange={(e) => setEqInput(e.target.value)}
                  placeholder="?"
                  className="w-20 rounded border border-slate-600 bg-slate-950 px-2 py-1 font-mono-num text-sm font-bold text-slate-100"
                />
              </label>
              <button
                type="submit"
                className="cursor-pointer rounded bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
              >
                {L('تحقق من الموازنة', 'Check Balance')}
              </button>
              <button
                type="button"
                onClick={() => setShowEqHint((v) => !v)}
                className="cursor-pointer rounded border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-200"
              >
                {L('تلميح', 'Hint')}
              </button>
            </form>

            {showEqHint && (
              <div className="rounded border border-amber-400/40 bg-amber-950/40 p-2 text-xs text-amber-100">
                {L(equation.hintAr, equation.hintEn)}
              </div>
            )}
            {eqFeedback && (
              <div
                className={`rounded-lg px-3 py-2 text-xs font-bold ${
                  eqFeedback.passed ? 'bg-emerald-950/60 text-emerald-200' : 'bg-rose-950/50 text-rose-200'
                }`}
              >
                {eqFeedback.msg}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TRACK: GEOMETRY SHAPES & COLOR MIXING */}
      {track === 'shapes_colors' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {/* Geometry Explorer */}
          <div className="space-y-3 rounded-xl border border-teal-400/35 bg-[#0d2229] p-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-teal-200">
                {L('الأشكال الهندسية وتطبيقات الدروع والدقة', 'Geometry & Combat Shield Upgrades')}
              </h3>
            </div>

            {/* Shape Selector Bar */}
            <div className="flex flex-wrap gap-1.5">
              {GEOMETRY_SHAPES.map((shape) => (
                <button
                  key={shape.id}
                  type="button"
                  onClick={() => {
                    setSelectedShapeId(shape.id);
                    onCompleteStage('math_geo', 'experiment', 1);
                  }}
                  className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                    activeShape.id === shape.id
                      ? 'border-teal-300 bg-teal-500 text-slate-950'
                      : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <span>{shape.symbol}</span>
                  <span>{L(shape.nameAr, shape.nameEn)}</span>
                </button>
              ))}
            </div>

            {/* Active Shape Detail Card */}
            <div className="rounded-lg border border-teal-500/30 bg-slate-950/70 p-3 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-lg font-extrabold text-teal-200">
                  {activeShape.symbol} {L(activeShape.nameAr, activeShape.nameEn)} ({activeShape.dimension})
                </span>
                <span className="rounded bg-teal-500/20 px-2 py-0.5 text-[11px] font-mono-num text-teal-300">
                  {L(`أضلاع: ${activeShape.sides} | زوايا: ${activeShape.corners}`, `Sides: ${activeShape.sides} | Corners: ${activeShape.corners}`)}
                </span>
              </div>
              <p className="text-slate-300 leading-relaxed">{L(activeShape.descAr, activeShape.descEn)}</p>
              <div className="rounded border border-amber-400/30 bg-amber-950/30 p-2 text-[11px] text-amber-200 font-semibold">
                🛡 {L(`الأثر التكتيكي بالقتال: ${activeShape.combatEffectAr}`, `Tactical Combat Resonance: ${activeShape.combatEffectEn}`)}
              </div>
            </div>
          </div>

          {/* Color Mixing & Chemical Resonance Lab */}
          <div className="space-y-3 rounded-xl border border-fuchsia-400/35 bg-[#1c1228] p-3.5">
            <h3 className="text-xs font-extrabold text-fuchsia-200">
              {L('مختبر تركيب الألوان والرنين الكيميائي', 'Color Synthesis & Chemical Resonance')}
            </h3>

            <div className="space-y-2">
              <div>
                <span className="text-[11px] font-bold text-slate-300">
                  {L('اللون الأساسي الأول:', 'Primary Color 1:')}
                </span>
                <div className="mt-1 flex gap-2">
                  {(['yellow', 'blue', 'red'] as const).map((cId) => {
                    const c = COLORS_CURRICULUM.find((item) => item.id === cId)!;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setPrimaryColorA(c.id);
                          onCompleteStage('chemistry', 'experiment', 1);
                        }}
                        className={`flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-bold transition ${
                          primaryColorA === c.id
                            ? 'border-white bg-slate-800 text-white shadow-md'
                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: c.colorHex }} />
                        <span>{L(c.nameAr, c.nameEn)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="text-[11px] font-bold text-slate-300">
                  {L('اللون الأساسي الثاني:', 'Primary Color 2:')}
                </span>
                <div className="mt-1 flex gap-2">
                  {(['blue', 'yellow', 'red'] as const).map((cId) => {
                    const c = COLORS_CURRICULUM.find((item) => item.id === cId)!;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setPrimaryColorB(c.id);
                          onCompleteStage('chemistry', 'experiment', 1);
                        }}
                        className={`flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-bold transition ${
                          primaryColorB === c.id
                            ? 'border-white bg-slate-800 text-white shadow-md'
                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: c.colorHex }} />
                        <span>{L(c.nameAr, c.nameEn)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Synthesis Outcome Card */}
            <div className="rounded-lg border border-fuchsia-500/30 bg-slate-950/70 p-3 text-xs space-y-2">
              <div className="flex items-center gap-2">
                <span className="h-5 w-5 rounded-full border border-white/60 shadow" style={{ backgroundColor: mixedColor.colorHex }} />
                <span className="font-extrabold text-white text-sm">
                  {L(`اللون الناتج: ${mixedColor.nameAr}`, `Resulting Color: ${mixedColor.nameEn}`)}
                </span>
                {mixedColor.mixRecipeAr && (
                  <span className="text-[11px] font-mono-num text-slate-400">({mixedColor.mixRecipeAr})</span>
                )}
              </div>
              <div className="rounded border border-emerald-400/30 bg-emerald-950/30 p-2 text-[11px] text-emerald-200 font-semibold">
                ⚗ {L(`الرنين القتالي والعلمي: ${mixedColor.combatResonance}`, `Combat & Scientific Resonance: ${mixedColor.combatResonance}`)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TRACK 3: ROVER CODING PUZZLE & WORLD HISTORY/GEOGRAPHY ATLAS */}
      {track === 'coding' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {/* Interactive 5x5 Rover Algorithm Grid */}
          <div className="space-y-2.5 rounded-xl border border-violet-400/35 bg-[#121c2b] p-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-violet-200">{L(puzzle.titleAr, puzzle.titleEn)}</h3>
              <button
                type="button"
                onClick={() => {
                  setPuzzleIdx((i) => i + 1);
                  setCommands([]);
                  setRoverResult(null);
                }}
                className="cursor-pointer rounded bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200"
              >
                {L('مهمة برمجة أخرى', 'Next Grid')}
              </button>
            </div>

            <div className="grid w-fit grid-cols-5 gap-1 rounded-lg bg-slate-950 p-2">
              {Array.from({ length: puzzle.gridSize * puzzle.gridSize }).map((_, idx) => {
                const gx = idx % puzzle.gridSize;
                const gy = Math.floor(idx / puzzle.gridSize);
                const isStart = gx === puzzle.startX && gy === puzzle.startY;
                const isGoal = gx === puzzle.goalX && gy === puzzle.goalY;
                const isObs = puzzle.obstacles.some(([ox, oy]) => ox === gx && oy === gy);
                const inTrail = trailSet.has(`${gx},${gy}`);
                return (
                  <div
                    key={idx}
                    className={`flex h-9 w-9 items-center justify-center rounded border text-xs font-bold ${
                      isGoal
                        ? 'border-emerald-300 bg-emerald-500/30 text-emerald-200'
                        : isObs
                          ? 'border-rose-400/40 bg-rose-900/50 text-rose-200'
                          : isStart
                            ? 'border-sky-300 bg-sky-500/30 text-sky-100'
                            : inTrail
                              ? 'border-amber-300/60 bg-amber-400/25 text-amber-200'
                              : 'border-slate-800 bg-slate-900 text-slate-600'
                    }`}
                  >
                    {isGoal ? '★' : isStart ? '▶' : isObs ? '■' : inTrail ? '•' : ''}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {([
                { cmd: 'F', ar: 'تقدم للأمام (F)', en: 'Forward (F)' },
                { cmd: 'L', ar: 'انعطف يسارًا (L)', en: 'Left (L)' },
                { cmd: 'R', ar: 'انعطف يمينًا (R)', en: 'Right (R)' },
              ] as const).map((b) => (
                <button
                  key={b.cmd}
                  type="button"
                  disabled={commands.length >= puzzle.maxCommands}
                  onClick={() => setCommands((c) => [...c, b.cmd])}
                  className="cursor-pointer rounded border border-violet-400/50 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-violet-100 hover:bg-violet-500/25 disabled:opacity-40"
                >
                  {L(b.ar, b.en)}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setCommands([]);
                  setRoverResult(null);
                }}
                className="cursor-pointer rounded bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-300"
              >
                {L('مسح', 'Reset')}
              </button>
            </div>

            <div className="rounded bg-slate-950/70 px-2.5 py-1.5 font-mono-num text-xs text-sky-200">
              {L('الأوامر', 'Queue')} ({commands.length}/{puzzle.maxCommands}): {commands.join(' → ') || '—'}
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={commands.length === 0}
                onClick={handleRunRover}
                className="cursor-pointer rounded bg-violet-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-violet-300 disabled:opacity-40"
              >
                {L('تشغيل الخوارزمية', 'Execute Algorithm')}
              </button>
              {roverResult && (
                <span className={`text-xs font-bold ${roverResult.reachedGoal ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {roverResult.reachedGoal
                    ? L('وصل المستكشف للهدف بنجاح!', 'Rover reached goal!')
                    : roverResult.crashed
                      ? L('اصطدم بعائق — عدّل التسلسل.', 'Obstacle hit — refine steps.')
                      : L('أضف خطوات إضافية للوصول إلى ★.', 'Add steps to reach ★.')}
                </span>
              )}
            </div>
          </div>

          {/* World History, Geography & Combat Integration Milestones */}
          <div className="space-y-2 rounded-xl border border-amber-400/30 bg-[#142029] p-3.5">
            <h3 className="text-xs font-extrabold text-amber-200">
              {L('أطلس العلماء والتاريخ والجغرافيا', 'World Scientists, History & Geography Atlas')}
            </h3>
            <div className="space-y-2">
              {WORLD_ATLAS_MILESTONES.map((m) => (
                <div key={m.id} className="rounded-lg border border-slate-700/70 bg-slate-900/70 p-2.5 text-xs">
                  <div className="font-extrabold text-sky-200">
                    {L(m.scientistAr, m.scientistEn)} ·{' '}
                    <span className="font-normal text-amber-300">{L(m.regionAr, m.regionEn)}</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-200">{L(m.discoveryAr, m.discoveryEn)}</p>
                  <div className="mt-1 text-[11px] font-semibold text-teal-300">
                    {L(`التطبيق القتالي: ${m.clueAr}`, `Combat Tip: ${m.clueEn}`)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

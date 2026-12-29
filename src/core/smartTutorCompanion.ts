/**
 * Rtiqa World — Zero-Cost In-World Smart Tutor Companion («المعلم الذكي — رافق»)
 *
 * Pure domain module (zero paid AI calls, zero React/Three.js imports).
 * Guides learners from Zero (Arabic/English letters, phonics, counting) to Pro
 * (physics, chemistry, biology, engineering, algorithms & solar tracking loops)
 * using interactive micro-simulations, non-spoiling hints, audio scripts, and
 * adaptive weakness recommendations.
 */

import {
  computeDomainMastery,
  getKnowledgeDomain,
  getNodesForDomain,
  KnowledgeDomainId,
  KnowledgeProgressMap,
} from './knowledgeTreeEngine';
import { getWeakestDomainSummary, WeaknessStatsMap } from './dynamicAdventuresAndTutor';
import { WeatherKind } from './catalog';
import { generateSolarTrackingScenario } from './expansionPacks/solarObservatoryPack';

export type TutorTier = 'zero' | 'intermediate' | 'pro';

export interface TutorMicroSim {
  readonly labelAr: string;
  readonly labelEn: string;
  readonly unit: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly defaultVal: number;
  readonly targetVal: number;
  readonly tolerance: number;
  readonly formulaAr: string;
  readonly formulaEn: string;
  readonly evaluate: (val: number) => {
    ok: boolean;
    outputDisplay: string;
    feedbackAr: string;
    feedbackEn: string;
  };
}

export interface TutorLessonCard {
  readonly id: string;
  readonly tier: TutorTier;
  readonly domainId: KnowledgeDomainId;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly voiceScriptAr: string;
  readonly voiceScriptEn: string;
  readonly explanationAr: string;
  readonly explanationEn: string;
  readonly exampleAr: string;
  readonly exampleEn: string;
  readonly hintAr: string;
  readonly hintEn: string;
  readonly scienceFactAr?: string;
  readonly scienceFactEn?: string;
  readonly gameAbilityNoteAr?: string;
  readonly gameAbilityNoteEn?: string;
  readonly microSim: TutorMicroSim;
}

export interface TutorDiagnosticPlan {
  readonly weakestDomainId: KnowledgeDomainId;
  readonly weakestDomainNameAr: string;
  readonly weakestDomainNameEn: string;
  readonly accuracyPct: number;
  readonly losses: number;
  readonly recommendedTier: TutorTier;
  readonly recommendedLessonId: string;
  readonly coachingAr: string;
  readonly coachingEn: string;
}

export function buildTutorLessons(
  seed: number = 17,
  weather: WeatherKind = 'clear',
): readonly TutorLessonCard[] {
  const s = Math.abs(Math.floor(seed)) || 17;
  const numA = 2 + (s % 5); // 2..6
  const numB = 3 + ((s * 3) % 5); // 3..7
  const sumTarget = numA + numB;
  const solar = generateSolarTrackingScenario(s, weather);
  const targetVoltage = (2 + (s % 4)) * 4; // 8, 12, 16, 20
  const targetResistance = 4;
  const targetCurrent = targetVoltage / targetResistance;

  return [
    {
      id: 'tutor-zero-arabic-phonics',
      tier: 'zero',
      domainId: 'languages',
      titleAr: 'الحروف والمقاطع الصوتية (من الصفر)',
      titleEn: 'Letters & Syllables (From Zero)',
      voiceScriptAr: 'مرحبًا! في العربية نركّب الحرف مع الحركة لنصنع مقطعًا صوتيًا واضحًا: بَ، بُ، بِ. جرّب ضبط عدد الحركات لتركيب كلمة علم.',
      voiceScriptEn: 'Welcome! Combine letters with short vowels to form clear syllables and build words step by step.',
      explanationAr: 'القراءة تبدأ بالربط بين شكل الحرف وصوته. تكرار المقطع بصوت مسموع يثبّت النطق والكتابة معًا.',
      explanationEn: 'Reading begins by pairing letter shapes with sounds. Speaking syllables aloud reinforces spelling and fluency.',
      exampleAr: 'مثال: عِـ (كسرة) + لْـ (سكون) + م = عِلْم (3 مقاطع حروف).',
      exampleEn: 'Example: /s/ + /a/ + /t/ = sat (3 distinct phonemes).',
      hintAr: 'عُدّ الأصوات في كلمة «عِلْم» من اليمين إلى اليسار.',
      hintEn: 'Count the distinct letter sounds in the word "علم" (Science).',
      microSim: {
        labelAr: 'عدد أحرف كلمة «علم»',
        labelEn: 'Letters in "علم" (Science)',
        unit: 'حرف',
        min: 1,
        max: 6,
        step: 1,
        defaultVal: 1,
        targetVal: 3,
        tolerance: 0,
        formulaAr: 'ع + ل + م',
        formulaEn: 'Ain + Lam + Meem',
        evaluate: (val) => ({
          ok: val === 3,
          outputDisplay: `${val}`,
          feedbackAr:
            val === 3
              ? 'ممتاز! عَين + لام + ميم = 3 أحرف (عِلْم). نطقتها وركّبتها بنجاح!'
              : val < 3
                ? 'أقل من المطلوب — أضف صوتًا آخر للكلمة.'
                : 'أكثر من المطلوب — أنقص عدد الأحرف لتطابق كلمة «علم».',
          feedbackEn:
            val === 3
              ? 'Exact match! 3 letters form "عِلْم" (Science).'
              : val < 3
                ? 'Too few sounds — slide higher.'
                : 'Too many letters — slide lower.',
        }),
      },
    },
    {
      id: 'tutor-zero-counting-balance',
      tier: 'zero',
      domainId: 'math',
      titleAr: 'الجمع وتوازن الأرقام',
      titleEn: 'Counting & Number Balance',
      voiceScriptAr: `لنوازن الكفتين! لديك ${numA} ثم أضفنا ${numB}. كم المجموع الكلي لتتوازن الميزان؟`,
      voiceScriptEn: `Let us balance the scale! Combine ${numA} plus ${numB} to reach exact equilibrium.`,
      explanationAr: 'الجمع يعني ضمّ مجموعتين معًا في قيمة واحدة. هذه الفكرة نفسها تقودنا لاحقًا للمعادلات والجبر.',
      explanationEn: 'Addition joins two groups into one total—the exact intuition behind algebra and physics torque.',
      exampleAr: `مثال متجدد: ${numA} + ${numB} = ؟ (تتبدل الأرقام مع كل جولة).`,
      exampleEn: `Live example: ${numA} + ${numB} = ? (randomized each round).`,
      hintAr: `ابدأ من الرقم الأكبر (${Math.max(numA, numB)}) وعُدّ تصاعديًا بمقدار ${Math.min(numA, numB)}.`,
      hintEn: `Start from ${Math.max(numA, numB)} and count upward ${Math.min(numA, numB)} steps.`,
      microSim: {
        labelAr: `مجموع (${numA} + ${numB})`,
        labelEn: `Sum (${numA} + ${numB})`,
        unit: '',
        min: 2,
        max: 16,
        step: 1,
        defaultVal: 4,
        targetVal: sumTarget,
        tolerance: 0,
        formulaAr: `${numA} + ${numB} = ?`,
        formulaEn: `${numA} + ${numB} = ?`,
        evaluate: (val) => ({
          ok: val === sumTarget,
          outputDisplay: `${val}`,
          feedbackAr:
            val === sumTarget
              ? `إتقان رائع! الكفتان متوازنتان تمامًا عند ${sumTarget}.`
              : val < sumTarget
                ? `المجموع ما زال أصغر — أضف ${sumTarget - val} للوصول للتوازن.`
                : `تجاوزت التوازن — أنقص ${val - sumTarget}.`,
          feedbackEn:
            val === sumTarget
              ? `Balanced! ${numA} + ${numB} = ${sumTarget}.`
              : val < sumTarget
                ? 'Still light — add a bit more.'
                : 'Too heavy — slide down.',
        }),
      },
    },
    {
      id: 'tutor-mid-ohm-circuit',
      tier: 'intermediate',
      domainId: 'physics',
      titleAr: 'قانون أوم للدارة الآمنة',
      titleEn: 'Ohm’s Law Safety Lab',
      voiceScriptAr: `الجهد الآن ${targetVoltage} فولت والمقاومة ${targetResistance} أوم. اضبط التيار الآمن بحسب قانون أوم: التيار يساوي الجهد مقسومًا على المقاومة.`,
      voiceScriptEn: `Voltage is ${targetVoltage}V with ${targetResistance}Ω resistance. Tune current I = V / R.`,
      explanationAr: 'كلما زادت المقاومة قلّ تدفق التيار الكهربائي؛ الفهم الدقيق يمنع الحمل الزائد في أجهزة العالم ثلاثي الأبعاد.',
      explanationEn: 'Higher resistance throttles electrical current; balancing I = V / R protects real and in-world rigs.',
      exampleAr: `المعطيات المتغيرة: V = ${targetVoltage}V · R = ${targetResistance}Ω.`,
      exampleEn: `Live inputs: V = ${targetVoltage}V · R = ${targetResistance}Ω.`,
      hintAr: `اقسم ${targetVoltage} على ${targetResistance} للحصول على الأمبير الآمن.`,
      hintEn: `Divide ${targetVoltage} by ${targetResistance} to find safe Amps.`,
      microSim: {
        labelAr: 'التيار المطلوب (I)',
        labelEn: 'Safe Current (I)',
        unit: 'A',
        min: 1,
        max: 8,
        step: 1,
        defaultVal: 1,
        targetVal: targetCurrent,
        tolerance: 0,
        formulaAr: `I = ${targetVoltage} ÷ ${targetResistance}`,
        formulaEn: `I = ${targetVoltage} ÷ ${targetResistance}`,
        evaluate: (val) => ({
          ok: val === targetCurrent,
          outputDisplay: `${val}A`,
          feedbackAr:
            val === targetCurrent
              ? `دارة متوازنة تمامًا (${val}A)! جاهز لمعايرة برج أوم في الأكاديمية.`
              : val > targetCurrent
                ? 'تيار مرتفع! اخفض القيمة لتجنب الحمل الزائد.'
                : 'تيار ضعيف — ارفعه لمطابقة المعادلة.',
          feedbackEn:
            val === targetCurrent
              ? `Safe circuit lock (${val}A)! Ready for the Academy Ohm Pylon.`
              : val > targetCurrent
                ? 'Overcurrent warning — dial down!'
                : 'Too low — increase current.',
        }),
      },
    },
    {
      id: 'tutor-mid-chemistry-ph',
      tier: 'intermediate',
      domainId: 'chemistry',
      titleAr: 'معايرة الحمض والقاعدة (pH 7.0)',
      titleEn: 'Acid-Base Neutralization (pH 7.0)',
      voiceScriptAr: `لدينا محلول حمضي عند درجة pH تساوي ${(7 - (2 + (s % 4)) * 0.5).toFixed(1)}. أضف القطرات المتوازنة للوصول إلى التعادل التام pH 7.0.`,
      voiceScriptEn: `Neutralize the solution step by step using base drops to reach pH 7.0 safely.`,
      explanationAr: 'كل قطرة قاعدة ترفع رقم الحموضة pH بمقدار 0.5 حتى يتوازن المحلول عند النقطة المتعادلة 7.0.',
      explanationEn: 'Each base drop raises pH by 0.5 until neutral equilibrium at pH 7.0 is reached.',
      exampleAr: `من pH ${(7 - (2 + (s % 4)) * 0.5).toFixed(1)} إلى 7.0 بمقدار +0.5 لكل قطرة.`,
      exampleEn: `From pH ${(7 - (2 + (s % 4)) * 0.5).toFixed(1)} up to 7.0 (+0.5 per drop).`,
      hintAr: `احسب الفرق عن 7.0 ثم اضرب في 2 لمعرفة عدد القطرات.`,
      hintEn: `Compute (7.0 - start pH) × 2 to find the needed drop count.`,
      microSim: {
        labelAr: 'عدد قطرات المعادلة',
        labelEn: 'Neutralizing Base Drops',
        unit: 'قطرة',
        min: 1,
        max: 8,
        step: 1,
        defaultVal: 1,
        targetVal: 2 + (s % 4),
        tolerance: 0,
        formulaAr: `pH = ${(7 - (2 + (s % 4)) * 0.5).toFixed(1)} + (drops × 0.5)`,
        formulaEn: `pH = ${(7 - (2 + (s % 4)) * 0.5).toFixed(1)} + (drops × 0.5)`,
        evaluate: (val) => {
          const targetDrops = 2 + (s % 4);
          const startPh = 7 - targetDrops * 0.5;
          const curPh = Number((startPh + val * 0.5).toFixed(1));
          return {
            ok: val === targetDrops,
            outputDisplay: `pH ${curPh}`,
            feedbackAr:
              val === targetDrops
                ? `تعادل كيميائي دقيق عند pH 7.0 باستخدام ${val} قطرات!`
                : curPh < 7
                  ? `المحلول ما زال حمضيًا (pH ${curPh}) — أضف قطرات أكثر.`
                  : `تجاوزت التعادل إلى وسط قاعدي (pH ${curPh}) — قلل القطرات.`,
            feedbackEn:
              val === targetDrops
                ? `Exact neutral balance at pH 7.0 with ${val} drops!`
                : curPh < 7
                  ? `Still acidic (pH ${curPh}) — add more base drops.`
                  : `Overshot to basic (pH ${curPh}) — dial back drops.`,
          };
        },
      },
    },
    {
      id: 'tutor-pro-solar-loop',
      tier: 'pro',
      domainId: 'coding',
      titleAr: 'حلقة التتبع الشمسي والطقس (متقدم)',
      titleEn: 'Adaptive Solar-Tracking Loop (Pro)',
      voiceScriptAr: `${solar.titleAr}. ${solar.conditionAr} اضبط زاوية اللاقط باستخدام معادلة التتبع لتطبيق المعرفة على موقف متغير.`,
      voiceScriptEn: `${solar.titleEn}. ${solar.conditionEn} Apply the elevation formula with the live weather offset.`,
      explanationAr: solar.conditionAr,
      explanationEn: solar.conditionEn,
      exampleAr: solar.formulaSummaryAr,
      exampleEn: solar.formulaSummaryEn,
      hintAr: solar.hintAr,
      hintEn: solar.hintEn,
      microSim: {
        labelAr: 'زاوية اللاقط الشمسي',
        labelEn: 'Solar Relay Angle',
        unit: solar.unit,
        min: 15,
        max: 85,
        step: 1,
        defaultVal: 30,
        targetVal: solar.targetValue,
        tolerance: 4,
        formulaAr: solar.formulaSummaryAr,
        formulaEn: solar.formulaSummaryEn,
        evaluate: (val) => {
          const diff = Math.abs(val - solar.targetValue);
          return {
            ok: diff <= 4,
            outputDisplay: `${val}°`,
            feedbackAr:
              diff <= 4
                ? `قفل ضوئي دقيق (${val}° ≈ ${solar.targetValue}°)! طبّقت الخوارزمية بنجاح.`
                : val < solar.targetValue
                  ? `الزاوية منخفضة مقارنة بموقع الشمس — ارفعها قليلًا.`
                  : `الزاوية مرتفعة — اخفضها للوصول إلى أقصى طاقة.`,
            feedbackEn:
              diff <= 4
                ? `Solar lock achieved (${val}° ≈ ${solar.targetValue}°)! Great adaptive logic.`
                : val < solar.targetValue
                  ? 'Angle too low for current sun/weather offset.'
                  : 'Angle too high — lower slightly for peak capture.',
          };
        },
      },
    },
  ];
}

export function buildTutorDiagnosticPlan(
  weaknessStats: WeaknessStatsMap,
  progress: KnowledgeProgressMap,
  seed: number = 17,
  weather: WeatherKind = 'clear',
): TutorDiagnosticPlan {
  const weakest = getWeakestDomainSummary(weaknessStats, progress);
  const dom = getKnowledgeDomain(weakest.domainId);
  const mastery = computeDomainMastery(weakest.domainId, progress);
  const nodes = getNodesForDomain(weakest.domainId);
  const lessons = buildTutorLessons(seed, weather);

  const recommendedTier: TutorTier =
    mastery.percent < 25 ? 'zero' : mastery.percent < 65 ? 'intermediate' : 'pro';

  const matched =
    lessons.find((l) => l.domainId === weakest.domainId) ??
    lessons.find((l) => l.tier === recommendedTier) ??
    lessons[0];

  const nextNode = nodes.find((n) => !progress[n.id]?.completedAt);
  const coachingAr = nextNode
    ? `لاحظت أن مجال «${dom.nameAr}» يحتاج دعمًا (دقة ${weakest.accuracyPct}%). أنصحك بتجربة المحاكاة السريعة أدناه ثم حل عقدة «${nextNode.titleAr}» بنفسك.`
    : `تقدّمك ممتاز في «${dom.nameAr}»! جرّب تحدي التتبع الشمسي المتغير لاختبار قدرتك في مواقف جديدة.`;
  const coachingEn = nextNode
    ? `Your ${dom.nameEn} area could use practice (${weakest.accuracyPct}% accuracy). Try the live micro-sim below, then solve "${nextNode.titleEn}" independently.`
    : `Strong mastery in ${dom.nameEn}! Tackle the adaptive solar loop below to apply your skills to new conditions.`;

  return {
    weakestDomainId: weakest.domainId,
    weakestDomainNameAr: dom.nameAr,
    weakestDomainNameEn: dom.nameEn,
    accuracyPct: weakest.accuracyPct,
    losses: weakest.losses,
    recommendedTier,
    recommendedLessonId: matched.id,
    coachingAr,
    coachingEn,
  };
}

export interface LearnerErrorDiagnosis {
  readonly category: 'aligned' | 'underestimated' | 'overestimated' | 'extreme_overshoot';
  readonly causeAr: string;
  readonly causeEn: string;
  readonly nextStepAr: string;
  readonly nextStepEn: string;
}

/**
 * Pure diagnostic helper that analyzes *why* a learner's slider/experiment input missed
 * the scientific target and offers clear, non-spoiling corrective reasoning.
 */
export function diagnoseLearnerError(
  lesson: TutorLessonCard,
  submittedVal: number,
): LearnerErrorDiagnosis {
  const { targetVal, tolerance, min, max } = lesson.microSim;
  const diff = submittedVal - targetVal;
  if (Math.abs(diff) <= tolerance) {
    return {
      category: 'aligned',
      causeAr: 'فهم دقيق! القيمة المختارة تتوافق مع القانون العلمي ضمن هامش الأمان.',
      causeEn: 'Accurate reasoning! Your value satisfies the scientific model within tolerance.',
      nextStepAr: 'جرّب الآن تطبيق نفس القانون في جهاز ثلاثي الأبعاد أو بعثة تعاونية.',
      nextStepEn: 'Now apply this principle on a live 3D apparatus or cooperative expedition.',
    };
  }
  const span = Math.max(1, max - min);
  if (Math.abs(diff) >= span * 0.45) {
    return {
      category: 'extreme_overshoot',
      causeAr:
        diff > 0
          ? 'قيمة مرتفعة جدًا مقارنة بالمعطيات — قد تكون استخدمت جمعًا أو ضربًا بدل القسمة أو المعايرة الدقيقة.'
          : 'قيمة منخفضة جدًا مقارنة بالمعطيات — تحقق من الوحدات أو اتجاه التغيير المطلوب.',
      causeEn:
        diff > 0
          ? 'Far above target — check whether you multiplied/added instead of calibrating down.'
          : 'Far below target — recheck the units and formula direction.',
      nextStepAr: 'اقرأ المعادلة أدناه ببطء ثم اقترب تدريجيًا خطوة بخطوة.',
      nextStepEn: 'Review the formula below and step closer gradually.',
    };
  }
  return {
    category: diff < 0 ? 'underestimated' : 'overestimated',
    causeAr:
      diff < 0
        ? 'أقرب إلى الصواب لكنك قلّلت الأثر الفعلي للمتغير (قيمة أقل من المطلوب).'
        : 'قريب جدًا لكن القيمة أعلى قليلًا مما تحتاجه حالة الاتزان.',
    causeEn:
      diff < 0
        ? 'Close, but slightly under-compensated for the active variable.'
        : 'Very close, slightly above equilibrium.',
    nextStepAr: diff < 0 ? 'ارفع المؤشر قليلًا ولاحظ تغيّر النتيجة.' : 'اخفض المؤشر قليلًا حتى يتحقق التوازن.',
    nextStepEn: diff < 0 ? 'Raise the slider slightly and observe the readout.' : 'Lower the slider slightly until balanced.',
  };
}

export function getLessonFactVsAbilityNote(lesson: TutorLessonCard): {
  factAr: string;
  factEn: string;
  gameAr: string;
  gameEn: string;
} {
  if (lesson.scienceFactAr && lesson.scienceFactEn && lesson.gameAbilityNoteAr && lesson.gameAbilityNoteEn) {
    return {
      factAr: lesson.scienceFactAr,
      factEn: lesson.scienceFactEn,
      gameAr: lesson.gameAbilityNoteAr,
      gameEn: lesson.gameAbilityNoteEn,
    };
  }
  if (lesson.domainId === 'chemistry') {
    return {
      factAr: 'حقيقة علمية: مقياس pH يتراوح من 0 (حمضي قوي) إلى 14 (قاعدي قوي)، والمتعادل عند 7.0 للماء النقي.',
      factEn: 'Real Fact: pH runs 0 (strong acid) to 14 (strong base); pure water is neutral at 7.0.',
      gameAr: 'قدرة خيالية باللعبة: قنبلة التعادل الكيميائي تبطل سحب الطاقة بأسلوب بصري رمزي فقط.',
      gameEn: 'Game Mechanic: Neutralizer orbs visually represent balancing in competitive play.',
    };
  }
  if (lesson.domainId === 'coding') {
    return {
      factAr: 'حقيقة علمية: حلقات التتبع الشمسي تعدّل زاوية اللوح وفق ارتفاع الشمس لرفع الكفاءة الكهربائية.',
      factEn: 'Real Fact: Solar trackers align panels with sun elevation to maximize real irradiance capture.',
      gameAr: 'قدرة خيالية باللعبة: درع الكود الرقمي تمثيل تعليمي للمنطق البرمجي وليس سلاحًا حقيقيًا.',
      gameEn: 'Game Mechanic: Code shields are stylized educational metaphors for logic rules.',
    };
  }
  return {
    factAr: 'حقيقة علمية: القوانين المعروضة (العد، الانعكاس، العزم، المقاومة) مبنية على علوم حقيقية موثوقة.',
    factEn: 'Real Fact: Formulas shown here (counting, reflection, torque, resistance) match real-world science.',
    gameAr: 'قدرة خيالية باللعبة: مؤثرات الرنين والدروع الرقمية مصممة للمتعة التعليمية فقط.',
    gameEn: 'Game Mechanic: Energy beams and resonance shields are fictional visual cues for learning play.',
  };
}

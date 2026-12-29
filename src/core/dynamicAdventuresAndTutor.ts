import { WeatherKind } from './catalog';
import {
  computeDomainMastery,
  getKnowledgeDomain,
  getNodesForDomain,
  KnowledgeDomainId,
  KnowledgeProgressMap,
} from './knowledgeTreeEngine';
import { DISCIPLINE_META, ScientificDiscipline } from './scientificCombatEngine';

export interface DynamicAdventureStage {
  stageIndex: number;
  titleAr: string;
  titleEn: string;
  promptAr: string;
  promptEn: string;
  variableHintAr: string;
  variableHintEn: string;
  options: { id: string; ar: string; en: string }[];
  correctOptionId: string;
}

export interface DynamicAdventureMission {
  id: string;
  seed: number;
  domainId: KnowledgeDomainId;
  weatherTwist: WeatherKind;
  targetX: number;
  targetZ: number;
  titleAr: string;
  titleEn: string;
  stages: DynamicAdventureStage[];
  xpReward: number;
  coinsReward: number;
}

function seededRand(seed: number): () => number {
  let s = (Math.abs(Math.floor(seed)) || 1) % 2147483647;
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates dynamic, parameterized multi-stage scientific adventures where parameters,
 * map coordinates, and weather twists change every seed so players cannot memorize fixed answers.
 */
export function generateDynamicAdventure(
  seed: number,
  domainId: KnowledgeDomainId,
  weatherTwist: WeatherKind = 'clear',
): DynamicAdventureMission {
  const rng = seededRand(seed + domainId.length * 97);
  const dom = getKnowledgeDomain(domainId);
  const xSign = rng() > 0.5 ? 1 : -1;
  const zSign = rng() > 0.5 ? 1 : -1;
  const targetX = Math.round((14 + rng() * 28) * xSign);
  const targetZ = Math.round((14 + rng() * 26) * zSign);

  // Stage 1: Dynamic numerical/logic variation tailored to domain
  const valA = 3 + Math.floor(rng() * 7); // 3..9
  const valB = 2 + Math.floor(rng() * 5); // 2..6

  let stage1: DynamicAdventureStage;
  if (domainId === 'physics' || domainId === 'engineering') {
    const prod = valA * valB;
    const alt1 = prod + valB;
    const alt2 = Math.max(2, prod - 2);
    stage1 = {
      stageIndex: 0,
      titleAr: 'المعايرة الميدانية المتجددة',
      titleEn: 'Dynamic Field Calibration',
      promptAr:
        domainId === 'physics'
          ? `تيار مقداره ${valA} أمبير يمر عبر مقاومة ${valB} أوم. ما الجهد المطلوب (V = I × R)؟`
          : `ذراع رافعة بطول ${valB} م ترفع قوة ${valA} نيوتن. ما مقدار العزم (τ = F × d)؟`,
      promptEn:
        domainId === 'physics'
          ? `Current ${valA}A flows through ${valB}Ω resistance. What Voltage is needed (V = I × R)?`
          : `A ${valB}m lever lifts ${valA}N force. What Torque is produced (τ = F × d)?`,
      variableHintAr: 'تتبدل هذه القيم في كل رحلة جديدة لضمان الفهم الحقيقي.',
      variableHintEn: 'Values randomize every run to reward genuine reasoning.',
      options: [
        { id: 'opt1', ar: `${prod}`, en: `${prod}` },
        { id: 'opt2', ar: `${alt1}`, en: `${alt1}` },
        { id: 'opt3', ar: `${alt2}`, en: `${alt2}` },
      ],
      correctOptionId: 'opt1',
    };
  } else if (domainId === 'math' || domainId === 'coding') {
    const targetSum = valA * 2 + valB;
    stage1 = {
      stageIndex: 0,
      titleAr: 'حساب المتغير المتجدد',
      titleEn: 'Dynamic Variable Solver',
      promptAr: `إذا كانت قيمة X = ${valA} و Y = ${valB}، فما ناتج العبارة (2 × X + Y)؟`,
      promptEn: `If X = ${valA} and Y = ${valB}, evaluate (2 × X + Y).`,
      variableHintAr: 'نفّذ الضرب أولًا ثم اجمع قيمة Y.',
      variableHintEn: 'Multiply 2 × X first, then add Y.',
      options: [
        { id: 'opt1', ar: `${targetSum}`, en: `${targetSum}` },
        { id: 'opt2', ar: `${valA + valB}`, en: `${valA + valB}` },
        { id: 'opt3', ar: `${targetSum + 3}`, en: `${targetSum + 3}` },
      ],
      correctOptionId: 'opt1',
    };
  } else {
    const ratio = valA * 10;
    stage1 = {
      stageIndex: 0,
      titleAr: `تحليل ${dom.nameAr} المتغيّر`,
      titleEn: `Dynamic ${dom.nameEn} Analysis`,
      promptAr: `عينة من ${valA * 10} وحدة تحتوي نصفها على عنصر فعّال (${ratio / 2})، ما النسبة؟`,
      promptEn: `A sample of ${valA * 10} units contains ${ratio / 2} active units. What share is active?`,
      variableHintAr: 'قسّم الجزء الفعّال على الإجمالي الكلي للعينة.',
      variableHintEn: 'Divide the active count by the total sample size.',
      options: [
        { id: 'opt1', ar: '50%', en: '50%' },
        { id: 'opt2', ar: '25%', en: '25%' },
        { id: 'opt3', ar: '80%', en: '80%' },
      ],
      correctOptionId: 'opt1',
    };
  }

  // Rotate options deterministically so correct answer isn't always first button!
  const rot = Math.floor(rng() * 3);
  if (rot > 0) {
    stage1.options = [...stage1.options.slice(rot), ...stage1.options.slice(0, rot)];
  }

  // Stage 2: Weather & terrain adaptation
  const weatherOpt =
    weatherTwist === 'rain'
      ? { id: 'best', ar: 'استخدام التوصيل الكهربائي أو الانتشار المائي الحذر', en: 'Use conductive arcs or rain-safe bio bloom' }
      : weatherTwist === 'fog'
        ? { id: 'best', ar: 'التشفير اللغوي أو الكشف القريب في الضباب', en: 'Use Cipher logic or close-range sensors in Fog' }
        : weatherTwist === 'breeze'
          ? { id: 'best', ar: 'الاستفادة من النسيم في الاندفاع الهوائي', en: 'Ride Breeze currents for Kinetic Surge' }
          : { id: 'best', ar: 'تمركز مرتفع + دقة بصرية متوازنة', en: 'Elevated high-ground + balanced Optics beam' };

  const stage2: DynamicAdventureStage = {
    stageIndex: 1,
    titleAr: 'التكيّف مع الطقس والتضاريس',
    titleEn: 'Weather & Terrain Adaptation',
    promptAr: `تشير الأرصاد إلى طقس «${weatherTwist}» قرب الإحداثيات (${targetX}, ${targetZ}). أي خطة أنسب؟`,
    promptEn: `Sensors report "${weatherTwist}" near (${targetX}, ${targetZ}). Which tactic fits best?`,
    variableHintAr: 'راقب مؤشر البيئة في الواجهة لمعرفة مكاسب كل طقس.',
    variableHintEn: 'Watch the HUD environment badge for live tactical shifts.',
    options:
      rot % 2 === 0
        ? [
            weatherOpt,
            { id: 'w1', ar: 'الاعتماد على الحظ دون فحص الأدوات', en: 'Rely on blind luck without checking tools' },
            { id: 'w2', ar: 'إيقاف الدروع والوقوف مكشوفًا', en: 'Disable shields in open space' },
          ]
        : [
            { id: 'w1', ar: 'الاعتماد على الحظ دون فحص الأدوات', en: 'Rely on blind luck without checking tools' },
            weatherOpt,
            { id: 'w2', ar: 'إيقاف الدروع والوقوف مكشوفًا', en: 'Disable shields in open space' },
          ],
    correctOptionId: 'best',
  };

  return {
    id: `dyn-${domainId}-${seed}`,
    seed,
    domainId,
    weatherTwist,
    targetX,
    targetZ,
    titleAr: `مغامرة ${dom.nameAr} المتجددة`,
    titleEn: `Dynamic ${dom.nameEn} Expedition`,
    stages: [stage1, stage2],
    xpReward: 75,
    coinsReward: 42,
  };
}

// =========================================================================
// INDEPENDENT PER-PLAYER MASTERY GUARD
// =========================================================================

export interface TeamContributionResult {
  masteryGrantedToLocal: boolean;
  masteryXpDelta: number;
  teamCreditOnly: boolean;
  messageAr: string;
  messageEn: string;
}

/**
 * Strictly enforces Rtiqa's fairness principle:
 * When a teammate finishes a bridge/puzzle/expedition task, only the actor earns scientific mastery.
 * The local player sees team credit notice but receives 0 knowledge mastery XP until solving independently.
 */
export function evaluateTeamContribution(input: {
  actorId: string;
  localPlayerId: string;
  accuracy: number;
  xpAmount: number;
}): TeamContributionResult {
  if (input.actorId !== input.localPlayerId) {
    return {
      masteryGrantedToLocal: false,
      masteryXpDelta: 0,
      teamCreditOnly: true,
      messageAr: 'تم عبور المهمة بمساعدة زميلك — يجب أن تحل التحدي بنفسك لتسجيل الإتقان العلمي.',
      messageEn: 'Stage cleared by teammate — complete your own independent run to earn mastery.',
    };
  }
  if (input.accuracy < 0.7) {
    return {
      masteryGrantedToLocal: false,
      masteryXpDelta: 0,
      teamCreditOnly: false,
      messageAr: 'دقة الحل أقل من 70% — راجع تلميح «رافق» وحاول مجددًا.',
      messageEn: 'Accuracy below 70% — review Rafeq’s guidance and retry.',
    };
  }
  return {
    masteryGrantedToLocal: true,
    masteryXpDelta: input.xpAmount,
    teamCreditOnly: false,
    messageAr: `أحسنت! أُضيف +${input.xpAmount} خبرة إتقان شخصية لملفك.`,
    messageEn: `Great independent solve! +${input.xpAmount} personal mastery XP earned.`,
  };
}

// =========================================================================
// WEAKNESS TRACKER & POST-LOSS SMART TUTOR ("RAFEQ COACH")
// =========================================================================

export type WeaknessStatsMap = Partial<
  Record<
    ScientificDiscipline,
    {
      attempts: number;
      losses: number;
      avgAccuracy: number;
    }
  >
>;

export interface LossDiagnosisReport {
  id: string;
  createdAt: number;
  playerDiscipline: ScientificDiscipline;
  rivalDiscipline: ScientificDiscipline;
  weather: WeatherKind;
  headlineAr: string;
  headlineEn: string;
  reasonsAr: string[];
  reasonsEn: string[];
  recommendedDomainId: KnowledgeDomainId;
  recommendedNodeId: string;
  guidedHintAr: string;
  guidedHintEn: string;
  rematchTipAr: string;
  rematchTipEn: string;
  strengthsAr?: string[];
  strengthsEn?: string[];
  strategicCounterDiscipline?: ScientificDiscipline;
  antiLeechNoteAr?: string;
  antiLeechNoteEn?: string;
}

export function disciplineToDomain(disc: ScientificDiscipline): KnowledgeDomainId {
  if (disc === 'chemistry') return 'chemistry';
  if (disc === 'biology') return 'biology';
  if (disc === 'math_geo') return 'math';
  if (disc === 'mechanics') return 'engineering';
  if (disc === 'language_logic') return 'languages';
  return 'physics';
}

export function updateWeaknessStats(
  stats: WeaknessStatsMap,
  discipline: ScientificDiscipline,
  won: boolean,
  accuracy: number,
): WeaknessStatsMap {
  const prev = stats[discipline] ?? { attempts: 0, losses: 0, avgAccuracy: 0.75 };
  const nextAttempts = prev.attempts + 1;
  const nextAvg = Number(
    ((prev.avgAccuracy * prev.attempts + Math.max(0, Math.min(1, accuracy))) / nextAttempts).toFixed(2),
  );
  return {
    ...stats,
    [discipline]: {
      attempts: nextAttempts,
      losses: prev.losses + (won ? 0 : 1),
      avgAccuracy: nextAvg,
    },
  };
}

/**
 * Generates an actionable post-loss diagnostic breakdown explaining *why* a fight or duel
 * was lost, what field/tree concept will fix it, and how to rematch — without auto-solving answers!
 */
export function diagnoseCombatOutcome(input: {
  playerDiscipline: ScientificDiscipline;
  rivalDiscipline: ScientificDiscipline;
  accuracy: number;
  weather: WeatherKind;
  inWater: boolean;
  elevated: boolean;
  overcharged: boolean;
  knowledgeProgress: KnowledgeProgressMap;
}): LossDiagnosisReport {
  const domainId = disciplineToDomain(input.playerDiscipline);
  const nodes = getNodesForDomain(domainId);
  const nextUnfinished = nodes.find((n) => !input.knowledgeProgress[n.id]?.completedAt) ?? nodes[nodes.length - 1];
  const domainMastery = computeDomainMastery(domainId, input.knowledgeProgress);

  const reasonsAr: string[] = [];
  const reasonsEn: string[] = [];
  const strengthsAr: string[] = [];
  const strengthsEn: string[] = [];
  const counterDisc = DISCIPLINE_META[input.rivalDiscipline].weakTo;

  if (input.accuracy >= 0.72) {
    strengthsAr.push(`دقة علمية ممتازة (${Math.round(input.accuracy * 100)}%) — استمر في تثبيت الفهم العملي.`);
    strengthsEn.push(`Strong scientific accuracy (${Math.round(input.accuracy * 100)}%) — keep reinforcing core concepts.`);
  } else {
    reasonsAr.push(`دقة التطبيق العلمي (${Math.round(input.accuracy * 100)}%) كانت أقل من عتبة التفوّق (72%).`);
    reasonsEn.push(`Application accuracy (${Math.round(input.accuracy * 100)}%) fell below mastery threshold (72%).`);
  }

  if (input.overcharged) {
    strengthsAr.push('أحسنت استخدام معايرة المختبر الميداني قبل الاشتباك.');
    strengthsEn.push('Good use of Field Lab Calibration before engaging.');
  }
  if (input.elevated && (input.playerDiscipline === 'optics' || input.playerDiscipline === 'math_geo')) {
    strengthsAr.push('استغلال ذكي للأفضلية الهندسية فوق المرتفعات.');
    strengthsEn.push('Smart use of high-ground terrain advantage.');
  }
  if (input.inWater && input.playerDiscipline === 'electricity') {
    strengthsAr.push('توظيف موصلية الماء لصالح قدرات الكهرباء.');
    strengthsEn.push('Effective water conduction positioning for Electricity.');
  }

  if (domainMastery.completedNodes < 2) {
    reasonsAr.push(
      `مقدار إتقانك في «${getKnowledgeDomain(domainId).nameAr}» (${domainMastery.percent}%) لا يزال عند المستوى الأول بدون قدرات متقدمة.`,
    );
    reasonsEn.push(
      `Your ${getKnowledgeDomain(domainId).nameEn} mastery (${domainMastery.percent}%) is still at Tier 1 without upgraded abilities.`,
    );
  }

  if (input.weather === 'fog' && input.playerDiscipline === 'optics') {
    reasonsAr.push('الضباب الكثيف قلّص مدى شعاع البصريات بنسبة -15% — بدّل للتشفير أو الاقتراب.');
    reasonsEn.push('Fog reduced Optics range by -15% — switch to Cipher or close-range tools.');
  } else if (input.weather === 'rain' && input.playerDiscipline === 'chemistry') {
    reasonsAr.push('الأمطار خففت تركيز السحابة الكيميائية؛ الكهرباء والأحياء أقوى في المطر.');
    reasonsEn.push('Rain diluted Chemistry mist; Electricity & Biology surge in Rain.');
  } else if (!input.overcharged) {
    reasonsAr.push('دخلت المواجهة دون معايرة المختبر الميداني [T] أو تفوّق الرنين المضاد [Q].');
    reasonsEn.push('Entered clash without Field Lab Overcharge [T] or Resonance Counter [Q].');
  }

  if (reasonsAr.length === 0) {
    reasonsAr.push(`المنافس في تخصص «${DISCIPLINE_META[input.rivalDiscipline].nameAr}» استغل سرعة الإيقاع أو التغطية.`);
    reasonsEn.push(`Rival in ${DISCIPLINE_META[input.rivalDiscipline].nameEn} capitalized on pacing or terrain cover.`);
  }
  if (strengthsAr.length === 0) {
    strengthsAr.push('مشاركتك المباشرة تمنحك خبرة تكتيكية لاكتشاف أسلوبك العلمي المناسب.');
    strengthsEn.push('Active participation builds real tactical awareness of your specialty.');
  }

  return {
    id: `diag-${Date.now()}`,
    createdAt: Date.now(),
    playerDiscipline: input.playerDiscipline,
    rivalDiscipline: input.rivalDiscipline,
    weather: input.weather,
    headlineAr: 'تحليل «رافق» بعد المواجهة: خطتك للتحسين',
    headlineEn: 'Rafeq Post-Clash Diagnosis: Strengths & Growth Plan',
    reasonsAr,
    reasonsEn,
    strengthsAr,
    strengthsEn,
    strategicCounterDiscipline: counterDisc,
    antiLeechNoteAr:
      'قاعدة الإتقان العادل: الفوز بالمواجهة أو إكمال زميل للمهمة لا يمنحك الإتقان التلقائي — الإتقان يُكتسب فقط بحل المفهوم وتطبيقه بنفسك.',
    antiLeechNoteEn:
      'Fair Mastery Rule: Winning a clash or letting a teammate finish never auto-grants mastery — solve and apply concepts personally.',
    recommendedDomainId: domainId,
    recommendedNodeId: nextUnfinished.id,
    guidedHintAr: `ابدأ بمراجعة «${nextUnfinished.titleAr}»: ${nextUnfinished.challenge.hintAr}`,
    guidedHintEn: `Practice "${nextUnfinished.titleEn}" first: ${nextUnfinished.challenge.hintEn}`,
    rematchTipAr: `التخصص المضاد الأنسب ضد «${DISCIPLINE_META[input.rivalDiscipline].nameAr}» هو «${DISCIPLINE_META[counterDisc].nameAr}». استغل التضاريس ثم أعد المحاولة!`,
    rematchTipEn: `Best scientific counter against ${DISCIPLINE_META[input.rivalDiscipline].nameEn} is ${DISCIPLINE_META[counterDisc].nameEn}. Leverage terrain and rematch!`,
  };
}

export function getWeakestDomainSummary(
  weaknessStats: WeaknessStatsMap,
  progress: KnowledgeProgressMap,
): { domainId: KnowledgeDomainId; accuracyPct: number; losses: number } {
  let worstDomain: KnowledgeDomainId = 'physics';
  let worstScore = Infinity;
  let worstAcc = 100;
  let worstLosses = 0;

  for (const [disc, stat] of Object.entries(weaknessStats) as [
    ScientificDiscipline,
    { attempts: number; losses: number; avgAccuracy: number } | undefined,
  ][]) {
    if (!stat || stat.attempts === 0) continue;
    const score = stat.avgAccuracy * 100 - stat.losses * 8;
    if (score < worstScore) {
      worstScore = score;
      worstDomain = disciplineToDomain(disc);
      worstAcc = Math.round(stat.avgAccuracy * 100);
      worstLosses = stat.losses;
    }
  }

  if (worstScore === Infinity) {
    // Fallback to lowest tree completion domain
    const domains: KnowledgeDomainId[] = ['math', 'physics', 'chemistry', 'biology', 'languages'];
    for (const d of domains) {
      const m = computeDomainMastery(d, progress);
      if (m.percent < worstAcc) {
        worstAcc = m.percent;
        worstDomain = d;
      }
    }
  }

  return { domainId: worstDomain, accuracyPct: worstAcc, losses: worstLosses };
}

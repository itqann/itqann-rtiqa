import type { RobotState } from './progressionSystems';
import { getRobotPower } from './progressionSystems';

/* ============================================================================
 * 1. AUTONOMOUS ROBOT «رافق» — DOCTRINES, POLICY MATRIX & NOVEL DECISIONS
 * ========================================================================== */

export type RobotBehaviorId = 'analyst' | 'scout' | 'supporter' | 'builder';
export type ObstaclePolicy = 'scan' | 'reroute' | 'collaborate';
export type EnergyPolicy = 'conserve' | 'solar-harvest' | 'relay';
export type RivalPolicy = 'adapt-speed' | 'precision-line' | 'hazard-bait';

export interface RobotPolicy {
  obstacle: ObstaclePolicy;
  lowEnergy: EnergyPolicy;
  behindRival: RivalPolicy;
}

export interface RobotTrainingProfile {
  behavior: RobotBehaviorId;
  policy: RobotPolicy;
  memoryScore: number; // grows as player runs novel field simulations
  arenaRating: number;
  arenaWins: number;
  publishedAt?: number;
}

export function createDefaultRobotTraining(): RobotTrainingProfile {
  return {
    behavior: 'analyst',
    policy: {
      obstacle: 'scan',
      lowEnergy: 'solar-harvest',
      behindRival: 'precision-line',
    },
    memoryScore: 0,
    arenaRating: 1000,
    arenaWins: 0,
  };
}

export interface RobotBehaviorDef {
  id: RobotBehaviorId;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  colorHex: string;
  weights: { int: number; agi: number; coop: number };
}

export const ROBOT_BEHAVIORS: readonly RobotBehaviorDef[] = [
  {
    id: 'analyst',
    nameAr: 'محلّل استراتيجي',
    nameEn: 'Strategic Analyst',
    descAr: 'يقرأ أنماط الخطر مسبقًا ويحقق أعلى دقة في المواقف الغامضة.',
    descEn: 'Reads hazard patterns early for peak accuracy in unknown terrain.',
    colorHex: '#38bdf8',
    weights: { int: 1.25, agi: 0.9, coop: 1.0 },
  },
  {
    id: 'scout',
    nameAr: 'كشّاف رشيق',
    nameEn: 'Agile Scout',
    descAr: 'يتكيّف بسرعة مع العوائق المتحركة ويحسم سباقات المسارات الصعبة.',
    descEn: 'Adapts swiftly around dynamic obstacles and wins navigation sprints.',
    colorHex: '#10b981',
    weights: { int: 0.95, agi: 1.28, coop: 0.92 },
  },
  {
    id: 'supporter',
    nameAr: 'مساند تعاوني',
    nameEn: 'Team Supporter',
    descAr: 'يوظّف الشبكة المشتركة وتوزيع الطاقة للنجاح في الأزمات الجماعية.',
    descEn: 'Uses relay synergy and power sharing to excel in city emergencies.',
    colorHex: '#f59e0b',
    weights: { int: 0.95, agi: 0.95, coop: 1.3 },
  },
  {
    id: 'builder',
    nameAr: 'مبتكر هندسي',
    nameEn: 'Field Builder',
    descAr: 'يركّب حلولًا ميدانية مؤقتة ويوازن بين الذكاء والمرونة والتعاون.',
    descEn: 'Assembles field workarounds with balanced logic, agility, and care.',
    colorHex: '#a78bfa',
    weights: { int: 1.12, agi: 1.08, coop: 1.12 },
  },
];

export const POLICY_OPTIONS = {
  obstacle: [
    { id: 'scan' as const, ar: 'مسح وتحليل هندسي', en: 'Geometric Scan' },
    { id: 'reroute' as const, ar: 'التفاف سريع حول العائق', en: 'Rapid Reroute' },
    { id: 'collaborate' as const, ar: 'طلب مسار من الشبكة', en: 'Network Relay' },
  ],
  lowEnergy: [
    { id: 'conserve' as const, ar: 'توفير الحركة وتقليل السحب', en: 'Motion Conserve' },
    { id: 'solar-harvest' as const, ar: 'شحن شمسي لحظي', en: 'Solar Micro-Harvest' },
    { id: 'relay' as const, ar: 'تقاسم طاقة مع الحليف', en: 'Ally Power Relay' },
  ],
  behindRival: [
    { id: 'adapt-speed' as const, ar: 'تسريع تكيّفي بالانحدار', en: 'Adaptive Draft Boost' },
    { id: 'precision-line' as const, ar: 'اختصار الخط المثالي', en: 'Optimal Racing Line' },
    { id: 'hazard-bait' as const, ar: 'تجاوز آمن للمخاطر', en: 'Clean Hazard Bypass' },
  ],
} as const;

export interface NovelScenarioDef {
  id: string;
  titleAr: string;
  titleEn: string;
  situationAr: string;
  situationEn: string;
  phase: 'obstacle' | 'lowEnergy' | 'behindRival';
  bestBehavior: RobotBehaviorId;
  bestPolicy: string;
  difficulty: number;
}

export const NOVEL_SCENARIOS: readonly NovelScenarioDef[] = [
  {
    id: 'scn-sand-gust',
    titleAr: 'عاصفة رملية مفاجئة في سبأ',
    titleEn: 'Sudden Sabaean Sand Gust',
    situationAr: 'انخفضت الرؤية فجأة إلى 15% وتغير شكل الكثبان — لم يتدرب رافق على هذه العاصفة سابقًا!',
    situationEn: 'Visibility drops to 15% as dunes shift — Rafeq has never seen this storm before!',
    phase: 'obstacle',
    bestBehavior: 'analyst',
    bestPolicy: 'scan',
    difficulty: 52,
  },
  {
    id: 'scn-bridge-sway',
    titleAr: 'جسر نهري متأرجح بالرياح',
    titleEn: 'Wind-Swaying River Bridge',
    situationAr: 'الرياح تحرك الجسر الخشبي والطاقة وصلت إلى 24%. كيف يقرر رافق العبور وحده؟',
    situationEn: 'Crosswinds sway the bridge with battery at 24%. How does Rafeq decide?',
    phase: 'lowEnergy',
    bestBehavior: 'builder',
    bestPolicy: 'solar-harvest',
    difficulty: 58,
  },
  {
    id: 'scn-harbor-current',
    titleAr: 'تيار بحري جانبي عند الميناء',
    titleEn: 'Harbor Cross-Current Surge',
    situationAr: 'روبوت منافس تقدم بفارق 6 أمتار في مضمار العوامات المائية!',
    situationEn: 'A rival scout surged 6m ahead across the harbor buoy course!',
    phase: 'behindRival',
    bestBehavior: 'scout',
    bestPolicy: 'adapt-speed',
    difficulty: 62,
  },
  {
    id: 'scn-grid-blackout',
    titleAr: 'انقطاع إشارة حي المستكشفين',
    titleEn: 'District Signal Blackout',
    situationAr: 'توقفت منارات التوجيه فجأة وعادت الإضاءة الاحتياطية فقط — قرار مستقل مطلوب!',
    situationEn: 'Guidance beacons dropped offline — autonomous cooperation needed!',
    phase: 'obstacle',
    bestBehavior: 'supporter',
    bestPolicy: 'collaborate',
    difficulty: 60,
  },
  {
    id: 'scn-cave-echo',
    titleAr: 'تفرّع غير مسجّل بمغارة الكوارتز',
    titleEn: 'Unmapped Quartz Cave Fork',
    situationAr: 'ظهرت ثلاثة ممرات غير مرسومة في الخريطة وتحتاج قراءة ذكية دون استنزاف البطارية.',
    situationEn: 'Three unmapped cave tunnels split ahead with limited battery reserves.',
    phase: 'lowEnergy',
    bestBehavior: 'analyst',
    bestPolicy: 'conserve',
    difficulty: 64,
  },
];

export interface AutonomousDecisionStep {
  phase: 'obstacle' | 'lowEnergy' | 'behindRival';
  actionAr: string;
  actionEn: string;
  reasonAr: string;
  reasonEn: string;
  score: number;
  adapted: boolean;
}

export interface AutonomousSimulationResult {
  scenarioId: string;
  succeeded: boolean;
  totalScore: number;
  targetScore: number;
  steps: AutonomousDecisionStep[];
  memoryGain: number;
  xpGain: number;
  coinsGain: number;
}

function getPolicyScoreBonus(phase: NovelScenarioDef['phase'], chosen: string, best: string): number {
  if (chosen === best) return 18;
  // Reasonable secondary adaptations still score partial credit (no binary trap!)
  if (phase === 'obstacle' && chosen === 'reroute') return 11;
  if (phase === 'lowEnergy' && chosen === 'solar-harvest') return 12;
  if (phase === 'behindRival' && chosen === 'precision-line') return 12;
  return 7;
}

export function simulateAutonomousRobotRun(
  robot: RobotState,
  training: RobotTrainingProfile,
  scenarioId: string,
): AutonomousSimulationResult {
  const scn = NOVEL_SCENARIOS.find((s) => s.id === scenarioId) ?? NOVEL_SCENARIOS[0];
  const power = getRobotPower(robot);
  const beh = ROBOT_BEHAVIORS.find((b) => b.id === training.behavior) ?? ROBOT_BEHAVIORS[0];

  const effInt = power.int * beh.weights.int;
  const effAgi = power.agi * beh.weights.agi;
  const effCoop = power.coop * beh.weights.coop;
  const memBoost = Math.min(18, Math.floor(training.memoryScore / 4));

  const chosenObs = training.policy.obstacle;
  const chosenEng = training.policy.lowEnergy;
  const chosenRiv = training.policy.behindRival;

  const obsScore = Math.round(
    effInt * 0.42 + effCoop * 0.18 + (scn.phase === 'obstacle' ? getPolicyScoreBonus('obstacle', chosenObs, scn.bestPolicy) : 10) + memBoost * 0.35,
  );
  const engScore = Math.round(
    (effInt * 0.25 + effCoop * 0.32) + (scn.phase === 'lowEnergy' ? getPolicyScoreBonus('lowEnergy', chosenEng, scn.bestPolicy) : 10) + memBoost * 0.35,
  );
  const rivScore = Math.round(
    effAgi * 0.45 + effInt * 0.18 + (scn.phase === 'behindRival' ? getPolicyScoreBonus('behindRival', chosenRiv, scn.bestPolicy) : 10) + memBoost * 0.3,
  );

  const totalScore = Math.round((obsScore + engScore + rivScore) * (beh.id === scn.bestBehavior ? 1.12 : 1.0));
  const targetScore = scn.difficulty + 18;
  const succeeded = totalScore >= targetScore;

  const obsOpt = POLICY_OPTIONS.obstacle.find((o) => o.id === chosenObs)!;
  const engOpt = POLICY_OPTIONS.lowEnergy.find((o) => o.id === chosenEng)!;
  const rivOpt = POLICY_OPTIONS.behindRival.find((o) => o.id === chosenRiv)!;

  const steps: AutonomousDecisionStep[] = [
    {
      phase: 'obstacle',
      actionAr: obsOpt.ar,
      actionEn: obsOpt.en,
      reasonAr: `طبّق رافق أسلوب «${beh.nameAr}» للتعامل المستقل مع العائق المفاجئ.`,
      reasonEn: `Rafeq applied its ${beh.nameEn} doctrine to adapt to the obstacle.`,
      score: obsScore,
      adapted: scn.phase === 'obstacle' && chosenObs === scn.bestPolicy,
    },
    {
      phase: 'lowEnergy',
      actionAr: engOpt.ar,
      actionEn: engOpt.en,
      reasonAr: `قرأ مستوى البطارية واختار إدارة الطاقة الأنسب دون تدخل بشري.`,
      reasonEn: `Read battery trend and picked autonomous power management.`,
      score: engScore,
      adapted: scn.phase === 'lowEnergy' && chosenEng === scn.bestPolicy,
    },
    {
      phase: 'behindRival',
      actionAr: rivOpt.ar,
      actionEn: rivOpt.en,
      reasonAr: `حسب مسافة التفوق وقرّر استراتيجية التجاوز والتوازن.`,
      reasonEn: `Calculated lead gap and executed an independent recovery line.`,
      score: rivScore,
      adapted: scn.phase === 'behindRival' && chosenRiv === scn.bestPolicy,
    },
  ];

  return {
    scenarioId: scn.id,
    succeeded,
    totalScore,
    targetScore,
    steps,
    memoryGain: succeeded ? 4 : 2,
    xpGain: succeeded ? 48 : 22,
    coinsGain: succeeded ? 38 : 14,
  };
}

export interface ArenaRobotSnapshot {
  id: string;
  ownerName: string;
  countryCode: string;
  robotName: string;
  level: number;
  int: number;
  agi: number;
  coop: number;
  behavior: RobotBehaviorId;
  policy: RobotPolicy;
  rating: number;
  wins: number;
  isSeed?: boolean;
}

export interface ArenaRoundLog {
  round: number;
  titleAr: string;
  titleEn: string;
  myScore: number;
  rivalScore: number;
  myMoveAr: string;
  myMoveEn: string;
  rivalMoveAr: string;
  rivalMoveEn: string;
  winner: 'me' | 'rival' | 'draw';
}

export interface ArenaMatchResult {
  won: boolean;
  myRoundsWon: number;
  rivalRoundsWon: number;
  ratingDelta: number;
  xpWon: number;
  coinsWon: number;
  rounds: ArenaRoundLog[];
}

export function simulateRobotArenaMatch(
  myBot: Pick<ArenaRobotSnapshot, 'int' | 'agi' | 'coop' | 'behavior' | 'policy' | 'rating'>,
  rivalBot: Pick<ArenaRobotSnapshot, 'int' | 'agi' | 'coop' | 'behavior' | 'policy' | 'rating'>,
  seedInput = 17,
): ArenaMatchResult {
  const myBeh = ROBOT_BEHAVIORS.find((b) => b.id === myBot.behavior) ?? ROBOT_BEHAVIORS[0];
  const rivBeh = ROBOT_BEHAVIORS.find((b) => b.id === rivalBot.behavior) ?? ROBOT_BEHAVIORS[0];

  // Deterministic tiny variance (±4) so matches feel alive yet remain strictly fair & reproducible
  const jitter = (offset: number) => ((Math.abs(Math.sin(seedInput * 12.9898 + offset * 78.233)) * 1000) % 9) - 4;

  const r1ObsMy = Math.round(
    myBot.int * myBeh.weights.int * 0.65 + (myBot.policy.obstacle === 'scan' ? 12 : myBot.policy.obstacle === 'reroute' ? 10 : 9) + jitter(1),
  );
  const r1ObsRiv = Math.round(
    rivalBot.int * rivBeh.weights.int * 0.65 + (rivalBot.policy.obstacle === 'scan' ? 12 : rivalBot.policy.obstacle === 'reroute' ? 10 : 9) + jitter(2),
  );

  const r2SpdMy = Math.round(
    myBot.agi * myBeh.weights.agi * 0.68 + (myBot.policy.behindRival === 'adapt-speed' ? 12 : myBot.policy.behindRival === 'precision-line' ? 11 : 9) + jitter(3),
  );
  const r2SpdRiv = Math.round(
    rivalBot.agi * rivBeh.weights.agi * 0.68 + (rivalBot.policy.behindRival === 'adapt-speed' ? 12 : rivalBot.policy.behindRival === 'precision-line' ? 11 : 9) + jitter(4),
  );

  const r3EngMy = Math.round(
    myBot.coop * myBeh.weights.coop * 0.68 + (myBot.policy.lowEnergy === 'solar-harvest' ? 12 : myBot.policy.lowEnergy === 'relay' ? 11 : 10) + jitter(5),
  );
  const r3EngRiv = Math.round(
    rivalBot.coop * rivBeh.weights.coop * 0.68 + (rivalBot.policy.lowEnergy === 'solar-harvest' ? 12 : rivalBot.policy.lowEnergy === 'relay' ? 11 : 10) + jitter(6),
  );

  const obsLbl = (p: ObstaclePolicy) => POLICY_OPTIONS.obstacle.find((o) => o.id === p) ?? POLICY_OPTIONS.obstacle[0];
  const rivLbl = (p: RivalPolicy) => POLICY_OPTIONS.behindRival.find((o) => o.id === p) ?? POLICY_OPTIONS.behindRival[0];
  const engLbl = (p: EnergyPolicy) => POLICY_OPTIONS.lowEnergy.find((o) => o.id === p) ?? POLICY_OPTIONS.lowEnergy[0];

  const rounds: ArenaRoundLog[] = [
    {
      round: 1,
      titleAr: 'جولة تحليل العوائق المفاجئة',
      titleEn: 'Unknown Obstacle Adaptation',
      myScore: r1ObsMy,
      rivalScore: r1ObsRiv,
      myMoveAr: obsLbl(myBot.policy.obstacle).ar,
      myMoveEn: obsLbl(myBot.policy.obstacle).en,
      rivalMoveAr: obsLbl(rivalBot.policy.obstacle).ar,
      rivalMoveEn: obsLbl(rivalBot.policy.obstacle).en,
      winner: r1ObsMy > r1ObsRiv ? 'me' : r1ObsRiv > r1ObsMy ? 'rival' : 'draw',
    },
    {
      round: 2,
      titleAr: 'جولة سباق الملاحة والتوازن',
      titleEn: 'Dynamic Navigation Sprint',
      myScore: r2SpdMy,
      rivalScore: r2SpdRiv,
      myMoveAr: rivLbl(myBot.policy.behindRival).ar,
      myMoveEn: rivLbl(myBot.policy.behindRival).en,
      rivalMoveAr: rivLbl(rivalBot.policy.behindRival).ar,
      rivalMoveEn: rivLbl(rivalBot.policy.behindRival).en,
      winner: r2SpdMy > r2SpdRiv ? 'me' : r2SpdRiv > r2SpdMy ? 'rival' : 'draw',
    },
    {
      round: 3,
      titleAr: 'جولة إدارة الطاقة والتعاون',
      titleEn: 'Energy & Relay Endurance',
      myScore: r3EngMy,
      rivalScore: r3EngRiv,
      myMoveAr: engLbl(myBot.policy.lowEnergy).ar,
      myMoveEn: engLbl(myBot.policy.lowEnergy).en,
      rivalMoveAr: engLbl(rivalBot.policy.lowEnergy).ar,
      rivalMoveEn: engLbl(rivalBot.policy.lowEnergy).en,
      winner: r3EngMy > r3EngRiv ? 'me' : r3EngRiv > r3EngMy ? 'rival' : 'draw',
    },
  ];

  const myRoundsWon = rounds.filter((r) => r.winner === 'me').length;
  const rivalRoundsWon = rounds.filter((r) => r.winner === 'rival').length;
  const totalMy = r1ObsMy + r2SpdMy + r3EngMy;
  const totalRiv = r1ObsRiv + r2SpdRiv + r3EngRiv;
  const won = myRoundsWon > rivalRoundsWon || (myRoundsWon === rivalRoundsWon && totalMy >= totalRiv);

  return {
    won,
    myRoundsWon,
    rivalRoundsWon,
    ratingDelta: won ? 22 : -6,
    xpWon: won ? 55 : 22,
    coinsWon: won ? 45 : 15,
    rounds,
  };
}

/* ============================================================================
 * 2. INVENTION & EXPERIMENT LAB (BUILD, COMBINE & TEST REAL PROTOTYPES)
 * ========================================================================== */

export interface LabComponentDef {
  id: string;
  nameAr: string;
  nameEn: string;
  category: 'power' | 'sensor' | 'structure';
  colorHex: string;
}

export const LAB_COMPONENTS: readonly LabComponentDef[] = [
  { id: 'solar-cell', nameAr: 'لوح شمسي مرن', nameEn: 'Flexible Solar Cell', category: 'power', colorHex: '#f59e0b' },
  { id: 'wind-turbine', nameAr: 'توربين رياح صغير', nameEn: 'Micro Wind Turbine', category: 'power', colorHex: '#38bdf8' },
  { id: 'induction-coil', nameAr: 'ملف نحاسي حثّي', nameEn: 'Induction Copper Coil', category: 'power', colorHex: '#fb923c' },
  { id: 'light-sensor', nameAr: 'حساس ضوء وطيف', nameEn: 'Spectral Light Sensor', category: 'sensor', colorHex: '#a78bfa' },
  { id: 'bio-filter', nameAr: 'مرشّح حيوي طبيعي', nameEn: 'Natural Bio-Filter', category: 'sensor', colorHex: '#10b981' },
  { id: 'wind-vane', nameAr: 'مقياس رياح وبوصلة', nameEn: 'Anemometer & Compass', category: 'sensor', colorHex: '#2dd4bf' },
  { id: 'li-battery', nameAr: 'بطارية تخزين ذكية', nameEn: 'Smart Storage Cell', category: 'structure', colorHex: '#34d399' },
  { id: 'aero-frame', nameAr: 'هيكل شراعي خفيف', nameEn: 'Aero Glider Frame', category: 'structure', colorHex: '#60a5fa' },
  { id: 'hydro-pump', nameAr: 'مضخة مياه هادئة', nameEn: 'Silent Hydro Pump', category: 'structure', colorHex: '#0ea5e9' },
];

export interface LabBlueprintDef {
  id: string;
  titleAr: string;
  titleEn: string;
  purposeAr: string;
  purposeEn: string;
  recipe: readonly [string, string, string]; // sorted IDs checked
  xpReward: number;
  coinsReward: number;
  expeditionToolId: string;
}

export const LAB_BLUEPRINTS: readonly LabBlueprintDef[] = [
  {
    id: 'inv-smart-lamp',
    titleAr: 'مصباح الشارع الشمسي الذكي',
    titleEn: 'Smart Solar Streetlamp',
    purposeAr: 'يخزن الطاقة نهارًا ويضيء المدارس والأرصفة تلقائيًا ليلًا.',
    purposeEn: 'Stores daylight and illuminates school walkways automatically at dusk.',
    recipe: ['solar-cell', 'light-sensor', 'li-battery'],
    xpReward: 65,
    coinsReward: 50,
    expeditionToolId: 'tool-solar-lantern',
  },
  {
    id: 'inv-bio-desal',
    titleAr: 'محطة التحلية الحيوية المحمولة',
    titleEn: 'Portable Bio-Water Purifier',
    purposeAr: 'تنقّي مياه النهر والآبار باستخدام الرياح والترشيح الطبيعي.',
    purposeEn: 'Purifies river and harbor water using micro-wind and bio-filtration.',
    recipe: ['wind-turbine', 'bio-filter', 'hydro-pump'],
    xpReward: 75,
    coinsReward: 60,
    expeditionToolId: 'tool-water-purifier',
  },
  {
    id: 'inv-weather-glider',
    titleAr: 'طائرة رصد السحب الآلية',
    titleEn: 'Autonomous Weather Glider',
    purposeAr: 'ترصد التيارات الجوية وتؤمّن رحلات ميناء السماء فوق الجبال.',
    purposeEn: 'Maps wind currents to guide safe high-altitude Sky-Port flights.',
    recipe: ['solar-cell', 'wind-vane', 'aero-frame'],
    xpReward: 80,
    coinsReward: 65,
    expeditionToolId: 'tool-wind-probe',
  },
  {
    id: 'inv-induction-beacon',
    titleAr: 'منارة الحثّ الكهرومغناطيسي',
    titleEn: 'Clean Induction Signal Beacon',
    purposeAr: 'مولّد نظيف يبث إشارات إنقاذ وتواصل للقرى البعيدة والكهوف.',
    purposeEn: 'Clean generator broadcasting guidance pulses inside caves and deserts.',
    recipe: ['induction-coil', 'light-sensor', 'aero-frame'],
    xpReward: 85,
    coinsReward: 70,
    expeditionToolId: 'tool-cave-beacon',
  },
];

export interface PrototypeEvalResult {
  matchedBlueprint: LabBlueprintDef | null;
  efficiency: number;
  stability: number;
  ecoScore: number;
  summaryAr: string;
  summaryEn: string;
}

export function evaluateLabPrototype(selectedIds: readonly string[]): PrototypeEvalResult {
  const unique = Array.from(new Set(selectedIds)).slice(0, 3);
  if (unique.length < 3) {
    return {
      matchedBlueprint: null,
      efficiency: 0,
      stability: 0,
      ecoScore: 0,
      summaryAr: 'اختر 3 مكونات مختلفة (طاقة + حساس + هيكل) لبدء التجربة.',
      summaryEn: 'Select 3 distinct components (power + sensor + structure) to test.',
    };
  }
  const key = [...unique].sort().join('|');
  const match = LAB_BLUEPRINTS.find((bp) => [...bp.recipe].sort().join('|') === key) ?? null;
  if (match) {
    return {
      matchedBlueprint: match,
      efficiency: 92,
      stability: 89,
      ecoScore: 96,
      summaryAr: `نجح النموذج! اخترعت «${match.titleAr}» وأضفت أداته إلى حقيبة البعثات.`,
      summaryEn: `Prototype succeeded! Crafted "${match.titleEn}" for your expedition kit.`,
    };
  }

  const cats = new Set(unique.map((id) => LAB_COMPONENTS.find((c) => c.id === id)?.category).filter(Boolean));
  const balanced = cats.size === 3;
  return {
    matchedBlueprint: null,
    efficiency: balanced ? 66 : 38,
    stability: balanced ? 64 : 40,
    ecoScore: balanced ? 78 : 52,
    summaryAr: balanced
      ? 'تركيب متوازن لكنه لا يطابق مخططًا قياسيًا — جرّب تنسيق المكونات حسب الغرض!'
      : 'ينقص النموذج أحد الأنظمة الأساسية (طاقة / حساس / هيكل).',
    summaryEn: balanced
      ? 'Balanced combo, though not a standard blueprint — refine components for its mission!'
      : 'Prototype is missing a core subsystem (Power, Sensor, or Structure).',
  };
}

/* ============================================================================
 * 3. GRAND MULTI-STAGE EXPEDITIONS (TRAVEL + TOOLS + STRATEGY + ROBOT)
 * ========================================================================== */

export interface ExpeditionStageDef {
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  targetX: number;
  targetZ: number;
  requiredToolId?: string;
  requiredToolNameAr?: string;
  requiredToolNameEn?: string;
  minRobotPower: number;
  xpReward: number;
  coinsReward: number;
}

export interface GrandExpeditionDef {
  id: string;
  modeIcon: 'sea' | 'air' | 'cave' | 'ruins';
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  stages: readonly ExpeditionStageDef[];
}

export const GRAND_EXPEDITIONS: readonly GrandExpeditionDef[] = [
  {
    id: 'exp-sea-voyage',
    modeIcon: 'sea',
    titleAr: 'الرحلة البحرية إلى أرخبيل الشعاب',
    titleEn: 'Coral Reef Sea Voyage',
    summaryAr: 'أبحر من ميناء النهر لتصفية المياه وتثبيت عوامة قياس بيئية بالتعاون مع «رافق».',
    summaryEn: 'Sail from West Harbor to purify water and deploy a smart reef buoy with Rafeq.',
    stages: [
      {
        titleAr: 'تجهيز رصيف الميناء',
        titleEn: 'Harbor Pier Prep',
        descAr: 'افحص القارب النهري وجهّز محطة التحلية الحيوية من المختبر.',
        descEn: 'Inspect the river boat and craft a Portable Bio-Water Purifier in the Lab.',
        targetX: -62,
        targetZ: 14,
        requiredToolId: 'tool-water-purifier',
        requiredToolNameAr: 'محطة التحلية الحيوية',
        requiredToolNameEn: 'Bio-Water Purifier',
        minRobotPower: 48,
        xpReward: 65,
        coinsReward: 50,
      },
      {
        titleAr: 'عبور خليج المظلات والساحل',
        titleEn: 'Coastal Cove Crossing',
        descAr: 'تجاوز التيارات الجانبية بمساعدة رافق وفعّل جهاز قياس النقاء.',
        descEn: 'Cross the gentle coastal currents with Rafeq to activate purity sampling.',
        targetX: -44,
        targetZ: 5.2,
        minRobotPower: 58,
        xpReward: 95,
        coinsReward: 75,
      },
    ],
  },
  {
    id: 'exp-air-corridor',
    modeIcon: 'air',
    titleAr: 'الرحلة الجوية فوق السحاب',
    titleEn: 'High-Altitude Air Corridor',
    summaryAr: 'اقلع من ميناء السماء بطائرة رصد السحب وارسم خريطة الرياح للمرصد الشمالي.',
    summaryEn: 'Depart Sky-Port with a Weather Glider to map wind corridors to the Observatory.',
    stages: [
      {
        titleAr: 'فحص منصة الإقلاع',
        titleEn: 'Runway Launch Check',
        descAr: 'احمل طائرة رصد السحب الآلية لمعايرة تيارات الهواء قبل الصعود.',
        descEn: 'Craft and carry the Autonomous Weather Glider from the Invention Lab.',
        targetX: 55,
        targetZ: -52,
        requiredToolId: 'tool-wind-probe',
        requiredToolNameAr: 'طائرة رصد السحب',
        requiredToolNameEn: 'Weather Glider',
        minRobotPower: 52,
        xpReward: 70,
        coinsReward: 55,
      },
      {
        titleAr: 'قمة المرصد الفلكي',
        titleEn: 'Northern Observatory Peak',
        descAr: 'ثبّت منارة الأرصاد واربط القرى الجبلية بإشارة الملاحة.',
        descEn: 'Mount the relay antenna and connect mountain schools.',
        targetX: 0,
        targetZ: -56,
        minRobotPower: 64,
        xpReward: 105,
        coinsReward: 85,
      },
    ],
  },
  {
    id: 'exp-quartz-cave',
    modeIcon: 'cave',
    titleAr: 'استكشاف مغارة الكوارتز والشلال',
    titleEn: 'Quartz Cave & Waterfall Trek',
    summaryAr: 'جهّز منارة الحثّ الكهرومغناطيسي لدخول الممرات الجبلية المظلمة بأمان.',
    summaryEn: 'Build the Clean Induction Beacon to safely explore the waterfall caverns.',
    stages: [
      {
        titleAr: 'مدخل الجرف الشمالي',
        titleEn: 'North Cliff Approach',
        descAr: 'توجّه للشلال وجهّز منارة الحثّ للاتصال داخل الكهف.',
        descEn: 'Approach the waterfall equipped with a Clean Induction Signal Beacon.',
        targetX: -46,
        targetZ: -68,
        requiredToolId: 'tool-cave-beacon',
        requiredToolNameAr: 'منارة الحثّ الكهرومغناطيسي',
        requiredToolNameEn: 'Induction Signal Beacon',
        minRobotPower: 54,
        xpReward: 75,
        coinsReward: 60,
      },
      {
        titleAr: 'غرفة البلورات الداخلية',
        titleEn: 'Inner Quartz Chamber',
        descAr: 'استخدم قرار رافق المستقل لاختيار المسار الآمن وتوثيق البلورات.',
        descEn: 'Trust Rafeq’s autonomous routing to survey the glowing quartz strata.',
        targetX: -46,
        targetZ: -71,
        minRobotPower: 66,
        xpReward: 110,
        coinsReward: 90,
      },
    ],
  },
  {
    id: 'exp-sabaean-city',
    modeIcon: 'ruins',
    titleAr: 'بعثة مدينة سبأ وقنوات الري',
    titleEn: 'Ancient Sabaean Irrigation Quest',
    summaryAr: 'أعد إضاءة ساحة الآثار بمصباح شمسي ذكي وكشف أسرار توزيع المياه القديم.',
    summaryEn: 'Illuminate the Sabaean ruins with a Smart Solar Lamp to document ancient canals.',
    stages: [
      {
        titleAr: 'بوابة الأعمدة البرونزية',
        titleEn: 'Bronze Colonnade Gate',
        descAr: 'اصنع مصباح الشارع الشمسي الذكي لإنارة النقوش دون إضرار بالحجر.',
        descEn: 'Craft the Smart Solar Streetlamp to reveal inscriptions cleanly.',
        targetX: 54,
        targetZ: 54,
        requiredToolId: 'tool-solar-lantern',
        requiredToolNameAr: 'مصباح الشارع الشمسي',
        requiredToolNameEn: 'Smart Solar Streetlamp',
        minRobotPower: 50,
        xpReward: 70,
        coinsReward: 55,
      },
      {
        titleAr: 'خزان المياه الأثري',
        titleEn: 'Ancient Water Cistern',
        descAr: 'وازن تدفق القنوات الافتراضية بالتعاون مع خطة رافق الهندسية.',
        descEn: 'Restore the ancient canal balance with Rafeq’s engineering plan.',
        targetX: 59,
        targetZ: 63,
        minRobotPower: 62,
        xpReward: 100,
        coinsReward: 85,
      },
    ],
  },
];

/* ============================================================================
 * 4. LIVE CITY INCIDENTS (COLLABORATIVE 3D EVENTS)
 * ========================================================================== */

export interface CityIncidentSeed {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  districtAr: string;
  districtEn: string;
  x: number;
  z: number;
  colorHex: string;
  goal: number;
  progress: number;
  solutions: readonly { id: string; ar: string; en: string; pts: number }[];
}

export const CITY_INCIDENTS_SEED: readonly CityIncidentSeed[] = [
  {
    id: 'inc-traffic-grid',
    titleAr: 'تزامن إشارات التقاطع الرئيسي',
    titleEn: 'Main Intersection Signal Sync',
    descAr: 'حدث تباطؤ في توقيت الإشارات أمام الحافلات المدرسية — تعاون لإعادة المزامنة!',
    descEn: 'School bus routes slowed near the central signal — collaborate to re-sync timing!',
    districtAr: 'التقاطع الأوسط',
    districtEn: 'Central Avenue',
    x: 22.5,
    z: 26,
    colorHex: '#f59e0b',
    goal: 40,
    progress: 14,
    solutions: [
      { id: 'priority-bus', ar: 'إعطاء أولوية ذكية للحافلات', en: 'Smart Bus Priority', pts: 3 },
      { id: 'adaptive-timer', ar: 'تعديل مؤقت الحركة بالذكاء', en: 'Adaptive Cycle Timer', pts: 2 },
    ],
  },
  {
    id: 'inc-harbor-filter',
    titleAr: 'انخفاض ضغط مرشّح الميناء',
    titleEn: 'Harbor Filter Pressure Drop',
    descAr: 'ازدادت الرواسب بعد أمطار الجبل وتحتاج القنوات تنظيفًا وتعاونًا سريعًا.',
    descEn: 'Mountain rain raised sediment levels — co-op flow calibration needed.',
    districtAr: 'ميناء النهر',
    districtEn: 'River Harbor',
    x: -60,
    z: 18,
    colorHex: '#38bdf8',
    goal: 50,
    progress: 21,
    solutions: [
      { id: 'reed-barriers', ar: 'تعزيز حواجز الترشيح النباتية', en: 'Boost Reed Bio-Barriers', pts: 3 },
      { id: 'flush-valve', ar: 'تنظيم صمام التدفق العكسي', en: 'Balance Backwash Valve', pts: 2 },
    ],
  },
  {
    id: 'inc-solar-tilt',
    titleAr: 'معايرة متتبعات الشمس بالهضبة',
    titleEn: 'Solar Array Tracking Drift',
    descAr: 'بعض الألواح الشمسية لا تتابع زاوية الشمس بدقة في ساعات الظهيرة.',
    descEn: 'A cluster of solar panels drifted off-axis during peak noon hours.',
    districtAr: 'هضبة الطاقة',
    districtEn: 'Energy Plateau',
    x: 64,
    z: -4,
    colorHex: '#10b981',
    goal: 45,
    progress: 19,
    solutions: [
      { id: 'sun-sensor', ar: 'تحديث حساسات الزاوية الضوئية', en: 'Update Optical Tilt Sensors', pts: 3 },
      { id: 'load-share', ar: 'تحويل الفائض لمختبرات المدرسة', en: 'Balance Load to Labs', pts: 2 },
    ],
  },
];

/* ============================================================================
 * 5. SMART NPC DAILY MOVEMENT DESTINATIONS
 * ========================================================================== */

export function getNpcDestinationForTime(
  npcId: string,
  homeX: number,
  homeZ: number,
  timeOfDay: number,
): { x: number; z: number } {
  const t = ((timeOfDay % 1) + 1) % 1;
  // Morning (school & academy arrival)
  if (t >= 0.22 && t < 0.42) {
    if (npcId === 'npc-mentor-sanaa') return { x: 2, z: 5.5 };
    if (npcId === 'npc-engineer-labs') return { x: 18, z: -2 };
    if (npcId === 'npc-neighbor-home') return { x: -24, z: 38 };
    if (npcId === 'npc-student-yara') return { x: -3, z: 3.5 };
    if (npcId === 'npc-student-zaid') return { x: 5, z: 4.5 };
    if (npcId === 'npc-citizen-amira') return { x: -16, z: 43 };
    return { x: homeX, z: homeZ };
  }
  // Noon (labs, library, robotics, harbor research)
  if (t >= 0.42 && t < 0.62) {
    if (npcId === 'npc-mentor-sanaa') return { x: 26, z: -20 };
    if (npcId === 'npc-engineer-labs') return { x: 32, z: -36 };
    if (npcId === 'npc-captain-harbor') return { x: -58, z: 19 };
    if (npcId === 'npc-pilot-skyport') return { x: 56, z: -48 };
    if (npcId === 'npc-student-yara') return { x: -39, z: -19 };
    if (npcId === 'npc-student-zaid') return { x: 31, z: -35 };
    if (npcId === 'npc-citizen-amira') return { x: -59, z: 22 };
    if (npcId === 'npc-geologist-cave') return { x: -24, z: -83 };
    return { x: homeX, z: homeZ };
  }
  // Afternoon (courtyard, clubs, home plaza)
  if (t >= 0.62 && t < 0.8) {
    if (npcId === 'npc-mentor-sanaa') return { x: 12, z: 22 };
    if (npcId === 'npc-engineer-labs') return { x: 35, z: 2 };
    if (npcId === 'npc-neighbor-home') return { x: -34, z: 48 };
    if (npcId === 'npc-student-yara') return { x: -34, z: 32 };
    if (npcId === 'npc-student-zaid') return { x: -14, z: 42 };
    if (npcId === 'npc-citizen-amira') return { x: -64, z: 75 };
    return { x: homeX, z: homeZ };
  }
  // Evening (stargazing & return toward home quarters)
  if (npcId === 'npc-mentor-sanaa') return { x: -4, z: -22 };
  if (npcId === 'npc-pilot-skyport') return { x: 8, z: -44 };
  if (npcId === 'npc-arch-marib') return { x: 52, z: 54 };
  if (npcId === 'npc-student-yara') return { x: -31, z: 51 };
  if (npcId === 'npc-student-zaid') return { x: -22, z: 38 };
  if (npcId === 'npc-citizen-amira') return { x: -48, z: 52 };
  return { x: homeX, z: homeZ };
}

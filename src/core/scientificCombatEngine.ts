/**
 * Rtiqa World — Data-Driven Scientific Combat, Mastery Separation & World Zones Engine
 * Pure domain module (zero React / Three.js imports) designed for unlimited expansion.
 */

export type ScientificDiscipline =
  | 'electricity'
  | 'optics'
  | 'magnetism'
  | 'math_geo'
  | 'mechanics'
  | 'chemistry'
  | 'biology'
  | 'language_logic';

export const ALL_DISCIPLINES: readonly ScientificDiscipline[] = [
  'electricity',
  'optics',
  'magnetism',
  'math_geo',
  'mechanics',
  'chemistry',
  'biology',
  'language_logic',
] as const;

export interface DisciplineMeta {
  readonly id: ScientificDiscipline;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly colorHex: string;
  readonly shortIcon: string;
  readonly beats: ScientificDiscipline;
  readonly weakTo: ScientificDiscipline;
  readonly roleAr: string;
  readonly roleEn: string;
}

export const DISCIPLINE_META: Record<ScientificDiscipline, DisciplineMeta> = {
  electricity: {
    id: 'electricity',
    nameAr: 'الكهرباء والطاقة',
    nameEn: 'Electricity & Energy',
    colorHex: '#eab308',
    shortIcon: '⚡',
    beats: 'magnetism',
    weakTo: 'optics',
    roleAr: 'دروع الطاقة والتيار والتحكم بالدوائر',
    roleEn: 'Energy shields, current flow & circuit control',
  },
  optics: {
    id: 'optics',
    nameAr: 'البصريات والضوء',
    nameEn: 'Optics & Light',
    colorHex: '#38bdf8',
    shortIcon: '◈',
    beats: 'electricity',
    weakTo: 'mechanics',
    roleAr: 'توجيه الأشعة والانعكاس والانكسار وكشف الخفى',
    roleEn: 'Beam routing, reflection, refraction & clarity',
  },
  magnetism: {
    id: 'magnetism',
    nameAr: 'المغناطيسية',
    nameEn: 'Magnetism',
    colorHex: '#a78bfa',
    shortIcon: '∩',
    beats: 'mechanics',
    weakTo: 'electricity',
    roleAr: 'التجاذب والتنافر وتوجيه الأجسام المعدنية',
    roleEn: 'Attraction, repulsion & metallic field control',
  },
  math_geo: {
    id: 'math_geo',
    nameAr: 'الرياضيات والهندسة',
    nameEn: 'Math & Geometry',
    colorHex: '#2dd4bf',
    shortIcon: '△',
    beats: 'language_logic',
    weakTo: 'chemistry',
    roleAr: 'الإحداثيات والزوايا وتصميم الحواجز المتوازنة',
    roleEn: 'Coordinates, angles & balanced barrier design',
  },
  mechanics: {
    id: 'mechanics',
    nameAr: 'الفيزياء والميكانيكا',
    nameEn: 'Physics & Mechanics',
    colorHex: '#fb923c',
    shortIcon: '⚙',
    beats: 'optics',
    weakTo: 'magnetism',
    roleAr: 'القوى والعزم والحركة والروافع والجاذبية',
    roleEn: 'Torque, motion, gravity, friction & levers',
  },
  chemistry: {
    id: 'chemistry',
    nameAr: 'الكيمياء الآمنة',
    nameEn: 'Safe Chemistry',
    colorHex: '#10b981',
    shortIcon: '⚗',
    beats: 'math_geo',
    weakTo: 'biology',
    roleAr: 'التفاعلات الآمنة وموازنة المعادلات ودرجة الحموضة',
    roleEn: 'Safe reactions, pH balance & stoichiometry',
  },
  biology: {
    id: 'biology',
    nameAr: 'الأحياء والبيئة',
    nameEn: 'Biology & Ecology',
    colorHex: '#4ade80',
    shortIcon: '❦',
    beats: 'chemistry',
    weakTo: 'language_logic',
    roleAr: 'السلاسل الغذائية والتوازن الحيوي واستعادة التركيز',
    roleEn: 'Ecosystems, cellular balance & focus restoration',
  },
  language_logic: {
    id: 'language_logic',
    nameAr: 'اللغات والمنطق والحضارة',
    nameEn: 'Languages, Logic & Heritage',
    colorHex: '#f472b6',
    shortIcon: '✦',
    beats: 'biology',
    weakTo: 'math_geo',
    roleAr: 'فك الرموز والخرائط والتواصل والاستراتيجية',
    roleEn: 'Cipher decoding, maps, heritage & strategy',
  },
};

export type AbilityActionKind = 'shield' | 'pulse' | 'counter' | 'restore' | 'barrier';

export interface ScientificAbilityDef {
  readonly id: string;
  readonly discipline: ScientificDiscipline;
  readonly actionKind: AbilityActionKind;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly summaryAr: string;
  readonly summaryEn: string;
  readonly focusCost: number;
  readonly basePower: number;
  readonly maxGearBonusCap: number; // Bounds gear impact so knowledge dominates (<= 0.25)
}

const ABILITY_REGISTRY = new Map<string, ScientificAbilityDef>();

const CORE_ABILITIES: readonly ScientificAbilityDef[] = [
  {
    id: 'ab-ohm-shield',
    discipline: 'electricity',
    actionKind: 'shield',
    nameAr: 'درع أوم المتوازن',
    nameEn: 'Balanced Ohm Shield',
    summaryAr: 'اضبط الجهد والمقاومة لتوليد تيار دقيق يفعّل درع الطاقة.',
    summaryEn: 'Tune voltage and resistance to match target current and raise a shield.',
    focusCost: 14,
    basePower: 28,
    maxGearBonusCap: 0.22,
  },
  {
    id: 'ab-prism-beam',
    discipline: 'optics',
    actionKind: 'pulse',
    nameAr: 'شعاع المنشور العاكس',
    nameEn: 'Refracting Prism Beam',
    summaryAr: 'وجّه زاوية الانعكاس بدقة لإطلاق موجة ضوئية غير عنيفة تخفض درع المنافس.',
    summaryEn: 'Align reflection angle accurately to discharge a non-violent light pulse.',
    focusCost: 16,
    basePower: 30,
    maxGearBonusCap: 0.22,
  },
  {
    id: 'ab-flux-repel',
    discipline: 'magnetism',
    actionKind: 'counter',
    nameAr: 'صدّ القطب المغناطيسي',
    nameEn: 'Magnetic Flux Deflect',
    summaryAr: 'اختر القطب المطابق للتنافر أو التجاذب لعكس طاقة الموجة القادمة.',
    summaryEn: 'Choose matching polarity to repel or align incoming magnetic flux.',
    focusCost: 12,
    basePower: 27,
    maxGearBonusCap: 0.20,
  },
  {
    id: 'ab-vector-wall',
    discipline: 'math_geo',
    actionKind: 'barrier',
    nameAr: 'حاجز المتجهات الهندسي',
    nameEn: 'Geometric Vector Barrier',
    summaryAr: 'احسب الإحداثي أو الوتر الصحيح لتثبيت حاجز هندسي يحمي فريقك.',
    summaryEn: 'Compute the correct coordinate or angle to lock a protective barrier.',
    focusCost: 15,
    basePower: 26,
    maxGearBonusCap: 0.20,
  },
  {
    id: 'ab-torque-surge',
    discipline: 'mechanics',
    actionKind: 'pulse',
    nameAr: 'دفعة العزم الميكانيكي',
    nameEn: 'Lever Torque Surge',
    summaryAr: 'وازن القوة والمسافة (الكتلة × الذراع) لتحريك منصة القوة بكفاءة.',
    summaryEn: 'Balance mass × lever arm distance to maximize mechanical torque.',
    focusCost: 16,
    basePower: 29,
    maxGearBonusCap: 0.22,
  },
  {
    id: 'ab-ph-neutralize',
    discipline: 'chemistry',
    actionKind: 'shield',
    nameAr: 'معادلة التفاعل الآمن',
    nameEn: 'Safe Reaction Neutralizer',
    summaryAr: 'اضبط درجة الحموضة نحو التوازن المطلوب لتكوين طبقة عازلة مستقرة.',
    summaryEn: 'Adjust pH toward the target value to stabilize an isolating chemical buffer.',
    focusCost: 14,
    basePower: 28,
    maxGearBonusCap: 0.20,
  },
  {
    id: 'ab-bio-restore',
    discipline: 'biology',
    actionKind: 'restore',
    nameAr: 'نبضة التوازن الحيوي',
    nameEn: 'Ecosystem Focus Restore',
    summaryAr: 'رتّب تدفق الطاقة الحيوية لاستعادة تركيزك ومساعدة الزملاء.',
    summaryEn: 'Sequence energy flow through an ecosystem to restore team focus.',
    focusCost: 10,
    basePower: 25,
    maxGearBonusCap: 0.18,
  },
  {
    id: 'ab-cipher-insight',
    discipline: 'language_logic',
    actionKind: 'counter',
    nameAr: 'بصيرة الرموز والجغرافيا',
    nameEn: 'Cipher & Atlas Insight',
    summaryAr: 'فكّ دلالة الرمز أو المصطلح العلمي لتوقع حركة المنافس وكشف خطته.',
    summaryEn: 'Decode linguistic or geographic cues to anticipate rival strategy.',
    focusCost: 12,
    basePower: 26,
    maxGearBonusCap: 0.18,
  },
];

for (const ab of CORE_ABILITIES) ABILITY_REGISTRY.set(ab.id, ab);

/**
 * Allows future expansions (seasons, school curricula, mods) to register new abilities
 * without modifying core combat logic.
 */
export function registerScientificAbility(def: ScientificAbilityDef): void {
  const safeCap = Math.max(0, Math.min(0.25, def.maxGearBonusCap));
  ABILITY_REGISTRY.set(def.id, { ...def, maxGearBonusCap: safeCap });
}

export function getScientificAbilities(): ScientificAbilityDef[] {
  return Array.from(ABILITY_REGISTRY.values());
}

export function getAbilityById(id: string): ScientificAbilityDef | undefined {
  return ABILITY_REGISTRY.get(id);
}

// ---------------------------------------------------------------------------
// World Zones (Safe Learning / Discovery Adventure / Competitive Arena)
// ---------------------------------------------------------------------------

export type WorldZoneKind = 'safe_learning' | 'discovery_adventure' | 'competitive_arena';

export interface WorldZoneDef {
  readonly id: string;
  readonly kind: WorldZoneKind;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly descAr: string;
  readonly descEn: string;
  readonly centerX: number;
  readonly centerZ: number;
  readonly radius: number;
  readonly duelsAllowed: boolean;
  readonly lootDropEnabled: boolean;
  readonly colorHex: string;
}

export const WORLD_ZONES: readonly WorldZoneDef[] = [
  {
    id: 'zone-academy-campus',
    kind: 'safe_learning',
    nameAr: 'حرم الأكاديمية والمكتبة',
    nameEn: 'Academy & Library Campus',
    descAr: 'منطقة آمنة للتعلم والتجارب والتفاعل مع المعلمين دون إقصاء.',
    descEn: 'Safe campus for interactive lessons, labs, and mentor guidance.',
    centerX: -28,
    centerZ: -20,
    radius: 26,
    duelsAllowed: false,
    lootDropEnabled: false,
    colorHex: '#10b981',
  },
  {
    id: 'zone-residential-home',
    kind: 'safe_learning',
    nameAr: 'الحي السكني ومنزل اللاعب',
    nameEn: 'Residential Quarter & Home',
    descAr: 'منطقة هادئة وآمنة لتجهيز الحقيبة والاستراحة وتخصيص الغرفة.',
    descEn: 'Calm safe neighborhood to rest, pack tools, and customize your home.',
    centerX: -36,
    centerZ: 54,
    radius: 22,
    duelsAllowed: false,
    lootDropEnabled: false,
    colorHex: '#14b8a6',
  },
  {
    id: 'zone-study-garden',
    kind: 'safe_learning',
    nameAr: 'حديقة الدراسة والهدوء الشرقية',
    nameEn: 'East Study Quarter',
    descAr: 'مساحة هادئة للمراجعة والتحضير بين الساحات.',
    descEn: 'Calm neighborhood courtyard for peaceful study and prep.',
    centerX: 28,
    centerZ: 28,
    radius: 20,
    duelsAllowed: false,
    lootDropEnabled: false,
    colorHex: '#14b8a6',
  },
  {
    id: 'zone-science-market',
    kind: 'safe_learning',
    nameAr: 'سوق العلم والمعرفة',
    nameEn: 'Science Market & Souq',
    descAr: 'سوق حيوي لمبادلة الأدوات العلمية وتجارب الحساب والموازين.',
    descEn: 'Lively market plaza for arithmetic, scales, and resource trading.',
    centerX: -14,
    centerZ: 46,
    radius: 15,
    duelsAllowed: false,
    lootDropEnabled: false,
    colorHex: '#f59e0b',
  },
  {
    id: 'zone-plaza-arena',
    kind: 'competitive_arena',
    nameAr: 'ساحة المواجهات المعرفية الكبرى',
    nameEn: 'Grand Knowledge Clash Plaza',
    descAr: 'منطقة تنافسية معلنة للمواجهات العلمية المباشرة وغنائم المباراة المؤقتة.',
    descEn: 'Declared competitive arena for live scientific clashes and temp match loot.',
    centerX: 0,
    centerZ: 0,
    radius: 24,
    duelsAllowed: true,
    lootDropEnabled: true,
    colorHex: '#f59e0b',
  },
  {
    id: 'zone-energy-arena',
    kind: 'competitive_arena',
    nameAr: 'حلبة الطاقة والروبوتات',
    nameEn: 'Energy & Robotics Arena',
    descAr: 'منطقة تنافسية متقدمة لاختبار الدوائر والمغناطيسية والقدرات الهندسية.',
    descEn: 'Competitive tech arena for circuit, magnetism, and engineering clashes.',
    centerX: 44,
    centerZ: -26,
    radius: 22,
    duelsAllowed: true,
    lootDropEnabled: true,
    colorHex: '#eab308',
  },
  {
    id: 'zone-harbor-ruins',
    kind: 'discovery_adventure',
    nameAr: 'الميناء والآثار والطبيعة',
    nameEn: 'Harbor, Ruins & Wilds',
    descAr: 'منطقة استكشاف ومغامرات وألغاز جغرافية وكنوز معرفية نادرة.',
    descEn: 'Discovery zone featuring ruins, lighthouse, river quests, and relics.',
    centerX: -62,
    centerZ: 18,
    radius: 32,
    duelsAllowed: true,
    lootDropEnabled: false,
    colorHex: '#38bdf8',
  },
];

export function getZoneAt(x: number, z: number): WorldZoneDef {
  let best: WorldZoneDef | null = null;
  let bestDist = Infinity;
  for (const zone of WORLD_ZONES) {
    const d = Math.hypot(x - zone.centerX, z - zone.centerZ);
    if (d <= zone.radius && d < bestDist) {
      bestDist = d;
      best = zone;
    }
  }
  if (best) return best;
  // Default open-world classification outside named hubs
  return {
    id: 'zone-open-world',
    kind: 'discovery_adventure',
    nameAr: 'مناطق الاستكشاف المفتوحة',
    nameEn: 'Open Discovery Frontier',
    descAr: 'طرق وجسور ومناطق طبيعية مفتوحة للاستكشاف والتعلم الميداني.',
    descEn: 'Open roads, bridges, and nature ready for field exploration.',
    centerX: 0,
    centerZ: 0,
    radius: 90,
    duelsAllowed: true,
    lootDropEnabled: false,
    colorHex: '#38bdf8',
  };
}

export interface WorldLabStationDef {
  readonly id: string;
  readonly discipline: ScientificDiscipline;
  readonly x: number;
  readonly z: number;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly colorHex: string;
}

export const WORLD_LAB_STATIONS: readonly WorldLabStationDef[] = [
  {
    id: 'lab-literacy',
    discipline: 'language_logic',
    x: -22,
    z: -14,
    labelAr: 'فصل الحروف والقراءة واللغات بالمدرسة',
    labelEn: 'School Literacy, Reading & Atlas Classroom',
    colorHex: '#f472b6',
  },
  {
    id: 'lab-math',
    discipline: 'math_geo',
    x: -26,
    z: -24,
    labelAr: 'مختبر الأرقام والحساب والهندسة',
    labelEn: 'Numbers, Arithmetic & Geometry Desk',
    colorHex: '#2dd4bf',
  },
  {
    id: 'lab-chemistry',
    discipline: 'chemistry',
    x: -36,
    z: -16,
    labelAr: 'مختبر الكيمياء الآمنة والتجارب',
    labelEn: 'Safe Chemistry & Reactions Lab',
    colorHex: '#10b981',
  },
  {
    id: 'lab-electricity',
    discipline: 'electricity',
    x: 34,
    z: -16,
    labelAr: 'منصة تجارب الكهرباء وقانون أوم',
    labelEn: 'Electricity & Ohm Lab Bench',
    colorHex: '#eab308',
  },
  {
    id: 'lab-optics',
    discipline: 'optics',
    x: -14,
    z: 8,
    labelAr: 'محطة منشور البصريات والضوء',
    labelEn: 'Optics Prism Lab Station',
    colorHex: '#38bdf8',
  },
  {
    id: 'lab-magnetism',
    discipline: 'magnetism',
    x: -44,
    z: 14,
    labelAr: 'حقل تجارب المغناطيسية والأقطاب',
    labelEn: 'Magnetism Flux Station',
    colorHex: '#a78bfa',
  },
  {
    id: 'lab-mechanics',
    discipline: 'mechanics',
    x: 12,
    z: 14,
    labelAr: 'مختبر الروافع وتوازن العزم',
    labelEn: 'Mechanics Torque Fulcrum',
    colorHex: '#fb923c',
  },
];

// ---------------------------------------------------------------------------
// Ownership vs. Independent Mastery Separation
// ---------------------------------------------------------------------------

export interface DisciplineMasteryEntry {
  masteryXp: number;
  level: number; // 1..10
  stagesCompleted: string[];
  correctStreak: number;
  assistedUses: number; // Times helped by another player's bridge/tool (0 mastery XP!)
}

export type DisciplineMasteryMap = Record<ScientificDiscipline, DisciplineMasteryEntry>;

export function createDefaultDisciplineMastery(): DisciplineMasteryMap {
  const map = {} as DisciplineMasteryMap;
  for (const d of ALL_DISCIPLINES) {
    map[d] = {
      masteryXp: 0,
      level: 1,
      stagesCompleted: [],
      correctStreak: 0,
      assistedUses: 0,
    };
  }
  return map;
}

export function computeMasteryLevel(xp: number): number {
  const safe = Math.max(0, Math.floor(xp));
  return Math.min(10, Math.floor(Math.sqrt(safe / 55)) + 1);
}

/**
 * Explicitly enforces Rtiqa's core pedagogical rule:
 * Using another player's built bridge or carrying a looted bag NEVER transfers mastery!
 */
export function recordAssistedUse(
  current: DisciplineMasteryMap,
  discipline: ScientificDiscipline,
): DisciplineMasteryMap {
  const prev = current[discipline] ?? {
    masteryXp: 0,
    level: 1,
    stagesCompleted: [],
    correctStreak: 0,
    assistedUses: 0,
  };
  return {
    ...current,
    [discipline]: {
      ...prev,
      assistedUses: prev.assistedUses + 1,
      // Deliberately NO change to masteryXp, level, stagesCompleted, or correctStreak!
    },
  };
}

// ---------------------------------------------------------------------------
// Fair Challenge Guards & Temporary Match Loot Protection
// ---------------------------------------------------------------------------

export interface ChallengerProfile {
  id: string;
  level: number;
  ageBracket: 'child' | 'teen' | 'adult';
  x: number;
  z: number;
  isBeginnerProtected?: boolean;
}

export function canChallengePlayer(
  attacker: ChallengerProfile,
  defender: ChallengerProfile,
): { allowed: boolean; equalizeLevels: boolean; reason?: 'safe_zone' | 'self' | 'beginner_protected' | 'level_gap_equalized' } {
  if (attacker.id === defender.id) {
    return { allowed: false, equalizeLevels: false, reason: 'self' };
  }
  const atkZone = getZoneAt(attacker.x, attacker.z);
  const defZone = getZoneAt(defender.x, defender.z);
  if (!atkZone.duelsAllowed || !defZone.duelsAllowed) {
    return { allowed: false, equalizeLevels: false, reason: 'safe_zone' };
  }
  if (defender.level <= 2 && attacker.level >= 6 && defender.isBeginnerProtected !== false) {
    return { allowed: false, equalizeLevels: false, reason: 'beginner_protected' };
  }
  const gap = Math.abs(attacker.level - defender.level);
  if (gap >= 4 || attacker.ageBracket !== defender.ageBracket) {
    // Fair competition: equalize baseline stats so real scientific skill decides!
    return { allowed: true, equalizeLevels: true, reason: 'level_gap_equalized' };
  }
  return { allowed: true, equalizeLevels: false };
}

export interface TemporaryMatchLoot {
  itemId: string;
  kind: 'consumable' | 'temp_tool';
  temporary: true;
  grantsMastery: false;
  labelAr: string;
  labelEn: string;
}

/**
 * Extracts ONLY temporary match loot upon victory.
 * Permanent items, badges, levels, and scientific mastery are 100% protected.
 */
export function extractTemporaryLootDrop(
  rivalTemporaryItems: readonly { itemId: string; kind: 'consumable' | 'temp_tool'; labelAr: string; labelEn: string }[],
  maxDrops = 2,
): TemporaryMatchLoot[] {
  return rivalTemporaryItems.slice(0, Math.max(0, Math.min(3, maxDrops))).map((it) => ({
    ...it,
    temporary: true,
    grantsMastery: false,
  }));
}

// ---------------------------------------------------------------------------
// Live Scientific Exchange Evaluation (Knowledge > Gear)
// ---------------------------------------------------------------------------

export interface ScientificExchangeInput {
  discipline: ScientificDiscipline;
  accuracy: number; // 0..1 (real correctness of learner's scientific parameter/solution)
  responseTimeSec: number; // time taken to apply concept
  gearBonusRatio: number; // 0..1 from temporary tool rarity (clamped strictly <= 0.25)
  rivalAccuracy: number; // 0..1
  rivalDiscipline: ScientificDiscipline;
  isTemporaryBorrowedTool?: boolean;
}

export interface ScientificExchangeResult {
  won: boolean;
  playerPower: number;
  rivalPower: number;
  resonanceMultiplier: number;
  gearInfluencePercent: number;
  shieldDamageToRival: number;
  focusDelta: number;
  masteryXpGain: number;
  coinsGain: number;
  usedBorrowedToolNote: boolean;
  summaryAr: string;
  summaryEn: string;
}

export function evaluateScientificExchange(
  input: ScientificExchangeInput,
): ScientificExchangeResult {
  const acc = Math.max(0, Math.min(1, Number.isFinite(input.accuracy) ? input.accuracy : 0));
  const rivalAcc = Math.max(0, Math.min(1, Number.isFinite(input.rivalAccuracy) ? input.rivalAccuracy : 0.45));
  const timeSec = Math.max(1, Math.min(60, Number.isFinite(input.responseTimeSec) ? input.responseTimeSec : 15));

  // Speed factor rewards clear thinking without allowing mindless button-mashing
  const speedFactor = acc >= 0.7 ? Math.max(0.85, Math.min(1.22, 1.25 - timeSec * 0.014)) : 0.8;

  // Hard anti-pay-to-win cap: gear can NEVER contribute more than +20% (borrowed temp tools capped at +12%)
  const maxCap = input.isTemporaryBorrowedTool ? 0.12 : 0.2;
  const gearBonus = Math.max(0, Math.min(maxCap, Number.isFinite(input.gearBonusRatio) ? input.gearBonusRatio : 0));

  const meta = DISCIPLINE_META[input.discipline];
  const resonanceMultiplier =
    meta.beats === input.rivalDiscipline ? 1.25 : meta.weakTo === input.rivalDiscipline ? 0.88 : 1.0;

  // Real knowledge accuracy accounts for the overwhelming majority of exchange power
  const playerPower = Math.round((acc * 100 * speedFactor * resonanceMultiplier) * (1 + gearBonus));
  const rivalPower = Math.round(rivalAcc * 100 * (meta.weakTo === input.rivalDiscipline ? 1.15 : 1.0));

  const won = playerPower >= rivalPower && acc >= 0.5;
  const shieldDamageToRival = won ? Math.max(18, Math.min(60, Math.round((playerPower - rivalPower) * 0.7 + 26))) : Math.round(acc * 14);
  const focusDelta = won ? 10 : -Math.max(8, Math.round((rivalPower - playerPower) * 0.35 + 6));

  // Mastery XP ONLY comes from genuine accuracy (never from holding borrowed loot!)
  const masteryXpGain = acc >= 0.85 ? 42 : acc >= 0.6 ? 26 : 8;
  const coinsGain = won ? 35 : 10;

  const summaryAr = won
    ? `تفوّق علمي! دقتك ${(acc * 100).toFixed(0)}% (تأثير العتاد محدود ${(gearBonus * 100).toFixed(0)}%) — ضرر الدرع ${shieldDamageToRival}.`
    : `تعلّم من المحاولة! دقة تطبيقك ${(acc * 100).toFixed(0)}% — راجع المفهوم مع «رافق» وعد للمواجهة.`;
  const summaryEn = won
    ? `Scientific win! Accuracy ${(acc * 100).toFixed(0)}% (gear capped at ${(gearBonus * 100).toFixed(0)}%) — shield hit ${shieldDamageToRival}.`
    : `Learning opportunity! Accuracy ${(acc * 100).toFixed(0)}% — review the concept with Rafeq and rematch.`;

  return {
    won,
    playerPower,
    rivalPower,
    resonanceMultiplier,
    gearInfluencePercent: Math.round(gearBonus * 100),
    shieldDamageToRival,
    focusDelta,
    masteryXpGain,
    coinsGain,
    usedBorrowedToolNote: Boolean(input.isTemporaryBorrowedTool),
    summaryAr,
    summaryEn,
  };
}

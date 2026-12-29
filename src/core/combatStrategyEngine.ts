/**
 * Rtiqa World — Unified Tactical Combat Strategy & Synergy Engine
 *
 * Pure domain module (zero React / Three.js / paid AI).
 * Unifies the 8 scientific disciplines' distinct playstyles, counterplay loops,
 * stealth-cover bonus, flank/elevation positioning, invention combos, and
 * bounded fair Aim Assist into one deterministic tactical evaluator.
 */

import { WeatherKind } from './catalog';
import { DISCIPLINE_META, ScientificDiscipline } from './scientificCombatEngine';
import { evaluateEnvironmentModifiers } from './combatEnvironmentAndSynergy';
import { getInventionDeployEffect } from './inWorldSimulationEngine';

export type CombatPlaystyleArchetype =
  | 'conductor_striker'
  | 'precision_ranger'
  | 'alchemical_controller'
  | 'magnetic_brawler'
  | 'bio_support'
  | 'geometric_bastion'
  | 'kinetic_flanker'
  | 'cipher_tactician';

export interface DisciplinePlaystyleSpec {
  readonly discipline: ScientificDiscipline;
  readonly archetype: CombatPlaystyleArchetype;
  readonly roleLabelAr: string;
  readonly roleLabelEn: string;
  readonly signatureAr: string;
  readonly signatureEn: string;
  readonly counters: ScientificDiscipline;
  readonly counteredBy: ScientificDiscipline;
  readonly preferredRangeM: readonly [number, number];
  readonly accentHex: string;
  readonly realFactAr: string;
  readonly realFactEn: string;
  readonly gameEffectAr: string;
  readonly gameEffectEn: string;
}

export const DISCIPLINE_PLAYSTYLES: Readonly<Record<ScientificDiscipline, DisciplinePlaystyleSpec>> = {
  electricity: {
    discipline: 'electricity',
    archetype: 'conductor_striker',
    roleLabelAr: 'صاعق توصيلي',
    roleLabelEn: 'Conductor Striker',
    signatureAr: 'يتضاعف مداه وطاقته في الماء والمطر مع نبضة قوسية سريعة.',
    signatureEn: 'Amplifies reach & voltage across water and rain with fast chain arcs.',
    counters: DISCIPLINE_META.electricity.beats,
    counteredBy: DISCIPLINE_META.electricity.weakTo,
    preferredRangeM: [6, 15],
    accentHex: '#38bdf8',
    realFactAr: 'حقيقة علمية: الماء الذي يحوي أملاحًا يوصل التيار، وقانون أوم يربط الجهد والمقاومة والتيار.',
    realFactEn: 'Real Science: Dissolved-ion water conducts current; Ohm’s law governs V = I × R.',
    gameEffectAr: 'مؤثر خيالي: القوس الضوئي المضيء تمثيل تعليمي آمن لإضعاف الدروع دون إصابة.',
    gameEffectEn: 'Game Effect: Glowing arc pulses are safe visual cues for shield drainage.',
  },
  optics: {
    discipline: 'optics',
    archetype: 'precision_ranger',
    roleLabelAr: 'قنّاص طيفي',
    roleLabelEn: 'Spectral Ranger',
    signatureAr: 'أفضل مدى فوق المرتفعات مع ومضة تعمية تكتيكية للمهاجمين.',
    signatureEn: 'Peak range from high ground with blinding tactical prism flashes.',
    counters: DISCIPLINE_META.optics.beats,
    counteredBy: DISCIPLINE_META.optics.weakTo,
    preferredRangeM: [10, 22],
    accentHex: '#fbbf24',
    realFactAr: 'حقيقة علمية: زاوية الانعكاس تساوي زاوية السقوط، والضباب يشتت الشعاع الضوئي.',
    realFactEn: 'Real Science: Angle of reflection equals incidence; fog scatters straight beams.',
    gameEffectAr: 'مؤثر خيالي: ومضة المنشور التكتيكية تكشف المسار بصريًا داخل الساحة فقط.',
    gameEffectEn: 'Game Effect: Prism flashes stylize optical sightlines safely inside the arena.',
  },
  chemistry: {
    discipline: 'chemistry',
    archetype: 'alchemical_controller',
    roleLabelAr: 'محلّل تفاعلي',
    roleLabelEn: 'Reaction Controller',
    signatureAr: 'يُضعف الدروع بسحب متعادلة آمنة ويوسع سيطرة الممرات.',
    signatureEn: 'Softens shields with balanced pH mist zones to control lanes.',
    counters: DISCIPLINE_META.chemistry.beats,
    counteredBy: DISCIPLINE_META.chemistry.weakTo,
    preferredRangeM: [5, 13],
    accentHex: '#a78bfa',
    realFactAr: 'حقيقة علمية: المحلول المتعادل يكون عند pH 7.0 والمطر يخفف تركيز المحاليل.',
    realFactEn: 'Real Science: Neutral pH is 7.0 and dilution lowers aqueous concentration.',
    gameEffectAr: 'مؤثر خيالي: سحابة التعادل الملونة لا تمثل أي مادة كيميائية خطرة.',
    gameEffectEn: 'Game Effect: Colored neutral mist zones are non-hazardous visual metaphors.',
  },
  magnetism: {
    discipline: 'magnetism',
    archetype: 'magnetic_brawler',
    roleLabelAr: 'مشتبك مغناطيسي',
    roleLabelEn: 'Magnetic Brawler',
    signatureAr: 'يجذب أو يبعد الخصوم لتكسير تمركزهم وحماية الزملاء.',
    signatureEn: 'Pulls or repels foes to shatter positioning and peel for teammates.',
    counters: DISCIPLINE_META.magnetism.beats,
    counteredBy: DISCIPLINE_META.magnetism.weakTo,
    preferredRangeM: [3, 10],
    accentHex: '#f43f5e',
    realFactAr: 'حقيقة علمية: الأقطاب المتشابهة تتنافر والمختلفة تتجاذب وفق شدة المجال المغناطيسي.',
    realFactEn: 'Real Science: Like magnetic poles repel and opposite poles attract.',
    gameEffectAr: 'مؤثر خيالي: حلقات الدفع الزمكانية تحرّك الدروع الرمزية بأمان.',
    gameEffectEn: 'Game Effect: Pulse rings represent symbolic field displacement.',
  },
  biology: {
    discipline: 'biology',
    archetype: 'bio_support',
    roleLabelAr: 'داعم حيوي',
    roleLabelEn: 'Bio Support',
    signatureAr: 'يرمّم تركيز الفريق ويزيد الصمود تحت المطر والبيئات الطبيعية.',
    signatureEn: 'Sustains squad Focus & resilience under rain and natural terrain.',
    counters: DISCIPLINE_META.biology.beats,
    counteredBy: DISCIPLINE_META.biology.weakTo,
    preferredRangeM: [6, 16],
    accentHex: '#10b981',
    realFactAr: 'حقيقة علمية: التنفس الخلوي والبناء الضوئي يحافظان على توازن الطاقة في الكائنات الحية.',
    realFactEn: 'Real Science: Photosynthesis and cellular respiration sustain living energy.',
    gameEffectAr: 'مؤثر خيالي: هالة الاستعادة تعيد مؤشر التركيز داخل الجولة فقط.',
    gameEffectEn: 'Game Effect: Bio-auras restore abstract Focus meter during matches.',
  },
  math_geo: {
    discipline: 'math_geo',
    archetype: 'geometric_bastion',
    roleLabelAr: 'حصن هندسي',
    roleLabelEn: 'Geometric Bastion',
    signatureAr: 'يبني دروعًا سداسية متينة ويستفيد من الزوايا المرتفعة.',
    signatureEn: 'Projects durable hex barriers and thrives on elevation angles.',
    counters: DISCIPLINE_META.math_geo.beats,
    counteredBy: DISCIPLINE_META.math_geo.weakTo,
    preferredRangeM: [4, 12],
    accentHex: '#2dd4bf',
    realFactAr: 'حقيقة علمية: المثلثات والأشكال السداسية توزّع القوى والإجهاد بكفاءة هندسية عالية.',
    realFactEn: 'Real Science: Trusses and hexagonal lattices distribute structural stress efficiently.',
    gameEffectAr: 'مؤثر خيالي: الحاجز الضوئي السداسي يمتص نبضات الطاقة في المنافسة.',
    gameEffectEn: 'Game Effect: Glowing hex shields visualize geometric barrier strength.',
  },
  mechanics: {
    discipline: 'mechanics',
    archetype: 'kinetic_flanker',
    roleLabelAr: 'مناور حركي',
    roleLabelEn: 'Kinetic Flanker',
    signatureAr: 'قفز وتسلق ومراوغة رشيقة تزداد قوتها مع النسيم والانقضاض.',
    signatureEn: 'High-mobility flanking, vaulting, and breeze-boosted momentum hits.',
    counters: DISCIPLINE_META.mechanics.beats,
    counteredBy: DISCIPLINE_META.mechanics.weakTo,
    preferredRangeM: [2, 11],
    accentHex: '#fb923c',
    realFactAr: 'حقيقة علمية: العزم يساوي القوة × الذراع، وطاقة الوضع تزداد مع الارتفاع.',
    realFactEn: 'Real Science: Torque equals force × lever arm; potential energy scales with height.',
    gameEffectAr: 'مؤثر خيالي: اندفاع المراوغة الخيفي يعزّز سرعة الحركة لثوانٍ قصيرة.',
    gameEffectEn: 'Game Effect: Kinetic dash streaks illustrate safe agile repositioning.',
  },
  language_logic: {
    discipline: 'language_logic',
    archetype: 'cipher_tactician',
    roleLabelAr: 'مفكّر تشفيري',
    roleLabelEn: 'Cipher Tactician',
    signatureAr: 'يكسر الضباب ويقرأ تناغم الخصم لشنّ ضربات مضادة دقيقة.',
    signatureEn: 'Pierces fog, exposes enemy resonance, and chains precision counters.',
    counters: DISCIPLINE_META.language_logic.beats,
    counteredBy: DISCIPLINE_META.language_logic.weakTo,
    preferredRangeM: [7, 17],
    accentHex: '#60a5fa',
    realFactAr: 'حقيقة علمية: الخوارزميات والمنطق البولياني يقللان الأخطاء في اتخاذ القرار.',
    realFactEn: 'Real Science: Structured algorithms and Boolean logic reduce decision ambiguity.',
    gameEffectAr: 'مؤثر خيالي: بصيرة كشف النمط تبرز لون درع المنافس المرئي تكتيكيًا.',
    gameEffectEn: 'Game Effect: Pattern ping highlights visible rival resonance tactically.',
  },
};

export interface CombatStrategySnapshot {
  readonly discipline: ScientificDiscipline;
  readonly playstyle: DisciplinePlaystyleSpec;
  readonly inCoverStealth: boolean;
  readonly flankingBonus: boolean;
  readonly powerMultiplier: number;
  readonly rangeMultiplier: number;
  readonly incomingMitigation: number;
  readonly activeComboAr: string | null;
  readonly activeComboEn: string | null;
  readonly counterBonusVsTarget: boolean;
  readonly tagsAr: readonly string[];
  readonly tagsEn: readonly string[];
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Computes bounded, fair aim-assist heading adjustment toward a visible rival.
 * Never locks across the whole map or overrides deliberate manual aiming away.
 */
export function computeAimAssistHeading(input: {
  playerX: number;
  playerZ: number;
  playerHeading: number;
  targetX: number;
  targetZ: number;
  strength: number; // 0..1
  maxRangeM?: number;
  maxConeRad?: number;
}): number {
  const s = Math.max(0, Math.min(1, Number.isFinite(input.strength) ? input.strength : 0));
  if (s <= 0.01) return input.playerHeading;
  const maxRange = input.maxRangeM ?? 22;
  const maxCone = input.maxConeRad ?? 0.52; // ~30 deg cone so manual aim always leads
  const dx = input.targetX - input.playerX;
  const dz = input.targetZ - input.playerZ;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.25 || dist > maxRange) return input.playerHeading;

  const desired = Math.atan2(dx, dz);
  const delta = normalizeAngle(desired - input.playerHeading);
  if (Math.abs(delta) > maxCone) return input.playerHeading;

  return normalizeAngle(input.playerHeading + delta * (0.28 + s * 0.52));
}

/**
 * Evaluates full live tactical state combining terrain, weather, crouching cover stealth,
 * rival flank angle, discipline counter matchup, and active deployed invention synergy.
 */
export function evaluateCombatStrategySnapshot(input: {
  x: number;
  y: number;
  z: number;
  weather: WeatherKind;
  discipline: ScientificDiscipline;
  crouching: boolean;
  nearCoverOverride?: boolean;
  activeInventionId?: string | null;
  targetDiscipline?: ScientificDiscipline | null;
  targetHeading?: number | null;
  playerHeading?: number;
}): CombatStrategySnapshot {
  const playstyle = DISCIPLINE_PLAYSTYLES[input.discipline];
  const env = evaluateEnvironmentModifiers({
    x: input.x,
    z: input.z,
    y: input.y,
    weather: input.weather,
    discipline: input.discipline,
    nearCoverOverride: input.nearCoverOverride,
  });

  const inCoverStealth = Boolean(input.crouching && env.nearCover);
  let incomingMitigation = env.incomingMitigation;
  let powerMultiplier = env.powerMultiplier;
  let rangeMultiplier = env.rangeMultiplier;
  const tagsAr = [...env.tagsAr];
  const tagsEn = [...env.tagsEn];

  if (inCoverStealth) {
    incomingMitigation = Math.min(0.32, incomingMitigation + 0.12);
    tagsAr.push('تمويه الساتر -12% ضرر');
    tagsEn.push('Stealth Cover -12% Hit');
  }

  // Surprise flank check: approaching from rear ~120° arc behind rival
  let flankingBonus = false;
  if (
    typeof input.targetHeading === 'number' &&
    typeof input.playerHeading === 'number'
  ) {
    const diff = Math.abs(normalizeAngle(input.playerHeading - input.targetHeading));
    if (diff < 1.05) {
      flankingBonus = true;
      powerMultiplier *= 1.14;
      tagsAr.push('مباغتة جانبية +14%');
      tagsEn.push('Flank Angle +14%');
    }
  }

  // Scientific counter matchup
  const counterBonusVsTarget = Boolean(
    input.targetDiscipline && playstyle.counters === input.targetDiscipline,
  );
  if (counterBonusVsTarget) {
    powerMultiplier *= 1.18;
    tagsAr.push('مضاد علمي +18%');
    tagsEn.push('Counter Matchup +18%');
  }

  // Invention + Discipline Synergy Combo
  let activeComboAr: string | null = null;
  let activeComboEn: string | null = null;
  if (input.activeInventionId) {
    const fx = getInventionDeployEffect(input.activeInventionId);
    if (fx) {
      if (input.activeInventionId === 'inv-solar-prism' && (input.discipline === 'optics' || input.discipline === 'language_logic')) {
        powerMultiplier *= 1.12;
        rangeMultiplier *= 1.1;
        activeComboAr = 'تكامل منشور الشمس: +12% طاقة و+10% مدى';
        activeComboEn = 'Solar Prism Combo: +12% Power & +10% Reach';
      } else if (input.activeInventionId === 'inv-tidal-gyro' && (input.discipline === 'electricity' || input.discipline === 'mechanics')) {
        powerMultiplier *= 1.12;
        activeComboAr = 'تكامل جيروسكوب المدّ: +12% دفع حركي وتوصيل';
        activeComboEn = 'Tidal Gyro Combo: +12% Surge & Conduct';
      }
    }
  }

  // Hard fairness cap so tactics always shine without runaway numbers
  powerMultiplier = Number(Math.min(1.65, powerMultiplier).toFixed(2));
  rangeMultiplier = Number(Math.min(1.45, rangeMultiplier).toFixed(2));
  incomingMitigation = Number(Math.min(0.35, incomingMitigation).toFixed(2));

  return {
    discipline: input.discipline,
    playstyle,
    inCoverStealth,
    flankingBonus,
    powerMultiplier,
    rangeMultiplier,
    incomingMitigation,
    activeComboAr,
    activeComboEn,
    counterBonusVsTarget,
    tagsAr,
    tagsEn,
  };
}

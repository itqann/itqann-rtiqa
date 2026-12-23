/**
 * Rtiqa World — In-World 3D Physics Rigs, Actively Deployable Inventions &
 * Live Tactical Counterplay Coaching Engine.
 *
 * Pure domain module (zero React / Three.js imports) designed as extensible
 * data-driven registries supporting thousands of future in-world experiments,
 * deployable gadgets, and adaptive combat tips.
 */

import {
  evaluateWorldEventModifier,
  getWorldEventById,
} from './dynamicPhenomenaAndInventionEngine';
import {
  DISCIPLINE_META,
  ScientificDiscipline,
} from './scientificCombatEngine';

// =========================================================================
// 1) IN-WORLD 3D INTERACTIVE PHYSICS RIGS (EXTENSIBLE REGISTRY)
// =========================================================================

export type InWorldRigKind = 'mirror_bench' | 'ohm_pylon' | 'lever_seesaw';

export interface InWorldRigDef {
  readonly id: string;
  readonly kind: InWorldRigKind;
  readonly discipline: ScientificDiscipline;
  readonly x: number;
  readonly z: number;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly promptAr: string;
  readonly promptEn: string;
  readonly unit: string;
  readonly minVal: number;
  readonly maxVal: number;
  readonly step: number;
  readonly defaultVal: number;
  readonly targetVal: number;
  readonly tolerance: number;
  readonly givenVoltage?: number; // for ohm_pylon
  readonly targetCurrent?: number; // for ohm_pylon
  readonly leftTorque?: number; // for lever_seesaw
  readonly rightArm?: number; // for lever_seesaw
  readonly rewardXp: number;
  readonly rewardShield: number;
}

export interface InWorldRigState {
  readonly rigId: string;
  readonly value: number;
  readonly calibrated: boolean;
  readonly overloaded: boolean;
  readonly computedDisplay: string;
  readonly readoutAr: string;
  readonly readoutEn: string;
  readonly beamAngleRad: number; // for mirror_bench 3D rotation
  readonly tiltRad: number; // for lever_seesaw 3D beam tilt
  readonly colorHex: number; // emerald when calibrated, amber overload, cyan tuning
}

const RIG_REGISTRY = new Map<string, InWorldRigDef>();

const CORE_RIGS: readonly InWorldRigDef[] = [
  {
    id: 'rig-mirror-plaza',
    kind: 'mirror_bench',
    discipline: 'optics',
    x: -7.5,
    z: 5.2,
    titleAr: 'منصة المرآة الضوئية الحية',
    titleEn: 'Live Optical Mirror Bench',
    promptAr: 'شعاع ساقط بزاوية 38° — أدِر المرآة لتنعكس نحو المستشعر!',
    promptEn: 'Incoming ray at 38° — rotate the 3D mirror to hit the sensor!',
    unit: '°',
    minVal: 10,
    maxVal: 75,
    step: 1,
    defaultVal: 20,
    targetVal: 38,
    tolerance: 3,
    rewardXp: 45,
    rewardShield: 22,
  },
  {
    id: 'rig-ohm-pylon',
    kind: 'ohm_pylon',
    discipline: 'electricity',
    x: 7.5,
    z: 5.2,
    titleAr: 'برج أوم الكهربائي الميداني',
    titleEn: 'Live Ohm Resistor Pylon',
    promptAr: 'البطارية 12V والهدف الآمن 3A — اضبط المقاومة (R = V/I).',
    promptEn: '12V source, safe lock at 3A — tune resistance (R = V/I).',
    unit: 'Ω',
    minVal: 1,
    maxVal: 12,
    step: 0.5,
    defaultVal: 2,
    targetVal: 4,
    tolerance: 0.5,
    givenVoltage: 12,
    targetCurrent: 3,
    rewardXp: 50,
    rewardShield: 26,
  },
  {
    id: 'rig-lever-bridge',
    kind: 'lever_seesaw',
    discipline: 'mechanics',
    x: 16.5,
    z: 4.0,
    titleAr: 'رافعة العزم والتوازن الميدانية',
    titleEn: 'Live Torque Fulcrum Lever',
    promptAr: 'العزم الأيسر 24 N·m والذراع اليمنى 3m — اضبط القوة اليمنى.',
    promptEn: 'Left torque 24 N·m, right arm 3m — balance right force.',
    unit: 'N',
    minVal: 2,
    maxVal: 16,
    step: 1,
    defaultVal: 4,
    targetVal: 8,
    tolerance: 0.5,
    leftTorque: 24,
    rightArm: 3,
    rewardXp: 48,
    rewardShield: 24,
  },
];

for (const rig of CORE_RIGS) RIG_REGISTRY.set(rig.id, rig);

export function registerInWorldRig(def: InWorldRigDef): void {
  RIG_REGISTRY.set(def.id, def);
}

export function getAllInWorldRigs(): InWorldRigDef[] {
  return Array.from(RIG_REGISTRY.values());
}

export function getInWorldRigById(rigId: string): InWorldRigDef | undefined {
  return RIG_REGISTRY.get(rigId);
}

export function evaluateRigState(rig: InWorldRigDef, rawValue: number): InWorldRigState {
  const value = Math.max(rig.minVal, Math.min(rig.maxVal, rawValue));
  const err = Math.abs(value - rig.targetVal);
  const calibrated = err <= rig.tolerance;

  if (rig.kind === 'ohm_pylon') {
    const V = rig.givenVoltage ?? 12;
    const targetI = rig.targetCurrent ?? 3;
    const current = Number((V / Math.max(0.5, value)).toFixed(2));
    const overloaded = current > targetI * 1.3;
    const colorHex = calibrated ? 0x10b981 : overloaded ? 0xf43f5e : 0x38bdf8;
    return {
      rigId: rig.id,
      value,
      calibrated,
      overloaded,
      computedDisplay: `${current}A`,
      readoutAr: calibrated
        ? `تيار متوازن (${current}A) — الدرع الكهربائي مشحون!`
        : overloaded
          ? `حمل زائد آمن (${current}A) — ارفع المقاومة!`
          : `التيار ${current}A (الهدف ${targetI}A) — اخفض المقاومة`,
      readoutEn: calibrated
        ? `Stable Lock (${current}A) — Electric Shield Charged!`
        : overloaded
          ? `Safe Overload (${current}A) — Raise Resistance!`
          : `Current ${current}A (Target ${targetI}A) — Lower Resistance`,
      beamAngleRad: 0,
      tiltRad: 0,
      colorHex,
    };
  }

  if (rig.kind === 'lever_seesaw') {
    const leftT = rig.leftTorque ?? 24;
    const arm = rig.rightArm ?? 3;
    const rightT = Number((value * arm).toFixed(1));
    const diff = (rightT - leftT) / Math.max(1, leftT);
    const tiltRad = diff === 0 ? 0 : Math.max(-0.34, Math.min(0.34, -diff * 0.48));
    const colorHex = calibrated ? 0x10b981 : 0xf59e0b;
    return {
      rigId: rig.id,
      value,
      calibrated,
      overloaded: false,
      computedDisplay: `${rightT} N·m`,
      readoutAr: calibrated
        ? `توازن مثالي (${rightT} N·m) — تم فتح طاقة الزخم!`
        : rightT > leftT
          ? `العزم الأيمن مرتفع (${rightT} مقابل ${leftT} N·m)`
          : `العزم الأيمن منخفض (${rightT} مقابل ${leftT} N·m)`,
      readoutEn: calibrated
        ? `Perfect Equilibrium (${rightT} N·m) — Momentum Charged!`
        : rightT > leftT
          ? `Right torque heavy (${rightT} vs ${leftT} N·m)`
          : `Right torque light (${rightT} vs ${leftT} N·m)`,
      beamAngleRad: 0,
      tiltRad,
      colorHex,
    };
  }

  // mirror_bench
  const beamAngleRad = (value * Math.PI) / 180;
  const colorHex = calibrated ? 0x10b981 : 0x38bdf8;
  return {
    rigId: rig.id,
    value,
    calibrated,
    overloaded: false,
    computedDisplay: `${value}°`,
    readoutAr: calibrated
      ? `انعكاس دقيق (${value}°) — أصاب الشعاع المستشعر!`
      : value > rig.targetVal
        ? `الشعاع منحرف بزاوية أوسع (${value}° > ${rig.targetVal}°)`
        : `الشعاع منحرف بزاوية أضيق (${value}° < ${rig.targetVal}°)`,
    readoutEn: calibrated
      ? `Exact Bounce (${value}°) — Beam Locked Sensor!`
      : value > rig.targetVal
        ? `Angle too wide (${value}° > ${rig.targetVal}°)`
        : `Angle too narrow (${value}° < ${rig.targetVal}°)`,
    beamAngleRad,
    tiltRad: 0,
    colorHex,
  };
}

// =========================================================================
// 2) ACTIVELY DEPLOYABLE INVENTIONS (REAL IN-WORLD COMBAT GADGETS)
// =========================================================================

export interface ActiveInventionEffect {
  readonly recipeId: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly icon: string;
  readonly focusCost: number;
  readonly cooldownSec: number;
  readonly shieldRestore: number;
  readonly focusRestore: number;
  readonly speedBoostSec: number;
  readonly radiusMeters: number;
  readonly colorHex: number;
  readonly calloutAr: string;
  readonly calloutEn: string;
}

const DEPLOY_EFFECT_REGISTRY = new Map<string, ActiveInventionEffect>();

const CORE_DEPLOY_EFFECTS: readonly ActiveInventionEffect[] = [
  {
    recipeId: 'inv-em-dynamo',
    nameAr: 'مولّد الحث الكهرومغناطيسي',
    nameEn: 'Faraday Induction Node',
    icon: '⚡',
    focusCost: 14,
    cooldownSec: 7,
    shieldRestore: 28,
    focusRestore: 6,
    speedBoostSec: 3.5,
    radiusMeters: 6.5,
    colorHex: 0xfacc15,
    calloutAr: 'نبضة فاراداي: +28 درع واندفاع!',
    calloutEn: 'Faraday Surge: +28 Shield & Speed!',
  },
  {
    recipeId: 'inv-solar-lens',
    nameAr: 'موجّه التركيز الهندسي',
    nameEn: 'Geometric Prism Relay',
    icon: '◈',
    focusCost: 16,
    cooldownSec: 6.5,
    shieldRestore: 14,
    focusRestore: 14,
    speedBoostSec: 2,
    radiusMeters: 9,
    colorHex: 0x38bdf8,
    calloutAr: 'انعكاس العدسة: كشف وتركيز طيفي!',
    calloutEn: 'Prism Relay: Optical Lock & Focus!',
  },
  {
    recipeId: 'inv-kinetic-arm',
    nameAr: 'مرتكز العزم الذكي',
    nameEn: 'Vector Fulcrum Anchor',
    icon: '⚙',
    focusCost: 12,
    cooldownSec: 6,
    shieldRestore: 20,
    focusRestore: 0,
    speedBoostSec: 4,
    radiusMeters: 6,
    colorHex: 0xfb923c,
    calloutAr: 'عزم الميكانيكا: درع + اندفاع حركي!',
    calloutEn: 'Torque Anchor: Guard + Dash Surge!',
  },
  {
    recipeId: 'inv-bio-oasis',
    nameAr: 'كبسولة الواحة المتعادلة',
    nameEn: 'Neutral Oasis Canopy',
    icon: '🌿',
    focusCost: 10,
    cooldownSec: 8,
    shieldRestore: 18,
    focusRestore: 32,
    speedBoostSec: 1.5,
    radiusMeters: 8,
    colorHex: 0x4ade80,
    calloutAr: 'واحة متعادلة: +32 تركيز وتهدئة!',
    calloutEn: 'Neutral Oasis: +32 Focus Recovery!',
  },
  {
    recipeId: 'inv-cipher-beacon',
    nameAr: 'منارة التشفير الطيفي',
    nameEn: 'Spectral Cipher Beacon',
    icon: '⌘',
    focusCost: 16,
    cooldownSec: 7.5,
    shieldRestore: 16,
    focusRestore: 16,
    speedBoostSec: 3,
    radiusMeters: 12,
    colorHex: 0xa78bfa,
    calloutAr: 'منارة التشفير: كشف المنافسين حولك!',
    calloutEn: 'Cipher Beacon: Area Scan Pulse!',
  },
  {
    recipeId: 'inv-coil-lever',
    nameAr: 'محرك الدوران الكهروميكانيكي',
    nameEn: 'Electro-Kinetic Servo',
    icon: '🔧',
    focusCost: 14,
    cooldownSec: 6.5,
    shieldRestore: 22,
    focusRestore: 12,
    speedBoostSec: 4.5,
    radiusMeters: 5.5,
    colorHex: 0x14b8a6,
    calloutAr: 'محرك رافق: استجابة وسرعة مضاعفة!',
    calloutEn: 'Servo Boost: Rapid Mobility!',
  },
];

for (const e of CORE_DEPLOY_EFFECTS) DEPLOY_EFFECT_REGISTRY.set(e.recipeId, e);

export function registerInventionDeployEffect(effect: ActiveInventionEffect): void {
  DEPLOY_EFFECT_REGISTRY.set(effect.recipeId, effect);
}

export function getInventionDeployEffect(recipeId: string): ActiveInventionEffect | undefined {
  return DEPLOY_EFFECT_REGISTRY.get(recipeId);
}

export function getAllInventionDeployEffects(): ActiveInventionEffect[] {
  return Array.from(DEPLOY_EFFECT_REGISTRY.values());
}

// =========================================================================
// 3) LIVE ON-THE-MOVE TACTICAL COUNTERPLAY COACH
// =========================================================================

export interface LiveCounterplayTip {
  readonly counterDiscipline: ScientificDiscipline;
  readonly playerHasAdvantage: boolean;
  readonly tipAr: string;
  readonly tipEn: string;
  readonly voiceAr: string;
  readonly voiceEn: string;
}

/**
 * Generates concise real-time tactical counterplay guidance based on the rival's
 * active discipline and the current symmetrical World Event — zero auto-play!
 */
export function getLiveCounterplayTip(
  playerDiscipline: ScientificDiscipline,
  rivalDiscipline: ScientificDiscipline,
  activeEventId: string,
): LiveCounterplayTip {
  const rivalMeta = DISCIPLINE_META[rivalDiscipline];
  const counterDiscipline = rivalMeta.weakTo;
  const counterMeta = DISCIPLINE_META[counterDiscipline];
  const ev = getWorldEventById(activeEventId);
  const playerEvMod = evaluateWorldEventModifier(ev, playerDiscipline);

  const playerHasAdvantage =
    DISCIPLINE_META[playerDiscipline].beats === rivalDiscipline || playerEvMod.powerMult > 1;

  if (DISCIPLINE_META[playerDiscipline].beats === rivalDiscipline) {
    return {
      counterDiscipline,
      playerHasAdvantage: true,
      tipAr: `تفوّق علمي! قدراتك تضاد «${rivalMeta.nameAr}» مباشرة`,
      tipEn: `Counter Advantage! You beat ${rivalMeta.nameEn}`,
      voiceAr: `أنت متفوق علميًا ضد ${rivalMeta.nameAr}`,
      voiceEn: `You have scientific advantage against ${rivalMeta.nameEn}`,
    };
  }

  return {
    counterDiscipline,
    playerHasAdvantage,
    tipAr: `مضاد «${rivalMeta.nameAr}»: بدّل إلى ${counterMeta.shortIcon} ${counterMeta.nameAr}`,
    tipEn: `Counter ${rivalMeta.nameEn}: switch to ${counterMeta.shortIcon} ${counterMeta.nameEn}`,
    voiceAr: `ضد ${rivalMeta.nameAr} استخدم ${counterMeta.nameAr}`,
    voiceEn: `Against ${rivalMeta.nameEn}, try ${counterMeta.nameEn}`,
  };
}

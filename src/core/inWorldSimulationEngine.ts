/**
 * Rtiqa World — In-World 3D Physics & Scientific Apparatus Rigs, Actively Deployable Inventions &
 * Live Tactical Counterplay Coaching Engine.
 *
 * Pure domain module (zero React / Three.js imports) designed as extensible
 * data-driven registries supporting building-integrated 3D apparatus labs,
 * seeded dynamic targets (anti-memorization), deployable gadgets, and adaptive combat tips.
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
// 1) IN-WORLD 3D INTERACTIVE SCIENTIFIC APPARATUS RIGS
// =========================================================================

export type InWorldRigKind =
  | 'mirror_bench'
  | 'ohm_pylon'
  | 'lever_seesaw'
  | 'acid_base_ph'
  | 'hospital_vitals'
  | 'farm_irrigation'
  | 'factory_turbine'
  | 'market_scale'
  | 'library_cipher'
  | 'lab_servo'
  | 'obs_telescope'
  | 'quantum_phase';

export interface InWorldRigDef {
  readonly id: string;
  readonly kind: InWorldRigKind;
  readonly discipline: ScientificDiscipline;
  readonly buildingId?: string;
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
  readonly leftTorque?: number; // for lever_seesaw & market_scale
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
  readonly beamAngleRad: number; // for mirror_bench, obs_telescope, cipher, turbine gauge rotation
  readonly tiltRad: number; // for lever_seesaw, market_scale, lab_servo tilt
  readonly colorHex: number; // emerald when calibrated, rose/amber warning, cyan tuning
}

const RIG_REGISTRY = new Map<string, InWorldRigDef>();

const CORE_RIGS: readonly InWorldRigDef[] = [
  // --- Outdoor Plaza & Eco-Park Rigs (preserved coordinates & baseline IDs) ---
  {
    id: 'rig-park-optic',
    kind: 'mirror_bench',
    discipline: 'optics',
    x: -4.2,
    z: 31.0,
    titleAr: 'منضدة الانعكاس الميدانية',
    titleEn: 'Field Optical Bounce Bench',
    promptAr: 'شعاع ساقط بزاوية 42° — اضبط المرآة لإصابة المستشعر!',
    promptEn: '42° incoming beam — angle the mirror to lock the sensor!',
    unit: '°',
    minVal: 10,
    maxVal: 75,
    step: 1,
    defaultVal: 22,
    targetVal: 42,
    tolerance: 3,
    rewardXp: 40,
    rewardShield: 20,
  },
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

  // --- Building-Integrated 3D Hands-On Workstations ---
  {
    id: 'rig-academy-ph',
    kind: 'acid_base_ph',
    discipline: 'chemistry',
    buildingId: 'academy-main',
    x: 3.8,
    z: -4.8,
    titleAr: 'منضدة المعايرة الكيميائية (الأكاديمية)',
    titleEn: 'Academy pH Titration Workbench',
    promptAr: 'المحلول حمضي عند pH 4.5 — أضف قطرات القاعدة لمعادلته إلى pH 7.0!',
    promptEn: 'Acidic bath at pH 4.5 — add base drops to neutralize safely to pH 7.0!',
    unit: 'قطرة',
    minVal: 0,
    maxVal: 10,
    step: 1,
    defaultVal: 1,
    targetVal: 5,
    tolerance: 0.5,
    rewardXp: 58,
    rewardShield: 28,
  },
  {
    id: 'rig-market-scale',
    kind: 'market_scale',
    discipline: 'math_geo',
    buildingId: 'market-souq',
    x: -11.5,
    z: 48.2,
    titleAr: 'ميزان التجارة والنسب (سوق العلم)',
    titleEn: 'Science Market Brass Balance Scale',
    promptAr: 'الكفة اليسرى 18 كجم موزعة على 3 وحدات — اضبط المعامل لموازنة الكفتين!',
    promptEn: 'Left pan carries 18 kg in 3 bundles — balance the right counterweight mass!',
    unit: 'كجم',
    minVal: 2,
    maxVal: 24,
    step: 1,
    defaultVal: 10,
    targetVal: 18,
    tolerance: 1,
    leftTorque: 18,
    rightArm: 1,
    rewardXp: 52,
    rewardShield: 22,
  },
  {
    id: 'rig-hospital-vitals',
    kind: 'hospital_vitals',
    discipline: 'biology',
    buildingId: 'hospital-clinic',
    x: -75.0,
    z: -26.8,
    titleAr: 'جهاز التشخيص والأكسجة الحيوية (المستشفى)',
    titleEn: 'Medical Clinic Bio-Oxygen & Pulse Rig',
    promptAr: 'المستكشف مرهق — اضبط تدفق الأكسجين الآمن (L/min) لاستعادة التوازن الحيوي!',
    promptEn: 'Tune safe clinic oxygen & hydration flow (L/min) to stabilize vitals!',
    unit: 'L/m',
    minVal: 2,
    maxVal: 14,
    step: 1,
    defaultVal: 3,
    targetVal: 8,
    tolerance: 1,
    rewardXp: 60,
    rewardShield: 32,
  },
  {
    id: 'rig-farm-irrigation',
    kind: 'farm_irrigation',
    discipline: 'biology',
    buildingId: 'farm-greenhouse',
    x: 92.8,
    z: -4.8,
    titleAr: 'صمام الري الذكي والكلوروفيل (المزرعة)',
    titleEn: 'Smart Greenhouse Hydroponic Irrigation Valve',
    promptAr: 'تربة المحاصيل تحتاج توازن رطوبة 65% — اضبط صمام التدفق الذكي!',
    promptEn: 'Crops thrive at 65% soil moisture balance — calibrate the drip valve!',
    unit: '%',
    minVal: 20,
    maxVal: 95,
    step: 5,
    defaultVal: 35,
    targetVal: 65,
    tolerance: 5,
    rewardXp: 56,
    rewardShield: 26,
  },
  {
    id: 'rig-factory-turbine',
    kind: 'factory_turbine',
    discipline: 'mechanics',
    buildingId: 'harbor-factory',
    x: -94.0,
    z: 35.0,
    titleAr: 'عنفة التوربين النظيف (المصنع البيئي)',
    titleEn: 'Eco-Factory Clean Hydro-Turbine Rig',
    promptAr: 'اضبط تردد دوران التوربين (RPM) على 60 Hz لتوليد طاقة نظيفة دون اهتزاز!',
    promptEn: 'Synchronize turbine speed to 60 Hz clean resonance without vibration!',
    unit: 'Hz',
    minVal: 20,
    maxVal: 100,
    step: 5,
    defaultVal: 35,
    targetVal: 60,
    tolerance: 5,
    rewardXp: 62,
    rewardShield: 28,
  },
  {
    id: 'rig-library-cipher',
    kind: 'library_cipher',
    discipline: 'language_logic',
    buildingId: 'lib-main',
    x: -37.2,
    z: -26.8,
    titleAr: 'أسطرلاب الجذور واللغات (المكتبة الكبرى)',
    titleEn: 'Grand Library Linguistic Root Astrolabe',
    promptAr: 'أدر حلقة الشيفرة حتى تتطابق مع الرقم المنطقي للجذر الثلاثي (المؤشر 7)!',
    promptEn: 'Rotate the triple-ring astrolabe to index 7 to decode the heritage scroll!',
    unit: 'مؤشر',
    minVal: 1,
    maxVal: 12,
    step: 1,
    defaultVal: 2,
    targetVal: 7,
    tolerance: 0.5,
    rewardXp: 54,
    rewardShield: 24,
  },
  {
    id: 'rig-lab-servo',
    kind: 'lab_servo',
    discipline: 'language_logic',
    buildingId: 'lab-hangar',
    x: 34.4,
    z: -43.0,
    titleAr: 'ذراع الروبوت المبرمجة (مختبر التكنولوجيا)',
    titleEn: 'Robotics Hangar Articulated Servo Calibrator',
    promptAr: 'توجيه ذراع التجميع يتطلب نبضة تحكم بزاوية 110° — برمج المؤشر بدقة!',
    promptEn: 'Assembly crane needs exact 110° PWM servo angle — calibrate controller!',
    unit: '°',
    minVal: 20,
    maxVal: 160,
    step: 10,
    defaultVal: 50,
    targetVal: 110,
    tolerance: 10,
    rewardXp: 64,
    rewardShield: 28,
  },
  {
    id: 'rig-energy-pylon',
    kind: 'ohm_pylon',
    discipline: 'electricity',
    buildingId: 'energy-core',
    x: 45.2,
    z: 36.2,
    titleAr: 'محوّل الطاقة الرئيسية (محطة الطاقة)',
    titleEn: 'Energy Core Main Transformer Rig',
    promptAr: 'الجهد 24V والتيار الآمن للشبكة 4A — احسب المقاومة (R = V/I).',
    promptEn: '24V bus with safe grid target 4A — calculate resistance (R = V/I).',
    unit: 'Ω',
    minVal: 1,
    maxVal: 14,
    step: 0.5,
    defaultVal: 2,
    targetVal: 6,
    tolerance: 0.5,
    givenVoltage: 24,
    targetCurrent: 4,
    rewardXp: 62,
    rewardShield: 30,
  },
  {
    id: 'rig-obs-telescope',
    kind: 'obs_telescope',
    discipline: 'optics',
    buildingId: 'obs-base',
    x: 1.8,
    z: -55.5,
    titleAr: 'مسدّد التلسكوب الفلكي (مرصد الجامعة)',
    titleEn: 'University Observatory Collimator Telescope',
    promptAr: 'اضبط زاوية ارتفاع التلسكوب إلى 54° لالتقاط إشارة النجم القطبي!',
    promptEn: 'Elevate telescope azimuth barrel to 54° to lock the Polar Beacon!',
    unit: '°',
    minVal: 15,
    maxVal: 84,
    step: 3,
    defaultVal: 24,
    targetVal: 54,
    tolerance: 3,
    rewardXp: 66,
    rewardShield: 30,
  },
  {
    id: 'rig-heritage-sundial',
    kind: 'mirror_bench',
    discipline: 'math_geo',
    buildingId: 'heritage-pavilion',
    x: 62.8,
    z: 60.2,
    titleAr: 'مزولة سبأ الشمسية التفاعلية (جناح الحضارات)',
    titleEn: 'Sabaean Solar Sundial Gnomon Bench',
    promptAr: 'ظل الظهيرة يشير إلى 35° — وجّه المجمع الشمسي لمطابقة المسلة!',
    promptEn: 'Midday shadow aligns at 35° — rotate the solar gnomon to match!',
    unit: '°',
    minVal: 10,
    maxVal: 75,
    step: 1,
    defaultVal: 18,
    targetVal: 35,
    tolerance: 3,
    rewardXp: 58,
    rewardShield: 26,
  },
  {
    id: 'rig-vault-quantum',
    kind: 'quantum_phase',
    discipline: 'magnetism',
    buildingId: 'secret-vault-lab',
    x: 84.0,
    z: -86.5,
    titleAr: 'رنان الحقل الكمي المخفي (المختبر السري)',
    titleEn: 'Hidden Vault Quantum Phase Resonator',
    promptAr: 'تردد الرنين المستقر 48 MHz — طابق الطور المغناطيسي لفتح الصمام الكمي!',
    promptEn: 'Harmonic lock at 48 MHz — align magnetic phase rings to open Quantum Valve!',
    unit: 'MHz',
    minVal: 12,
    maxVal: 84,
    step: 4,
    defaultVal: 20,
    targetVal: 48,
    tolerance: 4,
    rewardXp: 85,
    rewardShield: 40,
  },
  {
    id: 'rig-cave-crystal',
    kind: 'quantum_phase',
    discipline: 'optics',
    buildingId: 'cave-geology',
    x: -24.0,
    z: -86.2,
    titleAr: 'رنان البلورات والضوء (الكهف الجيولوجي)',
    titleEn: 'Crystal Cave Quartz Optical Resonator',
    promptAr: 'تردد الكوارتز الصافي 36 Hz — اضبط طور الرنين لفك خريطة الكهف!',
    promptEn: 'Pure quartz resonance sits at 36 Hz — tune the optical crystal ring!',
    unit: 'Hz',
    minVal: 12,
    maxVal: 72,
    step: 4,
    defaultVal: 16,
    targetVal: 36,
    tolerance: 4,
    rewardXp: 70,
    rewardShield: 34,
  },
];

for (const rig of CORE_RIGS) RIG_REGISTRY.set(rig.id, rig);

function seededUnit(seed: number, salt: number): number {
  let z = (Math.floor(seed) ^ Math.imul(salt + 1, 0x9e3779b9)) >>> 0;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
  return ((z ^ (z >>> 16)) >>> 0) / 4294967296;
}

/**
 * Generates deterministic world rigs parameterized by `seed` so learners and
 * challengers cannot memorize static answers across expeditions or server tests.
 */
export function createSeededRigsForWorld(seed: number): InWorldRigDef[] {
  const base = getAllInWorldRigs();
  if (!seed || seed <= 0) return base;
  return base.map((rig, idx) => applySeedToRig(rig, seed, idx));
}

function applySeedToRig(rig: InWorldRigDef, seed: number, salt: number): InWorldRigDef {
  const r = seededUnit(seed, salt + 17);
  const steps = Math.max(2, Math.floor((rig.maxVal - rig.minVal) / rig.step));
  // Keep target inside comfortable middle [25%..80%] of slider
  const chosenStep = Math.floor(steps * (0.25 + r * 0.55));
  const rawTarget = Number((rig.minVal + chosenStep * rig.step).toFixed(2));
  const targetVal = Math.min(rig.maxVal, Math.max(rig.minVal, rawTarget));
  const defaultVal =
    Math.abs(targetVal - rig.minVal) > rig.step * 2
      ? Number((rig.minVal + rig.step).toFixed(2))
      : Number((rig.maxVal - rig.step).toFixed(2));

  if (rig.kind === 'ohm_pylon') {
    const targetCurrent = 2 + Math.floor(r * 3); // 2, 3, or 4 A
    const givenVoltage = Number((targetVal * targetCurrent).toFixed(1));
    return {
      ...rig,
      targetVal,
      defaultVal,
      givenVoltage,
      targetCurrent,
      promptAr: `البطارية ${givenVoltage}V والهدف الآمن ${targetCurrent}A — اضبط المقاومة (R = V/I).`,
      promptEn: `${givenVoltage}V source, safe lock at ${targetCurrent}A — tune resistance (R = V/I).`,
    };
  }
  if (rig.kind === 'lever_seesaw' || rig.kind === 'market_scale') {
    const rightArm = rig.rightArm ?? 3;
    const leftTorque = Number((targetVal * rightArm).toFixed(1));
    return {
      ...rig,
      targetVal,
      defaultVal,
      leftTorque,
      promptAr: `العزم المرجعي ${leftTorque} والذراع ${rightArm} — اضبط القوة إلى ${targetVal} ${rig.unit}.`,
      promptEn: `Left load torque ${leftTorque} with arm ${rightArm} — balance to ${targetVal} ${rig.unit}.`,
    };
  }
  if (rig.kind === 'acid_base_ph') {
    const startPh = Number((7.0 - targetVal * 0.5).toFixed(1));
    return {
      ...rig,
      targetVal,
      defaultVal,
      promptAr: `المحلول عند pH ${startPh} — أضف ${targetVal} قطرات قاعدة للوصول إلى التعادل pH 7.0!`,
      promptEn: `Solution reads pH ${startPh} — add ${targetVal} base drops to neutralize at pH 7.0!`,
    };
  }

  return {
    ...rig,
    targetVal,
    defaultVal,
    promptAr: `${rig.titleAr} — اضبط القيمة الدقيقة إلى ${targetVal}${rig.unit} لتشغيل الجهاز!`,
    promptEn: `${rig.titleEn} — calibrate to exact target ${targetVal}${rig.unit} to power on!`,
  };
}

export function getSeededRigById(rigId: string, seed?: number): InWorldRigDef | undefined {
  const base = RIG_REGISTRY.get(rigId);
  if (!base) return undefined;
  if (!seed || seed <= 0) return base;
  const idx = getAllInWorldRigs().findIndex((r) => r.id === rigId);
  return applySeedToRig(base, seed, Math.max(0, idx));
}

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

  if (rig.kind === 'lever_seesaw' || rig.kind === 'market_scale') {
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
      computedDisplay: rig.kind === 'market_scale' ? `${rightT} kg` : `${rightT} N·m`,
      readoutAr: calibrated
        ? `توازن مثالي (${rightT}) — الجهاز جاهز ومفعّل!`
        : rightT > leftT
          ? `الكفة اليمنى أثقل (${rightT} مقابل ${leftT})`
          : `الكفة اليمنى أخف (${rightT} مقابل ${leftT})`,
      readoutEn: calibrated
        ? `Perfect Equilibrium (${rightT}) — Mechanism Charged!`
        : rightT > leftT
          ? `Right side heavy (${rightT} vs ${leftT})`
          : `Right side light (${rightT} vs ${leftT})`,
      beamAngleRad: 0,
      tiltRad,
      colorHex,
    };
  }

  if (rig.kind === 'acid_base_ph') {
    const currentPh = Number((7.0 + (value - rig.targetVal) * 0.5).toFixed(1));
    const overloaded = Math.abs(currentPh - 7.0) >= 2.0;
    const colorHex = calibrated ? 0x10b981 : currentPh < 7 ? 0xf43f5e : 0x6366f1;
    return {
      rigId: rig.id,
      value,
      calibrated,
      overloaded,
      computedDisplay: `pH ${currentPh}`,
      readoutAr: calibrated
        ? `تعادل كيميائي آمن (pH 7.0) — تم تنقية التفاعل!`
        : currentPh < 7
          ? `الوسط ما زال حمضيًا (pH ${currentPh}) — أضف قطرات`
          : `تحوّل لوسط قاعدي (pH ${currentPh}) — قلل القطرات`,
      readoutEn: calibrated
        ? `Neutral Balance (pH 7.0) — Reaction Stabilized!`
        : currentPh < 7
          ? `Still acidic (pH ${currentPh}) — add drops`
          : `Alkaline excess (pH ${currentPh}) — reduce drops`,
      beamAngleRad: 0,
      tiltRad: Math.max(-0.3, Math.min(0.3, (value - rig.targetVal) * 0.06)),
      colorHex,
    };
  }

  if (rig.kind === 'hospital_vitals') {
    const spo2 = Math.round(98 - Math.min(18, Math.abs(value - rig.targetVal) * 2.5));
    const overloaded = value > rig.targetVal + 2;
    const colorHex = calibrated ? 0x10b981 : overloaded ? 0xf43f5e : 0xec4899;
    return {
      rigId: rig.id,
      value,
      calibrated,
      overloaded,
      computedDisplay: `${spo2}% O₂`,
      readoutAr: calibrated
        ? `مؤشر حيوي مثالي (${spo2}% أكسجة) — تعافٍ كامل!`
        : `الأكسجة ${spo2}% — اضبط التدفق نحو ${rig.targetVal} ${rig.unit}`,
      readoutEn: calibrated
        ? `Optimal Vitals (${spo2}% SpO₂) — Safe Recovery Locked!`
        : `Oxygenation ${spo2}% — tune toward ${rig.targetVal} ${rig.unit}`,
      beamAngleRad: ((spo2 - 80) / 20) * Math.PI * 0.6,
      tiltRad: 0,
      colorHex,
    };
  }

  if (rig.kind === 'farm_irrigation') {
    const overloaded = value > rig.targetVal + 15;
    const colorHex = calibrated ? 0x10b981 : overloaded ? 0x3b82f6 : 0xf59e0b;
    return {
      rigId: rig.id,
      value,
      calibrated,
      overloaded,
      computedDisplay: `${value}%`,
      readoutAr: calibrated
        ? `رطوبة مثالية (${value}%) — البناء الضوئي في ذروته!`
        : value > rig.targetVal
          ? `تشبّع مائي زائد (${value}%) — خفف الصمام`
          : `جفاف نسبي (${value}%) — ارفع تدفق الري`,
      readoutEn: calibrated
        ? `Ideal Soil Hydration (${value}%) — Crops Flourishing!`
        : value > rig.targetVal
          ? `Excess moisture (${value}%) — reduce valve`
          : `Low hydration (${value}%) — open irrigation`,
      beamAngleRad: (value / 100) * Math.PI,
      tiltRad: 0,
      colorHex,
    };
  }

  if (rig.kind === 'factory_turbine') {
    const overloaded = value > rig.targetVal + 15;
    const colorHex = calibrated ? 0x10b981 : overloaded ? 0xf43f5e : 0x0ea5e9;
    return {
      rigId: rig.id,
      value,
      calibrated,
      overloaded,
      computedDisplay: `${value} Hz`,
      readoutAr: calibrated
        ? `تزامن التوربين (${value} Hz) — توليد نظيف بلا ضوضاء!`
        : overloaded
          ? `سرعة فائقة (${value} Hz) — خفّف التردد لحماية التوربين`
          : `تردد منخفض (${value} Hz) — ارفع الدوران نحو ${rig.targetVal} Hz`,
      readoutEn: calibrated
        ? `Turbine Synchronized (${value} Hz) — Zero-Loss Clean Power!`
        : overloaded
          ? `Overspeed (${value} Hz) — lower frequency cleanly`
          : `Under-speed (${value} Hz) — spin up toward ${rig.targetVal} Hz`,
      beamAngleRad: (value / 100) * Math.PI * 1.6,
      tiltRad: 0,
      colorHex,
    };
  }

  if (rig.kind === 'library_cipher') {
    const beamAngleRad = ((value - 1) / Math.max(1, rig.maxVal - 1)) * Math.PI * 2;
    const colorHex = calibrated ? 0x10b981 : 0xd97706;
    return {
      rigId: rig.id,
      value,
      calibrated,
      overloaded: false,
      computedDisplay: `#${value}`,
      readoutAr: calibrated
        ? `تطابق حلقة الجذر (#${value}) — فُكّت المخطوطة المعرفية!`
        : `المؤشر الحالي #${value} — حرّك الحلقة نحو #${rig.targetVal}`,
      readoutEn: calibrated
        ? `Astrolabe Cipher Matched (#${value}) — Codex Unlocked!`
        : `Ring at #${value} — rotate toward #${rig.targetVal}`,
      beamAngleRad,
      tiltRad: 0,
      colorHex,
    };
  }

  if (rig.kind === 'lab_servo') {
    const beamAngleRad = ((value - 90) * Math.PI) / 180;
    const colorHex = calibrated ? 0x10b981 : 0x06b6d4;
    return {
      rigId: rig.id,
      value,
      calibrated,
      overloaded: false,
      computedDisplay: `${value}° PWM`,
      readoutAr: calibrated
        ? `تموضع الذراع الروبوتية (${value}°) — المعايرة البرمجية ناجحة!`
        : `الزاوية ${value}° — برمج الذراع إلى ${rig.targetVal}°`,
      readoutEn: calibrated
        ? `Robotic Arm Locked (${value}°) — Precision Kinematics!`
        : `Servo at ${value}° — command toward ${rig.targetVal}°`,
      beamAngleRad,
      tiltRad: beamAngleRad * 0.5,
      colorHex,
    };
  }

  if (rig.kind === 'obs_telescope') {
    const beamAngleRad = (value * Math.PI) / 180;
    const colorHex = calibrated ? 0x10b981 : 0x8b5cf6;
    return {
      rigId: rig.id,
      value,
      calibrated,
      overloaded: false,
      computedDisplay: `${value}° Alt`,
      readoutAr: calibrated
        ? `رصد فلكي واضح (${value}°) — تم قفل إشارة النجم!`
        : `الزاوية ${value}° — وجّه التلسكوب نحو ${rig.targetVal}°`,
      readoutEn: calibrated
        ? `Celestial Lock (${value}°) — Star Signal Acquired!`
        : `Azimuth ${value}° — aim toward ${rig.targetVal}°`,
      beamAngleRad,
      tiltRad: beamAngleRad - Math.PI * 0.25,
      colorHex,
    };
  }

  if (rig.kind === 'quantum_phase') {
    const beamAngleRad = (value / rig.maxVal) * Math.PI * 2;
    const colorHex = calibrated ? 0x10b981 : 0xa855f7;
    return {
      rigId: rig.id,
      value,
      calibrated,
      overloaded: false,
      computedDisplay: `${value} MHz`,
      readoutAr: calibrated
        ? `تطابق كمي (${value} MHz) — تم تفعيل بوابة المختبر السري!`
        : `الطور ${value} MHz — اضبط الرنين نحو ${rig.targetVal} MHz`,
      readoutEn: calibrated
        ? `Quantum Phase Locked (${value} MHz) — Vault Core Active!`
        : `Phase ${value} MHz — harmonize toward ${rig.targetVal} MHz`,
      beamAngleRad,
      tiltRad: 0,
      colorHex,
    };
  }

  // mirror_bench (default)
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

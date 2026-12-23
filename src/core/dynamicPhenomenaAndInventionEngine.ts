/**
 * Rtiqa World — Dynamic Phenomena, Applied Physics Control, Safe Invention Synthesis,
 * Regional Ecology & 4-Tier Cognitive Mastery Engine.
 *
 * Pure domain module (zero React / Three.js imports) engineered as extensible
 * data-driven registries supporting thousands of future lessons, tools, regions,
 * dynamic events, and unseen transfer scenarios.
 */

import { ScientificDiscipline } from './scientificCombatEngine';

// =========================================================================
// 1) SYMMETRICAL DYNAMIC WORLD EVENTS (EXTENSIBLE REGISTRY)
// =========================================================================

export type WorldEventId =
  | 'solar_flare'
  | 'ion_rain'
  | 'prism_aurora'
  | 'magnetic_tide'
  | 'breeze_front';

export interface WorldEventDef {
  readonly id: WorldEventId | string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly icon: string;
  readonly descriptionAr: string;
  readonly descriptionEn: string;
  readonly boostedDisciplines: readonly ScientificDiscipline[];
  readonly dampenedDisciplines: readonly ScientificDiscipline[];
  readonly powerBonusRatio: number; // symmetrical for all players
  readonly rangeBonusRatio: number;
  readonly hazardHintAr: string;
  readonly hazardHintEn: string;
  readonly skyTintHex: number;
  readonly beaconTintHex: number;
}

const WORLD_EVENT_REGISTRY = new Map<string, WorldEventDef>();

const CORE_WORLD_EVENTS: readonly WorldEventDef[] = [
  {
    id: 'prism_aurora',
    nameAr: 'شفق منشوري',
    nameEn: 'Prism Aurora',
    icon: '🌈',
    descriptionAr: 'تشتّت ضوئي علوي يرفع مدى البصريات والهندسة ويضيء سماء رتقاء.',
    descriptionEn: 'Upper-atmosphere refraction expands Optics & Geometry reach evenly for all players.',
    boostedDisciplines: ['optics', 'math_geo'],
    dampenedDisciplines: ['language_logic'],
    powerBonusRatio: 0.14,
    rangeBonusRatio: 0.2,
    hazardHintAr: 'استخدم المرتفعات والانعكاس الموشوري، أو احتمِ بالساتر المعماري.',
    hazardHintEn: 'Leverage elevated sightlines and angled mirrors, or hug building cover.',
    skyTintHex: 0x3b82a8,
    beaconTintHex: 0x38bdf8,
  },
  {
    id: 'ion_rain',
    nameAr: 'مطر أيوني موصل',
    nameEn: 'Ionizing Rain',
    icon: '⛈',
    descriptionAr: 'الأمطار تعزّز توصيل الكهرباء وانتعاش الأحياء وتخفف المحاليل المكشوفة.',
    descriptionEn: 'Conductive droplets amplify Electricity & Biology bloom while diluting exposed mists.',
    boostedDisciplines: ['electricity', 'biology'],
    dampenedDisciplines: ['chemistry'],
    powerBonusRatio: 0.16,
    rangeBonusRatio: 0.12,
    hazardHintAr: 'ابتعد عن البرك إن كنت تواجه منافسًا كهربائيًا، وفعّل درع القبة الهندسية.',
    hazardHintEn: 'Avoid river pools versus Electric casters; deploy Vector Domes.',
    skyTintHex: 0x2c4b66,
    beaconTintHex: 0xfacc15,
  },
  {
    id: 'magnetic_tide',
    nameAr: 'مدّ مغناطيسي',
    nameEn: 'Magnetic Tide',
    icon: '🧲',
    descriptionAr: 'نبض قطبي يعزز مجالات الجذب والتنافر ويزيد سرعة المناورة المعدنية.',
    descriptionEn: 'Geomagnetic flux boosts Magnetism repulsion/pull control and metallic gadgets.',
    boostedDisciplines: ['magnetism', 'mechanics'],
    dampenedDisciplines: ['optics'],
    powerBonusRatio: 0.15,
    rangeBonusRatio: 0.15,
    hazardHintAr: 'استغل التيار الكهربائي المضاد لكسر السيطرة المغناطيسية.',
    hazardHintEn: 'Counter Magnetic Tide control with grounded Electric shields.',
    skyTintHex: 0x453b6e,
    beaconTintHex: 0xa78bfa,
  },
  {
    id: 'solar_flare',
    nameAr: 'سطوع شمسي متوازن',
    nameEn: 'Solar Surge',
    icon: '☀',
    descriptionAr: 'إشعاع شمسي صافٍ يشحن الدروع الرياضية والألواح الميدانية للجميع.',
    descriptionEn: 'Clear solar peak charges Math barriers, solar packs, and Chemistry reactions equally.',
    boostedDisciplines: ['math_geo', 'chemistry'],
    dampenedDisciplines: ['biology'],
    powerBonusRatio: 0.14,
    rangeBonusRatio: 0.1,
    hazardHintAr: 'ركّز على التوازن الكيميائي الآمن وبناء القباب الدفاعية السريعة.',
    hazardHintEn: 'Prioritize pH balancing and rapid Vector Dome reinforcement.',
    skyTintHex: 0x617f91,
    beaconTintHex: 0xf59e0b,
  },
  {
    id: 'breeze_front',
    nameAr: 'جبهة نسيم نشطة',
    nameEn: 'Active Breeze Front',
    icon: '🌬',
    descriptionAr: 'رياح متزنة ترفع زخم الميكانيكا والمراوغة وتزيد تشفير الضباب الخفيف.',
    descriptionEn: 'Crosswinds amplify Mechanical momentum, dodge bursts, and Cipher tactics.',
    boostedDisciplines: ['mechanics', 'language_logic'],
    dampenedDisciplines: ['chemistry'],
    powerBonusRatio: 0.15,
    rangeBonusRatio: 0.14,
    hazardHintAr: 'استخدم الاندفاع الميكانيكي [C] والمقذوفات الموجهة مع اتجاه الرياح.',
    hazardHintEn: 'Chain kinetic dodges [C] and angled strikes moving downwind.',
    skyTintHex: 0x3b767c,
    beaconTintHex: 0x2dd4bf,
  },
];

for (const ev of CORE_WORLD_EVENTS) WORLD_EVENT_REGISTRY.set(ev.id, ev);

export function registerWorldEvent(event: WorldEventDef): void {
  WORLD_EVENT_REGISTRY.set(event.id, event);
}

export function getAllWorldEvents(): WorldEventDef[] {
  return Array.from(WORLD_EVENT_REGISTRY.values());
}

export function getWorldEventById(id: string): WorldEventDef {
  return WORLD_EVENT_REGISTRY.get(id) ?? CORE_WORLD_EVENTS[0];
}

export function selectActiveWorldEvent(timeSliceIndex: number): WorldEventDef {
  const all = getAllWorldEvents();
  const idx = Math.abs(Math.floor(timeSliceIndex)) % all.length;
  return all[idx];
}

export function evaluateWorldEventModifier(
  event: WorldEventDef,
  discipline: ScientificDiscipline,
): { powerMult: number; rangeMult: number; tagAr: string; tagEn: string } {
  if (event.boostedDisciplines.includes(discipline)) {
    return {
      powerMult: Number((1 + event.powerBonusRatio).toFixed(2)),
      rangeMult: Number((1 + event.rangeBonusRatio).toFixed(2)),
      tagAr: `${event.icon} ${event.nameAr} (+${Math.round(event.powerBonusRatio * 100)}%)`,
      tagEn: `${event.icon} ${event.nameEn} (+${Math.round(event.powerBonusRatio * 100)}%)`,
    };
  }
  if (event.dampenedDisciplines.includes(discipline)) {
    return {
      powerMult: 0.93,
      rangeMult: 0.92,
      tagAr: `${event.icon} مقاومة ${event.nameAr} (-7%)`,
      tagEn: `${event.icon} ${event.nameEn} Drift (-7%)`,
    };
  }
  return {
    powerMult: 1,
    rangeMult: 1,
    tagAr: `${event.icon} ${event.nameAr} (متوازن)`,
    tagEn: `${event.icon} ${event.nameEn} (Neutral)`,
  };
}

// =========================================================================
// 2) DISTINCT SCIENTIFIC REGIONS & ECOLOGY
// =========================================================================

export interface DynamicRegionDef {
  readonly id: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly specialtyDiscipline: ScientificDiscipline;
  readonly icon: string;
  readonly xMin: number;
  readonly xMax: number;
  readonly zMin: number;
  readonly zMax: number;
  readonly resourceAr: string;
  readonly resourceEn: string;
  readonly tacticAr: string;
  readonly tacticEn: string;
}

const REGION_REGISTRY = new Map<string, DynamicRegionDef>();

const CORE_REGIONS: readonly DynamicRegionDef[] = [
  {
    id: 'academy_plaza',
    nameAr: 'ساحة الأكاديمية الكبرى',
    nameEn: 'Grand Academy Plaza',
    specialtyDiscipline: 'language_logic',
    icon: '🏛',
    xMin: -22,
    xMax: 22,
    zMin: -20,
    zMax: 7.9,
    resourceAr: 'مخطوطات البصيرة ومفاتيح المنطق',
    resourceEn: 'Insight Codices & Logic Keys',
    tacticAr: 'أعمدة وممرات آمنة للتخطيط وكشف نقاط الضعف.',
    tacticEn: 'Pillars and open sightlines favor Cipher & tactical setup.',
  },
  {
    id: 'river_basin',
    nameAr: 'حوض النهر الموصّل',
    nameEn: 'Conductive River Basin',
    specialtyDiscipline: 'electricity',
    icon: '🌊',
    xMin: -90,
    xMax: 90,
    zMin: 8,
    zMax: 21,
    resourceAr: 'خلايا طاقة مائية ومرشحات طبيعية',
    resourceEn: 'Hydro Cells & Natural Filters',
    tacticAr: 'الماء يعزز الكهرباء والانتشار الكيميائي ويبطئ الاندفاع.',
    tacticEn: 'Water boosts Electric arcs & safe mist spread while slowing sprints.',
  },
  {
    id: 'observatory_ridge',
    nameAr: 'هضبة المرصد الفلكي',
    nameEn: 'Observatory Ridge',
    specialtyDiscipline: 'optics',
    icon: '🔭',
    xMin: -28,
    xMax: 28,
    zMin: -92,
    zMax: -40,
    resourceAr: 'موشورات طيفية وإحداثيات نجمية',
    resourceEn: 'Spectral Prisms & Star Charts',
    tacticAr: 'الارتفاع يمنح مدى بصريًا وهندسيًا متفوقًا عبر المدينة.',
    tacticEn: 'High elevation grants extended Optics & Geometry reach.',
  },
  {
    id: 'robotics_sector',
    nameAr: 'مجمع الروبوتات والميكانيكا',
    nameEn: 'Robotics & Mechanics Sector',
    specialtyDiscipline: 'mechanics',
    icon: '⚙',
    xMin: 18,
    xMax: 88,
    zMin: -66,
    zMax: -10,
    resourceAr: 'تروس دقيقة ونوى مغناطيسية متزنة',
    resourceEn: 'Precision Gears & Magnetic Cores',
    tacticAr: 'مناطق مثالية لاختبار الروافع والطائرات الموجهة والاندفاع.',
    tacticEn: 'Ideal arena for lever impulses, drones, and kinetic cover plays.',
  },
  {
    id: 'eco_biosphere',
    nameAr: 'الحديقة البيئية والواحة',
    nameEn: 'Eco-Biosphere Oasis',
    specialtyDiscipline: 'biology',
    icon: '🌿',
    xMin: -88,
    xMax: -16,
    zMin: 22,
    zMax: 84,
    resourceAr: 'مرشحات حيوية وبذور توازن بيئي',
    resourceEn: 'Bio Filters & Ecological Seeds',
    tacticAr: 'تجدد التركيز بسرعة وتساعد على تعافي الفريق بالتكافل.',
    tacticEn: 'Accelerates calm Focus recovery and squad synergy shields.',
  },
  {
    id: 'energy_foundry',
    nameAr: 'قطاع الكيمياء والطاقة الآمنة',
    nameEn: 'Safe Chemistry & Energy Foundry',
    specialtyDiscipline: 'chemistry',
    icon: '⚗',
    xMin: 18,
    xMax: 88,
    zMin: 22,
    zMax: 84,
    resourceAr: 'كبسولات تعادل (pH) وبطاريات شمسية',
    resourceEn: 'pH Buffer Caps & Solar Cells',
    tacticAr: 'تفاعلات تعادل آمنة لكسر القباب الهندسية وتقوية الدرع.',
    tacticEn: 'Safe neutralizers excel against rigid barriers & shield arrays.',
  },
];

for (const r of CORE_REGIONS) REGION_REGISTRY.set(r.id, r);

export function registerDynamicRegion(region: DynamicRegionDef): void {
  REGION_REGISTRY.set(region.id, region);
}

export function getAllDynamicRegions(): DynamicRegionDef[] {
  return Array.from(REGION_REGISTRY.values());
}

export function getDynamicRegionAt(x: number, z: number): DynamicRegionDef {
  for (const r of REGION_REGISTRY.values()) {
    if (x >= r.xMin && x <= r.xMax && z >= r.zMin && z <= r.zMax) {
      return r;
    }
  }
  return CORE_REGIONS[0];
}

// =========================================================================
// 3) APPLIED TOOL CONTROL PHYSICS (REAL CONTROL, NOT TRIVIA!)
// =========================================================================

export type ControlChallengeKind =
  | 'prism_mirror_angle'
  | 'circuit_resistor_tuning'
  | 'lever_fulcrum_balance';

export interface ControlChallengeScenario {
  readonly id: string;
  readonly kind: ControlChallengeKind;
  readonly seed: number;
  readonly discipline: ScientificDiscipline;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly briefAr: string;
  readonly briefEn: string;
  readonly targetValue: number; // Exact physical target hidden conceptually behind formula
  readonly tolerance: number;
  readonly unit: string;
  readonly minInput: number;
  readonly maxInput: number;
  readonly step: number;
  readonly parameterLabelAr: string;
  readonly parameterLabelEn: string;
  readonly formulaHintAr: string;
  readonly formulaHintEn: string;
  // Scenario givens (randomized per seed so memorization fails!)
  readonly givenA: number;
  readonly givenB: number;
}

export interface ControlEvaluationResult {
  readonly success: boolean;
  readonly accuracyRatio: number; // 0..1
  readonly computedOutput: number;
  readonly targetOutput: number;
  readonly overloaded: boolean;
  readonly shieldCharge: number;
  readonly tacticalEffectAr: string;
  readonly tacticalEffectEn: string;
  readonly explanationAr: string;
  readonly explanationEn: string;
}

/**
 * Generates an unseen, parameterized physical-control encounter.
 * Moving real dials/sliders controls beam angle, circuit resistance, or lever balance!
 */
export function generateAppliedControlScenario(
  kind: ControlChallengeKind,
  seed: number,
): ControlChallengeScenario {
  const s = Math.abs(Math.floor(seed)) || 1;
  if (kind === 'prism_mirror_angle') {
    const incident = 24 + (s % 7) * 6; // 24..60 deg
    return {
      id: `ctrl-prism-${s}`,
      kind,
      seed: s,
      discipline: 'optics',
      titleAr: 'توجيه المرآة العاكسة بالزاوية',
      titleEn: 'Mirror Reflection Aim Control',
      briefAr: `يسقط شعاع ليزر آمن بزاوية ${incident}° مع العمود المقام. اضبط زاوية المرآة للالتفاف حول الساتر وإصابة المستشعر!`,
      briefEn: `A safe light beam arrives at ${incident}° to the normal. Adjust the reflection angle to strike the sensor around cover!`,
      targetValue: incident,
      tolerance: 4,
      unit: '°',
      minInput: 10,
      maxInput: 80,
      step: 1,
      parameterLabelAr: 'زاوية الانعكاس',
      parameterLabelEn: 'Reflection Angle',
      formulaHintAr: 'قانون الانعكاس: θ_out = θ_in',
      formulaHintEn: 'Law of Reflection: θ_out = θ_in',
      givenA: incident,
      givenB: 0,
    };
  }
  if (kind === 'circuit_resistor_tuning') {
    const targetCurrent = 2 + (s % 4); // 2..5 A
    const resistance = 4 + (s % 5) * 2; // 4..12 Ohm
    const voltage = targetCurrent * resistance;
    return {
      id: `ctrl-ohm-${s}`,
      kind,
      seed: s,
      discipline: 'electricity',
      titleAr: 'موالفة المقاومة لتشغيل الدرع دون حمل زائد',
      titleEn: 'Safe Resistor Shield Calibration',
      briefAr: `البطارية توفّر ${voltage}V والدرع يعمل بأمان عند تيار ${targetCurrent}A فقط. اضبط المقاومة (R = V / I)!`,
      briefEn: `Battery supplies ${voltage}V; shield locks safely at ${targetCurrent}A. Tune resistance (R = V / I)!`,
      targetValue: resistance,
      tolerance: 1,
      unit: 'Ω',
      minInput: 2,
      maxInput: 20,
      step: 1,
      parameterLabelAr: 'المقاومة (Ω)',
      parameterLabelEn: 'Resistance (Ω)',
      formulaHintAr: 'قانون أوم: I = V / R (القيمة الصغيرة جدًا تسبب حملًا زائدًا!)',
      formulaHintEn: "Ohm's Law: I = V / R (too low causes overload!)",
      givenA: voltage,
      givenB: targetCurrent,
    };
  }
  // lever_fulcrum_balance
  const leftForce = 4 + (s % 5) * 2; // 4..12 N
  const leftArm = 2 + (s % 3); // 2..4 m
  const rightArm = 2 + ((s + 1) % 3); // 2..4 m
  const neededForce = Math.round((leftForce * leftArm) / rightArm);
  return {
    id: `ctrl-lever-${s}`,
    kind,
    seed: s,
    discipline: 'mechanics',
    titleAr: 'موازنة الرافعة الميكانيكية (العزم)',
    titleEn: 'Fulcrum Torque Equilibrium',
    briefAr: `على اليسار ثقل ${leftForce}N على بُعد ${leftArm}m. اضبط القوة اليمنى على بُعد ${rightArm}m لرفع الحاجز بتوازن!`,
    briefEn: `Left load is ${leftForce}N at ${leftArm}m. Set right force at ${rightArm}m to balance and lift the gate!`,
    targetValue: neededForce,
    tolerance: 1,
    unit: 'N',
    minInput: 2,
    maxInput: 28,
    step: 1,
    parameterLabelAr: 'القوة اليمنى (N)',
    parameterLabelEn: 'Right Force (N)',
    formulaHintAr: 'توازن العزم: F₁ × d₁ = F₂ × d₂',
    formulaHintEn: 'Torque balance: F₁ × d₁ = F₂ × d₂',
    givenA: leftForce * leftArm,
    givenB: rightArm,
  };
}

export function evaluateAppliedControl(
  scenario: ControlChallengeScenario,
  playerInputValue: number,
): ControlEvaluationResult {
  const err = Math.abs(playerInputValue - scenario.targetValue);
  const success = err <= scenario.tolerance;
  const maxErr = Math.max(scenario.tolerance * 5, (scenario.maxInput - scenario.minInput) * 0.4);
  const accuracyRatio = Number(Math.max(0, 1 - err / Math.max(1, maxErr)).toFixed(2));

  if (scenario.kind === 'circuit_resistor_tuning') {
    const computedCurrent = Number((scenario.givenA / Math.max(0.5, playerInputValue)).toFixed(2));
    const overloaded = computedCurrent > scenario.givenB * 1.35;
    return {
      success,
      accuracyRatio,
      computedOutput: computedCurrent,
      targetOutput: scenario.givenB,
      overloaded,
      shieldCharge: success ? 28 : 0,
      tacticalEffectAr: success
        ? 'تم ضبط التيار بدقة — درع كهربائي مستقر (+28)!'
        : overloaded
          ? 'تحذير حمل زائد آمن! ارفع المقاومة لخفض شدة التيار.'
          : 'التيار أقل من اللازم لتنشيط الدرع — اخفض المقاومة قليلًا.',
      tacticalEffectEn: success
        ? 'Exact current lock — Electric Barrier charged (+28)!'
        : overloaded
          ? 'Safe overload trip! Increase resistance to lower current.'
          : 'Current too weak to lock shield — decrease resistance slightly.',
      explanationAr: `I = ${scenario.givenA}V / ${playerInputValue}Ω = ${computedCurrent}A (المطلوب ${scenario.givenB}A)`,
      explanationEn: `I = ${scenario.givenA}V / ${playerInputValue}Ω = ${computedCurrent}A (Target ${scenario.givenB}A)`,
    };
  }

  if (scenario.kind === 'lever_fulcrum_balance') {
    const rightTorque = Number((playerInputValue * scenario.givenB).toFixed(1));
    return {
      success,
      accuracyRatio,
      computedOutput: rightTorque,
      targetOutput: scenario.givenA,
      overloaded: false,
      shieldCharge: success ? 24 : 0,
      tacticalEffectAr: success
        ? 'توازن مثالي! ارتفع الحاجز الميكانيكي وشُحن الزخم (+24).'
        : rightTorque > scenario.givenA
          ? 'العزم الأيمن أكبر من اللازم — خفّض القوة.'
          : 'العزم الأيمن أقل من المطلوب — زِد القوة ليتوازن الذراعان.',
      tacticalEffectEn: success
        ? 'Perfect equilibrium! Barrier lifted & momentum charged (+24).'
        : rightTorque > scenario.givenA
          ? 'Right torque too high — reduce applied force.'
          : 'Right torque too low — add force to balance arms.',
      explanationAr: `العزم الأيمن = ${rightTorque} N·m مقابل ${scenario.givenA} N·m`,
      explanationEn: `Right torque = ${rightTorque} N·m vs ${scenario.givenA} N·m`,
    };
  }

  // prism_mirror_angle
  return {
    success,
    accuracyRatio,
    computedOutput: playerInputValue,
    targetOutput: scenario.targetValue,
    overloaded: false,
    shieldCharge: success ? 26 : 0,
    tacticalEffectAr: success
      ? 'انعكاس مثالي! التَفَّ الشعاع حول الساتر وأصاب الهدف بدقة!'
      : playerInputValue > scenario.targetValue
        ? 'انحراف الشعاع أوسع من المطلوب — قلّل الزاوية.'
        : 'انحراف الشعاع أضيق من المطلوب — وسّع الزاوية.',
    tacticalEffectEn: success
      ? 'Clean bounce! Beam wrapped around cover straight into the sensor!'
      : playerInputValue > scenario.targetValue
        ? 'Beam bounced too wide — decrease angle.'
        : 'Beam bounced too narrow — increase angle.',
    explanationAr: `زاوية الانعكاس ${playerInputValue}° مقابل زاوية السقوط ${scenario.targetValue}°`,
    explanationEn: `Reflection ${playerInputValue}° vs Incidence ${scenario.targetValue}°`,
  };
}

// =========================================================================
// 4) SAFE TOOL DISCOVERY & INNOVATION SYNTHESIS LAB
// =========================================================================

export interface InnovationElement {
  readonly id: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly icon: string;
  readonly discipline: ScientificDiscipline;
}

export const INNOVATION_ELEMENTS: readonly InnovationElement[] = [
  { id: 'elem-prism', nameAr: 'موشور بصري', nameEn: 'Optical Prism', icon: '◈', discipline: 'optics' },
  { id: 'elem-coil', nameAr: 'ملف كهربائي', nameEn: 'Copper Coil', icon: '⚡', discipline: 'electricity' },
  { id: 'elem-magnet', nameAr: 'مغناطيس قطبي', nameEn: 'Polar Magnet', icon: '🧲', discipline: 'magnetism' },
  { id: 'elem-lever', nameAr: 'ذراع ميكانيكي', nameEn: 'Lever Joint', icon: '⚙', discipline: 'mechanics' },
  { id: 'elem-buffer', nameAr: 'عازل تعادل pH', nameEn: 'pH Buffer Pod', icon: '⚗', discipline: 'chemistry' },
  { id: 'elem-bio', nameAr: 'مرشّح حيوي', nameEn: 'Bio Filter', icon: '🌿', discipline: 'biology' },
  { id: 'elem-vector', nameAr: 'لوح هندسي', nameEn: 'Vector Plate', icon: '△', discipline: 'math_geo' },
  { id: 'elem-cipher', nameAr: 'شريحة منطق', nameEn: 'Logic Chip', icon: '⌘', discipline: 'language_logic' },
];

export interface InnovationRecipeDef {
  readonly id: string;
  readonly pair: readonly [string, string];
  readonly nameAr: string;
  readonly nameEn: string;
  readonly rarity: 'common' | 'rare' | 'mythic';
  readonly discipline: ScientificDiscipline;
  readonly combatUseAr: string;
  readonly combatUseEn: string;
  readonly scienceRuleAr: string;
  readonly scienceRuleEn: string;
  readonly discoveryXp: number;
}

const RECIPE_REGISTRY = new Map<string, InnovationRecipeDef>();

const CORE_RECIPES: readonly InnovationRecipeDef[] = [
  {
    id: 'inv-em-dynamo',
    pair: ['elem-coil', 'elem-magnet'],
    nameAr: 'مولّد الحث الكهرومغناطيسي',
    nameEn: 'Faraday Induction Node',
    rarity: 'rare',
    discipline: 'electricity',
    combatUseAr: 'يحوّل حركة المراوغة [C] إلى شحنة درع فورية آمنة.',
    combatUseEn: 'Converts rapid dodge motion [C] into instant safe shield charge.',
    scienceRuleAr: 'قانون فاراداي: تغيّر المجال المغناطيسي داخل ملف يولّد تيارًا كهربائيًا.',
    scienceRuleEn: "Faraday's Law: changing magnetic flux inside a coil induces current.",
    discoveryXp: 65,
  },
  {
    id: 'inv-solar-lens',
    pair: ['elem-prism', 'elem-vector'],
    nameAr: 'موجّه التركيز الهندسي',
    nameEn: 'Geometric Prism Relay',
    rarity: 'rare',
    discipline: 'optics',
    combatUseAr: 'يعيد توجيه شعاع البصريات حول السواتر بدقة زوايا محسوبة.',
    combatUseEn: 'Bounces optics pulses cleanly past cover using locked angles.',
    scienceRuleAr: 'دمج قانون الانعكاس مع المثلثات الهندسية يحدد مسار الشعاع بدقة.',
    scienceRuleEn: 'Combining reflection laws with vector geometry maps bounce paths.',
    discoveryXp: 60,
  },
  {
    id: 'inv-kinetic-arm',
    pair: ['elem-lever', 'elem-vector'],
    nameAr: 'مرتكز العزم الذكي',
    nameEn: 'Vector Fulcrum Anchor',
    rarity: 'common',
    discipline: 'mechanics',
    combatUseAr: 'يرفع حواجز دفاعية خفيفة ويدفع المنافس عند الاقتراب الآمن.',
    combatUseEn: 'Deploys light barrier leverage and safe spacing impulses.',
    scienceRuleAr: 'زيادة طول الذراع تضاعف العزم بنفس القوة المطبقة (τ = F × d).',
    scienceRuleEn: 'Longer lever arms multiply torque from the same input force.',
    discoveryXp: 50,
  },
  {
    id: 'inv-bio-oasis',
    pair: ['elem-buffer', 'elem-bio'],
    nameAr: 'كبسولة الواحة المتعادلة',
    nameEn: 'Neutral Oasis Canopy',
    rarity: 'rare',
    discipline: 'biology',
    combatUseAr: 'تستعيد تركيز الفريق وتوازن سحب الكيمياء الآمنة في المنطقة.',
    combatUseEn: 'Restores squad Focus while buffering safe chemical clouds.',
    scienceRuleAr: 'التعادل الكيميائي (pH ≈ 7) يحمي الأنظمة الحيوية ويحافظ على استقرارها.',
    scienceRuleEn: 'Neutral pH (~7) stabilizes living ecosystems and supports calm recovery.',
    discoveryXp: 62,
  },
  {
    id: 'inv-cipher-beacon',
    pair: ['elem-prism', 'elem-cipher'],
    nameAr: 'منارة التشفير الطيفي',
    nameEn: 'Spectral Cipher Beacon',
    rarity: 'mythic',
    discipline: 'language_logic',
    combatUseAr: 'تكشف الترددات الخفية حتى أثناء الضباب وتؤخر مهارات المنافس.',
    combatUseEn: 'Scans hidden rival patterns cleanly even through dense Fog.',
    scienceRuleAr: 'تحليل الأنماط الضوئية بالخوارزميات يميز الإشارات المفيدة عن الضوضاء.',
    scienceRuleEn: 'Algorithmic spectral parsing isolates signal from environmental noise.',
    discoveryXp: 85,
  },
  {
    id: 'inv-coil-lever',
    pair: ['elem-coil', 'elem-lever'],
    nameAr: 'محرك الدوران الكهروميكانيكي',
    nameEn: 'Electro-Kinetic Servo',
    rarity: 'rare',
    discipline: 'mechanics',
    combatUseAr: 'يزيد استقرار الروبوت «رافق» وسرعة استجابته للدفاع.',
    combatUseEn: 'Stabilizes Companion Rafeq responsiveness and defensive pacing.',
    scienceRuleAr: 'تحويل الطاقة الكهربائية إلى حركة ميكانيكية منظمة أساس الروبوتات.',
    scienceRuleEn: 'Converting electrical energy into controlled torque powers robotics.',
    discoveryXp: 64,
  },
];

for (const r of CORE_RECIPES) RECIPE_REGISTRY.set(r.id, r);

export function registerInnovationRecipe(recipe: InnovationRecipeDef): void {
  RECIPE_REGISTRY.set(recipe.id, recipe);
}

export function getAllInnovationRecipes(): InnovationRecipeDef[] {
  return Array.from(RECIPE_REGISTRY.values());
}

export interface SynthesisOutcome {
  readonly matched: boolean;
  readonly safe: boolean;
  readonly recipe: InnovationRecipeDef | null;
  readonly explanationAr: string;
  readonly explanationEn: string;
  readonly discoveryXp: number;
}

export function synthesizeInnovationPair(
  elemAId: string,
  elemBId: string,
): SynthesisOutcome {
  if (elemAId === elemBId) {
    return {
      matched: false,
      safe: true,
      recipe: null,
      explanationAr: 'اختر عنصرين علميين مختلفين لاستكشاف تفاعل أو تكامل جديد بينهما.',
      explanationEn: 'Choose two distinct scientific components to explore a new synergy.',
      discoveryXp: 0,
    };
  }
  for (const r of RECIPE_REGISTRY.values()) {
    const [a, b] = r.pair;
    if ((a === elemAId && b === elemBId) || (b === elemAId && a === elemBId)) {
      return {
        matched: true,
        safe: true,
        recipe: r,
        explanationAr: `نجح الاختراع! ${r.scienceRuleAr}`,
        explanationEn: `Invention unlocked! ${r.scienceRuleEn}`,
        discoveryXp: r.discoveryXp,
      };
    }
  }
  return {
    matched: false,
    safe: true,
    recipe: null,
    explanationAr: 'تجربة آمنة ومفيدة، لكن لا يوجد اقتران مباشر مستقر بين هذين العنصرين بعد — جرّب زاوية أو عنصرًا آخر!',
    explanationEn: 'Safe simulation! No direct stable synergy between these two yet — try pairing with another principle!',
    discoveryXp: 0,
  };
}

// =========================================================================
// 5) 4-TIER COGNITIVE MASTERY & NON-EXPLOITATIVE ENCOUNTER SUMMARY
// =========================================================================

export type CognitiveTier = 'recall' | 'comprehension' | 'application' | 'mastery';

export interface CognitiveTierSummary {
  readonly tier: CognitiveTier;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly score: number; // 0..100
  readonly reasonAr: string;
  readonly reasonEn: string;
  readonly nextStepAr: string;
  readonly nextStepEn: string;
}

/**
 * Strictly separates memorization ("recall") from genuine understanding,
 * applied tool control, and unseen transfer mastery — with ZERO break penalties.
 */
export function evaluateCognitiveMastery(input: {
  recallAccuracy: number; // 0..1 (static facts/definitions)
  controlAccuracy: number; // 0..1 (live physics dial control)
  unseenTransferSuccesses: number; // distinct randomized seeds solved accurately
  discoveredInventionsCount: number;
}): CognitiveTierSummary {
  const rec = Math.max(0, Math.min(1, input.recallAccuracy));
  const ctrl = Math.max(0, Math.min(1, input.controlAccuracy));
  const trans = Math.max(0, Math.floor(input.unseenTransferSuccesses));
  const inv = Math.max(0, Math.floor(input.discoveredInventionsCount));

  const weightedScore = Math.round(
    rec * 20 + ctrl * 45 + Math.min(1, trans / 3) * 25 + Math.min(1, inv / 3) * 10,
  );

  if (ctrl >= 0.85 && trans >= 3 && inv >= 2) {
    return {
      tier: 'mastery',
      labelAr: 'إتقان وتطبيق متقدم',
      labelEn: 'Transfer Mastery',
      score: weightedScore,
      reasonAr: 'طبّقت المفاهيم بدقة في مواقف جديدة متغيرة ودمجت الأدوات بوعي علمي.',
      reasonEn: 'Applied concepts accurately across unseen randomized scenarios and invented synergies.',
      nextStepAr: 'استكشف مناطق جديدة أو تحدَّ منافسين بأحداث بيئية متبدلة!',
      nextStepEn: 'Explore new regions or rival tiers under shifting dynamic events!',
    };
  }
  if (ctrl >= 0.65 && trans >= 1) {
    return {
      tier: 'application',
      labelAr: 'تطبيق عملي مباشر',
      labelEn: 'Applied Skill',
      score: weightedScore,
      reasonAr: 'تتجاوز الحفظ عبر ضبط الأدوات الفيزيائية والتحكم الفعلي بنجاح.',
      reasonEn: 'Moving beyond memorization by tuning live tools successfully.',
      nextStepAr: 'حلّ 3 سيناريوهات متجددة واكتشف اختراعًا إضافيًا لبلوغ الإتقان.',
      nextStepEn: 'Clear 3 unseen transfer seeds and unlock another invention for Mastery.',
    };
  }
  if (rec >= 0.6 || ctrl >= 0.4) {
    return {
      tier: 'comprehension',
      labelAr: 'فهم مبدئي متنامٍ',
      labelEn: 'Growing Comprehension',
      score: weightedScore,
      reasonAr: 'تتعرف المبادئ الأساسية جيدًا — المرحلة القادمة هي ربطها بالتحكم الفعلي.',
      reasonEn: 'Core principles are clear — next step is live applied parameter control.',
      nextStepAr: 'جرّب ضبط المرايا والمقاومات والروافع في مختبر التحكم الفيزيائي.',
      nextStepEn: 'Practice tuning mirrors, resistors, and levers inside Applied Control.',
    };
  }
  return {
    tier: 'recall',
    labelAr: 'استكشاف وحفظ أولي',
    labelEn: 'Initial Recall',
    score: weightedScore,
    reasonAr: 'مرحلة البداية الطبيعية — لا توجد أي عقوبات على الأخطاء أو التوقف!',
    reasonEn: 'Natural starting point — zero penalties for mistakes or taking breaks!',
    nextStepAr: 'ابدأ بتلميح «رافق» وتجربة تركيب عنصرين آمنين في المختبر.',
    nextStepEn: 'Use Rafeq hints and test safe component pairs in the Lab.',
  };
}

/**
 * Rtiqa World — Pure Structural Engineering, Bridge Truss & Electrical Circuit Simulation Engine.
 *
 * Zero React / DOM / Three.js imports so it runs identically in Node tests, browser UI,
 * and future native targets. Models real physical quantities (bending moment, stress,
 * safety factor, static friction, Ohm's law, power dissipation) without fake auto-pass.
 */

export type EngineeringMaterialId = 'wood' | 'steel' | 'composite' | 'aluminum' | 'concrete';

export interface EngineeringMaterialDef {
  readonly id: EngineeringMaterialId;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly densityKgM3: number;
  readonly yieldStrengthMPa: number;
  readonly frictionCoeff: number;
  readonly relativeCost: number;
  readonly colorHex: string;
}

export const ENGINEERING_MATERIALS: readonly EngineeringMaterialDef[] = [
  {
    id: 'wood',
    nameAr: 'خشب مضغوط معالج',
    nameEn: 'Treated Timber',
    densityKgM3: 650,
    yieldStrengthMPa: 38,
    frictionCoeff: 0.62,
    relativeCost: 1.0,
    colorHex: '#a16207',
  },
  {
    id: 'aluminum',
    nameAr: 'سبائك الألومنيوم',
    nameEn: 'Aluminum Alloy',
    densityKgM3: 2700,
    yieldStrengthMPa: 195,
    frictionCoeff: 0.42,
    relativeCost: 2.1,
    colorHex: '#94a3b8',
  },
  {
    id: 'concrete',
    nameAr: 'خرسانة مسلّحة',
    nameEn: 'Reinforced Concrete',
    densityKgM3: 2400,
    yieldStrengthMPa: 110,
    frictionCoeff: 0.72,
    relativeCost: 1.6,
    colorHex: '#64748b',
  },
  {
    id: 'steel',
    nameAr: 'فولاذ إنشائي',
    nameEn: 'Structural Steel',
    densityKgM3: 7850,
    yieldStrengthMPa: 250,
    frictionCoeff: 0.56,
    relativeCost: 2.8,
    colorHex: '#334155',
  },
  {
    id: 'composite',
    nameAr: 'ألياف كربونية مركّبة',
    nameEn: 'Carbon Composite',
    densityKgM3: 1550,
    yieldStrengthMPa: 420,
    frictionCoeff: 0.48,
    relativeCost: 4.0,
    colorHex: '#0ea5e9',
  },
];

export interface BridgeDesignInput {
  readonly materialId: EngineeringMaterialId;
  readonly spanMeters: number; // 6..24 m
  readonly trussBays: number; // 2..10 triangular supports
  readonly loadTons: number; // 1..20 metric tons
  readonly deckSlopeDeg?: number; // 0..18 degrees
}

export type BridgeFailureMode = 'bending_overload' | 'insufficient_trusses' | 'slope_slip';

export interface BridgeSimulationResult {
  readonly passed: boolean;
  readonly material: EngineeringMaterialDef;
  readonly deadLoadKn: number;
  readonly liveLoadKn: number;
  readonly totalLoadKn: number;
  readonly maxMomentKnm: number;
  readonly stressMPa: number;
  readonly safetyFactor: number;
  readonly requiredFrictionCoeff: number;
  readonly efficiencyScore: number; // 0..100
  readonly failureModes: readonly BridgeFailureMode[];
  readonly summaryAr: string;
  readonly summaryEn: string;
  readonly repairHintAr: string;
  readonly repairHintEn: string;
}

export function getEngineeringMaterial(id: EngineeringMaterialId): EngineeringMaterialDef {
  return ENGINEERING_MATERIALS.find((m) => m.id === id) ?? ENGINEERING_MATERIALS[0];
}

/**
 * Simplified educational beam + truss equilibrium model:
 * - Self weight scales with span & material density
 * - Truss bays reduce effective bending length & shear stress
 * - Slope friction check ensures tan(theta) <= static friction coefficient
 */
export function simulateBridgeDesign(input: BridgeDesignInput): BridgeSimulationResult {
  const mat = getEngineeringMaterial(input.materialId);
  const span = Math.max(4, Math.min(30, Number.isFinite(input.spanMeters) ? input.spanMeters : 12));
  const bays = Math.max(1, Math.min(12, Math.round(Number.isFinite(input.trussBays) ? input.trussBays : 4)));
  const loadTons = Math.max(0.5, Math.min(30, Number.isFinite(input.loadTons) ? input.loadTons : 5));
  const slopeDeg = Math.max(0, Math.min(30, Number.isFinite(input.deckSlopeDeg ?? 0) ? (input.deckSlopeDeg ?? 0) : 0));

  const g = 9.81;
  // Cross-section approx 0.14 m^2 structural volume factor
  const deadMassKg = span * mat.densityKgM3 * 0.08;
  const deadLoadKn = (deadMassKg * g) / 1000;
  const liveLoadKn = loadTons * g;
  const totalLoadKn = deadLoadKn + liveLoadKn;

  // Simply supported mid-span moment M = (W_live * L / 4) + (W_dead * L / 8)
  const effectiveSpan = span / Math.max(1, Math.sqrt(bays * 0.72));
  const maxMomentKnm = (liveLoadKn * effectiveSpan) / 4 + (deadLoadKn * effectiveSpan) / 8;

  // Section modulus scaling factor (cm^3 -> MPa)
  const sectionModulusFactor = 0.0048;
  const stressMPa = Number(((maxMomentKnm / sectionModulusFactor) / 1000).toFixed(1));
  const safetyFactor = Number((mat.yieldStrengthMPa / Math.max(0.1, stressMPa)).toFixed(2));

  const requiredFrictionCoeff = Number(Math.tan((slopeDeg * Math.PI) / 180).toFixed(2));
  const minRequiredBays = Math.max(2, Math.ceil(span / 4));

  const failureModes: BridgeFailureMode[] = [];
  if (safetyFactor < 1.5) failureModes.push('bending_overload');
  if (bays < minRequiredBays) failureModes.push('insufficient_trusses');
  if (requiredFrictionCoeff > mat.frictionCoeff * 0.92) failureModes.push('slope_slip');

  const passed = failureModes.length === 0;
  const costPenalty = Math.min(30, Math.max(0, (mat.relativeCost - 1) * 7 + bays * 1.4));
  const efficiencyScore = passed
    ? Math.max(40, Math.min(100, Math.round(100 - costPenalty + Math.min(15, (safetyFactor - 1.5) * 8))))
    : Math.max(10, Math.min(55, Math.round(safetyFactor * 28)));

  let repairHintAr = 'تصميم متوازن وآمن! جرّب تقليل التكلفة باستخدام مادة أخف أو دعامات أقل مع بقاء معامل الأمان ≥ 1.5.';
  let repairHintEn = 'Balanced, safe span! Try optimizing cost while keeping Safety Factor >= 1.5.';
  if (failureModes.includes('bending_overload')) {
    repairHintAr = 'إجهاد الانحناء مرتفع! زِد عدد الدعامات المثلثية أو اختر مادة أعلى مقاومة (مثل الفولاذ أو الألياف المركبة).';
    repairHintEn = 'Bending stress exceeds safe yield! Add more truss bays or choose a stronger material (Steel / Composite).';
  } else if (failureModes.includes('insufficient_trusses')) {
    repairHintAr = `طول الجسر (${span} م) يتطلب على الأقل ${minRequiredBays} دعامات مثلثية لتوزيع الأحمال.`;
    repairHintEn = `A ${span}m span requires at least ${minRequiredBays} triangular truss bays to distribute shear loads.`;
  } else if (failureModes.includes('slope_slip')) {
    repairHintAr = `ميل السطح (${slopeDeg}°) يتجاوز معامل احتكاك المادة (${mat.frictionCoeff})! قلّل زاوية الميل أو اختر خرسانة خشنة.`;
    repairHintEn = `Slope (${slopeDeg}°) exceeds safe surface friction (${mat.frictionCoeff})! Lower the grade or switch to Concrete.`;
  }

  return {
    passed,
    material: mat,
    deadLoadKn: Number(deadLoadKn.toFixed(1)),
    liveLoadKn: Number(liveLoadKn.toFixed(1)),
    totalLoadKn: Number(totalLoadKn.toFixed(1)),
    maxMomentKnm: Number(maxMomentKnm.toFixed(1)),
    stressMPa,
    safetyFactor,
    requiredFrictionCoeff,
    efficiencyScore,
    failureModes,
    summaryAr: passed
      ? `نجح اختبار الجسر! معامل الأمان ${safetyFactor}x والكفاءة ${efficiencyScore}/100.`
      : `فشل اختبار الجسر (${failureModes.length} ملاحظة هندسية) — معامل الأمان ${safetyFactor}x.`,
    summaryEn: passed
      ? `Bridge passed stress test! Safety factor ${safetyFactor}x · Efficiency ${efficiencyScore}/100.`
      : `Bridge failed stress test (${failureModes.length} issue(s)) — Safety factor ${safetyFactor}x.`,
    repairHintAr,
    repairHintEn,
  };
}

export interface CircuitBuildInput {
  readonly voltageV: number; // 3..48 V
  readonly resistanceOhm: number; // 1..60 Ohm
  readonly maxSafeCurrentA: number; // wire rating 1..12 A
  readonly targetWatts: number; // required device wattage
}

export interface CircuitSimulationResult {
  readonly passed: boolean;
  readonly currentA: number;
  readonly powerW: number;
  readonly status: 'optimal' | 'underpowered' | 'overheat';
  readonly feedbackAr: string;
  readonly feedbackEn: string;
}

export function simulateCircuitBuild(input: CircuitBuildInput): CircuitSimulationResult {
  const V = Math.max(0.5, Number.isFinite(input.voltageV) ? input.voltageV : 12);
  const R = Math.max(0.5, Number.isFinite(input.resistanceOhm) ? input.resistanceOhm : 6);
  const maxA = Math.max(0.5, Number.isFinite(input.maxSafeCurrentA) ? input.maxSafeCurrentA : 4);
  const targetW = Math.max(1, Number.isFinite(input.targetWatts) ? input.targetWatts : 24);

  const currentA = Number((V / R).toFixed(2));
  const powerW = Number((V * currentA).toFixed(1));

  if (currentA > maxA) {
    return {
      passed: false,
      currentA,
      powerW,
      status: 'overheat',
      feedbackAr: `تحذير حراري! شدة التيار (${currentA}A) تجاوزت قدرة السلك (${maxA}A). ارفع المقاومة R أو اخفض الجهد V.`,
      feedbackEn: `Thermal overload! Current (${currentA}A) exceeds wire rating (${maxA}A). Raise R or lower V.`,
    };
  }
  if (powerW < targetW * 0.85) {
    return {
      passed: false,
      currentA,
      powerW,
      status: 'underpowered',
      feedbackAr: `القدرة غير كافية (${powerW}W أقل من المطلوب ${targetW}W). ارفع الجهد V أو قلّل المقاومة R بحذر.`,
      feedbackEn: `Underpowered (${powerW}W < target ${targetW}W). Increase V or gently reduce R.`,
    };
  }
  return {
    passed: true,
    currentA,
    powerW,
    status: 'optimal',
    feedbackAr: `دائرة آمنة ومتزنة! I = ${currentA}A · P = ${powerW}W ضمن تحمل السلك (${maxA}A).`,
    feedbackEn: `Safe optimal circuit! I = ${currentA}A · P = ${powerW}W inside ${maxA}A limit.`,
  };
}

// ---------------------------------------------------------------------------
// Phase 16: Engineering-Driven Field Crafting (Temporary In-Match, Anti-P2W)
// ---------------------------------------------------------------------------

export interface FieldCraftSchematic {
  readonly id: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly icon: string;
  readonly coinCost: number;
  readonly minToolCount: number;
  readonly effectKind: 'shield_cell' | 'focus_pack' | 'hex_barrier' | 'prism_boost';
  readonly bonusRatio: number; // Strictly capped <= 0.16 (anti-P2W)
  readonly summaryAr: string;
  readonly summaryEn: string;
}

export const FIELD_CRAFT_SCHEMATICS: readonly FieldCraftSchematic[] = [
  {
    id: 'fc-capacitor-shield',
    nameAr: 'خلية درع مكثّفة',
    nameEn: 'Capacitor Shield Cell',
    icon: '🔋',
    coinCost: 25,
    minToolCount: 1,
    effectKind: 'shield_cell',
    bonusRatio: 0.12,
    summaryAr: 'تصنّع خلية درع فورية (+45 درع) باستخدام مبادئ قانون أوم.',
    summaryEn: 'Fabricates an instant Shield Cell (+45 Shield) via Ohm’s law balance.',
  },
  {
    id: 'fc-bio-focus-flask',
    nameAr: 'قارورة تركيز حيوية',
    nameEn: 'Bio-Focus Flask',
    icon: '🧪',
    coinCost: 25,
    minToolCount: 1,
    effectKind: 'focus_pack',
    bonusRatio: 0.12,
    summaryAr: 'تصنّع حقيبة تركيز (+50 تركيز و+15 درع) لدعم الفريق في الميدان.',
    summaryEn: 'Crafts a temporary Focus Pack (+50 Focus & +15 Shield) for squad sustain.',
  },
  {
    id: 'fc-truss-barrier',
    nameAr: 'حاجز دعامة هندسي',
    nameEn: 'Hex Truss Barrier',
    icon: '△',
    coinCost: 35,
    minToolCount: 2,
    effectKind: 'hex_barrier',
    bonusRatio: 0.14,
    summaryAr: 'حاجز مؤقت مبني على توزيع الإجهاد في الدعامات المثلثية (آمن ومتزن).',
    summaryEn: 'Temporary barrier modeled on truss stress distribution (fair <=14% cap).',
  },
  {
    id: 'fc-prism-lens',
    nameAr: 'عدسة منشور ميدانية',
    nameEn: 'Field Prism Lens',
    icon: '◈',
    coinCost: 35,
    minToolCount: 2,
    effectKind: 'prism_boost',
    bonusRatio: 0.15,
    summaryAr: 'تعزز وضوح الشعاع الضوئي مؤقتًا دون المساس بممتلكات المنزل الدائمة.',
    summaryEn: 'Temporarily clarifies optical beam focus; never alters permanent Home items.',
  },
];

export function evaluateFieldCraft(input: {
  schematicId: string;
  coinsInMatch: number;
  toolCount: number;
}): {
  ok: boolean;
  reason?: 'not_found' | 'not_enough_coins' | 'not_enough_tools';
  schematic?: FieldCraftSchematic;
  remainingCoins: number;
  effectiveBonusCap: number;
} {
  const schematic = FIELD_CRAFT_SCHEMATICS.find((s) => s.id === input.schematicId);
  if (!schematic) {
    return { ok: false, reason: 'not_found', remainingCoins: input.coinsInMatch, effectiveBonusCap: 0 };
  }
  if (input.coinsInMatch < schematic.coinCost) {
    return { ok: false, reason: 'not_enough_coins', schematic, remainingCoins: input.coinsInMatch, effectiveBonusCap: 0 };
  }
  if (input.toolCount < schematic.minToolCount) {
    return { ok: false, reason: 'not_enough_tools', schematic, remainingCoins: input.coinsInMatch, effectiveBonusCap: 0 };
  }
  return {
    ok: true,
    schematic,
    remainingCoins: Math.max(0, input.coinsInMatch - schematic.coinCost),
    effectiveBonusCap: Math.min(0.16, schematic.bonusRatio),
  };
}


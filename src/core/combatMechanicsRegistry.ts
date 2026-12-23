/**
 * Rtiqa World — Data-Driven Tactical Combat Mechanics & Synergy Combo Registry
 * Differentiates each scientific discipline by genuine tactical behavior
 * (chain arcs, refraction pierce, magnetic repel/loot pull, momentum kinetic surge,
 * geometric barrier wall, safe chemical zone, cipher cooldown disruption)
 * rather than identical beams with different colors.
 */

import { ScientificDiscipline } from './scientificCombatEngine';

export type TacticalMechanicKind =
  | 'arc_chain'
  | 'prism_pierce'
  | 'magnetic_flux'
  | 'kinetic_surge'
  | 'vector_barrier'
  | 'reaction_mist'
  | 'ecosystem_bloom'
  | 'cipher_disrupt';

export interface TacticalMechanicSpec {
  readonly discipline: ScientificDiscipline;
  readonly mechanic: TacticalMechanicKind;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly howItWorksAr: string;
  readonly howItWorksEn: string;
  readonly advantageAr: string;
  readonly advantageEn: string;
  readonly weaknessAr: string;
  readonly weaknessEn: string;
  readonly counterPlayAr: string;
  readonly counterPlayEn: string;
  readonly rangeMeters: number;
  readonly radiusMeters: number;
  readonly baseCooldownSec: number;
  readonly masteryScalingPerLevel: number; // +3% per independent mastery level
}

const MECHANIC_REGISTRY = new Map<ScientificDiscipline, TacticalMechanicSpec>();

const CORE_MECHANICS: readonly TacticalMechanicSpec[] = [
  {
    discipline: 'electricity',
    mechanic: 'arc_chain',
    titleAr: 'تفريغ الدوائر المتسلسل',
    titleEn: 'Chain Circuit Discharge',
    howItWorksAr: 'يقفز بين هدفين متقاربين ويستنزف الدروع المعدنية بسرعة.',
    howItWorksEn: 'Arcs across up to 2 nearby targets and rapidly drains metallic shields.',
    advantageAr: 'تفوّق مضاعف ضد الدروع المغناطيسية وتجمعات المنافسين.',
    advantageEn: 'Excels against Magnetism shields and clustered opponents.',
    weaknessAr: 'يفقد طاقته عند تشتته بانكسار البصريات أو المسافات البعيدة.',
    weaknessEn: 'Loses potency against Optics refraction and long-range kiting.',
    counterPlayAr: 'تباعد عن الزملاء أو فعّل الوميض البصري لتشتيت المسار.',
    counterPlayEn: 'Spread out or trigger Optics Flash to scatter the circuit arc.',
    rangeMeters: 22,
    radiusMeters: 9,
    baseCooldownSec: 1.5,
    masteryScalingPerLevel: 0.03,
  },
  {
    discipline: 'optics',
    mechanic: 'prism_pierce',
    titleAr: 'شعاع المنشور الكاشف',
    titleEn: 'Prism Reveal & Refraction',
    howItWorksAr: 'يمتد لمسافة بعيدة بدقة عالية ويكشف المختبئين ويزيل التمويه.',
    howItWorksEn: 'Long-range precision beam that exposes concealed rivals and pierces thin cover.',
    advantageAr: 'أطول مدى تصويب ويخترق دوائر الكهرباء المكشوفة.',
    advantageEn: 'Longest tactical range and interrupts open Electric circuits.',
    weaknessAr: 'ينكسر عند الاصطدام بسطح ميكانيكي متحرك أو مناورة جانبية.',
    weaknessEn: 'Deflected by fast Mechanics momentum dashes and side dodges.',
    counterPlayAr: 'نفّذ مراوغة جانبية [C] أو اقترب باندفاع ميكانيكي.',
    counterPlayEn: 'Side-dodge [C] out of the aim arc or close in with Mechanics surge.',
    rangeMeters: 34,
    radiusMeters: 3,
    baseCooldownSec: 1.25,
    masteryScalingPerLevel: 0.03,
  },
  {
    discipline: 'magnetism',
    mechanic: 'magnetic_flux',
    titleAr: 'موجة التنافر وسحب الأدوات',
    titleEn: 'Repulsion Pulse & Loot Pull',
    howItWorksAr: 'يدفع المنافسين القريبين للخلف ويجذب صناديق الأدوات البعيدة نحوك.',
    howItWorksEn: 'Pushes nearby rivals outward while pulling nearby supply crates toward you.',
    advantageAr: 'يسيطر على المسافات القريبة ويفك الاشتباك أو يجمع الغنائم بأمان.',
    advantageEn: 'Controls close quarters, peels Mechanics rushers, and gathers distant crates.',
    weaknessAr: 'حساس لتفريغ الدوائر الكهربائية العالية.',
    weaknessEn: 'Vulnerable to high-voltage Electricity chain overloads.',
    counterPlayAr: 'حافظ على مسافة متوسطة واستخدم قدرات الكهرباء.',
    counterPlayEn: 'Engage from mid-range with Electricity circuits.',
    rangeMeters: 14,
    radiusMeters: 11,
    baseCooldownSec: 3.4,
    masteryScalingPerLevel: 0.03,
  },
  {
    discipline: 'mechanics',
    mechanic: 'kinetic_surge',
    titleAr: 'دفعة العزم الحركي',
    titleEn: 'Momentum Kinetic Surge',
    howItWorksAr: 'تزيد قوته مع سرعتك وحركتك ويدفع الهدف بقوة عزم محسوبة.',
    howItWorksEn: 'Damage scales with movement velocity and delivers a balanced kinetic knockback.',
    advantageAr: 'يحطم الانعكاس البصري بالضغط السريع والحركة المتواصلة.',
    advantageEn: 'Overwhelms stationary Optics casters via mobile pressure.',
    weaknessAr: 'يتوقف فورًا أمام مجال التنافر المغناطيسي.',
    weaknessEn: 'Halted instantly by Magnetism repulsion pulses.',
    counterPlayAr: 'فعّل مجال التنافر المغناطيسي لحظة اقتراب المهاجم.',
    counterPlayEn: 'Trigger Magnetic Repulsion as the rusher commits.',
    rangeMeters: 13,
    radiusMeters: 6,
    baseCooldownSec: 2.2,
    masteryScalingPerLevel: 0.03,
  },
  {
    discipline: 'math_geo',
    mechanic: 'vector_barrier',
    titleAr: 'قبة المتجهات الهندسية',
    titleEn: 'Geometric Vector Dome',
    howItWorksAr: 'ينشئ حاجزًا هندسيًا موضعيًا يمنح الفريق درعًا ويصد الموجات المباشرة.',
    howItWorksEn: 'Anchors a stationary geometric dome that shields allies and absorbs incoming fire.',
    advantageAr: 'مثالي لحماية زميل مصاب أثناء الإنقاذ أو تأمين منطقة.',
    advantageEn: 'Ideal for protecting downed teammates during rescues or holding ground.',
    weaknessAr: 'يتفكك أسرع داخل سحب التفاعل الكيميائي الثابتة.',
    weaknessEn: 'Erodes faster when overlapped by stationary Chemistry zones.',
    counterPlayAr: 'أطلق سحابة كيميائية آمنة لإجبار الفريق على الخروج من القبة.',
    counterPlayEn: 'Deploy Safe Chemistry Mist to force defenders to reposition.',
    rangeMeters: 16,
    radiusMeters: 5.5,
    baseCooldownSec: 6.5,
    masteryScalingPerLevel: 0.03,
  },
  {
    discipline: 'chemistry',
    mechanic: 'reaction_mist',
    titleAr: 'سحابة الموازنة الكيميائية',
    titleEn: 'Buffered Reaction Zone',
    howItWorksAr: 'ينشر مجالًا مؤقتًا يذيب الدروع والحواجز الهندسية تدريجيًا لمدة 4 ثوانٍ.',
    howItWorksEn: 'Deploys a 4-second area zone that steadily neutralizes shields and Vector Domes.',
    advantageAr: 'يفكّك التكتلات الدفاعية ويمنع الخصم من الاحتماء بمكان واحد.',
    advantageEn: 'Breaks entrenched defense and denies static geometric cover.',
    weaknessAr: 'يُبطَل مفعوله بنبضة التوازن الحيوي.',
    weaknessEn: 'Neutralized by Biology Ecosystem Restore pulses.',
    counterPlayAr: 'تحرك خارج نطاق السحابة أو فعّل استشفاء الأحياء.',
    counterPlayEn: 'Step out of the mist ring or pulse Biology Restoration.',
    rangeMeters: 18,
    radiusMeters: 6.5,
    baseCooldownSec: 6.0,
    masteryScalingPerLevel: 0.03,
  },
  {
    discipline: 'biology',
    mechanic: 'ecosystem_bloom',
    titleAr: 'ازدهار التوازن الحيوي',
    titleEn: 'Ecosystem Clarity Bloom',
    howItWorksAr: 'يعيد التركيز والصفاء لك ولزملائك القريبين ويبدد السحب المعيقة.',
    howItWorksEn: 'Restores focus to you and nearby allies while clearing zone hazards.',
    advantageAr: 'يدعم الصمود الجماعي ويعوض استنزاف التفاعل الكيميائي.',
    advantageEn: 'Sustains squad focus and counters Chemistry area wear.',
    weaknessAr: 'ينكشف ويتأخر عند التعرض لتشفير اللغات والمنطق.',
    weaknessEn: 'Disrupted by Language & Logic cipher timing locks.',
    counterPlayAr: 'اضرب بتشفير المنطق لتعطيل توقيت الاستشفاء.',
    counterPlayEn: 'Apply Logic Cipher to delay ally recovery timing.',
    rangeMeters: 12,
    radiusMeters: 8.5,
    baseCooldownSec: 7.5,
    masteryScalingPerLevel: 0.03,
  },
  {
    discipline: 'language_logic',
    mechanic: 'cipher_disrupt',
    titleAr: 'بصيرة الرموز وتفكيك الخطة',
    titleEn: 'Cipher Insight & Disrupt',
    howItWorksAr: 'يكشف موقع الخصم ويؤخر تبريد قدرته التالية ويزيد فعالية رنينك ضده.',
    howItWorksEn: 'Marks rival position, adds cooldown delay to their next cast, and exposes weak points.',
    advantageAr: 'يعطل إيقاع مهارات الدعم والاستشفاء مثل الأحياء.',
    advantageEn: 'Interrupts timing-dependent support disciplines like Biology.',
    weaknessAr: 'ضعيف أمام القباب الهندسية المنظمة والدرع المباشر.',
    weaknessEn: 'Resisted by structured Math & Geometry barriers.',
    counterPlayAr: 'احتمِ بقبة هندسية أو فعّل الدرع في التوقيت الصحيح.',
    counterPlayEn: 'Anchor a Vector Dome or time your Shield deflect window.',
    rangeMeters: 26,
    radiusMeters: 4,
    baseCooldownSec: 4.5,
    masteryScalingPerLevel: 0.03,
  },
];

for (const spec of CORE_MECHANICS) MECHANIC_REGISTRY.set(spec.discipline, spec);

export function registerTacticalMechanic(spec: TacticalMechanicSpec): void {
  MECHANIC_REGISTRY.set(spec.discipline, spec);
}

export function getTacticalMechanic(discipline: ScientificDiscipline): TacticalMechanicSpec {
  return MECHANIC_REGISTRY.get(discipline) ?? CORE_MECHANICS[0];
}

export function getAllTacticalMechanics(): TacticalMechanicSpec[] {
  return Array.from(MECHANIC_REGISTRY.values());
}

// ---------------------------------------------------------------------------
// Cross-Discipline Combos & Tool-to-Discipline Mapping
// ---------------------------------------------------------------------------

export interface ScientificComboDef {
  readonly id: string;
  readonly pair: readonly [ScientificDiscipline, ScientificDiscipline];
  readonly nameAr: string;
  readonly nameEn: string;
  readonly effectAr: string;
  readonly effectEn: string;
  readonly shieldBonus: number;
  readonly focusBonus: number;
  readonly damageBonusRatio: number;
  readonly speedBoostSec: number;
}

export const SCIENTIFIC_COMBOS: readonly ScientificComboDef[] = [
  {
    id: 'combo-em-induction',
    pair: ['electricity', 'magnetism'],
    nameAr: 'الحث الكهرومغناطيسي',
    nameEn: 'Electromagnetic Induction',
    effectAr: 'دمج الكهرباء والمغناطيسية يولّد درعًا فوريًا واندفاع سرعة!',
    effectEn: 'Combining Electricity & Magnetism triggers instant induction shielding & speed!',
    shieldBonus: 22,
    focusBonus: 12,
    damageBonusRatio: 0.2,
    speedBoostSec: 4,
  },
  {
    id: 'combo-focal-lens',
    pair: ['optics', 'math_geo'],
    nameAr: 'عدسة التركيز الهندسي',
    nameEn: 'Geometric Focal Lens',
    effectAr: 'توجيه الضوء عبر زاوية هندسية يضاعف الدقة ومدى الاختراق!',
    effectEn: 'Routing Optics through Geometry boosts precision damage & barrier focus!',
    shieldBonus: 12,
    focusBonus: 18,
    damageBonusRatio: 0.28,
    speedBoostSec: 2,
  },
  {
    id: 'combo-kinetic-dynamo',
    pair: ['mechanics', 'electricity'],
    nameAr: 'دينامو الطاقة الحركية',
    nameEn: 'Kinetic Dynamo Surge',
    effectAr: 'تحويل الحركة الميكانيكية إلى كهرباء يجدد التركيز والدرع معًا!',
    effectEn: 'Converting mechanical momentum into electricity restores focus & shield!',
    shieldBonus: 16,
    focusBonus: 24,
    damageBonusRatio: 0.24,
    speedBoostSec: 3.5,
  },
  {
    id: 'combo-bio-oasis',
    pair: ['chemistry', 'biology'],
    nameAr: 'توازن الواحة الحيوية',
    nameEn: 'Bio-Chemical Oasis',
    effectAr: 'تفاعل متوازن يعزز التركيز الجماعي ويعيد الحيوية للفريق!',
    effectEn: 'Balanced reaction & ecosystem harmony maximizes squad focus & shield!',
    shieldBonus: 20,
    focusBonus: 30,
    damageBonusRatio: 0.15,
    speedBoostSec: 2.5,
  },
  {
    id: 'combo-atlas-prism',
    pair: ['language_logic', 'optics'],
    nameAr: 'بصيرة الخريطة الضوئية',
    nameEn: 'Cartographic Prism Insight',
    effectAr: 'دمج المنطق والضوء يكشف نقاط ضعف المنافس بضربة مركّزة!',
    effectEn: 'Logic + Optics locks onto rival resonance weaknesses cleanly!',
    shieldBonus: 14,
    focusBonus: 16,
    damageBonusRatio: 0.3,
    speedBoostSec: 3,
  },
  {
    id: 'combo-seismic-prism',
    pair: ['mechanics', 'optics'],
    nameAr: 'انكسار الصدمة الضوئية',
    nameEn: 'Refracted Shockwave',
    effectAr: 'دمج الزخم الميكانيكي مع البصريات يصنع موجة ارتداد تكسر الدرع وتكشف المسار!',
    effectEn: 'Combining Mechanics momentum with Optics unleashes a shield-breaking refracted shockwave!',
    shieldBonus: 15,
    focusBonus: 14,
    damageBonusRatio: 0.29,
    speedBoostSec: 3.2,
  },
  {
    id: 'combo-cipher-vector',
    pair: ['language_logic', 'math_geo'],
    nameAr: 'خوارزمية القبة الهندسية',
    nameEn: 'Cipher Vector Matrix',
    effectAr: 'ربط المنطق والرياضيات يعزّز دقة القبة الدفاعية ويعطل تبريد خصمك!',
    effectEn: 'Pairing Logic & Math amplifies geometric barrier stability while delaying rival cooldowns!',
    shieldBonus: 26,
    focusBonus: 20,
    damageBonusRatio: 0.22,
    speedBoostSec: 2.2,
  },
];

export function matchScientificCombo(
  first: ScientificDiscipline | null | undefined,
  second: ScientificDiscipline,
): ScientificComboDef | null {
  if (!first || first === second) return null;
  for (const combo of SCIENTIFIC_COMBOS) {
    const [a, b] = combo.pair;
    if ((a === first && b === second) || (b === first && a === second)) {
      return combo;
    }
  }
  return null;
}

export interface SuggestedComboPartner {
  readonly partnerDiscipline: ScientificDiscipline;
  readonly combo: ScientificComboDef;
}

/**
 * Lists all synergy partners and combo definitions that pair with the active discipline.
 */
export function getSuggestedComboPartners(
  discipline: ScientificDiscipline,
): SuggestedComboPartner[] {
  const out: SuggestedComboPartner[] = [];
  for (const combo of SCIENTIFIC_COMBOS) {
    const [a, b] = combo.pair;
    if (a === discipline) {
      out.push({ partnerDiscipline: b, combo });
    } else if (b === discipline) {
      out.push({ partnerDiscipline: a, combo });
    }
  }
  return out;
}

const TOOL_DISCIPLINE_MAP: Record<string, ScientificDiscipline> = {
  pencil: 'language_logic',
  notebook: 'language_logic',
  book: 'language_logic',
  ruler: 'math_geo',
  compass: 'math_geo',
  calculator: 'math_geo',
  blueprint: 'mechanics',
  wrench: 'mechanics',
  magnet: 'magnetism',
  microscope: 'biology',
  flask: 'chemistry',
  prism: 'optics',
  telescope: 'optics',
  tablet: 'electricity',
  'solar-pack': 'electricity',
  'robotics-kit': 'mechanics',
};

export function inferDisciplineFromTool(itemId: string): ScientificDiscipline {
  return TOOL_DISCIPLINE_MAP[itemId] ?? 'optics';
}

export function registerToolDisciplineMapping(itemId: string, discipline: ScientificDiscipline): void {
  TOOL_DISCIPLINE_MAP[itemId] = discipline;
}

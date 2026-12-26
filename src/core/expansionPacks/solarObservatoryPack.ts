/**
 * Rtiqa World — Second Declarative Expansion Pack: Solar Observatory Network
 *
 * Plugs directly into contentExpansionRegistry without duplicating any core engine.
 * Adds:
 *   - 3D Solar-Wind Relay Calibration Rig near the Observatory Plateau
 *   - Deployable Solar Prism Pulse invention
 *   - Adaptive Coding & Astronomy curriculum node (solar tracking loop)
 *   - Streaming outer chunk '0:-2'
 *   - Variable-condition mission template generator for replayable learning
 */

import { ExpansionPackDef, registerExpansionPack } from '../contentExpansionRegistry';

export interface VariableMissionScenario {
  readonly id: string;
  readonly seed: number;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly conditionAr: string;
  readonly conditionEn: string;
  readonly targetValue: number;
  readonly unit: string;
  readonly hintAr: string;
  readonly hintEn: string;
  readonly formulaSummaryAr: string;
  readonly formulaSummaryEn: string;
}

export const SOLAR_OBSERVATORY_PACK: ExpansionPackDef = registerExpansionPack({
  id: 'solar-observatory-network',
  version: '1.0.0',
  titleAr: 'توسعة شبكة المرصد الشمسي والبرمجة التكيفية',
  titleEn: 'Solar Observatory & Adaptive Tracking Pack',
  summaryAr:
    'تضيف محطة ترحيل الطاقة الشمسية عند هضبة المرصد، واختراع منشور الشمس الدفاعي، ووحدة برمجة التتبع الشمسي التكيفي.',
  summaryEn:
    'Adds the Observatory Solar-Wind Relay rig, deployable Solar Prism Pulse, and solar-tracking loop coding unit.',
  chunks: [
    {
      key: '0:-2',
      realmId: 'rtiqa-metropolis-core',
      cx: 0,
      cz: -2,
      centerX: 32,
      centerZ: -96,
      biome: 'mountain',
      difficultyTier: 2,
      buildingIds: ['obs-base'],
      rigIds: ['rig-solar-relay'],
    },
  ],
  rigs: [
    {
      id: 'rig-solar-relay',
      kind: 'obs_telescope',
      discipline: 'optics',
      buildingId: 'obs-base',
      x: 10.5,
      z: -48.5,
      titleAr: 'مرحّل التتبع الشمسي (هضبة المرصد)',
      titleEn: 'Observatory Solar Tracking Relay',
      promptAr: 'وجّه لاقط المرصد بزاوية 55° لمطابقة مسار أشعة الظهيرة وتخزين الطاقة!',
      promptEn: 'Align the observatory relay to 55° to track peak solar noon irradiance!',
      unit: '°',
      minVal: 15,
      maxVal: 85,
      step: 5,
      defaultVal: 30,
      targetVal: 55,
      tolerance: 5,
      rewardXp: 70,
      rewardShield: 30,
    },
  ],
  deployables: [
    {
      recipeId: 'inv-solar-prism',
      nameAr: 'منشور الشمس العاكس',
      nameEn: 'Solar Prism Pulse',
      icon: '☀️',
      focusCost: 14,
      cooldownSec: 6.5,
      shieldRestore: 22,
      focusRestore: 20,
      speedBoostSec: 3.5,
      radiusMeters: 8.5,
      colorHex: 0xf59e0b,
      calloutAr: 'نبضة منشور الشمس: +22 درع و+20 تركيز!',
      calloutEn: 'Solar Prism Surge: +22 Shield & +20 Focus!',
    },
  ],
  knowledgeNodes: [
    {
      id: 'coding-u6-solar-track',
      domainId: 'coding',
      unitNumber: 6,
      tier: 3,
      prerequisites: [],
      titleAr: 'خوارزمية التتبع الشمسي الذكي',
      titleEn: 'Smart Solar-Tracking Control Loop',
      visualSymbol: '☀️↻',
      audioCueAr: 'حلقة التحكم تقارن شدة الضوء يمينًا ويسارًا وتدور اللوح نحو الجهة الأقوى.',
      audioCueEn: 'A control loop compares left vs right light sensors and steers toward peak sunlight.',
      explainAr: 'التحكم التكيفي (Feedback Loop) يستخدم شرطًا بسيطًا: إذا كان الضوء الأيمن أكبر من الأيسر، أدر اللوح لليمين.',
      explainEn: 'Feedback loops use simple conditions: if rightSensor > leftSensor, step angle right until balanced.',
      experimentAr: 'اضبط زاوية مرحّل المرصد على 55° ثم اختبر السيناريوهات المتغيرة مع المعلم الذكي [B].',
      experimentEn: 'Tune the Observatory Relay to 55° and test variable weather angles inside Tutor [B].',
      combatUnlockAr: 'يرفع دقة قدرات البصريات ويمنح طاقة تركيز متجددة في الطقس الصحو',
      combatUnlockEn: 'Boosts Optics precision and Focus recovery in Clear skies',
      challenge: {
        promptAr: 'إذا قرأ الحساس الأيسر 40 وقرأ الأيمن 75، ماذا تفعل حلقة التتبع الشمسي؟',
        promptEn: 'If leftSensor reads 40 and rightSensor reads 75, what should the loop do?',
        options: [
          { id: 'a', ar: 'تُدير اللوح تدريجيًا نحو اليمين حتى تتقارب القراءتان', en: 'Rotate gradually right until sensors balance', visualSymbol: '↻' },
          { id: 'b', ar: 'تطفئ الحساسات فورًا', en: 'Shut down sensors immediately', visualSymbol: '⛔' },
          { id: 'c', ar: 'تُدير اللوح نحو الظل', en: 'Turn the panel toward shadow', visualSymbol: '🌑' },
        ],
        correctId: 'a',
        hintAr: 'تتبع الفرق: الجهة الأعلى قراءةً تستقبل ضوءًا أقوى.',
        hintEn: 'Compare values: higher sensor reading faces stronger light.',
      },
    },
  ],
});

/**
 * Generates variable-condition solar tracking scenarios parameterized by seed
 * and weather so learners apply feedback-loop reasoning instead of memorizing numbers.
 */
export function generateSolarTrackingScenario(
  seed: number,
  weather: 'clear' | 'rain' | 'breeze' | 'fog' = 'clear',
): VariableMissionScenario {
  const s = Math.abs(Math.floor(seed)) || 7;
  const sunHour = 9 + (s % 7); // 9..15
  const baseElevation = 90 - Math.abs(sunHour - 12) * 14; // 48..90
  const cloudOffset = weather === 'fog' ? -8 : weather === 'rain' ? -12 : weather === 'breeze' ? 4 : 0;
  const targetValue = Math.max(20, Math.min(82, baseElevation + cloudOffset));

  return {
    id: `solar-var-${s}-${weather}`,
    seed: s,
    titleAr: `مهمة التتبع الشمسي (الساعة ${sunHour}:00)`,
    titleEn: `Solar Track Scenario (${sunHour}:00)`,
    conditionAr:
      weather === 'clear'
        ? 'سماء صافية: زاوية الشمس تعتمد مباشرة على البعد عن الظهيرة.'
        : weather === 'rain'
          ? 'أمطار متقطعة: انخفضت الإشعاعات المباشرة (-12° تصحيح تشتت).'
          : weather === 'fog'
            ? 'ضباب خفيف: أضف تصحيح تشتت (-8°) لالتقاط الضوء المنتشر.'
            : 'نسيم نشط: ثبّت زاوية مقاومة للرياح (+4°) لرفع الثبات.',
    conditionEn:
      weather === 'clear'
        ? 'Clear sky: tilt tracks direct distance from solar noon.'
        : weather === 'rain'
          ? 'Rainy scatter: subtract 12° diffusion offset.'
          : weather === 'fog'
            ? 'Light fog: subtract 8° scatter offset for diffuse rays.'
            : 'Active breeze: add +4° aerodynamic stability offset.',
    targetValue,
    unit: '°',
    hintAr: `ابدأ من قاعدة الارتفاع (90° − |الساعة − 12| × 14°) ثم طبّق تصحيح الطقس.`,
    hintEn: `Start from elevation (90° − |hour − 12| × 14°), then apply the weather offset.`,
    formulaSummaryAr: 'target = 90 - |hour - 12| × 14 + offset',
    formulaSummaryEn: 'target = 90 - |hour - 12| × 14 + offset',
  };
}

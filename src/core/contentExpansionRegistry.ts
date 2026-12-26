/**
 * Rtiqa World — Extensible Multi-System Content Expansion Registry & Applied Science Synergy
 *
 * Pure domain module (zero React / Three.js imports).
 * Allows new cities, maritime ports, curriculum units, 3D building apparatus rigs,
 * and deployable inventions to be plugged in via a single declarative ExpansionPackDef
 * without duplicating core engine code.
 */

import {
  ActiveInventionEffect,
  InWorldRigDef,
  registerInventionDeployEffect,
  registerInWorldRig,
} from './inWorldSimulationEngine';
import {
  KnowledgeNodeDef,
  registerKnowledgeNode,
} from './knowledgeTreeEngine';
import {
  registerChunkManifest,
  registerWorldRealm,
  WorldChunkDef,
  WorldRealmDef,
} from './worldCatalogStreaming';
import {
  registerWorldRegion,
  WorldRegionDef,
} from './worldRegionsEngine';

export interface ExpansionPackDef {
  readonly id: string;
  readonly version: string;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly summaryAr: string;
  readonly summaryEn: string;
  readonly realms?: readonly WorldRealmDef[];
  readonly chunks?: readonly WorldChunkDef[];
  readonly regions?: readonly WorldRegionDef[];
  readonly rigs?: readonly InWorldRigDef[];
  readonly deployables?: readonly ActiveInventionEffect[];
  readonly knowledgeNodes?: readonly KnowledgeNodeDef[];
}

export interface AppliedBuildingSynergy {
  readonly activeCount: number;
  readonly speedBonusRatio: number;
  readonly powerBonusRatio: number;
  readonly focusRegenPerSec: number;
  readonly tierLabelAr: string;
  readonly tierLabelEn: string;
  readonly summaryAr: string;
  readonly summaryEn: string;
}

const EXPANSION_PACK_REGISTRY = new Map<string, ExpansionPackDef>();

/**
 * Registers a complete multi-layer content expansion across World Streaming,
 * 3D Interactive Rigs, Knowledge Tree Curriculum, and Active Deployables.
 */
export function registerExpansionPack(pack: ExpansionPackDef): ExpansionPackDef {
  for (const realm of pack.realms ?? []) registerWorldRealm(realm);
  for (const chunk of pack.chunks ?? []) registerChunkManifest(chunk);
  for (const region of pack.regions ?? []) registerWorldRegion(region);
  for (const rig of pack.rigs ?? []) registerInWorldRig(rig);
  for (const dep of pack.deployables ?? []) registerInventionDeployEffect(dep);
  for (const node of pack.knowledgeNodes ?? []) registerKnowledgeNode(node);

  EXPANSION_PACK_REGISTRY.set(pack.id, pack);
  return pack;
}

export function getAllExpansionPacks(): readonly ExpansionPackDef[] {
  return Array.from(EXPANSION_PACK_REGISTRY.values());
}

export function getExpansionPackById(id: string): ExpansionPackDef | undefined {
  return EXPANSION_PACK_REGISTRY.get(id);
}

/**
 * Converts calibrated 3D building/field apparatus rigs into a real, tangible
 * live-world scientific aura bonus (bounded cleanly at 6 stacks for fair play).
 */
export function computeAppliedBuildingSynergy(
  calibratedRigIds: readonly string[],
): AppliedBuildingSynergy {
  const uniqueCount = new Set(calibratedRigIds).size;
  const capped = Math.min(6, uniqueCount);

  if (capped === 0) {
    return {
      activeCount: 0,
      speedBonusRatio: 0,
      powerBonusRatio: 0,
      focusRegenPerSec: 0,
      tierLabelAr: 'غير مفعّل',
      tierLabelEn: 'Inactive',
      summaryAr: 'عاير أجهزة المباني ثلاثية الأبعاد لتفعيل هالة العلم التطبيقي.',
      summaryEn: 'Calibrate 3D building apparatus rigs to activate Applied Science Aura.',
    };
  }

  const speedBonusRatio = Number((capped * 0.025).toFixed(3)); // up to +15%
  const powerBonusRatio = Number((capped * 0.045).toFixed(3)); // up to +27%
  const focusRegenPerSec = Number((capped * 0.45).toFixed(2)); // up to +2.7/sec

  const tierLabelAr =
    capped >= 5 ? 'رنين علمي فائق' : capped >= 3 ? 'تناغم معملي نشط' : 'تنشيط ميداني';
  const tierLabelEn =
    capped >= 5 ? 'Apex Lab Resonance' : capped >= 3 ? 'Active Lab Harmony' : 'Field Synergy';

  return {
    activeCount: uniqueCount,
    speedBonusRatio,
    powerBonusRatio,
    focusRegenPerSec,
    tierLabelAr,
    tierLabelEn,
    summaryAr: `+${Math.round(powerBonusRatio * 100)}% قوة علمية · +${Math.round(speedBonusRatio * 100)}% سرعة · +${focusRegenPerSec}/ث تركيز (${uniqueCount} أجهزة)`,
    summaryEn: `+${Math.round(powerBonusRatio * 100)}% Science · +${Math.round(speedBonusRatio * 100)}% Speed · +${focusRegenPerSec}/s Focus (${uniqueCount} rigs)`,
  };
}

// =========================================================================
// LIVE BUILT-IN EXPANSION PACK: HORIZON MARINE PIER & TIDAL PHYSICS
// =========================================================================
export const HORIZON_MARINE_PACK: ExpansionPackDef = registerExpansionPack({
  id: 'horizon-marine-pier',
  version: '1.0.0',
  titleAr: 'توسعة رصيف المدّ والجزر البحري',
  titleEn: 'Horizon Marine & Tidal Pier Pack',
  summaryAr: 'تضيف توربين طاقة الأمواج التفاعلي عند الميناء الغربي ومنهج فيزياء المدّ والجزر وأداة الجيروسكوب البحري.',
  summaryEn: 'Adds interactive Harbor Tidal Wave Turbine rig, marine wave physics unit, and Tidal Gyro gadget.',
  chunks: [
    {
      key: '2:0',
      realmId: 'rtiqa-archipelago-horizon',
      cx: 2,
      cz: 0,
      centerX: 160,
      centerZ: 32,
      biome: 'archipelago',
      difficultyTier: 2,
      buildingIds: ['harbor-warehouse'],
      rigIds: ['rig-marine-tidal'],
    },
  ],
  rigs: [
    {
      id: 'rig-marine-tidal',
      kind: 'factory_turbine',
      discipline: 'mechanics',
      buildingId: 'harbor-warehouse',
      x: -60.5,
      z: 16.5,
      titleAr: 'توربين طاقة الأمواج والمدّ (رصيف الميناء)',
      titleEn: 'Harbor Marine Tidal Energy Turbine',
      promptAr: 'اضبط تردد توربين الأمواج على 45 Hz لتحويل حركة المدّ إلى طاقة نظيفة!',
      promptEn: 'Tune tidal wave turbine frequency to 45 Hz for clean ocean power lock!',
      unit: 'Hz',
      minVal: 15,
      maxVal: 85,
      step: 5,
      defaultVal: 25,
      targetVal: 45,
      tolerance: 5,
      rewardXp: 65,
      rewardShield: 32,
    },
  ],
  deployables: [
    {
      recipeId: 'inv-tidal-gyro',
      nameAr: 'جيروسكوب توازن المدّ',
      nameEn: 'Tidal Gyro-Stabilizer',
      icon: '🌊',
      focusCost: 12,
      cooldownSec: 6.0,
      shieldRestore: 26,
      focusRestore: 14,
      speedBoostSec: 4.0,
      radiusMeters: 7.5,
      colorHex: 0x06b6d4,
      calloutAr: 'موجة الجيروسكوب: +26 درع وتوازن مائي!',
      calloutEn: 'Tidal Gyro Surge: +26 Shield & Wave Speed!',
    },
  ],
  knowledgeNodes: [
    {
      id: 'physics-u5-tidal',
      domainId: 'physics',
      unitNumber: 5,
      tier: 3,
      prerequisites: [],
      titleAr: 'فيزياء الأمواج وطاقة المدّ والجزر',
      titleEn: 'Wave Mechanics & Tidal Hydro-Power',
      visualSymbol: '🌊⚡',
      audioCueAr: 'طاقة الأمواج تحول التردد الميكانيكي المنتظم إلى كهرباء متجددة دون تلوث.',
      audioCueEn: 'Tidal turbines convert rhythmic mechanical wave motion into clean electrical current.',
      explainAr: 'التردد (Hz) يقيس عدد الدورات في الثانية؛ مطابقة تردد التوربين مع دورة الموجة يمنع الاهتزاز ويرفع الكفاءة.',
      explainEn: 'Frequency (Hz) measures cycles per second; matching turbine rotation to wave resonance maximizes clean energy.',
      experimentAr: 'توجه إلى رصيف الميناء الغربي وعاير توربين طاقة الأمواج على تردد 45 Hz.',
      experimentEn: 'Visit the West Harbor Pier and tune the Marine Tidal Turbine to 45 Hz resonance.',
      combatUnlockAr: 'يعزّز كفاءة المناورة والدرع الكهربائي عند المسطحات المائية',
      combatUnlockEn: 'Enhances aquatic movement stability and Faraday shield output',
      challenge: {
        promptAr: 'لماذا نطابق سرعة دوران توربين الأمواج مع تردد موجة البحر؟',
        promptEn: 'Why do we match a tidal turbine rotation speed to the ocean wave frequency?',
        options: [
          { id: 'a', ar: 'لتحقيق رنين منتظم وتوليد أقصى طاقة دون اهتزاز', en: 'To achieve smooth resonance and peak clean power', visualSymbol: '⚡' },
          { id: 'b', ar: 'لتجميد مياه الميناء بالكامل', en: 'To freeze the harbor water', visualSymbol: '❄' },
          { id: 'c', ar: 'لإيقاف الرياح نهائيًا', en: 'To stop all coastal winds', visualSymbol: '🌀' },
        ],
        correctId: 'a',
        hintAr: 'تذكّر ما يحدث في جهاز توربين رصيف الميناء عند 45 Hz.',
        hintEn: 'Recall the smooth lock state on the Harbor Tidal Turbine.',
      },
    },
  ],
});

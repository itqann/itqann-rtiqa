import { WeatherKind } from './catalog';
import { ScientificDiscipline } from './scientificCombatEngine';
import { CITY_BUILDINGS, isInWater } from '../world/cityLayout';
import { getDisciplineAbilityTierFromTree, KnowledgeProgressMap } from './knowledgeTreeEngine';

export interface EnvironmentTacticalResult {
  inWater: boolean;
  elevated: boolean;
  nearCover: boolean;
  powerMultiplier: number;
  rangeMultiplier: number;
  incomingMitigation: number;
  tagsAr: string[];
  tagsEn: string[];
  summaryAr: string;
  summaryEn: string;
}

export function isNearBuildingCover(x: number, z: number, margin = 3.2): boolean {
  for (const b of CITY_BUILDINGS) {
    if (
      Math.abs(x - b.x) <= b.halfW + margin &&
      Math.abs(z - b.z) <= b.halfD + margin
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Evaluates real-time environmental combat modifiers based on terrain, altitude, water,
 * dynamic weather, and nearby architectural cover.
 */
export function evaluateEnvironmentModifiers(input: {
  x: number;
  z: number;
  y: number;
  weather: WeatherKind;
  discipline: ScientificDiscipline;
  nearCoverOverride?: boolean;
}): EnvironmentTacticalResult {
  const inWater = isInWater(input.x, input.z);
  const elevated = input.y >= 3.2;
  const nearCover = input.nearCoverOverride ?? isNearBuildingCover(input.x, input.z, 3.0);

  let powerMultiplier = 1.0;
  let rangeMultiplier = 1.0;
  let incomingMitigation = nearCover ? 0.15 : 0;
  const tagsAr: string[] = [];
  const tagsEn: string[] = [];

  if (inWater) {
    if (input.discipline === 'electricity') {
      powerMultiplier *= 1.24;
      rangeMultiplier *= 1.18;
      tagsAr.push('موصلية مائية +24%');
      tagsEn.push('Water Conduction +24%');
    } else if (input.discipline === 'chemistry') {
      rangeMultiplier *= 1.15;
      tagsAr.push('انتشار محلولي +15%');
      tagsEn.push('Aqueous Spread +15%');
    } else if (input.discipline === 'optics') {
      powerMultiplier *= 0.92;
      tagsAr.push('انعكاس مائي -8%');
      tagsEn.push('Water Glare -8%');
    }
  }

  if (elevated) {
    if (input.discipline === 'optics' || input.discipline === 'math_geo') {
      rangeMultiplier *= 1.2;
      powerMultiplier *= 1.12;
      tagsAr.push('أفضلية الارتفاع +20% مدى');
      tagsEn.push('High Ground +20% Reach');
    } else if (input.discipline === 'mechanics') {
      powerMultiplier *= 1.14;
      tagsAr.push('طاقة وضع علوية +14%');
      tagsEn.push('Altitude Momentum +14%');
    }
  }

  if (input.weather === 'rain') {
    if (input.discipline === 'electricity') {
      powerMultiplier *= 1.15;
      tagsAr.push('شحن مطري +15%');
      tagsEn.push('Rain Arc +15%');
    } else if (input.discipline === 'biology') {
      powerMultiplier *= 1.15;
      tagsAr.push('انتعاش حيوي +15%');
      tagsEn.push('Rain Bloom +15%');
    } else if (input.discipline === 'chemistry') {
      powerMultiplier *= 0.94;
      tagsAr.push('تخفيف مطري -6%');
      tagsEn.push('Rain Dilution -6%');
    }
  } else if (input.weather === 'fog') {
    if (input.discipline === 'language_logic') {
      powerMultiplier *= 1.18;
      tagsAr.push('تشفير الضباب +18%');
      tagsEn.push('Fog Cipher +18%');
    } else if (input.discipline === 'optics') {
      rangeMultiplier *= 0.85;
      tagsAr.push('تشتت الضباب -15% مدى');
      tagsEn.push('Fog Scatter -15% Reach');
    }
  } else if (input.weather === 'breeze') {
    if (input.discipline === 'mechanics') {
      powerMultiplier *= 1.15;
      rangeMultiplier *= 1.1;
      tagsAr.push('دفع النسيم +15%');
      tagsEn.push('Breeze Surge +15%');
    } else if (input.discipline === 'chemistry') {
      rangeMultiplier *= 0.9;
      tagsAr.push('تبدد ريحي -10% مدى');
      tagsEn.push('Wind Drift -10% Reach');
    }
  }

  if (nearCover) {
    incomingMitigation = Math.min(0.25, incomingMitigation);
    tagsAr.push('ساتر معماري -15% تأثير');
    tagsEn.push('Building Cover -15% Hit');
  }

  const summaryAr = tagsAr.length > 0 ? tagsAr.join(' · ') : 'بيئة قياسية متزنة';
  const summaryEn = tagsEn.length > 0 ? tagsEn.join(' · ') : 'Balanced standard field';

  return {
    inWater,
    elevated,
    nearCover,
    powerMultiplier: Number(powerMultiplier.toFixed(2)),
    rangeMultiplier: Number(rangeMultiplier.toFixed(2)),
    incomingMitigation: Number(incomingMitigation.toFixed(2)),
    tagsAr,
    tagsEn,
    summaryAr,
    summaryEn,
  };
}

// =========================================================================
// CUSTOM MODULAR TOOL WORKBENCH (ANTI-P2W CAPPED <= 20%)
// =========================================================================

export interface ToolModuleDef {
  id: string;
  nameAr: string;
  nameEn: string;
  icon: string;
  disciplineFocus: ScientificDiscipline;
  powerRatio: number; // small bounded tactical tweak <= 0.08
  efficiencyNoteAr: string;
  efficiencyNoteEn: string;
  costCoins: number;
}

export interface CustomToolSpec {
  id: string;
  baseItemId: string;
  nameAr: string;
  nameEn: string;
  moduleIds: [string, string];
  disciplineFocus: ScientificDiscipline;
  createdAt: number;
}

export const CUSTOM_TOOL_MODULES: ToolModuleDef[] = [
  {
    id: 'mod-capacitor',
    nameAr: 'ملف مكثّف موصل',
    nameEn: 'Conductive Capacitor Coil',
    icon: '⚡',
    disciplineFocus: 'electricity',
    powerRatio: 0.07,
    efficiencyNoteAr: '+7% توصيل في الماء والمطر',
    efficiencyNoteEn: '+7% conduction in Water & Rain',
    costCoins: 35,
  },
  {
    id: 'mod-prism',
    nameAr: 'واجهة منشور طيفي',
    nameEn: 'Spectral Prism Facet',
    icon: '🌈',
    disciplineFocus: 'optics',
    powerRatio: 0.07,
    efficiencyNoteAr: '+7% استقرار الشعاع على المرتفعات',
    efficiencyNoteEn: '+7% high-ground beam clarity',
    costCoins: 35,
  },
  {
    id: 'mod-magnet-core',
    nameAr: 'نواة نيوديميوم متزنة',
    nameEn: 'Balanced Neodymium Core',
    icon: '🧲',
    disciplineFocus: 'magnetism',
    powerRatio: 0.06,
    efficiencyNoteAr: '+6% مجال دفع وجذب مغناطيسي',
    efficiencyNoteEn: '+6% magnetic pulse spacing',
    costCoins: 35,
  },
  {
    id: 'mod-buffer-cap',
    nameAr: 'كبسولة تعادل كيميائي',
    nameEn: 'pH Buffer Capsule',
    icon: '⚗',
    disciplineFocus: 'chemistry',
    powerRatio: 0.06,
    efficiencyNoteAr: '+6% كفاءة سحابة التفاعل الآمنة',
    efficiencyNoteEn: '+6% safe reaction mist stability',
    costCoins: 35,
  },
  {
    id: 'mod-chrono-chip',
    nameAr: 'معالج منطق وتشفير',
    nameEn: 'Logic Cipher Microchip',
    icon: '⌘',
    disciplineFocus: 'language_logic',
    powerRatio: 0.07,
    efficiencyNoteAr: '+7% كفاءة التشفير في الضباب',
    efficiencyNoteEn: '+7% cipher efficiency in Fog',
    costCoins: 40,
  },
  {
    id: 'mod-bio-filter',
    nameAr: 'مرشح حيوي متجدد',
    nameEn: 'Bio-Symbiosis Filter',
    icon: '🌿',
    disciplineFocus: 'biology',
    powerRatio: 0.06,
    efficiencyNoteAr: '+6% سرعة تعافي الفريق',
    efficiencyNoteEn: '+6% squad focus recovery bloom',
    costCoins: 35,
  },
];

export function craftCustomToolSpec(
  baseItemId: string,
  modAId: string,
  modBId: string,
): { ok: boolean; tool?: CustomToolSpec; reason?: 'same_module' | 'not_found' } {
  if (modAId === modBId) return { ok: false, reason: 'same_module' };
  const modA = CUSTOM_TOOL_MODULES.find((m) => m.id === modAId);
  const modB = CUSTOM_TOOL_MODULES.find((m) => m.id === modBId);
  if (!modA || !modB) return { ok: false, reason: 'not_found' };

  return {
    ok: true,
    tool: {
      id: `ct-${baseItemId}-${modA.id}-${modB.id}`,
      baseItemId,
      nameAr: `${modA.nameAr} + ${modB.nameAr}`,
      nameEn: `${modA.nameEn} + ${modB.nameEn}`,
      moduleIds: [modA.id, modB.id],
      disciplineFocus: modA.disciplineFocus,
      createdAt: Date.now(),
    },
  };
}

/**
 * Strictly caps combined tool + module power bonus at <= 20% so scientific skill remains decisive.
 */
export function computeCustomToolGearCap(
  baseGearRatio: number,
  activeCustomTool: CustomToolSpec | undefined,
): number {
  let modSum = 0;
  if (activeCustomTool) {
    for (const id of activeCustomTool.moduleIds) {
      const m = CUSTOM_TOOL_MODULES.find((item) => item.id === id);
      if (m) modSum += m.powerRatio;
    }
  }
  return Math.min(0.2, Math.max(0, baseGearRatio) + modSum);
}

// =========================================================================
// TEAM ROLE SYNERGY & KNOWLEDGE-GATED ABILITY TIERS
// =========================================================================

export interface SquadSynergySummary {
  distinctRoles: number;
  synergyBonusRatio: number; // 0..0.18
  roleBadgeAr: string;
  roleBadgeEn: string;
}

export function evaluateSquadSynergy(
  squadDisciplines: ScientificDiscipline[],
): SquadSynergySummary {
  const roleSet = new Set<string>();
  for (const d of squadDisciplines) {
    if (d === 'math_geo') roleSet.add('barrier');
    else if (d === 'biology') roleSet.add('support');
    else if (d === 'chemistry' || d === 'magnetism') roleSet.add('breaker');
    else roleSet.add('striker');
  }
  const distinctRoles = roleSet.size;
  const synergyBonusRatio =
    distinctRoles >= 4 ? 0.18 : distinctRoles === 3 ? 0.13 : distinctRoles === 2 ? 0.08 : 0;

  if (distinctRoles >= 3) {
    return {
      distinctRoles,
      synergyBonusRatio,
      roleBadgeAr: `تآزر فريق متكامل (+${Math.round(synergyBonusRatio * 100)}%)`,
      roleBadgeEn: `Full Squad Synergy (+${Math.round(synergyBonusRatio * 100)}%)`,
    };
  }
  if (distinctRoles === 2) {
    return {
      distinctRoles,
      synergyBonusRatio,
      roleBadgeAr: `تآزر ثنائي متناسق (+${Math.round(synergyBonusRatio * 100)}%)`,
      roleBadgeEn: `Duo Role Synergy (+${Math.round(synergyBonusRatio * 100)}%)`,
    };
  }
  return {
    distinctRoles,
    synergyBonusRatio: 0,
    roleBadgeAr: 'فريق منفرد الدور',
    roleBadgeEn: 'Single-Role Formation',
  };
}

export interface AbilityTierUpgrade {
  tier: 1 | 2 | 3;
  powerBonus: number;
  extraRadius: number;
  cooldownTrim: number;
  labelAr: string;
  labelEn: string;
}

export function getAbilityTierUpgrade(
  discipline: ScientificDiscipline,
  knowledgeProgress: KnowledgeProgressMap,
): AbilityTierUpgrade {
  const tier = getDisciplineAbilityTierFromTree(discipline, knowledgeProgress);
  if (tier === 3) {
    return {
      tier: 3,
      powerBonus: 1.16,
      extraRadius: 2.2,
      cooldownTrim: 0.35,
      labelAr: 'المستوى العلمي ٣ (إتقان كامل)',
      labelEn: 'Tier 3 Ability (Mastery)',
    };
  }
  if (tier === 2) {
    return {
      tier: 2,
      powerBonus: 1.08,
      extraRadius: 1.1,
      cooldownTrim: 0.15,
      labelAr: 'المستوى العلمي ٢ (متقدّم)',
      labelEn: 'Tier 2 Ability (Advanced)',
    };
  }
  return {
    tier: 1,
    powerBonus: 1.0,
    extraRadius: 0,
    cooldownTrim: 0,
    labelAr: 'المستوى العلمي ١ (تأسيسي)',
    labelEn: 'Tier 1 Ability (Foundation)',
  };
}

/**
 * Rtiqa World — Data-Driven Open World Regions & Progressive Chunk/LOD Streaming Engine
 *
 * Pure domain module (zero React / Three.js imports).
 * Designed to support thousands of future cities, districts, schools, and labs
 * via declarative `registerWorldRegion` entries and distance-tiered LOD visibility.
 */

import type { KnowledgeDomainId } from './knowledgeTreeEngine';
export {
  findActiveRealmAt,
  getAllWorldRealms,
  getChunkKey,
  loadAsyncChunkManifest,
  registerChunkManifest,
  registerWorldRealm,
  streamChunksAt,
  type ChunkCoord,
  type ChunkStreamingTelemetry,
  type WorldChunkDef,
  type WorldRealmDef,
} from './worldCatalogStreaming';

export interface WorldRegionDef {
  readonly id: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly subtitleAr: string;
  readonly subtitleEn: string;
  readonly centerX: number;
  readonly centerZ: number;
  readonly radius: number;
  readonly accentHex: string;
  readonly primaryDomain: KnowledgeDomainId;
  readonly isSafeEducationalZone: boolean;
  readonly buildingIds: readonly string[];
  readonly transportHubAr: string;
  readonly transportHubEn: string;
}

export type RegionDetailTier = 'high' | 'medium' | 'far';

export interface RegionStreamState {
  readonly region: WorldRegionDef;
  readonly distanceMeters: number;
  readonly detailTier: RegionDetailTier;
  readonly showInteriorClutter: boolean;
  readonly showMidProps: boolean;
}

const REGION_REGISTRY = new Map<string, WorldRegionDef>();

const CORE_WORLD_REGIONS: readonly WorldRegionDef[] = [
  {
    id: 'region-foundations-village',
    nameAr: 'قرية التأسيس والحي السكني',
    nameEn: 'Foundations Village & Home Quarter',
    subtitleAr: 'الحروف والأرقام، منزلك الشخصي، وسوق العلم والمعرفة',
    subtitleEn: 'Alphabet & Numbers, Explorer Home, and Science Market Hall',
    centerX: -34,
    centerZ: 56,
    radius: 34,
    accentHex: '#f59e0b',
    primaryDomain: 'languages',
    isSafeEducationalZone: true,
    buildingIds: ['player-home', 'market-souq', 'civic-2-west'],
    transportHubAr: 'محطة حافلة حي المستكشفين',
    transportHubEn: 'Explorer Neighborhood Bus Stop',
  },
  {
    id: 'region-science-physics',
    nameAr: 'مدينة العلوم والفيزياء',
    nameEn: 'Science & Physics Metropolis',
    subtitleAr: 'الأكاديمية الكبرى، برج الطاقة النظيفة، والعيادة الطبية العلمية',
    subtitleEn: 'Grand Academy, Energy Core, and Science Medical Clinic',
    centerX: 4,
    centerZ: -4,
    radius: 36,
    accentHex: '#0d9488',
    primaryDomain: 'physics',
    isSafeEducationalZone: true,
    buildingIds: ['academy-main', 'energy-core', 'hospital-clinic'],
    transportHubAr: 'محطة القطار المركزية وحافلة الأكاديمية',
    transportHubEn: 'Central Academy Sky-Train & Bus Hub',
  },
  {
    id: 'region-tech-city',
    nameAr: 'مدينة التكنولوجيا والبرمجة',
    nameEn: 'Tech & Coding City',
    subtitleAr: 'مختبر الروبوتات، أبراج البيانات، وميناء السماء الجوي',
    subtitleEn: 'Robotics Hangar, Innovation Towers, and Sky-Port Terminal',
    centerX: 50,
    centerZ: -46,
    radius: 36,
    accentHex: '#06b6d4',
    primaryDomain: 'coding',
    isSafeEducationalZone: false,
    buildingIds: ['lab-hangar', 'lab-tower-1', 'lab-tower-2', 'skyport-terminal'],
    transportHubAr: 'ميناء السماء ومحطة الحافلة الشمالية الشرقية',
    transportHubEn: 'Sky-Port Apron & NE Bus Stop',
  },
  {
    id: 'region-languages-culture',
    nameAr: 'مدينة اللغات والثقافات',
    nameEn: 'Languages & Culture Quarter',
    subtitleAr: 'المكتبة الكبرى ذات الطابقين، أرشيف الترجمة، وقاعات اللغات',
    subtitleEn: 'Two-Story Grand Library, Translation Archive, and Culture Halls',
    centerX: -48,
    centerZ: -28,
    radius: 34,
    accentHex: '#d97706',
    primaryDomain: 'languages',
    isSafeEducationalZone: true,
    buildingIds: ['lib-main', 'lib-annex', 'lib-hall'],
    transportHubAr: 'محطة القطار الغربية',
    transportHubEn: 'West Culture Rail Station',
  },
  {
    id: 'region-math-valley',
    nameAr: 'وادي الرياضيات والهندسة',
    nameEn: 'Math & Geometry Valley',
    subtitleAr: 'القناطر الهندسية، المزرعة الزجاجية الذكية، وميزان العزم',
    subtitleEn: 'Geometric Aqueducts, Smart Bio-Farm Greenhouse, and Torque Labs',
    centerX: 88,
    centerZ: -4,
    radius: 36,
    accentHex: '#10b981',
    primaryDomain: 'math',
    isSafeEducationalZone: false,
    buildingIds: ['farm-greenhouse'],
    transportHubAr: 'محطة قطار الوادي الشرقي',
    transportHubEn: 'East Valley Sky-Train Station',
  },
  {
    id: 'region-bio-island',
    nameAr: 'جزيرة الأحياء والطبيعة',
    nameEn: 'Biology & Nature Sanctuary',
    subtitleAr: 'الميناء الغربي، المصنع البيئي النظيف، والغابات والشواطئ',
    subtitleEn: 'West Harbor, Clean Eco-Factory, Cove, and Pine Sanctuary',
    centerX: -84,
    centerZ: 24,
    radius: 38,
    accentHex: '#0ea5e9',
    primaryDomain: 'biology',
    isSafeEducationalZone: false,
    buildingIds: ['harbor-factory', 'harbor-warehouse', 'civic-1'],
    transportHubAr: 'رصيف قوارب الميناء وموقف الحافلة',
    transportHubEn: 'Harbor Boat Jetty & Bus Shelter',
  },
  {
    id: 'region-heritage-civilizations',
    nameAr: 'مدينة الحضارات والتاريخ',
    nameEn: 'Heritage & Civilizations Oasis',
    subtitleAr: 'أطلال سبأ الأثرية، المزولة الشمسية، وواحة النخيل الذهبية',
    subtitleEn: 'Sabaean Heritage Ruins, Solar Sundial, and Desert Oasis',
    centerX: 68,
    centerZ: 66,
    radius: 36,
    accentHex: '#f59e0b',
    primaryDomain: 'history',
    isSafeEducationalZone: false,
    buildingIds: ['heritage-pavilion', 'energy-sub'],
    transportHubAr: 'محطة الواحة الجنوبية',
    transportHubEn: 'South Oasis Shuttle Stop',
  },
  {
    id: 'region-astronomy-cosmos',
    nameAr: 'منطقة الفلك واستكشاف الفضاء',
    nameEn: 'Astronomy & Space Ridge',
    subtitleAr: 'مرصد الجامعة، الشلال الجبلي، والمختبر السري المخفي بين الصخور',
    subtitleEn: 'University Observatory, Waterfall Cliffs, and Hidden Quantum Vault',
    centerX: 30,
    centerZ: -78,
    radius: 60,
    accentHex: '#8b5cf6',
    primaryDomain: 'astronomy',
    isSafeEducationalZone: false,
    buildingIds: ['obs-base', 'secret-vault-lab', 'cave-geology'],
    transportHubAr: 'محطة المرصد الجبلي بالقطار السريع',
    transportHubEn: 'Mountain Observatory Express Station',
  },
];

export function registerWorldRegion(region: WorldRegionDef): void {
  REGION_REGISTRY.set(region.id, region);
}

for (const region of CORE_WORLD_REGIONS) {
  registerWorldRegion(region);
}

export function getAllWorldRegions(): readonly WorldRegionDef[] {
  return Array.from(REGION_REGISTRY.values());
}

export function getWorldRegionById(id: string): WorldRegionDef | undefined {
  return REGION_REGISTRY.get(id);
}

export function findActiveRegionAt(x: number, z: number): WorldRegionDef {
  let best = CORE_WORLD_REGIONS[0];
  let bestScore = Infinity;
  for (const r of REGION_REGISTRY.values()) {
    const d = Math.hypot(x - r.centerX, z - r.centerZ);
    const normalized = d / Math.max(1, r.radius);
    if (normalized < bestScore) {
      bestScore = normalized;
      best = r;
    }
  }
  return best;
}

/**
 * Progressive Chunk Streaming & LOD Evaluation:
 * Computes per-region detail visibility tiers based on player distance so large open worlds
 * stay fluid by culling dense interior/mid-ground props outside the active streaming radius.
 */
export function evaluateRegionStreaming(
  playerX: number,
  playerZ: number,
  options?: { highRadius?: number; mediumRadius?: number },
): RegionStreamState[] {
  const highRadius = options?.highRadius ?? 68;
  const mediumRadius = options?.mediumRadius ?? 138;
  const result: RegionStreamState[] = [];

  for (const region of REGION_REGISTRY.values()) {
    const dist = Math.hypot(playerX - region.centerX, playerZ - region.centerZ);
    const detailTier: RegionDetailTier =
      dist <= highRadius ? 'high' : dist <= mediumRadius ? 'medium' : 'far';
    result.push({
      region,
      distanceMeters: Math.round(dist),
      detailTier,
      showInteriorClutter: detailTier === 'high',
      showMidProps: detailTier !== 'far',
    });
  }
  return result;
}

/**
 * Returns true if coordinates fall inside a protected Educational Safe Zone
 * (Foundations Village/Home Quarter, Academy/Science Plaza, Languages Library Quarter).
 * Competitive frontier zones return false, enabling open-world territorial rivals.
 */
export function isSafeEducationalCoordinate(x: number, z: number): boolean {
  // Home courtyard immediate perimeter always stays serene
  if (Math.hypot(x - -36, z - 56) <= 13) return true;
  const region = findActiveRegionAt(x, z);
  if (!region.isSafeEducationalZone) return false;
  return Math.hypot(x - region.centerX, z - region.centerZ) <= region.radius * 1.02;
}

// ---------------------------------------------------------------------------
// Phase 16: Tactical Competitive Arenas (Layered Over Existing World Biomes)
// ---------------------------------------------------------------------------

export interface CompetitiveArenaDef {
  readonly id: string;
  readonly regionId: string;
  readonly biome: 'city' | 'mountain' | 'cave' | 'island' | 'lab' | 'desert' | 'coastal';
  readonly nameAr: string;
  readonly nameEn: string;
  readonly centerX: number;
  readonly centerZ: number;
  readonly radius: number;
  readonly favoredDisciplines: readonly string[];
  readonly environmentalRuleAr: string;
  readonly environmentalRuleEn: string;
  readonly strategyTipAr: string;
  readonly strategyTipEn: string;
}

export const COMPETITIVE_ARENAS: readonly CompetitiveArenaDef[] = [
  {
    id: 'arena-science-plaza',
    regionId: 'region-science-physics',
    biome: 'city',
    nameAr: 'ساحة مدينة رتقاء والممرات',
    nameEn: 'Rtiqa City Plaza Arena',
    centerX: 16,
    centerZ: -12,
    radius: 36,
    favoredDisciplines: ['math_geo', 'mechanics'],
    environmentalRuleAr: 'سواتر معمارية متقاربة ومراوغة حول الأعمدة والأسطح.',
    environmentalRuleEn: 'Dense architectural cover and rooftop flanking lanes.',
    strategyTipAr: 'انحنِ خلف السواتر لخفض التأثير -12% واستعمل الالتفاف الجانبي.',
    strategyTipEn: 'Crouch behind walls for stealth cover (-12%) and flank rivals.',
  },
  {
    id: 'arena-observatory-ridge',
    regionId: 'region-astronomy-cosmos',
    biome: 'mountain',
    nameAr: 'قمة مرصد الجبال والارتفاعات',
    nameEn: 'Mountain Observatory Ridge',
    centerX: 0,
    centerZ: -56,
    radius: 34,
    favoredDisciplines: ['optics', 'math_geo'],
    environmentalRuleAr: 'ارتفاعات جبلية تزيد مدى البصريات والهندسة +20%.',
    environmentalRuleEn: 'High ground amplifies Optics & Geometry reach by +20%.',
    strategyTipAr: 'سيطر على القبة العليا وتفادَ البقاء في الضباب عند القتال بالضوء.',
    strategyTipEn: 'Control upper ledges; avoid Optics in thick fog.',
  },
  {
    id: 'arena-crystal-cave',
    regionId: 'region-astronomy-cosmos',
    biome: 'cave',
    nameAr: 'ميدان الكهف البلوري والصوتيات',
    nameEn: 'Crystal Cave Resonance Chamber',
    centerX: -24,
    centerZ: -86,
    radius: 26,
    favoredDisciplines: ['language_logic', 'magnetism'],
    environmentalRuleAr: 'مساحة ضيقة تعكس الموجات وتناسب القتال القريب والمنطق.',
    environmentalRuleEn: 'Tight cavern favors close-range Magnetism & Cipher reads.',
    strategyTipAr: 'المراوغة [C] حول أعمدة الكوارتز تكسر خط تصويب المنافس.',
    strategyTipEn: 'Evade [C] around quartz pillars to break rival sightlines.',
  },
  {
    id: 'arena-bio-harbor',
    regionId: 'region-bio-island',
    biome: 'island',
    nameAr: 'ميناء الجزيرة الحيوية والمصنع',
    nameEn: 'Bio-Island & Eco-Harbor',
    centerX: -84,
    centerZ: 24,
    radius: 38,
    favoredDisciplines: ['electricity', 'biology', 'chemistry'],
    environmentalRuleAr: 'المياه المحيطة ترفع مدى وتوصيل الكهرباء +24%.',
    environmentalRuleEn: 'Harbor water boosts Electricity conduction +24% and range +18%.',
    strategyTipAr: 'انتبه للسباحة عند استخدام الكهرباء، واستعن بدروع الأحياء تحت المطر.',
    strategyTipEn: 'Play river edges for conduction surges; pair Bio sustain in rain.',
  },
  {
    id: 'arena-robotics-hangar',
    regionId: 'region-tech-city',
    biome: 'lab',
    nameAr: 'حظيرة مختبر الروبوتات والطاقة',
    nameEn: 'Robotics & Energy Lab Hangar',
    centerX: 32,
    centerZ: -44,
    radius: 32,
    favoredDisciplines: ['electricity', 'language_logic'],
    environmentalRuleAr: 'منصات معايرة داخلية تتيح شحن الأدوات وتبديل الرنين بسرعة.',
    environmentalRuleEn: 'Calibrated indoor benches accelerate Overcharge & tactical resets.',
    strategyTipAr: 'فعّل المعايرة [T] قبل الاشتباك واكسر دروع الخصم بالرنين المضاد [Q].',
    strategyTipEn: 'Calibrate [T] before engaging and swap resonance [Q] to counter.',
  },
  {
    id: 'arena-sabaean-desert',
    regionId: 'region-heritage-civilizations',
    biome: 'desert',
    nameAr: 'واحة سبأ والصحراء التراثية',
    nameEn: 'Sabaean Desert Oasis Arena',
    centerX: 68,
    centerZ: 66,
    radius: 36,
    favoredDisciplines: ['optics', 'mechanics'],
    environmentalRuleAr: 'رؤية مفتوحة ونسيم صحراوي يعزز الاندفاع الحركي +15%.',
    environmentalRuleEn: 'Open sun sightlines and desert breeze boost Kinetic play +15%.',
    strategyTipAr: 'ابنِ حاجزًا هندسيًا عند غياب المباني واستفد من الزوايا الطويلة.',
    strategyTipEn: 'Deploy hex barriers in open dunes and exploit long angles.',
  },
  {
    id: 'arena-coastal-archipelago',
    regionId: 'region-bio-island',
    biome: 'coastal',
    nameAr: 'الساحل الشرقي وممر الجسور',
    nameEn: 'Coastal Bridge & River Corridor',
    centerX: 34,
    centerZ: 14,
    radius: 32,
    favoredDisciplines: ['electricity', 'chemistry'],
    environmentalRuleAr: 'الجسور تربط الضفتين مع إمكانية الغوص السطحي الآمن للمراوغة.',
    environmentalRuleEn: 'Bridge lanes meet shallow water for tactical swim/dive repositions.',
    strategyTipAr: 'استخدم الجسور للالتفاف أو الغطس السطحي لتجاوز خطوط التصويب.',
    strategyTipEn: 'Cross bridges to flank or duck into shallow water to break lock.',
  },
];

export function getCompetitiveArenaById(id: string): CompetitiveArenaDef | undefined {
  return COMPETITIVE_ARENAS.find((a) => a.id === id);
}

export function findNearestCompetitiveArena(x: number, z: number): CompetitiveArenaDef {
  let best = COMPETITIVE_ARENAS[0];
  let bestScore = Infinity;
  for (const arena of COMPETITIVE_ARENAS) {
    const dist = Math.hypot(x - arena.centerX, z - arena.centerZ);
    const norm = dist / Math.max(1, arena.radius);
    if (norm < bestScore) {
      bestScore = norm;
      best = arena;
    }
  }
  return best;
}



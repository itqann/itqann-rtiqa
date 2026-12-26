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
    buildingIds: ['obs-base', 'secret-vault-lab'],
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


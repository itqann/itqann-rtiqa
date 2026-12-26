/**
 * Rtiqa World — Global Multi-Continent & 64×64m Spatial Chunk Streaming Catalog
 *
 * Pure domain module (zero React / Three.js imports).
 * Supports scaling beyond 256×256m via declarative realm registration,
 * 64×64m chunk coordinate hashing, and async chunk manifest hydration.
 */

export const CHUNK_SIZE_METERS = 64;

export interface ChunkCoord {
  readonly cx: number;
  readonly cz: number;
}

export interface WorldChunkDef {
  readonly key: string;
  readonly realmId: string;
  readonly cx: number;
  readonly cz: number;
  readonly centerX: number;
  readonly centerZ: number;
  readonly biome: 'urban' | 'harbor' | 'mountain' | 'oasis' | 'archipelago';
  readonly difficultyTier: 1 | 2 | 3 | 4;
  readonly buildingIds: readonly string[];
  readonly rigIds: readonly string[];
}

export interface WorldRealmDef {
  readonly id: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly continentAr: string;
  readonly continentEn: string;
  readonly bounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly chunkSize: number;
  readonly accentHex: string;
  readonly defaultWeather: 'clear' | 'breeze' | 'rain' | 'fog';
}

export interface ChunkStreamingTelemetry {
  readonly realmId: string;
  readonly realmNameAr: string;
  readonly realmNameEn: string;
  readonly activeChunkKey: string;
  readonly chunkCoord: ChunkCoord;
  readonly loadedChunkCount: number;
  readonly registeredChunkCount: number;
  readonly registeredRealmCount: number;
}

const REALM_REGISTRY = new Map<string, WorldRealmDef>();
const CHUNK_MANIFEST_REGISTRY = new Map<string, WorldChunkDef>();

export function getChunkKey(x: number, z: number, chunkSize: number = CHUNK_SIZE_METERS): string {
  const cx = Math.floor(x / chunkSize);
  const cz = Math.floor(z / chunkSize);
  return `${cx}:${cz}`;
}

export function getChunkCoord(x: number, z: number, chunkSize: number = CHUNK_SIZE_METERS): ChunkCoord {
  return {
    cx: Math.floor(x / chunkSize),
    cz: Math.floor(z / chunkSize),
  };
}

export function registerWorldRealm(realm: WorldRealmDef): void {
  REALM_REGISTRY.set(realm.id, realm);
}

export function registerChunkManifest(chunk: WorldChunkDef): void {
  CHUNK_MANIFEST_REGISTRY.set(chunk.key, chunk);
}

export function getAllWorldRealms(): readonly WorldRealmDef[] {
  return Array.from(REALM_REGISTRY.values());
}

export function getRegisteredChunks(): readonly WorldChunkDef[] {
  return Array.from(CHUNK_MANIFEST_REGISTRY.values());
}

export function findActiveRealmAt(x: number, z: number): WorldRealmDef {
  for (const realm of REALM_REGISTRY.values()) {
    const b = realm.bounds;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      return realm;
    }
  }
  return CORE_REALMS[0];
}

/**
 * Computes active 64×64m streaming window centered on the explorer and returns
 * lightweight telemetry for 3D LOD culling and map display.
 */
export function streamChunksAt(
  x: number,
  z: number,
  loadRadiusChunks: number = 1,
): {
  readonly realm: WorldRealmDef;
  readonly activeChunkKey: string;
  readonly activeCoord: ChunkCoord;
  readonly visibleChunkKeys: readonly string[];
  readonly loadedChunks: readonly WorldChunkDef[];
  readonly telemetry: ChunkStreamingTelemetry;
} {
  const realm = findActiveRealmAt(x, z);
  const chunkSize = realm.chunkSize || CHUNK_SIZE_METERS;
  const activeCoord = getChunkCoord(x, z, chunkSize);
  const activeChunkKey = `${activeCoord.cx}:${activeCoord.cz}`;
  const visibleChunkKeys: string[] = [];
  const loadedChunks: WorldChunkDef[] = [];

  for (let dx = -loadRadiusChunks; dx <= loadRadiusChunks; dx++) {
    for (let dz = -loadRadiusChunks; dz <= loadRadiusChunks; dz++) {
      const cx = activeCoord.cx + dx;
      const cz = activeCoord.cz + dz;
      const key = `${cx}:${cz}`;
      visibleChunkKeys.push(key);
      const existing = CHUNK_MANIFEST_REGISTRY.get(key);
      if (existing) {
        loadedChunks.push(existing);
      } else {
        // Synthesize lightweight virtual chunk descriptor so worlds > 256×256m stream seamlessly
        loadedChunks.push({
          key,
          realmId: realm.id,
          cx,
          cz,
          centerX: cx * chunkSize + chunkSize * 0.5,
          centerZ: cz * chunkSize + chunkSize * 0.5,
          biome: realm.id === 'rtiqa-archipelago-horizon' ? 'archipelago' : 'urban',
          difficultyTier: Math.abs(cx) + Math.abs(cz) >= 3 ? 3 : 1,
          buildingIds: [],
          rigIds: [],
        });
      }
    }
  }

  return {
    realm,
    activeChunkKey,
    activeCoord,
    visibleChunkKeys,
    loadedChunks,
    telemetry: {
      realmId: realm.id,
      realmNameAr: realm.nameAr,
      realmNameEn: realm.nameEn,
      activeChunkKey,
      chunkCoord: activeCoord,
      loadedChunkCount: loadedChunks.length,
      registeredChunkCount: CHUNK_MANIFEST_REGISTRY.size,
      registeredRealmCount: REALM_REGISTRY.size,
    },
  };
}

/**
 * Async chunk manifest loader so future continents or remote regions can hydrate
 * incrementally without blocking main-thread rendering or hardcoding every map upfront.
 */
export async function loadAsyncChunkManifest(
  loader: () => Promise<{ realms?: readonly WorldRealmDef[]; chunks: readonly WorldChunkDef[] }>,
): Promise<{ realmsLoaded: number; chunksLoaded: number }> {
  const payload = await loader();
  let realmsLoaded = 0;
  for (const r of payload.realms ?? []) {
    registerWorldRealm(r);
    realmsLoaded++;
  }
  for (const c of payload.chunks) {
    registerChunkManifest(c);
  }
  return { realmsLoaded, chunksLoaded: payload.chunks.length };
}

const CORE_REALMS: readonly WorldRealmDef[] = [
  {
    id: 'rtiqa-metropolis-core',
    nameAr: 'قارة رتقاء الرئيسية (المدن والأكاديمية)',
    nameEn: 'Rtiqa Core Continent (Metropolis & Academy)',
    continentAr: 'أرض رتقاء الوسطى',
    continentEn: 'Central Rtiqa Mainland',
    bounds: { minX: -128, maxX: 128, minZ: -128, maxZ: 128 },
    chunkSize: CHUNK_SIZE_METERS,
    accentHex: '#0d9488',
    defaultWeather: 'clear',
  },
  {
    id: 'rtiqa-archipelago-horizon',
    nameAr: 'أرخبيل الأفق العلمي الشرقي',
    nameEn: 'Eastern Horizon Science Archipelago',
    continentAr: 'أرخبيل الأفق',
    continentEn: 'Horizon Outer Archipelago',
    bounds: { minX: 128, maxX: 384, minZ: -128, maxZ: 128 },
    chunkSize: CHUNK_SIZE_METERS,
    accentHex: '#06b6d4',
    defaultWeather: 'breeze',
  },
  {
    id: 'rtiqa-celestial-basin',
    nameAr: 'حوض السديم والمرصد الشمالي البعيد',
    nameEn: 'Northern Celestial Observatory Basin',
    continentAr: 'القطب المعرفي الشمالي',
    continentEn: 'Northern Celestial Basin',
    bounds: { minX: -128, maxX: 128, minZ: -384, maxZ: -128 },
    chunkSize: CHUNK_SIZE_METERS,
    accentHex: '#8b5cf6',
    defaultWeather: 'clear',
  },
];

for (const realm of CORE_REALMS) {
  registerWorldRealm(realm);
}

// Seed the 4×4 core 64×64m grid chunks covering -128..128 seamlessly
for (let cx = -2; cx <= 1; cx++) {
  for (let cz = -2; cz <= 1; cz++) {
    const biome: WorldChunkDef['biome'] =
      cz === -2 ? 'mountain' : cx === -2 ? 'harbor' : cx === 1 && cz === 1 ? 'oasis' : 'urban';
    registerChunkManifest({
      key: `${cx}:${cz}`,
      realmId: 'rtiqa-metropolis-core',
      cx,
      cz,
      centerX: cx * CHUNK_SIZE_METERS + 32,
      centerZ: cz * CHUNK_SIZE_METERS + 32,
      biome,
      difficultyTier: Math.abs(cx) + Math.abs(cz) >= 2 ? 2 : 1,
      buildingIds: [],
      rigIds: [],
    });
  }
}

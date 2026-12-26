/**
 * Rtiqa World — Commercial-Safe 3D Asset & GLTF Hybrid Registry
 *
 * Manages verified CC0 / MIT / procedural studio assets and optional runtime
 * `.glb`/`.gltf` hydration via Three.js `GLTFLoader` with automatic procedural
 * fallback and full GPU disposal helpers.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type ApprovedAssetLicense = 'CC0-1.0' | 'MIT' | 'OFL-1.1' | 'ORIGINAL-PROCEDURAL';

export interface CommercialAssetEntry {
  readonly id: string;
  readonly category: 'prop' | 'apparatus' | 'architecture' | 'character' | 'vehicle';
  readonly license: ApprovedAssetLicense;
  readonly authorOrSource: string;
  readonly sourceUrl?: string;
  readonly gltfUrl?: string;
  readonly proceduralBuilderKey: string;
}

const COMMERCIAL_ASSET_MANIFEST = new Map<string, CommercialAssetEntry>();

const CORE_ASSET_MANIFEST: readonly CommercialAssetEntry[] = [
  {
    id: 'prop-study-desk',
    category: 'prop',
    license: 'ORIGINAL-PROCEDURAL',
    authorOrSource: 'Rtiqa Studio Procedural PBR',
    proceduralBuilderKey: 'home-study-desk',
  },
  {
    id: 'prop-home-shutters',
    category: 'architecture',
    license: 'ORIGINAL-PROCEDURAL',
    authorOrSource: 'Rtiqa Studio Procedural PBR',
    proceduralBuilderKey: 'hinged-window-shutters',
  },
  {
    id: 'apparatus-optical-bench',
    category: 'apparatus',
    license: 'ORIGINAL-PROCEDURAL',
    authorOrSource: 'Rtiqa Studio Scientific Rig',
    proceduralBuilderKey: 'mirror_bench',
  },
  {
    id: 'apparatus-ohm-pylon',
    category: 'apparatus',
    license: 'ORIGINAL-PROCEDURAL',
    authorOrSource: 'Rtiqa Studio Scientific Rig',
    proceduralBuilderKey: 'ohm_pylon',
  },
  {
    id: 'apparatus-chemistry-titration',
    category: 'apparatus',
    license: 'ORIGINAL-PROCEDURAL',
    authorOrSource: 'Rtiqa Studio Scientific Rig',
    proceduralBuilderKey: 'acid_base_ph',
  },
  {
    id: 'apparatus-clinic-vitals',
    category: 'apparatus',
    license: 'ORIGINAL-PROCEDURAL',
    authorOrSource: 'Rtiqa Studio Scientific Rig',
    proceduralBuilderKey: 'hospital_vitals',
  },
  {
    id: 'apparatus-greenhouse-hydro',
    category: 'apparatus',
    license: 'ORIGINAL-PROCEDURAL',
    authorOrSource: 'Rtiqa Studio Scientific Rig',
    proceduralBuilderKey: 'farm_irrigation',
  },
  {
    id: 'apparatus-factory-turbine',
    category: 'apparatus',
    license: 'ORIGINAL-PROCEDURAL',
    authorOrSource: 'Rtiqa Studio Scientific Rig',
    proceduralBuilderKey: 'factory_turbine',
  },
  {
    id: 'apparatus-market-scale',
    category: 'apparatus',
    license: 'ORIGINAL-PROCEDURAL',
    authorOrSource: 'Rtiqa Studio Scientific Rig',
    proceduralBuilderKey: 'market_scale',
  },
  {
    id: 'apparatus-library-astrolabe',
    category: 'apparatus',
    license: 'ORIGINAL-PROCEDURAL',
    authorOrSource: 'Rtiqa Studio Scientific Rig',
    proceduralBuilderKey: 'library_cipher',
  },
  {
    id: 'apparatus-robotics-servo',
    category: 'apparatus',
    license: 'ORIGINAL-PROCEDURAL',
    authorOrSource: 'Rtiqa Studio Scientific Rig',
    proceduralBuilderKey: 'lab_servo',
  },
  {
    id: 'apparatus-observatory-telescope',
    category: 'apparatus',
    license: 'ORIGINAL-PROCEDURAL',
    authorOrSource: 'Rtiqa Studio Scientific Rig',
    proceduralBuilderKey: 'obs_telescope',
  },
  {
    id: 'apparatus-quantum-phase',
    category: 'apparatus',
    license: 'ORIGINAL-PROCEDURAL',
    authorOrSource: 'Rtiqa Studio Scientific Rig',
    proceduralBuilderKey: 'quantum_phase',
  },
  // Bundled CC0-1.0 Quaternius rigged humanoids, nature, streetscape & vessels
  {
    id: 'char-explorer-casual',
    category: 'character',
    license: 'CC0-1.0',
    authorOrSource: 'Quaternius — Modular Men (CC0-1.0)',
    sourceUrl: 'https://quaternius.com/',
    gltfUrl: '/assets/models/explorer_casual.glb',
    proceduralBuilderKey: 'explorer_casual',
  },
  {
    id: 'char-explorer-adventurer',
    category: 'character',
    license: 'CC0-1.0',
    authorOrSource: 'Quaternius — Modular Men (CC0-1.0)',
    sourceUrl: 'https://quaternius.com/',
    gltfUrl: '/assets/models/explorer_adventurer.glb',
    proceduralBuilderKey: 'explorer_adventurer',
  },
  {
    id: 'char-explorer-scholar-f',
    category: 'character',
    license: 'CC0-1.0',
    authorOrSource: 'Quaternius — Modular Women (CC0-1.0)',
    sourceUrl: 'https://quaternius.com/',
    gltfUrl: '/assets/models/explorer_scholar_f.glb',
    proceduralBuilderKey: 'explorer_scholar_f',
  },
  {
    id: 'prop-tree-1',
    category: 'prop',
    license: 'CC0-1.0',
    authorOrSource: 'Quaternius — Simple Nature Pack (CC0-1.0)',
    sourceUrl: 'https://quaternius.com/',
    gltfUrl: '/assets/models/tree_1.glb',
    proceduralBuilderKey: 'tree_1',
  },
  {
    id: 'prop-tree-2',
    category: 'prop',
    license: 'CC0-1.0',
    authorOrSource: 'Quaternius — Simple Nature Pack (CC0-1.0)',
    sourceUrl: 'https://quaternius.com/',
    gltfUrl: '/assets/models/tree_2.glb',
    proceduralBuilderKey: 'tree_2',
  },
  {
    id: 'prop-tree-3',
    category: 'prop',
    license: 'CC0-1.0',
    authorOrSource: 'Quaternius — Simple Nature Pack (CC0-1.0)',
    sourceUrl: 'https://quaternius.com/',
    gltfUrl: '/assets/models/tree_3.glb',
    proceduralBuilderKey: 'tree_3',
  },
  {
    id: 'prop-tree-4',
    category: 'prop',
    license: 'CC0-1.0',
    authorOrSource: 'Quaternius — Simple Nature Pack (CC0-1.0)',
    sourceUrl: 'https://quaternius.com/',
    gltfUrl: '/assets/models/tree_4.glb',
    proceduralBuilderKey: 'tree_4',
  },
  {
    id: 'prop-bush-1',
    category: 'prop',
    license: 'CC0-1.0',
    authorOrSource: 'Quaternius — Simple Nature Pack (CC0-1.0)',
    sourceUrl: 'https://quaternius.com/',
    gltfUrl: '/assets/models/bush_1.glb',
    proceduralBuilderKey: 'bush_1',
  },
  {
    id: 'prop-rock-1',
    category: 'prop',
    license: 'CC0-1.0',
    authorOrSource: 'Quaternius — Simple Nature Pack (CC0-1.0)',
    sourceUrl: 'https://quaternius.com/',
    gltfUrl: '/assets/models/rock_1.glb',
    proceduralBuilderKey: 'rock_1',
  },
  {
    id: 'prop-streetlight-single',
    category: 'architecture',
    license: 'CC0-1.0',
    authorOrSource: 'Quaternius — Modular Streets Pack (CC0-1.0)',
    sourceUrl: 'https://quaternius.com/',
    gltfUrl: '/assets/models/streetlight_single.glb',
    proceduralBuilderKey: 'streetlight_single',
  },
  {
    id: 'vehicle-boat-sail',
    category: 'vehicle',
    license: 'CC0-1.0',
    authorOrSource: 'Quaternius — Ships Pack (CC0-1.0)',
    sourceUrl: 'https://quaternius.com/',
    gltfUrl: '/assets/models/boat_sail.glb',
    proceduralBuilderKey: 'boat_sail',
  },
  {
    id: 'vehicle-boat-row',
    category: 'vehicle',
    license: 'CC0-1.0',
    authorOrSource: 'Quaternius — Ships Pack (CC0-1.0)',
    sourceUrl: 'https://quaternius.com/',
    gltfUrl: '/assets/models/boat_row.glb',
    proceduralBuilderKey: 'boat_row',
  },
];

for (const entry of CORE_ASSET_MANIFEST) {
  COMMERCIAL_ASSET_MANIFEST.set(entry.id, entry);
}

let sharedGltfLoader: GLTFLoader | null = null;
function getGltfLoader(): GLTFLoader {
  if (!sharedGltfLoader) {
    sharedGltfLoader = new GLTFLoader();
  }
  return sharedGltfLoader;
}

export function registerCommercialAsset(entry: CommercialAssetEntry): void {
  COMMERCIAL_ASSET_MANIFEST.set(entry.id, entry);
}

export function getCommercialAssetManifest(): readonly CommercialAssetEntry[] {
  return Array.from(COMMERCIAL_ASSET_MANIFEST.values());
}

/**
 * Loads an approved commercial `.glb`/`.gltf` model when configured with an
 * explicit `gltfUrl`, cleanly falling back to the synchronous procedural 3D
 * assembly whenever running offline, headless, or without external CDN files.
 */
export async function loadCommercialGltfOrFallback(
  assetId: string,
  buildFallback: () => THREE.Group,
): Promise<{ group: THREE.Group; usedGltf: boolean; license: ApprovedAssetLicense }> {
  const entry = COMMERCIAL_ASSET_MANIFEST.get(assetId);
  if (!entry || !entry.gltfUrl) {
    return {
      group: buildFallback(),
      usedGltf: false,
      license: entry?.license ?? 'ORIGINAL-PROCEDURAL',
    };
  }
  try {
    const gltf = await getGltfLoader().loadAsync(entry.gltfUrl);
    const root = new THREE.Group();
    root.name = `gltf-${assetId}`;
    root.add(gltf.scene);
    return {
      group: root,
      usedGltf: true,
      license: entry.license,
    };
  } catch {
    return {
      group: buildFallback(),
      usedGltf: false,
      license: entry.license,
    };
  }
}

/**
 * Deterministically disposes every BufferGeometry, Material, and Texture inside
 * a 3D asset subtree so scene rebuilds and chunk unloads stay leak-free.
 */
export function disposeAssetGroup(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const meshLike = obj as unknown as {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    if (meshLike.geometry && !geometries.has(meshLike.geometry)) {
      geometries.add(meshLike.geometry);
    }
    if (meshLike.material) {
      const matList = Array.isArray(meshLike.material) ? meshLike.material : [meshLike.material];
      for (const m of matList) {
        if (materials.has(m)) continue;
        materials.add(m);
        const rec = m as unknown as Record<string, unknown>;
        for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
          const tex = rec[key];
          if (tex && tex instanceof THREE.Texture && !textures.has(tex)) {
            textures.add(tex);
          }
        }
      }
    }
  });

  for (const g of geometries) g.dispose();
  for (const t of textures) t.dispose();
  for (const m of materials) m.dispose();
}

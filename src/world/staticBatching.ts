import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

interface BatchBucket {
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  meshes: THREE.Mesh[];
}

function getMaterialSignature(mat: THREE.Material, dynamicMaterials?: Set<THREE.Material>): string {
  if (dynamicMaterials?.has(mat)) return `dyn:${mat.uuid}`;
  if (mat instanceof THREE.MeshPhysicalMaterial) {
    return [
      'phys',
      mat.color.getHexString(),
      mat.emissive.getHexString(),
      mat.emissiveIntensity.toFixed(2),
      mat.roughness.toFixed(2),
      mat.metalness.toFixed(2),
      mat.clearcoat.toFixed(2),
      mat.clearcoatRoughness.toFixed(2),
      mat.opacity.toFixed(2),
      mat.transparent ? 1 : 0,
      mat.alphaTest.toFixed(2),
      mat.side,
      mat.flatShading ? 1 : 0,
      mat.vertexColors ? 1 : 0,
      mat.map?.uuid ?? '',
      mat.normalMap?.uuid ?? '',
    ].join('|');
  }
  if (mat instanceof THREE.MeshStandardMaterial) {
    return [
      'std',
      mat.color.getHexString(),
      mat.emissive.getHexString(),
      mat.emissiveIntensity.toFixed(2),
      mat.roughness.toFixed(2),
      mat.metalness.toFixed(2),
      mat.opacity.toFixed(2),
      mat.transparent ? 1 : 0,
      mat.alphaTest.toFixed(2),
      mat.side,
      mat.flatShading ? 1 : 0,
      mat.vertexColors ? 1 : 0,
      mat.map?.uuid ?? '',
      mat.normalMap?.uuid ?? '',
      mat.roughnessMap?.uuid ?? '',
      mat.metalnessMap?.uuid ?? '',
      mat.emissiveMap?.uuid ?? '',
      mat.alphaMap?.uuid ?? '',
    ].join('|');
  }
  if (mat instanceof THREE.MeshBasicMaterial) {
    return [
      'basic',
      mat.color.getHexString(),
      mat.opacity.toFixed(2),
      mat.transparent ? 1 : 0,
      mat.side,
      mat.vertexColors ? 1 : 0,
      mat.map?.uuid ?? '',
    ].join('|');
  }
  return `uid:${mat.uuid}`;
}

function normalizeGeometry(
  src: THREE.BufferGeometry,
  worldMatrix: THREE.Matrix4,
  preserveColor: boolean,
): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src.clone();
  g.applyMatrix4(worldMatrix);

  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }

  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv' && !(preserveColor && key === 'color')) {
      g.deleteAttribute(key);
    }
  }
  return g;
}

/**
 * Merges static meshes sharing the same material visual signature and shadow flags
 * into single draw calls while keeping dynamic materials and singletons intact.
 */
export function batchStaticMeshesByMaterial(
  root: THREE.Object3D,
  skipObjects: Set<THREE.Object3D>,
  dynamicMaterials?: Set<THREE.Material>,
  relativeTo?: THREE.Object3D,
): { mergedMeshes: number; sourceMeshes: number; group: THREE.Group } {
  root.updateMatrixWorld(true);
  const invRelative = relativeTo ? relativeTo.matrixWorld.clone().invert() : null;

  const isSkipped = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (skipObjects.has(cur) || cur.userData?.dynamic === true) return true;
      cur = cur.parent;
    }
    return false;
  };

  const buckets = new Map<string, BatchBucket>();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj instanceof THREE.InstancedMesh) return;
    if (isSkipped(obj)) return;
    if (Array.isArray(obj.material)) return;
    if (!obj.visible) return;
    if (!obj.geometry?.attributes.position || !obj.geometry?.attributes.normal) return;
    if (obj.material instanceof THREE.ShaderMaterial) return;

    const hasColor = obj.geometry.attributes.color ? 1 : 0;
    const mat = obj.material;
    const sig = getMaterialSignature(mat, dynamicMaterials);
    const key = `${sig}::c${hasColor}::${obj.castShadow ? 1 : 0}::${obj.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(obj);
  });

  const batchGroup = new THREE.Group();
  batchGroup.name = 'rtiqa-static-batched-world';
  let mergedMeshes = 0;
  let sourceMeshes = 0;
  const toRemove: THREE.Mesh[] = [];
  const unusedMaterials = new Set<THREE.Material>();

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;
    const geos = bucket.meshes.map((m) => {
      const mat4 = invRelative ? invRelative.clone().multiply(m.matrixWorld) : m.matrixWorld;
      return normalizeGeometry(m.geometry, mat4, Boolean(m.geometry.attributes.color));
    });
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    batchGroup.add(mesh);
    mergedMeshes += 1;
    sourceMeshes += bucket.meshes.length;
    for (const m of bucket.meshes) {
      toRemove.push(m);
      if (!Array.isArray(m.material) && m.material !== bucket.material && !dynamicMaterials?.has(m.material)) {
        unusedMaterials.add(m.material);
      }
    }
  }

  const disposedGeos = new Set<THREE.BufferGeometry>();
  for (const m of toRemove) {
    if (m.parent) m.parent.remove(m);
    if (!disposedGeos.has(m.geometry)) {
      disposedGeos.add(m.geometry);
      m.geometry.dispose();
    }
  }
  for (const mat of unusedMaterials) {
    mat.dispose();
  }

  return { mergedMeshes, sourceMeshes, group: batchGroup };
}

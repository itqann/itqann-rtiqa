/**
 * Rtiqa World — CC0-1.0 Quaternius GLTF/GLB Asset Hydrator & 49-Bone Animator
 *
 * Progressively hydrates local commercial-safe `.glb` models from
 * `/public/assets/models/` with automatic height normalization, bottom-center
 * grounding, appearance tinting, bone-driven skeletal animation, and clean
 * fallback to synchronous procedural geometry if offline or unavailable.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ExplorerAppearance } from '../core/catalog';
import { AssetStreamBudget, solveHumanoidPose } from './assetLodManager';

export type HumanoidModelKey = 'explorer_casual' | 'explorer_adventurer' | 'explorer_scholar_f';

export const GLTF_MODEL_PATHS = {
  explorer_casual: '/assets/models/explorer_casual.glb',
  explorer_adventurer: '/assets/models/explorer_adventurer.glb',
  explorer_scholar_f: '/assets/models/explorer_scholar_f.glb',
  tree_1: '/assets/models/tree_1.glb',
  tree_2: '/assets/models/tree_2.glb',
  tree_3: '/assets/models/tree_3.glb',
  tree_4: '/assets/models/tree_4.glb',
  bush_1: '/assets/models/bush_1.glb',
  rock_1: '/assets/models/rock_1.glb',
  streetlight_single: '/assets/models/streetlight_single.glb',
  boat_sail: '/assets/models/boat_sail.glb',
  boat_row: '/assets/models/boat_row.glb',
} as const;

export type GltfAssetKey = keyof typeof GLTF_MODEL_PATHS;

export interface HumanoidBoneSet {
  hips?: THREE.Bone;
  torso?: THREE.Bone;
  chest?: THREE.Bone;
  head?: THREE.Bone;
  upperArmL?: THREE.Bone;
  lowerArmL?: THREE.Bone;
  upperArmR?: THREE.Bone;
  lowerArmR?: THREE.Bone;
  upperLegL?: THREE.Bone;
  lowerLegL?: THREE.Bone;
  upperLegR?: THREE.Bone;
  lowerLegR?: THREE.Bone;
  restQuats: Map<THREE.Bone, THREE.Quaternion>;
  restWrapperQuats: Map<THREE.Bone, THREE.Quaternion>;
  restHipsPos?: THREE.Vector3;
}

export interface HydratedGltfRig {
  key: HumanoidModelKey;
  scene: THREE.Group;
  bones: HumanoidBoneSet;
  clothingMats: THREE.MeshStandardMaterial[];
  pantsMats: THREE.MeshStandardMaterial[];
  skinMats: THREE.MeshStandardMaterial[];
  hairMats: THREE.MeshStandardMaterial[];
  walkPhase: number;
}

const loader = new GLTFLoader();
const templateCache = new Map<GltfAssetKey, THREE.Group>();
const inflightLoads = new Map<GltfAssetKey, Promise<THREE.Group | null>>();
const templateInstanceRefs = new Map<GltfAssetKey, number>();
export const worldAssetBudget = new AssetStreamBudget(32 * 1024 * 1024);

const _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _tmpQuat = new THREE.Quaternion();
const _tmpQuat2 = new THREE.Quaternion();
const _invRestWrap = new THREE.Quaternion();
const _targetQuat = new THREE.Quaternion();
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);

function estimateSceneBytes(key: GltfAssetKey): number {
  if (key === 'explorer_adventurer') return 1_272_560;
  if (key === 'explorer_casual') return 785_308;
  if (key === 'explorer_scholar_f') return 804_896;
  if (key === 'streetlight_single') return 58_844;
  if (key === 'boat_sail') return 58_132;
  if (key === 'boat_row') return 11_828;
  return 35_000;
}

export async function loadGltfTemplate(key: GltfAssetKey): Promise<THREE.Group | null> {
  const cached = templateCache.get(key);
  if (cached) {
    worldAssetBudget.touch(key);
    return cached;
  }
  const existing = inflightLoads.get(key);
  if (existing) return existing;

  const promise = (async (): Promise<THREE.Group | null> => {
    try {
      const gltf = await loader.loadAsync(GLTF_MODEL_PATHS[key]);
      const root = gltf.scene;
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.castShadow = true;
          m.receiveShadow = true;
        }
      });
      templateCache.set(key, root);
      worldAssetBudget.register(key, estimateSceneBytes(key), key.startsWith('explorer_') ? 3 : 2);
      return root;
    } catch {
      return null;
    } finally {
      inflightLoads.delete(key);
    }
  })();

  inflightLoads.set(key, promise);
  return promise;
}

function findBone(root: THREE.Object3D, names: string[]): THREE.Bone | undefined {
  const normalized = new Set(names.map((n) => n.replace(/\./g, '')));
  let found: THREE.Bone | undefined;
  root.traverse((obj) => {
    if (found) return;
    if ((obj as THREE.Bone).isBone && normalized.has(obj.name.replace(/\./g, ''))) {
      found = obj as THREE.Bone;
    }
  });
  return found;
}

/**
 * Instantiates a normalized, bottom-center grounded CC0-1.0 Quaternius humanoid
 * with its own cloned skeleton & tintable PBR materials.
 */
export async function instantiateGltfHumanoid(
  key: HumanoidModelKey,
  targetHeight = 1.78,
): Promise<HydratedGltfRig | null> {
  const template = await loadGltfTemplate(key);
  if (!template) return null;

  // Keep template pinned while cloned skeletal rigs share its BufferGeometry references.
  templateInstanceRefs.set(key, (templateInstanceRefs.get(key) ?? 0) + 1);
  worldAssetBudget.register(key, estimateSceneBytes(key), 3);
  const cloned = SkeletonUtils.clone(template) as THREE.Group;

  // Normalize height to `targetHeight` and ground feet cleanly on Y=0
  cloned.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(cloned);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const wrapper = new THREE.Group();
  wrapper.name = `gltf-humanoid-${key}`;
  const scale = size.y > 0.01 ? targetHeight / size.y : 1;
  cloned.scale.multiplyScalar(scale);
  cloned.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(cloned);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  cloned.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
  wrapper.add(cloned);
  wrapper.updateMatrixWorld(true);

  // Clone materials per-instance so each explorer/NPC can wear custom colors
  const clothingMats: THREE.MeshStandardMaterial[] = [];
  const pantsMats: THREE.MeshStandardMaterial[] = [];
  const skinMats: THREE.MeshStandardMaterial[] = [];
  const hairMats: THREE.MeshStandardMaterial[] = [];
  const matCloneMap = new Map<THREE.Material, THREE.Material>();

  cloned.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const nextMats = mats.map((m) => {
      if (!m) return m;
      const existing = matCloneMap.get(m);
      if (existing) return existing;
      const clonedMat = m.clone() as THREE.MeshStandardMaterial;
      if (clonedMat.isMeshStandardMaterial) {
        clonedMat.roughness = Math.max(0.32, Math.min(0.88, clonedMat.roughness));
        const nameL = (clonedMat.name || '').toLowerCase();
        const meshL = (mesh.name || '').toLowerCase();
        if (nameL.includes('skin')) skinMats.push(clonedMat);
        else if (nameL.includes('hair') || nameL.includes('eyebrow')) hairMats.push(clonedMat);
        else if (meshL.includes('legs') || nameL.includes('lightblue') || nameL === 'grey') pantsMats.push(clonedMat);
        else if (meshL.includes('body') && !nameL.includes('white') && !nameL.includes('black')) {
          clothingMats.push(clonedMat);
        } else if (nameL.includes('green') || nameL.includes('purple') || nameL.includes('orange')) {
          clothingMats.push(clonedMat);
        }
      }
      matCloneMap.set(m, clonedMat);
      return clonedMat;
    });
    mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
  });

  const restQuats = new Map<THREE.Bone, THREE.Quaternion>();
  const restWrapperQuats = new Map<THREE.Bone, THREE.Quaternion>();
  const hips = findBone(cloned, ['Hips']);
  const torso = findBone(cloned, ['Torso', 'Abdomen']);
  const chest = findBone(cloned, ['Chest']);
  const head = findBone(cloned, ['Head']);
  const upperArmL = findBone(cloned, ['UpperArm.L', 'UpperArmL']);
  const lowerArmL = findBone(cloned, ['LowerArm.L', 'LowerArmL']);
  const upperArmR = findBone(cloned, ['UpperArm.R', 'UpperArmR']);
  const lowerArmR = findBone(cloned, ['LowerArm.R', 'LowerArmR']);
  const upperLegL = findBone(cloned, ['UpperLeg.L', 'UpperLegL']);
  const lowerLegL = findBone(cloned, ['LowerLeg.L', 'LowerLegL']);
  const upperLegR = findBone(cloned, ['UpperLeg.R', 'UpperLegR']);
  const lowerLegR = findBone(cloned, ['LowerLeg.R', 'LowerLegR']);

  for (const b of [
    hips, torso, chest, head,
    upperArmL, lowerArmL, upperArmR, lowerArmR,
    upperLegL, lowerLegL, upperLegR, lowerLegR,
  ]) {
    if (b) {
      restQuats.set(b, b.quaternion.clone());
      const wrapQ = new THREE.Quaternion();
      b.getWorldQuaternion(wrapQ);
      restWrapperQuats.set(b, wrapQ);
    }
  }

  return {
    key,
    scene: wrapper,
    bones: {
      hips,
      torso,
      chest,
      head,
      upperArmL,
      lowerArmL,
      upperArmR,
      lowerArmR,
      upperLegL,
      lowerLegL,
      upperLegR,
      lowerLegR,
      restQuats,
      restWrapperQuats,
      restHipsPos: hips ? hips.position.clone() : undefined,
    },
    clothingMats,
    pantsMats,
    skinMats,
    hairMats,
    walkPhase: 0,
  };
}

export function applyAppearanceToGltfRig(
  rig: HydratedGltfRig,
  appearance: ExplorerAppearance,
): void {
  for (const m of rig.clothingMats) m.color.set(appearance.jacketColor);
  for (const m of rig.pantsMats) m.color.set(appearance.pantsColor);
  for (const m of rig.skinMats) m.color.set(appearance.skinColor);
  for (const m of rig.hairMats) m.color.set(appearance.hairColor);
}

/**
 * Applies a rotation expressed in the **character's anatomical space**
 * (+X = left, +Y = up, +Z = forward) regardless of Blender/FBX bone roll.
 */
function rotateBoneCharSpace(
  bone: THREE.Bone | undefined,
  bones: HumanoidBoneSet,
  deltaCharQ: THREE.Quaternion,
  blend: number,
): void {
  if (!bone) return;
  const restLocal = bones.restQuats.get(bone);
  const restWrap = bones.restWrapperQuats.get(bone);
  if (!restLocal || !restWrap) return;
  _invRestWrap.copy(restWrap).invert();
  _targetQuat.copy(restLocal).multiply(_invRestWrap).multiply(deltaCharQ).multiply(restWrap);
  bone.quaternion.slerp(_targetQuat, blend);
}

function rotateEulerCharSpace(
  bone: THREE.Bone | undefined,
  bones: HumanoidBoneSet,
  rx: number,
  ry: number,
  rz: number,
  blend: number,
): void {
  _tmpEuler.set(rx, ry, rz, 'YXZ');
  _tmpQuat.setFromEuler(_tmpEuler);
  rotateBoneCharSpace(bone, bones, _tmpQuat, blend);
}

function rotateArmCharSpace(
  bone: THREE.Bone | undefined,
  bones: HumanoidBoneSet,
  lowerAngleZ: number,
  pitchX: number,
  blend: number,
): void {
  // First lower arm from T-pose along Z, then swing forward/back along character X
  _tmpQuat.setFromAxisAngle(_axisZ, lowerAngleZ);
  _tmpQuat2.setFromAxisAngle(_axisX, pitchX);
  _tmpQuat2.multiply(_tmpQuat);
  rotateBoneCharSpace(bone, bones, _tmpQuat2, blend);
}

export function animateGltfHumanoid(
  rig: HydratedGltfRig,
  elapsed: number,
  dt: number,
  opts: {
    speed: number;
    sprinting: boolean;
    crouching: boolean;
    swimming: boolean;
    skydiving: boolean;
    parachuteOpen: boolean;
    downed: boolean;
    casting: boolean;
    waving?: boolean;
    dodging?: boolean;
    climbing?: boolean;
    sitting?: boolean;
  },
): void {
  const safeDt = Math.min(0.05, dt);
  if (opts.speed > 0.2) {
    rig.walkPhase += Math.max(0.8, opts.speed) * safeDt * (opts.crouching ? 1.55 : 1.78);
  }
  const pose = solveHumanoidPose({
    ...opts,
    phase: rig.walkPhase,
    elapsed,
  });
  // Snap quickly on first few frames so characters never appear briefly in T-pose
  const blend = 1 - Math.exp(-18 * Math.max(0.016, safeDt));
  const { bones } = rig;

  if (bones.hips && bones.restHipsPos) {
    // Hips bone is in unscaled armature local space (~100x smaller than world meters)
    bones.hips.position.y = THREE.MathUtils.lerp(
      bones.hips.position.y,
      bones.restHipsPos.y + pose.hipsYOffset * 0.01,
      blend,
    );
  }

  // Spine & Head in anatomical character space (+X left, +Y up, +Z forward)
  rotateEulerCharSpace(bones.torso, bones, pose.torsoPitch * 0.65, pose.torsoYaw * 0.65, pose.torsoRoll * 0.5, blend);
  rotateEulerCharSpace(bones.chest, bones, pose.torsoPitch * 0.35, pose.torsoYaw * 0.35, pose.torsoRoll * 0.5, blend);
  rotateEulerCharSpace(bones.head, bones, pose.headPitch, pose.headYaw, 0, blend);

  // Legs: negative X swings leg forward (-Y -> +Z); positive X bends knee backward (-Y -> -Z)
  rotateEulerCharSpace(bones.upperLegL, bones, pose.leftLegPitch, 0, 0, blend);
  rotateEulerCharSpace(bones.upperLegR, bones, pose.rightLegPitch, 0, 0, blend);
  rotateEulerCharSpace(bones.lowerLegL, bones, pose.leftKneePitch, 0, 0, blend);
  rotateEulerCharSpace(bones.lowerLegR, bones, pose.rightKneePitch, 0, 0, blend);

  // Arms: Quaternius rest is T-pose (+X left arm, -X right arm).
  // Lower ~84 deg (-1.47 rad L, +1.47 rad R) so arms hang naturally alongside torso.
  const armRestDown = 1.47;
  rotateArmCharSpace(bones.upperArmL, bones, -armRestDown + pose.leftArmRoll, pose.leftArmPitch, blend);
  rotateArmCharSpace(bones.upperArmR, bones, armRestDown + pose.rightArmRoll, pose.rightArmPitch, blend);
  rotateEulerCharSpace(bones.lowerArmL, bones, pose.leftElbowPitch, 0, 0, blend);
  rotateEulerCharSpace(bones.lowerArmR, bones, pose.rightElbowPitch, 0, 0, blend);
}

/**
 * Clones a normalized static CC0-1.0 GLTF prop (tree, bush, rock, streetlight, boat)
 * scaled to `targetHeight` and grounded flush at Y=0.
 */
export async function instantiateStaticGltfProp(
  key: GltfAssetKey,
  targetHeight: number,
  options?: { colorTint?: number; foliageTint?: number },
): Promise<THREE.Group | null> {
  const template = await loadGltfTemplate(key);
  if (!template) return null;

  // Keep template pinned while cloned scene meshes share its BufferGeometry references.
  templateInstanceRefs.set(key, (templateInstanceRefs.get(key) ?? 0) + 1);
  worldAssetBudget.register(key, estimateSceneBytes(key), 2);
  const cloned = template.clone(true);
  cloned.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(cloned);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = size.y > 0.01 ? targetHeight / size.y : 1;

  const wrapper = new THREE.Group();
  wrapper.name = `gltf-prop-${key}`;
  cloned.scale.multiplyScalar(scale);
  cloned.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(cloned);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);
  cloned.position.set(-center.x, -scaledBox.min.y, -center.z);

  if (options?.colorTint !== undefined || options?.foliageTint !== undefined) {
    cloned.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const m = obj as THREE.Mesh;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const clonedMats = mats.map((orig) => {
        const c = orig.clone() as THREE.MeshStandardMaterial;
        const nameL = (c.name || '').toLowerCase();
        if (options.foliageTint !== undefined && (nameL.includes('leaf') || nameL.includes('leave') || nameL.includes('grass'))) {
          c.color.setHex(options.foliageTint);
        } else if (options.colorTint !== undefined) {
          c.color.setHex(options.colorTint);
        }
        c.roughness = Math.max(0.45, Math.min(0.95, c.roughness));
        return c;
      });
      m.material = Array.isArray(m.material) ? clonedMats : clonedMats[0];
    });
  }

  wrapper.add(cloned);
  return wrapper;
}

function disposeTemplateSubtree(grp: THREE.Group): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();
  const skeletons = new Set<THREE.Skeleton>();
  grp.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sk = (obj as THREE.SkinnedMesh).skeleton;
      if (sk) skeletons.add(sk);
    }
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (m.geometry) geos.add(m.geometry);
      const list = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of list) {
        if (!mat || mats.has(mat)) continue;
        mats.add(mat);
        const rec = mat as unknown as Record<string, unknown>;
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
          const t = rec[k];
          if (t && t instanceof THREE.Texture) texs.add(t);
        }
      }
    }
  });
  for (const sk of skeletons) sk.dispose();
  for (const g of geos) g.dispose();
  for (const t of texs) t.dispose();
  for (const m of mats) m.dispose();
}

export function evictGltfCacheOverBudget(): string[] {
  const evicted = worldAssetBudget.evictOverBudget();
  const actuallyEvicted: string[] = [];
  for (const id of evicted) {
    const key = id as GltfAssetKey;
    if ((templateInstanceRefs.get(key) ?? 0) > 0) continue;
    const grp = templateCache.get(key);
    if (grp) {
      disposeTemplateSubtree(grp);
      templateCache.delete(key);
      actuallyEvicted.push(id);
    }
  }
  return actuallyEvicted;
}

export function disposeClonedSubtreeSafe(
  root: THREE.Object3D,
  sharedTextures?: Set<THREE.Texture>,
): void {
  const geosToDispose = new Set<THREE.BufferGeometry>();
  const matsToDispose = new Set<THREE.Material>();
  const spriteMapsToDispose = new Set<THREE.Texture>();
  const skeletonsToDispose = new Set<THREE.Skeleton>();

  const isInsideGltfClone = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== root.parent) {
      if (cur.name.startsWith('gltf-humanoid-') || cur.name.startsWith('gltf-prop-')) {
        return true;
      }
      cur = cur.parent;
    }
    return false;
  };

  root.traverse((obj) => {
    if (obj instanceof THREE.Sprite || (obj as THREE.Sprite).isSprite) {
      const m = (obj as THREE.Sprite).material;
      if (m) {
        if (m.map && !sharedTextures?.has(m.map)) spriteMapsToDispose.add(m.map);
        matsToDispose.add(m);
      }
      return;
    }
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sk = (obj as THREE.SkinnedMesh).skeleton;
      if (sk) skeletonsToDispose.add(sk);
    }
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !isInsideGltfClone(mesh)) {
        geosToDispose.add(mesh.geometry);
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m) matsToDispose.add(m);
      }
    }
  });

  // Dispose cloned Skeleton boneTextures (16x16 RGBA32F GPU DataTextures created lazily on render).
  for (const sk of skeletonsToDispose) sk.dispose();
  for (const g of geosToDispose) g.dispose();
  for (const t of spriteMapsToDispose) t.dispose();
  for (const m of matsToDispose) m.dispose();
}

export function disposeGltfCaches(): void {
  for (const grp of templateCache.values()) {
    disposeTemplateSubtree(grp);
  }
  templateCache.clear();
  inflightLoads.clear();
  templateInstanceRefs.clear();
  worldAssetBudget.clear();
}

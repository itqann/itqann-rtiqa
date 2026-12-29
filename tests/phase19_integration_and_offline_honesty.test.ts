import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

test('Phase 19: GameLobby hides room invite code when offline and GlobalHubModal disables server-only actions offline', () => {
  const lobby = fs.readFileSync(path.resolve(process.cwd(), 'src/components/GameLobby.tsx'), 'utf8');
  assert.match(lobby, /\(wsConnected \|\| Boolean\(activeRoom\)\)/);

  const hub = fs.readFileSync(path.resolve(process.cwd(), 'src/components/GlobalHubModal.tsx'), 'utf8');
  assert.match(hub, /if \(!wsConnected\) return;/);
  assert.match(hub, /disabled=\{registered \|\| !onlineAccount \|\| !wsConnected\}/);
  assert.match(hub, /disabled=\{!wsConnected \|\| friendInput\.trim\(\)\.length < 4\}/);
  assert.match(hub, /disabled=\{!wsConnected \|\| clubName\.trim\(\)\.length < 2\}/);
  assert.match(hub, /disabled=\{joined \|\| !wsConnected\}/);

  const disabledOnlineCount = (hub.match(/disabled=\{!wsConnected\}/g) ?? []).length;
  assert.ok(
    disabledOnlineCount >= 6,
    `Expected at least 6 server-only buttons gated with disabled={!wsConnected}, found ${disabledOnlineCount}`,
  );
});

test('Phase 19: repeated match transitions safely dispose rigs/loot without breaking shared GLTF templates', () => {
  const hydrator = fs.readFileSync(path.resolve(process.cwd(), 'src/world/gltfHydrator.ts'), 'utf8');
  assert.match(hydrator, /export function disposeClonedSubtreeSafe\(/);
  assert.match(hydrator, /skeletonsToDispose\.add\(sk\)/);
  assert.match(hydrator, /for \(const sk of skeletonsToDispose\) sk\.dispose\(\);/);
  assert.match(hydrator, /for \(const sk of skeletons\) sk\.dispose\(\);/);
  const pinCount = (hydrator.match(/templateInstanceRefs\.set\(key, \(templateInstanceRefs\.get\(key\) \?\? 0\) \+ 1\)/g) ?? []).length;
  assert.equal(pinCount, 2, 'Both instantiateGltfHumanoid and instantiateStaticGltfProp must pin template refs');

  const charFactory = fs.readFileSync(path.resolve(process.cwd(), 'src/world/characterFactory.ts'), 'utf8');
  assert.match(charFactory, /if \(!rig\.root\.parent\)\s*\{\s*disposeClonedSubtreeSafe\(hydrated\.scene\);/);

  const engine = fs.readFileSync(path.resolve(process.cwd(), 'src/world/RtiqaWorldEngine.ts'), 'utf8');
  assert.match(engine, /disposeClonedSubtreeSafe\(rig\.root, sharedTex\)/);
  assert.match(engine, /disposeClonedSubtreeSafe\(mesh, sharedTex\)/);
  assert.match(engine, /this\.lastLobbyVisApplied = null;/);
});

test('Phase 19: disposeClonedSubtreeSafe disposes SkinnedMesh skeletons and non-shared Sprite textures safely', async () => {
  const THREE = await import('three');
  const { disposeClonedSubtreeSafe } = await import('../src/world/gltfHydrator');

  const root = new THREE.Group();
  const gltfWrap = new THREE.Group();
  gltfWrap.name = 'gltf-humanoid-explorer_casual';
  root.add(gltfWrap);

  const sharedGeo = new THREE.BoxGeometry(1, 1, 1);
  let sharedGeoDisposed = 0;
  sharedGeo.addEventListener('dispose', () => { sharedGeoDisposed += 1; });

  const bone = new THREE.Bone();
  const skeleton = new THREE.Skeleton([bone]);
  let skelDisposed = 0;
  const origSkelDispose = skeleton.dispose.bind(skeleton);
  skeleton.dispose = () => {
    skelDisposed += 1;
    origSkelDispose();
  };

  const matA = new THREE.MeshBasicMaterial();
  const matB = new THREE.MeshBasicMaterial();
  const sm1 = new THREE.SkinnedMesh(sharedGeo, matA);
  sm1.bind(skeleton);
  const sm2 = new THREE.SkinnedMesh(sharedGeo, matB);
  sm2.bind(skeleton);
  gltfWrap.add(sm1, sm2);

  const ownedTex = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  let ownedTexDisposed = 0;
  ownedTex.addEventListener('dispose', () => { ownedTexDisposed += 1; });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: ownedTex }));
  root.add(sprite);

  const sharedTex = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  let sharedTexDisposed = 0;
  sharedTex.addEventListener('dispose', () => { sharedTexDisposed += 1; });
  const sharedSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: sharedTex }));
  root.add(sharedSprite);

  disposeClonedSubtreeSafe(root, new Set([sharedTex]));

  assert.equal(skelDisposed, 1, 'Shared skeleton across 2 SkinnedMeshes must be disposed exactly once');
  assert.equal(sharedGeoDisposed, 0, 'Shared GLTF template BufferGeometry must NOT be disposed');
  assert.equal(ownedTexDisposed, 1, 'Owned sprite texture must be disposed');
  assert.equal(sharedTexDisposed, 0, 'Shared texture in sharedTextures set must NOT be disposed');
});


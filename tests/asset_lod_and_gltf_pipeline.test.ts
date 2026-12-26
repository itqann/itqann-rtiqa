import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AssetStreamBudget,
  computeLodTier,
  computePixelRatioBudget,
  solveHumanoidPose,
  type HumanoidPoseInput,
} from '../src/world/assetLodManager.ts';
import {
  getCommercialAssetManifest,
  type ApprovedAssetLicense,
} from '../src/world/assetRegistry.ts';

const ALLOWED_LICENSES = new Set<ApprovedAssetLicense>([
  'CC0-1.0',
  'MIT',
  'OFL-1.1',
  'ORIGINAL-PROCEDURAL',
]);

function makePoseInput(overrides: Partial<HumanoidPoseInput> = {}): HumanoidPoseInput {
  return {
    speed: 0,
    sprinting: false,
    crouching: false,
    swimming: false,
    skydiving: false,
    parachuteOpen: false,
    downed: false,
    casting: false,
    waving: false,
    dodging: false,
    climbing: false,
    sitting: false,
    phase: 0,
    elapsed: 0.5,
    ...overrides,
  };
}

test('computeLodTier returns deterministic distance tiers', () => {
  assert.equal(computeLodTier(-1), 'high');
  assert.equal(computeLodTier(Number.NaN), 'high');
  assert.equal(computeLodTier(0), 'high');
  assert.equal(computeLodTier(28), 'high');
  assert.equal(computeLodTier(28.1), 'medium');
  assert.equal(computeLodTier(62), 'medium');
  assert.equal(computeLodTier(62.5), 'low');
  assert.equal(computeLodTier(120), 'low');
  assert.equal(computeLodTier(120.1), 'culled');
});

test('computePixelRatioBudget respects software GL and quality caps', () => {
  assert.equal(computePixelRatioBudget(3, true, 'high'), 1.0);
  assert.equal(computePixelRatioBudget(2, true, 'low'), 1.0);
  assert.equal(computePixelRatioBudget(2.5, false, 'low'), 1.0);
  assert.equal(computePixelRatioBudget(2.5, false, 'medium'), 1.5);
  assert.equal(computePixelRatioBudget(2.5, false, 'high'), 2.0);
  assert.equal(computePixelRatioBudget(0.5, false, 'high'), 1.0);
});

test('AssetStreamBudget never evicts referenced items and evicts lowest priority LRU first', () => {
  const budget = new AssetStreamBudget(1000);
  budget.register('hero', 400, 10);
  budget.register('propA', 400, 1);
  budget.register('propB', 400, 2);
  budget.register('propC', 300, 1);

  // All have refCount === 1 -> nothing may be evicted
  assert.deepEqual(budget.evictOverBudget(), []);
  assert.equal(budget.getTotalBytes(), 1500);

  // Release unreferenced props; propA is oldest priority 1 -> evicted before propC & propB
  budget.release('propA');
  budget.release('propC');
  budget.release('propB');
  budget.touch('propC');

  const evicted = budget.evictOverBudget();
  assert.deepEqual(evicted, ['propA', 'propC']);
  assert.equal(budget.getTotalBytes(), 800);
  assert.equal(budget.getCount(), 2);

  budget.clear();
  assert.equal(budget.getCount(), 0);
  assert.equal(budget.getTotalBytes(), 0);
});

test('solveHumanoidPose handles every core locomotion and interaction state', () => {
  const idle = solveHumanoidPose(makePoseInput());
  const walk = solveHumanoidPose(makePoseInput({ speed: 3.5, phase: Math.PI / 2 }));
  const sprint = solveHumanoidPose(makePoseInput({ speed: 7.5, sprinting: true, phase: Math.PI / 2 }));
  const crouch = solveHumanoidPose(makePoseInput({ crouching: true }));
  const climb = solveHumanoidPose(makePoseInput({ climbing: true, elapsed: 0.4 }));
  const sit = solveHumanoidPose(makePoseInput({ sitting: true }));
  const dodge = solveHumanoidPose(makePoseInput({ dodging: true }));
  const swim = solveHumanoidPose(makePoseInput({ swimming: true, elapsed: 0.3 }));
  const skydive = solveHumanoidPose(makePoseInput({ skydiving: true, parachuteOpen: false }));
  const chute = solveHumanoidPose(makePoseInput({ skydiving: true, parachuteOpen: true }));
  const wave = solveHumanoidPose(makePoseInput({ waving: true }));
  const downed = solveHumanoidPose(makePoseInput({ downed: true }));

  assert.ok(Math.abs(sprint.leftLegPitch) > Math.abs(walk.leftLegPitch), 'sprint stride should exceed walk');
  assert.ok(crouch.hipsYOffset < idle.hipsYOffset, 'crouch should lower hips');
  assert.ok(sit.hipsYOffset < 0 && sit.leftLegPitch < -1.0 && sit.leftKneePitch > 1.0, 'sit bends hips and knees');
  assert.ok(climb.leftArmPitch < -1.4 && climb.rightArmPitch < -1.4, 'climb raises arms overhead');
  assert.ok(dodge.torsoPitch > 0.3, 'dodge pitches torso forward');
  assert.ok(swim.torsoPitch > 0 && swim.leftArmPitch < -0.3, 'swim tilts forward with arm stroke');
  assert.ok(skydive.torsoPitch > chute.torsoPitch, 'freefall leans flatter than parachute glide');
  assert.ok(chute.leftArmPitch < -2.0 && chute.rightArmPitch < -2.0, 'parachute holds risers overhead');
  assert.ok(wave.rightArmPitch < -1.5, 'wave raises right arm');
  assert.ok(downed.hipsYOffset < -0.3, 'downed drops explorer low');
});

test('Commercial asset manifest uses only approved licenses and valid bundled GLB binaries', () => {
  const manifest = getCommercialAssetManifest();
  assert.ok(manifest.length >= 20, `expected >= 20 manifest entries, got ${manifest.length}`);

  let glbCount = 0;
  for (const entry of manifest) {
    assert.ok(
      ALLOWED_LICENSES.has(entry.license),
      `asset ${entry.id} has unapproved license: ${entry.license}`,
    );
    if (entry.gltfUrl) {
      glbCount += 1;
      const diskPath = path.join(process.cwd(), 'public', entry.gltfUrl.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(diskPath), `missing bundled GLB file: ${diskPath}`);
      const buf = fs.readFileSync(diskPath);
      assert.ok(buf.length > 20, `GLB file too small: ${diskPath}`);
      assert.equal(buf.readUInt32LE(0), 0x46546c67, `invalid GLTF v2 magic header in ${diskPath}`);
      assert.equal(buf.readUInt32LE(4), 2, `unexpected GLTF version in ${diskPath}`);
    }
  }
  assert.ok(glbCount >= 12, `expected >= 12 bundled GLB assets, got ${glbCount}`);
});

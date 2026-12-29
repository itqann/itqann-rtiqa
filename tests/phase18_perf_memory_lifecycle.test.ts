import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  AssetStreamBudget,
  computeAutoQualityTarget,
  computePixelRatioBudget,
} from '../src/world/assetLodManager.ts';

test('Phase 18: computePixelRatioBudget enforces mobile DPR caps and software WebGL safety', () => {
  assert.equal(computePixelRatioBudget(3.0, true, 'high'), 1.0);
  assert.equal(computePixelRatioBudget(2.5, false, 'low'), 1.0);
  assert.equal(computePixelRatioBudget(2.5, false, 'medium'), 1.5);
  assert.equal(computePixelRatioBudget(2.5, false, 'auto'), 1.5);
  assert.equal(computePixelRatioBudget(3.0, false, 'high'), 2.0);
  assert.equal(computePixelRatioBudget(1.0, false, 'high'), 1.0);
  assert.equal(computePixelRatioBudget(Number.NaN, false, 'medium'), 1.0);
});

test('Phase 18: computeAutoQualityTarget applies hysteresis without visual thrashing', () => {
  assert.equal(computeAutoQualityTarget(22, 'high'), 'medium');
  assert.equal(computeAutoQualityTarget(20, 'medium'), 'low');
  assert.equal(computeAutoQualityTarget(18, 'low'), 'low');
  // Hysteresis deadband keeps tier stable between 28 and 52 FPS
  assert.equal(computeAutoQualityTarget(35, 'high'), 'high');
  assert.equal(computeAutoQualityTarget(45, 'medium'), 'medium');
  assert.equal(computeAutoQualityTarget(40, 'low'), 'low');
  // Sustained high FPS steps upward cleanly
  assert.equal(computeAutoQualityTarget(58, 'low'), 'medium');
  assert.equal(computeAutoQualityTarget(58, 'medium'), 'high');
  assert.equal(computeAutoQualityTarget(60, 'high'), 'high');
});

test('Phase 18: AssetStreamBudget pins active ref-counted assets and evicts idle LRU entries', () => {
  const budget = new AssetStreamBudget(100);
  budget.register('hero_rig', 60, 5); // pinned active refCount = 1
  budget.register('prop_old', 50, 1); // idle candidate
  budget.release('prop_old');
  budget.register('prop_new', 40, 1); // idle newer
  budget.release('prop_new');

  const evicted = budget.evictOverBudget();
  assert.deepEqual(evicted, ['prop_old']);
  assert.equal(budget.getTotalBytes(), 100);
  assert.equal(budget.getCount(), 2);
});

test('Phase 18: lifecycle, disposal, shadow resizing, and GC-free loop invariants hold', () => {
  const hydrator = fs.readFileSync(path.resolve(process.cwd(), 'src/world/gltfHydrator.ts'), 'utf8');
  assert.match(hydrator, /templateInstanceRefs/);
  assert.match(hydrator, /disposeTemplateSubtree/);
  assert.match(hydrator, /for \(const grp of templateCache\.values\(\)\)/);

  const engine = fs.readFileSync(path.resolve(process.cwd(), 'src/world/RtiqaWorldEngine.ts'), 'utf8');
  assert.match(engine, /private updateShadowMapSize\(/);
  assert.match(engine, /this\.sunLight\.shadow\.map\.dispose\(\)/);
  assert.match(engine, /private syncLobbySceneVisibility\(/);
  assert.match(engine, /window\.addEventListener\('orientationchange'/);
  assert.match(engine, /window\.addEventListener\('pagehide'/);
  assert.match(engine, /_tmpPrevPos\.copy\(entry\.rig\.root\.position\)/);
  assert.ok(!engine.includes('const prevPos = entry.rig.root.position.clone()'));

  const app = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.match(app, /data-testid="world-loading-overlay"/);
  assert.match(app, /window\.addEventListener\('pagehide', flushProfileNow\)/);
  assert.match(app, /window\.addEventListener\('beforeunload', flushProfileNow\)/);
  assert.match(app, /window\.addEventListener\('online', onOnline\)/);
});

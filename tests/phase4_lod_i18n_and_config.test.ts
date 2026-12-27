import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { translateUI } from '../src/core/i18n.ts';
import { AssetStreamBudget, computeLodTier } from '../src/world/assetLodManager.ts';

test('translateUI provides French and Spanish coverage for core navigation and safety strings', () => {
  const keys = [
    'Live Rooms',
    'Rankings',
    'Tournaments',
    'Social & Clubs',
    'Badges & Safety',
    'Settings, Graphics & Touch',
    'Smart Tutor',
    'Send Report',
    'Accept',
    'Block',
    'Victory!',
    'Academy',
  ];
  for (const en of keys) {
    const fr = translateUI('fr', en, en);
    const es = translateUI('es', en, en);
    assert.notEqual(fr, en, `French translation missing for "${en}"`);
    assert.notEqual(es, en, `Spanish translation missing for "${en}"`);
  }
  assert.equal(translateUI('ar', 'مخصص', 'Custom'), 'مخصص');
});

test('computeLodTier and AssetStreamBudget work cleanly for runtime distance tiers and LRU eviction', () => {
  assert.equal(computeLodTier(10), 'high');
  assert.equal(computeLodTier(40), 'medium');
  assert.equal(computeLodTier(90), 'low');
  assert.equal(computeLodTier(160), 'culled');

  const budget = new AssetStreamBudget(100);
  budget.register('mesh_a', 60, 1);
  budget.register('mesh_b', 60, 2);
  budget.release('mesh_a');
  const evicted = budget.evictOverBudget();
  assert.deepEqual(evicted, ['mesh_a']);
  assert.equal(budget.getTotalBytes(), 60);
});

test('RtiqaWorldEngine wires computeLodTier and evictGltfCacheOverBudget in live frame sweep', () => {
  const engineSrc = fs.readFileSync(path.resolve('src/world/RtiqaWorldEngine.ts'), 'utf8');
  assert.match(engineSrc, /computeLodTier\(/, 'RtiqaWorldEngine must call computeLodTier at runtime');
  assert.match(engineSrc, /evictGltfCacheOverBudget\(/, 'RtiqaWorldEngine must sweep GLTF cache budget at runtime');

  const hubSrc = fs.readFileSync(path.resolve('src/components/GlobalHubModal.tsx'), 'utf8');
  assert.match(hubSrc, /role="dialog"/);
  assert.match(hubSrc, /aria-modal="true"/);
  assert.match(hubSrc, /role="tablist"/);

  const settingsSrc = fs.readFileSync(path.resolve('src/components/SettingsModal.tsx'), 'utf8');
  assert.match(settingsSrc, /role="dialog"/);
  assert.match(settingsSrc, /aria-modal="true"/);
});

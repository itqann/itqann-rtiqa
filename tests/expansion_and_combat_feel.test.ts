import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_APPEARANCE,
  OUTFIT_OPTIONS,
  OutfitStyleId,
} from '../src/core/catalog.ts';
import { parseProfilePayload } from '../src/core/profileStore.ts';
import {
  computeAppliedBuildingSynergy,
  getAllExpansionPacks,
  getExpansionPackById,
  HORIZON_MARINE_PACK,
  registerExpansionPack,
} from '../src/core/contentExpansionRegistry.ts';
import {
  evaluateRigState,
  getAllInWorldRigs,
  getInventionDeployEffect,
} from '../src/core/inWorldSimulationEngine.ts';
import { getKnowledgeNodeById } from '../src/core/knowledgeTreeEngine.ts';
import { streamChunksAt } from '../src/core/worldRegionsEngine.ts';
import { MatchEngine } from '../src/core/matchEngine.ts';

test('outfit catalog exposes all 5 3D clothing styles and legacy profile payloads hydrate safely', () => {
  const ids = new Set<OutfitStyleId>(OUTFIT_OPTIONS.map((o) => o.id));
  const expected: OutfitStyleId[] = [
    'explorer-jacket',
    'lab-coat',
    'heritage-robe',
    'sport-hoodie',
    'astro-suit',
  ];
  for (const id of expected) {
    assert.ok(ids.has(id), `Expected outfit style ${id} in OUTFIT_OPTIONS`);
  }
  assert.equal(DEFAULT_APPEARANCE.outfitStyle, 'explorer-jacket');

  // Legacy saved JSON (version 2) missing outfitStyle should default to explorer-jacket cleanly
  const legacyJson = JSON.stringify({
    version: 2,
    nameAr: 'يوسف',
    nameEn: 'Yusuf',
    appearance: {
      skinColor: '#e0ab89',
      hairColor: '#1f2937',
      jacketColor: '#2563eb',
      headwear: 'cap',
      eyewear: 'none',
    },
  });
  const parsed = parseProfilePayload(legacyJson);
  assert.equal(parsed.appearance.outfitStyle, 'explorer-jacket');

  const customJson = JSON.stringify({
    version: 3,
    appearance: {
      outfitStyle: 'lab-coat',
    },
  });
  assert.equal(parseProfilePayload(customJson).appearance.outfitStyle, 'lab-coat');
});

test('contentExpansionRegistry auto-registers Horizon Marine pack across rigs, deployables, curriculum & chunks', () => {
  assert.equal(HORIZON_MARINE_PACK.id, 'horizon-marine-pier');
  const found = getExpansionPackById('horizon-marine-pier');
  assert.ok(found, 'HORIZON_MARINE_PACK should be registered');
  assert.ok(getAllExpansionPacks().some((p) => p.id === 'horizon-marine-pier'));

  // Rig check + resonance lock
  const tidalRig = getAllInWorldRigs().find((r) => r.id === 'rig-marine-tidal');
  assert.ok(tidalRig, 'Marine tidal turbine rig must be registered into world rigs');
  const lockedState = evaluateRigState(tidalRig, 45);
  assert.equal(lockedState.calibrated, true);

  // Deployable gadget check
  const gyro = getInventionDeployEffect('inv-tidal-gyro');
  assert.ok(gyro, 'Tidal Gyro-Stabilizer deployable must be registered');
  assert.ok(gyro.shieldRestore > 0);

  // Curriculum node check
  const tidalNode = getKnowledgeNodeById('physics-u5-tidal');
  assert.ok(tidalNode, 'Tidal physics curriculum node must be registered');
  assert.equal(tidalNode.challenge.correctId, 'a');

  // Streaming chunk check
  const streamed = streamChunksAt(160, 32, 0);
  const chunk = streamed.loadedChunks.find((c) => c.key === '2:0');
  assert.ok(chunk, 'Expansion chunk 2:0 should stream cleanly');
  assert.ok(chunk.rigIds.includes('rig-marine-tidal'));

  // Declarative runtime expansion smoke check
  const customPack = registerExpansionPack({
    id: 'test-sky-dome-pack',
    version: '1.0.0',
    titleAr: 'حزمة القبة السماوية',
    titleEn: 'Sky Dome Test Pack',
    summaryAr: 'اختبار توسعة',
    summaryEn: 'Expansion test',
    knowledgeNodes: [
      {
        id: 'astronomy-u9-test',
        domainId: 'physics',
        unitNumber: 9,
        tier: 3,
        prerequisites: [],
        titleAr: 'بصريات القبة',
        titleEn: 'Dome Optics Test',
        visualSymbol: '🔭',
        audioCueAr: 'اختبار',
        audioCueEn: 'Test cue',
        explainAr: 'شرح',
        explainEn: 'Explain',
        experimentAr: 'تجربة',
        experimentEn: 'Experiment',
        combatUnlockAr: 'تعزيز',
        combatUnlockEn: 'Boost',
        challenge: {
          promptAr: 'سؤال',
          promptEn: 'Question',
          options: [
            { id: 'a', ar: 'صح', en: 'Right', visualSymbol: '✓' },
            { id: 'b', ar: 'خطأ', en: 'Wrong', visualSymbol: '✗' },
          ],
          correctId: 'a',
          hintAr: 'تلميح',
          hintEn: 'Hint',
        },
      },
    ],
  });
  assert.equal(customPack.id, 'test-sky-dome-pack');
  assert.ok(getKnowledgeNodeById('astronomy-u9-test'));
});

test('Applied Science Aura rewards calibrated 3D rigs with speed, power, and passive focus regen', () => {
  const zero = computeAppliedBuildingSynergy([]);
  assert.equal(zero.activeCount, 0);
  assert.equal(zero.speedBonusRatio, 0);

  const four = computeAppliedBuildingSynergy([
    'rig-ohm-academy',
    'rig-mirror-optics',
    'rig-ph-chemlab',
    'rig-marine-tidal',
    'rig-ohm-academy', // duplicate should deduplicate cleanly
  ]);
  assert.equal(four.activeCount, 4);
  assert.equal(four.powerBonusRatio, 0.18);
  assert.equal(four.speedBonusRatio, 0.1);
  assert.equal(four.focusRegenPerSec, 1.8);

  const match = new MatchEngine();
  match.setupMatch('solo', DEFAULT_APPEARANCE, 'playing', 'metropolis');
  const baseSpeed = match.getPlayerSpeedMultiplier();
  match.syncCalibratedRigs(['rig-ohm-academy', 'rig-mirror-optics', 'rig-marine-tidal']);
  assert.ok(match.getPlayerSpeedMultiplier() > baseSpeed);

  const p = match.getPlayer();
  p.focus = 40;
  match.tick(1.0, false);
  assert.ok(p.focus > 40, 'Applied synergy should passively regenerate player Focus');
});

test('MatchEngine.triggerPlayerDodge grants real i-frames, zero damage Perfect Evade, and cooldown decay', () => {
  const match = new MatchEngine();
  match.setupMatch('solo', DEFAULT_APPEARANCE, 'playing', 'metropolis');
  const player = match.getPlayer();
  const rival = match.explorers.find((e) => !e.isPlayer);
  assert.ok(rival, 'Expected an AI rival explorer in solo match');

  const events: string[] = [];
  match.onCombatEvent = (ev) => events.push(ev.kind);

  // Trigger dodge i-frames
  assert.equal(match.triggerPlayerDodge(), true);
  assert.ok(player.dodgeWindow > 0.3);
  assert.ok(player.dodgeCooldown > 1.0);
  // Repeat dodge blocked while on cooldown
  assert.equal(match.triggerPlayerDodge(), false);

  // Simulate an incoming strike while i-frame window is open
  player.shield = 60;
  player.focus = 80;
  const innoBefore = match.innovationGauge;
  (match as unknown as { applyEnergyHit: (v: typeof player, a: typeof rival, dmg: number) => void }).applyEnergyHit(
    player,
    rival,
    30,
  );

  assert.equal(player.shield, 60, 'Perfect Evade should absorb 0 shield damage');
  assert.ok(player.focus >= 80, 'Perfect Evade should protect focus and reward bonus focus');
  assert.ok(match.innovationGauge > innoBefore, 'Perfect Evade should boost Innovation Gauge');
  assert.ok(events.includes('evade'), 'onCombatEvent should emit evade kind');

  // Advance simulation past cooldown
  for (let i = 0; i < 15; i++) {
    match.tick(0.1, false);
  }
  assert.equal(player.dodgeWindow, 0);
  assert.equal(player.dodgeCooldown, 0);
  assert.equal(match.triggerPlayerDodge(), true);
});

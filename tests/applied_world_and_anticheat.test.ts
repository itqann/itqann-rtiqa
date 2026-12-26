import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createSeededRigsForWorld,
  evaluateRigState,
  getAllInWorldRigs,
  getSeededRigById,
  InWorldRigKind,
} from '../src/core/inWorldSimulationEngine.ts';
import { MatchEngine } from '../src/core/matchEngine.ts';
import { createDefaultProfile, getSafeMatchDropCandidates } from '../src/core/profileStore.ts';
import {
  findActiveRealmAt,
  getAllWorldRealms,
  isSafeEducationalCoordinate,
  loadAsyncChunkManifest,
  streamChunksAt,
} from '../src/core/worldRegionsEngine.ts';
import {
  createInitialGrandAdventureProgress,
  getAllGrandAdventures,
  solveGrandAdventureStage,
} from '../src/core/grandAdventuresEngine.ts';

test('all 12 building-integrated workstation kinds exist and respond to seeded targets', () => {
  const rigs = getAllInWorldRigs();
  const kinds = new Set<InWorldRigKind>(rigs.map((r) => r.kind));
  const expectedKinds: InWorldRigKind[] = [
    'mirror_bench',
    'ohm_pylon',
    'lever_seesaw',
    'acid_base_ph',
    'hospital_vitals',
    'farm_irrigation',
    'factory_turbine',
    'market_scale',
    'library_cipher',
    'lab_servo',
    'obs_telescope',
    'quantum_phase',
  ];
  for (const k of expectedKinds) {
    assert.ok(kinds.has(k), `Expected 3D rig kind "${k}" to be registered`);
  }

  const seededA = createSeededRigsForWorld(1007);
  const seededB = createSeededRigsForWorld(94821);
  const diffCount = seededA.filter((r, i) => r.targetVal !== seededB[i]?.targetVal).length;
  assert.ok(diffCount >= 3, `Expected seeded anti-memorization targets to vary across worlds (got ${diffCount})`);

  for (const r of seededA) {
    const locked = evaluateRigState(r, r.targetVal);
    assert.equal(locked.calibrated, true, `Target value ${r.targetVal} should calibrate rig ${r.id}`);
    assert.equal(locked.colorHex, 0x10b981);
  }

  const phRig = getSeededRigById('rig-academy-ph', 1007);
  assert.ok(phRig);
  const over = evaluateRigState(phRig, phRig.maxVal);
  assert.equal(over.calibrated, false);
  assert.equal(over.overloaded, true);
});

test('explore mode enforces safe educational zones, active frontier rivals, and non-destructive defeat recovery', () => {
  const profile = createDefaultProfile();
  const match = new MatchEngine(profile.appearance);
  match.setupMatch('explore', profile.appearance, 'playing', 'metropolis', { spawnAtHome: true });

  const homeSnap = match.getSnapshot(null);
  assert.equal(homeSnap.isSafeZone, true, 'Home courtyard should be marked Safe Educational Zone');
  assert.ok(homeSnap.chunkTelemetry.loadedChunkCount >= 1, 'Expected active spatial chunks');

  const hostileBots = homeSnap.explorers.filter((e) => !e.isPlayer && e.teamId !== homeSnap.player.teamId);
  assert.ok(hostileBots.length >= 4, 'Explore mode should spawn active frontier rivals');
  for (const b of hostileBots) {
    assert.equal(
      isSafeEducationalCoordinate(b.x, b.z),
      false,
      `Territorial rival ${b.id} must spawn outside safe educational zones`,
    );
  }

  // Test non-destructive defeat recovery & temporary drop filtering
  const p = match.getPlayer();
  const permId = profile.homeState.unlockedFurniture[0] ?? 'study-desk';
  p.tools.push({ uid: 'perm-home', itemId: permId, level: 1 });
  p.tools.push({ uid: 'temp-extra', itemId: 'compass', level: 2 });
  const drops = getSafeMatchDropCandidates(p.tools, profile.homeState);
  assert.equal(drops.some((d) => d.itemId === permId), false, 'Permanent Home assets must never drop');
  assert.equal(drops.some((d) => d.uid === 'temp-extra'), true, 'Extra temporary tool can drop');

  // Move player to frontier and inspect safe zone toggle
  match.setPlayerTransform(88, 0, -52, 0, 1, false);
  const frontierSnap = match.getSnapshot(null);
  assert.equal(frontierSnap.isSafeZone, false, 'Frontier robotics/harbor zone should allow open combat');
});

test('global 64x64m chunk streaming supports multi-continent coordinates beyond 256x256m', async () => {
  const realms = getAllWorldRealms();
  assert.ok(realms.length >= 3, 'Expected multi-continent world realm catalog');

  const coreRealm = findActiveRealmAt(0, 0);
  assert.equal(coreRealm.id, 'rtiqa-metropolis-core');

  const eastRealm = findActiveRealmAt(256, 0);
  assert.equal(eastRealm.id, 'rtiqa-archipelago-horizon', 'Outer 256,0 coordinates should route to Eastern Archipelago');

  const northRealm = findActiveRealmAt(0, -256);
  assert.equal(northRealm.id, 'rtiqa-celestial-basin', 'Outer 0,-256 coordinates should route to Celestial Basin');

  const stream = streamChunksAt(0, 0, 1);
  assert.equal(stream.telemetry.activeChunkKey, '0:0');
  assert.equal(stream.telemetry.loadedChunkCount, 9, 'Radius 1 chunk grid should load 3x3 = 9 chunks');

  const hydrated = await loadAsyncChunkManifest(async () => ({
    chunks: [
      {
        key: '0:-4',
        realmId: 'rtiqa-celestial-basin',
        cx: 0,
        cz: -4,
        centerX: 32,
        centerZ: -224,
        biome: 'observatory',
        difficultyTier: 3,
        buildingIds: ['obs-deep-array'],
        rigIds: [],
      },
    ],
  }));
  assert.equal(hydrated.chunksLoaded, 1);
  assert.equal(streamChunksAt(32, -224, 0).loadedChunks[0]?.buildingIds[0], 'obs-deep-array');
});

test('grand adventures enforce optional 3D rig prerequisites and unlock rare tools across 5 expeditions', () => {
  const advs = getAllGrandAdventures();
  assert.ok(advs.length >= 5, `Expected >= 5 grand linked expeditions, got ${advs.length}`);

  const adv1 = advs[0];
  const stages = adv1.buildStages(555);
  assert.ok(stages[0].requiredRigId, 'Stage 0 should link to a live 3D apparatus rig');

  const initial = createInitialGrandAdventureProgress();
  const blocked = solveGrandAdventureStage(adv1.id, 0, stages[0].correctChoiceId, 555, initial, {
    calibratedRigIds: [],
    enforceRigCheck: true,
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.missingRigId, stages[0].requiredRigId);

  const unlocked = solveGrandAdventureStage(adv1.id, 0, stages[0].correctChoiceId, 555, initial, {
    calibratedRigIds: [stages[0].requiredRigId!],
    enforceRigCheck: true,
  });
  assert.equal(unlocked.ok, true);

  let prog = unlocked.nextProgress;
  for (let i = 1; i < stages.length; i++) {
    const req = stages[i].requiredRigId ? [stages[i].requiredRigId!] : [];
    const stepRes = solveGrandAdventureStage(adv1.id, i, stages[i].correctChoiceId, 555, prog, {
      calibratedRigIds: req,
      enforceRigCheck: true,
    });
    assert.equal(stepRes.ok, true);
    prog = stepRes.nextProgress;
    if (i === stages.length - 1) {
      assert.equal(stepRes.completedAdventure, true);
      assert.equal(stepRes.rareToolId, adv1.rareToolId);
    }
  }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { WORLD_HALF_SIZE } from '../src/core/catalog';
import {
  createInitialGrandAdventureProgress,
  getAllGrandAdventures,
  getGrandAdventureStageIndex,
  solveGrandAdventureStage,
} from '../src/core/grandAdventuresEngine';
import { getAllBuildingStations } from '../src/core/livingWorldJourneyEngine';
import {
  evaluateRegionStreaming,
  findActiveRegionAt,
  getAllWorldRegions,
} from '../src/core/worldRegionsEngine';
import {
  BRIDGE_X_CENTERS,
  CITY_BUILDINGS,
  getWalkableElevation,
  resolveWorldCollisions,
  TRAIN_LOOP_HALF_X,
  TRAIN_LOOP_HALF_Z,
  WORLD_SKYTRAIN_STATIONS,
} from '../src/world/cityLayout';

test('Open-world bounds, 5 bridges, 4 Sky-Train stations, and 8 thematic regions are configured', () => {
  assert.equal(WORLD_HALF_SIZE, 128);
  assert.equal(TRAIN_LOOP_HALF_X, 110);
  assert.equal(TRAIN_LOOP_HALF_Z, 110);
  assert.equal(BRIDGE_X_CENTERS.length, 5);
  assert.equal(WORLD_SKYTRAIN_STATIONS.length, 4);

  const regions = getAllWorldRegions();
  assert.equal(regions.length, 8);
  assert.equal(findActiveRegionAt(90, -2).id, 'region-math-valley');
  assert.equal(findActiveRegionAt(-92, 30).id, 'region-bio-island');
  assert.equal(findActiveRegionAt(84, -86).id, 'region-astronomy-cosmos');
  assert.equal(findActiveRegionAt(-42, -28).id, 'region-languages-culture');

  const lod = evaluateRegionStreaming(0, -4, { highRadius: 60, mediumRadius: 120 });
  const centerLod = lod.find((r) => r.region.id === 'region-science-physics');
  assert.ok(centerLod);
  assert.equal(centerLod.detailTier, 'high');
  assert.equal(centerLod.showInteriorClutter, true);
  assert.equal(centerLod.showMidProps, true);
});

test('2-story interior staircases elevate player smoothly onto floor2 decks on 4 civic buildings', () => {
  for (const bId of ['academy-main', 'lib-main', 'lab-hangar', 'obs-base']) {
    const b = CITY_BUILDINGS.find((x) => x.id === bId);
    assert.ok(b?.floor2, `Expected floor2 on ${bId}`);
    const f2 = b.floor2;
    const stairX = b.x + (f2.stairsMinX + f2.stairsMaxX) * 0.5;
    const stairBottomZ = b.z + f2.stairsMaxZ;
    const stairMidZ = b.z + (f2.stairsMinZ + f2.stairsMaxZ) * 0.5;
    const stairTopZ = b.z + f2.stairsMinZ;

    assert.equal(getWalkableElevation(stairX, stairBottomZ, 0), 0);
    const midH = getWalkableElevation(stairX, stairMidZ, 1.2);
    assert.ok(midH > 1.0 && midH < f2.y, `Expected mid stair elevation on ${bId}, got ${midH}`);
    const topH = getWalkableElevation(stairX, stairTopZ, midH);
    assert.equal(topH, f2.y);

    const deckX = b.x + (f2.deckMinX + f2.deckMaxX) * 0.5;
    const deckZ = b.z + (f2.deckMinZ + f2.deckMaxZ) * 0.5;
    assert.equal(getWalkableElevation(deckX, deckZ, f2.y), f2.y);
  }
});

test('4 new enterable regional buildings allow doorway passage into interiors and register journey stations', () => {
  assert.ok(getAllBuildingStations().length >= 11);
  for (const bId of ['hospital-clinic', 'farm-greenhouse', 'harbor-factory', 'secret-vault-lab']) {
    const b = CITY_BUILDINGS.find((x) => x.id === bId);
    assert.ok(b?.enterable, `Expected ${bId} to be enterable`);
    const resolved = resolveWorldCollisions(b.x, b.z, 0.55, WORLD_HALF_SIZE - 2, 0);
    assert.equal(resolved.x, b.x, `Center of ${bId} should be walkable interior`);
    assert.equal(resolved.z, b.z, `Center of ${bId} should be walkable interior`);
  }
});

test('Grand linked adventures generate dynamic seeded values and unlock Hidden Quantum Vault upon completion', () => {
  const advs = getAllGrandAdventures();
  assert.ok(advs.length >= 3);

  const opticsAdv = advs.find((a) => a.id === 'grand-optics-secret-vault')!;
  const stagesA = opticsAdv.buildStages(11);
  const stagesB = opticsAdv.buildStages(997);
  assert.notEqual(stagesA[0].challengePromptEn, stagesB[0].challengePromptEn);

  let prog = createInitialGrandAdventureProgress();
  assert.equal(getGrandAdventureStageIndex(opticsAdv.id, prog, 11), 0);

  // Wrong answer must be rejected cleanly with zero rewards
  const wrongChoice = stagesA[0].choices.find((c) => c.id !== stagesA[0].correctChoiceId)!;
  const badRes = solveGrandAdventureStage(opticsAdv.id, 0, wrongChoice.id, 11, prog);
  assert.equal(badRes.ok, false);
  assert.equal(badRes.xpEarned, 0);

  // Solve all 3 stages sequentially
  for (let i = 0; i < stagesA.length; i++) {
    const res = solveGrandAdventureStage(opticsAdv.id, i, stagesA[i].correctChoiceId, 11, prog);
    assert.equal(res.ok, true);
    prog = res.nextProgress;
    if (i < stagesA.length - 1) {
      assert.equal(res.completedAdventure, false);
    } else {
      assert.equal(res.completedAdventure, true);
      assert.equal(res.xpEarned, opticsAdv.rewardXp);
      assert.ok(prog.unlockedHiddenLabs.includes('secret-vault-lab'));
    }
  }

  // Verify no seed causes duplicate choice values (e.g. 45° and 90-45=45°)
  for (let s = 0; s <= 100; s++) {
    for (const adv of advs) {
      for (const st of adv.buildStages(s)) {
        const numericOrText = st.choices.map((c) => c.labelEn.split(' ')[0]);
        assert.equal(new Set(numericOrText).size, st.choices.length, `Duplicate choice in ${adv.id} stage ${st.stageIndex} seed ${s}`);
      }
    }
  }
});

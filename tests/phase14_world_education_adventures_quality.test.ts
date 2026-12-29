import assert from 'node:assert/strict';
import test from 'node:test';
import {
  OUTFIT_OPTIONS,
  TROPHY_CATALOG,
} from '../src/core/catalog';
import {
  computeEarnedTrophies,
  createDefaultProfile,
  getSafeMatchDropCandidates,
  parseProfilePayload,
  unlockBadges,
} from '../src/core/profileStore';
import {
  CITY_BUILDINGS,
  DOOR_HALF_WIDTH,
  resolveWorldCollisions,
  WORLD_NPCS,
  WORLD_RELICS,
} from '../src/world/cityLayout';
import { getNpcDestinationForTime } from '../src/core/advancedAiSystems';
import { evaluateRigState, getAllInWorldRigs } from '../src/core/inWorldSimulationEngine';
import {
  createInitialGrandAdventureProgress,
  getAllGrandAdventures,
  solveGrandAdventureStage,
} from '../src/core/grandAdventuresEngine';
import {
  ARABIC_HARAKAT,
  formatLetterWithHaraka,
  generateLetterRecognitionQuiz,
} from '../src/core/foundationsCurriculum';
import { buildTutorLessons } from '../src/core/smartTutorCompanion';
import {
  computeAutoQualityTarget,
  computePixelRatioBudget,
} from '../src/world/assetLodManager';
import { evaluateRegionStreaming, getAllWorldRegions } from '../src/core/worldRegionsEngine';

test('Crystal Cave is enterable through its south doorway, registers rig & regional telemetry', () => {
  const cave = CITY_BUILDINGS.find((b) => b.id === 'cave-geology');
  assert.ok(cave, 'cave-geology building collider exists');
  assert.equal(cave.enterable, true);
  assert.equal(cave.kind, 'cave');
  assert.equal(cave.doorSide, 'south');

  // Entering cleanly along center X through south doorway succeeds without pushing back out
  const doorwayZ = cave.z + cave.halfD;
  const insideAttempt = resolveWorldCollisions(cave.x, cave.z, 0.55, 130, 0);
  assert.equal(insideAttempt.x, cave.x);
  assert.equal(insideAttempt.z, cave.z);

  // Walking outside doorway threshold stays clear
  const justBeforeDoor = resolveWorldCollisions(cave.x, doorwayZ + 0.1, 0.4, 130, 0);
  assert.ok(Math.abs(justBeforeDoor.x - cave.x) <= DOOR_HALF_WIDTH);

  // Astronomy/North Mountain region tracks cave-geology
  const northRegion = getAllWorldRegions().find((r) => r.id === 'region-astronomy-cosmos');
  assert.ok(northRegion?.buildingIds.includes('cave-geology'));

  // Geology crystal rig calibrates cleanly inside the cave
  const caveRig = getAllInWorldRigs().find((r) => r.id === 'rig-cave-crystal');
  assert.ok(caveRig);
  assert.equal(caveRig.buildingId, 'cave-geology');
  const tuned = evaluateRigState(caveRig, caveRig.targetVal);
  assert.equal(tuned.calibrated, true);
});

test('Commuter student/citizen/geologist NPCs and new world relics have valid daily schedules', () => {
  const ids = WORLD_NPCS.map((n) => n.id);
  for (const required of ['npc-geologist-cave', 'npc-student-yara', 'npc-student-zaid', 'npc-citizen-amira']) {
    assert.ok(ids.includes(required), `Missing NPC ${required}`);
  }

  for (const npcId of ['npc-student-yara', 'npc-student-zaid', 'npc-citizen-amira', 'npc-geologist-cave']) {
    const def = WORLD_NPCS.find((n) => n.id === npcId)!;
    const morning = getNpcDestinationForTime(def.id, def.homeX, def.homeZ, 0.30);
    const noon = getNpcDestinationForTime(def.id, def.homeX, def.homeZ, 0.50);
    const afternoon = getNpcDestinationForTime(def.id, def.homeX, def.homeZ, 0.72);
    const evening = getNpcDestinationForTime(def.id, def.homeX, def.homeZ, 0.90);
    // Commuter destination meaningfully moves between day phases
    const uniquePositions = new Set([
      `${morning.x},${morning.z}`,
      `${noon.x},${noon.z}`,
      `${afternoon.x},${afternoon.z}`,
      `${evening.x},${evening.z}`,
    ]);
    assert.ok(uniquePositions.size >= 2, `NPC ${npcId} has varied daily commuter stops`);
  }

  const relicIds = WORLD_RELICS.map((r) => r.id);
  assert.ok(relicIds.includes('relic-crystal-quartz'));
  assert.ok(relicIds.includes('relic-village-lantern'));
});

test('Arabic Harakat formation & seeded Letter Recognition quiz work for zero-to-pro literacy', () => {
  assert.equal(ARABIC_HARAKAT.length, 4);
  assert.equal(formatLetterWithHaraka('ب', 'fatha'), 'بَ');
  assert.equal(formatLetterWithHaraka('شـ', 'damma'), 'شُ');
  assert.equal(formatLetterWithHaraka('س', 'kasra'), 'سِ');
  assert.equal(formatLetterWithHaraka('م', 'sukun'), 'مْ');

  const quizAr = generateLetterRecognitionQuiz('ar', 11);
  assert.equal(quizAr.choices.length, 4);
  assert.ok(quizAr.choices.some((c) => c.glyph === quizAr.targetGlyph));

  const quizEn = generateLetterRecognitionQuiz('en', 23);
  assert.equal(quizEn.choices.length, 4);
  assert.ok(quizEn.choices.some((c) => c.glyph === quizEn.targetGlyph));
});

test('Smart Tutor includes intermediate pH titration micro-sim with clear diagnostic bounds', () => {
  const lessons = buildTutorLessons(42, 'clear');
  const phLesson = lessons.find((l) => l.id === 'tutor-mid-chemistry-ph');
  assert.ok(phLesson, 'pH titration lesson exists');
  assert.equal(phLesson.tier, 'intermediate');

  const tooLow = phLesson.microSim.evaluate(phLesson.microSim.min);
  assert.equal(tooLow.ok, false);
  const exact = phLesson.microSim.evaluate(phLesson.microSim.targetVal);
  assert.equal(exact.ok, true);
});

test('Grand Adventures include seeded Crystal Cave & Storm Bridge expeditions with anti-cheat rig checks', () => {
  const adventures = getAllGrandAdventures();
  const caveAdv = adventures.find((a) => a.id === 'grand-crystal-cave-expedition');
  const bridgeAdv = adventures.find((a) => a.id === 'grand-bridge-storm-rescue');
  assert.ok(caveAdv && bridgeAdv);

  // Seed variation prevents static memorization
  const s1 = caveAdv.buildStages(101);
  const s2 = caveAdv.buildStages(202);
  assert.notEqual(s1[0].challengePromptEn, s2[0].challengePromptEn);

  // Enforcing 3D rig calibration rejects stage completion until the rig is actually calibrated
  const progress = createInitialGrandAdventureProgress();
  const blocked = solveGrandAdventureStage('grand-crystal-cave-expedition', 0, 'ans', 101, progress, {
    enforceRigCheck: true,
    calibratedRigIds: [],
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.missingRigId, 'rig-cave-crystal');

  // Solving all stages completes the expedition and awards badge/xp/coins
  let cur = progress;
  for (let i = 0; i < s1.length; i++) {
    const reqRig = s1[i].requiredRigId;
    const step = solveGrandAdventureStage('grand-crystal-cave-expedition', i, 'ans', 101, cur, {
      enforceRigCheck: true,
      calibratedRigIds: reqRig ? [reqRig] : [],
    });
    assert.equal(step.ok, true);
    cur = step.nextProgress;
    if (i === s1.length - 1) {
      assert.equal(step.completedAdventure, true);
      assert.ok(step.xpEarned > 0);
    }
  }
});

test('Multicultural styles, progression trophies, Auto FPS scaling & permanent-vs-temp match fairness', () => {
  // Outfit & trophy metadata
  assert.ok(OUTFIT_OPTIONS.some((o) => o.id === 'field-vest'));
  assert.ok(TROPHY_CATALOG.some((t) => t.id === 'trophy-foundations-reader'));
  assert.ok(TROPHY_CATALOG.some((t) => t.id === 'trophy-crystal-geologist'));

  // GraphicsQuality 'auto' round-trips cleanly through profile parser
  const base = createDefaultProfile();
  base.graphics = 'auto';
  const parsed = parseProfilePayload(JSON.stringify(base));
  assert.equal(parsed.graphics, 'auto');

  // Literacy & geology progress unlock badges and trophies fairly without pay-to-win
  parsed.disciplineMastery.language_logic = {
    xp: 80,
    stagesCompleted: ['discover'],
    accuracyHits: 4,
    attempts: 4,
    lastPracticedAt: Date.now(),
  };
  parsed.homeState.completedQuests = ['quest-crystal-cave'];
  const badges = unlockBadges(parsed);
  assert.ok(badges.includes('foundations-reader'));
  assert.ok(badges.includes('crystal-geologist'));
  const trophies = computeEarnedTrophies(parsed);
  assert.ok(trophies.includes('trophy-foundations-reader'));
  assert.ok(trophies.includes('trophy-crystal-geologist'));

  // Permanent-vs-Temp match loot safety: home trophies & outfits are never dropped upon elimination
  const dropCandidates = getSafeMatchDropCandidates(
    [
      { uid: 'u1', itemId: 'trophy-crystal-geologist', level: 1 },
      { uid: 'u2', itemId: 'temp-field-kit', level: 2 },
    ],
    {
      ...parsed.homeState,
      earnedTrophies: ['trophy-crystal-geologist'],
    },
  );
  assert.equal(dropCandidates.length, 1);
  assert.equal(dropCandidates[0].itemId, 'temp-field-kit');

  // Auto FPS hysteresis controller & DPR budget stay bounded and safe for Software GL
  assert.equal(computeAutoQualityTarget(22, 'high'), 'medium');
  assert.equal(computeAutoQualityTarget(22, 'medium'), 'low');
  assert.equal(computeAutoQualityTarget(58, 'low'), 'medium');
  assert.equal(computeAutoQualityTarget(40, 'medium'), 'medium'); // hysteresis band preserves stability
  assert.equal(computePixelRatioBudget(3, true, 'auto'), 1.0);
  assert.equal(computePixelRatioBudget(3, false, 'auto'), 1.5);

  const regionsLod = evaluateRegionStreaming(-24, -86, { highRadius: 72, mediumRadius: 155 });
  const northLod = regionsLod.find((r) => r.region.id === 'region-astronomy-cosmos');
  assert.ok(northLod?.showMidProps);
});

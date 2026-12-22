import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CHALLENGE_KINDS,
  CodingChallenge,
  computeChemistryPh,
  evaluateChallengeSolution,
  generateChallenge,
  simulateRoverProgram,
} from '../src/core/challenges';
import {
  advanceStoryChoice,
  awardMysteryDiscovery,
  awardRelicDiscovery,
  completeWorldQuest,
  createDefaultProfile,
  getAvailableSkillPoints,
  getSafeMatchDropCandidates,
  parseProfilePayload,
  purchaseHomeCosmetic,
  purchaseHomeFurniture,
  purchaseRobotModule,
  purchaseVehicleSkin,
  rechargeProfileRobot,
  runProfileRobotChallenge,
  toggleHomeFurniture,
  trainProfileRobot,
  unlockSkillNode,
} from '../src/core/profileStore';
import {
  getNpcScheduleActivity,
  getRankForLevel,
  MYSTERY_ZONES,
  STORY_ADVENTURES,
  VEHICLE_SKINS,
} from '../src/core/progressionSystems';
import { OwnedItem, WORLD_HALF_SIZE } from '../src/core/catalog';
import {
  findSafeSpawn,
  getTrainPose,
  resolveWorldCollisions,
  WORLD_NPCS,
  WORLD_RELICS,
} from '../src/world/cityLayout';
import { MatchEngine } from '../src/core/matchEngine';
import { createInitialStore } from '../server/persistence';

test('all 8 scientific challenge kinds generate cleanly across all 3 difficulties', () => {
  for (const difficulty of ['explorer', 'scholar', 'master'] as const) {
    for (const kind of ALL_CHALLENGE_KINDS) {
      const ch = generateChallenge(kind, difficulty);
      assert.equal(ch.kind, kind);
      assert.equal(ch.difficulty, difficulty);
      assert.ok(ch.titleAr.length > 0 && ch.titleEn.length > 0);
    }
  }
});

test('chemistry pH stoichiometry evaluator matches target pH and catalyst', () => {
  assert.equal(computeChemistryPh(2, 2), 7.0);
  assert.equal(computeChemistryPh(5, 2), 8.5);
  const ch = generateChallenge('chemistry', 'scholar');
  assert.equal(ch.kind, 'chemistry');
  if (ch.kind === 'chemistry') {
    assert.equal(
      evaluateChallengeSolution(ch, { baseDrops: 5, acidDrops: 2, catalyst: ch.targetCatalyst }),
      true,
    );
    assert.equal(
      evaluateChallengeSolution(ch, { baseDrops: 2, acidDrops: 2, catalyst: ch.targetCatalyst }),
      false,
    );
  }
});

test('coding rover grid simulator reaches goal and rejects obstacles', () => {
  const ch: CodingChallenge = {
    kind: 'coding',
    difficulty: 'explorer',
    titleAr: 'Rover',
    titleEn: 'Rover',
    gridSize: 5,
    startX: 0,
    startY: 2,
    startDir: 0,
    goalX: 2,
    goalY: 1,
    obstacles: [[1, 1]],
    maxSteps: 8,
  };
  assert.equal(simulateRoverProgram(ch, ['F', 'F', 'L', 'F']).reachedGoal, true);
  assert.equal(evaluateChallengeSolution(ch, ['F', 'F', 'L', 'F']), true);
  assert.equal(simulateRoverProgram(ch, ['F', 'L', 'F']).hitObstacle, true);
});

test('linguistics heritage cipher evaluates exact option index', () => {
  const ch = generateChallenge('linguistics', 'master');
  assert.equal(ch.kind, 'linguistics');
  if (ch.kind === 'linguistics') {
    assert.equal(evaluateChallengeSolution(ch, ch.correctIndex), true);
    assert.equal(evaluateChallengeSolution(ch, (ch.correctIndex + 1) % ch.options.length), false);
  }
});

test('profile v2 safely migrates to v3 preserving XP, coins, and appearance', () => {
  const legacyV2 = JSON.stringify({
    version: 2,
    practiceXp: 480,
    coins: 310,
    gems: 22,
    duelsWon: 3,
    appearance: {
      skinColor: '#f0c8a8',
      hairColor: '#1e2228',
      jacketColor: '#4f46e5',
      pantsColor: '#283847',
      headwear: 'visor',
      eyewear: 'tech-visor',
    },
  });
  const migrated = parseProfilePayload(legacyV2);
  assert.equal(migrated.version, 3);
  assert.equal(migrated.practiceXp, 480);
  assert.equal(migrated.coins, 310);
  assert.equal(migrated.appearance.headwear, 'visor');
  assert.equal(migrated.appearance.shoeStyle, 'sneakers');
  assert.ok(migrated.homeState.unlockedFurniture.includes('study-desk'));
});

test('home furniture & cosmetic purchases deduct coins safely and toggle placement', () => {
  let profile = createDefaultProfile();
  profile.coins = 200;

  const res = purchaseHomeFurniture(profile, 'bookshelf');
  assert.equal(res.ok, true);
  assert.equal(res.profile.coins, 140);
  assert.ok(res.profile.homeState.unlockedFurniture.includes('bookshelf'));
  assert.ok(res.profile.homeState.placedFurniture.includes('bookshelf'));

  const dup = purchaseHomeFurniture(res.profile, 'bookshelf');
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'already_owned');

  const toggled = toggleHomeFurniture(res.profile, 'bookshelf');
  assert.equal(toggled.homeState.placedFurniture.includes('bookshelf'), false);

  const cos = purchaseHomeCosmetic(toggled, 'parachute', 'sunrise-gold');
  assert.equal(cos.ok, true);
  assert.equal(cos.profile.coins, 70);
  assert.equal(cos.profile.appearance.parachuteSkin, 'sunrise-gold');

  const broke = purchaseHomeCosmetic(cos.profile, 'buddy', 'crystal-core');
  assert.equal(broke.ok, false);
  assert.equal(broke.reason, 'insufficient_coins');
});

test('relic discoveries and NPC quests are idempotent and unlock trophies automatically', () => {
  let profile = createDefaultProfile();
  const r1 = awardRelicDiscovery(profile, 'relic-1', 50, 30);
  const r1Repeat = awardRelicDiscovery(r1.profile, 'relic-1', 50, 30);
  assert.equal(r1.discoveredNew, true);
  assert.equal(r1Repeat.discoveredNew, false);
  assert.equal(r1.profile.practiceXp, r1Repeat.profile.practiceXp);

  const r2 = awardRelicDiscovery(r1.profile, 'relic-2', 50, 30);
  const r3 = awardRelicDiscovery(r2.profile, 'relic-3', 50, 30);
  assert.ok(r3.profile.homeState.earnedTrophies.includes('trophy-relic-hunter'));

  const q1 = completeWorldQuest(r3.profile, 'quest-chemistry-catalyst', 60, 40);
  assert.equal(q1.completedNew, true);
  assert.ok(q1.profile.homeState.earnedTrophies.includes('trophy-rescuer-star'));
});

test('fair match drop rule never exposes permanent home possessions', () => {
  const profile = createDefaultProfile();
  const inMatchTempTools: OwnedItem[] = [
    { uid: 't1', itemId: 'calculator', level: 2 },
    { uid: 't2', itemId: 'microscope', level: 1 },
  ];
  const drops = getSafeMatchDropCandidates(inMatchTempTools, profile.homeState);
  assert.equal(drops.length, 2);
  // Permanent item IDs can never appear in drops even if mistakenly passed
  const mixed: OwnedItem[] = [
    ...inMatchTempTools,
    { uid: 'perm', itemId: 'study-desk', level: 1 },
    { uid: 'perm2', itemId: 'sneakers', level: 1 },
  ];
  const safeDrops = getSafeMatchDropCandidates(mixed, profile.homeState);
  assert.deepEqual(
    safeDrops.map((d) => d.itemId),
    ['calculator', 'microscope'],
  );
});

test('world layout supports walking through Player Home north doorway and train loop stays bounded', () => {
  // North doorway of player-home is at x=-36, z=56 - 5.8 = 50.2
  const inside = resolveWorldCollisions(-36, 55, 0.55, WORLD_HALF_SIZE, 0);
  assert.ok(Math.abs(inside.x - -36) < 0.01 && Math.abs(inside.z - 55) < 0.01);

  const safe = findSafeSpawn(0, 26, WORLD_HALF_SIZE);
  assert.ok(Math.hypot(safe.x, safe.z) < WORLD_HALF_SIZE);

  for (let t = 0; t <= 60; t += 5) {
    const pose = getTrainPose(t);
    assert.ok(Math.abs(pose.x) <= WORLD_HALF_SIZE && Math.abs(pose.z) <= WORLD_HALF_SIZE);
  }
  assert.ok(WORLD_NPCS.length >= 6);
  assert.ok(WORLD_RELICS.length >= 5);
});

test('MatchEngine spawnRemoteAbilityFx queues beam and radial pulse FX and decays cleanly', () => {
  const profile = createDefaultProfile();
  const engine = new MatchEngine(profile.appearance);
  engine.setupMatch('explore', profile.appearance, 'playing', 'metropolis');
  engine.spawnRemoteAbilityFx({ kind: 'beam', x: 2, z: 4, tx: 10, tz: 12, color: '#38bdf8' });
  engine.spawnRemoteAbilityFx({ kind: 'shield', x: 3, z: 5, color: '#22d3ee' });
  assert.equal(engine.activeBeams.length, 1);
  assert.equal(engine.pulseFx.length, 1);
  engine.tick(1.0, false);
  assert.equal(engine.activeBeams.length, 0);
  assert.equal(engine.pulseFx.length, 0);
});

test('server persistence initial store provides empty worldFeed array and seeded globalEvents', () => {
  const store = createInitialStore();
  assert.ok(Array.isArray(store.worldFeed));
  assert.equal(store.worldFeed.length, 0);
  assert.ok(Array.isArray(store.globalEvents));
  assert.ok(store.globalEvents.length >= 2);
});

test('ranks and branching skill tree enforce prerequisites and SP limits', () => {
  let profile = createDefaultProfile();
  assert.equal(getRankForLevel(1).id, 'novice');
  assert.equal(getRankForLevel(6).id, 'engineer');
  assert.equal(getAvailableSkillPoints(profile), 1);

  const locked = unlockSkillNode(profile, 'sci-lab-master');
  assert.equal(locked.ok, false);
  assert.equal(locked.reason, 'missing_req');

  const first = unlockSkillNode(profile, 'sci-clarity');
  assert.equal(first.ok, true);
  assert.equal(getAvailableSkillPoints(first.profile), 0);

  const broke = unlockSkillNode(first.profile, 'exp-compass');
  assert.equal(broke.ok, false);
  assert.equal(broke.reason, 'no_sp');
});

test('branching story adventures advance stages, award rewards, and unlock ending badges', () => {
  let profile = createDefaultProfile();
  const adv = STORY_ADVENTURES[0];
  const s1 = advanceStoryChoice(profile, adv.id, adv.stages[0].choices[0].id);
  assert.equal(s1.ok, true);
  assert.equal(s1.profile.storyProgress[adv.id].stage, 1);

  const s2 = advanceStoryChoice(s1.profile, adv.id, adv.stages[1].choices[1].id);
  assert.equal(s2.ok, true);
  assert.equal(s2.profile.storyProgress[adv.id].stage, 2);

  const s3 = advanceStoryChoice(s2.profile, adv.id, adv.stages[2].choices[0].id);
  assert.equal(s3.ok, true);
  assert.equal(s3.finishedEndingId, 'guardian-of-heritage');
  assert.ok(s3.profile.badges.includes('story-finisher'));
  assert.ok(s3.profile.badges.includes(adv.badgeId));

  // Cannot replay completed ending state
  const repeat = advanceStoryChoice(s3.profile, adv.id, adv.stages[2].choices[1].id);
  assert.equal(repeat.ok, false);
});

test('mystery zone discovery is idempotent and awards curator bonus gems', () => {
  let profile = createDefaultProfile();
  profile.unlockedSkills = ['exp-curator'];
  const mz = MYSTERY_ZONES[0];
  const first = awardMysteryDiscovery(profile, mz.id);
  assert.equal(first.discoveredNew, true);
  assert.equal(first.gemsGain, mz.rewardGems * 2);

  const second = awardMysteryDiscovery(first.profile, mz.id);
  assert.equal(second.discoveredNew, false);
  assert.equal(second.gemsGain, 0);

  const third = awardMysteryDiscovery(first.profile, MYSTERY_ZONES[1].id);
  assert.ok(third.profile.badges.includes('mystery-seeker'));
});

test('robot companion training enforces energy pacing, modules, and challenges', () => {
  let profile = createDefaultProfile();
  profile.coins = 300;
  for (let i = 0; i < 5; i++) {
    const t = trainProfileRobot(profile, 'intelligence');
    assert.equal(t.ok, true);
    profile = t.profile;
  }
  const tired = trainProfileRobot(profile, 'agility');
  assert.equal(tired.ok, false);
  assert.equal(tired.reason, 'low_energy');

  profile = rechargeProfileRobot(profile);
  assert.equal(profile.robotState.energy, 100);
  assert.ok(profile.robotState.level >= 2);

  const mod = purchaseRobotModule(profile, 'mod-optics');
  assert.equal(mod.ok, true);
  assert.equal(mod.profile.robotState.activeModule, 'mod-optics');

  const duel = runProfileRobotChallenge(mod.profile, 'bot-siraj', true);
  assert.equal(duel.ok, true);
  assert.equal(duel.won, true);
  assert.ok(duel.profile.badges.includes('robot-trainer'));
});

test('vehicle skins purchase fairly with coins and NPC daily schedules change across timeOfDay', () => {
  const profile = { ...createDefaultProfile(), coins: 120 };
  const target = VEHICLE_SKINS[1];
  const buy = purchaseVehicleSkin(profile, target.id);
  assert.equal(buy.ok, true);
  assert.equal(buy.profile.coins, 120 - target.costCoins);
  assert.equal(buy.profile.activeVehicleSkin, target.id);

  assert.equal(getNpcScheduleActivity(0.3, true).slot, 'morning');
  assert.equal(getNpcScheduleActivity(0.5, false).slot, 'noon');
  assert.equal(getNpcScheduleActivity(0.7, true).slot, 'afternoon');
  assert.equal(getNpcScheduleActivity(0.95, false).slot, 'evening');
});



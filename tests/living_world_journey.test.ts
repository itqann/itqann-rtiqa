import test from 'node:test';
import assert from 'node:assert/strict';
import {
  claimJourneyChapterReward,
  createInitialJourneyProgressState,
  evaluateLocationStepUpdates,
  getAllJourneyChapters,
  getJourneyStageStatus,
  recordJourneyEvent,
  registerJourneyChapter,
  selectActiveJourneyChapter,
} from '../src/core/livingWorldJourneyEngine';
import {
  CITY_BUILDINGS,
  resolveWorldCollisions,
  WORLD_NPCS,
} from '../src/world/cityLayout';
import { getZoneAt } from '../src/core/scientificCombatEngine';
import { DEFAULT_APPEARANCE } from '../src/core/catalog';
import { MatchEngine } from '../src/core/matchEngine';

test('Living World Journey: full sequential flow from Home -> Academy -> Skill -> 3D Rig -> Clash -> Rewards', () => {
  let state = createInitialJourneyProgressState('chapter-home-to-arena');

  // Cannot claim before completing stages
  const earlyClaim = claimJourneyChapterReward(state);
  assert.equal(earlyClaim.ok, false);
  assert.equal(earlyClaim.reason, 'incomplete');

  // Prerequisite ordering: cannot record clash_won while still on home_prep
  const prematureClash = recordJourneyEvent(state, 'clash_won');
  assert.equal(prematureClash.newlyCompletedStage, null);
  assert.equal(getJourneyStageStatus(prematureClash.state).completedCount, 0);

  // Step 1: Prepare at Explorer Home (-36, 52)
  const homeRes = evaluateLocationStepUpdates(state, -36, 52.8);
  assert.ok(homeRes.newlyCompletedStage);
  assert.equal(homeRes.newlyCompletedStage?.id, 'stage-home-prep');
  state = homeRes.state;

  // Step 2: Travel across streets/bridge to Academy (0, -4)
  const travRes = evaluateLocationStepUpdates(state, 0, -4);
  assert.ok(travRes.newlyCompletedStage);
  assert.equal(travRes.newlyCompletedStage?.id, 'stage-travel-academy');
  state = travRes.state;

  // Step 3: Learn a real skill inside Classroom / Academy
  const learnRes = recordJourneyEvent(state, 'skill_learned');
  assert.ok(learnRes.newlyCompletedStage);
  assert.equal(learnRes.newlyCompletedStage?.id, 'stage-learn-skill');
  state = learnRes.state;

  // Step 4: Calibrate an interactive 3D simulation rig
  const expRes = recordJourneyEvent(state, 'experiment_applied');
  assert.ok(expRes.newlyCompletedStage);
  assert.equal(expRes.newlyCompletedStage?.id, 'stage-apply-experiment');
  state = expRes.state;

  // Step 5: Win a live scientific clash
  const clashRes = recordJourneyEvent(state, 'clash_won');
  assert.ok(clashRes.newlyCompletedStage);
  assert.equal(clashRes.newlyCompletedStage?.id, 'stage-win-clash');
  state = clashRes.state;

  const statusReady = getJourneyStageStatus(state);
  assert.equal(statusReady.readyToClaim, true);
  assert.equal(statusReady.progressPct, 100);

  // Claim Chapter Reward once (and prevent duplicate claim)
  const claim = claimJourneyChapterReward(state);
  assert.equal(claim.ok, true);
  assert.ok(claim.xpAwarded >= 100);
  assert.ok(claim.coinsAwarded >= 50);

  const dupClaim = claimJourneyChapterReward(claim.state);
  assert.equal(dupClaim.ok, false);
  assert.equal(dupClaim.reason, 'already_claimed');
});

test('Living World Registry supports adding extensible future chapters & tracks', () => {
  const before = getAllJourneyChapters().length;
  registerJourneyChapter({
    id: 'chapter-custom-ext',
    titleAr: 'فصل مخصص للتوسع المستقبلي',
    titleEn: 'Extensible Future City Chapter',
    summaryAr: 'اختبار تسجيل الفصول المستقبلية.',
    summaryEn: 'Verify extensible chapter registration.',
    rewardXp: 80,
    rewardCoins: 60,
    rewardGems: 2,
    stages: [
      {
        id: 'ext-1',
        kind: 'learn_skill',
        titleAr: 'تعلّم مهارة متقدمة',
        titleEn: 'Learn Advanced Skill',
        hintAr: 'افتح الدرس',
        hintEn: 'Open Lesson',
        waypointX: 0,
        waypointZ: 0,
        requiredEvent: 'skill_learned',
      },
    ],
  });
  assert.equal(getAllJourneyChapters().length, before + 1);
  let state = createInitialJourneyProgressState();
  state = selectActiveJourneyChapter(state, 'chapter-custom-ext');
  assert.equal(getJourneyStageStatus(state).chapter.id, 'chapter-custom-ext');
});

test('Enterable Observatory (obs-base) and Science Market (market-souq) allow doorway entry & safe-zone alignment', () => {
  const market = CITY_BUILDINGS.find((b) => b.id === 'market-souq');
  const obs = CITY_BUILDINGS.find((b) => b.id === 'obs-base');
  assert.ok(market?.enterable, 'market-souq must be enterable');
  assert.ok(obs?.enterable, 'obs-base must be enterable');

  // Walk through Market North doorway (x=-14, z=43 -> interior z=47)
  const mDoorWalk = resolveWorldCollisions(-14, 43.2, 0.5, 82, 0);
  assert.equal(mDoorWalk.x, -14);
  assert.equal(mDoorWalk.z, 43.2);
  const mInteriorWalk = resolveWorldCollisions(-14, 47.0, 0.5, 82, 0);
  assert.equal(mInteriorWalk.z, 47.0);

  // Walk through Observatory South doorway (x=0, z=-50 -> interior z=-55)
  const obsDoorWalk = resolveWorldCollisions(0, -50.2, 0.5, 82, 0);
  assert.equal(obsDoorWalk.z, -50.2);
  const obsInteriorWalk = resolveWorldCollisions(0, -55.0, 0.5, 82, 0);
  assert.equal(obsInteriorWalk.z, -55.0);

  // Safe learning zones match actual building locations
  assert.equal(getZoneAt(-36, 56).id, 'zone-residential-home');
  assert.equal(getZoneAt(-14, 48).id, 'zone-science-market');

  // Specialized NPCs registered for Market & Observatory
  assert.ok(WORLD_NPCS.some((n) => n.id === 'npc-merchant-souq'));
  assert.ok(WORLD_NPCS.some((n) => n.id === 'npc-scholar-obs'));
});

test('MatchEngine spawns cleanly at Home & surfaces interior building context prompts', () => {
  const engine = new MatchEngine(DEFAULT_APPEARANCE);
  engine.setupMatch('explore', DEFAULT_APPEARANCE, 'playing', 'metropolis', { spawnAtHome: true });
  const p = engine.getPlayer();
  assert.equal(p.x, -36);
  assert.equal(p.z, 46.5);
  assert.equal(engine.getNearbyInteract()?.kind, 'home');

  // Stepping inside Academy Classroom surfaces interactive classroom building prompt
  engine.loot = engine.loot.filter((l) => Math.hypot(l.x, l.z + 6) > 5);
  engine.setPlayerTransform(0, 0, -6, 0, 0, false);
  const acadCtx = engine.getNearbyInteract();
  assert.equal(acadCtx?.kind, 'building');
  assert.equal(acadCtx?.id, 'academy-main');

  // Stepping inside Science Market surfaces market prompt
  engine.loot = engine.loot.filter((l) => Math.hypot(l.x + 14, l.z - 48) > 5);
  engine.setPlayerTransform(-14, 0, 48, 0, 0, false);
  const mktCtx = engine.getNearbyInteract();
  assert.equal(mktCtx?.kind, 'building');
  assert.equal(mktCtx?.id, 'market-souq');

  // Stepping inside Innovation Lab Hangar, Energy Core, & Heritage Pavilion also surfaces building prompts
  engine.loot = engine.loot.filter((l) => Math.hypot(l.x - 32, l.z + 44) > 5 && Math.hypot(l.x - 44, l.z - 36) > 5 && Math.hypot(l.x - 62, l.z - 60) > 5);
  engine.setPlayerTransform(32, 0, -44, 0, 0, false);
  assert.equal(engine.getNearbyInteract()?.id, 'lab-hangar');
  engine.setPlayerTransform(44, 0, 36, 0, 0, false);
  assert.equal(engine.getNearbyInteract()?.id, 'energy-core');
});

test('Building stations registry supports extension & citizen study tips boost focus without fake mastery', async () => {
  const mod = await import('../src/core/livingWorldJourneyEngine');
  assert.ok(mod.getAllBuildingStations().length >= 7);

  mod.registerBuildingStation({
    id: 'ai-campus-future',
    x: 80,
    z: -80,
    interactRadius: 6,
    labelAr: 'مختبر الذكاء الاصطناعي المستقبلي',
    labelEn: 'Future AI Campus Lab',
    discipline: 'mechanics',
    domain: 'coding',
    academyTab: 'tree',
  });
  assert.equal(mod.getBuildingStationById('ai-campus-future')?.domain, 'coding');

  const engine = new MatchEngine(DEFAULT_APPEARANCE);
  engine.setupMatch('explore', DEFAULT_APPEARANCE, 'playing', 'metropolis');
  const p = engine.getPlayer();
  p.focus = 60;
  const tip = engine.interactWithCitizenTip(0);
  assert.ok(tip.ar.length > 5 && tip.en.length > 5);
  assert.equal(p.focus, 66);
  assert.equal(p.knowledgePoints, 0);
});


import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultRobotTraining,
  evaluateLabPrototype,
  getNpcDestinationForTime,
  GRAND_EXPEDITIONS,
  LAB_BLUEPRINTS,
  NOVEL_SCENARIOS,
  simulateAutonomousRobotRun,
  simulateRobotArenaMatch,
} from '../src/core/advancedAiSystems';
import { createDefaultRobotState } from '../src/core/progressionSystems';
import {
  advanceGrandExpedition,
  craftLabPrototype,
  createDefaultProfile,
  parseProfilePayload,
  recordNovelScenarioRun,
  setRobotBehaviorAndPolicy,
} from '../src/core/profileStore';
import { createInitialStore } from '../server/persistence';

test('autonomous novel scenario adapts decisions based on trained doctrine and policy', () => {
  const baseRobot = { ...createDefaultRobotState(), intelligence: 26, agility: 20, cooperation: 20 };
  const analyst = createDefaultRobotTraining();
  analyst.behavior = 'analyst';
  analyst.policy = { obstacle: 'scan', lowEnergy: 'conserve', behindRival: 'precision-line' };

  const scout = createDefaultRobotTraining();
  scout.behavior = 'scout';
  scout.policy = { obstacle: 'reroute', lowEnergy: 'relay', behindRival: 'adapt-speed' };

  const rAnalyst = simulateAutonomousRobotRun(baseRobot, analyst, 'scn-sand-gust');
  const rScout = simulateAutonomousRobotRun(baseRobot, scout, 'scn-sand-gust');

  assert.equal(rAnalyst.steps.length, 3);
  assert.notEqual(rAnalyst.steps[0].actionEn, rScout.steps[0].actionEn);
  assert.ok(rAnalyst.totalScore > rScout.totalScore, 'Analyst with scan policy should outperform on sand gust obstacle scenario');
  assert.equal(rAnalyst.succeeded, true);
});

test('robot arena match runs 3 non-trivia tactical rounds fairly', () => {
  const res = simulateRobotArenaMatch(
    {
      int: 34,
      agi: 30,
      coop: 28,
      behavior: 'builder',
      policy: { obstacle: 'scan', lowEnergy: 'solar-harvest', behindRival: 'precision-line' },
      rating: 1000,
    },
    {
      int: 20,
      agi: 18,
      coop: 19,
      behavior: 'analyst',
      policy: { obstacle: 'collaborate', lowEnergy: 'conserve', behindRival: 'hazard-bait' },
      rating: 1000,
    },
    42,
  );
  assert.equal(res.rounds.length, 3);
  assert.equal(res.won, true);
  assert.ok(res.ratingDelta > 0);
  assert.ok(res.xpWon > 0);
});

test('profile persists robot training, crafted inventions, and expedition progress safely', () => {
  let profile = createDefaultProfile();
  profile = setRobotBehaviorAndPolicy(profile, 'scout', {
    obstacle: 'reroute',
    lowEnergy: 'solar-harvest',
    behindRival: 'adapt-speed',
  });
  assert.equal(profile.robotTraining.behavior, 'scout');

  const simRun = recordNovelScenarioRun(profile, NOVEL_SCENARIOS[0].id);
  assert.ok(simRun.profile.robotTraining.memoryScore > profile.robotTraining.memoryScore);

  const restored = parseProfilePayload(JSON.stringify(simRun.profile));
  assert.equal(restored.robotTraining.behavior, 'scout');
  assert.equal(restored.robotTraining.memoryScore, simRun.profile.robotTraining.memoryScore);
});

test('invention lab crafts real expedition tools and rejects incomplete builds', () => {
  const incomplete = evaluateLabPrototype(['solar-cell', 'light-sensor']);
  assert.equal(incomplete.matchedBlueprint, null);
  assert.equal(incomplete.efficiency, 0);

  const lampPlan = LAB_BLUEPRINTS.find((b) => b.id === 'inv-smart-lamp')!;
  let profile = createDefaultProfile();
  const built = craftLabPrototype(profile, lampPlan.recipe);
  assert.equal(built.newlyCrafted, true);
  assert.ok(built.profile.craftedInventions.includes('inv-smart-lamp'));
  assert.ok(built.profile.expeditionTools.includes(lampPlan.expeditionToolId));
  assert.ok(built.evalResult.efficiency >= 90);
});

test('grand expeditions enforce crafted tool and robot power prerequisites', () => {
  let profile = createDefaultProfile();
  const blocked = advanceGrandExpedition(profile, GRAND_EXPEDITIONS[0].id, 60);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'missing_tool');

  const waterPlan = LAB_BLUEPRINTS.find((b) => b.id === 'inv-bio-desal')!;
  profile = craftLabPrototype(profile, waterPlan.recipe).profile;

  const lowPow = advanceGrandExpedition(profile, GRAND_EXPEDITIONS[0].id, 20);
  assert.equal(lowPow.ok, false);
  assert.equal(lowPow.reason, 'low_robot_power');

  const ok = advanceGrandExpedition(profile, GRAND_EXPEDITIONS[0].id, 65);
  assert.equal(ok.ok, true);
  assert.equal(ok.profile.expeditionProgress[GRAND_EXPEDITIONS[0].id], 1);
});

test('smart NPC daily schedule shifts destination coordinates across timeOfDay', () => {
  const morning = getNpcDestinationForTime('npc-mentor-sanaa', 6, 6, 0.3);
  const noon = getNpcDestinationForTime('npc-mentor-sanaa', 6, 6, 0.5);
  const evening = getNpcDestinationForTime('npc-mentor-sanaa', 6, 6, 0.9);
  assert.notDeepEqual(morning, noon);
  assert.notDeepEqual(noon, evening);
});

test('initial server store seeds live city incidents and global robot arena bots', () => {
  const store = createInitialStore();
  assert.ok(store.cityIncidents.length >= 3);
  assert.ok(store.arenaRobots.length >= 4);
  assert.ok(store.cityIncidents.every((i) => i.solutions.length >= 2 && i.goal > 0));
});

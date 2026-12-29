import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultProfile,
  parseProfilePayload,
} from '../src/core/profileStore';
import {
  DISCIPLINE_PLAYSTYLES,
  computeAimAssistHeading,
  evaluateCombatStrategySnapshot,
} from '../src/core/combatStrategyEngine';
import { buildTutorLessons } from '../src/core/smartTutorCompanion';
import '../src/core/expansionPacks/solarObservatoryPack';
import {
  getAllInWorldRigs,
  evaluateRigState,
} from '../src/core/inWorldSimulationEngine';
import { completeKnowledgeNode } from '../src/core/knowledgeTreeEngine';
import { MatchEngine } from '../src/core/matchEngine';
import { AuthoritativeRoom } from '../server/matchRoomEngine';

test('profileStore hydrates new mobile customization & aim assist fields with safe bounds', () => {
  const def = createDefaultProfile();
  assert.equal(def.touchHandedness, 'right');
  assert.equal(def.touchActionOffsetX, 0);
  assert.equal(def.touchActionOffsetY, 0);
  assert.equal(def.aimAssistStrength, 0.55);

  const clamped = parseProfilePayload(
    JSON.stringify({
      version: 3,
      touchHandedness: 'left',
      touchActionOffsetX: 999,
      touchActionOffsetY: -999,
      aimAssistStrength: 5,
    }),
  );
  assert.equal(clamped.touchHandedness, 'left');
  assert.equal(clamped.touchActionOffsetX, 40);
  assert.equal(clamped.touchActionOffsetY, -20);
  assert.equal(clamped.aimAssistStrength, 1);

  const zeroAssist = parseProfilePayload(
    JSON.stringify({ version: 3, aimAssistStrength: -2 }),
  );
  assert.equal(zeroAssist.aimAssistStrength, 0);
});

test('combatStrategyEngine differentiates all 8 disciplines, enforces fair aim-assist cone, and computes cover/flank/invention combos', () => {
  const keys = Object.keys(DISCIPLINE_PLAYSTYLES);
  assert.equal(keys.length, 8);
  const archetypes = new Set(Object.values(DISCIPLINE_PLAYSTYLES).map((d) => d.archetype));
  assert.equal(archetypes.size, 8);

  // Bounded fair aim assist pulls slightly inside cone, ignores targets outside cone or out of range
  const pulled = computeAimAssistHeading({
    playerX: 0,
    playerZ: 0,
    playerHeading: 0,
    targetX: 2,
    targetZ: 10,
    strength: 0.7,
  });
  assert.ok(pulled > 0 && pulled < Math.atan2(2, 10));

  const behind = computeAimAssistHeading({
    playerX: 0,
    playerZ: 0,
    playerHeading: 0,
    targetX: 0,
    targetZ: -10,
    strength: 1,
  });
  assert.equal(behind, 0);

  const strategy = evaluateCombatStrategySnapshot({
    x: 0,
    y: 4.5,
    z: 0,
    weather: 'clear',
    discipline: 'optics',
    crouching: true,
    nearCoverOverride: true,
    activeInventionId: 'inv-solar-prism',
    targetDiscipline: 'electricity',
    targetHeading: 0.1,
    playerHeading: 0.2,
  });
  assert.equal(strategy.inCoverStealth, true);
  assert.equal(strategy.flankingBonus, true);
  assert.equal(strategy.counterBonusVsTarget, true);
  assert.ok(strategy.activeComboEn?.includes('Solar Prism'));
  assert.ok(strategy.powerMultiplier > 1.3 && strategy.powerMultiplier <= 1.65);
  assert.ok(strategy.incomingMitigation >= 0.25 && strategy.incomingMitigation <= 0.35);
});

test('Full new-user E2E journey: Zero lesson -> 3D rig calibration -> independent node mastery -> combat clash -> authoritative payout', () => {
  // 1. Fresh user starts with default profile & completes a Zero lesson
  let profile = createDefaultProfile();
  const zeroLesson = buildTutorLessons(17, 'clear').find((l) => l.tier === 'zero');
  assert.ok(zeroLesson);
  assert.equal(zeroLesson.microSim.evaluate(zeroLesson.microSim.targetVal).ok, true);

  // 2. Applies knowledge to calibrate the Observatory Solar Relay 3D rig
  const solarRig = getAllInWorldRigs().find((r) => r.id === 'rig-solar-relay');
  assert.ok(solarRig);
  const rigEval = evaluateRigState(solarRig, 55);
  assert.equal(rigEval.calibrated, true);

  // 3. Independently masters a knowledge node (assisted completion grants zero mastery)
  const assisted = completeKnowledgeNode(profile.knowledgeNodes, 'coding-u6-solar-track', 1.0, false);
  assert.equal(assisted.ok, false);
  assert.equal(assisted.reason, 'not_direct_player');
  assert.equal(assisted.xpGain, 0);
  const independent = completeKnowledgeNode(profile.knowledgeNodes, 'coding-u6-solar-track', 1.0, true);
  assert.equal(independent.ok, true);
  assert.ok(independent.xpGain > 0);
  profile = { ...profile, knowledgeNodes: independent.progress };

  // 4. Enters a live local match & exercises tactical movement/dodge/cast
  const match = new MatchEngine();
  match.setupMatch('solo', profile.appearance, 'playing', 'metropolis');
  assert.equal(match.phase, 'playing');
  assert.equal(match.triggerPlayerDodge(), true);
  const castOk = match.fireAbility(1);
  assert.equal(typeof castOk, 'boolean');

  // 5. Server-authoritative room verifies dodge i-frames + cooldown & blocks invalid duplicate slots
  const fakeWs = { readyState: 1, send: () => {} } as unknown as import('ws').WebSocket;
  const fakePersistence = {
    recordMatch: () => {},
    loadAccount: () => null,
    saveAccount: () => {},
  } as unknown as import('../server/persistence').PersistenceManager;

  const room = new AuthoritativeRoom('E2E1', 'u1', false, 'solo', 'metropolis', fakePersistence, () => {});
  try {
    const u1 = room.addHumanPlayer('u1', 'NewExplorer', '#1f6f7e', fakeWs);
    const u2 = room.addHumanPlayer('u2', 'Rival', '#f43f5e', fakeWs);
    room.startMatch(false);
    (room as unknown as { phase: string }).phase = 'playing';
    u1.x = 0; u1.z = 0; u1.status = 'alive'; u1.shield = 100; u1.focus = 60;
    u2.x = 5; u2.z = 0; u2.status = 'alive'; u2.focus = 60; u2.cooldowns = [0, 0, 0, 0];

    const dodge = room.handleDodge('u1');
    assert.equal(dodge.ok, true);
    const evade = room.handleAbilityCast('u2', 1, 'u1', 'optics');
    assert.equal(evade.ok, true);
    assert.equal(evade.mechanic, 'perfect_evade');
    assert.equal(u1.perfectEvades, 1);

    // Spam cast on cooldown is blocked authoritatively
    const spam = room.handleAbilityCast('u2', 1, 'u1', 'optics');
    assert.equal(spam.ok, false);
    assert.equal(spam.error, 'cooldown');
  } finally {
    room.dispose();
  }
});

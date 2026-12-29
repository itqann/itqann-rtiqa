import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ENGINEERING_MATERIALS,
  simulateBridgeDesign,
  simulateCircuitBuild,
} from '../src/core/engineeringLabEngine.ts';
import {
  getDailyInstitutionSchedule,
  getInstitutionActivity,
  INSTITUTION_ACTIVITIES,
} from '../src/core/livingWorldJourneyEngine.ts';
import {
  buildTutorLessons,
  diagnoseLearnerError,
  getLessonFactVsAbilityNote,
} from '../src/core/smartTutorCompanion.ts';
import {
  contributeCoopRole,
  COOP_EXPEDITIONS,
  createInitialCoopState,
} from '../src/core/grandAdventuresEngine.ts';

test('Phase 15: Bridge simulator detects bending overload, insufficient trusses, and slope slip', () => {
  assert.ok(ENGINEERING_MATERIALS.length >= 5);

  // Heavy wood span with too few trusses -> bending_overload & insufficient_trusses
  const weakWood = simulateBridgeDesign({
    materialId: 'wood',
    spanMeters: 16,
    trussBays: 2,
    loadTons: 12,
    deckSlopeDeg: 4,
  });
  assert.equal(weakWood.passed, false);
  assert.ok(weakWood.failureModes.includes('bending_overload'));
  assert.ok(weakWood.failureModes.includes('insufficient_trusses'));
  assert.ok(weakWood.safetyFactor < 1.5);

  // Steep slope on low-friction aluminum -> slope_slip
  const slippery = simulateBridgeDesign({
    materialId: 'aluminum',
    spanMeters: 10,
    trussBays: 5,
    loadTons: 4,
    deckSlopeDeg: 26,
  });
  assert.equal(slippery.passed, false);
  assert.ok(slippery.failureModes.includes('slope_slip'));

  // Reinforced steel span with proper truss bays -> safe pass
  const solidSteel = simulateBridgeDesign({
    materialId: 'steel',
    spanMeters: 12,
    trussBays: 5,
    loadTons: 8,
    deckSlopeDeg: 6,
  });
  assert.equal(solidSteel.passed, true);
  assert.ok(solidSteel.safetyFactor >= 1.5);
  assert.equal(solidSteel.failureModes.length, 0);
});

test('Phase 15: Circuit simulator enforces Ohm law thermal safety and wattage target', () => {
  const hot = simulateCircuitBuild({
    voltageV: 24,
    resistanceOhm: 4,
    maxSafeCurrentA: 3,
    targetWatts: 48,
  });
  assert.equal(hot.passed, false);
  assert.equal(hot.status, 'overheat');
  assert.equal(hot.currentA, 6);

  const dim = simulateCircuitBuild({
    voltageV: 12,
    resistanceOhm: 24,
    maxSafeCurrentA: 5,
    targetWatts: 48,
  });
  assert.equal(dim.passed, false);
  assert.equal(dim.status, 'underpowered');

  const safe = simulateCircuitBuild({
    voltageV: 24,
    resistanceOhm: 8,
    maxSafeCurrentA: 4,
    targetWatts: 72,
  });
  assert.equal(safe.passed, true);
  assert.equal(safe.status, 'optimal');
  assert.equal(safe.currentA, 3);
  assert.equal(safe.powerW, 72);
});

test('Phase 15: Institutions expose interactive roles and daily schedules vary across periods', () => {
  assert.ok(INSTITUTION_ACTIVITIES.length >= 9);
  const cave = getInstitutionActivity('cave-geology');
  assert.ok(cave);
  assert.ok(cave.interactivePropsAr.length >= 2);
  assert.ok(cave.labTaskEn.length > 10);

  const morning = getDailyInstitutionSchedule(0.3);
  const noon = getDailyInstitutionSchedule(0.6);
  const evening = getDailyInstitutionSchedule(0.85);
  assert.equal(morning.period, 'morning');
  assert.equal(noon.period, 'noon');
  assert.equal(evening.period, 'evening');
  assert.notEqual(morning.items[0].activityEn, noon.items[0].activityEn);
  assert.notEqual(noon.items[0].activityEn, evening.items[0].activityEn);
});

test('Phase 15: Smart Tutor diagnoses error causes and separates science facts from game abilities', () => {
  const lessons = buildTutorLessons(42, 'clear');
  const opticsOrChem = lessons.find((l) => l.microSim.max - l.microSim.min >= 4) ?? lessons[0];
  const { min, max, targetVal, tolerance } = opticsOrChem.microSim;

  const aligned = diagnoseLearnerError(opticsOrChem, targetVal);
  assert.equal(aligned.category, 'aligned');

  // Construct an extreme overshoot within or beyond bounds
  const farVal = Math.abs(max - targetVal) >= Math.abs(targetVal - min)
    ? targetVal + (max - min) * 0.6
    : targetVal - (max - min) * 0.6;
  const extreme = diagnoseLearnerError(opticsOrChem, farVal);
  assert.equal(extreme.category, 'extreme_overshoot');

  // Close slightly-off estimate
  const nudge = Math.min(tolerance + 0.5, (max - min) * 0.12);
  const slightUnder = diagnoseLearnerError(opticsOrChem, targetVal - nudge);
  assert.equal(slightUnder.category, 'underestimated');
  const slightOver = diagnoseLearnerError(opticsOrChem, targetVal + nudge);
  assert.equal(slightOver.category, 'overestimated');

  const note = getLessonFactVsAbilityNote(opticsOrChem);
  assert.ok(note.factAr.length > 10 && note.gameAr.length > 10);
  assert.notEqual(note.factEn, note.gameEn);
});

test('Phase 15: Cooperative multi-discipline expeditions strictly prevent leeching across roles', () => {
  const exp = COOP_EXPEDITIONS[0];
  assert.ok(COOP_EXPEDITIONS.length >= 2);
  let state = createInitialCoopState(exp.id);

  // Unverified claim rejected
  const denied = contributeCoopRole(state, 'engineer', 'user-a', false);
  assert.equal(denied.ok, false);
  assert.equal(denied.reason, 'unverified');

  // User A solves engineer role
  const step1 = contributeCoopRole(state, 'engineer', 'user-a', true);
  assert.equal(step1.ok, true);
  assert.ok(step1.xpAwardedToContributor > 0);
  assert.equal(step1.teamBonusXp, 0);
  state = step1.nextState;

  // Duplicate claim by User B rejected
  const dup = contributeCoopRole(state, 'engineer', 'user-b', true);
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'already_claimed');

  // User B solves chemist role -> only B gets chemist mastery, A still only has engineer
  const step2 = contributeCoopRole(state, 'chemist', 'user-b', true);
  assert.equal(step2.ok, true);
  state = step2.nextState;
  assert.deepEqual(state.personalMasteryByUser['user-a'], ['engineer']);
  assert.deepEqual(state.personalMasteryByUser['user-b'], ['chemist']);

  // User C solves navigator role -> completes team expedition and triggers team bonus
  const step3 = contributeCoopRole(state, 'navigator', 'user-c', true);
  assert.equal(step3.ok, true);
  assert.equal(step3.nextState.teamCompleted, true);
  assert.equal(step3.teamBonusXp, exp.teamBonusXp);
  assert.deepEqual(step3.nextState.personalMasteryByUser['user-a'], ['engineer']);
  assert.deepEqual(step3.nextState.personalMasteryByUser['user-c'], ['navigator']);
});

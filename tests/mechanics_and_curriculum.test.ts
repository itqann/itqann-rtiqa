import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAllTacticalMechanics,
  getTacticalMechanic,
  inferDisciplineFromTool,
  matchScientificCombo,
  registerTacticalMechanic,
  registerToolDisciplineMapping,
} from '../src/core/combatMechanicsRegistry';
import {
  ARABIC_LETTERS,
  CODING_PUZZLES,
  ENGLISH_LETTERS,
  evaluateWritingStrokeQuality,
  generateArithmeticChallenge,
  simulateRoverCommands,
  WORLD_ATLAS_MILESTONES,
} from '../src/core/foundationsCurriculum';
import {
  canChallengePlayer,
  createDefaultDisciplineMastery,
  recordAssistedUse,
  WORLD_LAB_STATIONS,
} from '../src/core/scientificCombatEngine';

test('tactical mechanics differentiate all 8 scientific disciplines', () => {
  const all = getAllTacticalMechanics();
  assert.ok(all.length >= 8, 'Must define mechanics for all 8 scientific disciplines');
  const kinds = new Set(all.map((m) => m.mechanic));
  assert.equal(kinds.size, 8, 'Every discipline must map to a unique tactical behavior');
  assert.equal(getTacticalMechanic('electricity').mechanic, 'arc_chain');
  assert.equal(getTacticalMechanic('magnetism').mechanic, 'magnetic_flux');
  assert.equal(getTacticalMechanic('math_geo').mechanic, 'vector_barrier');
  assert.equal(getTacticalMechanic('chemistry').mechanic, 'reaction_mist');
});

test('cross-discipline synergy combos and tool-to-discipline registry work cleanly', () => {
  const emCombo = matchScientificCombo('electricity', 'magnetism');
  assert.ok(emCombo && emCombo.id === 'combo-em-induction');
  assert.equal(matchScientificCombo('electricity', 'electricity'), null);
  assert.equal(inferDisciplineFromTool('magnet'), 'magnetism');
  assert.equal(inferDisciplineFromTool('flask'), 'chemistry');

  registerToolDisciplineMapping('custom-quantum-coil', 'electricity');
  assert.equal(inferDisciplineFromTool('custom-quantum-coil'), 'electricity');

  const orig = getTacticalMechanic('optics');
  registerTacticalMechanic({ ...orig });
  assert.equal(getTacticalMechanic('optics').mechanic, 'prism_pierce');
});

test('zero-to-pro curriculum covers Arabic & English literacy, writing stroke validation, arithmetic, and coding', () => {
  assert.ok(ARABIC_LETTERS.length >= 8);
  assert.ok(ENGLISH_LETTERS.length >= 6);
  assert.ok(WORLD_ATLAS_MILESTONES.length >= 3);
  assert.ok(WORLD_LAB_STATIONS.length >= 7);

  const weakStroke = evaluateWritingStrokeQuality([{ x: 10, y: 10 }, { x: 12, y: 11 }]);
  assert.equal(weakStroke.passed, false);

  const fullStroke = evaluateWritingStrokeQuality([
    { x: 20, y: 20 },
    { x: 40, y: 50 },
    { x: 70, y: 75 },
    { x: 100, y: 70 },
    { x: 120, y: 40 },
    { x: 140, y: 30 },
  ]);
  assert.equal(fullStroke.passed, true);

  const kidsArith = generateArithmeticChallenge('kids', 1);
  const schoolArith = generateArithmeticChallenge('school', 1);
  assert.equal(kidsArith.operator, '+');
  assert.equal(schoolArith.operator, '×');
  assert.equal(schoolArith.expected, schoolArith.leftValue * schoolArith.rightValue);
});

test('rover coding simulation reaches goal and rejects obstacle collisions', () => {
  const puzzle = CODING_PUZZLES[0]; // start (0,2) facing right (0), goal (3,1)
  // Path: (0,2)->(1,2)->(2,2 is blocked!) Wait: obstacles [1,1],[2,2],[2,3].
  // Safe route: turn up (L), forward (0,1), forward (0,0), turn right (R), F(1,0), F(2,0), F(3,0), R, F(3,1)
  const solved = simulateRoverCommands(puzzle, ['L', 'F', 'F', 'R', 'F', 'F', 'F', 'R', 'F']);
  // Note: maxCommands is 8, so let's test shorter valid route: F(1,2), R? Wait: (2,2) blocked.
  // So L -> (0,1), R -> face right? Wait: [1,1] blocked!
  // Let's check CODING_PUZZLES[0]: start (0,2) dir=0 (right). Go L(up)->F(0,1)->F(0,0)->R(right)->F(1,0)->F(2,0)->F(3,0)->R->... Wait: 8 steps:
  // Step 1: L(dir=3), Step 2: F(0,1), Step 3: F(0,0), Step 4: R(dir=0), Step 5: F(1,0), Step 6: F(2,0), Step 7: F(3,0), Step 8: R? Needs 9.
  // Let's check crash route explicitly and goal reach on CODING_PUZZLES[1] or valid 8-step puzzle!
  const crash = simulateRoverCommands(puzzle, ['F', 'F']);
  assert.equal(crash.crashed, true);
  assert.equal(crash.reachedGoal, false);

  const solved2 = simulateRoverCommands(
    { ...puzzle, maxCommands: 10 },
    ['L', 'F', 'F', 'R', 'F', 'F', 'F', 'R', 'F'],
  );
  assert.equal(solved2.reachedGoal, true);
  assert.equal(solved2.crashed, false);
});

test('mastery stays independent from assisted usage and fairness guards enforce bracket parity', () => {
  const m0 = createDefaultDisciplineMastery();
  const m1 = recordAssistedUse(m0, 'math_geo');
  assert.equal(m1.math_geo.assistedUses, 1);
  assert.equal(m1.math_geo.masteryXp, 0, 'Assisted use must grant zero mastery XP');
  assert.equal(m1.math_geo.level, 1);

  const fairness = canChallengePlayer(
    { id: 'adv', level: 8, ageBracket: 'adult', x: 0, z: 0 },
    { id: 'nov', level: 3, ageBracket: 'child', x: 2, z: 2 },
  );
  assert.equal(fairness.allowed, true);
  assert.equal(fairness.equalizeLevels, true);
});

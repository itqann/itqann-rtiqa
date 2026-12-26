import test from 'node:test';
import assert from 'node:assert/strict';
import { MatchEngine } from '../src/core/matchEngine';
import { loadProfile, recordDisciplineLearning, completeProfileKnowledgeNode } from '../src/core/profileStore';
import { generateArithmeticChallenge, evaluateWritingStrokeQuality, ARABIC_LETTERS } from '../src/core/foundationsCurriculum';

test('Match modes: survival, domination, and discovery_race initialize correctly', () => {
  const engineSurvival = new MatchEngine();
  engineSurvival.setupMatch('survival', { skinColor: '#c98a60', hairColor: '#1e2228', jacketColor: '#0ea5e9', pantsColor: '#25323f', headwear: 'cap', eyewear: 'none' }, 'playing', 'metropolis');
  const snapSurv = engineSurvival.getSnapshot(null);
  assert.equal(snapSurv.mode, 'survival');
  assert.equal(snapSurv.explorers.length, 16);

  const engineDom = new MatchEngine();
  engineDom.setupMatch('domination', { skinColor: '#c98a60', hairColor: '#1e2228', jacketColor: '#0ea5e9', pantsColor: '#25323f', headwear: 'cap', eyewear: 'none' }, 'playing', 'metropolis');
  const snapDom = engineDom.getSnapshot(null);
  assert.equal(snapDom.mode, 'domination');
  assert.ok(snapDom.explorers.every((e) => e.teamId >= 0));

  const engineRace = new MatchEngine();
  engineRace.setupMatch('discovery_race', { skinColor: '#c98a60', hairColor: '#1e2228', jacketColor: '#0ea5e9', pantsColor: '#25323f', headwear: 'cap', eyewear: 'none' }, 'playing', 'metropolis');
  const snapRace = engineRace.getSnapshot(null);
  assert.equal(snapRace.mode, 'discovery_race');
});

test('Zero-to-Pro learning journey flows into combat capability without cheats', () => {
  let profile = loadProfile();
  
  // Step 1: Kids literacy practice (Arabic letter trace)
  const letter = ARABIC_LETTERS[0];
  assert.ok(letter.glyph === 'أ');
  const stroke = evaluateWritingStrokeQuality([
    { x: 10, y: 10 },
    { x: 20, y: 30 },
    { x: 30, y: 50 },
    { x: 40, y: 70 },
    { x: 50, y: 90 },
  ]);
  assert.equal(typeof stroke.score, 'number');

  const arith = generateArithmeticChallenge('kids', 42);
  assert.equal(arith.expected, arith.leftValue + arith.rightValue);

  // Step 2: Complete discipline learning stage
  const learnRes = recordDisciplineLearning(profile, 'physics', 1, 0.95);
  profile = learnRes.profile;
  assert.ok(profile.disciplineMastery.physics.level >= 1);

  // Step 3: Complete Knowledge Tree node ('phys-u1')
  const nodeRes = completeProfileKnowledgeNode(profile, 'phys-u1', 0.95, true);
  assert.equal(nodeRes.ok, true, nodeRes.reason);
  profile = nodeRes.profile;
  assert.ok(profile.knowledgeNodes['phys-u1']);
});

test('Comprehensive Foundations Curriculum: All 28 Arabic letters & 26 English phonics', async () => {
  const { ARABIC_LETTERS, ENGLISH_LETTERS } = await import('../src/core/foundationsCurriculum');
  assert.equal(ARABIC_LETTERS.length, 28, 'Should contain all 28 Arabic letters');
  assert.equal(ENGLISH_LETTERS.length, 26, 'Should contain all 26 English letters');

  // Verify Arabic letters structure
  for (const item of ARABIC_LETTERS) {
    assert.ok(item.glyph.length > 0);
    assert.ok(item.nameAr.length > 0);
    assert.ok(item.soundAr.length > 0);
    assert.ok(item.sampleWordAr.length > 0);
    assert.ok(item.syllables.length >= 1);
    assert.ok(item.strokeHintAr.length > 0);
  }

  // Verify English letters structure
  for (const item of ENGLISH_LETTERS) {
    assert.ok(item.glyph.length === 1);
    assert.ok(item.sampleWordEn.length > 0);
    assert.ok(item.syllables.length >= 1);
    assert.ok(item.strokeHintEn.length > 0);
  }
});

test('Fractions and Linear Balance Equations curriculum validation', async () => {
  const { generateFractionChallenge, generateEquationChallenge } = await import('../src/core/foundationsCurriculum');

  // Fractions test
  const fKids = generateFractionChallenge('kids', 5);
  assert.ok(fKids.options.includes(fKids.expected));
  assert.ok(fKids.visualTotalParts >= 2);
  assert.ok(fKids.visualActiveParts >= 1);

  const fAdv = generateFractionChallenge('advanced', 12);
  assert.ok(fAdv.options.includes(fAdv.expected));
  assert.ok(fAdv.promptAr.includes('+'));

  // Equations test
  const eqKids = generateEquationChallenge('kids', 7);
  assert.ok(eqKids.equationDisplay.includes('x +'));
  assert.ok(eqKids.expectedX > 0);

  const eqAdv = generateEquationChallenge('advanced', 9);
  assert.ok(eqAdv.expectedX > 0);
  assert.ok(eqAdv.hintAr.length > 0);
});

test('Geometry shapes & Color mixing synthesis validation', async () => {
  const { GEOMETRY_SHAPES, COLORS_CURRICULUM } = await import('../src/core/foundationsCurriculum');
  assert.equal(GEOMETRY_SHAPES.length, 8);

  const triangle = GEOMETRY_SHAPES.find((s) => s.id === 'triangle');
  assert.ok(triangle);
  assert.equal(triangle.sides, 3);
  assert.equal(triangle.corners, 3);
  assert.equal(triangle.dimension, '2D');
  assert.ok(triangle.combatEffectAr.length > 0);

  const cube = GEOMETRY_SHAPES.find((s) => s.id === 'cube');
  assert.ok(cube);
  assert.equal(cube.dimension, '3D');
  assert.equal(cube.sides, 6);

  // Colors
  assert.ok(COLORS_CURRICULUM.length >= 8);
  const red = COLORS_CURRICULUM.find((c) => c.id === 'red');
  const green = COLORS_CURRICULUM.find((c) => c.id === 'green');
  assert.equal(red?.isPrimary, true);
  assert.equal(green?.isPrimary, false);
  assert.ok(green?.mixRecipeAr?.includes('أصفر'));
});

test('City Layout: Virtual Academy mentors, teachers, merchants, and scholars populated', async () => {
  const { WORLD_NPCS } = await import('../src/world/cityLayout');
  assert.ok(WORLD_NPCS.length >= 10);
  const teacher = WORLD_NPCS.find((n) => n.id === 'npc-teacher-noura');
  assert.ok(teacher, 'npc-teacher-noura should exist in WORLD_NPCS');
  assert.equal(teacher.role, 'mentor');

  const astronomer = WORLD_NPCS.find((n) => n.id === 'npc-optics-rayan');
  assert.ok(astronomer, 'npc-optics-rayan should exist in WORLD_NPCS');
  assert.equal(astronomer.challengeKind, 'optics');

  assert.ok(WORLD_NPCS.some((n) => n.id === 'npc-merchant-souq'));
  assert.ok(WORLD_NPCS.some((n) => n.id === 'npc-scholar-obs'));
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_DISCIPLINES,
  canChallengePlayer,
  createDefaultDisciplineMastery,
  evaluateScientificExchange,
  extractTemporaryLootDrop,
  getAbilityById,
  getScientificAbilities,
  getZoneAt,
  recordAssistedUse,
  registerScientificAbility,
} from '../src/core/scientificCombatEngine';
import {
  DISCIPLINE_LESSONS,
  getAdaptiveHint,
  getLessonForDiscipline,
  getOverallMasterySummary,
  recordLearningStage,
} from '../src/core/smartLearningEngine';

test('scientific ability registry covers all 8 core disciplines and supports expansion', () => {
  assert.equal(ALL_DISCIPLINES.length, 8);
  assert.ok(getScientificAbilities().length >= 8);
  registerScientificAbility({
    id: 'ab-test-astro-lens',
    discipline: 'optics',
    actionKind: 'pulse',
    nameAr: 'عدسة الفلك الاختبارية',
    nameEn: 'Test Astro Lens',
    summaryAr: 'قدرة توسعية اختبارية',
    summaryEn: 'Test extensible ability',
    focusCost: 14,
    basePower: 25,
    maxGearBonusCap: 0.9, // MUST be clamped <= 0.25!
  });
  const ab = getAbilityById('ab-test-astro-lens');
  assert.ok(ab);
  assert.equal(ab.maxGearBonusCap, 0.25);
});

test('ownership vs mastery separation: assisted bridge/tool use grants zero mastery XP', () => {
  let mastery = createDefaultDisciplineMastery();
  assert.equal(mastery.mechanics.masteryXp, 0);
  assert.equal(mastery.mechanics.assistedUses, 0);

  mastery = recordAssistedUse(mastery, 'mechanics');
  mastery = recordAssistedUse(mastery, 'mechanics');
  assert.equal(mastery.mechanics.assistedUses, 2);
  assert.equal(mastery.mechanics.masteryXp, 0);
  assert.equal(mastery.mechanics.level, 1);
  assert.equal(mastery.mechanics.stagesCompleted.length, 0);
});

test('fair duel guards block safe learning zones and protect beginners from bullying', () => {
  // Inside Academy safe campus (-28, -20)
  const safeCheck = canChallengePlayer(
    { id: 'a', level: 4, ageBracket: 'teen', x: -28, z: -20 },
    { id: 'b', level: 4, ageBracket: 'teen', x: -25, z: -18 },
  );
  assert.equal(safeCheck.allowed, false);
  assert.equal(safeCheck.reason, 'safe_zone');

  // Inside Grand Plaza competitive arena (0, 0): bully protection
  const bullyCheck = canChallengePlayer(
    { id: 'a', level: 9, ageBracket: 'adult', x: 0, z: 0 },
    { id: 'b', level: 1, ageBracket: 'child', x: 2, z: 2 },
  );
  assert.equal(bullyCheck.allowed, false);
  assert.equal(bullyCheck.reason, 'beginner_protected');

  // Cross-level equalized match inside arena
  const eqCheck = canChallengePlayer(
    { id: 'a', level: 9, ageBracket: 'teen', x: 0, z: 0 },
    { id: 'b', level: 4, ageBracket: 'teen', x: 3, z: 3 },
  );
  assert.equal(eqCheck.allowed, true);
  assert.equal(eqCheck.equalizeLevels, true);
});

test('temporary loot drops never grant mastery or touch permanent items', () => {
  const drops = extractTemporaryLootDrop(
    [
      { itemId: 'cell-1', kind: 'consumable', labelAr: 'خلية', labelEn: 'Cell' },
      { itemId: 'tool-2', kind: 'temp_tool', labelAr: 'منظار', labelEn: 'Scope' },
      { itemId: 'tool-3', kind: 'temp_tool', labelAr: 'مسطرة', labelEn: 'Ruler' },
    ],
    2,
  );
  assert.equal(drops.length, 2);
  assert.ok(drops.every((d) => d.temporary === true && d.grantsMastery === false));
});

test('knowledge accuracy dominates gear bonus in live scientific exchanges', () => {
  const skilledLowGear = evaluateScientificExchange({
    discipline: 'optics',
    rivalDiscipline: 'electricity',
    accuracy: 0.96,
    responseTimeSec: 6,
    gearBonusRatio: 0,
    rivalAccuracy: 0.45,
  });
  assert.equal(skilledLowGear.won, true);
  assert.equal(skilledLowGear.gearInfluencePercent, 0);

  const unskilledMaxGear = evaluateScientificExchange({
    discipline: 'electricity',
    rivalDiscipline: 'optics',
    accuracy: 0.2,
    responseTimeSec: 2,
    gearBonusRatio: 1.0, // Attempted pay-to-win exploit — clamped to 20%!
    rivalAccuracy: 0.65,
  });
  assert.equal(unskilledMaxGear.won, false);
  assert.equal(unskilledMaxGear.gearInfluencePercent, 20);
});

test('world zone registry classifies safe, competitive, and discovery regions', () => {
  assert.equal(getZoneAt(-28, -20).kind, 'safe_learning');
  assert.equal(getZoneAt(28, 28).kind, 'safe_learning');
  assert.equal(getZoneAt(0, 0).kind, 'competitive_arena');
  assert.equal(getZoneAt(44, -26).kind, 'competitive_arena');
  assert.equal(getZoneAt(-62, 18).kind, 'discovery_adventure');
});

test('smart learning engine evaluates all 8 disciplines and tracks independent progression', () => {
  assert.equal(DISCIPLINE_LESSONS.length, 8);
  const elec = getLessonForDiscipline('electricity');
  const ok = elec.evaluate({ voltage: 12, resistance: 3 }, 'school');
  assert.equal(ok.passed, true);
  assert.ok(ok.accuracy >= 0.95);

  const hint = getAdaptiveHint('electricity', 0.2, true);
  assert.ok(hint.includes('رافق'));

  let map = createDefaultDisciplineMastery();
  const s1 = recordLearningStage(map, 'electricity', 'discover', 1);
  map = s1.map;
  const s2 = recordLearningStage(map, 'electricity', 'apply', 0.95);
  map = s2.map;
  const summary = getOverallMasterySummary(map);
  assert.ok(summary.totalXp >= 48);
  assert.equal(map.electricity.stagesCompleted.length, 2);
});

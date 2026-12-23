import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateAppliedControl,
  evaluateCognitiveMastery,
  evaluateWorldEventModifier,
  generateAppliedControlScenario,
  getAllDynamicRegions,
  getAllInnovationRecipes,
  getAllWorldEvents,
  getDynamicRegionAt,
  registerInnovationRecipe,
  registerWorldEvent,
  selectActiveWorldEvent,
  synthesizeInnovationPair,
} from '../src/core/dynamicPhenomenaAndInventionEngine';

test('Dynamic world events & 6 scientific regions stay symmetrical and extensible', () => {
  const events = getAllWorldEvents();
  assert.ok(events.length >= 5);
  const ev = selectActiveWorldEvent(0);
  const modBoost = evaluateWorldEventModifier(ev, ev.boostedDisciplines[0]);
  assert.ok(modBoost.powerMult > 1);
  assert.ok(modBoost.rangeMult > 1);

  const regions = getAllDynamicRegions();
  assert.ok(regions.length >= 6);
  const river = getDynamicRegionAt(0, 14);
  assert.equal(river.id, 'river_basin');
  const academy = getDynamicRegionAt(0, 0);
  assert.equal(academy.id, 'academy_plaza');

  // Extensibility check
  const beforeEv = getAllWorldEvents().length;
  registerWorldEvent({
    id: 'test-lunar-tide',
    nameAr: 'مدّ قمري تجريبي',
    nameEn: 'Test Lunar Tide',
    icon: '🌙',
    descriptionAr: 'اختبار التوسع.',
    descriptionEn: 'Extensibility test.',
    boostedDisciplines: ['optics'],
    dampenedDisciplines: [],
    powerBonusRatio: 0.1,
    rangeBonusRatio: 0.1,
    hazardHintAr: 'تلميح',
    hazardHintEn: 'Hint',
    skyTintHex: 0x334455,
    beaconTintHex: 0x88ccff,
  });
  assert.equal(getAllWorldEvents().length, beforeEv + 1);
});

test('Applied physics controls evaluate mirror angle, Ohm overload, and lever torque cleanly', () => {
  const prism = generateAppliedControlScenario('prism_mirror_angle', 4);
  const prismHit = evaluateAppliedControl(prism, prism.targetValue);
  const prismMiss = evaluateAppliedControl(prism, prism.targetValue + 25);
  assert.equal(prismHit.success, true);
  assert.ok(prismHit.shieldCharge > 0);
  assert.equal(prismMiss.success, false);
  assert.equal(prismMiss.shieldCharge, 0);

  const ohm = generateAppliedControlScenario('circuit_resistor_tuning', 5);
  const ohmSafe = evaluateAppliedControl(ohm, ohm.targetValue);
  const ohmOverload = evaluateAppliedControl(ohm, 2);
  assert.equal(ohmSafe.success, true);
  assert.equal(ohmSafe.overloaded, false);
  assert.equal(ohmOverload.overloaded, true);
  assert.equal(ohmOverload.success, false);

  const lever = generateAppliedControlScenario('lever_fulcrum_balance', 6);
  const leverBalanced = evaluateAppliedControl(lever, lever.targetValue);
  assert.equal(leverBalanced.success, true);
  assert.ok(leverBalanced.shieldCharge > 0);
});

test('Safe tool synthesis unlocks recipes bidirectionally and rejects incompatible pairs safely', () => {
  const recipes = getAllInnovationRecipes();
  assert.ok(recipes.length >= 6);

  const fwd = synthesizeInnovationPair('elem-coil', 'elem-magnet');
  const rev = synthesizeInnovationPair('elem-magnet', 'elem-coil');
  assert.equal(fwd.matched, true);
  assert.equal(fwd.safe, true);
  assert.equal(fwd.recipe?.id, 'inv-em-dynamo');
  assert.equal(rev.recipe?.id, 'inv-em-dynamo');

  const safeMiss = synthesizeInnovationPair('elem-bio', 'elem-magnet');
  assert.equal(safeMiss.matched, false);
  assert.equal(safeMiss.safe, true);
  assert.equal(safeMiss.discoveryXp, 0);

  // Extensibility check
  const beforeRec = getAllInnovationRecipes().length;
  registerInnovationRecipe({
    id: 'inv-test-hydro-lens',
    pair: ['elem-bio', 'elem-prism'],
    nameAr: 'عدسة حيوية تجريبية',
    nameEn: 'Test Bio Prism',
    rarity: 'rare',
    discipline: 'biology',
    combatUseAr: 'تجربة.',
    combatUseEn: 'Test.',
    scienceRuleAr: 'قانون.',
    scienceRuleEn: 'Rule.',
    discoveryXp: 55,
  });
  assert.equal(getAllInnovationRecipes().length, beforeRec + 1);
});

test('4-Tier cognitive mastery distinguishes memorization from real application & unseen transfer', () => {
  const recallOnly = evaluateCognitiveMastery({
    recallAccuracy: 1.0,
    controlAccuracy: 0.1,
    unseenTransferSuccesses: 0,
    discoveredInventionsCount: 0,
  });
  assert.equal(recallOnly.tier, 'comprehension'); // High recall alone NEVER grants mastery!

  const applied = evaluateCognitiveMastery({
    recallAccuracy: 0.7,
    controlAccuracy: 0.8,
    unseenTransferSuccesses: 1,
    discoveredInventionsCount: 1,
  });
  assert.equal(applied.tier, 'application');

  const mastery = evaluateCognitiveMastery({
    recallAccuracy: 0.9,
    controlAccuracy: 0.95,
    unseenTransferSuccesses: 4,
    discoveredInventionsCount: 3,
  });
  assert.equal(mastery.tier, 'mastery');
  assert.ok(mastery.score > applied.score && applied.score > recallOnly.score);
});

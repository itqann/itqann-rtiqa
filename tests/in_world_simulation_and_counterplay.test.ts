import test from 'node:test';
import assert from 'node:assert/strict';

import {
  evaluateRigState,
  getAllInventionDeployEffects,
  getAllInWorldRigs,
  getInventionDeployEffect,
  getInWorldRigById,
  getLiveCounterplayTip,
  registerInventionDeployEffect,
  registerInWorldRig,
} from '../src/core/inWorldSimulationEngine.ts';
import { MatchEngine } from '../src/core/matchEngine.ts';

test('in-world optical mirror bench evaluates bounce angle and exact calibration', () => {
  const parkRig = getInWorldRigById('rig-park-optic');
  assert.ok(parkRig, 'expected rig-park-optic');
  assert.equal(evaluateRigState(parkRig, 42).calibrated, true);

  const rig = getInWorldRigById('rig-mirror-plaza');
  assert.ok(rig, 'expected rig-mirror-plaza');

  const off = evaluateRigState(rig, 20);
  assert.equal(off.calibrated, false);
  assert.equal(off.overloaded, false);
  assert.equal(off.computedDisplay, '20°');

  const locked = evaluateRigState(rig, 38);
  assert.equal(locked.calibrated, true);
  assert.equal(locked.colorHex, 0x10b981);
});

test('in-world Ohm pylon detects safe overload, under-current, and exact 3A lock', () => {
  const rig = getInWorldRigById('rig-ohm-pylon');
  assert.ok(rig, 'expected rig-ohm-pylon');

  const overload = evaluateRigState(rig, 2); // 12/2 = 6A > 3.9A
  assert.equal(overload.overloaded, true);
  assert.equal(overload.calibrated, false);
  assert.equal(overload.colorHex, 0xf43f5e);

  const low = evaluateRigState(rig, 8); // 12/8 = 1.5A
  assert.equal(low.overloaded, false);
  assert.equal(low.calibrated, false);

  const exact = evaluateRigState(rig, 4); // 12/4 = 3A
  assert.equal(exact.calibrated, true);
  assert.equal(exact.computedDisplay, '3A');
  assert.equal(exact.colorHex, 0x10b981);
});

test('in-world torque lever tilts physically when unbalanced and levels at equilibrium', () => {
  const rig = getInWorldRigById('rig-lever-bridge');
  assert.ok(rig, 'expected rig-lever-bridge');

  const light = evaluateRigState(rig, 4); // 12 vs 24
  assert.equal(light.calibrated, false);
  assert.ok(light.tiltRad > 0, 'expected positive tilt when right side is lighter');

  const heavy = evaluateRigState(rig, 12); // 36 vs 24
  assert.ok(heavy.tiltRad < 0, 'expected negative tilt when right side is heavier');

  const eq = evaluateRigState(rig, 8); // 24 vs 24
  assert.equal(eq.calibrated, true);
  assert.equal(eq.tiltRad, 0);
  assert.equal(eq.computedDisplay, '24 N·m');
});

test('registries allow extensible future rigs and deployable inventions', () => {
  const rigCount = getAllInWorldRigs().length;
  registerInWorldRig({
    id: 'rig-test-prism-ext',
    kind: 'mirror_bench',
    discipline: 'optics',
    x: 24,
    z: 10,
    titleAr: 'مرآة اختبارية',
    titleEn: 'Test Ext Mirror',
    promptAr: 'اضبط 45°',
    promptEn: 'Set 45°',
    unit: '°',
    minVal: 10,
    maxVal: 80,
    step: 1,
    defaultVal: 25,
    targetVal: 45,
    tolerance: 2,
    rewardXp: 30,
    rewardShield: 15,
  });
  assert.equal(getAllInWorldRigs().length, rigCount + 1);
  assert.equal(evaluateRigState(getInWorldRigById('rig-test-prism-ext')!, 45).calibrated, true);

  const fxCount = getAllInventionDeployEffects().length;
  registerInventionDeployEffect({
    recipeId: 'inv-test-ext',
    nameAr: 'أداة اختبار',
    nameEn: 'Test Gadget',
    icon: '★',
    focusCost: 10,
    cooldownSec: 5,
    shieldRestore: 15,
    focusRestore: 5,
    speedBoostSec: 2,
    radiusMeters: 5,
    colorHex: 0x22d3ee,
    calloutAr: 'اختبار!',
    calloutEn: 'Test!',
  });
  assert.equal(getAllInventionDeployEffects().length, fxCount + 1);
  assert.ok(getInventionDeployEffect('inv-test-ext'));
});

const TEST_APPEARANCE = {
  skinColor: '#c98a60',
  hairColor: '#1e2228',
  jacketColor: '#0ea5e9',
  pantsColor: '#25323f',
  headwear: 'cap' as const,
  eyewear: 'none' as const,
};

test('MatchEngine.deployInventionEffect enforces real focus cost, shield gain, and cooldown', () => {
  const match = new MatchEngine();
  match.setupMatch('solo', TEST_APPEARANCE, 'playing', 'metropolis');
  const p = match.getPlayer();
  p.shield = 20;
  p.maxShield = 100;
  p.focus = 60;
  p.maxFocus = 100;
  p.skydiving = false;

  const unknown = match.deployInventionEffect('nonexistent-recipe');
  assert.equal(unknown.ok, false);
  assert.equal(unknown.reason, 'not_found');

  const okRes = match.deployInventionEffect('inv-em-dynamo');
  assert.equal(okRes.ok, true);
  assert.ok(p.shield > 20, 'shield should increase on deploy');
  assert.ok(match.getInventionCooldownRemaining() > 0, 'cooldown should activate');

  const cdRes = match.deployInventionEffect('inv-em-dynamo');
  assert.equal(cdRes.ok, false);
  assert.equal(cdRes.reason, 'cooldown');

  // Fresh match to verify low-focus guard
  const matchLow = new MatchEngine();
  matchLow.setupMatch('solo', TEST_APPEARANCE, 'playing', 'metropolis');
  const p2 = matchLow.getPlayer();
  p2.focus = 4;
  p2.skydiving = false;
  const lowRes = matchLow.deployInventionEffect('inv-em-dynamo');
  assert.equal(lowRes.ok, false);
  assert.equal(lowRes.reason, 'low_focus');
});

test('MatchEngine applies symmetrical world event modifiers inside snapshot environmentInfo', () => {
  const match = new MatchEngine();
  match.setupMatch('solo', TEST_APPEARANCE, 'playing', 'metropolis');
  match.setActiveDiscipline('electricity');
  match.setWorldEvent('ion_rain');
  const ionSnap = match.getSnapshot(null);
  assert.ok(ionSnap.environmentInfo.powerMultiplier >= 1.1, 'ion_rain should boost electricity power');
  assert.ok(ionSnap.environmentInfo.tagsEn.some((t) => t.toLowerCase().includes('ion')));

  match.setWorldEvent('prism_aurora');
  match.setActiveDiscipline('optics');
  const auroraSnap = match.getSnapshot(null);
  assert.ok(auroraSnap.environmentInfo.rangeMultiplier >= 1.1, 'prism_aurora should boost optics range');
});

test('getLiveCounterplayTip identifies direct scientific advantage and suggests counters', () => {
  const tipAdv = getLiveCounterplayTip('electricity', 'optics', 'prism_aurora');
  const tipNeutral = getLiveCounterplayTip('mechanics', 'mechanics', 'prism_aurora');
  assert.ok(tipNeutral.tipAr.includes('مضاد'));
  assert.ok(tipNeutral.voiceEn.length > 5);
  assert.ok(typeof tipAdv.playerHasAdvantage === 'boolean');
  assert.ok(tipAdv.counterDiscipline.length > 0);
});

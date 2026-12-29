import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AGE_SAFETY_BRACKETS,
  CHALLENGE_LEVEL_META,
  classifyViewport,
  detectNativeStandaloneShell,
  formatActionLabel,
  getServerStatusDisplay,
  isJsonHttpResponse,
  isTouchPrimaryDevice,
  resolveServerConnectionState,
  resolveTouchDockOrder,
  stripKeyboardHintsForTouch,
} from '../src/core/deviceAndHudConfig';
import { createDefaultProfile, parseProfilePayload } from '../src/core/profileStore';
import { LEARNER_TIERS } from '../src/core/smartLearningEngine';

test('classifyViewport distinguishes portrait phone, landscape phone, tablet, and desktop', () => {
  assert.equal(classifyViewport(360, 780), 'phone-portrait');
  assert.equal(classifyViewport(390, 844), 'phone-portrait');
  assert.equal(classifyViewport(844, 390), 'phone-landscape');
  assert.equal(classifyViewport(915, 412), 'phone-landscape');
  assert.equal(classifyViewport(820, 1180), 'tablet');
  assert.equal(classifyViewport(1440, 900), 'desktop');
});

test('isTouchPrimaryDevice detects mobile/coarse touch while respecting desktop pointer', () => {
  assert.equal(isTouchPrimaryDevice({ viewportWidth: 390, viewportHeight: 844, pointerCoarse: false, maxTouchPoints: 0 }), true);
  assert.equal(isTouchPrimaryDevice({ viewportWidth: 844, viewportHeight: 390, pointerCoarse: true, maxTouchPoints: 5 }), true);
  assert.equal(isTouchPrimaryDevice({ viewportWidth: 1440, viewportHeight: 900, pointerCoarse: true, maxTouchPoints: 5 }), true);
  assert.equal(isTouchPrimaryDevice({ viewportWidth: 1440, viewportHeight: 900, pointerCoarse: false, maxTouchPoints: 0 }), false);
});

test('resolveTouchDockOrder enforces physical LTR dock so RTL Arabic never flips thumb controls', () => {
  const rightHanded = resolveTouchDockOrder('right');
  assert.equal(rightHanded.dockDir, 'ltr');
  assert.equal(rightHanded.joystickSide, 'left');
  assert.equal(rightHanded.actionsSide, 'right');

  const leftHanded = resolveTouchDockOrder('left');
  assert.equal(leftHanded.dockDir, 'ltr');
  assert.equal(leftHanded.joystickSide, 'right');
  assert.equal(leftHanded.actionsSide, 'left');
});

test('formatActionLabel removes PC keyboard keycaps on touch devices', () => {
  assert.equal(formatActionLabel(true, true, 'اقفز', 'Jump', '(Space)'), 'اقفز');
  assert.equal(formatActionLabel(false, true, 'حقيبة', 'Bag', '[Tab]'), 'Bag');
  assert.equal(formatActionLabel(true, false, 'اقفز', 'Jump', '(Space)'), 'اقفز (Space)');

  const arCallout = 'تدريب قتال ذكي ضد أمين! جرّب قدرات [1-4] والمراوغة [C]';
  assert.equal(
    stripKeyboardHintsForTouch(arCallout, true),
    'تدريب قتال ذكي ضد أمين! جرّب قدرات والمراوغة',
  );
  assert.equal(stripKeyboardHintsForTouch(arCallout, false), arCallout);
  assert.equal(
    stripKeyboardHintsForTouch('Skyship ready (M) & Jump (Space)', true),
    'Skyship ready & Jump',
  );
});

test('server connection detection handles Capacitor standalone shell and rejects SPA HTML fallbacks', () => {
  assert.equal(isJsonHttpResponse('application/json; charset=utf-8', 200), true);
  assert.equal(isJsonHttpResponse('text/html; charset=utf-8', 200), false);
  assert.equal(isJsonHttpResponse('application/json', 404), false);

  assert.equal(
    detectNativeStandaloneShell({ protocol: 'capacitor:', hostname: 'localhost', port: '' }, ''),
    true,
  );
  assert.equal(
    detectNativeStandaloneShell({ protocol: 'https:', hostname: 'localhost', port: '' }, ''),
    true,
  );
  assert.equal(
    detectNativeStandaloneShell({ protocol: 'https:', hostname: 'localhost', port: '' }, 'https://api.rtiqa.example'),
    false,
  );
  assert.equal(
    detectNativeStandaloneShell({ protocol: 'http:', hostname: 'localhost', port: '3000' }, ''),
    false,
  );

  assert.equal(
    resolveServerConnectionState({
      checking: false,
      wsConnected: false,
      apiReachable: false,
      standaloneNoBackend: true,
    }),
    'offline_standalone',
  );
  assert.equal(
    resolveServerConnectionState({
      checking: false,
      wsConnected: false,
      apiReachable: false,
      standaloneNoBackend: false,
    }),
    'offline_unreachable',
  );
  assert.equal(
    resolveServerConnectionState({
      checking: false,
      wsConnected: true,
      apiReachable: true,
      standaloneNoBackend: false,
    }),
    'online',
  );

  const offlineDisplay = getServerStatusDisplay('offline_standalone', true);
  assert.equal(offlineDisplay.tone, 'offline');
  assert.equal(offlineDisplay.canRetry, true);
  assert.ok(offlineDisplay.label.includes('وضع محلي'));
});

test('age safety bracket is completely decoupled from educational challenge levels and learner tiers', () => {
  assert.equal(AGE_SAFETY_BRACKETS.length, 3);
  for (const level of CHALLENGE_LEVEL_META) {
    const combined = `${level.titleAr} ${level.subtitleAr} ${level.descAr} ${level.titleEn} ${level.subtitleEn}`;
    assert.equal(/\b(6–9|7–11|10–12|12–16|13–17|17\+|18\+)\b/.test(combined), false);
  }
  for (const tier of LEARNER_TIERS) {
    const uiLabel = `${tier.labelAr} ${tier.skillBadgeAr} ${tier.labelEn} ${tier.skillBadgeEn}`;
    assert.equal(/\b(6–9|7–11|10–12|12–16|13–17|17\+|18\+)\b/.test(uiLabel), false);
  }

  // Child age bracket can select master difficulty & advanced learner tier cleanly, and vice versa
  const base = createDefaultProfile();
  const payload = JSON.stringify({
    ...base,
    ageBracket: 'child',
    difficulty: 'master',
    learnerTier: 'advanced',
  });
  const parsed = parseProfilePayload(payload);
  assert.equal(parsed.ageBracket, 'child');
  assert.equal(parsed.difficulty, 'master');
  assert.equal(parsed.learnerTier, 'advanced');

  const adultFoundation = parseProfilePayload(
    JSON.stringify({
      ...base,
      ageBracket: 'adult',
      difficulty: 'explorer',
      learnerTier: 'kids',
    }),
  );
  assert.equal(adultFoundation.ageBracket, 'adult');
  assert.equal(adultFoundation.difficulty, 'explorer');
  assert.equal(adultFoundation.learnerTier, 'kids');
});

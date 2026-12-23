import assert from 'node:assert/strict';
import test from 'node:test';
import {
  completeKnowledgeNode,
  computeDomainMastery,
  getKnowledgeDomains,
  getNodeAvailability,
  getNodesForDomain,
  registerKnowledgeDomain,
  registerKnowledgeNode,
} from '../src/core/knowledgeTreeEngine';
import {
  computeCustomToolGearCap,
  craftCustomToolSpec,
  CUSTOM_TOOL_MODULES,
  evaluateEnvironmentModifiers,
  evaluateSquadSynergy,
  getAbilityTierUpgrade,
} from '../src/core/combatEnvironmentAndSynergy';
import {
  diagnoseCombatOutcome,
  evaluateTeamContribution,
  generateDynamicAdventure,
  getWeakestDomainSummary,
  updateWeaknessStats,
} from '../src/core/dynamicAdventuresAndTutor';
import { completeProfileKnowledgeNode, createDefaultProfile } from '../src/core/profileStore';

test('Global Knowledge Tree exposes 10 domains and strict prerequisite + partial mastery rules', () => {
  const domains = getKnowledgeDomains();
  assert.ok(domains.length >= 10);

  // Unit 2 is locked before Unit 1
  const emptyProgress = {};
  assert.equal(getNodeAvailability('math-u1', emptyProgress), 'available');
  assert.equal(getNodeAvailability('math-u2', emptyProgress), 'locked');

  const lockedAttempt = completeKnowledgeNode(emptyProgress, 'math-u2', 1.0, true);
  assert.equal(lockedAttempt.ok, false);
  assert.equal(lockedAttempt.reason, 'locked');

  // Completing 1 unit must NOT mark the entire Math domain as mastered
  const u1Res = completeKnowledgeNode(emptyProgress, 'math-u1', 0.95, true);
  assert.equal(u1Res.ok, true);
  const partialMastery = computeDomainMastery('math', u1Res.progress);
  assert.equal(partialMastery.completedNodes, 1);
  assert.equal(partialMastery.totalNodes, 4);
  assert.equal(partialMastery.percent, 25);
  assert.equal(partialMastery.mastered, false);
  assert.equal(getNodeAvailability('math-u2', u1Res.progress), 'available');

  // Mastering all 4 units marks domain mastered and unlocks Tier 3 abilities
  let prog = u1Res.progress;
  for (const nid of ['math-u2', 'math-u3', 'math-u4']) {
    const r = completeKnowledgeNode(prog, nid, 0.95, true);
    assert.equal(r.ok, true);
    prog = r.progress;
  }
  const fullMastery = computeDomainMastery('math', prog);
  assert.equal(fullMastery.mastered, true);
  assert.equal(fullMastery.percent, 100);
  assert.equal(getAbilityTierUpgrade('math_geo', prog).tier, 3);
});

test('Teammate completions never grant personal scientific mastery', () => {
  const directDenied = completeKnowledgeNode({}, 'phys-u1', 1.0, false);
  assert.equal(directDenied.ok, false);
  assert.equal(directDenied.reason, 'not_direct_player');

  const profile = createDefaultProfile();
  const profileDenied = completeProfileKnowledgeNode(profile, 'phys-u1', 1.0, false);
  assert.equal(profileDenied.ok, false);
  assert.equal(Object.keys(profileDenied.profile.knowledgeNodes).length, 0);

  const teamCheck = evaluateTeamContribution({
    actorId: 'teammate-2',
    localPlayerId: 'local-1',
    accuracy: 1.0,
    xpAmount: 50,
  });
  assert.equal(teamCheck.masteryGrantedToLocal, false);
  assert.equal(teamCheck.masteryXpDelta, 0);
  assert.equal(teamCheck.teamCreditOnly, true);
});

test('Environmental modifiers, squad synergy, and anti-P2W tool cap behave deterministically', () => {
  // River zone (x=-16, z=14) + rain amplifies electricity
  const riverShock = evaluateEnvironmentModifiers({
    x: -16,
    z: 14,
    y: 0,
    weather: 'rain',
    discipline: 'electricity',
    nearCoverOverride: false,
  });
  assert.equal(riverShock.inWater, true);
  assert.ok(riverShock.powerMultiplier > 1.3);

  // Elevated optics vs fog optics
  const highOptics = evaluateEnvironmentModifiers({
    x: 30,
    z: 30,
    y: 5.5,
    weather: 'clear',
    discipline: 'optics',
    nearCoverOverride: true,
  });
  assert.equal(highOptics.elevated, true);
  assert.equal(highOptics.nearCover, true);
  assert.ok(highOptics.rangeMultiplier >= 1.2);
  assert.equal(highOptics.incomingMitigation, 0.15);

  const fogOptics = evaluateEnvironmentModifiers({
    x: 30,
    z: 30,
    y: 0,
    weather: 'fog',
    discipline: 'optics',
    nearCoverOverride: false,
  });
  assert.ok(fogOptics.rangeMultiplier < 1.0);

  // Tool Workbench strict anti-P2W <= 20% cap
  const sameErr = craftCustomToolSpec('battery', CUSTOM_TOOL_MODULES[0].id, CUSTOM_TOOL_MODULES[0].id);
  assert.equal(sameErr.ok, false);
  const crafted = craftCustomToolSpec('battery', CUSTOM_TOOL_MODULES[0].id, CUSTOM_TOOL_MODULES[4].id);
  assert.equal(crafted.ok, true);
  const cappedRatio = computeCustomToolGearCap(0.18, crafted.tool);
  assert.ok(cappedRatio <= 0.2);

  // Squad Synergy bonus increases with distinct tactical roles
  const mono = evaluateSquadSynergy(['electricity', 'electricity', 'optics']);
  const diverse = evaluateSquadSynergy(['electricity', 'math_geo', 'biology', 'chemistry']);
  assert.ok(diverse.synergyBonusRatio > mono.synergyBonusRatio);
  assert.equal(diverse.distinctRoles, 4);
});

test('Procedural dynamic adventures change parameters by seed & Post-loss Tutor diagnoses weaknesses without auto-solving', () => {
  const runA = generateDynamicAdventure(101, 'physics', 'rain');
  const runB = generateDynamicAdventure(202, 'physics', 'fog');
  assert.notEqual(runA.stages[0].promptEn, runB.stages[0].promptEn);
  assert.notEqual(runA.targetX, runB.targetX);

  let stats = updateWeaknessStats({}, 'optics', false, 0.45);
  stats = updateWeaknessStats(stats, 'biology', true, 0.92);
  const weakest = getWeakestDomainSummary(stats, {});
  assert.equal(weakest.domainId, 'physics');
  assert.equal(weakest.losses, 1);

  const diag = diagnoseCombatOutcome({
    playerDiscipline: 'optics',
    rivalDiscipline: 'electricity',
    accuracy: 0.5,
    weather: 'fog',
    inWater: false,
    elevated: false,
    overcharged: false,
    knowledgeProgress: {},
  });
  assert.equal(diag.recommendedDomainId, 'physics');
  assert.ok(diag.reasonsEn.some((r) => r.includes('Fog')));
  assert.ok(diag.guidedHintEn.length > 10);
});

test('Data-driven registries support expanding domains & units without core rewrites', () => {
  registerKnowledgeDomain({
    id: 'optics' as never, // checking runtime push if unique id
    nameAr: 'مجال تجريبي',
    nameEn: 'Test Domain',
    icon: '★',
    colorHex: '#ffffff',
    combatDiscipline: 'optics',
    schoolStationId: 'lab-optics',
    descriptionAr: 'وصف',
    descriptionEn: 'Desc',
  });
  registerKnowledgeNode({
    id: 'math-u5-ext',
    domainId: 'math',
    unitNumber: 5,
    tier: 4,
    prerequisites: ['math-u4'],
    titleAr: 'التكامل التطبيقي',
    titleEn: 'Applied Calculus',
    visualSymbol: '∫',
    audioCueAr: 'التكامل يجمع المساحات المتغيرة.',
    audioCueEn: 'Integration sums continuous areas.',
    explainAr: 'مثال توسعي منظم.',
    explainEn: 'Extensible curriculum unit.',
    experimentAr: 'تجربة حساب المساحة.',
    experimentEn: 'Area integration test.',
    combatUnlockAr: 'تعزيز توسعي',
    combatUnlockEn: 'Extensible tier bonus',
    challenge: {
      promptAr: 'اختبار',
      promptEn: 'Test',
      options: [
        { id: 'a', ar: 'صح', en: 'Right', visualSymbol: '✓' },
        { id: 'b', ar: 'خطأ', en: 'Wrong', visualSymbol: '✗' },
      ],
      correctId: 'a',
      hintAr: 'تلميح',
      hintEn: 'Hint',
    },
  });
  const mathNodes = getNodesForDomain('math');
  assert.ok(mathNodes.some((n) => n.id === 'math-u5-ext'));
});

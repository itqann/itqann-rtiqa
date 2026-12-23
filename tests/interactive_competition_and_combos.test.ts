import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getSuggestedComboPartners,
  matchScientificCombo,
  SCIENTIFIC_COMBOS,
} from '../src/core/combatMechanicsRegistry';
import {
  evaluateCompetitionAnswer,
  generateCompetitionPlaylist,
  getRegisteredCompetitionTemplates,
  registerCompetitionTemplate,
} from '../src/core/interactiveCompetitionEngine';
import { LEARNER_TIERS } from '../src/core/smartLearningEngine';

test('All 5 learner tiers generate valid solvable competition playlists', () => {
  for (const tierMeta of LEARNER_TIERS) {
    const rounds = generateCompetitionPlaylist(tierMeta.id, 4, 3);
    assert.equal(rounds.length, 4, `Expected 4 rounds for tier ${tierMeta.id}`);
    for (const r of rounds) {
      assert.ok(r.options.length >= 2, `Round ${r.id} must have options`);
      assert.ok(
        r.options.some((o) => o.id === r.correctOptionId),
        `Round ${r.id} correctOptionId must exist in options`,
      );
      assert.ok(r.titleAr.length > 0 && r.titleEn.length > 0);
      assert.ok(r.promptAr.length > 0 && r.promptEn.length > 0);
      assert.ok(r.timeLimitSec > 0);
    }
  }
});

test('Competition scoring rewards speed & streaks without granting mastery on wrong answers', () => {
  const [round] = generateCompetitionPlaylist('school', 1, 5);
  const wrong = evaluateCompetitionAnswer(round, '__wrong__', 2, 3);
  assert.equal(wrong.correct, false);
  assert.equal(wrong.masteryCredit, 0);
  assert.equal(wrong.shieldDelta, 0);
  assert.equal(wrong.xpAwarded, 0);
  assert.equal(wrong.coinsAwarded, 0);

  const slowRight = evaluateCompetitionAnswer(round, round.correctOptionId, round.timeLimitSec, 0);
  const fastStreakRight = evaluateCompetitionAnswer(round, round.correctOptionId, 1, 2);
  assert.equal(slowRight.correct, true);
  assert.equal(slowRight.masteryCredit, 1);
  assert.ok(fastStreakRight.speedBonusRatio > slowRight.speedBonusRatio);
  assert.ok(fastStreakRight.comboMultiplier > slowRight.comboMultiplier);
  assert.ok(fastStreakRight.xpAwarded > slowRight.xpAwarded);
  assert.ok(fastStreakRight.shieldDelta >= slowRight.shieldDelta);
});

test('registerCompetitionTemplate allows global extensibility for future lessons & languages', () => {
  const before = getRegisteredCompetitionTemplates().length;
  registerCompetitionTemplate({
    id: 'tpl-astronomy-ext-test',
    mechanic: 'heritage_cipher',
    supportedTiers: ['advanced'],
    discipline: 'optics',
    buildRound: (tier, seed) => ({
      id: `astro-ext-${seed}`,
      templateId: 'tpl-astronomy-ext-test',
      mechanic: 'heritage_cipher',
      tier,
      discipline: 'optics',
      titleAr: 'رصد المريخ',
      titleEn: 'Mars Transit Lock',
      promptAr: 'ما الكوكب المعروف بالكوكب الأحمر؟',
      promptEn: 'Which planet is known as the Red Planet?',
      combatContextAr: 'يفتح عدسة الرصد العميق.',
      combatContextEn: 'Calibrates deep-sky optics.',
      hintAr: 'الكوكب الرابع من الشمس.',
      hintEn: 'The fourth planet from the Sun.',
      options: [
        { id: 'mars', labelAr: 'المريخ', labelEn: 'Mars' },
        { id: 'venus', labelAr: 'الزهرة', labelEn: 'Venus' },
      ],
      correctOptionId: 'mars',
      explanationAr: 'المريخ هو الكوكب الأحمر لاحتوائه على أكسيد الحديد.',
      explanationEn: 'Mars appears red due to iron oxide on its surface.',
      timeLimitSec: 15,
      baseShieldGain: 20,
      baseXpReward: 60,
      baseCoinReward: 25,
      baseDamageMultiplier: 1.4,
    }),
  });
  assert.equal(getRegisteredCompetitionTemplates().length, before + 1);
});

test('New scientific synergy combos and partner lookup work bidirectionally', () => {
  assert.ok(SCIENTIFIC_COMBOS.length >= 7);
  const c1 = matchScientificCombo('mechanics', 'optics');
  const c1Rev = matchScientificCombo('optics', 'mechanics');
  assert.equal(c1?.id, 'combo-seismic-prism');
  assert.equal(c1Rev?.id, 'combo-seismic-prism');

  const c2 = matchScientificCombo('language_logic', 'math_geo');
  const c2Rev = matchScientificCombo('math_geo', 'language_logic');
  assert.equal(c2?.id, 'combo-cipher-vector');
  assert.equal(c2Rev?.id, 'combo-cipher-vector');

  const opticsPartners = getSuggestedComboPartners('optics');
  assert.ok(opticsPartners.some((p) => p.partnerDiscipline === 'mechanics'));
  assert.ok(opticsPartners.some((p) => p.partnerDiscipline === 'math_geo'));
});

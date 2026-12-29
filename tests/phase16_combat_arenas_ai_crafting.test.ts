import assert from 'node:assert/strict';
import test from 'node:test';
import { DISCIPLINE_META, ScientificDiscipline } from '../src/core/scientificCombatEngine.ts';
import { DISCIPLINE_PLAYSTYLES } from '../src/core/combatStrategyEngine.ts';
import {
  COMPETITIVE_ARENAS,
  findNearestCompetitiveArena,
  getCompetitiveArenaById,
} from '../src/core/worldRegionsEngine.ts';
import {
  evaluateFieldCraft,
  FIELD_CRAFT_SCHEMATICS,
} from '../src/core/engineeringLabEngine.ts';
import { diagnoseCombatOutcome } from '../src/core/dynamicAdventuresAndTutor.ts';
import { MatchEngine } from '../src/core/matchEngine.ts';
import { DEFAULT_APPEARANCE } from '../src/core/catalog.ts';

const ALL_DISCIPLINES: readonly ScientificDiscipline[] = [
  'electricity',
  'optics',
  'magnetism',
  'math_geo',
  'mechanics',
  'chemistry',
  'biology',
  'language_logic',
];

test('Phase 16: DISCIPLINE_PLAYSTYLES strictly matches DISCIPLINE_META with zero contradictions and separates real facts from game effects', () => {
  assert.equal(Object.keys(DISCIPLINE_PLAYSTYLES).length, 8);
  for (const d of ALL_DISCIPLINES) {
    const meta = DISCIPLINE_META[d];
    const play = DISCIPLINE_PLAYSTYLES[d];
    assert.ok(meta, `Missing DISCIPLINE_META for ${d}`);
    assert.ok(play, `Missing DISCIPLINE_PLAYSTYLES for ${d}`);
    assert.equal(
      play.counters,
      meta.beats,
      `Counter mismatch for ${d}: playstyle says ${play.counters}, meta says ${meta.beats}`,
    );
    assert.equal(
      play.counteredBy,
      meta.weakTo,
      `Weakness mismatch for ${d}: playstyle says ${play.counteredBy}, meta says ${meta.weakTo}`,
    );
    assert.ok(play.realFactAr.trim().length > 10, `realFactAr empty for ${d}`);
    assert.ok(play.realFactEn.trim().length > 10, `realFactEn empty for ${d}`);
    assert.ok(play.gameEffectAr.trim().length > 10, `gameEffectAr empty for ${d}`);
    assert.ok(play.gameEffectEn.trim().length > 10, `gameEffectEn empty for ${d}`);
  }
});

test('Phase 16: COMPETITIVE_ARENAS covers all 7 distinct biomes and resolves nearest arena accurately', () => {
  assert.equal(COMPETITIVE_ARENAS.length, 7);
  const biomes = new Set(COMPETITIVE_ARENAS.map((a) => a.biome));
  assert.deepEqual(
    [...biomes].sort(),
    ['cave', 'city', 'coastal', 'desert', 'island', 'lab', 'mountain'],
  );

  for (const arena of COMPETITIVE_ARENAS) {
    assert.equal(getCompetitiveArenaById(arena.id)?.id, arena.id);
    const nearestAtCenter = findNearestCompetitiveArena(arena.centerX, arena.centerZ);
    assert.equal(nearestAtCenter.id, arena.id);
    assert.ok(arena.environmentalRuleAr.trim().length > 8);
    assert.ok(arena.strategyTipEn.trim().length > 8);
  }
});

test('Phase 16: Field crafting schematics enforce fair anti-P2W cap <= 0.16 and resource guards', () => {
  assert.ok(FIELD_CRAFT_SCHEMATICS.length >= 4);
  for (const sc of FIELD_CRAFT_SCHEMATICS) {
    assert.ok(
      sc.bonusRatio > 0 && sc.bonusRatio <= 0.16,
      `Field craft bonus ratio out of fair bounds for ${sc.id}: ${sc.bonusRatio}`,
    );
    const ok = evaluateFieldCraft({
      schematicId: sc.id,
      coinsInMatch: sc.coinCost + 10,
      toolCount: sc.minToolCount,
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.remainingCoins, 10);
    assert.ok(ok.effectiveBonusCap <= 0.16);
  }

  assert.equal(
    evaluateFieldCraft({ schematicId: 'non-existent', coinsInMatch: 100, toolCount: 5 }).reason,
    'not_found',
  );
  assert.equal(
    evaluateFieldCraft({ schematicId: 'fc-capacitor-shield', coinsInMatch: 5, toolCount: 2 }).reason,
    'not_enough_coins',
  );
  assert.equal(
    evaluateFieldCraft({ schematicId: 'fc-truss-barrier', coinsInMatch: 99, toolCount: 1 }).reason,
    'not_enough_tools',
  );
});

test('Phase 16: Smart Tutor diagnoseCombatOutcome reports strengths, exact counter discipline, and anti-leech reminder', () => {
  const report = diagnoseCombatOutcome({
    playerDiscipline: 'mechanics',
    rivalDiscipline: 'electricity',
    accuracy: 0.85,
    weather: 'rain',
    inWater: false,
    elevated: true,
    overcharged: true,
    knowledgeProgress: {},
  });

  assert.ok(Array.isArray(report.strengthsAr) && report.strengthsAr.length >= 2);
  assert.ok(Array.isArray(report.strengthsEn) && report.strengthsEn.length >= 2);
  assert.equal(report.strategicCounterDiscipline, DISCIPLINE_META.electricity.weakTo);
  assert.ok(report.antiLeechNoteAr && report.antiLeechNoteAr.length > 10);
  assert.ok(report.antiLeechNoteEn && report.antiLeechNoteEn.length > 10);
});

test('Phase 16: MatchEngine field crafting grants temporary combat supplies and AI handles rain/fog & low-focus retreat safely', () => {
  const match = new MatchEngine(DEFAULT_APPEARANCE);
  match.setupMatch('solo', DEFAULT_APPEARANCE, 'playing', 'metropolis');
  match.coinsInMatch = 200;

  const p = match.getPlayer()!;
  // Ensure player has at least 2 tools to test every schematic
  while (p.tools.length < 2) {
    p.tools.push({ uid: `test-tool-${p.tools.length}`, itemId: 'prism-lens', level: 1 });
  }
  const initialCells = p.shieldCells;
  const initialPacks = p.focusPacks;
  const initialToolCount = p.tools.length;

  const r1 = match.craftFieldSchematic('fc-capacitor-shield');
  assert.equal(r1.ok, true);
  assert.equal(p.shieldCells, initialCells + 1);
  assert.equal(match.coinsInMatch, 175);

  const r2 = match.craftFieldSchematic('fc-bio-focus-flask');
  assert.equal(r2.ok, true);
  assert.equal(p.focusPacks, initialPacks + 1);
  assert.equal(match.coinsInMatch, 150);

  const r3 = match.craftFieldSchematic('fc-truss-barrier');
  assert.equal(r3.ok, true);
  assert.ok(p.shieldActiveTimer >= 3.5);
  assert.equal(match.coinsInMatch, 115);

  const r4 = match.craftFieldSchematic('fc-prism-lens');
  assert.equal(r4.ok, true);
  assert.ok(match.overchargeTimer >= 5.9);
  assert.equal(match.coinsInMatch, 80);

  // Permanent tool count must remain untouched
  assert.equal(p.tools.length, initialToolCount);

  // Exercise AI weather adaptation and low-focus retreat cleanly in rain & fog
  match.weather = 'rain';
  const bot = match.explorers.find((e) => !e.isPlayer && e.status === 'alive');
  assert.ok(bot, 'Expected at least one AI bot');
  bot.skydiving = false;
  bot.x = p.x + 6;
  bot.z = p.z + 6;
  bot.focus = 10;
  bot.maxFocus = 100;
  bot.shield = 40;
  bot.maxShield = 100;
  bot.shieldCells = 1;
  bot.aiArchetype = 'strategist';

  for (let i = 0; i < 6; i++) {
    match.tick(0.1, false);
  }
  assert.ok(Number.isFinite(bot.x) && Number.isFinite(bot.z));

  match.weather = 'fog';
  match.tick(0.1, false);
  assert.ok(Number.isFinite(bot.x) && Number.isFinite(bot.z));
});

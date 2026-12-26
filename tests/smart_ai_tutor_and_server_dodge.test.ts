import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateNpcBehavior } from '../src/core/npcBehaviorEngine';
import {
  SOLAR_OBSERVATORY_PACK,
  generateSolarTrackingScenario,
} from '../src/core/expansionPacks/solarObservatoryPack';
import {
  getAllExpansionPacks,
  getExpansionPackById,
} from '../src/core/contentExpansionRegistry';
import {
  getAllInWorldRigs,
  getInventionDeployEffect,
} from '../src/core/inWorldSimulationEngine';
import { getAllKnowledgeNodes } from '../src/core/knowledgeTreeEngine';
import { streamChunksAt } from '../src/core/worldCatalogStreaming';
import {
  buildTutorLessons,
  buildTutorDiagnosticPlan,
} from '../src/core/smartTutorCompanion';
import { MatchEngine } from '../src/core/matchEngine';
import { AuthoritativeRoom } from '../server/matchRoomEngine';

test('npcBehaviorEngine produces contextual zero-cost reactions for weather, time, player proximity, and horn', () => {
  const horn = evaluateNpcBehavior({
    role: 'citizen',
    timeOfDay: 0.35,
    weather: 'clear',
    playerNear: false,
    hornActive: true,
    seedIndex: 0,
  });
  assert.equal(horn.state, 'greeting');
  assert.equal(horn.shouldWave, true);
  assert.ok(horn.textAr.includes('قائد'));

  const scholarRain = evaluateNpcBehavior({
    role: 'scholar',
    timeOfDay: 0.35,
    weather: 'rain',
    playerNear: false,
  });
  assert.equal(scholarRain.state, 'weather_watch');
  assert.ok(scholarRain.textEn.toLowerCase().includes('electric'));

  const mentorMorning = evaluateNpcBehavior({
    role: 'mentor',
    timeOfDay: 0.3,
    weather: 'clear',
    playerNear: false,
  });
  assert.equal(mentorMorning.state, 'mentoring');

  const fog = evaluateNpcBehavior({
    role: 'attendant',
    timeOfDay: 0.55,
    weather: 'fog',
    playerNear: false,
  });
  assert.equal(fog.state, 'weather_watch');
  assert.ok(fog.textEn.toLowerCase().includes('fog'));

  const nearMentor = evaluateNpcBehavior({
    role: 'mentor',
    timeOfDay: 0.55,
    weather: 'clear',
    playerNear: true,
    seedIndex: 1,
  });
  assert.equal(nearMentor.state, 'greeting');
  assert.equal(nearMentor.shouldWave, true);
});

test('SOLAR_OBSERVATORY_PACK auto-registers into contentExpansionRegistry and adapts scenarios by seed/weather', () => {
  const packs = getAllExpansionPacks();
  assert.ok(packs.some((p) => p.id === SOLAR_OBSERVATORY_PACK.id));
  assert.ok(getExpansionPackById('solar-observatory-network'));

  const rigs = getAllInWorldRigs();
  const solarRig = rigs.find((r) => r.id === 'rig-solar-relay');
  assert.ok(solarRig, 'rig-solar-relay should be registered');
  assert.equal(solarRig.targetVal, 55);

  const prism = getInventionDeployEffect('inv-solar-prism');
  assert.ok(prism, 'inv-solar-prism should be registered');

  const nodes = getAllKnowledgeNodes();
  assert.ok(nodes.some((n) => n.id === 'coding-u6-solar-track'));

  const streamed = streamChunksAt(32, -96, 0);
  assert.ok(streamed.loadedChunks.some((c) => c.key === '0:-2'));

  const clearScen = generateSolarTrackingScenario(12, 'clear');
  const rainScen = generateSolarTrackingScenario(12, 'rain');
  const breezeScen = generateSolarTrackingScenario(12, 'breeze');
  assert.notEqual(clearScen.targetValue, rainScen.targetValue);
  assert.ok(breezeScen.targetValue >= rainScen.targetValue);
  assert.equal(clearScen.targetValue, generateSolarTrackingScenario(12, 'clear').targetValue);
});

test('smartTutorCompanion covers Zero-to-Pro tiers, live micro-sims, and non-spoiling weakness diagnostics', () => {
  const lessons = buildTutorLessons(17, 'rain');
  const tiers = new Set(lessons.map((l) => l.tier));
  assert.ok(tiers.has('zero'));
  assert.ok(tiers.has('intermediate'));
  assert.ok(tiers.has('pro'));

  for (const lesson of lessons) {
    assert.equal(lesson.microSim.evaluate(lesson.microSim.targetVal).ok, true);
    const wrong =
      lesson.microSim.targetVal === lesson.microSim.max
        ? lesson.microSim.min
        : lesson.microSim.max;
    assert.equal(lesson.microSim.evaluate(wrong).ok, false);
  }

  const plan = buildTutorDiagnosticPlan(
    {
      electricity: { attempts: 10, losses: 3, avgAccuracy: 0.25 },
    },
    {},
    17,
    'clear',
  );
  assert.equal(plan.weakestDomainId, 'physics');
  assert.equal(plan.recommendedTier, 'zero');
  assert.ok(plan.coachingEn.toLowerCase().includes('independently'));
});

test('MatchEngine assigns all four fair AI archetypes across solo bots', () => {
  const match = new MatchEngine();
  match.setupMatch('solo', 'metropolis');
  const bots = match.explorers.filter((e) => !e.isPlayer);
  assert.ok(bots.length >= 4);
  const archetypes = new Set(bots.map((b) => b.aiArchetype));
  assert.ok(archetypes.has('strategist'));
  assert.ok(archetypes.has('scout'));
  assert.ok(archetypes.has('guardian'));
  assert.ok(archetypes.has('scholar'));
});

test('AuthoritativeRoom handleDodge grants i-frames, enforces cooldown, and triggers perfect_evade against incoming casts', () => {
  const messages: Record<string, unknown>[] = [];
  const fakeWs = {
    readyState: 1,
    send: (raw: string) => {
      try {
        messages.push(JSON.parse(raw) as Record<string, unknown>);
      } catch {
        // ignore parse errors in test double
      }
    },
  } as unknown as import('ws').WebSocket;

  const fakePersistence = {
    recordMatch: () => {},
    loadAccount: () => null,
    saveAccount: () => {},
  } as unknown as import('../server/persistence').PersistenceManager;

  const room = new AuthoritativeRoom(
    'TST1',
    'p1',
    false,
    'solo',
    'metropolis',
    fakePersistence,
    () => {},
  );
  try {
    const p1 = room.addHumanPlayer('p1', 'Rami', '#38bdf8', fakeWs);
    const p2 = room.addHumanPlayer('p2', 'Lina', '#10b981', fakeWs);
    room.startMatch(false);

    // Place players close together and in active playing state
    (room as unknown as { phase: string }).phase = 'playing';
    p1.x = 0;
    p1.z = 0;
    p1.status = 'alive';
    p1.shield = 100;
    p1.focus = 60;

    p2.x = 4;
    p2.z = 0;
    p2.status = 'alive';
    p2.focus = 60;
    p2.cooldowns = [0, 0, 0, 0];

    const firstDodge = room.handleDodge('p1');
    assert.equal(firstDodge.ok, true);
    assert.ok((firstDodge.cooldown ?? 0) > 0);

    const repeatDodge = room.handleDodge('p1');
    assert.equal(repeatDodge.ok, false);
    assert.equal(repeatDodge.error, 'cooldown');

    const shieldBefore = p1.shield;
    const focusBefore = p1.focus;
    const castRes = room.handleAbilityCast('p2', 1, 'p1', 'electricity');
    assert.equal(castRes.ok, true);
    assert.equal(castRes.mechanic, 'perfect_evade');
    assert.equal(p1.shield, shieldBefore);
    assert.equal(p1.focus, focusBefore + 8);
    assert.equal(p1.perfectEvades, 1);
    assert.ok(messages.some((m) => m.type === 'combat:event' && m.kind === 'evade'));
  } finally {
    room.dispose();
  }
});

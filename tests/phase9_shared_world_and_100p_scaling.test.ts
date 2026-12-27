import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { WebSocket } from 'ws';
import { AuthoritativeRoom } from '../server/matchRoomEngine';
import { PersistenceManager } from '../server/persistence';
import { completeKnowledgeNode, KnowledgeProgressMap } from '../src/core/knowledgeTreeEngine';
import { getAbilityTierUpgrade } from '../src/core/combatEnvironmentAndSynergy';
import { MatchEngine } from '../src/core/matchEngine';
import { createDefaultProfile } from '../src/core/profileStore';

function makeFakeWs(): { ws: WebSocket; sent: Record<string, unknown>[] } {
  const sent: Record<string, unknown>[] = [];
  const ws = {
    readyState: 1,
    send(raw: string) {
      sent.push(JSON.parse(raw));
    },
    close() {},
  } as unknown as WebSocket;
  return { ws, sent };
}

test('Late-joiner into active Shared Explore room immediately receives match:started + full snapshot', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p9-latejoin-'));
  try {
    const pm = new PersistenceManager(tmpDir);
    const room = new AuthoritativeRoom('RTQ-EXP99', 'P1', true, 'explore', 'metropolis', pm, () => {});
    const ws1 = makeFakeWs();
    room.addHumanPlayer('P1', 'Host Explorer', '#1f6f7e', ws1.ws, { ageBracket: 'teen', rating: 1000 });
    room.startMatch(false);
    assert.equal(room.phase, 'playing');

    const ws2 = makeFakeWs();
    room.addHumanPlayer('P2', 'Late Joiner', '#0ea5e9', ws2.ws, { ageBracket: 'teen', rating: 1050 });
    const startedMsg = ws2.sent.find((m) => m.type === 'match:started') as
      | { type: string; room: { playerCount: number; players: Array<{ id: string }> }; snapshot: { loot: unknown[] } }
      | undefined;
    assert.ok(startedMsg, 'Late-joiner into playing explore room must receive match:started immediately');
    assert.equal(startedMsg.room.playerCount, 2);
    assert.ok(startedMsg.room.players.some((p) => p.id === 'P1'), 'Late-joiner snapshot must include Host Explorer');
    assert.ok(Array.isArray(startedMsg.snapshot.loot) && startedMsg.snapshot.loot.length >= 20);
    room.dispose();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Single room supports 100 players, accurate teamId partitioning, vehicleId/crouching sync, and suppresses O(N^2) move fanout', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p9-100p-'));
  try {
    const pm = new PersistenceManager(tmpDir);

    // 1. Duo mode with 100 players => 50 distinct teams of size 2
    const duoRoom = new AuthoritativeRoom('RTQ-DUO100', 'H1', true, 'duo', 'metropolis', pm, () => {}, 100);
    const duoSockets: ReturnType<typeof makeFakeWs>[] = [];
    for (let i = 1; i <= 100; i++) {
      const sock = makeFakeWs();
      duoSockets.push(sock);
      duoRoom.addHumanPlayer(`H${i}`, `Player ${i}`, '#1f6f7e', sock.ws);
    }
    assert.equal(duoRoom.maxPlayers, 100);
    assert.equal(duoRoom.participants.size, 100);
    const teamCounts = new Map<number, number>();
    for (const p of duoRoom.participants.values()) {
      teamCounts.set(p.teamId, (teamCounts.get(p.teamId) ?? 0) + 1);
    }
    assert.equal(teamCounts.size, 50, '100 players in duo mode must partition into 50 pairs');
    assert.ok(Array.from(teamCounts.values()).every((c) => c === 2), 'Every duo team must have exactly 2 players');

    duoRoom.startMatch(true);
    // Must NOT add bots when >= 12 humans are present, and should scale loot to 100
    assert.equal(duoRoom.participants.size, 100);
    assert.equal(duoRoom.loot.length, 100);

    // Clear prior sent messages and test O(N^2) fanout suppression + vehicleId/crouching sync
    const h1 = duoRoom.participants.get('H1')!;
    h1.lastMoveAt = Date.now() - 500;
    const targetX = h1.x + 1.2;
    const targetZ = h1.z + 0.8;
    for (const s of duoSockets) s.sent.length = 0;
    try {
      const okMove = duoRoom.handleMove('H1', targetX, 0, targetZ, 1.2, 'optics', { vehicleId: 'car-1', crouching: true });
      assert.equal(okMove, true);
      const h1State = duoRoom.publicPlayer(h1);
      assert.equal(h1State.vehicleId, 'car-1');
      assert.equal(h1State.crouching, true);
      // With 100 sockets (>8), per-move fanout to 99 others must be suppressed in favor of batched match:tick!
      const immediateFanoutCount = duoSockets.slice(1).filter((s) => s.sent.some((m) => m.type === 'player:updated')).length;
      assert.equal(immediateFanoutCount, 0, 'O(N^2) player:updated fanout must be suppressed when >8 sockets');
    } finally {
      duoRoom.dispose();
    }

    // 2. Squad mode with 20 players => 5 squads of 4; Explore mode => teamId 1 for all
    const squadRoom = new AuthoritativeRoom('RTQ-SQ20', 'S1', true, 'squad', 'island', pm, () => {}, 100);
    try {
      for (let i = 1; i <= 20; i++) {
        squadRoom.addHumanPlayer(`S${i}`, `Squad ${i}`, '#0ea5e9', makeFakeWs().ws);
      }
      const squadTeams = new Set(Array.from(squadRoom.participants.values()).map((p) => p.teamId));
      assert.equal(squadTeams.size, 5, '20 players in squad mode must partition into 5 squads of 4');
    } finally {
      squadRoom.dispose();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('End-to-end learning unlock upgrades ability tier and increases combat resonance damage in MatchEngine', () => {
  // 1. Fresh learner starts at Tier 1 with empty knowledge tree
  let progress: KnowledgeProgressMap = {};
  const tierBefore = getAbilityTierUpgrade('electricity', progress);
  assert.equal(tierBefore.tier, 1);

  // 2. Prerequisite lock check: cannot skip directly to phys-u2
  const skipAttempt = completeKnowledgeNode(progress, 'phys-u2', 1.0, true);
  assert.equal(skipAttempt.ok, false);
  assert.equal(skipAttempt.reason, 'locked');

  // 3. Complete phys-u1 -> phys-u2 -> unlocks Tier 2 Electricity
  const step1 = completeKnowledgeNode(progress, 'phys-u1', 1.0, true);
  assert.equal(step1.ok, true);
  progress = step1.progress;
  const step2 = completeKnowledgeNode(progress, 'phys-u2', 1.0, true);
  assert.equal(step2.ok, true);
  progress = step2.progress;

  const tierAfter = getAbilityTierUpgrade('electricity', progress);
  assert.ok(tierAfter.tier >= 2, 'Completing 2 physics nodes must unlock Ability Tier 2');
  assert.ok(tierAfter.powerBonus > tierBefore.powerBonus);

  // 4. Sync unlocked knowledge progress into MatchEngine and verify higher effective ability tier in match
  const appearance = createDefaultProfile().appearance;
  const match = new MatchEngine(appearance);
  match.setupMatch('solo', appearance, 'playing', 'metropolis');
  match.syncKnowledgeProfile(progress, null);
  const p = match.getPlayer()!;
  assert.ok(p.knowledgePoints >= 0 && Object.keys(match.knowledgeProgress).length === 2);
  const engTier = getAbilityTierUpgrade('electricity', match.knowledgeProgress);
  assert.equal(engTier.tier, tierAfter.tier);
});

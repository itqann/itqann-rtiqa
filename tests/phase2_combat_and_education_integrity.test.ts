import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { WebSocket } from 'ws';
import { AuthoritativeRoom } from '../server/matchRoomEngine';
import { PersistenceManager } from '../server/persistence';

function makeFakeWs(): { ws: WebSocket; sent: Record<string, unknown>[] } {
  const sent: Record<string, unknown>[] = [];
  const ws = {
    readyState: 1, // OPEN
    send(raw: string) {
      sent.push(JSON.parse(raw));
    },
    close() {},
  } as unknown as WebSocket;
  return { ws, sent };
}

test('TTL replay protection prevents unexpired challenge and sync-key eviction', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p2-replay-'));
  try {
    const pm = new PersistenceManager(tmpDir);
    const future = Date.now() + 600_000;
    pm.markChallengeProcessed('lch-keep-me', future);
    // Simulate >1000 additional challenges pushing out the legacy ring buffer
    for (let i = 0; i < 1050; i++) {
      pm.markChallengeProcessed(`lch-fill-${i}`, future);
    }
    assert.equal(pm.isChallengeProcessed('lch-keep-me'), true, 'Unexpired challenge must remain blocked');

    pm.markSyncKeyProcessed('sync-keep-me', 600_000);
    for (let i = 0; i < 550; i++) {
      pm.markSyncKeyProcessed(`sync-fill-${i}`, 600_000);
    }
    assert.equal(pm.isSyncKeyProcessed('sync-keep-me'), true, 'Unexpired sync key must remain blocked');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AuthoritativeRoom blocks elevation hacks, enforces AoE/chain dodge & shield, island recall stations, and finalize idempotency', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p2-room-'));
  try {
    const pm = new PersistenceManager(tmpDir);
    pm.store.accounts['P1'] = {
      id: 'P1', tokenHash: '', displayName: 'Alice', countryCode: 'SA', ageBracket: 'teen', safeMode: true,
      rating: 1000, seasonXp: 0, wins: 0, matches: 0, duelsWon: 0, rescues: 0,
      clubId: null, friends: [], registeredTournaments: [], completedDailyIds: [],
      createdAt: Date.now(), lastSeenAt: Date.now(),
    };
    pm.store.accounts['P2'] = { ...pm.store.accounts['P1'], id: 'P2', displayName: 'Bob' };

    const room = new AuthoritativeRoom('RTQ-TEST01', 'P1', false, 'solo', 'island', pm, () => {});
    const ws1 = makeFakeWs();
    const ws2 = makeFakeWs();
    room.addHumanPlayer('P1', 'Alice', '#1f6f7e', ws1.ws);
    room.addHumanPlayer('P2', 'Bob', '#2f7a57', ws2.ws);
    room.startMatch(false);
    // Stop background tick timer so test stays deterministic
    room.elapsedSeconds = 30;
    const p1 = room.participants.get('P1')!;
    const p2 = room.participants.get('P2')!;
    p1.x = 0; p1.y = 0; p1.z = 22; p1.lastMoveAt = Date.now() - 1000;
    p2.x = 3; p2.y = 0; p2.z = 22; p2.lastMoveAt = Date.now() - 1000;

    // 1. Elevation hack rejected after airborne window
    const okHeight = room.handleMove('P1', 0, 50, 22, 0);
    assert.equal(okHeight, false);
    assert.equal(ws1.sent.some((m) => m.type === 'anticheat:correction' && m.reason === 'elevation_exceeded'), true);

    // 2. Chemistry AoE mist respects target dodge i-frames!
    const focusBefore = p2.focus;
    const shieldBefore = p2.shield;
    room.handleDodge('P2');
    const chemRes = room.handleAbilityCast('P1', 1, undefined, 'chemistry');
    assert.equal(chemRes.ok, true);
    assert.equal(p2.shield, shieldBefore, 'Dodge i-frames must block chemistry mist shield drain');
    assert.ok(p2.focus >= focusBefore, 'Dodge i-frames must block chemistry mist focus drain');

    // 3. Duel range check enforced even when defenderId is explicitly passed
    p2.x = 50; p2.z = 50;
    assert.equal(room.createServerDuel('P1', 'P2'), null, 'Out-of-range explicit defender must be rejected');

    // 4. Island map uses island recall stations (harbor at x=0, z=22)
    p2.teamId = p1.teamId;
    p2.status = 'eliminated';
    assert.equal(room.handleRecall('P1'), true, 'Island harbor station should allow teammate recall');

    // 5. Finalize idempotency prevents double XP payout
    const r1 = room.finalizeMatch(p1.teamId);
    const xpAfterFirst = pm.store.accounts['P1'].seasonXp;
    const r2 = room.finalizeMatch(p1.teamId);
    assert.deepEqual(r2, r1);
    assert.equal(pm.store.accounts['P1'].seasonXp, xpAfterFirst, 'Second finalizeMatch must NOT double-pay XP');
    room.dispose();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Linguistics duel randomizes answer position and chemistry rejects negative drops', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p2-duel-'));
  try {
    const pm = new PersistenceManager(tmpDir);
    const room = new AuthoritativeRoom('RTQ-TEST02', 'P1', false, 'solo', 'metropolis', pm, () => {});
    const ws1 = makeFakeWs();
    const ws2 = makeFakeWs();
    room.addHumanPlayer('P1', 'Alice', '#1f6f7e', ws1.ws);
    room.addHumanPlayer('P2', 'Bob', '#2f7a57', ws2.ws);
    room.startMatch(false);
    const p1 = room.participants.get('P1')!;
    const p2 = room.participants.get('P2')!;
    p1.x = 0; p1.z = 0; p2.x = 2; p2.z = 0;

    // Force a chemistry duel by stubbing Math.random temporarily or checking until seen
    let chemTested = false;
    const seenLingIndices = new Set<number>();
    for (let i = 0; i < 60 && (!chemTested || seenLingIndices.size < 2); i++) {
      // Clear cooldowns safely for unit check
      (room as unknown as { duelCooldowns: Map<string, number> }).duelCooldowns.clear();
      room.pendingDuels.clear();
      const d = room.createServerDuel('P1', 'P2');
      if (!d) continue;
      if (d.kind === 'chemistry' && !chemTested) {
        (d as unknown as { createdAt: number }).createdAt = Date.now() - 500;
        const bad = room.gradeServerDuel('P1', d.id, { baseDrops: -2, acidDrops: -4, catalyst: d.prompt.targetCatalyst });
        assert.equal(bad.correct, false, 'Negative chemistry drops must be rejected');
        chemTested = true;
      }
      if (d.kind === 'linguistics') {
        const expected = (d as unknown as { expectedNumeric: number }).expectedNumeric;
        seenLingIndices.add(expected);
      }
    }
    assert.equal(chemTested, true, 'Should have tested a chemistry duel');
    assert.ok(seenLingIndices.size >= 2, 'Linguistics correctIndex should be shuffled, not always 0');
    room.dispose();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

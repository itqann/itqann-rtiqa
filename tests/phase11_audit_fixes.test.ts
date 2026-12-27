import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { WebSocket } from 'ws';
import { AuthoritativeRoom } from '../server/matchRoomEngine';
import { createInitialStore, PersistenceManager } from '../server/persistence';
import { PostgresAdapter } from '../server/postgresAdapter';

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

test('Audit Fix 1: Off-lane driven vehicle does not snap back to road lane after driver exits', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p11-park-'));
  const pm = new PersistenceManager(tmpDir);
  const room = new AuthoritativeRoom('RTQ-P11A', 'P1', true, 'explore', 'metropolis', pm, () => {});
  try {
    const ws1 = makeFakeWs();
    const ws2 = makeFakeWs();
    room.addHumanPlayer('P1', 'Driver', '#1f6f7e', ws1.ws);
    room.addHumanPlayer('P2', 'Passenger', '#0ea5e9', ws2.ws);
    room.startMatch(false);

    const v2 = room.vehicles.get('v2')!;
    const p1 = room.participants.get('P1')!;
    const p2 = room.participants.get('P2')!;
    p1.x = v2.x + 1;
    p1.z = v2.z;
    p2.x = v2.x - 1;
    p2.z = v2.z;

    assert.equal(room.handleBoardVehicle('P1', 'v2').ok, true);
    assert.equal(room.handleBoardVehicle('P2', 'v2').ok, true);

    const offLaneX = v2.x + 6;
    const offLaneZ = v2.z + 6;
    p1.lastMoveAt = Date.now() - 500;
    assert.equal(room.handleMove('P1', offLaneX, 0, offLaneZ, 0.5), true);

    // Driver exits while passenger stays aboard -> tick must NOT snap vehicle or passenger back to laneOffset
    assert.equal(room.handleExitVehicle('P1').ok, true);
    const tickable = room as unknown as { tick: (dt: number) => void };
    tickable.tick(0.5);
    tickable.tick(0.5);

    assert.equal(Math.round(v2.x * 10) / 10, Math.round(offLaneX * 10) / 10);
    assert.equal(Math.round(v2.z * 10) / 10, Math.round(offLaneZ * 10) / 10);
    assert.ok(Math.hypot(p2.x - offLaneX, p2.z - offLaneZ) < 1.5, 'Remaining passenger stays at parked position');

    // Passenger also exits -> parked vehicle still remains where parked
    assert.equal(room.handleExitVehicle('P2').ok, true);
    tickable.tick(0.5);
    assert.equal(Math.round(v2.x * 10) / 10, Math.round(offLaneX * 10) / 10);
    assert.equal(Math.round(v2.z * 10) / 10, Math.round(offLaneZ * 10) / 10);
  } finally {
    room.dispose();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Audit Fix 2: Mid-ride passenger exit re-indexes seatIndex and seat offsets for remaining vehicle & sky-train riders', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p11-seat-'));
  const pm = new PersistenceManager(tmpDir);
  const room = new AuthoritativeRoom('RTQ-P11B', 'P1', true, 'explore', 'metropolis', pm, () => {});
  try {
    const ws1 = makeFakeWs();
    const ws2 = makeFakeWs();
    const ws3 = makeFakeWs();
    room.addHumanPlayer('P1', 'Driver', '#1f6f7e', ws1.ws);
    room.addHumanPlayer('P2', 'Pass1', '#0ea5e9', ws2.ws);
    room.addHumanPlayer('P3', 'Pass2', '#f59e0b', ws3.ws);
    room.startMatch(false);

    // Shuttle v1 has capacity 4
    const v1 = room.vehicles.get('v1')!;
    const p1 = room.participants.get('P1')!;
    const p2 = room.participants.get('P2')!;
    const p3 = room.participants.get('P3')!;
    p1.x = v1.x;
    p1.z = v1.z;
    p2.x = v1.x;
    p2.z = v1.z;
    p3.x = v1.x;
    p3.z = v1.z;

    assert.equal(room.handleBoardVehicle('P1', 'v1').seatIndex, 0);
    assert.equal(room.handleBoardVehicle('P2', 'v1').seatIndex, 1);
    assert.equal(room.handleBoardVehicle('P3', 'v1').seatIndex, 2);
    assert.equal(p3.seatIndex, 2);

    // First passenger P2 exits -> P3 must immediately shift cleanly to seatIndex 1
    assert.equal(room.handleExitVehicle('P2').ok, true);
    assert.equal(p2.seatIndex, null);
    assert.equal(p3.seatIndex, 1);

    // Sky-Train re-indexing when front passenger exits
    const train = room.skyTrain;
    p2.x = train.x;
    p2.z = train.z;
    assert.equal(room.handleExitVehicle('P3').ok, true);
    p3.x = train.x;
    p3.z = train.z;
    assert.equal(room.handleBoardVehicle('P2', 'sky-train').seatIndex, 0);
    assert.equal(room.handleBoardVehicle('P3', 'sky-train').seatIndex, 1);
    assert.equal(room.handleExitVehicle('P2').ok, true);
    assert.equal(p3.seatIndex, 0);
  } finally {
    room.dispose();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Audit Fix 3: Server evaluates 3D rig calibration authoritatively and rejects spoofed calibrated flags or unknown rigs', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p11-rig-'));
  const pm = new PersistenceManager(tmpDir);
  const room = new AuthoritativeRoom('RTQ-P11C', 'P1', true, 'explore', 'metropolis', pm, () => {});
  try {
    const ws1 = makeFakeWs();
    const ws2 = makeFakeWs();
    room.addHumanPlayer('P1', 'Cheater', '#1f6f7e', ws1.ws);
    room.addHumanPlayer('P2', 'Observer', '#0ea5e9', ws2.ws);
    room.startMatch(false);

    // Unknown rig rejected
    const unknown = room.handleRigCalibrated('P1', 'rig-does-not-exist', 50, true);
    assert.equal(unknown.ok, false);
    assert.equal(unknown.error, 'rig_not_found');

    // Out-of-tolerance value cannot spoof calibrated: true
    ws2.sent.length = 0;
    const spoofed = room.handleRigCalibrated('P1', 'rig-obs-telescope', 18, true);
    assert.equal(spoofed.ok, true);
    assert.equal(spoofed.calibrated, false);
    assert.equal(room.calibratedRigs['rig-obs-telescope'].calibrated, false);
    assert.equal(
      ws2.sent.some((m) => m.type === 'world:rig_state' && m.rigId === 'rig-obs-telescope' && m.calibrated === false),
      true,
    );

    // Valid target value (54 +- 3) sets calibrated: true even if client boolean was false
    ws2.sent.length = 0;
    const genuine = room.handleRigCalibrated('P1', 'rig-obs-telescope', 54, false);
    assert.equal(genuine.ok, true);
    assert.equal(genuine.calibrated, true);
    assert.equal(room.calibratedRigs['rig-obs-telescope'].calibrated, true);

    // Server-verified seeded challenge bypasses base targetVal check cleanly
    const seededServer = room.handleRigCalibrated('P1', 'rig-obs-telescope', 33, true, { serverVerified: true });
    assert.equal(seededServer.ok, true);
    assert.equal(seededServer.calibrated, true);
  } finally {
    room.dispose();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Audit Fix 4: PostgreSQL schema & adapter allow nullable account_id on learning_verification_logs (ON DELETE SET NULL)', async () => {
  const schemaSql = fs.readFileSync(path.resolve(process.cwd(), 'server/schema.sql'), 'utf8');
  assert.match(schemaSql, /learning_verification_logs[\s\S]*account_id VARCHAR\(16\) REFERENCES explorer_accounts\(id\) ON DELETE SET NULL/);
  assert.match(schemaSql, /ALTER TABLE learning_verification_logs ALTER COLUMN account_id DROP NOT NULL/);

  const calls: { text: string; params: unknown[] }[] = [];
  const adapter = new PostgresAdapter() as unknown as {
    pool: {
      connect: () => Promise<{ query: (t: string, p?: unknown[]) => Promise<{ rows: unknown[] }>; release: () => void }>;
    };
    connected: boolean;
    upsertSnapshotInTransaction: (s: ReturnType<typeof createInitialStore>) => Promise<void>;
  };
  adapter.connected = true;
  adapter.pool = {
    connect: async () => ({
      query: async (text: string, params: unknown[] = []) => {
        calls.push({ text, params });
        return { rows: [] };
      },
      release: () => {},
    }),
  };

  const store = createInitialStore();
  store.processedChallengeMap = { 'lch-isolated-1': Date.now() + 60_000 };
  await adapter.upsertSnapshotInTransaction(store);

  const lvInsert = calls.find((c) => c.text.includes('INSERT INTO learning_verification_logs'));
  assert.ok(lvInsert, 'Replay lock must persist even when accounts map is empty (account_id = NULL)');
  assert.equal(lvInsert.params[0], 'lch-isolated-1');
});

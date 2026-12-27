import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { WebSocket } from 'ws';
import { AuthoritativeRoom } from '../server/matchRoomEngine';
import { PersistenceManager } from '../server/persistence';
import { getNodesForDomain } from '../src/core/knowledgeTreeEngine';
import { getAllGrandAdventures, solveGrandAdventureStage, createInitialGrandAdventureProgress } from '../src/core/grandAdventuresEngine';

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

test('Shared Vehicles: concurrent driver/passenger boarding, capacity rejection, synchronized carry, and clean exit', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p10-veh-'));
  const pm = new PersistenceManager(tmpDir);
  const room = new AuthoritativeRoom('RTQ-P10V', 'P1', true, 'explore', 'metropolis', pm, () => {});
  try {
    const ws1 = makeFakeWs();
    const ws2 = makeFakeWs();
    const ws3 = makeFakeWs();
    room.addHumanPlayer('P1', 'Driver', '#1f6f7e', ws1.ws, { ageBracket: 'teen', rating: 1000 });
    room.addHumanPlayer('P2', 'Passenger', '#0ea5e9', ws2.ws, { ageBracket: 'teen', rating: 1000 });
    room.addHumanPlayer('P3', 'Third', '#f59e0b', ws3.ws, { ageBracket: 'teen', rating: 1000 });
    room.startMatch(false);

    // Position P1, P2, P3 next to eco-car v2 (capacity = 2)
    const snap = room.serializeFullSnapshot();
    const v2 = snap.vehicles.find((v) => v.id === 'v2')!;
    assert.ok(v2, 'eco-car v2 must exist on server');
    assert.equal(v2.capacity, 2);

    const p1 = room.participants.get('P1')!;
    const p2 = room.participants.get('P2')!;
    const p3 = room.participants.get('P3')!;
    p1.x = v2.x + 1.5;
    p1.z = v2.z;
    p2.x = v2.x - 1.5;
    p2.z = v2.z;
    p3.x = v2.x;
    p3.z = v2.z + 1.5;

    // P1 boards first => driver; P2 boards second => passenger seat 1; P3 rejected as full!
    const b1 = room.handleBoardVehicle('P1', 'v2');
    assert.equal(b1.ok, true);
    assert.equal(b1.role, 'driver');

    const b2 = room.handleBoardVehicle('P2', 'v2');
    assert.equal(b2.ok, true);
    assert.equal(b2.role, 'passenger');
    assert.equal(b2.seatIndex, 1);

    const b3 = room.handleBoardVehicle('P3', 'v2');
    assert.equal(b3.ok, false);
    assert.equal(b3.error, 'vehicle_full');

    // Moving driver P1 moves both vehicle and passenger P2 synchronously (at distinct seat offset)
    p1.lastMoveAt = Date.now() - 500;
    const okDrive = room.handleMove('P1', v2.x + 4.5, 0, v2.z + 1.2, 0.8);
    assert.equal(okDrive, true);
    assert.ok(Math.hypot(p2.x - (v2.x + 4.5), p2.z - (v2.z + 1.2)) < 2.0, 'Passenger must travel with driver');
    assert.ok(Math.hypot(p2.x - p1.x, p2.z - p1.z) > 0.1, 'Driver and passenger sit at distinct seat offsets');

    // Passenger spoofing handleMove must NOT detach them from vehicle XYZ
    const savedX = p2.x;
    const savedZ = p2.z;
    p2.lastMoveAt = Date.now() - 500;
    room.handleMove('P2', savedX + 20, 0, savedZ + 20, 1.5);
    assert.equal(p2.x, savedX);
    assert.equal(p2.z, savedZ);

    // Bike v4 (capacity = 1) rejects second rider
    const v4 = room.serializeVehicles().find((v) => v.id === 'v4')!;
    p3.x = v4.x;
    p3.z = v4.z;
    assert.equal(room.handleBoardVehicle('P3', 'v4').ok, true);
    assert.equal(room.handleExitVehicle('P2').ok, true);
    p2.x = v4.x;
    p2.z = v4.z;
    const bBike = room.handleBoardVehicle('P2', 'v4');
    assert.equal(bBike.ok, false);
    assert.equal(bBike.error, 'vehicle_full');

    // Sky-Train shared passenger boarding
    const train = room.serializeSkyTrain();
    p2.x = train.x + 1;
    p2.z = train.z;
    const bt = room.handleBoardVehicle('P2', 'sky-train');
    assert.equal(bt.ok, true);
    assert.equal(bt.role, 'passenger');
    assert.equal(room.serializeSkyTrain().passengerIds.includes('P2'), true);
    assert.ok(p2.y > 1.0, 'Sky-Train passenger must elevate onto train deck');
  } finally {
    room.dispose();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Shared Props, 3D Rigs, NPC Co-op Buffs + Cooldown, and Server Environment Snapshot', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p10-env-'));
  const pm = new PersistenceManager(tmpDir);
  const room = new AuthoritativeRoom('RTQ-P10E', 'P1', true, 'explore', 'metropolis', pm, () => {});
  try {
    const ws1 = makeFakeWs();
    const ws2 = makeFakeWs();
    room.addHumanPlayer('P1', 'Host', '#1f6f7e', ws1.ws);
    room.addHumanPlayer('P2', 'Peer', '#0ea5e9', ws2.ws);
    room.startMatch(false);

    const p1 = room.participants.get('P1')!;
    const p2 = room.participants.get('P2')!;
    p1.shield = 20;
    p1.focus = 60;
    p2.shield = 20;
    p2.focus = 60;
    p2.x = p1.x + 3;
    p2.z = p1.z;

    const propRes = room.handleToggleProp('P1', 'home-pendant-lamp');
    assert.equal(propRes.ok, true);
    assert.ok(ws2.sent.some((m) => m.type === 'world:prop_state' && m.propId === 'home-pendant-lamp'));

    const spoofRig = room.handleRigCalibrated('P1', 'rig-obs-telescope', 45, true);
    assert.equal(spoofRig.ok, true);
    assert.equal(spoofRig.calibrated, false);

    const rigRes = room.handleRigCalibrated('P1', 'rig-obs-telescope', 54, true);
    assert.equal(rigRes.ok, true);
    assert.equal(rigRes.calibrated, true);
    assert.ok(ws2.sent.some((m) => m.type === 'world:rig_state' && m.rigId === 'rig-obs-telescope' && m.calibrated === true));

    const npc1 = room.handleNpcInteract('P1', 'npc-1');
    assert.equal(npc1.ok, true);
    assert.equal(p1.shield, 32);
    assert.equal(p1.focus, 72);
    assert.equal(p2.shield, 30, 'Nearby teammate receives co-op NPC aura shield boost');
    assert.equal(p2.focus, 70, 'Nearby teammate receives co-op NPC aura focus boost');

    const npcCooldown = room.handleNpcInteract('P1', 'npc-1');
    assert.equal(npcCooldown.ok, false);
    assert.equal(npcCooldown.error, 'npc_cooldown');

    const snap = room.serializeFullSnapshot();
    assert.equal(typeof snap.weather, 'string');
    assert.equal(typeof snap.timeOfDay, 'number');
    assert.equal(snap.propStates['home-pendant-lamp'], propRes.open);
    assert.equal(snap.calibratedRigs['rig-obs-telescope'].calibrated, true);
  } finally {
    room.dispose();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Combat & Learning Integrity: Server-verified Knowledge Tree scales ability damage, and Rig enforcement blocks uncalibrated expedition stages', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p10-int-'));
  const pm = new PersistenceManager(tmpDir);
  const physicsNodes = getNodesForDomain('physics').slice(0, 3).map((n) => n.id);
  const room = new AuthoritativeRoom('RTQ-P10C', 'P1', true, 'solo', 'metropolis', pm, () => {});
  try {
    const ws1 = makeFakeWs();
    const ws2 = makeFakeWs();
    const wsTarget = makeFakeWs();
    room.addHumanPlayer('P1', 'Novice', '#1f6f7e', ws1.ws, { rating: 1000, verifiedKnowledgeNodeIds: [] });
    room.addHumanPlayer('P2', 'Master', '#0ea5e9', ws2.ws, { rating: 1000, verifiedKnowledgeNodeIds: physicsNodes });
    room.addHumanPlayer('P3', 'Dummy', '#f59e0b', wsTarget.ws, { rating: 1000 });
    room.startMatch(true);

    const p1 = room.participants.get('P1')!;
    const p2 = room.participants.get('P2')!;
    const target = room.participants.get('P3')!;
    p1.x = 0;
    p1.z = 0;
    p1.resonance = 'optics';
    p2.x = 2;
    p2.z = 0;
    p2.resonance = 'optics';
    target.x = 8;
    target.z = 0;
    target.resonance = 'optics';
    target.shield = 0;
    target.focus = 100;

    ws1.sent.length = 0;
    room.handleAbilityCast('P1', 1, 'P3', 'electricity');
    const ev1 = ws1.sent.find((m) => m.type === 'combat:event' && m.attackerId === 'P1') as { amount: number } | undefined;
    assert.ok(ev1, 'Novice attack must emit combat:event');

    target.shield = 0;
    target.focus = 100;
    ws2.sent.length = 0;
    room.handleAbilityCast('P2', 1, 'P3', 'electricity');
    const ev2 = ws2.sent.find((m) => m.type === 'combat:event' && m.attackerId === 'P2') as { amount: number } | undefined;
    assert.ok(ev2, 'Master attack must emit combat:event');
    assert.ok(
      ev2.amount > ev1.amount,
      `Verified Tier 3 Knowledge mastery (${ev2.amount}) must strictly exceed unverified (${ev1.amount})`,
    );
  } finally {
    room.dispose();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Grand Adventure rig gate check
  const adv = getAllGrandAdventures().find((a) => a.buildStages(101).some((s) => Boolean(s.requiredRigId)));
  assert.ok(adv, 'At least one Grand Adventure must require a 3D calibrated workbench');
  const stages = adv.buildStages(101);
  const rigStageIdx = stages.findIndex((s) => Boolean(s.requiredRigId));
  const rigStage = stages[rigStageIdx];
  // Build prerequisite completion for prior stages if rigStageIdx > 0
  let prog = createInitialGrandAdventureProgress();
  for (let i = 0; i < rigStageIdx; i++) {
    const s = stages[i];
    const r = solveGrandAdventureStage(adv.id, i, s.correctChoiceId, 101, prog, { enforceRigCheck: false });
    prog = r.nextProgress;
  }

  const blocked = solveGrandAdventureStage(adv.id, rigStageIdx, rigStage.correctChoiceId, 101, prog, {
    calibratedRigIds: [],
    enforceRigCheck: true,
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.missingRigId, rigStage.requiredRigId);

  const allowed = solveGrandAdventureStage(adv.id, rigStageIdx, rigStage.correctChoiceId, 101, prog, {
    calibratedRigIds: [rigStage.requiredRigId!],
    enforceRigCheck: true,
  });
  assert.equal(allowed.ok, true);
});

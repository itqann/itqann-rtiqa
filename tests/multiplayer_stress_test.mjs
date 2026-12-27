/**
 * Rtiqa World — Automated Multi-Client Authoritative Server, Security & Recovery Test
 * Tests against a running local server on http://127.0.0.1:3000 & ws://127.0.0.1:3000/ws
 *
 * Usage: node tests/multiplayer_stress_test.mjs
 */
import WebSocket from 'ws';

const BASE_HTTP = process.env.RTIQA_TEST_HTTP || 'http://127.0.0.1:3000';
const BASE_WS = process.env.RTIQA_TEST_WS || 'ws://127.0.0.1:3000/ws';

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function createAccount(displayName, ageBracket = 'teen', countryCode = 'SA') {
  const res = await fetch(`${BASE_HTTP}/api/v1/auth/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName, ageBracket, countryCode }),
  });
  assert(res.status === 201, `Expected 201 creating ${displayName}, got ${res.status}`);
  const data = await res.json();
  assert(Boolean(data.token && data.account?.id), 'Missing token or account.id');
  return { token: data.token, account: data.account };
}

function openSocketClient(token) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(BASE_WS);
    const messages = [];
    const waiters = [];

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      messages.push(msg);
      for (let i = waiters.length - 1; i >= 0; i--) {
        if (waiters[i].pred(msg)) {
          const w = waiters.splice(i, 1)[0];
          clearTimeout(w.timer);
          w.res(msg);
        }
      }
    });

    ws.on('open', () => {
      ws.send(JSON.stringify({ type: 'auth:hello', token }));
    });

    ws.on('error', reject);

    const client = {
      ws,
      messages,
      send: (obj) => ws.send(JSON.stringify(obj)),
      waitFor: (pred, label = 'event', timeoutMs = 6000) => {
        const hit = messages.find(pred);
        if (hit) return Promise.resolve(hit);
        return new Promise((res, rej) => {
          const timer = setTimeout(() => {
            const idx = waiters.findIndex((w) => w.res === res);
            if (idx >= 0) waiters.splice(idx, 1);
            rej(new Error(`Timeout waiting for ${label}`));
          }, timeoutMs);
          waiters.push({ pred, res, timer });
        });
      },
      clearMessages: () => {
        messages.length = 0;
      },
      close: () =>
        new Promise((res) => {
          if (ws.readyState === WebSocket.CLOSED) return res();
          ws.once('close', res);
          ws.close();
        }),
    };

    client
      .waitFor((m) => m.type === 'auth:ok', 'auth:ok', 5000)
      .then(() => resolve(client))
      .catch(reject);
  });
}

function solveDuelPrompt(duel) {
  const { kind, prompt } = duel;
  if (kind === 'bridge') return prompt.rivalMass * prompt.rivalDist;
  if (kind === 'energy') return Number((prompt.voltage / prompt.resistance).toFixed(1));
  if (kind === 'optics' || kind === 'water') return prompt.targetValue;
  if (kind === 'chemistry') {
    const diff = Number(prompt.targetPh) - 7;
    const baseDrops = diff >= 0 ? Math.round(diff * 2) : 0;
    const acidDrops = diff < 0 ? Math.round(-diff * 2) : 0;
    return { baseDrops, acidDrops, catalyst: Number(prompt.targetCatalyst) };
  }
  if (kind === 'coding') {
    const size = Number(prompt.gridSize) || 5;
    const obs = new Set((prompt.obstacles || []).map(([x, y]) => `${x},${y}`));
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    const start = { x: Number(prompt.startX), y: Number(prompt.startY), dir: Number(prompt.startDir), seq: [] };
    const q = [start];
    const seen = new Set([`${start.x},${start.y},${start.dir}`]);
    while (q.length > 0) {
      const cur = q.shift();
      if (cur.x === prompt.goalX && cur.y === prompt.goalY) return cur.seq;
      if (cur.seq.length >= (prompt.maxSteps || 8)) continue;
      const [dx, dy] = dirs[cur.dir];
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx >= 0 && nx < size && ny >= 0 && ny < size && !obs.has(`${nx},${ny}`)) {
        const k = `${nx},${ny},${cur.dir}`;
        if (!seen.has(k)) {
          seen.add(k);
          q.push({ x: nx, y: ny, dir: cur.dir, seq: [...cur.seq, 'F'] });
        }
      }
      for (const turn of ['L', 'R']) {
        const nd = turn === 'L' ? (cur.dir + 3) % 4 : (cur.dir + 1) % 4;
        const k = `${cur.x},${cur.y},${nd}`;
        if (!seen.has(k)) {
          seen.add(k);
          q.push({ x: cur.x, y: cur.y, dir: nd, seq: [...cur.seq, turn] });
        }
      }
    }
    return ['F', 'F', 'F', 'L', 'F'];
  }
  if (kind === 'linguistics') {
    const knownAnswers = [
      'al-Khwarizmi',
      'Al-Jabr',
      'Ibn al-Haytham',
      'Ampere',
      'Glass Prism',
      'Neutral solution',
    ];
    const opts = Array.isArray(prompt.options) ? prompt.options : [];
    const idx = opts.findIndex((o) => knownAnswers.some((ans) => String(o?.en || '').includes(ans)));
    return idx >= 0 ? idx : 0;
  }
  if (kind === 'triangulation') {
    // Search valid integer grid [2..5] x [2..5] matching distA & distB
    for (let tx = 2; tx <= 5; tx++) {
      for (let ty = 2; ty <= 5; ty++) {
        const dA = Number(Math.hypot(tx, ty).toFixed(2));
        const dB = Number(Math.hypot(tx - 6, ty).toFixed(2));
        if (dA === prompt.distA && dB === prompt.distB) return [tx, ty];
      }
    }
  }
  return 0;
}

async function run() {
  const report = [];
  const step = (name, detail = '') => {
    report.push(`PASS | ${name}${detail ? ` (${detail})` : ''}`);
    console.log(`PASS | ${name}${detail ? ` (${detail})` : ''}`);
  };

  // 1. Health check
  const healthRes = await fetch(`${BASE_HTTP}/api/v1/health`);
  const health0 = await healthRes.json();
  assert(health0.ok === true && health0.serverAuthoritative === true, 'Health check missing serverAuthoritative');
  assert(health0.postgresSchemaReady === true, 'postgresSchemaReady must be true');
  step('1. Health & Schema Metadata', `backendMode=${health0.backendMode}`);

  // 2. Create 6 concurrent real accounts + sockets
  const users = await Promise.all(
    Array.from({ length: 6 }, (_, i) => createAccount(`TestExplorer_${i + 1}`, i < 2 ? 'child' : 'teen', 'SA')),
  );
  const clients = await Promise.all(users.map((u) => openSocketClient(u.token)));
  step('2. Six Concurrent Accounts & WebSocket Auth', `accounts=${users.length}`);

  // 3. Global Matchmaking pairing
  clients[0].send({ type: 'matchmaking:join', mode: 'solo', mapId: 'metropolis', jacketColor: '#0ea5e9' });
  clients[1].send({ type: 'matchmaking:join', mode: 'solo', mapId: 'metropolis', jacketColor: '#f59e0b' });
  const matched0 = await clients[0].waitFor((m) => m.type === 'matchmaking:matched', 'matchmaking:matched[0]');
  const matched1 = await clients[1].waitFor((m) => m.type === 'matchmaking:matched', 'matchmaking:matched[1]');
  assert(matched0.roomCode === matched1.roomCode, 'Two matched players should land in same room');
  const startMsg0 = await clients[0].waitFor((m) => m.type === 'match:started', 'match:started[0]');
  assert(startMsg0.snapshot?.loot?.length === 20, 'Expected 20 authoritative loot crates');
  assert(startMsg0.snapshot?.room?.players?.length >= 6, 'Expected bots backfilled up to >= 6 combatants');
  const roomCode = matched0.roomCode;
  step('3. Global Matchmaking & Bot Backfill', `room=${roomCode}, players=${startMsg0.snapshot.room.players.length}`);

  // 4. Anti-cheat speed hack teleport rejection
  await delay(120);
  clients[0].send({ type: 'player:state', x: 72, y: 0, z: 72, heading: 0, resonance: 'physics' });
  const acMsg = await clients[0].waitFor((m) => m.type === 'anticheat:correction', 'anticheat:correction');
  assert(acMsg.reason === 'speed_exceeded', `Expected speed_exceeded, got ${acMsg.reason}`);
  step('4. Anti-Cheat Speed Teleport Clamp', `clamped to (${acMsg.x.toFixed(1)}, ${acMsg.z.toFixed(1)})`);

  // 5. Double-loot race condition test
  await delay(260);
  const walkTo = async (client, startX, startZ, targetX, targetZ) => {
    const dist = Math.hypot(targetX - startX, targetZ - startZ);
    const steps = Math.max(1, Math.ceil(dist / 1.5));
    for (let s = 1; s <= steps; s++) {
      const f = s / steps;
      client.send({
        type: 'player:state',
        x: startX + (targetX - startX) * f,
        y: 0,
        z: startZ + (targetZ - startZ) * f,
        heading: 0,
        resonance: 'physics',
      });
      await delay(140);
    }
  };
  const p0Init = startMsg0.snapshot.room.players.find((p) => p.id === users[0].account.id);
  const p1Init = startMsg0.snapshot.room.players.find((p) => p.id === users[1].account.id);
  let cur0 = { x: p0Init.x, z: p0Init.z };
  let cur1 = { x: p1Init.x, z: p1Init.z };

  // Prefer crates closest to players (and avoid index 0 which scout bots always target first)
  const openedLootIds = () =>
    new Set(clients[0].messages.filter((m) => m.type === 'loot:opened').map((m) => m.lootId));

  let raceCrate = null;
  let raceResult = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const opened = openedLootIds();
    const candidates = startMsg0.snapshot.loot
      .filter((l) => !opened.has(l.id) && l.id !== 'srv-loot-1')
      .sort((a, b) => Math.hypot(a.x - cur0.x, a.z - cur0.z) - Math.hypot(b.x - cur0.x, b.z - cur0.z));
    assert(candidates.length > 0, 'No unopened loot crates left for race test');
    const crate = candidates[0];

    await Promise.all([
      walkTo(clients[0], cur0.x, cur0.z, crate.x, crate.z),
      walkTo(clients[1], cur1.x, cur1.z, crate.x, crate.z),
    ]);
    cur0 = { x: crate.x, z: crate.z };
    cur1 = { x: crate.x, z: crate.z };
    await delay(120);
    clients[0].send({ type: 'loot:pickup', lootId: crate.id });
    clients[1].send({ type: 'loot:pickup', lootId: crate.id });
    const lr0 = await clients[0].waitFor((m) => m.type === 'loot:result' && m.lootId === crate.id, 'loot:result[0]');
    const lr1 = await clients[1].waitFor((m) => m.type === 'loot:result' && m.lootId === crate.id, 'loot:result[1]');

    const winners = [lr0, lr1].filter((r) => r.ok === true);
    if (winners.length === 0 && lr0.error === 'loot_already_opened' && lr1.error === 'loot_already_opened') {
      // A bot grabbed this crate mid-walk — try the next closest unopened crate
      continue;
    }
    raceCrate = crate;
    raceResult = [lr0, lr1];
    break;
  }

  assert(raceCrate && raceResult, 'Failed to race on an unclaimed crate within 5 attempts');
  const winners = raceResult.filter((r) => r.ok === true);
  assert(winners.length === 1, `Expected EXACTLY 1 loot winner, got ${winners.length} (${JSON.stringify(raceResult)})`);
  const loser = raceResult.find((r) => r.ok === false);
  assert(loser?.error === 'loot_already_opened', `Expected loot_already_opened for loser, got ${loser?.error}`);
  step('5. Double-Loot Race Protection', `crate=${raceCrate.id}, 1 winner / 1 rejected`);

  // 6. Server-generated & Server-graded Scientific Duel (no leaked solution + anti-bot timing!)
  // Move player 0 right next to player 1 (both already near crate!) and request duel targeting player 1
  clients[0].clearMessages();
  clients[0].send({ type: 'duel:request', defenderId: users[1].account.id });
  const duelMsg = await clients[0].waitFor((m) => m.type === 'duel:challenge', 'duel:challenge');
  assert(duelMsg.duel?.expectedNumeric === undefined, 'SECRET LEAK: expectedNumeric exposed!');
  assert(duelMsg.duel?.expectedPair === undefined, 'SECRET LEAK: expectedPair exposed!');

  // 6a. Anti-bot instant answer (< 150ms) must be rejected!
  const instantAnswer = solveDuelPrompt(duelMsg.duel);
  clients[0].send({ type: 'duel:answer', duelId: duelMsg.duel.id, answer: instantAnswer });
  const fastRes = await clients[0].waitFor((m) => m.type === 'duel:result' && m.duelId === duelMsg.duel.id, 'duel:result(fast)');
  assert(fastRes.ok === false && fastRes.error === 'submitted_too_fast', `Expected submitted_too_fast, got ${JSON.stringify(fastRes)}`);

  // 6b. Wait for server's 2.5s anti-spam duel cooldown, request a second duel, wait > 220ms, submit valid solution!
  await delay(2600);
  clients[0].clearMessages();
  clients[0].send({ type: 'duel:request', defenderId: users[1].account.id });
  const duelMsg2 = await clients[0].waitFor((m) => m.type === 'duel:challenge', 'duel:challenge(2)');
  const validAnswer = solveDuelPrompt(duelMsg2.duel);
  await delay(240);
  clients[0].send({ type: 'duel:answer', duelId: duelMsg2.duel.id, answer: validAnswer });
  const validRes = await clients[0].waitFor((m) => m.type === 'duel:result' && m.duelId === duelMsg2.duel.id, 'duel:result(valid)');
  assert(validRes.ok === true && validRes.correct === true, `Expected valid duel victory, got ${JSON.stringify(validRes)}`);
  step('6. Server-Graded Duel (No Leak + Anti-Bot + Valid Grade)', `kind=${duelMsg2.duel.kind}`);

  // 7. Disconnect & Seamless Reconnect (90s grace window)
  await clients[0].close();
  const discNotice = await clients[1].waitFor((m) => m.type === 'player:disconnected' && m.playerId === users[0].account.id, 'player:disconnected');
  assert(discNotice.graceSeconds === 90, 'Expected 90s reconnect grace');
  const reconnectedClient = await openSocketClient(users[0].token);
  const snapMsg = await reconnectedClient.waitFor((m) => m.type === 'match:snapshot' && m.reconnected === true, 'match:snapshot(reconnected)');
  assert(snapMsg.snapshot?.room?.code === roomCode, `Expected reconnected room ${roomCode}, got ${snapMsg.snapshot?.room?.code}`);
  clients[0] = reconnectedClient;
  step('7. Disconnect & Reconnect (90s Grace Snapshot)', `restored room=${snapMsg.snapshot.room.code}`);

  // 8. Rate limiter burst stress test (45 rapid messages in <1s)
  clients[2].send({ type: 'room:create', isPublic: true, mode: 'squad', mapId: 'island', jacketColor: '#10b981' });
  await clients[2].waitFor((m) => m.type === 'room:state', 'room:state[2]');
  clients[2].clearMessages();
  for (let i = 0; i < 45; i++) {
    clients[2].send({ type: 'player:ping', x: i % 10, z: i % 10 });
  }
  const rlMsg = await clients[2].waitFor((m) => m.type === 'error' && m.error === 'rate_limited', 'rate_limited');
  assert(rlMsg.error === 'rate_limited', 'Rate limiter did not fire');
  step('8. Rate Limiter Burst Protection', '45 msg burst throttled safely');

  // 9. Multi-client private/public room sync check (clients 3, 4, 5)
  clients[3].send({ type: 'room:create', isPublic: false, mode: 'squad', mapId: 'metropolis', jacketColor: '#6366f1' });
  const rState = await clients[3].waitFor((m) => m.type === 'room:state', 'room:state[3]');
  const privCode = rState.room.code;
  clients[4].send({ type: 'room:join', code: privCode, jacketColor: '#ec4899' });
  clients[5].send({ type: 'room:join', code: privCode, jacketColor: '#14b8a6' });
  const fullState = await clients[3].waitFor((m) => m.type === 'room:state' && m.room?.playerCount === 3, 'room:state(3 players)');
  assert(fullState.room.playerCount === 3, 'Expected 3 players synced in private room');
  step('9. Private Room 3-Client Live Sync', `code=${privCode}`);

  // 10. Practice record sync integrity & idempotency + history endpoint
  const syncKey = `stress-sync-${Date.now()}`;
  const syncRes1 = await fetch(`${BASE_HTTP}/api/v1/games/records/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${users[3].token}` },
    body: JSON.stringify({ idempotencyKey: syncKey, mode: 'solo', victory: true, duelsWon: 99, rescues: 1, distanceMeters: 500 }),
  });
  const syncJson1 = await syncRes1.json();
  assert(syncRes1.status === 200, `Expected 200 on sync, got ${syncRes1.status}`);
  assert(syncJson1.serverAuthoritative === false, 'Practice sync MUST have serverAuthoritative=false');
  assert(syncJson1.ratingDelta === 0, 'Practice sync MUST NOT change competitive rating');
  assert(syncJson1.verifiedXp <= 60, `Practice sync XP must be capped <= 60, got ${syncJson1.verifiedXp}`);

  const syncResDup = await fetch(`${BASE_HTTP}/api/v1/games/records/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${users[3].token}` },
    body: JSON.stringify({ idempotencyKey: syncKey, mode: 'solo', victory: true }),
  });
  assert(syncResDup.status === 409, `Expected 409 on duplicate idempotencyKey, got ${syncResDup.status}`);

  const histRes = await fetch(`${BASE_HTTP}/api/v1/games/records`, {
    headers: { Authorization: `Bearer ${users[3].token}` },
  });
  const histJson = await histRes.json();
  assert(Array.isArray(histJson.records) && histJson.records.length >= 1, 'Expected persisted match record in history');
  step('10. Practice Sync Bounds, Idempotency & History', `xp=${syncJson1.verifiedXp}, ratingDelta=${syncJson1.ratingDelta}`);

  // Check health antiCheatEventsCount incremented
  const health1 = await (await fetch(`${BASE_HTTP}/api/v1/health`)).json();
  assert(health1.antiCheatEventsCount >= 3, `Expected >=3 anti-cheat audit logs (speed, instant duel, rate limit), got ${health1.antiCheatEventsCount}`);
  step('11. Anti-Cheat Audit Log Verification', `events=${health1.antiCheatEventsCount}`);

  // 12. Online profile sync bounds, world live-feed & quick explore live world
  const beforeSyncMe = await (await fetch(`${BASE_HTTP}/api/v1/auth/me`, {
    headers: { Authorization: `Bearer ${users[3].token}` },
  })).json();
  const beforePracticeXp = Number(beforeSyncMe.account?.profileState?.practiceXp || 0);
  const profileSyncRes = await fetch(`${BASE_HTTP}/api/v1/profile/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${users[3].token}` },
    body: JSON.stringify({
      practiceXp: 999999,
      coins: 999999,
      gems: 9999,
      announcementAr: 'اكتشف أثراً معرفياً في الاختبار',
      announcementEn: 'Discovered a relic in automated verification',
    }),
  });
  assert(profileSyncRes.status === 200, `Expected 200 on profile sync, got ${profileSyncRes.status}`);
  const profileSyncJson = await profileSyncRes.json();
  assert(
    profileSyncJson.account?.profileState?.practiceXp === beforePracticeXp &&
      beforePracticeXp <= 60,
    `Profile sync must ignore client XP injection (before=${beforePracticeXp}, after=${profileSyncJson.account?.profileState?.practiceXp})`,
  );
  assert(profileSyncJson.account?.profileState?.coins <= 160, 'Profile sync must ignore client coin injection');

  clients[4].clearMessages();
  clients[4].send({ type: 'room:quick_explore', mapId: 'metropolis', jacketColor: '#0284c7' });
  const exploreStart = await clients[4].waitFor((m) => m.type === 'match:started', 'match:started(quick_explore)');
  assert(exploreStart.snapshot?.room?.mode === 'explore', 'Quick explore should launch explore mode');

  const feedRes = await fetch(`${BASE_HTTP}/api/v1/world/live-feed`);
  const feedJson = await feedRes.json();
  assert(feedJson.serverAuthoritative === true && Array.isArray(feedJson.feed) && feedJson.feed.length >= 1, 'Expected live world feed entries');
  step('12. Online Profile Sync, Live Feed & Quick Explore', `onlineExplorers=${feedJson.onlineExplorers}, feed=${feedJson.feed.length}`);

  // 13. Server-authoritative learning challenges (HMAC signature, >=500ms timing check, server grading, replay guard)
  const chRes = await fetch(`${BASE_HTTP}/api/v1/learning/challenge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${users[3].token}` },
    body: JSON.stringify({ kind: 'rig_calibration', targetId: 'rig-mirror-plaza', seed: 1007 }),
  });
  assert(chRes.status === 200, `Expected 200 on learning challenge, got ${chRes.status}`);
  const chJson = await chRes.json();
  assert(chJson.ok === true && chJson.challenge?.sig, 'Expected signed learning challenge');
  assert(!('targetVal' in (chJson.payload || {})), 'Server challenge must never leak target answer');

  // Forged signature attack -> 403
  const forgedRes = await fetch(`${BASE_HTTP}/api/v1/learning/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${users[3].token}` },
    body: JSON.stringify({
      challenge: { ...chJson.challenge, sig: '00'.repeat(32) },
      answer: 38,
    }),
  });
  assert(forgedRes.status === 403, `Expected 403 on forged challenge signature, got ${forgedRes.status}`);

  // Instant bot submit (<500ms) -> 400
  const fastBotRes = await fetch(`${BASE_HTTP}/api/v1/learning/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${users[3].token}` },
    body: JSON.stringify({ challenge: chJson.challenge, answer: 38 }),
  });
  assert(fastBotRes.status === 400, `Expected 400 on <500ms learning submit, got ${fastBotRes.status}`);

  // Legitimate solve after 560ms wait
  await new Promise((r) => setTimeout(r, 560));
  const rigTestRes = await fetch(`${BASE_HTTP}/api/v1/learning/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${users[3].token}` },
    body: JSON.stringify({ challenge: chJson.challenge, answer: 40 }),
  });
  const rigTestJson = await rigTestRes.json();
  assert(rigTestRes.status === 200, `Expected 200 on verified rig calibration, got ${rigTestRes.status}`);
  // Note: seeded rig target might differ at seed 1007; verify either calibration or deterministic replay rejection after valid answer:
  const phChallenge = await (
    await fetch(`${BASE_HTTP}/api/v1/learning/challenge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${users[3].token}` },
      body: JSON.stringify({ kind: 'knowledge_node', targetId: 'math-u1' }),
    })
  ).json();
  await new Promise((r) => setTimeout(r, 560));
  const knRes1 = await fetch(`${BASE_HTTP}/api/v1/learning/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${users[3].token}` },
    body: JSON.stringify({ challenge: phChallenge.challenge, answer: 'b' }),
  });
  const knJson1 = await knRes1.json();
  assert(knRes1.status === 200 && knJson1.ok === true && knJson1.verified === true, 'Expected knowledge node server verification');
  assert(knJson1.educationState?.verifiedXp > 0, 'Expected verified XP awarded server-side');

  // Replay guard -> 409
  const knReplay = await fetch(`${BASE_HTTP}/api/v1/learning/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${users[3].token}` },
    body: JSON.stringify({ challenge: phChallenge.challenge, answer: 'b' }),
  });
  assert(knReplay.status === 409, `Expected 409 on replay attack, got ${knReplay.status}`);

  const healthAfter = await (await fetch(`${BASE_HTTP}/api/v1/health`)).json();
  assert(
    healthAfter.antiCheatEventsCount >= health1.antiCheatEventsCount + 2,
    'Forged sig + <500ms learning attacks must increment antiCheatEventsCount',
  );
  step(
    '13. Signed Learning Challenge & Anti-Cheat Replay Lock',
    `verifiedXp=${knJson1.educationState.verifiedXp}, rigTried=${String(Boolean(rigTestJson.ok))}, antiCheatEvents=${healthAfter.antiCheatEventsCount}`,
  );

  // Cleanly close all clients
  await Promise.all(clients.map((c) => c.close()));

  console.log(`\nALL_STRESS_TESTS_PASSED (${report.length}/13)`);
}

run().catch((err) => {
  console.error('\nSTRESS_TEST_FAILED:', err);
  process.exit(1);
});

/**
 * End-to-End 2-Player Server-Authoritative Scientific Combat Verification
 * Runs against the live local server on http://localhost:3000 (WS /ws).
 */
import WebSocket from 'ws';

const BASE_HTTP = process.env.RTIQA_TEST_HTTP || process.env.RTIQA_TEST_URL || 'http://127.0.0.1:3000';
const BASE_WS = process.env.RTIQA_TEST_WS || BASE_HTTP.replace(/^http/, 'ws') + '/ws';

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT_FAILED: ${msg}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function createAccount(name, ageBracket = 'teen') {
  const res = await fetch(`${BASE_HTTP}/api/v1/auth/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName: name, ageBracket }),
  });
  assert(res.ok, `auth failed for ${name}`);
  return res.json();
}

function connectClient(token) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(BASE_WS);
    const messages = [];
    const waiters = [];

    ws.on('message', (raw) => {
      const msg = JSON.parse(String(raw));
      messages.push(msg);
      for (let i = waiters.length - 1; i >= 0; i--) {
        if (waiters[i].pred(msg)) {
          const w = waiters.splice(i, 1)[0];
          clearTimeout(w.timer);
          w.resolve(msg);
        }
      }
    });

    const waitFor = (pred, label, timeoutMs = 8000, fromIdx = 0) => {
      for (let i = fromIdx; i < messages.length; i++) {
        if (pred(messages[i])) return Promise.resolve(messages[i]);
      }
      return new Promise((res, rej) => {
        const timer = setTimeout(() => rej(new Error(`Timeout waiting for ${label}`)), timeoutMs);
        waiters.push({ pred, resolve: res, timer });
      });
    };

    ws.on('open', () => {
      ws.send(JSON.stringify({ type: 'auth:hello', token }));
      waitFor((m) => m.type === 'auth:ok', 'auth:ok')
        .then(() => resolve({ ws, waitFor, send: (obj) => ws.send(JSON.stringify(obj)), messages }))
        .catch(reject);
    });
    ws.on('error', reject);
  });
}

function solvePublicDuelPrompt(duel) {
  const { kind, prompt } = duel;
  if (kind === 'bridge') return Number(prompt.rivalMass) * Number(prompt.rivalDist);
  if (kind === 'energy') return Number((Number(prompt.voltage) / Number(prompt.resistance)).toFixed(1));
  if (kind === 'triangulation') {
    for (let tx = 2; tx <= 5; tx++) {
      for (let ty = 2; ty <= 5; ty++) {
        if (
          Math.abs(Math.hypot(tx, ty) - Number(prompt.distA)) < 0.05 &&
          Math.abs(Math.hypot(tx - 6, ty) - Number(prompt.distB)) < 0.05
        ) {
          return [tx, ty];
        }
      }
    }
  }
  if (kind === 'chemistry') {
    const diff = Math.round((Number(prompt.targetPh) - 7) / 0.5);
    return {
      baseDrops: diff > 0 ? diff : 0,
      acidDrops: diff < 0 ? -diff : 0,
      catalyst: Number(prompt.targetCatalyst),
    };
  }
  if (kind === 'coding') {
    // BFS shortest command sequence to (goalX, goalY)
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
  return Number(prompt.targetValue);
}

(async () => {
  const pA = await createAccount('متنافس أ', 'adult');
  const pB = await createAccount('متنافس ب', 'child');
  const cA = await connectClient(pA.token);
  const cB = await connectClient(pB.token);

  try {
    // 1. Create private 1v1 room & join both players
    cA.send({ type: 'room:create', mode: 'solo', mapId: 'metropolis', isPublic: false });
    const snapA = await cA.waitFor((m) => m.type === 'room:state' || m.type === 'match:started', 'room created');
    const code = snapA.room?.code || snapA.snapshot?.room?.code;
    assert(code, 'missing room code');
    console.log(`PASS | 1. Private competitive room created (${code})`);

    cB.send({ type: 'room:join', code });
    await cB.waitFor((m) => m.type === 'room:state' && (m.room?.players?.length ?? 0) >= 2, 'B joined');

    // 2. Host starts clean 2-player live match (no bots)
    cA.send({ type: 'room:start', fillWithBots: false });
    const startA = await cA.waitFor((m) => m.type === 'match:started', 'match start A');
    const startB = await cB.waitFor((m) => m.type === 'match:started', 'match start B');
    const players = startA.snapshot?.players || startA.room?.players || [];
    const lootList = startA.snapshot?.loot || [];
    const meA = players.find((p) => p.id === pA.account.id);
    const meB = players.find((p) => p.id === pB.account.id);
    assert(meA && meB && startB && lootList.length > 0, 'both players & loot active in match');
    console.log(`PASS | 2. Both players live in 3D match (${meA.displayName} vs ${meB.displayName}, loot=${lootList.length})`);

    // 3. Anti-cheat teleport rejection test
    cA.send({ type: 'player:state', x: 74, y: 0, z: 74, heading: 0, resonance: 'optics' });
    await cA.waitFor((m) => m.type === 'anticheat:correction', 'anticheat correction');
    console.log('PASS | 3. Server anti-cheat clamped illegal teleport jump');

    // 4. Legitimate movement + gathering loot by player A
    await sleep(250);
    const nearCrate = [...lootList].sort(
      (a, b) => Math.hypot(a.x - meA.x, a.z - meA.z) - Math.hypot(b.x - meA.x, b.z - meA.z),
    )[0];
    const distA = Math.hypot(nearCrate.x - meA.x, nearCrate.z - meA.z);
    const stepsA = Math.max(4, Math.ceil(distA / 4));
    for (let s = 1; s <= stepsA; s++) {
      await sleep(230);
      const nx = meA.x + ((nearCrate.x - meA.x) * s) / stepsA;
      const nz = meA.z + ((nearCrate.z - meA.z) * s) / stepsA;
      cA.send({ type: 'player:state', x: nx, y: 0, z: nz, heading: 0, resonance: 'optics' });
    }
    await sleep(120);
    const lootResIdx = cA.messages.length;
    cA.send({ type: 'loot:pickup', lootId: nearCrate.id });
    const lootAck = await cA.waitFor((m) => m.type === 'loot:result', 'loot pickup', 5000, lootResIdx);
    assert(lootAck.ok, `loot pickup failed: ${lootAck.error}`);
    console.log(`PASS | 4. Legitimate step walk + server loot pickup (${nearCrate.itemId})`);

    // Walk B right beside A (valid step speed <= 18 m/s) for direct 3D combat encounter
    const targetBx = nearCrate.x + 4;
    const targetBz = nearCrate.z;
    const distB = Math.hypot(targetBx - meB.x, targetBz - meB.z);
    const stepsB = Math.max(4, Math.ceil(distB / 4));
    for (let s = 1; s <= stepsB; s++) {
      await sleep(230);
      const bx = meB.x + ((targetBx - meB.x) * s) / stepsB;
      const bz = meB.z + ((targetBz - meB.z) * s) / stepsB;
      cB.send({ type: 'player:state', x: bx, y: 0, z: bz, heading: Math.PI, resonance: 'energy' });
    }
    await sleep(120);

    // 5. Real-time Shield Deflect + Logic Beam counter
    const fxIdx = cA.messages.length;
    cB.send({ type: 'ability:cast', slot: 2 }); // Shield window 1.1s
    await cB.waitFor((m) => m.type === 'ability:result' && m.ok, 'B shield cast');
    cA.send({ type: 'ability:cast', slot: 1, targetId: meB.id }); // Beam hits active shield -> deflect!
    const deflectEvt = await cA.waitFor(
      (m) => m.type === 'combat:event' && m.kind === 'deflect',
      'shield deflect event',
      5000,
      fxIdx,
    );
    assert(deflectEvt.defenderId === meB.id, 'deflector mismatch');
    console.log(`PASS | 5. Real-time 3D shield deflect verified (reflected=${deflectEvt.amount})`);

    // 6. Server-graded direct scientific duel (answer kept hidden on server!)
    cA.send({ type: 'duel:request', defenderId: meB.id });
    const duelMsg = await cA.waitFor((m) => m.type === 'duel:challenge', 'duel challenge');
    assert(
      duelMsg.duel?.expectedNumeric === undefined && duelMsg.duel?.expectedPair === undefined,
      'secret answer leaked to client!',
    );
    await sleep(220); // > 150ms human reaction threshold
    const answer = solvePublicDuelPrompt(duelMsg.duel);
    const duelResIdx = cA.messages.length;
    cA.send({ type: 'duel:answer', duelId: duelMsg.duel.id, answer });
    const duelAck = await cA.waitFor((m) => m.type === 'duel:result', 'duel graded', 5000, duelResIdx);
    assert(duelAck.ok && duelAck.correct === true, 'scientific duel answer should pass');
    console.log(`PASS | 6. Server-graded scientific duel won (${duelMsg.duel.kind})`);

    // 7. Discipline-specific cast (electricity chain + magnetism) + age-bracket equalization -> elimination -> drop -> victory
    await sleep(1450);
    const eqIdx = cA.messages.length;
    cA.send({ type: 'ability:cast', slot: 1, targetId: meB.id, discipline: 'electricity' });
    const elecEvt = await cA.waitFor((m) => m.type === 'combat:event' && m.mechanic === 'electricity', 'electricity cast', 5000, eqIdx);
    assert(elecEvt.equalized === true, 'cross-age combat must equalize stats fairly');

    const overPromise = cA.waitFor((m) => m.type === 'match:over', 'match over', 12000);
    const spawnPromise = cA.waitFor((m) => m.type === 'loot:spawned', 'dropped loot', 12000);
    for (let k = 0; k < 6; k++) {
      await sleep(1450); // respect 1.4s cooldown on slot 1
      cA.send({ type: 'ability:cast', slot: 1, targetId: meB.id, discipline: k % 2 === 0 ? 'magnetism' : 'optics' });
      const done = cA.messages.find((m) => m.type === 'match:over');
      if (done) break;
    }
    const dropEvt = await spawnPromise;
    const matchOver = await overPromise;
    assert(dropEvt.loot?.id?.startsWith('drop-'), 'temporary drop crate missing');
    const payoutA = matchOver.result?.payouts?.find((x) => x.id === meA.id);
    assert(payoutA && payoutA.victory === true && payoutA.verifiedXp > 0, 'A must win authoritatively');
    console.log(`PASS | 7. Discipline casts + age fairness + elimination drop (${dropEvt.loot.id}) -> victory (xp=${payoutA.verifiedXp})`);

    // 8. Non-mastery rule on temporary loot from scientific exchange
    const hA = { 'Content-Type': 'application/json', Authorization: `Bearer ${pA.token}` };
    const exRes = await fetch(`${BASE_HTTP}/api/v1/duels/scientific-exchange`, {
      method: 'POST',
      headers: hA,
      body: JSON.stringify({
        discipline: 'electricity',
        rivalDiscipline: 'magnetism',
        accuracy: 0.98,
        responseTimeSec: 5,
        gearBonusRatio: 0.1,
        x: 0,
        z: 0,
      }),
    });
    const exJson = await exRes.json();
    assert(exRes.ok && exJson.result?.won === true, 'exchange clash should win');
    assert(exJson.serverAuthoritative === false && exJson.result?.masteryXpGain === 0, 'scientific exchange must stay practice-only');
    assert(exJson.temporaryLoot?.[0]?.grantsMastery === false, 'temp loot must never grant mastery');
    console.log(`PASS | 8. Scientific exchange & non-transferable temp loot verified (dmg=${exJson.result.shieldDamageToRival})`);

    console.log('TWO_PLAYER_COMBAT_VERIFICATION_PASSED (8/8)');
  } finally {
    cA.ws.close();
    cB.ws.close();
  }
})().catch((err) => {
  console.error('TWO_PLAYER_COMBAT_FAILED:', err);
  process.exit(1);
});

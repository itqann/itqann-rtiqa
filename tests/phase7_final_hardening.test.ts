import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInitialStore, PersistenceManager } from '../server/persistence';
import { PostgresAdapter, type PgClientLike, type PgPoolLike } from '../server/postgresAdapter';

test('Phase 7: PersistenceManager.isReady reflects storageHealthy accurately', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p7-ready-'));
  try {
    const pm = new PersistenceManager(dir);
    assert.deepEqual(await pm.isReady(), { ok: true, postgresOk: null });
    pm.storageHealthy = false;
    assert.deepEqual(await pm.isReady(), { ok: false, postgresOk: null });
    await pm.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Phase 7: PostgresAdapter serializes with advisory lock, reconciles deletions, casts anti_cheat params, and handles ping errors', async () => {
  const queries: string[] = [];
  const fakeClient: PgClientLike = {
    async query(text: string) {
      queries.push(text);
      return { rows: [] };
    },
    release() {},
  };
  const fakePool: PgPoolLike = {
    async query(text: string) {
      if (text === 'SELECT 1') return { rows: [{ '?column?': 1 }] };
      return { rows: [] };
    },
    async connect() {
      return fakeClient;
    },
    async end() {},
  };

  const adapter = new PostgresAdapter(fakePool);
  assert.equal(await adapter.ping(), true);

  const store = createInitialStore();
  store.accounts['EX-A'] = {
    id: 'EX-A',
    tokenHash: '',
    displayName: 'Alpha',
    countryCode: 'SA',
    ageBracket: 'child',
    safeMode: true,
    rating: 1000,
    seasonXp: 10,
    wins: 0,
    matches: 1,
    duelsWon: 0,
    rescues: 0,
    clubId: null,
    friends: [],
    incomingFriendRequests: [],
    outgoingFriendRequests: [],
    blockedIds: [],
    registeredTournaments: [],
    completedDailyIds: [],
    createdAt: Date.now(),
    lastSeenAt: Date.now(),
  };
  store.antiCheatEvents.push({ accountId: 'EX-A', type: 'speed_clamp', detail: 'test', at: Date.now() });

  await adapter.upsertSnapshotInTransaction(store);
  const joined = queries.join('\n');
  assert.match(joined, /pg_advisory_xact_lock/);
  assert.match(joined, /DELETE FROM friendships/);
  assert.match(joined, /DELETE FROM friend_requests/);
  assert.match(joined, /DELETE FROM blocked_users/);
  assert.match(joined, /DELETE FROM club_members/);
  assert.match(joined, /DELETE FROM tournament_registrations/);
  assert.match(joined, /DELETE FROM processed_sync_keys WHERE expires_at < NOW\(\)/);
  assert.match(joined, /DELETE FROM learning_verification_logs WHERE expires_at IS NOT NULL AND expires_at < NOW\(\)/);
  assert.match(joined, /\$1::varchar, \$2::varchar, \$3::varchar/);

  const failingPool: PgPoolLike = {
    async query() {
      throw new Error('connection lost');
    },
    async connect() {
      return fakeClient;
    },
    async end() {},
  };
  const downAdapter = new PostgresAdapter(failingPool);
  assert.equal(await downAdapter.ping(), false);
});

test('Phase 7: Compact JSON flush survives reload without losing progress', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p7-compact-'));
  try {
    const pm1 = new PersistenceManager(dir);
    pm1.store.accounts['EX-CP1'] = {
      id: 'EX-CP1',
      tokenHash: '',
      displayName: 'CompactHero',
      countryCode: 'AE',
      ageBracket: 'teen',
      safeMode: true,
      rating: 1125,
      seasonXp: 340,
      wins: 2,
      matches: 3,
      duelsWon: 2,
      rescues: 1,
      clubId: null,
      friends: [],
      incomingFriendRequests: [],
      outgoingFriendRequests: [],
      blockedIds: [],
      registeredTournaments: [],
      completedDailyIds: [],
      createdAt: Date.now(),
      lastSeenAt: Date.now(),
    };
    pm1.flushNow();
    const raw = fs.readFileSync(path.join(dir, 'rtiqa-store.json'), 'utf8');
    assert.ok(!raw.includes('\n  '), 'Expected compact single-line JSON serialization');
    await pm1.close();

    const pm2 = new PersistenceManager(dir);
    assert.equal(pm2.store.accounts['EX-CP1']?.rating, 1125);
    assert.equal(pm2.store.accounts['EX-CP1']?.seasonXp, 340);
    await pm2.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

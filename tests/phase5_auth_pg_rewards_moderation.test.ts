import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  normalizeHandle,
  hashPassword,
  verifyPassword,
  PersistenceManager,
  type PersistedStore,
} from '../server/persistence';
import { PostgresAdapter, type PgClientLike, type PgPoolLike } from '../server/postgresAdapter';

function buildFixtureStore(): PersistedStore {
  const now = Date.now();
  const future = now + 3_600_000;
  return {
    schemaVersion: 3,
    seasonNumber: 1,
    seasonNameAr: 'الموسم الأول',
    seasonNameEn: 'Season 1',
    accounts: {
      'acc-1': {
        id: 'acc-1',
        tokenHash: 'hash-1',
        handle: 'nova_student',
        passwordHash: hashPassword('StrongPass!2026'),
        isPermanent: true,
        moderationFlagged: false,
        chatMutedUntil: null,
        displayName: 'Nova',
        countryCode: 'SA',
        ageBracket: 'child',
        safeMode: true,
        rating: 1120,
        seasonXp: 450,
        wins: 3,
        matches: 5,
        duelsWon: 4,
        rescues: 1,
        clubId: 'club-1',
        friends: ['acc-2'],
        incomingFriendRequests: [],
        outgoingFriendRequests: [],
        blockedIds: ['acc-3'],
        registeredTournaments: ['t-1'],
        completedDailyIds: [],
        profileState: {
          practiceXp: 200,
          coins: 350,
          gems: 15,
          appearance: { jacketColor: '#0284c7' },
          homeState: { syncedInventoryIds: ['lab-coat-blue'] },
          educationState: {
            completedRigs: ['rig-optics-1'],
            grandAdventureProgress: {
              completedStageKeys: ['adv-1:0'],
              completedAdventureIds: ['adv-1'],
              discoveredSecrets: ['sec-1'],
              unlockedHiddenLabs: ['lab-hidden-1'],
            },
            knowledgeNodeIds: ['node-light'],
            rareTools: ['prism-core'],
            verifiedXp: 180,
            updatedAt: now,
          },
          updatedAt: now,
        },
        createdAt: now - 10_000,
        lastSeenAt: now,
      },
      'acc-2': {
        id: 'acc-2',
        tokenHash: 'hash-2',
        displayName: 'Tariq',
        countryCode: 'AE',
        ageBracket: 'teen',
        safeMode: true,
        rating: 1050,
        seasonXp: 100,
        wins: 1,
        matches: 2,
        duelsWon: 1,
        rescues: 0,
        clubId: 'club-1',
        friends: ['acc-1'],
        incomingFriendRequests: [],
        outgoingFriendRequests: ['acc-3'],
        blockedIds: [],
        registeredTournaments: [],
        completedDailyIds: [],
        createdAt: now - 8_000,
        lastSeenAt: now,
      },
      'acc-3': {
        id: 'acc-3',
        tokenHash: 'hash-3',
        displayName: 'Samir',
        countryCode: 'EG',
        ageBracket: 'adult',
        safeMode: false,
        moderationFlagged: true,
        chatMutedUntil: future,
        rating: 980,
        seasonXp: 20,
        wins: 0,
        matches: 1,
        duelsWon: 0,
        rescues: 0,
        clubId: null,
        friends: [],
        incomingFriendRequests: ['acc-2'],
        outgoingFriendRequests: [],
        blockedIds: [],
        registeredTournaments: [],
        completedDailyIds: [],
        createdAt: now - 5_000,
        lastSeenAt: now,
      },
    },
    clubs: {
      'club-1': {
        id: 'club-1',
        name: 'Photon Lab',
        tag: 'PHOT',
        description: 'Optics explorers',
        members: ['acc-1', 'acc-2'],
        totalRating: 2170,
        createdAt: now - 9_000,
      },
    },
    tournaments: [
      {
        id: 't-1',
        titleAr: 'بطولة البصريات',
        titleEn: 'Optics Cup',
        mode: 'solo',
        mapId: 'metropolis',
        startsAt: '2026-12-30T16:00:00Z',
        prizeBadgeAr: 'وسام الضوء',
        prizeBadgeEn: 'Photon Badge',
        maxParticipants: 32,
        participants: ['acc-1'],
        status: 'open',
      },
    ],
    matchRecords: [
      {
        id: 'mr-1',
        idempotencyKey: 'key-mr-1',
        accountId: 'acc-1',
        roomCode: 'ABCD',
        mode: 'solo',
        mapId: 'metropolis',
        victory: true,
        placement: 1,
        duelsWon: 2,
        rescues: 1,
        countersTriggered: 3,
        verifiedXp: 120,
        ratingDelta: 24,
        serverAuthoritative: true,
        createdAt: now,
      },
    ],
    processedSyncKeys: ['sync-1'],
    processedLearningChallengeIds: [],
    processedSyncKeyMap: { 'sync-1': future },
    processedChallengeMap: {},
    antiCheatEvents: [],
    worldFeed: [
      {
        id: 'wf-1',
        kind: 'match',
        actorName: 'Nova',
        textAr: 'فازت نوفا في جولة علمية',
        textEn: 'Nova won a science round',
        at: now,
      },
    ],
    globalEvents: [
      {
        id: 'ge-1',
        titleAr: 'طاقة المدينة',
        titleEn: 'City Power',
        descAr: 'وصف',
        descEn: 'Desc',
        goal: 100,
        progress: 40,
        rewardCoins: 50,
        rewardXp: 80,
        contributors: { 'acc-1': 40 },
      },
    ],
    cityIncidents: [
      {
        id: 'ci-1',
        titleAr: 'مضخة المياه',
        titleEn: 'Water Pump',
        descAr: 'وصف',
        descEn: 'Desc',
        districtAr: 'الميناء',
        districtEn: 'Harbor',
        x: 12,
        z: -8,
        colorHex: '#0ea5e9',
        goal: 50,
        progress: 20,
        solutions: [{ id: 's1', ar: 'معايرة', en: 'Calibrate', pts: 20 }],
        contributors: { 'acc-1': 20 },
      },
    ],
    arenaRobots: [
      {
        id: 'bot-1',
        ownerName: 'Nova',
        countryCode: 'SA',
        robotName: 'Volt-X',
        level: 4,
        int: 16,
        agi: 14,
        coop: 12,
        behavior: 'balanced',
        policy: { defendThreshold: 0.4, coopWeight: 0.5, aggression: 0.6 },
        rating: 1180,
        wins: 6,
        isSeed: false,
      },
    ],
    sessions: {
      'tok-hash-1': {
        tokenHash: 'tok-hash-1',
        accountId: 'acc-1',
        deviceLabel: 'browser',
        createdAt: now - 1000,
        lastSeenAt: now,
        expiresAt: future,
      },
    },
    safetyReports: [
      {
        id: 'rep-1',
        reporterId: 'acc-1',
        targetId: 'acc-3',
        roomCode: 'ABCD',
        category: 'harassment',
        reason: 'Repeated unkind behavior',
        status: 'open',
        createdAt: now,
        reviewedAt: null,
        moderatorNote: '',
      },
    ],
    reportsCount: 1,
  };
}

function createMockPgPool(options?: { failOnSqlMatch?: string; snapshotRows?: Record<string, Record<string, unknown>[]> }) {
  const executedQueries: { text: string; params: unknown[] }[] = [];
  let released = 0;

  const queryHandler = async (text: string, params: unknown[] = []) => {
    executedQueries.push({ text, params });
    if (options?.failOnSqlMatch && text.includes(options.failOnSqlMatch)) {
      throw new Error(`simulated_pg_failure:${options.failOnSqlMatch}`);
    }
    const rows = options?.snapshotRows ?? {};
    for (const [key, val] of Object.entries(rows)) {
      if (text.includes(key)) {
        return { rows: val };
      }
    }
    return { rows: [] };
  };

  const client: PgClientLike = {
    query: queryHandler,
    release: () => {
      released += 1;
    },
  };

  const pool: PgPoolLike = {
    query: queryHandler,
    connect: async () => client,
    end: async () => {},
  };

  return { pool, executedQueries, getReleasedCount: () => released };
}

test('normalizeHandle strips invalid characters and lowercases', () => {
  assert.equal(normalizeHandle('  Nova_Lab!@#99  '), 'nova_lab99');
  assert.equal(normalizeHandle('ا'.repeat(40)), '');
  assert.equal(normalizeHandle('x'.repeat(50)).length, 24);
  assert.equal(normalizeHandle(null), '');
});

test('hashPassword and verifyPassword use salted scrypt safely', () => {
  const h1 = hashPassword('RtiqaScience2026!');
  const h2 = hashPassword('RtiqaScience2026!');
  assert.notEqual(h1, h2); // unique random salt per hash
  assert.ok(h1.startsWith('scrypt:'));
  assert.equal(verifyPassword('RtiqaScience2026!', h1), true);
  assert.equal(verifyPassword('WrongPassword!', h1), false);
  assert.equal(verifyPassword('RtiqaScience2026!', 'invalid-hash'), false);
  assert.equal(verifyPassword('RtiqaScience2026!', undefined), false);
});

test('PersistenceManager.findAccountByHandle and invalid Postgres URL safety', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-phase5-'));
  const prevDir = process.env.RTIQA_DATA_DIR;
  process.env.RTIQA_DATA_DIR = tmpDir;
  try {
    const pm = new PersistenceManager();
    const acc = buildFixtureStore().accounts['acc-1'];
    acc.handle = 'nova_explorer';
    pm.store.accounts[acc.id] = acc;

    assert.equal(pm.findAccountByHandle('NOVA_EXPLORER')?.id, acc.id);
    assert.equal(pm.findAccountByHandle('missing_user'), null);

    // Invalid DATABASE_URL must fail gracefully without throwing
    const connected = await pm.tryEnablePostgres('not-a-postgres-url');
    assert.equal(connected, false);
  } finally {
    if (prevDir === undefined) delete process.env.RTIQA_DATA_DIR;
    else process.env.RTIQA_DATA_DIR = prevDir;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('PostgresAdapter.upsertSnapshotInTransaction covers all schema tables with parameterized queries', async () => {
  const fixture = buildFixtureStore();
  const mock = createMockPgPool();
  const adapter = new PostgresAdapter(mock.pool);

  await adapter.upsertSnapshotInTransaction(fixture);

  assert.equal(mock.executedQueries[0]?.text, 'BEGIN');
  assert.equal(mock.executedQueries[mock.executedQueries.length - 1]?.text, 'COMMIT');
  assert.equal(mock.getReleasedCount(), 1);

  const expectedTables = [
    'explorer_accounts',
    'explorer_profile_state',
    'explorer_education_progress',
    'friendships',
    'friend_requests',
    'blocked_users',
    'explorer_sessions',
    'clubs',
    'club_members',
    'tournaments',
    'tournament_registrations',
    'match_records',
    'safety_reports',
    'global_events',
    'city_incidents',
    'arena_robots',
    'world_feed',
    'processed_sync_keys',
  ];

  for (const tbl of expectedTables) {
    const found = mock.executedQueries.some((q) => q.text.includes(`INSERT INTO ${tbl}`));
    assert.ok(found, `Expected parameterized INSERT for table ${tbl}`);
  }

  // Ensure account auth/moderation columns are bound as parameters (never interpolated)
  const accInsert = mock.executedQueries.find((q) => q.text.includes('INSERT INTO explorer_accounts'));
  assert.ok(accInsert);
  assert.ok(accInsert.text.includes('password_hash'));
  assert.ok(accInsert.text.includes('moderation_flagged'));
  assert.ok(accInsert.text.includes('chat_muted_until'));
  assert.equal(accInsert.text.includes('nova_student'), false);
  assert.equal(accInsert.params.includes('nova_student'), true);
});

test('PostgresAdapter.upsertSnapshotInTransaction rolls back cleanly on SQL failure', async () => {
  const fixture = buildFixtureStore();
  const mock = createMockPgPool({ failOnSqlMatch: 'INSERT INTO safety_reports' });
  const adapter = new PostgresAdapter(mock.pool);

  await assert.rejects(() => adapter.upsertSnapshotInTransaction(fixture), /simulated_pg_failure/);
  assert.equal(mock.executedQueries.some((q) => q.text === 'ROLLBACK'), true);
  assert.equal(mock.executedQueries.some((q) => q.text === 'COMMIT'), false);
  assert.equal(mock.getReleasedCount(), 1);
});

test('PostgresAdapter.loadSnapshot hydrates accounts, auth fields, social graph, events, robots, and sync keys', async () => {
  const nowIso = new Date().toISOString();
  const futureIso = new Date(Date.now() + 3_600_000).toISOString();
  const mock = createMockPgPool({
    snapshotRows: {
      'FROM explorer_accounts': [
        {
          id: 'acc-1',
          handle: 'nova_student',
          password_hash: 'scrypt$salt$hash',
          is_permanent: true,
          display_name: 'Nova',
          country_code: 'SA',
          age_bracket: 'child',
          safe_mode: true,
          moderation_flagged: false,
          chat_muted_until: null,
          rating: 1120,
          season_xp: 450,
          wins: 3,
          matches_played: 5,
          duels_won: 4,
          rescues: 1,
          club_id: 'club-1',
          created_at: nowIso,
          last_seen_at: nowIso,
        },
        {
          id: 'acc-2',
          handle: null,
          password_hash: null,
          is_permanent: false,
          display_name: 'Tariq',
          country_code: 'AE',
          age_bracket: 'teen',
          safe_mode: true,
          moderation_flagged: true,
          chat_muted_until: futureIso,
          rating: 1050,
          season_xp: 100,
          wins: 1,
          matches_played: 2,
          duels_won: 1,
          rescues: 0,
          club_id: 'club-1',
          created_at: nowIso,
          last_seen_at: nowIso,
        },
      ],
      'FROM explorer_profile_state': [
        {
          account_id: 'acc-1',
          practice_xp: 200,
          coins: 350,
          gems: 15,
          appearance: { jacketColor: '#0284c7' },
          home_state: { syncedInventoryIds: ['lab-coat-blue'] },
          updated_at: nowIso,
        },
      ],
      'FROM explorer_education_progress': [
        {
          account_id: 'acc-1',
          completed_rigs: ['rig-optics-1'],
          completed_grand_adventures: ['adv-1'],
          grand_adventure_progress: { completedStageKeys: ['adv-1:0'], discoveredSecrets: ['sec-1'] },
          knowledge_node_ids: ['node-light'],
          unlocked_hidden_labs: ['lab-hidden-1'],
          rare_tools: ['prism-core'],
          verified_xp: 180,
          updated_at: nowIso,
        },
      ],
      'FROM explorer_sessions': [
        { token_hash: 'tok-1', account_id: 'acc-1', device_label: 'web', expires_at: futureIso, created_at: nowIso, last_seen_at: nowIso },
      ],
      'FROM friendships': [{ account_id: 'acc-1', friend_id: 'acc-2' }],
      'FROM friend_requests': [{ requester_id: 'acc-2', target_id: 'acc-1' }],
      'FROM blocked_users': [{ account_id: 'acc-1', blocked_id: 'acc-2' }],
      'FROM clubs': [{ id: 'club-1', name: 'Photon Lab', tag: 'PHOT', description: 'Optics', total_rating: 2170, created_at: nowIso }],
      'FROM club_members': [{ club_id: 'club-1', account_id: 'acc-1' }],
      'FROM tournaments': [
        {
          id: 't-1',
          title_ar: 'بطولة',
          title_en: 'Cup',
          mode: 'solo',
          map_id: 'metropolis',
          starts_at: futureIso,
          prize_badge_ar: 'وسام',
          prize_badge_en: 'Badge',
          max_participants: 32,
          status: 'open',
        },
      ],
      'FROM tournament_registrations': [{ tournament_id: 't-1', account_id: 'acc-1' }],
      'FROM global_events': [
        {
          id: 'ge-1',
          title_ar: 'طاقة',
          title_en: 'Power',
          desc_ar: 'و',
          desc_en: 'D',
          goal: 100,
          progress: 65,
          reward_coins: 50,
          reward_xp: 80,
          contributors: { 'acc-1': 65 },
        },
      ],
      'FROM city_incidents': [
        {
          id: 'ci-1',
          title_ar: 'مضخة',
          title_en: 'Pump',
          desc_ar: 'و',
          desc_en: 'D',
          district_ar: 'ح',
          district_en: 'H',
          x: 1,
          z: 2,
          color_hex: '#0ea5e9',
          goal: 50,
          progress: 25,
          solutions: [{ id: 's1', ar: 'حل', en: 'Fix', pts: 25 }],
          contributors: { 'acc-1': 25 },
        },
      ],
      'FROM arena_robots': [
        {
          id: 'bot-1',
          owner_name: 'Nova',
          country_code: 'SA',
          robot_name: 'Volt-X',
          level: 4,
          stat_int: 16,
          stat_agi: 14,
          stat_coop: 12,
          behavior: 'balanced',
          policy: { defendThreshold: 0.4 },
          rating: 1180,
          wins: 6,
          is_seed: false,
        },
      ],
      'FROM processed_sync_keys': [{ idempotency_key: 'sync-live-1', expires_at: futureIso }],
    },
  });

  const adapter = new PostgresAdapter(mock.pool);
  const loaded = await adapter.loadSnapshot(buildFixtureStore());
  assert.ok(loaded);
  assert.equal(loaded.accounts['acc-1'].handle, 'nova_student');
  assert.equal(loaded.accounts['acc-1'].isPermanent, true);
  assert.equal(loaded.accounts['acc-1'].profileState?.educationState?.verifiedXp, 180);
  assert.equal(loaded.accounts['acc-2'].moderationFlagged, true);
  assert.ok(loaded.accounts['acc-2'].chatMutedUntil && loaded.accounts['acc-2'].chatMutedUntil > Date.now());
  assert.deepEqual(loaded.accounts['acc-1'].friends, ['acc-2']);
  assert.deepEqual(loaded.accounts['acc-1'].incomingFriendRequests, ['acc-2']);
  assert.deepEqual(loaded.accounts['acc-1'].blockedIds, ['acc-2']);
  assert.equal(loaded.sessions['tok-1']?.accountId, 'acc-1');
  assert.equal(loaded.globalEvents[0]?.progress, 65);
  assert.equal(loaded.cityIncidents[0]?.progress, 25);
  assert.equal(loaded.arenaRobots[0]?.robotName, 'Volt-X');
  assert.ok(loaded.processedSyncKeys.includes('sync-live-1'));
});

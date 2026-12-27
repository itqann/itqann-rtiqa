/**
 * Rtiqa World — Real PostgreSQL Integration Verification (Isolated Test DB Only)
 * Run via: DATABASE_URL=postgres://... npm run test:postgres
 * Executed automatically in GitHub Actions against an isolated postgres:16-alpine service container.
 * Never point DATABASE_URL at a production database.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Pool } from 'pg';
import {
  createInitialStore,
  generateRecoveryCode,
  hashIpForAbuse,
  hashPassword,
  hashToken,
  PersistenceManager,
} from '../server/persistence';
import { PostgresAdapter } from '../server/postgresAdapter';

const dbUrl = process.env.DATABASE_URL || '';
if (!dbUrl || !/^postgres(ql)?:\/\//i.test(dbUrl)) {
  console.error('SKIP_OR_FAIL: DATABASE_URL must point to an isolated test PostgreSQL instance.');
  process.exit(1);
}

async function main() {
  const pool = new Pool({ connectionString: dbUrl, max: 4 });
  const tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-pg-ci-'));
  try {
    // 1. Schema idempotency: applying schema.sql twice must succeed cleanly
    const schemaSql = fs.readFileSync(path.resolve(process.cwd(), 'server/schema.sql'), 'utf8');
    await pool.query(schemaSql);
    await pool.query(schemaSql);
    console.log('PASS | 1. schema.sql applied twice idempotently');

    // 2. Full snapshot upsert covering every active table
    const store = createInitialStore();
    const now = Date.now();
    const future = now + 3_600_000;
    const today = new Date().toISOString().slice(0, 10);
    const recCode = generateRecoveryCode();
    const tokHash = hashToken(crypto.randomBytes(24).toString('hex'));
    const reportId = crypto.randomUUID();
    const appealId = crypto.randomUUID();
    const matchId = crypto.randomUUID();

    store.accounts['EX-PG01'] = {
      id: 'EX-PG01',
      tokenHash: tokHash,
      handle: 'pg_student_1',
      passwordHash: hashPassword('StrongPass!2026'),
      recoveryCodeHash: hashPassword(recCode),
      isPermanent: true,
      moderationFlagged: true,
      chatMutedUntil: future,
      displayName: 'PgNova',
      countryCode: 'SA',
      ageBracket: 'child',
      safeMode: true,
      rating: 1180,
      seasonXp: 420,
      wins: 3,
      matches: 5,
      duelsWon: 4,
      rescues: 1,
      clubId: 'club-academy',
      friends: ['EX-PG02'],
      incomingFriendRequests: [],
      outgoingFriendRequests: [],
      blockedIds: [],
      registeredTournaments: ['t-pg-1'],
      completedDailyIds: [`daily-optics-3:${today}`],
      profileState: {
        practiceXp: 150,
        coins: 280,
        gems: 18,
        appearance: { jacketColor: '#0ea5e9' },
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
          verifiedXp: 160,
          updatedAt: now,
        },
        updatedAt: now,
      },
      createdAt: now - 10_000,
      lastSeenAt: now,
    };
    store.accounts['EX-PG02'] = {
      id: 'EX-PG02',
      tokenHash: '',
      displayName: 'PgPeer',
      countryCode: 'AE',
      ageBracket: 'teen',
      safeMode: true,
      rating: 1040,
      seasonXp: 80,
      wins: 1,
      matches: 2,
      duelsWon: 1,
      rescues: 0,
      clubId: null,
      friends: ['EX-PG01'],
      incomingFriendRequests: [],
      outgoingFriendRequests: [],
      blockedIds: [],
      registeredTournaments: [],
      completedDailyIds: [],
      createdAt: now - 5_000,
      lastSeenAt: now,
    };
    store.sessions[tokHash] = {
      tokenHash: tokHash,
      accountId: 'EX-PG01',
      deviceLabel: 'ci-pg-test',
      createdAt: now - 1_000,
      lastSeenAt: now,
      expiresAt: future,
    };
    store.tournaments = [
      {
        id: 't-pg-1',
        titleAr: 'بطولة اختبارية',
        titleEn: 'PG Test Cup',
        mode: 'solo',
        mapId: 'metropolis',
        startsAt: new Date(future).toISOString(),
        prizeBadgeAr: 'وسام',
        prizeBadgeEn: 'Badge',
        maxParticipants: 16,
        participants: ['EX-PG01'],
        status: 'completed',
        ageCohort: 'child',
        completedAt: now,
        winners: [{ rank: 1, id: 'EX-PG01', displayName: 'PgNova', bonusXp: 300 }],
      },
    ];
    store.matchRecords.push({
      id: matchId,
      idempotencyKey: `pg-match-${matchId}`,
      accountId: 'EX-PG01',
      roomCode: 'RTQ-PG01',
      mode: 'solo',
      mapId: 'metropolis',
      victory: true,
      placement: 1,
      duelsWon: 2,
      rescues: 0,
      countersTriggered: 1,
      verifiedXp: 110,
      ratingDelta: 22,
      serverAuthoritative: true,
      createdAt: now,
    });
    store.safetyReports.push({
      id: reportId,
      reporterId: 'EX-PG02',
      targetId: 'EX-PG01',
      roomCode: 'RTQ-PG01',
      category: 'harassment',
      reason: 'Isolated PG test report',
      reporterIpHash: hashIpForAbuse('198.51.100.1'),
      priority: 'normal',
      status: 'open',
      createdAt: now,
      reviewedAt: null,
      moderatorNote: '',
    });
    store.safetyAppeals = [
      {
        id: appealId,
        accountId: 'EX-PG01',
        reason: 'Isolated PG test appeal',
        status: 'open',
        moderatorNote: '',
        createdAt: now,
        reviewedAt: null,
      },
    ];
    store.antiCheatEvents.push({
      accountId: 'EX-PG01',
      type: 'test_event',
      detail: 'ci-check',
      at: now,
    });
    store.processedSyncKeyMap = { 'pg-sync-key-1': future };
    store.processedChallengeMap = { 'pg-challenge-1': future };

    const adapter = new PostgresAdapter();
    assert.equal(await adapter.connectAndBootstrap(dbUrl), true);

    await adapter.upsertSnapshotInTransaction(store);
    // Running the same upsert again MUST stay idempotent (no duplicate daily rewards, match records, or reports)
    await adapter.upsertSnapshotInTransaction(store);
    console.log('PASS | 2. Full snapshot upsert succeeded idempotently twice');

    // 3. Round-trip hydration via loadSnapshot
    const loaded = await adapter.loadSnapshot(createInitialStore());
    assert.ok(loaded);
    assert.equal(loaded.accounts['EX-PG01'].handle, 'pg_student_1');
    assert.ok(loaded.accounts['EX-PG01'].recoveryCodeHash);
    assert.equal(loaded.accounts['EX-PG01'].moderationFlagged, true);
    assert.ok(loaded.accounts['EX-PG01'].completedDailyIds.includes(`daily-optics-3:${today}`));
    assert.equal(loaded.accounts['EX-PG01'].profileState?.educationState?.verifiedXp, 160);
    assert.equal(loaded.tournaments[0]?.ageCohort, 'child');
    assert.equal(loaded.tournaments[0]?.winners?.[0]?.id, 'EX-PG01');
    assert.equal(loaded.safetyReports.some((r) => r.id === reportId), true);
    assert.equal(loaded.safetyAppeals?.some((a) => a.id === appealId), true);
    assert.equal(loaded.processedSyncKeys.includes('pg-sync-key-1'), true);
    assert.equal(loaded.processedLearningChallengeIds.includes('pg-challenge-1'), true);
    assert.equal(loaded.antiCheatEvents.some((e) => e.type === 'test_event'), true);
    assert.equal(loaded.matchRecords.filter((m) => m.idempotencyKey === `pg-match-${matchId}`).length, 1);
    console.log('PASS | 3. loadSnapshot round-trip preserved auth, recovery hash, dailies, replay locks, appeals, and tournaments');

    // 4. Serialized concurrent flushes through PersistenceManager must finish cleanly without lost updates
    const pm = new PersistenceManager(tempDataDir);
    assert.equal(await pm.tryEnablePostgres(dbUrl), true);
    pm.store.accounts['EX-PG01'].seasonXp = 500;
    pm.flushNow();
    pm.store.accounts['EX-PG01'].seasonXp = 555;
    pm.flushNow();
    await pm.waitForPgFlush();
    const row = await pool.query("SELECT season_xp FROM explorer_accounts WHERE id = 'EX-PG01'");
    assert.equal(Number(row.rows[0]?.season_xp), 555);
    await pm.close();
    console.log('PASS | 4. Serialized concurrent flushes persisted final state (season_xp=555)');

    await adapter.close();
    console.log('ALL_LIVE_POSTGRES_INTEGRATION_TESTS_PASSED (4/4)');
  } finally {
    await pool.end().catch(() => {});
    fs.rmSync(tempDataDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('POSTGRES_INTEGRATION_FAILED:', err);
  process.exit(1);
});

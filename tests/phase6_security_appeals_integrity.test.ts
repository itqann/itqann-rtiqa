import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  createInitialStore,
  generateRecoveryCode,
  hashIpForAbuse,
  hashPassword,
  hashToken,
  normalizeRecoveryCode,
  PersistenceManager,
  verifyPassword,
} from '../server/persistence';
import { PostgresAdapter, type PgClientLike, type PgPoolLike } from '../server/postgresAdapter';

test('generateRecoveryCode creates unambiguous RTQ-XXXX-XXXX-XXXX tokens hashed with scrypt', () => {
  const c1 = generateRecoveryCode();
  const c2 = generateRecoveryCode();
  assert.match(c1, /^RTQ-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  assert.notEqual(c1, c2);
  assert.equal(normalizeRecoveryCode(`  ${c1.toLowerCase()}  `), c1);

  const h = hashPassword(c1);
  assert.equal(verifyPassword(c1, h), true);
  assert.equal(verifyPassword(c2, h), false);
});

test('hashIpForAbuse produces deterministic salted SHA-256 hex without leaking raw IP', () => {
  const h1 = hashIpForAbuse('198.51.100.42');
  const h2 = hashIpForAbuse('198.51.100.42');
  const h3 = hashIpForAbuse('203.0.113.7');
  assert.equal(h1.length, 64);
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
  assert.equal(h1.includes('198.51.100.42'), false);
});

test('PersistenceManager.isSessionHashActive immediately detects revoked sessions', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-phase6-sess-'));
  try {
    const pm = new PersistenceManager(tmpDir);
    pm.store.accounts['acc-1'] = {
      id: 'acc-1',
      tokenHash: '',
      displayName: 'Test',
      countryCode: 'SA',
      ageBracket: 'child',
      safeMode: true,
      rating: 1000,
      seasonXp: 0,
      wins: 0,
      matches: 0,
      duelsWon: 0,
      rescues: 0,
      clubId: null,
      friends: [],
      registeredTournaments: [],
      completedDailyIds: [],
      createdAt: Date.now(),
      lastSeenAt: Date.now(),
    };
    const { token } = pm.createSession('acc-1');
    const tokHash = hashToken(token);
    assert.equal(pm.isSessionHashActive(tokHash), true);
    pm.revokeAllSessionsForAccount('acc-1');
    assert.equal(pm.isSessionHashActive(tokHash), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('PostgresAdapter persists and hydrates recovery_code_hash, daily_completions, learning_verification_logs, safety_appeals, anti_cheat_events, and tournament cohorts', async () => {
  const executed: { text: string; params: unknown[] }[] = [];
  const nowIso = new Date().toISOString();
  const futureIso = new Date(Date.now() + 3_600_000).toISOString();
  const today = new Date().toISOString().slice(0, 10);

  const query = async (text: string, params: unknown[] = []) => {
    executed.push({ text, params });
    if (text.includes('FROM explorer_accounts')) {
      return {
        rows: [
          {
            id: 'acc-1',
            handle: 'nova_p6',
            password_hash: 'scrypt:a:b',
            recovery_code_hash: 'scrypt:c:d',
            is_permanent: true,
            display_name: 'Nova',
            country_code: 'SA',
            age_bracket: 'child',
            safe_mode: true,
            moderation_flagged: true,
            chat_muted_until: futureIso,
            rating: 1200,
            season_xp: 300,
            wins: 2,
            matches_played: 4,
            duels_won: 3,
            rescues: 1,
            club_id: null,
            created_at: nowIso,
            last_seen_at: nowIso,
          },
        ],
      };
    }
    if (text.includes('FROM daily_completions')) {
      return { rows: [{ account_id: 'acc-1', event_id: 'daily-optics-3', day_key: today }] };
    }
    if (text.includes('FROM learning_verification_logs')) {
      return { rows: [{ challenge_id: 'lch-999', expires_at: futureIso }] };
    }
    if (text.includes('FROM safety_appeals')) {
      return {
        rows: [
          {
            id: 'ap-1',
            account_id: 'acc-1',
            reason: 'Wrongful mute',
            status: 'open',
            moderator_note: '',
            created_at: nowIso,
            reviewed_at: null,
          },
        ],
      };
    }
    if (text.includes('FROM anti_cheat_events')) {
      return { rows: [{ account_id: 'acc-1', event_type: 'speed_clamp', detail: 'x=99', created_at: nowIso }] };
    }
    if (text.includes('FROM tournaments')) {
      return {
        rows: [
          {
            id: 't-p6',
            title_ar: 'بطولة',
            title_en: 'Cup',
            mode: 'solo',
            map_id: 'metropolis',
            starts_at: futureIso,
            prize_badge_ar: 'وسام',
            prize_badge_en: 'Badge',
            max_participants: 16,
            status: 'completed',
            age_cohort: 'child',
            completed_at: nowIso,
            winners_json: [{ rank: 1, id: 'acc-1', displayName: 'Nova', bonusXp: 300 }],
          },
        ],
      };
    }
    return { rows: [] };
  };

  const client: PgClientLike = { query, release: () => {} };
  const pool: PgPoolLike = { query, connect: async () => client, end: async () => {} };
  const adapter = new PostgresAdapter(pool);

  const store = createInitialStore();
  store.accounts['acc-1'] = {
    id: 'acc-1',
    tokenHash: '',
    handle: 'nova_p6',
    passwordHash: hashPassword('StrongPass!2026'),
    recoveryCodeHash: hashPassword(generateRecoveryCode()),
    isPermanent: true,
    displayName: 'Nova',
    countryCode: 'SA',
    ageBracket: 'child',
    safeMode: true,
    rating: 1200,
    seasonXp: 300,
    wins: 2,
    matches: 4,
    duelsWon: 3,
    rescues: 1,
    clubId: null,
    friends: [],
    registeredTournaments: [],
    completedDailyIds: [`daily-optics-3:${today}`],
    createdAt: Date.now(),
    lastSeenAt: Date.now(),
  };
  store.safetyAppeals = [
    { id: 'ap-1', accountId: 'acc-1', reason: 'Wrongful mute', status: 'open', moderatorNote: '', createdAt: Date.now(), reviewedAt: null },
  ];
  store.processedChallengeMap = { 'lch-999': Date.now() + 600_000 };
  store.antiCheatEvents = [{ accountId: 'acc-1', type: 'speed_clamp', detail: 'x=99', at: Date.now() }];
  store.tournaments = [
    {
      id: 't-p6',
      titleAr: 'بطولة',
      titleEn: 'Cup',
      mode: 'solo',
      mapId: 'metropolis',
      startsAt: futureIso,
      prizeBadgeAr: 'وسام',
      prizeBadgeEn: 'Badge',
      maxParticipants: 16,
      participants: ['acc-1'],
      status: 'completed',
      ageCohort: 'child',
      completedAt: Date.now(),
      winners: [{ rank: 1, id: 'acc-1', displayName: 'Nova', bonusXp: 300 }],
    },
  ];

  await adapter.upsertSnapshotInTransaction(store);
  for (const tbl of ['daily_completions', 'safety_appeals', 'learning_verification_logs', 'anti_cheat_events']) {
    assert.ok(executed.some((q) => q.text.includes(`INSERT INTO ${tbl}`)), `Missing INSERT for ${tbl}`);
  }
  assert.ok(
    executed.some((q) => q.text.includes('INSERT INTO explorer_accounts') && q.text.includes('recovery_code_hash')),
    'explorer_accounts insert must include recovery_code_hash',
  );
  assert.ok(
    executed.some((q) => q.text.includes('INSERT INTO tournaments') && q.text.includes('age_cohort') && q.text.includes('winners_json')),
    'tournaments insert must include age_cohort and winners_json',
  );

  const loaded = await adapter.loadSnapshot(createInitialStore());
  assert.ok(loaded);
  assert.equal(loaded.accounts['acc-1'].recoveryCodeHash, 'scrypt:c:d');
  assert.deepEqual(loaded.accounts['acc-1'].completedDailyIds, [`daily-optics-3:${today}`]);
  assert.ok(loaded.processedLearningChallengeIds.includes('lch-999'));
  assert.equal(loaded.safetyAppeals?.[0]?.id, 'ap-1');
  assert.equal(loaded.antiCheatEvents[0]?.type, 'speed_clamp');
  assert.equal(loaded.tournaments[0]?.ageCohort, 'child');
  assert.equal(loaded.tournaments[0]?.winners?.[0]?.bonusXp, 300);
});

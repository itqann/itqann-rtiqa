import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInitialStore, PersistenceManager } from '../server/persistence';
import { PostgresAdapter, type PgClientLike, type PgPoolLike } from '../server/postgresAdapter';

test('PostgresAdapter converts pg Date objects to ISO-8601 for tournaments.starts_at and preserves millisecond precision', async () => {
  const startsAtDate = new Date('2026-12-27T16:50:48.742Z');
  const lastSeenDate = new Date('2026-12-27T15:50:48.319Z');
  const createdDate = new Date('2026-12-27T15:00:00.125Z');
  const updatedDate = new Date('2026-12-27T15:50:48.654Z');
  const expiresDate = new Date('2026-12-28T15:50:48.987Z');
  const completedDate = new Date('2026-12-27T16:00:00.432Z');
  const reviewedDate = new Date('2026-12-27T15:45:00.789Z');
  const mutedDate = new Date('2026-12-27T17:00:00.246Z');

  const upsertCalls: { text: string; params: unknown[] }[] = [];
  const query = async (text: string, params: unknown[] = []) => {
    if (text.includes('SELECT * FROM explorer_accounts')) {
      return {
        rows: [
          {
            id: 'EX-TS1',
            display_name: 'TimeHero',
            country_code: 'SA',
            age_bracket: 'child',
            safe_mode: true,
            moderation_flagged: false,
            chat_muted_until: mutedDate,
            rating: 1100,
            season_xp: 420,
            wins: 2,
            matches_played: 3,
            duels_won: 2,
            rescues: 1,
            club_id: null,
            created_at: createdDate,
            last_seen_at: lastSeenDate,
          },
        ],
      };
    }
    if (text.includes('SELECT * FROM explorer_profile_state')) {
      return {
        rows: [
          {
            account_id: 'EX-TS1',
            practice_xp: 100,
            coins: 200,
            gems: 15,
            appearance: {},
            home_state: {},
            updated_at: updatedDate,
          },
        ],
      };
    }
    if (text.includes('SELECT * FROM explorer_education_progress')) {
      return {
        rows: [
          {
            account_id: 'EX-TS1',
            completed_rigs: [],
            completed_grand_adventures: [],
            grand_adventure_progress: {},
            knowledge_node_ids: [],
            unlocked_hidden_labs: [],
            rare_tools: [],
            verified_xp: 50,
            updated_at: updatedDate,
          },
        ],
      };
    }
    if (text.includes('SELECT * FROM explorer_sessions')) {
      return {
        rows: [
          {
            token_hash: 'hash-1',
            account_id: 'EX-TS1',
            device_label: 'ci-test',
            expires_at: expiresDate,
            created_at: createdDate,
            last_seen_at: lastSeenDate,
          },
        ],
      };
    }
    if (text.includes('SELECT * FROM tournaments')) {
      return {
        rows: [
          {
            id: 't-pg-date',
            title_ar: 'بطولة',
            title_en: 'Cup',
            mode: 'solo',
            map_id: 'metropolis',
            starts_at: startsAtDate,
            prize_badge_ar: 'وسام',
            prize_badge_en: 'Badge',
            max_participants: 16,
            status: 'completed',
            age_cohort: 'child',
            completed_at: completedDate,
            winners_json: [],
          },
        ],
      };
    }
    if (text.includes('SELECT * FROM safety_reports')) {
      return {
        rows: [
          {
            id: 'rep-1',
            reporter_account_id: 'EX-TS1',
            target_account_id: null,
            room_code: 'RTQ-1',
            category: 'other',
            reason: 'test',
            status: 'resolved',
            moderator_note: '',
            reviewed_at: reviewedDate,
            created_at: createdDate,
          },
        ],
      };
    }
    if (text.includes('SELECT account_id, event_type, detail, created_at FROM anti_cheat_events')) {
      return {
        rows: [{ account_id: 'EX-TS1', event_type: 'test_evt', detail: 'ms', created_at: lastSeenDate }],
      };
    }
    upsertCalls.push({ text, params });
    return { rows: [] };
  };

  const client: PgClientLike = { query, release: () => {} };
  const pool: PgPoolLike = { query, connect: async () => client, end: async () => {} };
  const adapter = new PostgresAdapter(pool);

  // 1. loadSnapshot must preserve exact ISO-8601 string and millisecond timestamps from JS Date objects
  const loaded = await adapter.loadSnapshot(createInitialStore());
  assert.ok(loaded);
  assert.equal(loaded.tournaments[0]?.startsAt, startsAtDate.toISOString());
  assert.equal(loaded.tournaments[0]?.completedAt, completedDate.getTime());
  assert.equal(loaded.accounts['EX-TS1']?.lastSeenAt, lastSeenDate.getTime());
  assert.equal(loaded.accounts['EX-TS1']?.createdAt, createdDate.getTime());
  assert.equal(loaded.accounts['EX-TS1']?.chatMutedUntil, mutedDate.getTime());
  assert.equal(loaded.accounts['EX-TS1']?.profileState?.updatedAt, updatedDate.getTime());
  assert.equal(loaded.accounts['EX-TS1']?.profileState?.educationState?.updatedAt, updatedDate.getTime());
  assert.equal(loaded.sessions['hash-1']?.expiresAt, expiresDate.getTime());
  assert.equal(loaded.safetyReports[0]?.reviewedAt, reviewedDate.getTime());
  assert.equal(loaded.antiCheatEvents[0]?.at, lastSeenDate.getTime());

  // 2. Round-trip upsert back to PostgreSQL must pass strict ISO-8601 UTC string for starts_at
  loaded.accounts['EX-TS1'].seasonXp = 555;
  upsertCalls.length = 0;
  await adapter.upsertSnapshotInTransaction(loaded);

  const tournInsert = upsertCalls.find((c) => c.text.includes('INSERT INTO tournaments'));
  assert.ok(tournInsert);
  assert.equal(tournInsert.params[5], startsAtDate.toISOString());
  assert.equal(tournInsert.params[11], completedDate.getTime());

  const accInsert = upsertCalls.find((c) => c.text.includes('INSERT INTO explorer_accounts'));
  assert.ok(accInsert);
  assert.equal(accInsert.params[10], mutedDate.getTime());
  assert.equal(accInsert.params[12], 555);
  assert.equal(accInsert.params[18], createdDate.getTime());
  assert.equal(accInsert.params[19], lastSeenDate.getTime());

  // 3. Even if a legacy Date.toString() value arrives in memory, upsert normalizes it to ISO-8601
  loaded.tournaments[0].startsAt = startsAtDate.toString();
  upsertCalls.length = 0;
  await adapter.upsertSnapshotInTransaction(loaded);
  const tournInsertLegacy = upsertCalls.find((c) => c.text.includes('INSERT INTO tournaments'));
  assert.ok(tournInsertLegacy);
  assert.match(String(tournInsertLegacy.params[5]), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);

  // 4. Invalid startsAt must fail explicitly (rolling back) rather than writing corrupted data
  loaded.tournaments[0].startsAt = 'not-a-timestamp';
  await assert.rejects(() => adapter.upsertSnapshotInTransaction(loaded), /invalid_timestamp_value/);
});

test('PersistenceManager records lastPgError on failed flush, keeps pgDirty, and clears on retry success', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p12-pgerr-'));
  try {
    const pm = new PersistenceManager(dir);
    let failNext = true;
    const savedValues: number[] = [];

    const fakeAdapter = {
      connected: true,
      async upsertSnapshotInTransaction(store: ReturnType<typeof createInitialStore>) {
        if (failNext) {
          failNext = false;
          throw new Error('simulated_pg_timestamp_error');
        }
        savedValues.push(store.accounts['EX-RETRY']?.seasonXp ?? 0);
      },
      async ping() {
        return true;
      },
      async close() {},
    };

    (pm as unknown as { pgAdapter: typeof fakeAdapter }).pgAdapter = fakeAdapter;
    pm.store.accounts['EX-RETRY'] = {
      id: 'EX-RETRY',
      tokenHash: '',
      displayName: 'RetryHero',
      countryCode: 'SA',
      ageBracket: 'child',
      safeMode: true,
      rating: 1000,
      seasonXp: 500,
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

    pm.flushNow();
    await pm.waitForPgFlush();
    assert.equal(pm.saveErrors, 1);
    assert.equal(pm.lastPgError, 'simulated_pg_timestamp_error');

    // Next flush retries cleanly with updated state and clears lastPgError
    pm.store.accounts['EX-RETRY'].seasonXp = 555;
    pm.flushNow();
    await pm.waitForPgFlush();
    assert.equal(pm.lastPgError, null);
    assert.deepEqual(savedValues, [555]);

    await pm.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

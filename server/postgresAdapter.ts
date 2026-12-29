import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import type { ArenaRobotSnapshot } from '../src/core/advancedAiSystems';
import type {
  CityIncidentRecord,
  ClubRecord,
  ExplorerAccount,
  ExplorerSessionRecord,
  GlobalEventRecord,
  MatchHistoryRecord,
  PersistedStore,
  SafetyAppealRecord,
  SafetyReportRecord,
  TournamentRecord,
  WorldFeedEntry,
} from './persistence';

export interface PgClientLike {
  query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
  release(): void;
}

export interface PgPoolLike {
  query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
  connect(): Promise<PgClientLike>;
  end(): Promise<void>;
}

function toTimestampMs(raw: unknown, fallbackMs: number): number {
  if (raw instanceof Date) {
    const ms = raw.getTime();
    return Number.isFinite(ms) ? Math.trunc(ms) : fallbackMs;
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.trunc(raw);
  if (typeof raw === 'string' && raw.trim()) {
    const ms = new Date(raw).getTime();
    return Number.isFinite(ms) ? Math.trunc(ms) : fallbackMs;
  }
  return fallbackMs;
}

function toNullableTimestampMs(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (raw instanceof Date) {
    const ms = raw.getTime();
    return Number.isFinite(ms) ? Math.trunc(ms) : null;
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.trunc(raw);
  if (typeof raw === 'string' && raw.trim()) {
    const ms = new Date(raw).getTime();
    return Number.isFinite(ms) ? Math.trunc(ms) : null;
  }
  return null;
}

function toIsoTimestamp(raw: unknown): string {
  if (raw instanceof Date && Number.isFinite(raw.getTime())) {
    return raw.toISOString();
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return new Date(raw).toISOString();
  }
  if (typeof raw === 'string' && raw.trim()) {
    const parsed = new Date(raw);
    if (Number.isFinite(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  throw new Error(`invalid_timestamp_value: ${String(raw)}`);
}

export function resolvePgSslConfig(
  connectionString: string,
  rawSslEnv: string | undefined = process.env.RTIQA_PG_SSL,
): false | { rejectUnauthorized: boolean } | undefined {
  const mode = String(rawSslEnv || '').trim().toLowerCase();
  if (mode === 'disable' || mode === 'false' || mode === '0') return false;
  if (mode === 'no-verify') return { rejectUnauthorized: false };
  if (mode === 'require' || mode === 'true' || mode === '1' || mode === 'verify-full') {
    return { rejectUnauthorized: true };
  }
  try {
    const u = new URL(connectionString);
    const sslMode = (u.searchParams.get('sslmode') || '').toLowerCase();
    if (sslMode === 'disable') return false;
    if (sslMode === 'no-verify') return { rejectUnauthorized: false };
    if (sslMode === 'require' || sslMode === 'verify-ca' || sslMode === 'verify-full') {
      return { rejectUnauthorized: true };
    }
    const host = u.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === 'postgres') {
      return false;
    }
    if (
      host.endsWith('.supabase.co') ||
      host.endsWith('.supabase.com') ||
      host.endsWith('.neon.tech') ||
      host.endsWith('.render.com') ||
      host.endsWith('.railway.app')
    ) {
      return { rejectUnauthorized: true };
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/**
 * Rtiqa World — Full PostgreSQL Adapter (activates only when DATABASE_URL is explicitly configured).
 * Covers every table defined in server/schema.sql with strictly parameterized queries
 * and explicit BEGIN/COMMIT/ROLLBACK transactions. Never logs or exposes credentials.
 */
export class PostgresAdapter {
  private pool: PgPoolLike | null = null;
  public connected = false;

  constructor(injectedPool?: PgPoolLike) {
    if (injectedPool) {
      this.pool = injectedPool;
      this.connected = true;
    }
  }

  public async connectAndBootstrap(connectionString: string): Promise<boolean> {
    if (!connectionString || !/^postgres(ql)?:\/\//i.test(connectionString)) {
      return false;
    }
    const ssl = resolvePgSslConfig(connectionString);
    const pool = new Pool({
      connectionString,
      ...(ssl !== undefined ? { ssl } : {}),
      max: Number(process.env.RTIQA_PG_POOL_MAX || 10),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
    try {
      await pool.query('SELECT 1');
      const schemaPath = path.resolve(process.cwd(), 'server/schema.sql');
      if (fs.existsSync(schemaPath)) {
        const sql = fs.readFileSync(schemaPath, 'utf8');
        await pool.query(sql);
      }
      this.pool = pool as unknown as PgPoolLike;
      this.connected = true;
      return true;
    } catch {
      this.connected = false;
      await pool.end().catch(() => {});
      return false;
    }
  }

  public async upsertSnapshotInTransaction(store: PersistedStore): Promise<void> {
    if (!this.pool || !this.connected) {
      throw new Error('postgres_not_connected');
    }
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // Serialize concurrent multi-instance snapshot writers inside PostgreSQL
      await client.query('SELECT pg_advisory_xact_lock(741852963)');

      const sortedAccountIds = Object.keys(store.accounts).sort();
      for (const accId of sortedAccountIds) {
        const acc = store.accounts[accId];
        await client.query(
          `INSERT INTO explorer_accounts
            (id, handle, password_hash, recovery_code_hash, is_permanent, display_name, country_code, age_bracket, safe_mode, moderation_flagged, chat_muted_until, rating, season_xp, wins, matches_played, duels_won, rescues, club_id, created_at, last_seen_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,CASE WHEN $11::bigint IS NULL THEN NULL ELSE to_timestamp($11::bigint/1000.0) END,$12,$13,$14,$15,$16,$17,$18,to_timestamp($19/1000.0),to_timestamp($20/1000.0))
           ON CONFLICT (id) DO UPDATE SET
            handle = EXCLUDED.handle,
            password_hash = EXCLUDED.password_hash,
            recovery_code_hash = EXCLUDED.recovery_code_hash,
            is_permanent = EXCLUDED.is_permanent,
            display_name = EXCLUDED.display_name,
            safe_mode = EXCLUDED.safe_mode,
            moderation_flagged = EXCLUDED.moderation_flagged,
            chat_muted_until = EXCLUDED.chat_muted_until,
            rating = EXCLUDED.rating,
            season_xp = GREATEST(explorer_accounts.season_xp, EXCLUDED.season_xp),
            wins = GREATEST(explorer_accounts.wins, EXCLUDED.wins),
            matches_played = GREATEST(explorer_accounts.matches_played, EXCLUDED.matches_played),
            duels_won = GREATEST(explorer_accounts.duels_won, EXCLUDED.duels_won),
            rescues = GREATEST(explorer_accounts.rescues, EXCLUDED.rescues),
            club_id = EXCLUDED.club_id,
            last_seen_at = EXCLUDED.last_seen_at
           WHERE explorer_accounts.last_seen_at <= EXCLUDED.last_seen_at`,
          [
            acc.id,
            acc.handle ?? null,
            acc.passwordHash ?? null,
            acc.recoveryCodeHash ?? null,
            Boolean(acc.isPermanent),
            acc.displayName,
            acc.countryCode,
            acc.ageBracket,
            acc.safeMode,
            Boolean(acc.moderationFlagged),
            toNullableTimestampMs(acc.chatMutedUntil),
            acc.rating,
            acc.seasonXp,
            acc.wins,
            acc.matches,
            acc.duelsWon,
            acc.rescues,
            acc.clubId,
            toTimestampMs(acc.createdAt, Date.now()),
            toTimestampMs(acc.lastSeenAt, Date.now()),
          ],
        );

        for (const dailyKey of acc.completedDailyIds ?? []) {
          const sep = dailyKey.lastIndexOf(':');
          const eventId = sep > 0 ? dailyKey.slice(0, sep) : dailyKey;
          const dayKey = sep > 0 && /^\d{4}-\d{2}-\d{2}$/.test(dailyKey.slice(sep + 1))
            ? dailyKey.slice(sep + 1)
            : new Date().toISOString().slice(0, 10);
          await client.query(
            `INSERT INTO daily_completions (account_id, event_id, day_key)
             VALUES ($1,$2,$3::date)
             ON CONFLICT (account_id, event_id, day_key) DO NOTHING`,
            [acc.id, eventId.slice(0, 40), dayKey],
          );
        }

        if (acc.profileState) {
          await client.query(
            `INSERT INTO explorer_profile_state (account_id, practice_xp, coins, gems, appearance, home_state, updated_at)
             VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,to_timestamp($7/1000.0))
             ON CONFLICT (account_id) DO UPDATE SET
               practice_xp = EXCLUDED.practice_xp,
               coins = EXCLUDED.coins,
               gems = EXCLUDED.gems,
               appearance = EXCLUDED.appearance,
               home_state = EXCLUDED.home_state,
               updated_at = EXCLUDED.updated_at
             WHERE explorer_profile_state.updated_at <= EXCLUDED.updated_at`,
            [
              acc.id,
              acc.profileState.practiceXp,
              acc.profileState.coins,
              acc.profileState.gems,
              JSON.stringify(acc.profileState.appearance ?? {}),
              JSON.stringify(acc.profileState.homeState ?? {}),
              toTimestampMs(acc.profileState.updatedAt, Date.now()),
            ],
          );

          if (acc.profileState.educationState) {
            const edu = acc.profileState.educationState;
            await client.query(
              `INSERT INTO explorer_education_progress
                (account_id, completed_rigs, completed_grand_adventures, grand_adventure_progress, knowledge_node_ids, unlocked_hidden_labs, rare_tools, verified_xp, updated_at)
               VALUES ($1,$2::jsonb,$3::jsonb,$4::jsonb,$5::jsonb,$6::jsonb,$7::jsonb,$8,to_timestamp($9/1000.0))
               ON CONFLICT (account_id) DO UPDATE SET
                 completed_rigs = EXCLUDED.completed_rigs,
                 completed_grand_adventures = EXCLUDED.completed_grand_adventures,
                 grand_adventure_progress = EXCLUDED.grand_adventure_progress,
                 knowledge_node_ids = EXCLUDED.knowledge_node_ids,
                 unlocked_hidden_labs = EXCLUDED.unlocked_hidden_labs,
                 rare_tools = EXCLUDED.rare_tools,
                 verified_xp = GREATEST(explorer_education_progress.verified_xp, EXCLUDED.verified_xp),
                 updated_at = EXCLUDED.updated_at
               WHERE explorer_education_progress.updated_at <= EXCLUDED.updated_at`,
              [
                acc.id,
                JSON.stringify(edu.completedRigs),
                JSON.stringify(edu.grandAdventureProgress.completedAdventureIds),
                JSON.stringify(edu.grandAdventureProgress),
                JSON.stringify(edu.knowledgeNodeIds),
                JSON.stringify(edu.grandAdventureProgress.unlockedHiddenLabs),
                JSON.stringify(edu.rareTools),
                edu.verifiedXp,
                toTimestampMs(edu.updatedAt, Date.now()),
              ],
            );
          }
        }
      }

      // Social graph reconciliation (ensures unfriends, unblocks, and accepted/declined requests stay deleted on restart)
      for (const accId of sortedAccountIds) {
        const acc = store.accounts[accId];
        const validFriends = acc.friends.filter((fid) => fid !== acc.id && Object.hasOwn(store.accounts, fid));
        await client.query(
          `DELETE FROM friendships WHERE account_id = $1 AND NOT (friend_id = ANY($2::varchar[]))`,
          [acc.id, validFriends],
        );
        for (const friendId of validFriends) {
          await client.query(
            `INSERT INTO friendships (account_id, friend_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
            [acc.id, friendId],
          );
        }

        const validOutgoing = (acc.outgoingFriendRequests ?? []).filter(
          (tid) => tid !== acc.id && Object.hasOwn(store.accounts, tid),
        );
        await client.query(
          `DELETE FROM friend_requests WHERE requester_id = $1 AND status = 'pending' AND NOT (target_id = ANY($2::varchar[]))`,
          [acc.id, validOutgoing],
        );
        for (const targetId of validOutgoing) {
          await client.query(
            `INSERT INTO friend_requests (requester_id, target_id, status) VALUES ($1,$2,'pending') ON CONFLICT (requester_id, target_id) DO UPDATE SET status = 'pending'`,
            [acc.id, targetId],
          );
        }

        const validBlocked = (acc.blockedIds ?? []).filter(
          (bid) => bid !== acc.id && Object.hasOwn(store.accounts, bid),
        );
        await client.query(
          `DELETE FROM blocked_users WHERE account_id = $1 AND NOT (blocked_id = ANY($2::varchar[]))`,
          [acc.id, validBlocked],
        );
        for (const blockedId of validBlocked) {
          await client.query(
            `INSERT INTO blocked_users (account_id, blocked_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
            [acc.id, blockedId],
          );
        }
      }

      for (const sess of Object.values(store.sessions)) {
        if (!Object.hasOwn(store.accounts, sess.accountId)) continue;
        await client.query(
          `INSERT INTO explorer_sessions (token_hash, account_id, device_label, expires_at, revoked_at, created_at, last_seen_at)
           VALUES ($1,$2,$3,to_timestamp($4/1000.0),CASE WHEN $5::bigint IS NULL THEN NULL ELSE to_timestamp($5::bigint/1000.0) END,to_timestamp($6/1000.0),to_timestamp($7/1000.0))
           ON CONFLICT (token_hash) DO UPDATE SET
             revoked_at = EXCLUDED.revoked_at,
             last_seen_at = EXCLUDED.last_seen_at`,
          [
            sess.tokenHash,
            sess.accountId,
            sess.deviceLabel ?? null,
            toTimestampMs(sess.expiresAt, Date.now()),
            toNullableTimestampMs(sess.revokedAt),
            toTimestampMs(sess.createdAt, Date.now()),
            toTimestampMs(sess.lastSeenAt, Date.now()),
          ],
        );
      }

      for (const club of Object.values(store.clubs)) {
        await client.query(
          `INSERT INTO clubs (id, name, tag, description, total_rating, created_at)
           VALUES ($1,$2,$3,$4,$5,to_timestamp($6/1000.0))
           ON CONFLICT (id) DO UPDATE SET
             name = EXCLUDED.name,
             description = EXCLUDED.description,
             total_rating = EXCLUDED.total_rating`,
          [club.id, club.name, club.tag, club.description, club.totalRating, toTimestampMs(club.createdAt, Date.now())],
        );
        const validMembers = club.members.filter((mid) => Object.hasOwn(store.accounts, mid));
        await client.query(
          `DELETE FROM club_members WHERE club_id = $1 AND NOT (account_id = ANY($2::varchar[]))`,
          [club.id, validMembers],
        );
        for (let i = 0; i < validMembers.length; i++) {
          const memberId = validMembers[i];
          await client.query(
            `INSERT INTO club_members (club_id, account_id, role)
             VALUES ($1,$2,$3)
             ON CONFLICT (club_id, account_id) DO NOTHING`,
            [club.id, memberId, i === 0 ? 'leader' : 'member'],
          );
        }
      }

      for (const tourn of store.tournaments) {
        await client.query(
          `INSERT INTO tournaments (id, title_ar, title_en, mode, map_id, starts_at, prize_badge_ar, prize_badge_en, max_participants, status, age_cohort, completed_at, winners_json)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,CASE WHEN $12::bigint IS NULL THEN NULL ELSE to_timestamp($12::bigint/1000.0) END,$13::jsonb)
           ON CONFLICT (id) DO UPDATE SET
             status = EXCLUDED.status,
             max_participants = EXCLUDED.max_participants,
             age_cohort = EXCLUDED.age_cohort,
             completed_at = EXCLUDED.completed_at,
             winners_json = EXCLUDED.winners_json`,
          [
            tourn.id,
            tourn.titleAr,
            tourn.titleEn,
            tourn.mode,
            tourn.mapId,
            toIsoTimestamp(tourn.startsAt),
            tourn.prizeBadgeAr,
            tourn.prizeBadgeEn,
            tourn.maxParticipants,
            tourn.status,
            tourn.ageCohort ?? 'all',
            toNullableTimestampMs(tourn.completedAt),
            JSON.stringify(tourn.winners ?? []),
          ],
        );
        const validParticipants = tourn.participants.filter((pid) => Object.hasOwn(store.accounts, pid));
        await client.query(
          `DELETE FROM tournament_registrations WHERE tournament_id = $1 AND NOT (account_id = ANY($2::varchar[]))`,
          [tourn.id, validParticipants],
        );
        for (const pid of validParticipants) {
          await client.query(
            `INSERT INTO tournament_registrations (tournament_id, account_id)
             VALUES ($1,$2)
             ON CONFLICT (tournament_id, account_id) DO NOTHING`,
            [tourn.id, pid],
          );
        }
      }

      for (const rec of store.matchRecords.slice(-500)) {
        if (!Object.hasOwn(store.accounts, rec.accountId)) continue;
        await client.query(
          `INSERT INTO match_records
            (idempotency_key, account_id, room_code, mode, map_id, victory, placement, duels_won, rescues, counters_triggered, verified_xp, rating_delta, server_authoritative, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,to_timestamp($14/1000.0))
           ON CONFLICT (idempotency_key) DO NOTHING`,
          [
            rec.idempotencyKey,
            rec.accountId,
            rec.roomCode,
            rec.mode,
            rec.mapId,
            rec.victory,
            rec.placement,
            rec.duelsWon,
            rec.rescues,
            rec.countersTriggered,
            rec.verifiedXp,
            rec.ratingDelta,
            rec.serverAuthoritative,
            toTimestampMs(rec.createdAt, Date.now()),
          ],
        );
      }

      for (const rep of store.safetyReports) {
        if (!Object.hasOwn(store.accounts, rep.reporterId)) continue;
        const safeTarget = rep.targetId && Object.hasOwn(store.accounts, rep.targetId) ? rep.targetId : null;
        await client.query(
          `INSERT INTO safety_reports (id, reporter_account_id, target_account_id, room_code, category, reason, reporter_ip_hash, priority, status, moderator_note, reviewed_at, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,CASE WHEN $11::bigint IS NULL THEN NULL ELSE to_timestamp($11::bigint/1000.0) END,to_timestamp($12/1000.0))
           ON CONFLICT (id) DO UPDATE SET
             status = EXCLUDED.status,
             moderator_note = EXCLUDED.moderator_note,
             reviewed_at = EXCLUDED.reviewed_at`,
          [
            rep.id,
            rep.reporterId,
            safeTarget,
            rep.roomCode,
            rep.category,
            rep.reason,
            rep.reporterIpHash ?? null,
            rep.priority ?? 'normal',
            rep.status,
            rep.moderatorNote,
            toNullableTimestampMs(rep.reviewedAt),
            toTimestampMs(rep.createdAt, Date.now()),
          ],
        );
      }

      for (const ap of store.safetyAppeals ?? []) {
        if (!Object.hasOwn(store.accounts, ap.accountId)) continue;
        await client.query(
          `INSERT INTO safety_appeals (id, account_id, reason, status, moderator_note, reviewed_at, created_at)
           VALUES ($1,$2,$3,$4,$5,CASE WHEN $6::bigint IS NULL THEN NULL ELSE to_timestamp($6::bigint/1000.0) END,to_timestamp($7/1000.0))
           ON CONFLICT (id) DO UPDATE SET
             status = EXCLUDED.status,
             moderator_note = EXCLUDED.moderator_note,
             reviewed_at = EXCLUDED.reviewed_at`,
          [ap.id, ap.accountId, ap.reason, ap.status, ap.moderatorNote, toNullableTimestampMs(ap.reviewedAt), toTimestampMs(ap.createdAt, Date.now())],
        );
      }

      for (const ev of store.globalEvents) {
        await client.query(
          `INSERT INTO global_events (id, title_ar, title_en, desc_ar, desc_en, goal, progress, reward_coins, reward_xp, contributors, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,NOW())
           ON CONFLICT (id) DO UPDATE SET
             progress = GREATEST(global_events.progress, EXCLUDED.progress),
             contributors = global_events.contributors || EXCLUDED.contributors,
             updated_at = NOW()`,
          [
            ev.id,
            ev.titleAr,
            ev.titleEn,
            ev.descAr,
            ev.descEn,
            ev.goal,
            ev.progress,
            ev.rewardCoins,
            ev.rewardXp,
            JSON.stringify(ev.contributors ?? {}),
          ],
        );
      }

      for (const inc of store.cityIncidents) {
        await client.query(
          `INSERT INTO city_incidents (id, title_ar, title_en, desc_ar, desc_en, district_ar, district_en, x, z, color_hex, goal, progress, solutions, contributors, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,NOW())
           ON CONFLICT (id) DO UPDATE SET
             progress = GREATEST(city_incidents.progress, EXCLUDED.progress),
             contributors = city_incidents.contributors || EXCLUDED.contributors,
             updated_at = NOW()`,
          [
            inc.id,
            inc.titleAr,
            inc.titleEn,
            inc.descAr,
            inc.descEn,
            inc.districtAr,
            inc.districtEn,
            inc.x,
            inc.z,
            inc.colorHex,
            inc.goal,
            inc.progress,
            JSON.stringify(inc.solutions ?? []),
            JSON.stringify(inc.contributors ?? {}),
          ],
        );
      }

      for (const bot of store.arenaRobots) {
        await client.query(
          `INSERT INTO arena_robots (id, owner_name, country_code, robot_name, level, stat_int, stat_agi, stat_coop, behavior, policy, rating, wins, is_seed, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13,NOW())
           ON CONFLICT (id) DO UPDATE SET
             rating = GREATEST(arena_robots.rating, EXCLUDED.rating),
             wins = GREATEST(arena_robots.wins, EXCLUDED.wins),
             updated_at = NOW()`,
          [
            bot.id,
            bot.ownerName,
            bot.countryCode,
            bot.robotName,
            bot.level,
            bot.int,
            bot.agi,
            bot.coop,
            bot.behavior,
            JSON.stringify(bot.policy ?? {}),
            bot.rating,
            bot.wins,
            Boolean(bot.isSeed),
          ],
        );
      }

      for (const wf of store.worldFeed.slice(-40)) {
        await client.query(
          `INSERT INTO world_feed (id, kind, actor_name, text_ar, text_en, created_at)
           VALUES ($1,$2,$3,$4,$5,to_timestamp($6/1000.0))
           ON CONFLICT (id) DO NOTHING`,
          [wf.id, wf.kind, wf.actorName, wf.textAr, wf.textEn, toTimestampMs(wf.at, Date.now())],
        );
      }

      for (const [syncKey, exp] of Object.entries(store.processedSyncKeyMap ?? {})) {
        await client.query(
          `INSERT INTO processed_sync_keys (idempotency_key, expires_at)
           VALUES ($1, to_timestamp($2/1000.0))
           ON CONFLICT (idempotency_key) DO NOTHING`,
          [syncKey, toTimestampMs(exp, Date.now())],
        );
      }

      for (const [chId, exp] of Object.entries(store.processedChallengeMap ?? {})) {
        await client.query(
          `INSERT INTO learning_verification_logs (challenge_id, account_id, kind, target_id, verified, xp_awarded, expires_at)
           VALUES ($1, NULL, 'knowledge_node', 'verified', TRUE, 0, to_timestamp($2/1000.0))
           ON CONFLICT (challenge_id) DO NOTHING`,
          [chId.slice(0, 64), toTimestampMs(exp, Date.now())],
        );
      }

      // Prune expired replay-prevention keys cleanly
      await client.query(`DELETE FROM processed_sync_keys WHERE expires_at < NOW()`);
      await client.query(`DELETE FROM learning_verification_logs WHERE expires_at IS NOT NULL AND expires_at < NOW()`);

      for (const ac of store.antiCheatEvents.slice(-100)) {
        if (!Object.hasOwn(store.accounts, ac.accountId)) continue;
        await client.query(
          `INSERT INTO anti_cheat_events (account_id, event_type, detail, created_at)
           SELECT $1::varchar, $2::varchar, $3::varchar, to_timestamp($4::double precision / 1000.0)
           WHERE NOT EXISTS (
             SELECT 1 FROM anti_cheat_events
             WHERE account_id = $1::varchar AND event_type = $2::varchar
               AND ABS(EXTRACT(EPOCH FROM created_at) * 1000.0 - $4::double precision) < 2
           )`,
          [ac.accountId, ac.type.slice(0, 40), ac.detail.slice(0, 200), toTimestampMs(ac.at, Date.now())],
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  public async loadSnapshot(baseStore: PersistedStore): Promise<PersistedStore | null> {
    if (!this.pool || !this.connected) return null;
    const accRes = await this.pool.query('SELECT * FROM explorer_accounts');
    if (accRes.rows.length === 0) return null;

    const now = Date.now();
    const accounts: Record<string, ExplorerAccount> = {};
    for (const r of accRes.rows) {
      const id = String(r.id);
      accounts[id] = {
        id,
        tokenHash: '',
        handle: r.handle ? String(r.handle) : undefined,
        passwordHash: r.password_hash ? String(r.password_hash) : undefined,
        recoveryCodeHash: r.recovery_code_hash ? String(r.recovery_code_hash) : undefined,
        isPermanent: Boolean(r.is_permanent),
        moderationFlagged: Boolean(r.moderation_flagged),
        chatMutedUntil: toNullableTimestampMs(r.chat_muted_until),
        displayName: String(r.display_name ?? 'Explorer'),
        countryCode: String(r.country_code ?? 'GL').trim(),
        ageBracket: (r.age_bracket === 'teen' || r.age_bracket === 'adult' ? r.age_bracket : 'child'),
        safeMode: r.safe_mode !== false,
        rating: Number(r.rating ?? 1000),
        seasonXp: Number(r.season_xp ?? 0),
        wins: Number(r.wins ?? 0),
        matches: Number(r.matches_played ?? 0),
        duelsWon: Number(r.duels_won ?? 0),
        rescues: Number(r.rescues ?? 0),
        clubId: r.club_id ? String(r.club_id) : null,
        friends: [],
        incomingFriendRequests: [],
        outgoingFriendRequests: [],
        blockedIds: [],
        registeredTournaments: [],
        completedDailyIds: [],
        createdAt: toTimestampMs(r.created_at, now),
        lastSeenAt: toTimestampMs(r.last_seen_at, now),
      };
    }

    const profRes = await this.pool.query('SELECT * FROM explorer_profile_state');
    for (const r of profRes.rows) {
      const acc = accounts[String(r.account_id)];
      if (!acc) continue;
      acc.profileState = {
        practiceXp: Number(r.practice_xp ?? 0),
        coins: Number(r.coins ?? 160),
        gems: Number(r.gems ?? 10),
        appearance: (r.appearance as Record<string, unknown>) ?? {},
        homeState: (r.home_state as Record<string, unknown>) ?? {},
        updatedAt: toTimestampMs(r.updated_at, now),
      };
    }

    const eduRes = await this.pool.query('SELECT * FROM explorer_education_progress');
    for (const r of eduRes.rows) {
      const acc = accounts[String(r.account_id)];
      if (!acc) continue;
      if (!acc.profileState) {
        acc.profileState = { practiceXp: 0, coins: 160, gems: 10, appearance: {}, homeState: {}, updatedAt: now };
      }
      const gap = (r.grand_adventure_progress as Record<string, unknown>) ?? {};
      acc.profileState.educationState = {
        completedRigs: Array.isArray(r.completed_rigs) ? (r.completed_rigs as string[]) : [],
        grandAdventureProgress: {
          completedStageKeys: Array.isArray(gap.completedStageKeys) ? (gap.completedStageKeys as string[]) : [],
          completedAdventureIds: Array.isArray(r.completed_grand_adventures) ? (r.completed_grand_adventures as string[]) : [],
          discoveredSecrets: Array.isArray(gap.discoveredSecrets) ? (gap.discoveredSecrets as string[]) : [],
          unlockedHiddenLabs: Array.isArray(r.unlocked_hidden_labs) ? (r.unlocked_hidden_labs as string[]) : [],
        },
        knowledgeNodeIds: Array.isArray(r.knowledge_node_ids) ? (r.knowledge_node_ids as string[]) : [],
        rareTools: Array.isArray(r.rare_tools) ? (r.rare_tools as string[]) : [],
        verifiedXp: Number(r.verified_xp ?? 0),
        updatedAt: toTimestampMs(r.updated_at, now),
      };
    }

    const sessRes = await this.pool.query('SELECT * FROM explorer_sessions WHERE revoked_at IS NULL');
    const sessions: Record<string, ExplorerSessionRecord> = {};
    for (const r of sessRes.rows) {
      const tokenHash = String(r.token_hash);
      const accountId = String(r.account_id);
      if (!accounts[accountId]) continue;
      sessions[tokenHash] = {
        tokenHash,
        accountId,
        deviceLabel: r.device_label ? String(r.device_label) : undefined,
        expiresAt: toTimestampMs(r.expires_at, now),
        createdAt: toTimestampMs(r.created_at, now),
        lastSeenAt: toTimestampMs(r.last_seen_at, now),
      };
    }

    const frRes = await this.pool.query('SELECT account_id, friend_id FROM friendships');
    for (const r of frRes.rows) {
      const a = accounts[String(r.account_id)];
      if (a && !a.friends.includes(String(r.friend_id))) a.friends.push(String(r.friend_id));
    }

    const reqRes = await this.pool.query("SELECT requester_id, target_id FROM friend_requests WHERE status = 'pending'");
    for (const r of reqRes.rows) {
      const reqId = String(r.requester_id);
      const tgtId = String(r.target_id);
      const reqAcc = accounts[reqId];
      const tgtAcc = accounts[tgtId];
      if (reqAcc && !reqAcc.outgoingFriendRequests?.includes(tgtId)) reqAcc.outgoingFriendRequests?.push(tgtId);
      if (tgtAcc && !tgtAcc.incomingFriendRequests?.includes(reqId)) tgtAcc.incomingFriendRequests?.push(reqId);
    }

    const blkRes = await this.pool.query('SELECT account_id, blocked_id FROM blocked_users');
    for (const r of blkRes.rows) {
      const a = accounts[String(r.account_id)];
      if (a && !a.blockedIds?.includes(String(r.blocked_id))) a.blockedIds?.push(String(r.blocked_id));
    }

    const clubRes = await this.pool.query('SELECT * FROM clubs');
    const clubs: Record<string, ClubRecord> = {};
    for (const r of clubRes.rows) {
      const id = String(r.id);
      clubs[id] = {
        id,
        name: String(r.name),
        tag: String(r.tag),
        description: String(r.description ?? ''),
        members: [],
        totalRating: Number(r.total_rating ?? 0),
        createdAt: toTimestampMs(r.created_at, now),
      };
    }
    const cmRes = await this.pool.query('SELECT club_id, account_id FROM club_members');
    for (const r of cmRes.rows) {
      const c = clubs[String(r.club_id)];
      if (c && !c.members.includes(String(r.account_id))) c.members.push(String(r.account_id));
    }

    const tournRes = await this.pool.query('SELECT * FROM tournaments');
    const tournaments: TournamentRecord[] = tournRes.rows.map((r) => ({
      id: String(r.id),
      titleAr: String(r.title_ar),
      titleEn: String(r.title_en),
      mode: r.mode as TournamentRecord['mode'],
      mapId: r.map_id as TournamentRecord['mapId'],
      startsAt: toIsoTimestamp(r.starts_at),
      prizeBadgeAr: String(r.prize_badge_ar),
      prizeBadgeEn: String(r.prize_badge_en),
      maxParticipants: Number(r.max_participants),
      participants: [],
      status: r.status as TournamentRecord['status'],
      ageCohort: (r.age_cohort === 'child' || r.age_cohort === 'teen_adult' ? r.age_cohort : 'all'),
      completedAt: toNullableTimestampMs(r.completed_at),
      winners: Array.isArray(r.winners_json) ? (r.winners_json as TournamentRecord['winners']) : [],
    }));
    const trRes = await this.pool.query('SELECT tournament_id, account_id FROM tournament_registrations');
    for (const r of trRes.rows) {
      const t = tournaments.find((x) => x.id === String(r.tournament_id));
      const pid = String(r.account_id);
      if (t && !t.participants.includes(pid)) t.participants.push(pid);
      if (accounts[pid] && !accounts[pid].registeredTournaments.includes(String(r.tournament_id))) {
        accounts[pid].registeredTournaments.push(String(r.tournament_id));
      }
    }

    const matchRes = await this.pool.query('SELECT * FROM match_records ORDER BY created_at ASC LIMIT 500');
    const matchRecords: MatchHistoryRecord[] = matchRes.rows.map((r) => ({
      id: String(r.id),
      idempotencyKey: String(r.idempotency_key),
      accountId: String(r.account_id),
      roomCode: r.room_code ? String(r.room_code) : null,
      mode: r.mode as MatchHistoryRecord['mode'],
      mapId: r.map_id as MatchHistoryRecord['mapId'],
      victory: Boolean(r.victory),
      placement: Number(r.placement ?? 1),
      duelsWon: Number(r.duels_won ?? 0),
      rescues: Number(r.rescues ?? 0),
      countersTriggered: Number(r.counters_triggered ?? 0),
      verifiedXp: Number(r.verified_xp ?? 0),
      ratingDelta: Number(r.rating_delta ?? 0),
      serverAuthoritative: Boolean(r.server_authoritative),
      createdAt: toTimestampMs(r.created_at, now),
    }));

    const repRes = await this.pool.query('SELECT * FROM safety_reports ORDER BY created_at ASC LIMIT 500');
    const safetyReports: SafetyReportRecord[] = repRes.rows.map((r) => ({
      id: String(r.id),
      reporterId: String(r.reporter_account_id),
      targetId: r.target_account_id ? String(r.target_account_id) : null,
      roomCode: r.room_code ? String(r.room_code) : null,
      category: r.category as SafetyReportRecord['category'],
      reason: String(r.reason ?? ''),
      reporterIpHash: r.reporter_ip_hash ? String(r.reporter_ip_hash).trim() : null,
      priority: r.priority === 'high' ? 'high' : 'normal',
      status: r.status as SafetyReportRecord['status'],
      moderatorNote: String(r.moderator_note ?? ''),
      reviewedAt: toNullableTimestampMs(r.reviewed_at),
      createdAt: toTimestampMs(r.created_at, now),
    }));

    const apRes = await this.pool.query('SELECT * FROM safety_appeals ORDER BY created_at ASC LIMIT 300');
    const safetyAppeals: SafetyAppealRecord[] = apRes.rows.map((r) => ({
      id: String(r.id),
      accountId: String(r.account_id),
      reason: String(r.reason ?? ''),
      status: (r.status === 'upheld' || r.status === 'overturned' ? r.status : 'open'),
      moderatorNote: String(r.moderator_note ?? ''),
      reviewedAt: toNullableTimestampMs(r.reviewed_at),
      createdAt: toTimestampMs(r.created_at, now),
    }));

    const dcRes = await this.pool.query('SELECT account_id, event_id, day_key FROM daily_completions');
    for (const r of dcRes.rows) {
      const a = accounts[String(r.account_id)];
      if (!a) continue;
      const dayIso = r.day_key instanceof Date
        ? r.day_key.toISOString().slice(0, 10)
        : String(r.day_key).slice(0, 10);
      const key = `${String(r.event_id)}:${dayIso}`;
      if (!a.completedDailyIds.includes(key)) a.completedDailyIds.push(key);
    }

    const wfRes = await this.pool.query('SELECT * FROM world_feed ORDER BY created_at ASC LIMIT 40');
    const worldFeed: WorldFeedEntry[] = wfRes.rows.map((r) => ({
      id: String(r.id),
      kind: r.kind as WorldFeedEntry['kind'],
      actorName: String(r.actor_name),
      textAr: String(r.text_ar),
      textEn: String(r.text_en),
      at: toTimestampMs(r.created_at, now),
    }));

    const geRes = await this.pool.query('SELECT * FROM global_events');
    const globalEvents: GlobalEventRecord[] = geRes.rows.map((r) => ({
      id: String(r.id),
      titleAr: String(r.title_ar),
      titleEn: String(r.title_en),
      descAr: String(r.desc_ar ?? ''),
      descEn: String(r.desc_en ?? ''),
      goal: Number(r.goal ?? 100),
      progress: Number(r.progress ?? 0),
      rewardCoins: Number(r.reward_coins ?? 0),
      rewardXp: Number(r.reward_xp ?? 0),
      contributors: (r.contributors as Record<string, number>) ?? {},
    }));

    const ciRes = await this.pool.query('SELECT * FROM city_incidents');
    const cityIncidents: CityIncidentRecord[] = ciRes.rows.map((r) => ({
      id: String(r.id),
      titleAr: String(r.title_ar),
      titleEn: String(r.title_en),
      descAr: String(r.desc_ar ?? ''),
      descEn: String(r.desc_en ?? ''),
      districtAr: String(r.district_ar ?? ''),
      districtEn: String(r.district_en ?? ''),
      x: Number(r.x ?? 0),
      z: Number(r.z ?? 0),
      colorHex: String(r.color_hex ?? '#38bdf8'),
      goal: Number(r.goal ?? 100),
      progress: Number(r.progress ?? 0),
      solutions: Array.isArray(r.solutions) ? (r.solutions as CityIncidentRecord['solutions']) : [],
      contributors: (r.contributors as Record<string, number>) ?? {},
    }));

    const botRes = await this.pool.query('SELECT * FROM arena_robots');
    const arenaRobots: ArenaRobotSnapshot[] = botRes.rows.map((r) => ({
      id: String(r.id),
      ownerName: String(r.owner_name ?? ''),
      countryCode: String(r.country_code ?? 'GL').trim(),
      robotName: String(r.robot_name ?? ''),
      level: Number(r.level ?? 1),
      int: Number(r.stat_int ?? 10),
      agi: Number(r.stat_agi ?? 10),
      coop: Number(r.stat_coop ?? 10),
      behavior: r.behavior as ArenaRobotSnapshot['behavior'],
      policy: (r.policy as ArenaRobotSnapshot['policy']) ?? ({} as ArenaRobotSnapshot['policy']),
      rating: Number(r.rating ?? 1000),
      wins: Number(r.wins ?? 0),
      isSeed: Boolean(r.is_seed),
    }));

    const skRes = await this.pool.query('SELECT idempotency_key, expires_at FROM processed_sync_keys');
    const processedSyncKeyMap: Record<string, number> = {};
    for (const r of skRes.rows) {
      const k = String(r.idempotency_key);
      const exp = toTimestampMs(r.expires_at, now + 86_400_000);
      if (exp > now) processedSyncKeyMap[k] = exp;
    }

    const chRes = await this.pool.query('SELECT challenge_id, expires_at FROM learning_verification_logs');
    const processedChallengeMap: Record<string, number> = {};
    for (const r of chRes.rows) {
      const k = String(r.challenge_id);
      const exp = toTimestampMs(r.expires_at, now + 900_000);
      if (exp > now) processedChallengeMap[k] = exp;
    }

    const acRes = await this.pool.query('SELECT account_id, event_type, detail, created_at FROM anti_cheat_events ORDER BY created_at ASC LIMIT 300');
    const antiCheatEvents = acRes.rows.map((r) => ({
      accountId: String(r.account_id),
      type: String(r.event_type),
      detail: String(r.detail ?? ''),
      at: toTimestampMs(r.created_at, now),
    }));

    return {
      ...baseStore,
      accounts,
      sessions,
      clubs: Object.keys(clubs).length > 0 ? clubs : baseStore.clubs,
      tournaments: tournaments.length > 0 ? tournaments : baseStore.tournaments,
      matchRecords,
      safetyReports,
      safetyAppeals,
      antiCheatEvents,
      worldFeed,
      globalEvents: globalEvents.length > 0 ? globalEvents : baseStore.globalEvents,
      cityIncidents: cityIncidents.length > 0 ? cityIncidents : baseStore.cityIncidents,
      arenaRobots: arenaRobots.length > 0 ? arenaRobots : baseStore.arenaRobots,
      processedSyncKeyMap,
      processedSyncKeys: Object.keys(processedSyncKeyMap),
      processedChallengeMap,
      processedLearningChallengeIds: Object.keys(processedChallengeMap),
      reportsCount: safetyReports.length,
    };
  }

  public async ping(): Promise<boolean> {
    if (!this.pool || !this.connected) return false;
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  public async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end().catch(() => {});
      this.pool = null;
    }
    this.connected = false;
  }
}

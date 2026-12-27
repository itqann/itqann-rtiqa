import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  ArenaRobotSnapshot,
  CITY_INCIDENTS_SEED,
} from '../src/core/advancedAiSystems';
import { PostgresAdapter } from './postgresAdapter';

export type AgeBracket = 'child' | 'teen' | 'adult';
export type MatchMode = 'solo' | 'duo' | 'squad' | 'explore';
export type MapId = 'metropolis' | 'island';

export interface EducationProgressSnapshot {
  completedRigs: string[];
  grandAdventureProgress: {
    completedStageKeys: string[];
    completedAdventureIds: string[];
    discoveredSecrets: string[];
    unlockedHiddenLabs: string[];
  };
  knowledgeNodeIds: string[];
  rareTools: string[];
  verifiedXp: number;
  updatedAt: number;
}

export interface SyncedProfileSnapshot {
  practiceXp: number;
  coins: number;
  gems: number;
  appearance: Record<string, unknown>;
  homeState: Record<string, unknown>;
  educationState?: EducationProgressSnapshot;
  updatedAt: number;
}

export interface WorldFeedEntry {
  id: string;
  kind: 'match' | 'relic' | 'room' | 'club';
  actorName: string;
  textAr: string;
  textEn: string;
  at: number;
}

export interface ExplorerAccount {
  id: string;
  tokenHash: string;
  token?: string;
  handle?: string;
  passwordHash?: string;
  recoveryCodeHash?: string;
  isPermanent?: boolean;
  moderationFlagged?: boolean;
  chatMutedUntil?: number | null;
  dailyXpDayKey?: string;
  dailyContribXp?: number;
  dailyRobotXp?: number;
  displayName: string;
  countryCode: string;
  ageBracket: AgeBracket;
  safeMode: boolean;
  rating: number;
  seasonXp: number;
  wins: number;
  matches: number;
  duelsWon: number;
  rescues: number;
  clubId: string | null;
  friends: string[];
  incomingFriendRequests?: string[];
  outgoingFriendRequests?: string[];
  blockedIds?: string[];
  registeredTournaments: string[];
  completedDailyIds: string[];
  profileState?: SyncedProfileSnapshot;
  createdAt: number;
  lastSeenAt: number;
}

export interface ExplorerSessionRecord {
  tokenHash: string;
  accountId: string;
  deviceLabel?: string;
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
  revokedAt?: number;
}

export type SafetyReportCategory =
  | 'harassment'
  | 'inappropriate_name'
  | 'cheating'
  | 'privacy'
  | 'unsafe_behavior'
  | 'other';

export interface SafetyReportRecord {
  id: string;
  reporterId: string;
  targetId: string | null;
  roomCode: string | null;
  category: SafetyReportCategory;
  reason: string;
  reporterIpHash?: string | null;
  priority?: 'normal' | 'high';
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
  createdAt: number;
  reviewedAt: number | null;
  moderatorNote: string;
}

export interface SafetyAppealRecord {
  id: string;
  accountId: string;
  reason: string;
  status: 'open' | 'upheld' | 'overturned';
  moderatorNote: string;
  createdAt: number;
  reviewedAt: number | null;
}

export interface MatchHistoryRecord {
  id: string;
  idempotencyKey: string;
  accountId: string;
  roomCode: string | null;
  mode: MatchMode;
  mapId: MapId;
  victory: boolean;
  placement: number;
  duelsWon: number;
  rescues: number;
  countersTriggered: number;
  verifiedXp: number;
  ratingDelta: number;
  serverAuthoritative: boolean;
  createdAt: number;
}

export interface ClubRecord {
  id: string;
  name: string;
  tag: string;
  description: string;
  members: string[];
  totalRating: number;
  createdAt: number;
}

export interface TournamentRecord {
  id: string;
  titleAr: string;
  titleEn: string;
  mode: MatchMode;
  mapId: MapId;
  startsAt: string;
  prizeBadgeAr: string;
  prizeBadgeEn: string;
  maxParticipants: number;
  participants: string[];
  status: 'open' | 'active' | 'completed';
  ageCohort?: 'child' | 'teen_adult' | 'all';
  completedAt?: number | null;
  winners?: { rank: number; id: string; displayName: string; bonusXp: number }[];
}

export interface GlobalEventRecord {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  goal: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  contributors: Record<string, number>;
}

export interface CityIncidentRecord {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  districtAr: string;
  districtEn: string;
  x: number;
  z: number;
  colorHex: string;
  goal: number;
  progress: number;
  solutions: { id: string; ar: string; en: string; pts: number }[];
  contributors: Record<string, number>;
}

export interface PersistedStore {
  schemaVersion: number;
  seasonNumber: number;
  seasonNameAr: string;
  seasonNameEn: string;
  accounts: Record<string, ExplorerAccount>;
  clubs: Record<string, ClubRecord>;
  tournaments: TournamentRecord[];
  matchRecords: MatchHistoryRecord[];
  processedSyncKeys: string[];
  processedLearningChallengeIds: string[];
  processedSyncKeyMap?: Record<string, number>;
  processedChallengeMap?: Record<string, number>;
  antiCheatEvents: { type: string; accountId: string; detail: string; at: number }[];
  worldFeed: WorldFeedEntry[];
  globalEvents: GlobalEventRecord[];
  cityIncidents: CityIncidentRecord[];
  arenaRobots: ArenaRobotSnapshot[];
  sessions: Record<string, ExplorerSessionRecord>;
  safetyReports: SafetyReportRecord[];
  safetyAppeals?: SafetyAppealRecord[];
  reportsCount: number;
}

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const DATA_DIR = process.env.RTIQA_DATA_DIR
  ? path.resolve(process.env.RTIQA_DATA_DIR)
  : path.resolve(process.cwd(), '.data');

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function normalizeHandle(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 24);
}

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(plain: string, stored: string | undefined): boolean {
  if (!plain || !stored || typeof stored !== 'string') return false;
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hex] = parts;
  if (!salt || !hex || hex.length !== 128) return false;
  try {
    const derived = crypto.scryptSync(plain, salt, 64);
    const expected = Buffer.from(hex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRecoveryCode(): string {
  const chunk = (len: number) => {
    let s = '';
    for (let i = 0; i < len; i++) {
      s += RECOVERY_ALPHABET[crypto.randomInt(0, RECOVERY_ALPHABET.length)];
    }
    return s;
  };
  return `RTQ-${chunk(4)}-${chunk(4)}-${chunk(4)}`;
}

export function normalizeRecoveryCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
}

const IP_ABUSE_SALT = process.env.RTIQA_SIGNING_SECRET || crypto.randomBytes(16).toString('hex');

export function hashIpForAbuse(ip: string): string {
  return crypto.createHash('sha256').update(`${IP_ABUSE_SALT}:${ip || 'unknown'}`).digest('hex');
}

export function createInitialStore(): PersistedStore {
  const now = Date.now();
  return {
    schemaVersion: 2,
    seasonNumber: 1,
    seasonNameAr: 'الموسم 1 — فجر الابتكار العالمي',
    seasonNameEn: 'Season 1 — Dawn of Global Innovation',
    accounts: {},
    clubs: {
      'club-academy': {
        id: 'club-academy',
        name: 'أكاديمية رتقاء العالمية',
        tag: 'RTQ',
        description: 'نادي الاستكشاف العلمي والتعاون المعرفي المفتوح لجميع الأعمار.',
        members: [],
        totalRating: 1200,
        createdAt: now,
      },
      'club-optics': {
        id: 'club-optics',
        name: 'روّاد البصريات والطاقة',
        tag: 'OPT',
        description: 'تحديات الهندسة والبصريات والطاقة المتجددة.',
        members: [],
        totalRating: 1120,
        createdAt: now,
      },
    },
    tournaments: [
      {
        id: 'tourn-global-cup-s1',
        titleAr: 'كأس رتقاء العالمي للابتكار (الموسم 1)',
        titleEn: 'Rtiqa Global Innovation Cup (S1)',
        mode: 'squad',
        mapId: 'metropolis',
        startsAt: '2026-12-28T16:00:00Z',
        prizeBadgeAr: 'وسام العالِم الأكبر الذهبي',
        prizeBadgeEn: 'Grand Scholar Gold Medal',
        maxParticipants: 64,
        participants: [],
        status: 'open',
      },
      {
        id: 'tourn-horizon-solo',
        titleAr: 'تحدي أرخبيل الأفق الفردي',
        titleEn: 'Horizon Archipelago Solo Open',
        mode: 'solo',
        mapId: 'island',
        startsAt: '2026-12-25T18:00:00Z',
        prizeBadgeAr: 'شارة ربان المعرفة',
        prizeBadgeEn: 'Knowledge Navigator Crest',
        maxParticipants: 32,
        participants: [],
        status: 'open',
      },
      {
        id: 'tourn-school-duo',
        titleAr: 'بطولة المدارس والجامعات (ثنائي)',
        titleEn: 'Schools & Universities Duo Open',
        mode: 'duo',
        mapId: 'metropolis',
        startsAt: '2027-01-03T15:00:00Z',
        prizeBadgeAr: 'درع الفريق العلمي',
        prizeBadgeEn: 'Science Duo Shield',
        maxParticipants: 40,
        participants: [],
        status: 'open',
      },
    ],
    matchRecords: [],
    processedSyncKeys: [],
    processedLearningChallengeIds: [],
    processedSyncKeyMap: {},
    processedChallengeMap: {},
    antiCheatEvents: [],
    worldFeed: [],
    globalEvents: [
      {
        id: 'gev-eco-forest',
        titleAr: 'تشجير حديقة رتقاء العالمية',
        titleEn: 'Global Eco-Forest Drive',
        descAr: 'يتعاون المستكشفون من مختلف الدول لغرس أشجار المعرفة حول النهر والشلال.',
        descEn: 'Explorers worldwide collaborate to plant knowledge groves around the river.',
        goal: 120,
        progress: 42,
        rewardCoins: 60,
        rewardXp: 70,
        contributors: {},
      },
      {
        id: 'gev-edu-sat',
        titleAr: 'إطلاق القمر التعليمي المشترك',
        titleEn: 'Community Education Satellite',
        descAr: 'اجمع نقاط الأبحاث والروبوتات لإطلاق قمر رصد بيئي يخدم المدارس والجامعات.',
        descEn: 'Pool science & robot research points to launch a shared school satellite.',
        goal: 180,
        progress: 68,
        rewardCoins: 85,
        rewardXp: 100,
        contributors: {},
      },
    ],
    cityIncidents: CITY_INCIDENTS_SEED.map((inc) => ({
      ...inc,
      solutions: inc.solutions.map((s) => ({ ...s })),
      contributors: {},
    })),
    arenaRobots: [
      {
        id: 'seed-bot-kyoto',
        ownerName: 'أكاديمية كيوتو',
        countryCode: 'JP',
        robotName: 'سراج كيوتو',
        level: 2,
        int: 28,
        agi: 20,
        coop: 22,
        behavior: 'analyst',
        policy: { obstacle: 'scan', lowEnergy: 'conserve', behindRival: 'precision-line' },
        rating: 1020,
        wins: 4,
        isSeed: true,
      },
      {
        id: 'seed-bot-marib',
        ownerName: 'نادي مأرب العلمي',
        countryCode: 'YE',
        robotName: 'طيف سبأ',
        level: 3,
        int: 26,
        agi: 29,
        coop: 24,
        behavior: 'scout',
        policy: { obstacle: 'reroute', lowEnergy: 'solar-harvest', behindRival: 'adapt-speed' },
        rating: 1065,
        wins: 7,
        isSeed: true,
      },
      {
        id: 'seed-bot-cordoba',
        ownerName: 'مختبر قرطبة',
        countryCode: 'ES',
        robotName: 'نور الأندلس',
        level: 3,
        int: 27,
        agi: 22,
        coop: 31,
        behavior: 'supporter',
        policy: { obstacle: 'collaborate', lowEnergy: 'relay', behindRival: 'hazard-bait' },
        rating: 1045,
        wins: 5,
        isSeed: true,
      },
      {
        id: 'seed-bot-toronto',
        ownerName: 'فريق الأفق',
        countryCode: 'CA',
        robotName: 'أفق الشمال',
        level: 4,
        int: 32,
        agi: 28,
        coop: 30,
        behavior: 'builder',
        policy: { obstacle: 'scan', lowEnergy: 'solar-harvest', behindRival: 'precision-line' },
        rating: 1110,
        wins: 11,
        isSeed: true,
      },
    ],
    sessions: {},
    safetyReports: [],
    safetyAppeals: [],
    reportsCount: 0,
  };
}

export class PersistenceManager {
  public readonly store: PersistedStore;
  public backendMode: 'local-atomic-json' | 'postgres' | 'ktor-bridge';
  public storageHealthy = true;
  public recoveredFromBackup = false;
  public corruptedQuarantinePath: string | null = null;
  public lastFlushAt: number | null = null;
  public saveErrors = 0;
  public flushCount = 0;
  public lastPgError: string | null = null;
  private pgAdapter: PostgresAdapter | null = null;
  private pgWriteChain: Promise<void> = Promise.resolve();
  private pgDirty = false;
  private saveTimer: NodeJS.Timeout | null = null;
  private lastBackupAt = 0;
  private readonly dataDir: string;
  private readonly storePath: string;
  private readonly backupPath: string;

  constructor(dataDir?: string) {
    this.dataDir = dataDir ? path.resolve(dataDir) : DATA_DIR;
    this.storePath = path.join(this.dataDir, 'rtiqa-store.json');
    this.backupPath = path.join(this.dataDir, 'rtiqa-store.backup.json');
    // Report ONLY the verified active backend — switches to 'postgres' ONLY after a real DB ping succeeds!
    this.backendMode = 'local-atomic-json';
    this.store = this.loadWithRecovery();
  }

  public async tryEnablePostgres(connectionString = process.env.DATABASE_URL || ''): Promise<boolean> {
    if (!connectionString) return false;
    const adapter = new PostgresAdapter();
    const ok = await adapter.connectAndBootstrap(connectionString);
    if (ok) {
      this.pgAdapter = adapter;
      this.backendMode = 'postgres';
      try {
        const remote = await adapter.loadSnapshot(this.store);
        if (remote && Object.keys(remote.accounts).length > 0) {
          this.store.accounts = remote.accounts;
          this.store.sessions = remote.sessions;
          this.store.clubs = Object.keys(remote.clubs).length > 0 ? remote.clubs : this.store.clubs;
          if (remote.tournaments.length > 0) this.store.tournaments = remote.tournaments;
          if (remote.matchRecords.length > 0) this.store.matchRecords = remote.matchRecords;
          if (remote.safetyReports.length > 0) this.store.safetyReports = remote.safetyReports;
          if (remote.safetyAppeals && remote.safetyAppeals.length > 0) this.store.safetyAppeals = remote.safetyAppeals;
          if (remote.globalEvents.length > 0) this.store.globalEvents = remote.globalEvents;
          if (remote.cityIncidents.length > 0) this.store.cityIncidents = remote.cityIncidents;
          if (remote.arenaRobots.length > 0) this.store.arenaRobots = remote.arenaRobots;
          if (remote.antiCheatEvents.length > 0) this.store.antiCheatEvents = remote.antiCheatEvents;
          if (remote.worldFeed.length > 0) this.store.worldFeed = remote.worldFeed;
          if (remote.processedSyncKeyMap) this.store.processedSyncKeyMap = remote.processedSyncKeyMap;
          if (remote.processedChallengeMap) {
            this.store.processedChallengeMap = remote.processedChallengeMap;
            this.store.processedLearningChallengeIds = Object.keys(remote.processedChallengeMap);
          }
          this.hydrateLegacySessions(this.store);
        }
      } catch (err) {
        // Keep current in-memory store if initial hydration query fails
        this.saveErrors += 1;
        this.lastPgError = err instanceof Error ? err.message : String(err);
        console.error('[persistence] PostgreSQL hydration failed:', this.lastPgError);
      }
      return true;
    }
    return false;
  }

  public findAccountByHandle(handle: string): ExplorerAccount | null {
    const clean = normalizeHandle(handle);
    if (clean.length < 3) return null;
    for (const acc of Object.values(this.store.accounts)) {
      if (acc.handle && acc.handle.toLowerCase() === clean) return acc;
    }
    return null;
  }

  public async close(): Promise<void> {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.flushNow();
    if (this.pgAdapter) {
      await this.pgWriteChain.catch(() => {});
      await this.pgAdapter.upsertSnapshotInTransaction(this.store).catch((err) => {
        this.saveErrors += 1;
        this.lastPgError = err instanceof Error ? err.message : String(err);
        console.error('[persistence] PostgreSQL final flush failed:', this.lastPgError);
      });
      await this.pgAdapter.close();
      this.pgAdapter = null;
    }
  }

  private tryReadJson(filePath: string): PersistedStore | null {
    try {
      if (!fs.existsSync(filePath)) return null;
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedStore>;
      if (!parsed || typeof parsed !== 'object' || !parsed.accounts || !parsed.clubs) return null;
      return {
        ...createInitialStore(),
        ...parsed,
        matchRecords: Array.isArray(parsed.matchRecords) ? parsed.matchRecords : [],
        antiCheatEvents: Array.isArray(parsed.antiCheatEvents) ? parsed.antiCheatEvents : [],
        processedSyncKeys: Array.isArray(parsed.processedSyncKeys) ? parsed.processedSyncKeys : [],
        processedLearningChallengeIds: Array.isArray(parsed.processedLearningChallengeIds)
          ? parsed.processedLearningChallengeIds
          : [],
        processedSyncKeyMap:
          parsed.processedSyncKeyMap && typeof parsed.processedSyncKeyMap === 'object'
            ? parsed.processedSyncKeyMap
            : {},
        processedChallengeMap:
          parsed.processedChallengeMap && typeof parsed.processedChallengeMap === 'object'
            ? parsed.processedChallengeMap
            : {},
        worldFeed: Array.isArray(parsed.worldFeed) ? parsed.worldFeed : [],
        globalEvents:
          Array.isArray(parsed.globalEvents) && parsed.globalEvents.length > 0
            ? parsed.globalEvents
            : createInitialStore().globalEvents,
        cityIncidents:
          Array.isArray(parsed.cityIncidents) && parsed.cityIncidents.length > 0
            ? parsed.cityIncidents
            : createInitialStore().cityIncidents,
        arenaRobots:
          Array.isArray(parsed.arenaRobots) && parsed.arenaRobots.length > 0
            ? parsed.arenaRobots
            : createInitialStore().arenaRobots,
        sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
        safetyReports: Array.isArray(parsed.safetyReports) ? parsed.safetyReports : [],
        safetyAppeals: Array.isArray(parsed.safetyAppeals) ? parsed.safetyAppeals : [],
      };
    } catch {
      return null;
    }
  }

  private quarantineCorruptFile(filePath: string): void {
    try {
      if (!fs.existsSync(filePath)) return;
      const dest = `${filePath}.corrupt.${Date.now()}`;
      fs.copyFileSync(filePath, dest);
      this.corruptedQuarantinePath = dest;
    } catch {
      // Best-effort forensic copy
    }
  }

  private loadWithRecovery(): PersistedStore {
    const primaryExists = fs.existsSync(this.storePath);
    const primary = this.tryReadJson(this.storePath);
    if (primary) return this.hydrateLegacySessions(primary);

    const backupExists = fs.existsSync(this.backupPath);
    const backup = this.tryReadJson(this.backupPath);
    if (backup) {
      this.recoveredFromBackup = true;
      if (primaryExists) this.quarantineCorruptFile(this.storePath);
      return this.hydrateLegacySessions(backup);
    }

    // NEVER silently wipe/overwrite existing corrupt data files!
    if (primaryExists || backupExists) {
      this.storageHealthy = false;
      if (primaryExists) this.quarantineCorruptFile(this.storePath);
      if (backupExists) this.quarantineCorruptFile(this.backupPath);
    }
    return createInitialStore();
  }

  private hydrateLegacySessions(store: PersistedStore): PersistedStore {
    const now = Date.now();
    if (!store.sessions) store.sessions = {};
    if (!store.processedSyncKeyMap) store.processedSyncKeyMap = {};
    if (!store.processedChallengeMap) store.processedChallengeMap = {};
    // Hydrate legacy arrays into TTL maps so previously processed tokens stay blocked
    for (const k of store.processedSyncKeys) {
      if (!store.processedSyncKeyMap[k]) store.processedSyncKeyMap[k] = now + SESSION_TTL_MS;
    }
    for (const id of store.processedLearningChallengeIds) {
      if (!store.processedChallengeMap[id]) store.processedChallengeMap[id] = now + SESSION_TTL_MS;
    }
    if (!Array.isArray(store.safetyReports)) store.safetyReports = [];
    if (!Array.isArray(store.safetyAppeals)) store.safetyAppeals = [];
    for (const acc of Object.values(store.accounts)) {
      if (!Array.isArray(acc.incomingFriendRequests)) acc.incomingFriendRequests = [];
      if (!Array.isArray(acc.outgoingFriendRequests)) acc.outgoingFriendRequests = [];
      if (!Array.isArray(acc.blockedIds)) acc.blockedIds = [];
      if (acc.tokenHash && !store.sessions[acc.tokenHash]) {
        store.sessions[acc.tokenHash] = {
          tokenHash: acc.tokenHash,
          accountId: acc.id,
          createdAt: acc.createdAt || now,
          lastSeenAt: acc.lastSeenAt || now,
          expiresAt: (acc.lastSeenAt || now) + SESSION_TTL_MS,
        };
      }
    }
    return store;
  }

  public scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.flushNow();
    }, 300);
  }

  public flushNow(): void {
    // Refuse to overwrite quarantined corrupt primary/backup files until operator investigates!
    if (!this.storageHealthy) {
      this.saveErrors += 1;
      return;
    }
    try {
      fs.mkdirSync(this.dataDir, { recursive: true });
      const payload = JSON.stringify(this.store);
      const tmp = `${this.storePath}.tmp`;
      fs.writeFileSync(tmp, payload, 'utf8');
      fs.renameSync(tmp, this.storePath);
      const now = Date.now();
      this.lastFlushAt = now;
      this.flushCount += 1;
      if (now - this.lastBackupAt > 15_000) {
        this.lastBackupAt = now;
        const bakTmp = `${this.backupPath}.tmp`;
        fs.writeFileSync(bakTmp, payload, 'utf8');
        fs.renameSync(bakTmp, this.backupPath);
      }
      if (this.pgAdapter?.connected) {
        this.pgDirty = true;
        this.pgWriteChain = this.pgWriteChain
          .then(async () => {
            if (!this.pgDirty || !this.pgAdapter?.connected) return;
            this.pgDirty = false;
            try {
              await this.pgAdapter.upsertSnapshotInTransaction(this.store);
              this.lastPgError = null;
            } catch (err) {
              // Preserve dirty flag so the next flush retries failed writes cleanly
              this.pgDirty = true;
              this.saveErrors += 1;
              this.lastPgError = err instanceof Error ? err.message : String(err);
              console.error('[persistence] PostgreSQL flush failed:', this.lastPgError);
              throw err;
            }
          })
          .catch(() => {
            // Error already recorded and logged above
          });
      }
    } catch {
      this.saveErrors += 1;
    }
  }

  public isSessionHashActive(tokenHash: string): boolean {
    if (!tokenHash) return false;
    const sess = Object.hasOwn(this.store.sessions, tokenHash) ? this.store.sessions[tokenHash] : undefined;
    if (!sess || sess.revokedAt) return false;
    if (sess.expiresAt <= Date.now()) {
      sess.revokedAt = Date.now();
      return false;
    }
    return true;
  }

  public async waitForPgFlush(): Promise<void> {
    await this.pgWriteChain;
  }

  public async isReady(): Promise<{ ok: boolean; postgresOk: boolean | null }> {
    if (!this.storageHealthy) return { ok: false, postgresOk: this.pgAdapter ? false : null };
    if (this.pgAdapter) {
      const pgOk = await this.pgAdapter.ping();
      return { ok: pgOk, postgresOk: pgOk };
    }
    return { ok: true, postgresOk: null };
  }

  public createSession(accountId: string, deviceLabel?: string): { token: string; session: ExplorerSessionRecord } {
    const token = crypto.randomBytes(24).toString('hex');
    const tokenHash = hashToken(token);
    const now = Date.now();
    const session: ExplorerSessionRecord = {
      tokenHash,
      accountId,
      deviceLabel: deviceLabel ? String(deviceLabel).slice(0, 48) : undefined,
      createdAt: now,
      lastSeenAt: now,
      expiresAt: now + SESSION_TTL_MS,
    };
    this.store.sessions[tokenHash] = session;
    const acc = this.store.accounts[accountId];
    if (acc) acc.tokenHash = tokenHash;
    this.pruneExpiredSessions(now);
    return { token, session };
  }

  public revokeSession(token: string): boolean {
    if (!token) return false;
    const targetHash = hashToken(token);
    const sess = Object.hasOwn(this.store.sessions, targetHash) ? this.store.sessions[targetHash] : undefined;
    if (!sess || sess.revokedAt) return false;
    sess.revokedAt = Date.now();
    return true;
  }

  public revokeAllSessionsForAccount(accountId: string): number {
    const now = Date.now();
    let count = 0;
    for (const sess of Object.values(this.store.sessions)) {
      if (sess.accountId === accountId && !sess.revokedAt) {
        sess.revokedAt = now;
        count += 1;
      }
    }
    return count;
  }

  public pruneExpiredSessions(now = Date.now()): void {
    const entries = Object.entries(this.store.sessions);
    if (entries.length < 5000) return;
    for (const [k, s] of entries) {
      if (s.revokedAt || s.expiresAt <= now) {
        delete this.store.sessions[k];
      }
    }
  }

  public findAccountByToken(token: string): ExplorerAccount | null {
    if (!token || typeof token !== 'string' || token.length < 16) return null;
    const targetHash = hashToken(token);
    const sess = Object.hasOwn(this.store.sessions, targetHash) ? this.store.sessions[targetHash] : undefined;
    if (!sess || sess.revokedAt) return null;
    const now = Date.now();
    if (sess.expiresAt <= now) {
      sess.revokedAt = now;
      return null;
    }
    try {
      const a = Buffer.from(sess.tokenHash, 'hex');
      const b = Buffer.from(targetHash, 'hex');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    } catch {
      return null;
    }
    const acc = Object.hasOwn(this.store.accounts, sess.accountId)
      ? this.store.accounts[sess.accountId]
      : undefined;
    if (!acc) return null;
    sess.lastSeenAt = now;
    acc.lastSeenAt = now;
    return acc;
  }

  public logAntiCheat(accountId: string, type: string, detail: string): void {
    this.store.antiCheatEvents.push({
      accountId,
      type,
      detail: detail.slice(0, 120),
      at: Date.now(),
    });
    if (this.store.antiCheatEvents.length > 300) {
      this.store.antiCheatEvents = this.store.antiCheatEvents.slice(-300);
    }
  }

  public isSyncKeyProcessed(key: string): boolean {
    if (!key) return true;
    const map = this.store.processedSyncKeyMap ?? (this.store.processedSyncKeyMap = {});
    const exp = Object.hasOwn(map, key) ? map[key] : 0;
    if (exp > Date.now()) return true;
    return this.store.processedSyncKeys.includes(key);
  }

  public markSyncKeyProcessed(key: string, ttlMs = SESSION_TTL_MS): void {
    const now = Date.now();
    const map = this.store.processedSyncKeyMap ?? (this.store.processedSyncKeyMap = {});
    map[key] = now + ttlMs;
    const entries = Object.entries(map);
    if (entries.length > 5000) {
      for (const [k, exp] of entries) {
        if (exp <= now) delete map[k];
      }
    }
    this.store.processedSyncKeys.push(key);
    if (this.store.processedSyncKeys.length > 500) {
      this.store.processedSyncKeys = this.store.processedSyncKeys.slice(-500);
    }
  }

  public isChallengeProcessed(challengeId: string): boolean {
    if (!challengeId) return true;
    const map = this.store.processedChallengeMap ?? (this.store.processedChallengeMap = {});
    const exp = Object.hasOwn(map, challengeId) ? map[challengeId] : 0;
    if (exp > Date.now()) return true;
    return this.store.processedLearningChallengeIds.includes(challengeId);
  }

  public markChallengeProcessed(challengeId: string, expiresAt: number): void {
    const now = Date.now();
    const map = this.store.processedChallengeMap ?? (this.store.processedChallengeMap = {});
    // Keep challenge marked for at least 15 minutes past expiry so unexpired replays never succeed
    map[challengeId] = Math.max(now + 15 * 60_000, expiresAt + 60_000);
    const entries = Object.entries(map);
    if (entries.length > 5000) {
      for (const [k, exp] of entries) {
        if (exp <= now) delete map[k];
      }
    }
    this.store.processedLearningChallengeIds.push(challengeId);
    if (this.store.processedLearningChallengeIds.length > 1000) {
      this.store.processedLearningChallengeIds = this.store.processedLearningChallengeIds.slice(-1000);
    }
  }

  public appendMatchRecord(record: MatchHistoryRecord): void {
    this.store.matchRecords.push(record);
    if (this.store.matchRecords.length > 5000) {
      this.store.matchRecords = this.store.matchRecords.slice(-5000);
    }
  }

  public getAccountRecords(accountId: string, limit = 25): MatchHistoryRecord[] {
    return this.store.matchRecords
      .filter((r) => r.accountId === accountId)
      .slice(-limit)
      .reverse();
  }

  public pushWorldFeed(entry: Omit<WorldFeedEntry, 'id' | 'at'>): void {
    this.store.worldFeed.push({
      id: `wf-${crypto.randomBytes(4).toString('hex')}`,
      at: Date.now(),
      ...entry,
    });
    if (this.store.worldFeed.length > 40) {
      this.store.worldFeed = this.store.worldFeed.slice(-40);
    }
  }
}

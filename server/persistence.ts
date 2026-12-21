import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export type AgeBracket = 'child' | 'teen' | 'adult';
export type MatchMode = 'solo' | 'duo' | 'squad' | 'explore';
export type MapId = 'metropolis' | 'island';

export interface ExplorerAccount {
  id: string;
  tokenHash: string;
  token?: string;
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
  registeredTournaments: string[];
  completedDailyIds: string[];
  createdAt: number;
  lastSeenAt: number;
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
  antiCheatEvents: { type: string; accountId: string; detail: string; at: number }[];
  reportsCount: number;
}

const DATA_DIR = process.env.RTIQA_DATA_DIR
  ? path.resolve(process.env.RTIQA_DATA_DIR)
  : path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'rtiqa-store.json');
const BACKUP_PATH = path.join(DATA_DIR, 'rtiqa-store.backup.json');

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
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
    antiCheatEvents: [],
    reportsCount: 0,
  };
}

export class PersistenceManager {
  public readonly store: PersistedStore;
  public readonly backendMode: 'local-atomic-json' | 'postgres-ready' | 'ktor-bridge-ready';
  private saveTimer: NodeJS.Timeout | null = null;
  private lastBackupAt = 0;

  constructor() {
    this.backendMode = process.env.RTIQA_BACKEND_URL
      ? 'ktor-bridge-ready'
      : process.env.DATABASE_URL
        ? 'postgres-ready'
        : 'local-atomic-json';
    this.store = this.loadWithRecovery();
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
      };
    } catch {
      return null;
    }
  }

  private loadWithRecovery(): PersistedStore {
    const primary = this.tryReadJson(STORE_PATH);
    if (primary) return primary;
    const backup = this.tryReadJson(BACKUP_PATH);
    if (backup) return backup;
    return createInitialStore();
  }

  public scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.flushNow();
    }, 300);
  }

  public flushNow(): void {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const payload = JSON.stringify(this.store, null, 2);
      const tmp = `${STORE_PATH}.tmp`;
      fs.writeFileSync(tmp, payload, 'utf8');
      fs.renameSync(tmp, STORE_PATH);
      const now = Date.now();
      if (now - this.lastBackupAt > 15_000) {
        this.lastBackupAt = now;
        fs.writeFileSync(BACKUP_PATH, payload, 'utf8');
      }
    } catch {
      // Ignore write failures on read-only filesystems
    }
  }

  public findAccountByToken(token: string): ExplorerAccount | null {
    if (!token) return null;
    const targetHash = hashToken(token);
    for (const acc of Object.values(this.store.accounts)) {
      if (acc.tokenHash === targetHash) {
        acc.lastSeenAt = Date.now();
        return acc;
      }
    }
    return null;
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

  public getAccountRecords(accountId: string, limit = 25): MatchHistoryRecord[] {
    return this.store.matchRecords
      .filter((r) => r.accountId === accountId)
      .slice(-limit)
      .reverse();
  }
}

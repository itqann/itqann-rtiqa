import express, { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import {
  AgeBracket,
  EducationProgressSnapshot,
  ExplorerAccount,
  generateRecoveryCode,
  hashIpForAbuse,
  hashPassword,
  hashToken,
  MapId,
  MatchMode,
  normalizeHandle,
  normalizeRecoveryCode,
  PersistenceManager,
  SafetyAppealRecord,
  SafetyReportCategory,
  SafetyReportRecord,
  SESSION_TTL_MS,
  verifyPassword,
} from './server/persistence';
import {
  sanitizeClubDescription,
  sanitizeDisplayName,
  sanitizeFeedAnnouncement,
  sanitizeReportReason,
} from './server/moderation';
import { AuthoritativeRoom } from './server/matchRoomEngine';
import {
  ArenaRobotSnapshot,
  EnergyPolicy,
  ObstaclePolicy,
  RivalPolicy,
  RobotBehaviorId,
  simulateRobotArenaMatch,
} from './src/core/advancedAiSystems';
import {
  ALL_DISCIPLINES,
  canChallengePlayer,
  evaluateScientificExchange,
  extractTemporaryLootDrop,
  ScientificDiscipline,
} from './src/core/scientificCombatEngine';
import {
  evaluateRigState,
  getSeededRigById,
} from './src/core/inWorldSimulationEngine';
import {
  createInitialGrandAdventureProgress,
  getGrandAdventureById,
  solveGrandAdventureStage,
} from './src/core/grandAdventuresEngine';
import {
  completeKnowledgeNode,
  getKnowledgeNodeById,
  KnowledgeProgressMap,
} from './src/core/knowledgeTreeEngine';
import { WORLD_HALF_SIZE } from './src/core/catalog';

import {
  getTrustedClientIp,
  isOriginMatchesRequest,
  isTrustedSecureRequest,
  parseAllowedOrigins,
  resolveTrustProxyHops,
} from './server/proxyTrust';

const localEnvPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(localEnvPath)) {
  try {
    (process as unknown as { loadEnvFile?: (p: string) => void }).loadEnvFile?.(localEnvPath);
  } catch {
    // Ignore malformed optional local .env
  }
}

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';
const TRUST_PROXY_HOPS = resolveTrustProxyHops(process.env.RTIQA_TRUST_PROXY, isProd);
const ALLOWED_ORIGINS = parseAllowedOrigins(process.env.RTIQA_ALLOWED_ORIGINS);
const SIGNING_SECRET = process.env.RTIQA_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');
const MODERATION_SECRET = process.env.RTIQA_MODERATION_SECRET || '';
const MAX_ACCOUNTS = 100_000;
const MAX_WS_PER_IP = Math.max(4, Number(process.env.RTIQA_MAX_WS_PER_IP || 12));
const MAX_SAFETY_REPORTS = 500;

type LearningChallengeKind = 'grand_stage' | 'rig_calibration' | 'knowledge_node';

interface SignedLearningChallenge {
  challengeId: string;
  accountId: string;
  kind: LearningChallengeKind;
  targetId: string;
  stageIndex: number;
  seed: number;
  issuedAt: number;
  expiresAt: number;
  sig: string;
}

function canonicalChallengeString(c: Omit<SignedLearningChallenge, 'sig'>): string {
  return `${c.challengeId}:${c.accountId}:${c.kind}:${c.targetId}:${c.stageIndex}:${c.seed}:${c.issuedAt}:${c.expiresAt}`;
}

function signLearningChallenge(c: Omit<SignedLearningChallenge, 'sig'>): string {
  return crypto.createHmac('sha256', SIGNING_SECRET).update(canonicalChallengeString(c)).digest('hex');
}

function verifyLearningSignature(c: SignedLearningChallenge): boolean {
  if (!c.sig || typeof c.sig !== 'string' || c.sig.length !== 64) return false;
  const expected = signLearningChallenge({
    challengeId: c.challengeId,
    accountId: c.accountId,
    kind: c.kind,
    targetId: c.targetId,
    stageIndex: c.stageIndex,
    seed: c.seed,
    issuedAt: c.issuedAt,
    expiresAt: c.expiresAt,
  });
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(c.sig, 'hex'));
  } catch {
    return false;
  }
}

function ensureEducationState(acc: ExplorerAccount): EducationProgressSnapshot {
  if (!acc.profileState) {
    acc.profileState = {
      practiceXp: 0,
      coins: 160,
      gems: 10,
      appearance: {},
      homeState: {},
      updatedAt: Date.now(),
    };
  }
  if (!acc.profileState.educationState) {
    const emptyGrand = createInitialGrandAdventureProgress();
    acc.profileState.educationState = {
      completedRigs: [],
      grandAdventureProgress: {
        completedStageKeys: [...emptyGrand.completedStageKeys],
        completedAdventureIds: [...emptyGrand.completedAdventureIds],
        discoveredSecrets: [...emptyGrand.discoveredSecrets],
        unlockedHiddenLabs: [...emptyGrand.unlockedHiddenLabs],
      },
      knowledgeNodeIds: [],
      rareTools: [],
      verifiedXp: 0,
      updatedAt: Date.now(),
    };
  }
  return acc.profileState.educationState;
}

const persistence = new PersistenceManager();
const store = persistence.store;

const SAFE_PRESET_MESSAGES: Record<string, { ar: string; en: string }> = {
  hello: { ar: 'مرحبًا أيها المستكشفون!', en: 'Hello, Explorers!' },
  lets_go: { ar: 'لننطلق نحو الأكاديمية!', en: 'Let us head to the Academy!' },
  need_shield: { ar: 'أحتاج خلية درع أو دعمًا!', en: 'I need a Shield Cell or backup!' },
  help_revive: { ar: 'سأقوم بإنقاذك حالًا!', en: 'On my way to revive you!' },
  airdrop: { ar: 'إمداد جوي نادر في الأفق!', en: 'Rare airdrop spotted!' },
  gg: { ar: 'مواجهة علمية رائعة!', en: 'Great scientific duel!' },
};

const DAILY_EVENTS = [
  {
    id: 'daily-optics-3',
    titleAr: 'خبير البصريات اليومي',
    titleEn: 'Daily Optics Specialist',
    descAr: 'حقق فوزين في المواجهات العلمية أو فعّل الرنين المضاد ×1.6.',
    descEn: 'Win 2 scientific duels or trigger Counter ×1.6 resonance.',
    rewardXp: 240,
    rewardRating: 25,
    kind: 'duel',
  },
  {
    id: 'daily-rescue-1',
    titleAr: 'بطل الإنقاذ والتعاون',
    titleEn: 'Rescue & Teamwork Hero',
    descAr: 'أنقذ أو استدعِ زميلًا واحدًا على الأقل في نمط ثنائي أو رباعي.',
    descEn: 'Revive or recall at least 1 teammate in Duo or Squad mode.',
    rewardXp: 200,
    rewardRating: 20,
    kind: 'team',
  },
  {
    id: 'daily-island-explore',
    titleAr: 'مستكشف أرخبيل الأفق',
    titleEn: 'Horizon Archipelago Scout',
    descAr: 'اقطع مسافة 250 مترًا عبر الخريطة واجمع 3 معدات نادرة.',
    descEn: 'Travel 250m across the world and gather 3 rare gear pieces.',
    rewardXp: 180,
    rewardRating: 15,
    kind: 'explore',
  },
];

function ensureSocialState(acc: ExplorerAccount): void {
  if (!Array.isArray(acc.friends)) acc.friends = [];
  if (!Array.isArray(acc.incomingFriendRequests)) acc.incomingFriendRequests = [];
  if (!Array.isArray(acc.outgoingFriendRequests)) acc.outgoingFriendRequests = [];
  if (!Array.isArray(acc.blockedIds)) acc.blockedIds = [];
}

function isBlockedBetween(a: ExplorerAccount, b: ExplorerAccount): boolean {
  ensureSocialState(a);
  ensureSocialState(b);
  return (a.blockedIds?.includes(b.id) ?? false) || (b.blockedIds?.includes(a.id) ?? false);
}

function areAgeBracketsCompatibleForPublicPlay(a: AgeBracket, b: AgeBracket): boolean {
  // Strictly prevent mixing children and adults in public matchmaking/rooms/friend requests.
  if ((a === 'child' && b === 'adult') || (a === 'adult' && b === 'child')) return false;
  return true;
}

function isModeratorAuthorized(req: Request): { ok: boolean; status: number; error: string } {
  if (!MODERATION_SECRET) {
    return { ok: false, status: 503, error: 'moderation_not_configured' };
  }
  const provided = String(req.headers['x-moderation-key'] || '');
  if (!provided || provided.length !== MODERATION_SECRET.length) {
    return { ok: false, status: 403, error: 'forbidden' };
  }
  try {
    const ok = crypto.timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(MODERATION_SECRET, 'utf8'));
    return ok ? { ok: true, status: 200, error: '' } : { ok: false, status: 403, error: 'forbidden' };
  } catch {
    return { ok: false, status: 403, error: 'forbidden' };
  }
}

function getRankTier(rating: number): { id: string; ar: string; en: string; color: string } {
  if (rating >= 1800) return { id: 'scholar', ar: 'العالِم الأعظم', en: 'Grand Scholar', color: '#f59e0b' };
  if (rating >= 1550) return { id: 'diamond', ar: 'ماسي', en: 'Diamond', color: '#38bdf8' };
  if (rating >= 1350) return { id: 'platinum', ar: 'بلاتيني', en: 'Platinum', color: '#2dd4bf' };
  if (rating >= 1200) return { id: 'gold', ar: 'ذهبي', en: 'Gold', color: '#fbbf24' };
  if (rating >= 1050) return { id: 'silver', ar: 'فضي', en: 'Silver', color: '#cbd5e1' };
  return { id: 'bronze', ar: 'برونزي', en: 'Bronze', color: '#fb923c' };
}

const SESSION_COOKIE_NAME = 'rtiqa_session';

function parseCookieHeader(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function isSecureRequest(req: Request): boolean {
  return isTrustedSecureRequest(req, TRUST_PROXY_HOPS);
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const secure = isSecureRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const secure = isSecureRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function getSessionTokenFromReq(req: Request): string {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    const bearer = header.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || '';
}

function isAccountMuted(acc: ExplorerAccount): boolean {
  return Boolean(acc.chatMutedUntil && acc.chatMutedUntil > Date.now());
}

function getAuthAccount(req: Request): ExplorerAccount | null {
  const token = getSessionTokenFromReq(req);
  return persistence.findAccountByToken(token);
}

function publicAccountView(acc: ExplorerAccount) {
  return {
    id: acc.id,
    handle: acc.handle ?? null,
    isPermanent: Boolean(acc.isPermanent),
    hasRecoveryCode: Boolean(acc.recoveryCodeHash),
    moderationFlagged: Boolean(acc.moderationFlagged),
    chatMutedUntil: acc.chatMutedUntil && acc.chatMutedUntil > Date.now() ? acc.chatMutedUntil : null,
    displayName: acc.displayName,
    countryCode: acc.countryCode,
    ageBracket: acc.ageBracket,
    safeMode: acc.safeMode,
    rating: acc.rating,
    rank: getRankTier(acc.rating),
    seasonXp: acc.seasonXp,
    wins: acc.wins,
    matches: acc.matches,
    duelsWon: acc.duelsWon,
    rescues: acc.rescues,
    clubId: acc.clubId,
    friends: acc.friends,
    registeredTournaments: acc.registeredTournaments,
    completedDailyIds: acc.completedDailyIds,
    profileState: acc.profileState ?? null,
  };
}

const rooms = new Map<string, AuthoritativeRoom>();
const matchmakingQueue = new Map<string, { playerId: string; ws: WebSocket; mode: MatchMode; mapId: MapId; jacketColor: string; queuedAt: number }>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = 'RTQ-';
    for (let i = 0; i < 6; i++) code += chars[crypto.randomInt(0, chars.length)];
    if (!rooms.has(code)) return code;
  }
  return `RTQ-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function createRoom(hostId: string, isPublic: boolean, mode: MatchMode, mapId: MapId, maxPlayers = 100): AuthoritativeRoom {
  const code = generateRoomCode();
  const room = new AuthoritativeRoom(
    code,
    hostId,
    isPublic,
    mode,
    mapId,
    persistence,
    (emptyCode) => {
      rooms.delete(emptyCode);
    },
    maxPlayers,
  );
  rooms.set(code, room);
  return room;
}

function pickCompatibleBatch<T extends { playerId: string }>(entries: T[], maxBatch = 8): T[] {
  const batch: T[] = [];
  for (const cand of entries) {
    const candAcc = store.accounts[cand.playerId];
    if (!candAcc) continue;
    const conflict = batch.some((picked) => {
      const pickedAcc = store.accounts[picked.playerId];
      if (!pickedAcc) return false;
      return isBlockedBetween(candAcc, pickedAcc) || !areAgeBracketsCompatibleForPublicPlay(candAcc.ageBracket, pickedAcc.ageBracket);
    });
    if (conflict) continue;
    batch.push(cand);
    if (batch.length >= maxBatch) break;
  }
  return batch;
}

function tryProcessMatchmaking(): void {
  if (matchmakingQueue.size === 0) return;
  const now = Date.now();
  // Drop disconnected sockets before grouping
  for (const [pid, entry] of matchmakingQueue) {
    if (entry.ws.readyState !== WebSocket.OPEN) matchmakingQueue.delete(pid);
  }
  // Group strictly by mode:mapId:ageBracket first to keep peers of similar age/level together
  const bracketGroups = new Map<string, Array<{ playerId: string; ws: WebSocket; mode: MatchMode; mapId: MapId; jacketColor: string; queuedAt: number }>>();
  for (const entry of matchmakingQueue.values()) {
    const acc = store.accounts[entry.playerId];
    const age = acc?.ageBracket ?? 'teen';
    const key = `${entry.mode}:${entry.mapId}:${age}`;
    const arr = bracketGroups.get(key) ?? [];
    arr.push(entry);
    bracketGroups.set(key, arr);
  }
  for (const entries of bracketGroups.values()) {
    // Sort by rating so close skill levels match together first
    entries.sort((a, b) => (store.accounts[a.playerId]?.rating ?? 1000) - (store.accounts[b.playerId]?.rating ?? 1000));
    const mmBatch = Math.max(8, Math.min(100, Number(process.env.RTIQA_MM_BATCH || 16)));
    while (entries.length >= 2) {
      const batch = pickCompatibleBatch(entries, mmBatch);
      if (batch.length < 2) break;
      const pickedIds = new Set(batch.map((b) => b.playerId));
      const room = createRoom(batch[0].playerId, true, batch[0].mode, batch[0].mapId, Math.max(16, mmBatch));
      for (const item of batch) {
        matchmakingQueue.delete(item.playerId);
        const acc = store.accounts[item.playerId];
        if (!acc) continue;
        room.addHumanPlayer(acc.id, acc.displayName, item.jacketColor, item.ws, {
          ageBracket: acc.ageBracket,
          rating: acc.rating,
          verifiedKnowledgeNodeIds: acc.profileState?.educationState?.knowledgeNodeIds ?? [],
        });
        room.sendTo(acc.id, { type: 'matchmaking:matched', roomCode: room.code });
      }
      room.startMatch(true);
      for (let i = entries.length - 1; i >= 0; i--) {
        if (pickedIds.has(entries[i].playerId)) entries.splice(i, 1);
      }
    }
  }
  // Fallback batch for players waiting >= 8s across adjacent compatible age brackets (never mixing child + adult)
  const fallbackGroups = new Map<string, Array<{ playerId: string; ws: WebSocket; mode: MatchMode; mapId: MapId; jacketColor: string; queuedAt: number }>>();
  for (const entry of matchmakingQueue.values()) {
    if (now - entry.queuedAt < 8_000) continue;
    const key = `${entry.mode}:${entry.mapId}`;
    const arr = fallbackGroups.get(key) ?? [];
    arr.push(entry);
    fallbackGroups.set(key, arr);
  }
  for (const entries of fallbackGroups.values()) {
    const mmBatch = Math.max(8, Math.min(100, Number(process.env.RTIQA_MM_BATCH || 16)));
    while (entries.length >= 2) {
      const batch = pickCompatibleBatch(entries, mmBatch);
      if (batch.length < 2) break;
      const pickedIds = new Set(batch.map((b) => b.playerId));
      const room = createRoom(batch[0].playerId, true, batch[0].mode, batch[0].mapId, Math.max(16, mmBatch));
      for (const item of batch) {
        matchmakingQueue.delete(item.playerId);
        const acc = store.accounts[item.playerId];
        if (!acc) continue;
        room.addHumanPlayer(acc.id, acc.displayName, item.jacketColor, item.ws, {
          ageBracket: acc.ageBracket,
          rating: acc.rating,
          verifiedKnowledgeNodeIds: acc.profileState?.educationState?.knowledgeNodeIds ?? [],
        });
        room.sendTo(acc.id, { type: 'matchmaking:matched', roomCode: room.code });
      }
      room.startMatch(true);
      for (let i = entries.length - 1; i >= 0; i--) {
        if (pickedIds.has(entries[i].playerId)) entries.splice(i, 1);
      }
    }
  }
}

const matchmakingTimer = setInterval(tryProcessMatchmaking, 1500);

async function createServer() {
  if (process.env.DATABASE_URL) {
    const pgOk = await persistence.tryEnablePostgres(process.env.DATABASE_URL);
    console.log(JSON.stringify({ event: 'storage_init', backendMode: persistence.backendMode, postgresConnected: pgOk }));
  }
  const app = express();
  app.use(express.json({ limit: '64kb' }));
  let activeWss: WebSocketServer | null = null;
  const broadcastWorldWs = (payload: object) => {
    if (!activeWss) return;
    const raw = JSON.stringify(payload);
    for (const client of activeWss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(raw);
      }
    }
  };
  const learningWrongLockouts = new Map<string, { fails: number; lockedUntil: number }>();

  app.set('trust proxy', TRUST_PROXY_HOPS > 0 ? TRUST_PROXY_HOPS : false);

  app.use((req, res, next) => {
    const reqOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    if (reqOrigin && ALLOWED_ORIGINS.has(reqOrigin.toLowerCase())) {
      res.setHeader('Access-Control-Allow-Origin', reqOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self' ws: wss:; worker-src 'self' blob:; media-src 'self' blob:; object-src 'none'; base-uri 'self'",
    );
    if (isProd) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // Separate per-IP sliding-window (60s) rate-limit buckets so static/Vite
  // module loads NEVER starve /api/* or trigger false 429s on auth routes.
  const makeRateBucket = (maxPerMinute: number) => {
    const map = new Map<string, { count: number; resetAt: number }>();
    return (key: string, now: number): { allowed: boolean; retryAfterSec: number } => {
      let rec = map.get(key);
      if (!rec || now > rec.resetAt) {
        rec = { count: 0, resetAt: now + 60_000 };
        if (map.size > 5000) {
          for (const [k, v] of map) {
            if (now > v.resetAt) map.delete(k);
          }
          if (map.size > 5000) map.clear();
        }
        map.set(key, rec);
      }
      rec.count += 1;
      if (rec.count > maxPerMinute) {
        return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((rec.resetAt - now) / 1000)) };
      }
      return { allowed: true, retryAfterSec: 0 };
    };
  };
  const checkAuthSessionLimit = makeRateBucket(20);
  const checkAuthCredLimit = makeRateBucket(10);
  const checkApiLimit = makeRateBucket(120);
  const checkStaticLimit = makeRateBucket(isProd ? 600 : 1500);
  const contributionCooldowns = new Map<string, number>();

  app.use((req, res, next) => {
    const ip = getTrustedClientIp(req, TRUST_PROXY_HOPS);
    const now = Date.now();
    const isApi = req.path.startsWith('/api/');
    const isAuthCred =
      req.method === 'POST' &&
      (req.path === '/api/v1/auth/register' ||
        req.path === '/api/v1/auth/login' ||
        req.path === '/api/v1/auth/recover' ||
        req.path === '/api/v1/auth/recovery-code/regenerate');
    const isAuthCreate = req.method === 'POST' && req.path === '/api/v1/auth/session';
    const verdict = isAuthCred
      ? checkAuthCredLimit(ip, now)
      : isAuthCreate
        ? checkAuthSessionLimit(ip, now)
        : isApi
          ? checkApiLimit(ip, now)
          : checkStaticLimit(ip, now);
    if (!verdict.allowed) {
      res.setHeader('Retry-After', String(verdict.retryAfterSec));
      res.status(429).json({ error: 'rate_limited', retryAfterSec: verdict.retryAfterSec });
      return;
    }

    // CSRF protection for cookie-authenticated mutations (POST/PUT/PATCH/DELETE).
    // Bearer-header and non-browser requests without a session cookie bypass this check.
    const isMutation = req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE';
    if (isApi && isMutation) {
      const hasBearer = (req.headers.authorization || '').startsWith('Bearer ');
      const cookies = parseCookieHeader(req.headers.cookie);
      const hasSessionCookie = Boolean(cookies[SESSION_COOKIE_NAME]);
      if (hasSessionCookie && !hasBearer) {
        const origin = String(req.headers.origin || '');
        const customHeader = String(req.headers['x-requested-with'] || '');
        const hasValidHeader = customHeader.toLowerCase() === 'rtiqa-world';
        if (origin) {
          if (!isOriginMatchesRequest(origin, req, TRUST_PROXY_HOPS, isProd, ALLOWED_ORIGINS)) {
            res.status(403).json({ error: 'csrf_origin_rejected' });
            return;
          }
        } else if (!hasValidHeader) {
          // Allow direct same-host HTTP clients only when no foreign Origin is present;
          // cross-site browsers always send Origin on POST/PUT/PATCH/DELETE.
          const secFetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
          if (secFetchSite === 'cross-site') {
            res.status(403).json({ error: 'csrf_origin_rejected' });
            return;
          }
        }
      }
    }
    next();
  });

  let isShuttingDown = false;

  app.get('/api/v1/live', (_req: Request, res: Response) => {
    res.status(200).json({ ok: true, uptimeSec: Math.floor(process.uptime()) });
  });

  app.get('/api/v1/ready', async (_req: Request, res: Response) => {
    if (isShuttingDown) {
      res.status(503).json({ ok: false, reason: 'shutting_down' });
      return;
    }
    const r = await persistence.isReady();
    res.status(r.ok ? 200 : 503).json({
      ok: r.ok,
      backendMode: persistence.backendMode,
      storageHealthy: persistence.storageHealthy,
      postgresOk: r.postgresOk,
    });
  });

  app.get('/api/v1/metrics', (req: Request, res: Response) => {
    const auth = isModeratorAuthorized(req);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const mem = process.memoryUsage();
    res.json({
      uptimeSec: Math.floor(process.uptime()),
      backendMode: persistence.backendMode,
      storageHealthy: persistence.storageHealthy,
      saveErrors: persistence.saveErrors,
      flushCount: persistence.flushCount,
      lastFlushAt: persistence.lastFlushAt,
      activeRooms: rooms.size,
      queuedPlayers: matchmakingQueue.size,
      totalAccounts: Object.keys(store.accounts).length,
      activeSessions: Object.values(store.sessions).filter((s) => !s.revokedAt && s.expiresAt > Date.now()).length,
      antiCheatEventsCount: store.antiCheatEvents.length,
      openSafetyReports: (store.safetyReports ?? []).filter((r) => r.status === 'open').length,
      openSafetyAppeals: (store.safetyAppeals ?? []).filter((a) => a.status === 'open').length,
      memoryMb: {
        rss: Math.round((mem.rss / 1048576) * 10) / 10,
        heapUsed: Math.round((mem.heapUsed / 1048576) * 10) / 10,
        heapTotal: Math.round((mem.heapTotal / 1048576) * 10) / 10,
      },
    });
  });

  app.get('/api/v1/health', (_req: Request, res: Response) => {
    const status = persistence.storageHealthy && !isShuttingDown ? 200 : 503;
    res.status(status).json({
      ok: persistence.storageHealthy && !isShuttingDown,
      serverAuthoritative: true,
      backendMode: persistence.backendMode,
      storageHealthy: persistence.storageHealthy,
      recoveredFromBackup: persistence.recoveredFromBackup,
      saveErrors: persistence.saveErrors,
      lastFlushAt: persistence.lastFlushAt,
      uptimeSec: Math.floor(process.uptime()),
      seasonNumber: store.seasonNumber,
      activeRooms: rooms.size,
      queuedPlayers: matchmakingQueue.size,
      totalExplorers: Object.keys(store.accounts).length,
      antiCheatEventsCount: store.antiCheatEvents.length,
      postgresSchemaReady: true,
      schemaPath: 'server/schema.sql',
    });
  });

  const reportCooldowns = new Map<string, number>();
  const feedCooldowns = new Map<string, number>();
  const roomJoinFails = new Map<string, { count: number; resetAt: number }>();
  const robotChallengeCooldowns = new Map<string, number>();
  const exchangeCooldowns = new Map<string, number>();
  const practiceSyncCooldowns = new Map<string, number>();

  // Child-safe account creation / update (stores SHA-256 session hash + HttpOnly cookie!)
  app.post('/api/v1/auth/session', (req: Request, res: Response) => {
    const existing = getAuthAccount(req);
    if (existing) {
      // Child-safety lock: NEVER allow self-escalation of ageBracket or disabling safeMode on minors!
      if (req.body?.ageBracket !== undefined && req.body.ageBracket !== existing.ageBracket) {
        res.status(403).json({
          error: 'age_bracket_locked',
          message: 'Age bracket cannot be changed without verified parental or admin review.',
        });
        return;
      }
      if (req.body?.safeMode === false && existing.ageBracket !== 'adult') {
        res.status(403).json({
          error: 'safe_mode_locked',
          message: 'Safe mode cannot be disabled for minor accounts.',
        });
        return;
      }
      if (typeof req.body?.displayName === 'string') {
        if (isAccountMuted(existing)) {
          res.status(403).json({ error: 'account_muted', mutedUntil: existing.chatMutedUntil });
          return;
        }
        existing.displayName = sanitizeDisplayName(req.body.displayName);
      }
      if (existing.ageBracket === 'adult' && typeof req.body?.safeMode === 'boolean') {
        existing.safeMode = req.body.safeMode;
      }
      persistence.scheduleSave();
      res.json({ account: publicAccountView(existing) });
      return;
    }

    if (Object.keys(store.accounts).length >= MAX_ACCOUNTS) {
      res.status(503).json({ error: 'capacity_reached' });
      return;
    }

    const id = `EX-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const ageBracket: AgeBracket =
      req.body?.ageBracket === 'teen' || req.body?.ageBracket === 'adult' ? req.body.ageBracket : 'child';
    const countryCode = String(req.body?.countryCode ?? 'GL')
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 2) || 'GL';

    const account: ExplorerAccount = {
      id,
      tokenHash: '',
      isPermanent: false,
      moderationFlagged: false,
      chatMutedUntil: null,
      displayName: sanitizeDisplayName(req.body?.displayName),
      countryCode,
      ageBracket,
      safeMode: true,
      rating: 1000,
      seasonXp: 0,
      wins: 0,
      matches: 0,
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
    store.accounts[id] = account;
    const { token, session } = persistence.createSession(id, String(req.headers['user-agent'] || '').slice(0, 48));
    setSessionCookie(req, res, token);
    persistence.scheduleSave();
    res.status(201).json({
      token,
      expiresAt: session.expiresAt,
      account: publicAccountView(account),
    });
  });

  const COMMON_WEAK_PASSWORDS = new Set([
    '12345678',
    '123456789',
    '1234567890',
    'password',
    'password1',
    'password123',
    'qwerty12',
    'qwerty123',
    'aaaaaaaa',
    'rtiqa123',
  ]);
  const isWeakPassword = (pw: string, handle: string): boolean => {
    const low = pw.toLowerCase();
    if (pw.length < 8 || pw.length > 128) return true;
    if (COMMON_WEAK_PASSWORDS.has(low)) return true;
    if (handle && low === handle.toLowerCase()) return true;
    if (/^(.)\1+$/.test(pw)) return true;
    return false;
  };

  // Per-handle brute-force lockout (stops distributed guessing against a single handle)
  const handleFailTracker = new Map<string, { count: number; lockedUntil: number; resetAt: number }>();
  const isHandleLocked = (handle: string): number => {
    const rec = handleFailTracker.get(handle);
    if (!rec) return 0;
    const now = Date.now();
    if (rec.lockedUntil > now) return Math.ceil((rec.lockedUntil - now) / 1000);
    if (rec.resetAt < now) handleFailTracker.delete(handle);
    return 0;
  };
  const recordAuthFailure = (handle: string): void => {
    const now = Date.now();
    const prev = handleFailTracker.get(handle);
    const rec = prev && prev.resetAt > now ? prev : { count: 0, lockedUntil: 0, resetAt: now + 15 * 60_000 };
    rec.count += 1;
    if (rec.count >= 5) {
      rec.lockedUntil = now + Math.min(15 * 60_000, (rec.count - 4) * 2 * 60_000);
    }
    handleFailTracker.set(handle, rec);
  };
  const clearAuthFailures = (handle: string): void => {
    handleFailTracker.delete(handle);
  };

  // Per-account daily XP budget guard (prevents spamming community events/incidents/async robots)
  const consumeDailyXpBudget = (acc: ExplorerAccount, bucket: 'contrib' | 'robot', amount: number, cap: number): number => {
    const today = new Date().toISOString().slice(0, 10);
    if (acc.dailyXpDayKey !== today) {
      acc.dailyXpDayKey = today;
      acc.dailyContribXp = 0;
      acc.dailyRobotXp = 0;
    }
    const used = bucket === 'contrib' ? (acc.dailyContribXp ?? 0) : (acc.dailyRobotXp ?? 0);
    const grant = Math.max(0, Math.min(amount, cap - used));
    if (bucket === 'contrib') acc.dailyContribXp = used + grant;
    else acc.dailyRobotXp = used + grant;
    return grant;
  };

  // Child-safe permanent account registration (handle + scrypt password + one-time recovery code, NO email/phone/GPS required!)
  app.post('/api/v1/auth/register', (req: Request, res: Response) => {
    const rawHandle = String(req.body?.handle ?? '');
    const handle = normalizeHandle(rawHandle);
    const password = String(req.body?.password ?? '');
    if (handle.length < 3 || handle.length > 24) {
      res.status(400).json({ error: 'invalid_handle' });
      return;
    }
    const modCheck = sanitizeDisplayName(handle);
    if (modCheck !== handle && modCheck.toLowerCase() !== handle.toLowerCase()) {
      res.status(400).json({ error: 'handle_not_allowed' });
      return;
    }
    if (isWeakPassword(password, handle)) {
      res.status(400).json({ error: 'weak_password' });
      return;
    }

    const existingAuth = getAuthAccount(req);
    const collision = persistence.findAccountByHandle(handle);
    if (collision && (!existingAuth || collision.id !== existingAuth.id)) {
      res.status(409).json({ error: 'handle_taken' });
      return;
    }

    const recoveryCode = generateRecoveryCode();
    const recoveryCodeHash = hashPassword(recoveryCode);

    if (existingAuth) {
      existingAuth.handle = handle;
      existingAuth.passwordHash = hashPassword(password);
      existingAuth.recoveryCodeHash = recoveryCodeHash;
      existingAuth.isPermanent = true;
      if (typeof req.body?.displayName === 'string' && !isAccountMuted(existingAuth)) {
        existingAuth.displayName = sanitizeDisplayName(req.body.displayName);
      }
      const oldToken = getSessionTokenFromReq(req);
      if (oldToken) persistence.revokeSession(oldToken);
      const { token, session } = persistence.createSession(existingAuth.id, String(req.headers['user-agent'] || '').slice(0, 48));
      setSessionCookie(req, res, token);
      persistence.scheduleSave();
      res.json({
        ok: true,
        upgraded: true,
        token,
        recoveryCode,
        expiresAt: session.expiresAt,
        account: publicAccountView(existingAuth),
      });
      return;
    }

    if (Object.keys(store.accounts).length >= MAX_ACCOUNTS) {
      res.status(503).json({ error: 'capacity_reached' });
      return;
    }
    const id = `EX-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const ageBracket: AgeBracket =
      req.body?.ageBracket === 'teen' || req.body?.ageBracket === 'adult' ? req.body.ageBracket : 'child';
    const countryCode = String(req.body?.countryCode ?? 'GL').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2) || 'GL';
    const account: ExplorerAccount = {
      id,
      tokenHash: '',
      handle,
      passwordHash: hashPassword(password),
      recoveryCodeHash,
      isPermanent: true,
      moderationFlagged: false,
      chatMutedUntil: null,
      displayName: sanitizeDisplayName(req.body?.displayName || handle),
      countryCode,
      ageBracket,
      safeMode: true,
      rating: 1000,
      seasonXp: 0,
      wins: 0,
      matches: 0,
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
    store.accounts[id] = account;
    const oldToken = getSessionTokenFromReq(req);
    if (oldToken) persistence.revokeSession(oldToken);
    const { token, session } = persistence.createSession(id, String(req.headers['user-agent'] || '').slice(0, 48));
    setSessionCookie(req, res, token);
    persistence.scheduleSave();
    res.status(201).json({
      ok: true,
      token,
      recoveryCode,
      expiresAt: session.expiresAt,
      account: publicAccountView(account),
    });
  });

  app.post('/api/v1/auth/login', (req: Request, res: Response) => {
    const handle = normalizeHandle(req.body?.handle);
    const password = String(req.body?.password ?? '');
    if (handle.length < 3 || !password) {
      res.status(401).json({ error: 'invalid_credentials' });
      return;
    }
    const lockedSec = isHandleLocked(handle);
    if (lockedSec > 0) {
      res.setHeader('Retry-After', String(lockedSec));
      res.status(429).json({ error: 'account_locked_temp', retryAfterSec: lockedSec });
      return;
    }
    const account = persistence.findAccountByHandle(handle);
    if (!account || !account.passwordHash || !verifyPassword(password, account.passwordHash)) {
      recordAuthFailure(handle);
      res.status(401).json({ error: 'invalid_credentials' });
      return;
    }
    clearAuthFailures(handle);
    // Prevent session fixation: always revoke any pre-existing token before issuing a new session
    const oldToken = getSessionTokenFromReq(req);
    if (oldToken) persistence.revokeSession(oldToken);
    const { token, session } = persistence.createSession(account.id, String(req.headers['user-agent'] || '').slice(0, 48));
    setSessionCookie(req, res, token);
    persistence.scheduleSave();
    res.json({ ok: true, token, expiresAt: session.expiresAt, account: publicAccountView(account) });
  });

  // Rotate one-time recovery code (authenticated + requires current password)
  app.post('/api/v1/auth/recovery-code/regenerate', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc || !acc.isPermanent || !acc.passwordHash) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const currentPassword = String(req.body?.currentPassword ?? '');
    if (!verifyPassword(currentPassword, acc.passwordHash)) {
      res.status(403).json({ error: 'invalid_credentials' });
      return;
    }
    const recoveryCode = generateRecoveryCode();
    acc.recoveryCodeHash = hashPassword(recoveryCode);
    persistence.scheduleSave();
    res.json({ ok: true, recoveryCode });
  });

  // Child-safe zero-PII password recovery using one-time recovery code (rotates code + revokes all sessions!)
  app.post('/api/v1/auth/recover', (req: Request, res: Response) => {
    const handle = normalizeHandle(req.body?.handle);
    const code = normalizeRecoveryCode(req.body?.recoveryCode);
    const newPassword = String(req.body?.newPassword ?? '');
    if (handle.length < 3 || code.length < 10) {
      res.status(400).json({ error: 'invalid_recovery_credentials' });
      return;
    }
    const lockedSec = isHandleLocked(handle);
    if (lockedSec > 0) {
      res.setHeader('Retry-After', String(lockedSec));
      res.status(429).json({ error: 'account_locked_temp', retryAfterSec: lockedSec });
      return;
    }
    if (isWeakPassword(newPassword, handle)) {
      res.status(400).json({ error: 'weak_password' });
      return;
    }
    const account = persistence.findAccountByHandle(handle);
    if (!account || !account.recoveryCodeHash || !verifyPassword(code, account.recoveryCodeHash)) {
      recordAuthFailure(handle);
      res.status(401).json({ error: 'invalid_recovery_credentials' });
      return;
    }
    clearAuthFailures(handle);
    const nextRecoveryCode = generateRecoveryCode();
    account.passwordHash = hashPassword(newPassword);
    account.recoveryCodeHash = hashPassword(nextRecoveryCode);
    // Revoke ALL prior sessions on account recovery to kick out any attacker
    persistence.revokeAllSessionsForAccount(account.id);
    const { token, session } = persistence.createSession(account.id, String(req.headers['user-agent'] || '').slice(0, 48));
    setSessionCookie(req, res, token);
    persistence.scheduleSave();
    res.json({
      ok: true,
      token,
      recoveryCode: nextRecoveryCode,
      expiresAt: session.expiresAt,
      account: publicAccountView(account),
    });
  });

  app.post('/api/v1/auth/logout', (req: Request, res: Response) => {
    const token = getSessionTokenFromReq(req);
    const revoked = persistence.revokeSession(token);
    clearSessionCookie(req, res);
    if (revoked) persistence.scheduleSave();
    res.json({ ok: true, revoked });
  });

  app.post('/api/v1/auth/logout-all', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const revokedCount = persistence.revokeAllSessionsForAccount(acc.id);
    clearSessionCookie(req, res);
    persistence.scheduleSave();
    res.json({ ok: true, revokedCount });
  });

  app.post('/api/v1/auth/rotate', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const oldToken = getSessionTokenFromReq(req);
    if (oldToken) persistence.revokeSession(oldToken);
    const { token, session } = persistence.createSession(acc.id, String(req.headers['user-agent'] || '').slice(0, 48));
    setSessionCookie(req, res, token);
    persistence.scheduleSave();
    res.json({ ok: true, token, expiresAt: session.expiresAt, account: publicAccountView(acc) });
  });

  app.get('/api/v1/auth/me', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    res.json({ account: publicAccountView(acc) });
  });

  app.get('/api/v1/auth/status', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    res.json({
      authenticated: Boolean(acc),
      account: acc ? publicAccountView(acc) : null,
    });
  });

  // Aligned with docs/INTEGRATION.md: GET /api/v1/games/records
  app.get('/api/v1/games/records', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    res.json({ records: persistence.getAccountRecords(acc.id) });
  });

  app.get('/api/v1/rooms', (_req: Request, res: Response) => {
    const list = Array.from(rooms.values())
      .filter((r) => r.isPublic && r.phase === 'lobby' && r.participants.size < r.maxPlayers)
      .map((r) => r.serializeRoomSummary())
      .slice(0, 24);
    res.json({ rooms: list, queuedPlayers: matchmakingQueue.size, presets: SAFE_PRESET_MESSAGES });
  });

  app.get('/api/v1/world/live-feed', (_req: Request, res: Response) => {
    const now = Date.now();
    const onlineExplorers = Object.values(store.accounts).filter((a) => now - a.lastSeenAt < 180_000).length;
    const activePublicRooms = Array.from(rooms.values())
      .filter((r) => r.isPublic && r.participants.size < r.maxPlayers)
      .map((r) => r.serializeRoomSummary())
      .slice(0, 12);
    res.json({
      serverAuthoritative: true,
      activeRooms: rooms.size,
      queuedPlayers: matchmakingQueue.size,
      onlineExplorers: Math.max(onlineExplorers, activePublicRooms.reduce((sum, r) => sum + r.playerCount, 0)),
      totalExplorers: Object.keys(store.accounts).length,
      openRooms: activePublicRooms,
      feed: store.worldFeed.slice(-14).reverse(),
      presets: SAFE_PRESET_MESSAGES,
    });
  });

  app.get('/api/v1/world/global-events', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    const events = (store.globalEvents ?? []).map((ev) => ({
      id: ev.id,
      titleAr: ev.titleAr,
      titleEn: ev.titleEn,
      descAr: ev.descAr,
      descEn: ev.descEn,
      goal: ev.goal,
      progress: ev.progress,
      rewardCoins: ev.rewardCoins,
      rewardXp: ev.rewardXp,
      myContribution: acc ? ev.contributors[acc.id] ?? 0 : 0,
      contributorCount: Object.keys(ev.contributors).length,
      completed: ev.progress >= ev.goal,
    }));
    res.json({ events });
  });

  app.post('/api/v1/world/global-events/contribute', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const eventId = typeof req.body?.eventId === 'string' ? req.body.eventId : '';
    const points = 1; // Server-fixed step prevents arbitrary point inflation
    const target = (store.globalEvents ?? []).find((e) => e.id === eventId);
    if (!target) {
      res.status(404).json({ error: 'event_not_found' });
      return;
    }
    const cdKey = `ev:${acc.id}:${eventId}`;
    const lastContrib = contributionCooldowns.get(cdKey) ?? 0;
    if (Date.now() - lastContrib < 15_000) {
      res.setHeader('Retry-After', '15');
      res.status(429).json({ error: 'contribution_cooldown' });
      return;
    }
    contributionCooldowns.set(cdKey, Date.now());
    const prevMy = target.contributors[acc.id] ?? 0;
    const wasCompleted = target.progress >= target.goal;
    if (!wasCompleted) {
      target.progress = Math.min(target.goal, target.progress + points);
      target.contributors[acc.id] = prevMy + points;
      acc.seasonXp += consumeDailyXpBudget(acc, 'contrib', 8, 60);
    }
    persistence.pushWorldFeed({
      kind: 'club',
      actorName: acc.displayName,
      textAr: `ساهم ${acc.displayName} في «${target.titleAr}» (+${points})`,
      textEn: `${acc.displayName} contributed +${points} to ${target.titleEn}`,
    });
    if (!wasCompleted && target.progress >= target.goal) {
      persistence.pushWorldFeed({
        kind: 'match',
        actorName: acc.displayName,
        textAr: `اكتمل الحدث العالمي «${target.titleAr}» بتعاون الجميع!`,
        textEn: `Global event "${target.titleEn}" reached its community goal!`,
      });
    }
    persistence.scheduleSave();
    const updatedEventPayload = {
      id: target.id,
      titleAr: target.titleAr,
      titleEn: target.titleEn,
      descAr: target.descAr,
      descEn: target.descEn,
      goal: target.goal,
      progress: target.progress,
      rewardCoins: target.rewardCoins,
      rewardXp: target.rewardXp,
      myContribution: target.contributors[acc.id],
      contributorCount: Object.keys(target.contributors).length,
      completed: target.progress >= target.goal,
    };
    broadcastWorldWs({
      type: 'world:event_updated',
      event: {
        id: target.id,
        goal: target.goal,
        progress: target.progress,
        contributorCount: updatedEventPayload.contributorCount,
        completed: updatedEventPayload.completed,
      },
    });
    res.json({
      ok: true,
      event: updatedEventPayload,
    });
  });

  app.get('/api/v1/world/incidents', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    const incidents = (store.cityIncidents ?? []).map((inc) => ({
      id: inc.id,
      titleAr: inc.titleAr,
      titleEn: inc.titleEn,
      descAr: inc.descAr,
      descEn: inc.descEn,
      districtAr: inc.districtAr,
      districtEn: inc.districtEn,
      x: inc.x,
      z: inc.z,
      colorHex: inc.colorHex,
      goal: inc.goal,
      progress: inc.progress,
      solutions: inc.solutions,
      myContribution: acc ? inc.contributors[acc.id] ?? 0 : 0,
      completed: inc.progress >= inc.goal,
    }));
    res.json({ incidents });
  });

  app.post('/api/v1/world/incidents/contribute', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const incidentId = typeof req.body?.incidentId === 'string' ? req.body.incidentId : '';
    const solutionId = typeof req.body?.solutionId === 'string' ? req.body.solutionId : '';
    const target = (store.cityIncidents ?? []).find((i) => i.id === incidentId);
    if (!target) {
      res.status(404).json({ error: 'incident_not_found' });
      return;
    }
    const sol = target.solutions.find((s) => s.id === solutionId) ?? target.solutions[0];
    const pts = Math.max(1, Math.min(2, sol?.pts ?? 1));
    const cdKey = `inc:${acc.id}:${incidentId}`;
    const lastContrib = contributionCooldowns.get(cdKey) ?? 0;
    if (Date.now() - lastContrib < 15_000) {
      res.setHeader('Retry-After', '15');
      res.status(429).json({ error: 'contribution_cooldown' });
      return;
    }
    contributionCooldowns.set(cdKey, Date.now());
    const wasCompleted = target.progress >= target.goal;
    if (!wasCompleted) {
      target.progress = Math.min(target.goal, target.progress + pts);
      target.contributors[acc.id] = (target.contributors[acc.id] ?? 0) + pts;
      acc.seasonXp += consumeDailyXpBudget(acc, 'contrib', pts * 6, 60);
    }
    persistence.pushWorldFeed({
      kind: 'club',
      actorName: acc.displayName,
      textAr: `ساعد ${acc.displayName} في حل «${target.titleAr}» عبر ${sol.ar}`,
      textEn: `${acc.displayName} supported "${target.titleEn}" via ${sol.en}`,
    });
    if (!wasCompleted && target.progress >= target.goal) {
      persistence.pushWorldFeed({
        kind: 'match',
        actorName: acc.displayName,
        textAr: `تم إصلاح «${target.titleAr}» بالكامل بتعاون اللاعبين!`,
        textEn: `City incident "${target.titleEn}" resolved by player cooperation!`,
      });
    }
    persistence.scheduleSave();
    broadcastWorldWs({
      type: 'world:incident_updated',
      incident: {
        id: target.id,
        progress: target.progress,
        goal: target.goal,
        completed: target.progress >= target.goal,
      },
    });
    res.json({
      ok: true,
      pointsAdded: pts,
      incident: {
        id: target.id,
        progress: target.progress,
        goal: target.goal,
        myContribution: target.contributors[acc.id],
        completed: target.progress >= target.goal,
      },
    });
  });

  app.get('/api/v1/robots/arena', (_req: Request, res: Response) => {
    const robots = [...(store.arenaRobots ?? [])]
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 40);
    res.json({ robots });
  });

  const validBehavior = (v: unknown): RobotBehaviorId =>
    v === 'scout' || v === 'supporter' || v === 'builder' ? v : 'analyst';
  const validObs = (v: unknown): ObstaclePolicy =>
    v === 'reroute' || v === 'collaborate' ? v : 'scan';
  const validEng = (v: unknown): EnergyPolicy =>
    v === 'conserve' || v === 'relay' ? v : 'solar-harvest';
  const validRiv = (v: unknown): RivalPolicy =>
    v === 'adapt-speed' || v === 'hazard-bait' ? v : 'precision-line';

  app.post('/api/v1/robots/publish', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const body = req.body ?? {};
    // Server-side progression budget prevents fresh accounts from publishing forged max-stat robots
    const verifiedProgress = (acc.profileState?.educationState?.verifiedXp ?? 0) + acc.matches * 40;
    const maxStat = Math.min(60, 26 + Math.floor(verifiedProgress / 120));
    const maxLevel = Math.min(20, 1 + Math.floor(verifiedProgress / 150));
    const clampStat = (val: unknown, fallback: number) => {
      const n = Number(val);
      return Number.isFinite(n) ? Math.max(10, Math.min(maxStat, Math.floor(n))) : Math.min(maxStat, fallback);
    };
    const existingIdx = (store.arenaRobots ?? []).findIndex((r) => r.id === `bot-${acc.id}`);
    const prev = existingIdx >= 0 ? store.arenaRobots[existingIdx] : null;
    const entry: ArenaRobotSnapshot = {
      id: `bot-${acc.id}`,
      ownerName: acc.displayName,
      countryCode: acc.countryCode,
      robotName: sanitizeDisplayName(body.robotName || 'رافق').slice(0, 16),
      level: Math.max(1, Math.min(maxLevel, Math.floor(Number(body.level) || 1))),
      int: clampStat(body.int, 22),
      agi: clampStat(body.agi, 18),
      coop: clampStat(body.coop, 19),
      behavior: validBehavior(body.behavior),
      policy: {
        obstacle: validObs(body.policy?.obstacle),
        lowEnergy: validEng(body.policy?.lowEnergy),
        behindRival: validRiv(body.policy?.behindRival),
      },
      rating: prev?.rating ?? 1000,
      wins: prev?.wins ?? 0,
      isSeed: false,
    };
    if (!Array.isArray(store.arenaRobots)) store.arenaRobots = [];
    if (existingIdx >= 0) store.arenaRobots[existingIdx] = entry;
    else store.arenaRobots.push(entry);
    persistence.pushWorldFeed({
      kind: 'relic',
      actorName: acc.displayName,
      textAr: `نشر ${acc.displayName} روبوته المدرَّب «${entry.robotName}» في الساحة العالمية!`,
      textEn: `${acc.displayName} published trained robot "${entry.robotName}" to the Global Arena!`,
    });
    persistence.scheduleSave();
    res.json({ ok: true, robot: entry });
  });

  app.post('/api/v1/robots/challenge', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const now = Date.now();
    const lastRobotAt = robotChallengeCooldowns.get(acc.id) ?? 0;
    if (now - lastRobotAt < 8000) {
      res.status(429).json({ error: 'robot_challenge_cooldown', retryAfterSec: Math.ceil((8000 - (now - lastRobotAt)) / 1000) });
      return;
    }
    const opponentId = typeof req.body?.opponentId === 'string' ? req.body.opponentId : '';
    const rival = (store.arenaRobots ?? []).find((r) => r.id === opponentId);
    if (!rival) {
      res.status(404).json({ error: 'opponent_not_found' });
      return;
    }
    // Use server-persisted robot stats when published; never trust arbitrary inflated client stats!
    const myEntry = (store.arenaRobots ?? []).find((r) => r.id === `bot-${acc.id}`);
    const myBot = {
      int: myEntry ? Math.max(10, Math.min(45, myEntry.int)) : 22,
      agi: myEntry ? Math.max(10, Math.min(45, myEntry.agi)) : 16,
      coop: myEntry ? Math.max(10, Math.min(45, myEntry.coop)) : 19,
      behavior: validBehavior(myEntry?.behavior ?? req.body?.myBot?.behavior),
      policy: {
        obstacle: validObs(myEntry?.policy?.obstacle ?? req.body?.myBot?.policy?.obstacle),
        lowEnergy: validEng(myEntry?.policy?.lowEnergy ?? req.body?.myBot?.policy?.lowEnergy),
        behindRival: validRiv(myEntry?.policy?.behindRival ?? req.body?.myBot?.policy?.behindRival),
      },
      rating: myEntry?.rating ?? 1000,
    };
    const match = simulateRobotArenaMatch(
      myBot,
      rival,
      now % 10000 + acc.id.charCodeAt(acc.id.length - 1),
    );
    robotChallengeCooldowns.set(acc.id, now);
    if (myEntry) {
      myEntry.rating = Math.max(850, myEntry.rating + match.ratingDelta);
      if (match.won) myEntry.wins += 1;
    }
    // Bound XP earned from async robot simulation with daily cap (max 120 XP/day)
    const boundedXp = consumeDailyXpBudget(acc, 'robot', Math.min(25, Math.max(0, Math.floor(match.xpWon))), 120);
    acc.seasonXp += boundedXp;
    persistence.scheduleSave();
    res.json({
      ok: true,
      opponentName: rival.robotName,
      newRating: Math.max(850, (myEntry?.rating ?? 1000) + (myEntry ? 0 : match.ratingDelta)),
      result: { ...match, xpWon: boundedXp },
    });
  });

  app.post('/api/v1/duels/scientific-exchange', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const now = Date.now();
    const lastExAt = exchangeCooldowns.get(acc.id) ?? 0;
    if (now - lastExAt < 10_000) {
      res.status(429).json({ error: 'exchange_cooldown', retryAfterSec: Math.ceil((10_000 - (now - lastExAt)) / 1000) });
      return;
    }
    const body = req.body ?? {};
    const validDiscipline = (v: unknown): ScientificDiscipline =>
      typeof v === 'string' && (ALL_DISCIPLINES as readonly string[]).includes(v)
        ? (v as ScientificDiscipline)
        : 'optics';
    const discipline = validDiscipline(body.discipline);
    const rivalDiscipline = validDiscipline(body.rivalDiscipline);
    const x = Number.isFinite(Number(body.x)) ? Number(body.x) : 0;
    const z = Number.isFinite(Number(body.z)) ? Number(body.z) : 0;
    const rivalLevel = Math.max(1, Math.min(20, Math.floor(Number(body.rivalLevel) || 2)));
    const myLevel = Math.max(1, Math.floor(Math.sqrt(Math.max(0, acc.seasonXp) / 120)) + 1);

    const check = canChallengePlayer(
      { id: acc.id, level: myLevel, ageBracket: acc.ageBracket, x, z },
      { id: 'rival-academy', level: rivalLevel, ageBracket: acc.ageBracket, x, z },
    );
    if (!check.allowed) {
      res.status(403).json({ error: check.reason || 'duel_not_allowed' });
      return;
    }

    exchangeCooldowns.set(acc.id, now);
    const result = evaluateScientificExchange({
      discipline,
      rivalDiscipline,
      accuracy: Math.max(0, Math.min(1, Number(body.accuracy) || 0)),
      responseTimeSec: Math.max(1, Math.min(60, Number(body.responseTimeSec) || 12)),
      gearBonusRatio: Math.max(0, Math.min(0.2, Number(body.gearBonusRatio) || 0)),
      rivalAccuracy: Math.max(0.25, Math.min(0.92, Number(body.rivalAccuracy) || 0.62)),
      isTemporaryBorrowedTool: Boolean(body.isTemporaryBorrowedTool),
    });

    const temporaryLoot = result.won
      ? extractTemporaryLootDrop(
          [
            {
              itemId: `temp-cell-${discipline}`,
              kind: 'consumable',
              labelAr: 'خلية تركيز مؤقتة (من حقيبة المنافس)',
              labelEn: 'Temp Focus Cell (from rival pack)',
            },
          ],
          1,
        )
      : [];

    // Integrity rule: Client-supplied accuracy/timing is practice-only and NEVER mutates official seasonXp or duelsWon!
    // Official duel XP & wins are awarded strictly by server-graded WebSocket duels (/ws duel:request -> duel:answer).
    res.json({
      ok: true,
      serverAuthoritative: false,
      equalized: check.equalizeLevels,
      result: { ...result, masteryXpGain: 0 },
      temporaryLoot,
    });
  });

  // Issue HMAC-SHA256 signed server-authoritative learning challenges (no leaked answers)
  app.post('/api/v1/learning/challenge', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const body = req.body ?? {};
    const kind = String(body.kind ?? '') as LearningChallengeKind;
    const targetId = String(body.targetId ?? '');
    const stageIndex = Math.max(0, Math.min(20, Math.floor(Number(body.stageIndex ?? 0) || 0)));
    const rawSeed = Number(body.seed);
    const seed =
      Number.isFinite(rawSeed) && rawSeed > 0
        ? Math.floor(rawSeed) % 1_000_000
        : crypto.randomInt(10_000, 999_999);

    let payload: Record<string, unknown> | null = null;
    if (kind === 'rig_calibration') {
      const rig = getSeededRigById(targetId, seed);
      if (!rig) {
        res.status(404).json({ ok: false, error: 'rig_not_found' });
        return;
      }
      payload = {
        rigId: rig.id,
        kind: rig.kind,
        buildingId: rig.buildingId ?? null,
        titleAr: rig.titleAr,
        titleEn: rig.titleEn,
        promptAr: rig.promptAr,
        promptEn: rig.promptEn,
        unit: rig.unit,
        minVal: rig.minVal,
        maxVal: rig.maxVal,
        step: rig.step,
        defaultVal: rig.defaultVal,
      };
    } else if (kind === 'grand_stage') {
      const adv = getGrandAdventureById(targetId);
      if (!adv) {
        res.status(404).json({ ok: false, error: 'adventure_not_found' });
        return;
      }
      const stages = adv.buildStages(seed);
      const stage = stages[stageIndex];
      if (!stage) {
        res.status(404).json({ ok: false, error: 'stage_not_found' });
        return;
      }
      payload = {
        adventureId: adv.id,
        stageIndex,
        requiredRigId: stage.requiredRigId ?? null,
        titleAr: stage.titleAr,
        titleEn: stage.titleEn,
        challengePromptAr: stage.challengePromptAr,
        challengePromptEn: stage.challengePromptEn,
        choices: stage.choices,
      };
    } else if (kind === 'knowledge_node') {
      const node = getKnowledgeNodeById(targetId);
      if (!node) {
        res.status(404).json({ ok: false, error: 'knowledge_node_not_found' });
        return;
      }
      payload = {
        nodeId: node.id,
        titleAr: node.titleAr,
        titleEn: node.titleEn,
        promptAr: node.challenge.promptAr,
        promptEn: node.challenge.promptEn,
        options: node.challenge.options,
      };
    } else {
      res.status(400).json({ ok: false, error: 'invalid_challenge_kind' });
      return;
    }

    const issuedAt = Date.now();
    const expiresAt = issuedAt + 10 * 60 * 1000;
    const challengeBase: Omit<SignedLearningChallenge, 'sig'> = {
      challengeId: `lch-${crypto.randomBytes(8).toString('hex')}`,
      accountId: acc.id,
      kind,
      targetId,
      stageIndex,
      seed,
      issuedAt,
      expiresAt,
    };
    const sig = signLearningChallenge(challengeBase);
    res.json({
      ok: true,
      challenge: { ...challengeBase, sig },
      payload,
    });
  });

  // Verify learning solutions strictly server-side (HMAC + timing + idempotency + authoritative grading)
  app.post('/api/v1/learning/verify', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const body = req.body ?? {};
    const challenge = body.challenge as SignedLearningChallenge | undefined;
    if (!challenge || typeof challenge !== 'object' || challenge.accountId !== acc.id) {
      persistence.logAntiCheat(acc.id, 'forged_learning_sig', 'Missing or mismatched account challenge');
      res.status(403).json({ ok: false, error: 'invalid_signature' });
      return;
    }
    if (!verifyLearningSignature(challenge)) {
      persistence.logAntiCheat(acc.id, 'forged_learning_sig', `Forged signature for ${String(challenge.targetId ?? '')}`);
      persistence.scheduleSave();
      res.status(403).json({ ok: false, error: 'invalid_signature' });
      return;
    }

    const now = Date.now();
    if (now > Number(challenge.expiresAt)) {
      res.status(400).json({ ok: false, error: 'challenge_expired' });
      return;
    }
    if (now - Number(challenge.issuedAt) < 500) {
      persistence.logAntiCheat(
        acc.id,
        'learning_submitted_too_fast',
        `Fast learning submit (${now - Number(challenge.issuedAt)}ms) on ${challenge.targetId}`,
      );
      persistence.scheduleSave();
      res.status(400).json({ ok: false, error: 'submitted_too_fast' });
      return;
    }
    if (persistence.isChallengeProcessed(challenge.challengeId)) {
      res.status(409).json({ ok: false, error: 'challenge_already_verified' });
      return;
    }

    const wrongKey = `${acc.id}:${challenge.kind}:${challenge.targetId}:${challenge.stageIndex}`;
    const wrongRec = learningWrongLockouts.get(wrongKey);
    if (wrongRec && now < wrongRec.lockedUntil) {
      const waitSec = Math.max(1, Math.ceil((wrongRec.lockedUntil - now) / 1000));
      res.setHeader('Retry-After', String(waitSec));
      res.status(429).json({
        ok: false,
        verified: false,
        error: 'learning_wrong_cooldown',
        feedbackAr: `محاولات متعددة غير صحيحة — راجع التلميح وانتظر ${waitSec} ثوانٍ.`,
        feedbackEn: `Multiple incorrect attempts — review the hint and wait ${waitSec}s.`,
      });
      return;
    }
    const recordWrongAttempt = () => {
      const cur = learningWrongLockouts.get(wrongKey);
      const nextFails = (cur && now <= cur.lockedUntil + 60_000 ? cur.fails : 0) + 1;
      learningWrongLockouts.set(wrongKey, {
        fails: nextFails,
        lockedUntil: nextFails >= 3 ? now + 12_000 : 0,
      });
    };

    const edu = ensureEducationState(acc);
    let xpGain = 0;
    let coinsGain = 0;
    let gemsGain = 0;
    let rareToolId: string | undefined;
    let feedbackAr = '';
    let feedbackEn = '';

    if (challenge.kind === 'rig_calibration') {
      const rig = getSeededRigById(challenge.targetId, challenge.seed);
      if (!rig) {
        res.status(404).json({ ok: false, error: 'rig_not_found' });
        return;
      }
      const evalState = evaluateRigState(rig, Number(body.answer));
      if (!evalState.calibrated) {
        recordWrongAttempt();
        res.json({
          ok: false,
          verified: false,
          error: 'calibration_mismatch',
          feedbackAr: evalState.readoutAr,
          feedbackEn: evalState.readoutEn,
        });
        return;
      }
      const firstTime = !edu.completedRigs.includes(rig.id);
      if (firstTime) edu.completedRigs.push(rig.id);
      for (const room of rooms.values()) {
        if (room.participants.has(acc.id)) {
          room.handleRigCalibrated(acc.id, rig.id, Number(body.answer), true, { serverVerified: true });
        }
      }
      xpGain = firstTime ? rig.rewardXp : 15;
      coinsGain = firstTime ? 24 : 8;
      feedbackAr = evalState.readoutAr;
      feedbackEn = evalState.readoutEn;
    } else if (challenge.kind === 'grand_stage') {
      const adv = getGrandAdventureById(challenge.targetId);
      if (!adv) {
        res.status(404).json({ ok: false, error: 'adventure_not_found' });
        return;
      }
      const solveRes = solveGrandAdventureStage(
        challenge.targetId,
        challenge.stageIndex,
        String(body.answer ?? ''),
        challenge.seed,
        edu.grandAdventureProgress,
        {
          calibratedRigIds: edu.completedRigs,
          enforceRigCheck: true,
        },
      );
      if (!solveRes.ok) {
        if (!solveRes.missingRigId) recordWrongAttempt();
        res.json({
          ok: false,
          verified: false,
          error: solveRes.missingRigId ? 'missing_rig_calibration' : 'incorrect_answer',
          missingRigId: solveRes.missingRigId,
          feedbackAr: solveRes.secretAr,
          feedbackEn: solveRes.secretEn,
        });
        return;
      }
      edu.grandAdventureProgress = {
        completedStageKeys: [...solveRes.nextProgress.completedStageKeys],
        completedAdventureIds: [...solveRes.nextProgress.completedAdventureIds],
        discoveredSecrets: [...solveRes.nextProgress.discoveredSecrets],
        unlockedHiddenLabs: [...solveRes.nextProgress.unlockedHiddenLabs],
      };
      if (solveRes.rareToolId && !edu.rareTools.includes(solveRes.rareToolId)) {
        edu.rareTools.push(solveRes.rareToolId);
        rareToolId = solveRes.rareToolId;
      }
      xpGain = solveRes.xpEarned;
      coinsGain = solveRes.coinsEarned;
      gemsGain = solveRes.gemsEarned;
      feedbackAr = solveRes.secretAr;
      feedbackEn = solveRes.secretEn;
    } else if (challenge.kind === 'knowledge_node') {
      const node = getKnowledgeNodeById(challenge.targetId);
      if (!node) {
        res.status(404).json({ ok: false, error: 'knowledge_node_not_found' });
        return;
      }
      const chosenId = String(body.answer ?? '');
      if (chosenId !== node.challenge.correctId) {
        recordWrongAttempt();
        res.json({
          ok: false,
          verified: false,
          error: 'incorrect_answer',
          feedbackAr: node.challenge.hintAr,
          feedbackEn: node.challenge.hintEn,
        });
        return;
      }
      const progressMap: KnowledgeProgressMap = {};
      for (const nid of edu.knowledgeNodeIds) {
        progressMap[nid] = { completedAt: 1, bestAccuracy: 1, experimentsDone: 1, appliedInCombat: 0 };
      }
      const resNode = completeKnowledgeNode(progressMap, node.id, 1, true);
      if (!resNode.ok) {
        res.json({
          ok: false,
          verified: false,
          error: resNode.reason ?? 'locked',
          feedbackAr: 'أكمل العقد السابقة في شجرة المعرفة أولًا.',
          feedbackEn: 'Complete prerequisite Knowledge Tree nodes first.',
        });
        return;
      }
      if (!edu.knowledgeNodeIds.includes(node.id)) edu.knowledgeNodeIds.push(node.id);
      for (const room of rooms.values()) {
        if (room.participants.has(acc.id)) {
          room.updateVerifiedKnowledgeNodes(acc.id, edu.knowledgeNodeIds);
        }
      }
      xpGain = resNode.xpGain;
      coinsGain = resNode.coinsGain;
      feedbackAr = node.combatUnlockAr;
      feedbackEn = node.combatUnlockEn;
    }

    learningWrongLockouts.delete(wrongKey);
    persistence.markChallengeProcessed(challenge.challengeId, Number(challenge.expiresAt) || now + 10 * 60_000);

    edu.verifiedXp += xpGain;
    edu.updatedAt = now;
    acc.seasonXp += xpGain;
    if (acc.profileState) {
      acc.profileState.practiceXp = Math.max(0, acc.profileState.practiceXp + xpGain);
      acc.profileState.coins = Math.max(0, acc.profileState.coins + coinsGain);
      acc.profileState.gems = Math.max(0, acc.profileState.gems + gemsGain);
      acc.profileState.updatedAt = now;
    }
    persistence.scheduleSave();

    res.json({
      ok: true,
      verified: true,
      rewards: { xp: xpGain, coins: coinsGain, gems: gemsGain, rareToolId },
      feedbackAr,
      feedbackEn,
      educationState: edu,
      account: publicAccountView(acc),
    });
  });

  app.post('/api/v1/profile/sync', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const body = req.body ?? {};
    const prev = acc.profileState;

    // Anti-cheat lock: client sync NEVER mutates server-authoritative XP, coins, gems, or verified education!
    // Resources only advance via server-graded matches, duels, daily claims, or /api/v1/learning/verify.
    const serverXp = prev?.practiceXp ?? 0;
    const serverCoins = prev?.coins ?? 160;
    const serverGems = prev?.gems ?? 10;

    const safeAppearance =
      body.appearance && typeof body.appearance === 'object' && !Array.isArray(body.appearance)
        && JSON.stringify(body.appearance).length <= 4096
        ? (body.appearance as Record<string, unknown>)
        : prev?.appearance ?? {};
    const safeHomeState =
      body.homeState && typeof body.homeState === 'object' && !Array.isArray(body.homeState)
        && JSON.stringify(body.homeState).length <= 4096
        ? (body.homeState as Record<string, unknown>)
        : prev?.homeState ?? {};

    if (Array.isArray(body.unlockedItems)) {
      const safeItems = body.unlockedItems
        .filter((x: unknown): x is string => typeof x === 'string' && /^[a-zA-Z0-9_-]{2,40}$/.test(x))
        .slice(0, 120);
      safeHomeState.syncedInventoryIds = Array.from(new Set(safeItems));
    }

    acc.profileState = {
      practiceXp: serverXp,
      coins: serverCoins,
      gems: serverGems,
      appearance: safeAppearance,
      homeState: safeHomeState,
      educationState: prev?.educationState,
      updatedAt: Date.now(),
    };

    if (!isAccountMuted(acc) && typeof body.announcementAr === 'string' && typeof body.announcementEn === 'string') {
      const lastFeedAt = feedCooldowns.get(acc.id) ?? 0;
      const now = Date.now();
      if (now - lastFeedAt >= 30_000) {
        const modAr = sanitizeFeedAnnouncement(body.announcementAr);
        const modEn = sanitizeFeedAnnouncement(body.announcementEn);
        if (modAr.ok && modEn.ok) {
          feedCooldowns.set(acc.id, now);
          persistence.pushWorldFeed({
            kind: 'relic',
            actorName: acc.displayName,
            textAr: modAr.value,
            textEn: modEn.value,
          });
        }
      }
    }

    persistence.scheduleSave();
    res.json({ ok: true, account: publicAccountView(acc) });
  });

  app.get('/api/v1/leaderboards', (_req: Request, res: Response) => {
    const entries = Object.values(store.accounts)
      .sort((a, b) => b.rating - a.rating || b.seasonXp - a.seasonXp)
      .slice(0, 50)
      .map((a, idx) => ({
        rankPosition: idx + 1,
        id: a.id,
        displayName: a.displayName,
        countryCode: a.countryCode,
        rating: a.rating,
        tier: getRankTier(a.rating),
        wins: a.wins,
        duelsWon: a.duelsWon,
        seasonXp: a.seasonXp,
      }));
    res.json({
      seasonNumber: store.seasonNumber,
      seasonNameAr: store.seasonNameAr,
      seasonNameEn: store.seasonNameEn,
      entries,
    });
  });

  app.get('/api/v1/tournaments', (_req: Request, res: Response) => {
    res.json({
      tournaments: store.tournaments.map((t) => ({
        ...t,
        participantCount: t.participants.length,
      })),
    });
  });

  app.post('/api/v1/tournaments/:id/register', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const tourn = store.tournaments.find((t) => t.id === String(req.params.id));
    if (!tourn) {
      res.status(404).json({ error: 'tournament_not_found' });
      return;
    }
    if (tourn.status !== 'open') {
      res.status(409).json({ error: 'tournament_not_open' });
      return;
    }
    const cohort = tourn.ageCohort ?? 'all';
    if (cohort === 'child' && acc.ageBracket !== 'child') {
      res.status(403).json({ error: 'age_cohort_restricted' });
      return;
    }
    if (cohort === 'teen_adult' && acc.ageBracket === 'child') {
      res.status(403).json({ error: 'age_cohort_restricted' });
      return;
    }
    // Never mix child and adult accounts inside the same tournament bracket
    if (
      cohort === 'all' &&
      tourn.participants.some((pid) => {
        const other = store.accounts[pid];
        return other && !areAgeBracketsCompatibleForPublicPlay(acc.ageBracket, other.ageBracket);
      })
    ) {
      res.status(403).json({ error: 'age_cohort_restricted' });
      return;
    }
    if (!tourn.participants.includes(acc.id)) {
      if (tourn.participants.length >= tourn.maxParticipants) {
        res.status(409).json({ error: 'tournament_full' });
        return;
      }
      tourn.participants.push(acc.id);
      if (!acc.registeredTournaments.includes(tourn.id)) {
        acc.registeredTournaments.push(tourn.id);
      }
      persistence.scheduleSave();
    }
    res.json({ ok: true, tournament: { ...tourn, participantCount: tourn.participants.length }, account: publicAccountView(acc) });
  });

  app.post('/api/v1/tournaments/:id/complete', (req: Request, res: Response) => {
    const auth = isModeratorAuthorized(req);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const tourn = store.tournaments.find((t) => t.id === String(req.params.id));
    if (!tourn) {
      res.status(404).json({ error: 'tournament_not_found' });
      return;
    }
    if (tourn.status === 'completed') {
      res.json({ ok: true, alreadyCompleted: true, tournament: tourn });
      return;
    }
    tourn.status = 'completed';
    tourn.completedAt = Date.now();
    const standings = tourn.participants
      .map((pid) => store.accounts[pid])
      .filter((a): a is ExplorerAccount => Boolean(a))
      .sort((a, b) => b.rating - a.rating || b.seasonXp - a.seasonXp);
    const winners = standings.slice(0, 3);
    const bonusXp = [300, 180, 100];
    const winnersPayload = winners.map((w, idx) => {
      w.seasonXp += bonusXp[idx];
      return { rank: idx + 1, id: w.id, displayName: w.displayName, bonusXp: bonusXp[idx] };
    });
    tourn.winners = winnersPayload;
    persistence.scheduleSave();
    res.json({
      ok: true,
      tournament: { ...tourn, participantCount: tourn.participants.length },
      winners: winnersPayload,
    });
  });

  app.get('/api/v1/tournaments/:id/standings', (req: Request, res: Response) => {
    const tourn = store.tournaments.find((t) => t.id === String(req.params.id));
    if (!tourn) {
      res.status(404).json({ error: 'tournament_not_found' });
      return;
    }
    const standings = tourn.participants
      .map((pid) => store.accounts[pid])
      .filter((a): a is ExplorerAccount => Boolean(a))
      .sort((a, b) => b.rating - a.rating || b.seasonXp - a.seasonXp)
      .map((a, idx) => ({
        rank: idx + 1,
        id: a.id,
        displayName: a.displayName,
        countryCode: a.countryCode,
        ageBracket: a.ageBracket,
        rating: a.rating,
        seasonXp: a.seasonXp,
        wins: a.wins,
      }));
    res.json({
      tournamentId: tourn.id,
      titleAr: tourn.titleAr,
      titleEn: tourn.titleEn,
      standings,
    });
  });

  const getDailyDayKey = () => new Date().toISOString().slice(0, 10);

  const checkDailyQualified = (acc: ExplorerAccount, eventId: string): boolean => {
    const dayStart = Date.parse(`${getDailyDayKey()}T00:00:00.000Z`);
    const todayAuthMatches = store.matchRecords.filter(
      (m) => m.accountId === acc.id && m.serverAuthoritative && m.createdAt >= dayStart,
    );
    if (eventId === 'daily-optics-3') {
      const duels = todayAuthMatches.reduce((s, m) => s + m.duelsWon, 0);
      const counters = todayAuthMatches.reduce((s, m) => s + m.countersTriggered, 0);
      return duels >= 2 || counters >= 1;
    }
    if (eventId === 'daily-rescue-1') {
      return todayAuthMatches.some((m) => m.rescues >= 1 && (m.mode === 'duo' || m.mode === 'squad'));
    }
    if (eventId === 'daily-island-explore') {
      return todayAuthMatches.length >= 1 || (acc.profileState?.educationState?.verifiedXp ?? 0) >= 50;
    }
    return false;
  };

  app.get('/api/v1/events/daily', (_req: Request, res: Response) => {
    res.json({ events: DAILY_EVENTS, presets: SAFE_PRESET_MESSAGES, dayKey: getDailyDayKey() });
  });

  app.get('/api/v1/events/daily/status', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const dayKey = getDailyDayKey();
    res.json({
      dayKey,
      events: DAILY_EVENTS.map((ev) => ({
        ...ev,
        claimed: acc.completedDailyIds.includes(`${ev.id}:${dayKey}`),
        qualified: checkDailyQualified(acc, ev.id),
      })),
    });
  });

  app.post('/api/v1/events/daily/:id/claim', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const ev = DAILY_EVENTS.find((d) => d.id === String(req.params.id));
    if (!ev) {
      res.status(404).json({ error: 'event_not_found' });
      return;
    }
    const claimKey = `${ev.id}:${getDailyDayKey()}`;
    if (acc.completedDailyIds.includes(claimKey)) {
      res.status(409).json({ error: 'already_claimed' });
      return;
    }
    if (!checkDailyQualified(acc, ev.id)) {
      res.status(403).json({ error: 'requirements_not_verified' });
      return;
    }
    acc.completedDailyIds.push(claimKey);
    acc.seasonXp += ev.rewardXp;
    acc.rating += ev.rewardRating;
    persistence.scheduleSave();
    res.json({
      ok: true,
      serverAuthoritative: true,
      eventId: ev.id,
      rewardXp: ev.rewardXp,
      rewardRating: ev.rewardRating,
      account: publicAccountView(acc),
    });
  });

  app.get('/api/v1/friends', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    ensureSocialState(acc);
    const list = acc.friends
      .map((fid) => (Object.hasOwn(store.accounts, fid) ? store.accounts[fid] : undefined))
      .filter((f): f is ExplorerAccount => f !== undefined && !isBlockedBetween(acc, f))
      .map((f) => ({
        id: f.id,
        displayName: f.displayName,
        countryCode: f.countryCode,
        rating: f.rating,
        tier: getRankTier(f.rating),
        online: Date.now() - f.lastSeenAt < 120_000,
      }));
    const incomingRequests = (acc.incomingFriendRequests ?? [])
      .map((rid) => (Object.hasOwn(store.accounts, rid) ? store.accounts[rid] : undefined))
      .filter((f): f is ExplorerAccount => f !== undefined && !isBlockedBetween(acc, f))
      .map((f) => ({
        id: f.id,
        displayName: f.displayName,
        countryCode: f.countryCode,
        rating: f.rating,
      }));
    res.json({
      friends: list,
      incomingRequests,
      outgoingRequests: acc.outgoingFriendRequests ?? [],
      blockedIds: acc.blockedIds ?? [],
    });
  });

  // Consent-based friend request (never auto-adds bilateral friendship without acceptance!)
  const handleFriendRequest = (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    ensureSocialState(acc);
    const targetId = String(req.body?.friendId ?? '').trim().toUpperCase();
    const target = Object.hasOwn(store.accounts, targetId) ? store.accounts[targetId] : undefined;
    if (!target || target.id === acc.id) {
      res.status(404).json({ error: 'explorer_not_found' });
      return;
    }
    ensureSocialState(target);
    if (isBlockedBetween(acc, target)) {
      res.status(403).json({ error: 'explorer_blocked' });
      return;
    }
    if (!areAgeBracketsCompatibleForPublicPlay(acc.ageBracket, target.ageBracket)) {
      res.status(403).json({ error: 'age_bracket_restricted' });
      return;
    }
    if (acc.friends.includes(target.id)) {
      res.json({ ok: true, status: 'already_friends', friendId: target.id });
      return;
    }
    if (acc.friends.length >= 50 || (acc.outgoingFriendRequests?.length ?? 0) >= 30) {
      res.status(429).json({ error: 'friend_limit_reached' });
      return;
    }
    if (!target.incomingFriendRequests!.includes(acc.id)) {
      target.incomingFriendRequests!.push(acc.id);
    }
    if (!acc.outgoingFriendRequests!.includes(target.id)) {
      acc.outgoingFriendRequests!.push(target.id);
    }
    persistence.scheduleSave();
    res.status(202).json({ ok: true, status: 'request_sent', friendId: target.id });
  };
  app.post('/api/v1/friends', handleFriendRequest);
  app.post('/api/v1/friends/request', handleFriendRequest);

  app.post('/api/v1/friends/accept', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    ensureSocialState(acc);
    const requesterId = String(req.body?.requesterId ?? '').trim().toUpperCase();
    if (!acc.incomingFriendRequests!.includes(requesterId)) {
      res.status(404).json({ error: 'request_not_found' });
      return;
    }
    const requester = Object.hasOwn(store.accounts, requesterId) ? store.accounts[requesterId] : undefined;
    acc.incomingFriendRequests = acc.incomingFriendRequests!.filter((id) => id !== requesterId);
    if (!requester) {
      persistence.scheduleSave();
      res.status(404).json({ error: 'explorer_not_found' });
      return;
    }
    ensureSocialState(requester);
    requester.outgoingFriendRequests = requester.outgoingFriendRequests!.filter((id) => id !== acc.id);
    if (isBlockedBetween(acc, requester)) {
      persistence.scheduleSave();
      res.status(403).json({ error: 'explorer_blocked' });
      return;
    }
    if (!areAgeBracketsCompatibleForPublicPlay(acc.ageBracket, requester.ageBracket)) {
      persistence.scheduleSave();
      res.status(403).json({ error: 'age_bracket_restricted' });
      return;
    }
    if (!acc.friends.includes(requester.id) && acc.friends.length < 50) acc.friends.push(requester.id);
    if (!requester.friends.includes(acc.id) && requester.friends.length < 50) requester.friends.push(acc.id);
    persistence.scheduleSave();
    res.json({ ok: true, friendId: requester.id, account: publicAccountView(acc) });
  });

  app.post('/api/v1/friends/decline', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    ensureSocialState(acc);
    const requesterId = String(req.body?.requesterId ?? '').trim().toUpperCase();
    acc.incomingFriendRequests = acc.incomingFriendRequests!.filter((id) => id !== requesterId);
    const requester = Object.hasOwn(store.accounts, requesterId) ? store.accounts[requesterId] : undefined;
    if (requester) {
      ensureSocialState(requester);
      requester.outgoingFriendRequests = requester.outgoingFriendRequests!.filter((id) => id !== acc.id);
    }
    persistence.scheduleSave();
    res.json({ ok: true });
  });

  app.delete('/api/v1/friends/:friendId', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    ensureSocialState(acc);
    const friendId = String(req.params.friendId || '').trim().toUpperCase();
    acc.friends = acc.friends.filter((id) => id !== friendId);
    const friend = Object.hasOwn(store.accounts, friendId) ? store.accounts[friendId] : undefined;
    if (friend) {
      ensureSocialState(friend);
      friend.friends = friend.friends.filter((id) => id !== acc.id);
    }
    persistence.scheduleSave();
    res.json({ ok: true });
  });

  app.post('/api/v1/friends/block', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    ensureSocialState(acc);
    const targetId = String(req.body?.targetId ?? '').trim().toUpperCase();
    if (!targetId || targetId === acc.id) {
      res.status(400).json({ error: 'invalid_target' });
      return;
    }
    if (!acc.blockedIds!.includes(targetId) && acc.blockedIds!.length < 100) {
      acc.blockedIds!.push(targetId);
    }
    acc.friends = acc.friends.filter((id) => id !== targetId);
    acc.incomingFriendRequests = acc.incomingFriendRequests!.filter((id) => id !== targetId);
    acc.outgoingFriendRequests = acc.outgoingFriendRequests!.filter((id) => id !== targetId);
    const target = Object.hasOwn(store.accounts, targetId) ? store.accounts[targetId] : undefined;
    if (target) {
      ensureSocialState(target);
      target.friends = target.friends.filter((id) => id !== acc.id);
      target.incomingFriendRequests = target.incomingFriendRequests!.filter((id) => id !== acc.id);
      target.outgoingFriendRequests = target.outgoingFriendRequests!.filter((id) => id !== acc.id);
    }
    persistence.scheduleSave();
    res.json({ ok: true, blockedIds: acc.blockedIds });
  });

  app.delete('/api/v1/friends/block/:targetId', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    ensureSocialState(acc);
    const targetId = String(req.params.targetId || '').trim().toUpperCase();
    acc.blockedIds = acc.blockedIds!.filter((id) => id !== targetId);
    persistence.scheduleSave();
    res.json({ ok: true, blockedIds: acc.blockedIds });
  });

  app.get('/api/v1/clubs', (_req: Request, res: Response) => {
    const clubs = Object.values(store.clubs)
      .sort((a, b) => b.totalRating - a.totalRating)
      .map((c) => ({
        id: c.id,
        name: c.name,
        tag: c.tag,
        description: c.description,
        memberCount: c.members.length,
        totalRating: c.totalRating,
      }));
    res.json({ clubs });
  });

  app.post('/api/v1/clubs', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    if (Object.keys(store.clubs).length >= 500) {
      res.status(503).json({ error: 'club_capacity_reached' });
      return;
    }
    const ownedClub = Object.values(store.clubs).find((c) => c.members[0] === acc.id && !c.id.startsWith('club-academy') && !c.id.startsWith('club-optics'));
    if (ownedClub) {
      res.status(409).json({ error: 'already_owns_club', clubId: ownedClub.id });
      return;
    }
    const name = sanitizeDisplayName(req.body?.name);
    const tag = String(req.body?.tag ?? 'RTQ').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'RTQ';
    const descMod = sanitizeClubDescription(req.body?.description);
    if (!descMod.ok) {
      res.status(400).json({ error: 'unsafe_club_description', reason: descMod.reason });
      return;
    }
    const id = `club-${crypto.randomBytes(3).toString('hex')}`;
    store.clubs[id] = {
      id, name, tag,
      description: descMod.value,
      members: [acc.id],
      totalRating: acc.rating,
      createdAt: Date.now(),
    };
    acc.clubId = id;
    persistence.pushWorldFeed({
      kind: 'club',
      actorName: acc.displayName,
      textAr: `${acc.displayName} أسس النادي العلمي [${tag}] ${name}`,
      textEn: `${acc.displayName} founded science club [${tag}] ${name}`,
    });
    persistence.scheduleSave();
    res.status(201).json({ ok: true, clubId: id, account: publicAccountView(acc) });
  });

  app.post('/api/v1/clubs/:id/join', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const clubId = String(req.params.id || '');
    const club = Object.hasOwn(store.clubs, clubId) ? store.clubs[clubId] : undefined;
    if (!club) {
      res.status(404).json({ error: 'club_not_found' });
      return;
    }
    if (acc.clubId && Object.hasOwn(store.clubs, acc.clubId)) {
      store.clubs[acc.clubId].members = store.clubs[acc.clubId].members.filter((m) => m !== acc.id);
    }
    if (!club.members.includes(acc.id)) club.members.push(acc.id);
    acc.clubId = club.id;
    club.totalRating = club.members.reduce((sum, mid) => sum + (store.accounts[mid]?.rating ?? 1000), 0);
    persistence.scheduleSave();
    res.json({ ok: true, clubId: club.id, account: publicAccountView(acc) });
  });

  const VALID_REPORT_CATEGORIES = new Set<SafetyReportCategory>([
    'harassment',
    'inappropriate_name',
    'cheating',
    'privacy',
    'unsafe_behavior',
    'other',
  ]);

  app.post('/api/v1/safety/report', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const now = Date.now();
    const lastReportAt = reportCooldowns.get(acc.id) ?? 0;
    if (now - lastReportAt < 10_000) {
      res.status(429).json({ error: 'report_cooldown', retryAfterSec: Math.ceil((10_000 - (now - lastReportAt)) / 1000) });
      return;
    }
    const catRaw = String(req.body?.category ?? 'other') as SafetyReportCategory;
    if (!VALID_REPORT_CATEGORIES.has(catRaw)) {
      res.status(400).json({ error: 'invalid_category' });
      return;
    }
    const reason = sanitizeReportReason(req.body?.reason);
    if (reason.length < 5) {
      res.status(400).json({ error: 'reason_too_short' });
      return;
    }
    const targetRaw = req.body?.targetId ? String(req.body.targetId).trim().toUpperCase() : null;
    if (targetRaw && targetRaw === acc.id) {
      res.status(400).json({ error: 'cannot_report_self' });
      return;
    }
    const targetId = targetRaw && Object.hasOwn(store.accounts, targetRaw) ? targetRaw : null;
    const roomCode = req.body?.roomCode ? String(req.body.roomCode).trim().toUpperCase().slice(0, 16) : null;
    const dayAgo = now - 24 * 60 * 60 * 1000;
    if (
      targetId &&
      (store.safetyReports ?? []).some(
        (r) => r.reporterId === acc.id && r.targetId === targetId && r.createdAt >= dayAgo && r.status !== 'dismissed',
      )
    ) {
      res.status(409).json({ error: 'duplicate_report' });
      return;
    }

    const reporterIp = getTrustedClientIp(req, TRUST_PROXY_HOPS);
    const reporterIpHash = hashIpForAbuse(reporterIp);
    const isHighPriority =
      acc.ageBracket === 'child' && (catRaw === 'harassment' || catRaw === 'privacy' || catRaw === 'unsafe_behavior');

    const record: SafetyReportRecord = {
      id: crypto.randomUUID(),
      reporterId: acc.id,
      targetId,
      roomCode,
      category: catRaw,
      reason,
      reporterIpHash,
      priority: isHighPriority ? 'high' : 'normal',
      status: 'open',
      createdAt: now,
      reviewedAt: null,
      moderatorNote: '',
    };
    if (!Array.isArray(store.safetyReports)) store.safetyReports = [];
    store.safetyReports.push(record);
    if (store.safetyReports.length > MAX_SAFETY_REPORTS) {
      store.safetyReports = store.safetyReports.slice(-MAX_SAFETY_REPORTS);
    }
    store.reportsCount += 1;
    reportCooldowns.set(acc.id, now);

    // Anti-brigading automated child-safety escalation:
    // Every report is always logged for human review; automatic precautionary 15-min mute requires
    // >= 3 distinct non-dismissed reporters in 24h AND (>= 2 distinct reporter network hashes OR
    // at least 1 permanent/experienced reporter) — preventing single-IP multi-tab griefing!
    const shouldAutoEscalate = (tgtId: string, refNow: number): boolean => {
      const cutoff = refNow - 24 * 60 * 60 * 1000;
      const active = (store.safetyReports ?? []).filter(
        (r) => r.targetId === tgtId && r.createdAt >= cutoff && r.status !== 'dismissed',
      );
      const distinctReporters = new Set(active.map((r) => r.reporterId));
      if (distinctReporters.size < 3) return false;
      const distinctIps = new Set(active.map((r) => r.reporterIpHash || r.reporterId));
      const hasTrustedReporter = Array.from(distinctReporters).some((rid) => {
        const repAcc = store.accounts[rid];
        return Boolean(
          repAcc && (repAcc.isPermanent || repAcc.matches >= 1 || (repAcc.profileState?.educationState?.verifiedXp ?? 0) >= 30),
        );
      });
      return distinctIps.size >= 2 || hasTrustedReporter;
    };

    let autoFlagged = false;
    if (targetId && Object.hasOwn(store.accounts, targetId) && shouldAutoEscalate(targetId, now)) {
      const tgt = store.accounts[targetId];
      if (!tgt.moderationFlagged) {
        tgt.moderationFlagged = true;
        tgt.chatMutedUntil = Math.max(tgt.chatMutedUntil ?? 0, now + 15 * 60 * 1000);
      }
      autoFlagged = true;
    }

    persistence.scheduleSave();
    res.status(201).json({
      ok: true,
      reportId: record.id,
      status: record.status,
      priority: record.priority,
      autoFlagged,
      message: 'report_logged_for_review',
    });
  });

  app.get('/api/v1/safety/summary', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    ensureSocialState(acc);
    const openReportsCount = (store.safetyReports ?? []).filter(
      (r) => r.reporterId === acc.id && (r.status === 'open' || r.status === 'reviewing'),
    ).length;
    res.json({
      ageBracket: acc.ageBracket,
      safeMode: acc.safeMode,
      isPermanent: Boolean(acc.isPermanent),
      moderationFlagged: Boolean(acc.moderationFlagged),
      chatMutedUntil: isAccountMuted(acc) ? acc.chatMutedUntil : null,
      openReportsCount,
      blockedCount: acc.blockedIds?.length ?? 0,
      friendsCount: acc.friends.length,
    });
  });

  app.get('/api/v1/safety/reports/mine', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const mine = (store.safetyReports ?? [])
      .filter((r) => r.reporterId === acc.id)
      .slice(-25)
      .reverse()
      .map((r) => ({ id: r.id, category: r.category, priority: r.priority ?? 'normal', status: r.status, createdAt: r.createdAt }));
    res.json({ reports: mine });
  });

  // Appeal mechanism for flagged/muted accounts to contest wrongful/brigaded decisions
  app.post('/api/v1/safety/appeals', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    if (!acc.moderationFlagged && !isAccountMuted(acc)) {
      res.status(400).json({ error: 'no_active_restriction' });
      return;
    }
    const reason = sanitizeReportReason(req.body?.reason);
    if (reason.length < 5) {
      res.status(400).json({ error: 'reason_too_short' });
      return;
    }
    if (!Array.isArray(store.safetyAppeals)) store.safetyAppeals = [];
    if (store.safetyAppeals.some((a) => a.accountId === acc.id && a.status === 'open')) {
      res.status(409).json({ error: 'appeal_already_open' });
      return;
    }
    const appeal: SafetyAppealRecord = {
      id: crypto.randomUUID(),
      accountId: acc.id,
      reason,
      status: 'open',
      moderatorNote: '',
      createdAt: Date.now(),
      reviewedAt: null,
    };
    store.safetyAppeals.push(appeal);
    if (store.safetyAppeals.length > 300) store.safetyAppeals = store.safetyAppeals.slice(-300);
    persistence.scheduleSave();
    res.status(201).json({ ok: true, appeal });
  });

  app.get('/api/v1/safety/appeals/mine', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const mine = (store.safetyAppeals ?? []).filter((a) => a.accountId === acc.id).slice(-10).reverse();
    res.json({ appeals: mine });
  });

  app.get('/api/v1/safety/appeals', (req: Request, res: Response) => {
    const auth = isModeratorAuthorized(req);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const appeals = (store.safetyAppeals ?? []).slice(-100).reverse();
    res.json({ appeals });
  });

  app.patch('/api/v1/safety/appeals/:id', (req: Request, res: Response) => {
    const auth = isModeratorAuthorized(req);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const appeal = (store.safetyAppeals ?? []).find((a) => a.id === req.params.id);
    if (!appeal) {
      res.status(404).json({ error: 'appeal_not_found' });
      return;
    }
    const decision = String(req.body?.status ?? '');
    if (decision !== 'upheld' && decision !== 'overturned') {
      res.status(400).json({ error: 'invalid_status' });
      return;
    }
    appeal.status = decision;
    appeal.reviewedAt = Date.now();
    appeal.moderatorNote = sanitizeReportReason(req.body?.moderatorNote);
    if (decision === 'overturned' && Object.hasOwn(store.accounts, appeal.accountId)) {
      const target = store.accounts[appeal.accountId];
      target.moderationFlagged = false;
      target.chatMutedUntil = null;
    }
    persistence.scheduleSave();
    res.json({ ok: true, appeal });
  });

  app.get('/api/v1/safety/reports', (req: Request, res: Response) => {
    const auth = isModeratorAuthorized(req);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
    const reports = (store.safetyReports ?? [])
      .filter((r) => !statusFilter || r.status === statusFilter)
      .slice(-100)
      .reverse();
    res.json({ reports, totalCount: store.reportsCount });
  });

  app.patch('/api/v1/safety/reports/:id', (req: Request, res: Response) => {
    const auth = isModeratorAuthorized(req);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const report = (store.safetyReports ?? []).find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'report_not_found' });
      return;
    }
    const nextStatus = String(req.body?.status ?? '');
    if (nextStatus !== 'open' && nextStatus !== 'reviewing' && nextStatus !== 'resolved' && nextStatus !== 'dismissed') {
      res.status(400).json({ error: 'invalid_status' });
      return;
    }
    report.status = nextStatus;
    report.reviewedAt = Date.now();
    report.moderatorNote = sanitizeReportReason(req.body?.moderatorNote);

    let actionTaken = 'none';
    if (report.targetId && Object.hasOwn(store.accounts, report.targetId)) {
      const target = store.accounts[report.targetId];
      const muteMinutes = Number(req.body?.muteMinutes);
      if (Number.isFinite(muteMinutes) && muteMinutes > 0) {
        const clamped = Math.min(10_080, Math.round(muteMinutes));
        target.chatMutedUntil = Date.now() + clamped * 60_000;
        actionTaken = `muted_${clamped}m`;
      }
      if (req.body?.clearFlag === true) {
        target.moderationFlagged = false;
        target.chatMutedUntil = null;
        actionTaken = 'flag_cleared';
      } else if (nextStatus === 'dismissed' && target.moderationFlagged) {
        const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
        const remaining = new Set(
          (store.safetyReports ?? [])
            .filter((r) => r.targetId === target.id && r.createdAt >= dayAgo && r.status !== 'dismissed')
            .map((r) => r.reporterId),
        );
        if (remaining.size < 3) {
          target.moderationFlagged = false;
          target.chatMutedUntil = null;
          actionTaken = 'auto_flag_cleared_after_dismiss';
        }
      }
      if (req.body?.revokeSessions === true) {
        persistence.revokeAllSessionsForAccount(target.id);
        actionTaken = 'sessions_revoked';
      }
    }

    persistence.scheduleSave();
    res.json({ ok: true, report, actionTaken });
  });

  // Offline/Practice records sync endpoint (server flags `serverAuthoritative: false` and NEVER mutates competitive stats or dailies!)
  app.post('/api/v1/games/records/sync', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const body = req.body ?? {};
    const idempotencyKey = String(body.idempotencyKey ?? '').trim().slice(0, 64);
    if (!idempotencyKey || persistence.isSyncKeyProcessed(idempotencyKey)) {
      res.status(409).json({ error: 'duplicate_or_missing_idempotency_key' });
      return;
    }

    const now = Date.now();
    const lastPracticeAt = practiceSyncCooldowns.get(acc.id) ?? 0;
    if (now - lastPracticeAt < 20_000) {
      res.status(429).json({ error: 'practice_sync_cooldown', retryAfterSec: Math.ceil((20_000 - (now - lastPracticeAt)) / 1000) });
      return;
    }
    practiceSyncCooldowns.set(acc.id, now);

    const victory = Boolean(body.victory);
    const duelsWon = Math.max(0, Math.min(20, Math.floor(Number(body.duelsWon) || 0)));
    const rescues = Math.max(0, Math.min(12, Math.floor(Number(body.rescues) || 0)));
    const counters = Math.max(0, Math.min(30, Math.floor(Number(body.countersTriggered) || 0)));
    const mode: MatchMode =
      body.mode === 'solo' || body.mode === 'duo' || body.mode === 'squad' ? body.mode : 'explore';

    // Untrusted practice sync: capped practice XP ONLY — ZERO mutation of official seasonXp, wins, duelsWon, rescues, dailies, or rating!
    const verifiedXp = Math.min(60, Math.round(victory ? 30 : 15));
    const ratingDelta = 0;

    if (!acc.profileState) {
      acc.profileState = { practiceXp: 0, coins: 160, gems: 10, appearance: {}, homeState: {}, updatedAt: now };
    }
    acc.profileState.practiceXp = Math.max(0, acc.profileState.practiceXp + verifiedXp);

    persistence.appendMatchRecord({
      id: crypto.randomUUID(),
      idempotencyKey,
      accountId: acc.id,
      roomCode: null,
      mode,
      mapId: body.mapId === 'island' ? 'island' : 'metropolis',
      victory,
      placement: victory ? 1 : 2,
      duelsWon,
      rescues,
      countersTriggered: counters,
      verifiedXp,
      ratingDelta,
      serverAuthoritative: false,
      createdAt: now,
    });
    persistence.markSyncKeyProcessed(idempotencyKey);
    persistence.scheduleSave();

    res.json({
      ok: true,
      serverAuthoritative: false,
      verifiedXp,
      ratingDelta,
      account: publicAccountView(acc),
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const wsConnectionsByIp = new Map<string, number>();
  const wsAlive = new WeakMap<WebSocket, boolean>();

  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: 16 * 1024,
    verifyClient: ({ origin, req }, cb) => {
      // Non-browser native/CLI clients omit Origin; browser & Capacitor WebViews must pass strict origin allowlist.
      if (origin && !isOriginMatchesRequest(origin, req, TRUST_PROXY_HOPS, isProd, ALLOWED_ORIGINS)) {
        cb(false, 403, 'Forbidden origin');
        return;
      }
      const remoteIp = getTrustedClientIp(req, TRUST_PROXY_HOPS);
      const active = wsConnectionsByIp.get(remoteIp) ?? 0;
      if (active >= MAX_WS_PER_IP) {
        cb(false, 429, 'Too many connections');
        return;
      }
      cb(true);
    },
  });
  activeWss = wss;

  const wsHeartbeatTimer = setInterval(() => {
    for (const client of wss.clients) {
      if (wsAlive.get(client) === false) {
        client.terminate();
        continue;
      }
      wsAlive.set(client, false);
      try {
        client.ping();
      } catch {
        client.terminate();
      }
    }
  }, 30_000);

  // Periodic memory hygiene: prune expired cooldown maps, sessions, and abandoned rooms
  const cooldownGcTimer = setInterval(() => {
    const cutoff = Date.now() - 10 * 60_000;
    for (const m of [reportCooldowns, feedCooldowns, robotChallengeCooldowns, exchangeCooldowns, practiceSyncCooldowns, contributionCooldowns]) {
      if (m.size > 2000) {
        for (const [k, t] of m) {
          if (t < cutoff) m.delete(k);
        }
      }
    }
    const now = Date.now();
    for (const [k, v] of learningWrongLockouts) {
      if (v.lockedUntil + 120_000 < now) learningWrongLockouts.delete(k);
    }
    for (const [k, v] of roomJoinFails) {
      if (v.resetAt < now) roomJoinFails.delete(k);
    }
    for (const [k, v] of handleFailTracker) {
      if (v.resetAt < now && v.lockedUntil < now) handleFailTracker.delete(k);
    }
    for (const [code, room] of rooms) {
      const noLiveSockets = room.sockets.size === 0;
      const staleEnded = noLiveSockets && room.phase === 'ended';
      const staleAbandoned =
        noLiveSockets &&
        Array.from(room.participants.values()).every(
          (p) => p.isBot || (!p.connected && (!p.disconnectedAt || now - p.disconnectedAt > 90_000)),
        );
      if (staleEnded || staleAbandoned || (noLiveSockets && now - room.createdAt > 15 * 60_000)) {
        room.dispose();
        rooms.delete(code);
      }
    }
    persistence.pruneExpiredSessions(now);
  }, 5 * 60_000);
  cooldownGcTimer.unref?.();

  wss.on('connection', (ws, req) => {
    const remoteIp = getTrustedClientIp(req, TRUST_PROXY_HOPS);
    const upgradeCookies = parseCookieHeader(req.headers.cookie);
    const cookieToken = upgradeCookies[SESSION_COOKIE_NAME] || '';
    wsConnectionsByIp.set(remoteIp, (wsConnectionsByIp.get(remoteIp) ?? 0) + 1);
    wsAlive.set(ws, true);
    ws.on('pong', () => wsAlive.set(ws, true));

    let playerId: string | null = null;
    let sessionTokenHash: string | null = null;
    let currentRoomCode: string | null = null;
    let msgCountWindow = 0;
    let windowStart = Date.now();

    const authTimeout = setTimeout(() => {
      if (!playerId && ws.readyState === WebSocket.OPEN) {
        ws.close(4001, 'auth_timeout');
      }
    }, 10_000);

    const detachFromRoom = (intentionalLeave: boolean) => {
      if (!currentRoomCode || !playerId) return;
      const room = rooms.get(currentRoomCode);
      if (room) {
        if (intentionalLeave) room.leaveHuman(playerId);
        else room.disconnectHuman(playerId);
      }
      currentRoomCode = null;
    };

    ws.on('message', (raw) => {
      // Rate limiter: <= 35 messages/sec per socket
      const now = Date.now();
      if (now - windowStart > 1000) {
        windowStart = now;
        msgCountWindow = 0;
      }
      msgCountWindow += 1;
      if (msgCountWindow > 35) {
        if (playerId) persistence.logAntiCheat(playerId, 'rate_limit', `count=${msgCountWindow}`);
        ws.send(JSON.stringify({ type: 'error', error: 'rate_limited' }));
        return;
      }

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const type = String(msg.type || '');

      if (type === 'auth:hello') {
        const candidateToken = String(msg.token || cookieToken || '');
        const acc = persistence.findAccountByToken(candidateToken);
        if (!acc) {
          ws.send(JSON.stringify({ type: 'error', error: 'invalid_token' }));
          return;
        }
        playerId = acc.id;
        sessionTokenHash = hashToken(candidateToken);
        ws.send(JSON.stringify({ type: 'auth:ok', playerId: acc.id, displayName: acc.displayName }));

        // Auto-detect reconnectable active room for this player (preserving saved jacketColor)!
        for (const room of rooms.values()) {
          if (room.phase === 'playing' && room.participants.has(acc.id)) {
            currentRoomCode = room.code;
            const prevJacket = room.participants.get(acc.id)?.jacketColor || '#1f6f7e';
            room.addHumanPlayer(acc.id, acc.displayName, prevJacket, ws, {
              ageBracket: acc.ageBracket,
              rating: acc.rating,
              verifiedKnowledgeNodeIds: acc.profileState?.educationState?.knowledgeNodeIds ?? [],
            });
            break;
          }
        }
        return;
      }

      if (!playerId) return;
      if (!sessionTokenHash || !persistence.isSessionHashActive(sessionTokenHash)) {
        ws.close(4001, 'session_revoked');
        return;
      }
      const acc = store.accounts[playerId];
      if (!acc) return;

      if (type === 'matchmaking:join') {
        const mode: MatchMode = msg.mode === 'solo' || msg.mode === 'duo' || msg.mode === 'explore' ? msg.mode : 'squad';
        const mapId: MapId = msg.mapId === 'island' ? 'island' : 'metropolis';
        matchmakingQueue.set(playerId, {
          playerId,
          ws,
          mode,
          mapId,
          jacketColor: String(msg.jacketColor || '#1f6f7e').slice(0, 12),
          queuedAt: Date.now(),
        });
        ws.send(JSON.stringify({ type: 'matchmaking:status', queued: true, queueSize: matchmakingQueue.size }));
        tryProcessMatchmaking();
        return;
      }

      if (type === 'matchmaking:leave') {
        matchmakingQueue.delete(playerId);
        ws.send(JSON.stringify({ type: 'matchmaking:status', queued: false, queueSize: matchmakingQueue.size }));
        return;
      }

      if (type === 'room:create') {
        detachFromRoom(true);
        const mode: MatchMode = msg.mode === 'solo' || msg.mode === 'duo' || msg.mode === 'explore' ? msg.mode : 'squad';
        const mapId: MapId = msg.mapId === 'island' ? 'island' : 'metropolis';
        const isPublic = Boolean(msg.isPublic ?? true);
        const reqMax = Number(msg.maxPlayers);
        const maxPlayers = Number.isFinite(reqMax) ? Math.max(2, Math.min(100, Math.round(reqMax))) : 100;
        const room = createRoom(playerId, isPublic, mode, mapId, maxPlayers);
        currentRoomCode = room.code;
        room.addHumanPlayer(playerId, acc.displayName, String(msg.jacketColor || '#1f6f7e'), ws, {
          ageBracket: acc.ageBracket,
          rating: acc.rating,
          verifiedKnowledgeNodeIds: acc.profileState?.educationState?.knowledgeNodeIds ?? [],
        });
        if (isPublic) {
          persistence.pushWorldFeed({
            kind: 'room',
            actorName: acc.displayName,
            textAr: `${acc.displayName} فتح غرفة عامة مباشرة (${room.code}) — ${mode}`,
            textEn: `${acc.displayName} opened live room (${room.code}) — ${mode}`,
          });
          persistence.scheduleSave();
        }
        return;
      }

      if (type === 'room:quick_explore') {
        detachFromRoom(true);
        const mapId: MapId = msg.mapId === 'island' ? 'island' : 'metropolis';
        const jacketColor = String(msg.jacketColor || '#1f6f7e');
        let targetRoom = Array.from(rooms.values()).find((r) => {
          if (!r.isPublic || r.mode !== 'explore' || r.mapId !== mapId || r.participants.size >= r.maxPlayers) {
            return false;
          }
          for (const pid of r.participants.keys()) {
            const other = store.accounts[pid];
            if (!other) continue;
            if (isBlockedBetween(acc, other)) return false;
            if (!areAgeBracketsCompatibleForPublicPlay(acc.ageBracket, other.ageBracket)) return false;
          }
          return true;
        });
        if (!targetRoom) {
          targetRoom = createRoom(playerId, true, 'explore', mapId, 100);
          currentRoomCode = targetRoom.code;
          targetRoom.addHumanPlayer(playerId, acc.displayName, jacketColor, ws, {
            ageBracket: acc.ageBracket,
            rating: acc.rating,
            verifiedKnowledgeNodeIds: acc.profileState?.educationState?.knowledgeNodeIds ?? [],
          });
          targetRoom.startMatch(true);
          persistence.pushWorldFeed({
            kind: 'room',
            actorName: acc.displayName,
            textAr: `${acc.displayName} بدأ عالم الاستكشاف المشترك (${targetRoom.code})`,
            textEn: `${acc.displayName} launched Shared Explore World (${targetRoom.code})`,
          });
          persistence.scheduleSave();
        } else {
          currentRoomCode = targetRoom.code;
          targetRoom.addHumanPlayer(playerId, acc.displayName, jacketColor, ws, {
            ageBracket: acc.ageBracket,
            rating: acc.rating,
            verifiedKnowledgeNodeIds: acc.profileState?.educationState?.knowledgeNodeIds ?? [],
          });
        }
        return;
      }

      if (type === 'room:join') {
        const now = Date.now();
        const failRec = roomJoinFails.get(playerId);
        if (failRec && now <= failRec.resetAt && failRec.count >= 5) {
          ws.send(JSON.stringify({ type: 'error', error: 'too_many_join_attempts' }));
          return;
        }
        const code = String(msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          const prev = failRec && now <= failRec.resetAt ? failRec : { count: 0, resetAt: now + 60_000 };
          prev.count += 1;
          roomJoinFails.set(playerId, prev);
          if (prev.count >= 5) {
            persistence.logAntiCheat(playerId, 'room_code_bruteforce', `attempts=${prev.count}`);
          }
          ws.send(JSON.stringify({ type: 'error', error: 'room_not_found' }));
          return;
        }
        const alreadyInRoom = room.participants.has(playerId);
        if (room.phase === 'playing' && !alreadyInRoom && room.mode !== 'explore') {
          ws.send(JSON.stringify({ type: 'error', error: 'match_already_started' }));
          return;
        }
        if (room.phase === 'ended') {
          ws.send(JSON.stringify({ type: 'error', error: 'room_closed' }));
          return;
        }
        if (!alreadyInRoom) {
          for (const pid of room.participants.keys()) {
            const other = store.accounts[pid];
            if (!other) continue;
            if (isBlockedBetween(acc, other)) {
              ws.send(JSON.stringify({ type: 'error', error: 'blocked_participant_in_room' }));
              return;
            }
            if (room.isPublic && !areAgeBracketsCompatibleForPublicPlay(acc.ageBracket, other.ageBracket)) {
              ws.send(JSON.stringify({ type: 'error', error: 'age_bracket_restricted' }));
              return;
            }
          }
        }
        if (room.participants.size >= room.maxPlayers && !alreadyInRoom) {
          ws.send(JSON.stringify({ type: 'error', error: 'room_full' }));
          return;
        }
        roomJoinFails.delete(playerId);
        detachFromRoom(true);
        currentRoomCode = code;
        room.addHumanPlayer(playerId, acc.displayName, String(msg.jacketColor || '#2f7a57'), ws, {
          ageBracket: acc.ageBracket,
          rating: acc.rating,
          verifiedKnowledgeNodeIds: acc.profileState?.educationState?.knowledgeNodeIds ?? [],
        });
        return;
      }

      if (type === 'room:leave') {
        matchmakingQueue.delete(playerId);
        detachFromRoom(true);
        ws.send(JSON.stringify({ type: 'room:left' }));
        return;
      }

      // Resolve room from currentRoomCode (or matchmaking auto-assigned room)
      let room = currentRoomCode ? rooms.get(currentRoomCode) : undefined;
      if (!room) {
        for (const r of rooms.values()) {
          if (r.participants.has(playerId)) {
            room = r;
            currentRoomCode = r.code;
            break;
          }
        }
      }
      if (!room) return;

      if (type === 'room:ready') {
        const p = room.participants.get(playerId);
        if (p) {
          p.ready = Boolean(msg.ready);
          room.broadcastRoomState();
        }
      } else if (type === 'room:start' && room.hostId === playerId) {
        room.startMatch(msg.fillWithBots !== false);
      } else if (type === 'player:state') {
        room.handleMove(
          playerId,
          Number(msg.x),
          Number(msg.y),
          Number(msg.z),
          Number(msg.heading),
          String(msg.resonance || ''),
          {
            vehicleId: typeof msg.vehicleId === 'string' ? msg.vehicleId : msg.vehicleId === null ? null : undefined,
            crouching: typeof msg.crouching === 'boolean' ? msg.crouching : undefined,
          },
        );
      } else if (type === 'loot:pickup') {
        const res = room.handleLootPickup(playerId, String(msg.lootId || ''));
        ws.send(JSON.stringify({ type: 'loot:result', lootId: msg.lootId, ...res }));
      } else if (type === 'ability:cast') {
        const res = room.handleAbilityCast(
          playerId,
          Number(msg.slot) || 1,
          msg.targetId ? String(msg.targetId) : undefined,
          msg.discipline ? String(msg.discipline) : undefined,
        );
        ws.send(JSON.stringify({ type: 'ability:result', ...res }));
      } else if (type === 'ability:dodge') {
        const res = room.handleDodge(playerId);
        ws.send(JSON.stringify({ type: 'dodge:result', ...res }));
      } else if (type === 'duel:request') {
        const duel = room.createServerDuel(playerId, msg.defenderId ? String(msg.defenderId) : undefined);
        if (!duel) ws.send(JSON.stringify({ type: 'error', error: 'no_rival_in_duel_range' }));
      } else if (type === 'duel:answer') {
        const res = room.gradeServerDuel(playerId, String(msg.duelId || ''), msg.answer);
        ws.send(JSON.stringify({ type: 'duel:result', duelId: msg.duelId, ...res }));
      } else if (type === 'team:revive') {
        const ok = room.handleRevive(playerId);
        ws.send(JSON.stringify({ type: 'team:revive_result', ok }));
      } else if (type === 'team:recall') {
        const ok = room.handleRecall(playerId);
        ws.send(JSON.stringify({ type: 'team:recall_result', ok }));
      } else if (type === 'vehicle:board') {
        const res = room.handleBoardVehicle(playerId, String(msg.vehicleId || ''));
        ws.send(JSON.stringify({ type: 'vehicle:board_result', ...res }));
      } else if (type === 'vehicle:exit') {
        const res = room.handleExitVehicle(playerId);
        ws.send(JSON.stringify({ type: 'vehicle:exit_result', ...res }));
      } else if (type === 'world:prop_toggle') {
        const res = room.handleToggleProp(
          playerId,
          String(msg.propId || ''),
          typeof msg.open === 'boolean' ? msg.open : undefined,
        );
        ws.send(JSON.stringify({ type: 'world:prop_result', ...res }));
      } else if (type === 'world:rig_update') {
        const res = room.handleRigCalibrated(
          playerId,
          String(msg.rigId || ''),
          Number(msg.value),
          false,
        );
        ws.send(JSON.stringify({ type: 'world:rig_result', ...res }));
      } else if (type === 'npc:interact') {
        const res = room.handleNpcInteract(playerId, String(msg.npcId || ''));
        ws.send(JSON.stringify({ type: 'npc:interact_result', ...res }));
      } else if (type === 'player:ping') {
        room.broadcast(
          {
            type: 'player:ping',
            fromId: playerId,
            displayName: acc.displayName,
            x: Math.max(-WORLD_HALF_SIZE, Math.min(WORLD_HALF_SIZE, Number(msg.x) || 0)),
            z: Math.max(-WORLD_HALF_SIZE, Math.min(WORLD_HALF_SIZE, Number(msg.z) || 0)),
          },
          playerId,
        );
      } else if (type === 'chat:preset') {
        if (isAccountMuted(acc)) {
          ws.send(JSON.stringify({ type: 'error', error: 'account_muted', mutedUntil: acc.chatMutedUntil }));
          return;
        }
        const presetId = String(msg.presetId || '');
        const preset = Object.hasOwn(SAFE_PRESET_MESSAGES, presetId)
          ? SAFE_PRESET_MESSAGES[presetId]
          : undefined;
        if (!preset) return;
        room.broadcast({
          type: 'chat:preset',
          fromId: playerId,
          displayName: acc.displayName,
          presetId,
          textAr: preset.ar,
          textEn: preset.en,
        });
      }
    });

    ws.on('close', () => {
      clearTimeout(authTimeout);
      const nextCount = (wsConnectionsByIp.get(remoteIp) ?? 1) - 1;
      if (nextCount <= 0) wsConnectionsByIp.delete(remoteIp);
      else wsConnectionsByIp.set(remoteIp, nextCount);
      if (playerId) matchmakingQueue.delete(playerId);
      detachFromRoom(false); // Preserve avatar for 90s reconnect window!
    });
  });

  const shutdown = (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(JSON.stringify({ event: 'server_shutdown_start', signal, activeRooms: rooms.size, wsClients: wss.clients.size }));
    clearInterval(matchmakingTimer);
    clearInterval(wsHeartbeatTimer);
    clearInterval(cooldownGcTimer);
    const forceExit = setTimeout(() => process.exit(1), 5_000);
    forceExit.unref?.();
    for (const client of wss.clients) {
      try {
        client.close(1001, 'server_shutting_down');
      } catch {
        client.terminate();
      }
    }
    for (const r of rooms.values()) r.dispose();
    persistence.close().finally(() => {
      wss.close(() => {
        httpServer.close(() => {
          console.log(JSON.stringify({ event: 'server_shutdown_complete' }));
          process.exit(0);
        });
        httpServer.closeIdleConnections?.();
        httpServer.closeAllConnections?.();
      });
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Rtiqa World authoritative server running on http://0.0.0.0:${PORT} (WS /ws, storage=${persistence.backendMode})`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start Rtiqa World server:', err);
  process.exit(1);
});

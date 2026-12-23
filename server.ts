import express, { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import {
  AgeBracket,
  ExplorerAccount,
  hashToken,
  MapId,
  MatchMode,
  PersistenceManager,
} from './server/persistence';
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

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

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

const BLOCKED_WORDS = ['admin', 'hate', 'kill', 'weapon', 'gun', 'sex', 'spam'];

function sanitizeDisplayName(raw: unknown): string {
  const cleaned = String(raw ?? '')
    .replace(/[^\p{L}\p{N}\s\-_]/gu, '')
    .trim()
    .slice(0, 20);
  if (cleaned.length < 2) return `Explorer-${crypto.randomInt(100, 999)}`;
  if (BLOCKED_WORDS.some((w) => cleaned.toLowerCase().includes(w))) {
    return `Scholar-${crypto.randomInt(100, 999)}`;
  }
  return cleaned;
}

function getRankTier(rating: number): { id: string; ar: string; en: string; color: string } {
  if (rating >= 1800) return { id: 'scholar', ar: 'العالِم الأعظم', en: 'Grand Scholar', color: '#f59e0b' };
  if (rating >= 1550) return { id: 'diamond', ar: 'ماسي', en: 'Diamond', color: '#38bdf8' };
  if (rating >= 1350) return { id: 'platinum', ar: 'بلاتيني', en: 'Platinum', color: '#2dd4bf' };
  if (rating >= 1200) return { id: 'gold', ar: 'ذهبي', en: 'Gold', color: '#fbbf24' };
  if (rating >= 1050) return { id: 'silver', ar: 'فضي', en: 'Silver', color: '#cbd5e1' };
  return { id: 'bronze', ar: 'برونزي', en: 'Bronze', color: '#fb923c' };
}

function getAuthAccount(req: Request): ExplorerAccount | null {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  return persistence.findAccountByToken(token);
}

function publicAccountView(acc: ExplorerAccount) {
  return {
    id: acc.id,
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
  let code = 'RTQ-';
  for (let i = 0; i < 4; i++) code += chars[crypto.randomInt(0, chars.length)];
  return rooms.has(code) ? generateRoomCode() : code;
}

function createRoom(hostId: string, isPublic: boolean, mode: MatchMode, mapId: MapId): AuthoritativeRoom {
  const code = generateRoomCode();
  const room = new AuthoritativeRoom(code, hostId, isPublic, mode, mapId, persistence, (emptyCode) => {
    rooms.delete(emptyCode);
  });
  rooms.set(code, room);
  return room;
}

function tryProcessMatchmaking(): void {
  if (matchmakingQueue.size === 0) return;
  const now = Date.now();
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
    if (entries.length < 2) continue;
    // Sort by rating so close skill levels match together first
    entries.sort((a, b) => (store.accounts[a.playerId]?.rating ?? 1000) - (store.accounts[b.playerId]?.rating ?? 1000));
    const batch = entries.slice(0, 8);
    const first = batch[0];
    const room = createRoom(first.playerId, true, first.mode, first.mapId);
    for (const item of batch) {
      matchmakingQueue.delete(item.playerId);
      const acc = store.accounts[item.playerId];
      if (!acc) continue;
      room.addHumanPlayer(acc.id, acc.displayName, item.jacketColor, item.ws, {
        ageBracket: acc.ageBracket,
        rating: acc.rating,
      });
      room.sendTo(acc.id, { type: 'matchmaking:matched', roomCode: room.code });
    }
    room.startMatch(true);
  }

  // Fallback after 6s wait: group remaining queue by mode:mapId (with server fairness equalization)
  const fallbackGroups = new Map<string, Array<{ playerId: string; ws: WebSocket; mode: MatchMode; mapId: MapId; jacketColor: string; queuedAt: number }>>();
  for (const entry of matchmakingQueue.values()) {
    const key = `${entry.mode}:${entry.mapId}`;
    const arr = fallbackGroups.get(key) ?? [];
    arr.push(entry);
    fallbackGroups.set(key, arr);
  }
  for (const entries of fallbackGroups.values()) {
    const readyByWait = entries.some((e) => now - e.queuedAt >= 6000);
    if (!readyByWait && entries.length < 2) continue;
    const batch = entries.slice(0, 8);
    const first = batch[0];
    const room = createRoom(first.playerId, true, first.mode, first.mapId);
    for (const item of batch) {
      matchmakingQueue.delete(item.playerId);
      const acc = store.accounts[item.playerId];
      if (!acc) continue;
      room.addHumanPlayer(acc.id, acc.displayName, item.jacketColor, item.ws, {
        ageBracket: acc.ageBracket,
        rating: acc.rating,
      });
      room.sendTo(acc.id, { type: 'matchmaking:matched', roomCode: room.code });
    }
    room.startMatch(true);
  }
}

setInterval(tryProcessMatchmaking, 1500);

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Per-IP HTTP rate limiter (sliding 60s window)
  const httpHits = new Map<string, { count: number; resetAt: number }>();
  app.use((req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    let rec = httpHits.get(ip);
    if (!rec || now > rec.resetAt) {
      rec = { count: 0, resetAt: now + 60_000 };
      if (httpHits.size > 5000) httpHits.clear();
      httpHits.set(ip, rec);
    }
    rec.count += 1;
    const limit = req.path.startsWith('/api/') ? 240 : 600;
    if (rec.count > limit) {
      res.status(429).json({ error: 'rate_limited' });
      return;
    }
    next();
  });

  app.get('/api/v1/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      serverAuthoritative: true,
      backendMode: persistence.backendMode,
      seasonNumber: store.seasonNumber,
      activeRooms: rooms.size,
      queuedPlayers: matchmakingQueue.size,
      totalExplorers: Object.keys(store.accounts).length,
      antiCheatEventsCount: store.antiCheatEvents.length,
      postgresSchemaReady: true,
      schemaPath: 'server/schema.sql',
    });
  });

  // Child-safe account creation / update (stores SHA-256 token hash only!)
  app.post('/api/v1/auth/session', (req: Request, res: Response) => {
    const existing = getAuthAccount(req);
    if (existing) {
      if (typeof req.body?.displayName === 'string') {
        existing.displayName = sanitizeDisplayName(req.body.displayName);
      }
      if (req.body?.ageBracket === 'child' || req.body?.ageBracket === 'teen' || req.body?.ageBracket === 'adult') {
        existing.ageBracket = req.body.ageBracket;
        existing.safeMode = existing.ageBracket !== 'adult' ? true : Boolean(req.body?.safeMode ?? true);
      }
      persistence.scheduleSave();
      const rawToken = (req.headers.authorization || '').slice(7).trim();
      res.json({ token: rawToken, account: publicAccountView(existing) });
      return;
    }

    const id = `EX-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const token = crypto.randomBytes(24).toString('hex');
    const ageBracket: AgeBracket =
      req.body?.ageBracket === 'teen' || req.body?.ageBracket === 'adult' ? req.body.ageBracket : 'child';
    const countryCode = String(req.body?.countryCode ?? 'GL')
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 2) || 'GL';

    const account: ExplorerAccount = {
      id,
      tokenHash: hashToken(token),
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
      registeredTournaments: [],
      completedDailyIds: [],
      createdAt: Date.now(),
      lastSeenAt: Date.now(),
    };
    store.accounts[id] = account;
    persistence.scheduleSave();
    res.status(201).json({ token, account: publicAccountView(account) });
  });

  app.get('/api/v1/auth/me', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    res.json({ account: publicAccountView(acc) });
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
    const rawPts = Number(req.body?.points);
    const points = Number.isFinite(rawPts) ? Math.max(1, Math.min(10, Math.floor(rawPts))) : 1;
    const target = (store.globalEvents ?? []).find((e) => e.id === eventId);
    if (!target) {
      res.status(404).json({ error: 'event_not_found' });
      return;
    }
    const prevMy = target.contributors[acc.id] ?? 0;
    const wasCompleted = target.progress >= target.goal;
    target.progress = Math.min(target.goal, target.progress + points);
    target.contributors[acc.id] = prevMy + points;
    acc.seasonXp += points * 8;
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
    res.json({
      ok: true,
      event: {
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
      },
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
    const pts = Math.max(1, Math.min(4, sol?.pts ?? 2));
    const wasCompleted = target.progress >= target.goal;
    target.progress = Math.min(target.goal, target.progress + pts);
    target.contributors[acc.id] = (target.contributors[acc.id] ?? 0) + pts;
    acc.seasonXp += pts * 9;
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
    const clampStat = (val: unknown, fallback: number) => {
      const n = Number(val);
      return Number.isFinite(n) ? Math.max(10, Math.min(80, Math.floor(n))) : fallback;
    };
    const existingIdx = (store.arenaRobots ?? []).findIndex((r) => r.id === `bot-${acc.id}`);
    const prev = existingIdx >= 0 ? store.arenaRobots[existingIdx] : null;
    const entry: ArenaRobotSnapshot = {
      id: `bot-${acc.id}`,
      ownerName: acc.displayName,
      countryCode: acc.countryCode,
      robotName: sanitizeDisplayName(body.robotName || 'رافق').slice(0, 16),
      level: Math.max(1, Math.min(20, Math.floor(Number(body.level) || 1))),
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
    const opponentId = typeof req.body?.opponentId === 'string' ? req.body.opponentId : '';
    const rival = (store.arenaRobots ?? []).find((r) => r.id === opponentId);
    if (!rival) {
      res.status(404).json({ error: 'opponent_not_found' });
      return;
    }
    const clampStat = (val: unknown, fallback: number) => {
      const n = Number(val);
      return Number.isFinite(n) ? Math.max(10, Math.min(80, Math.floor(n))) : fallback;
    };
    const myInput = req.body?.myBot ?? {};
    const myEntry = (store.arenaRobots ?? []).find((r) => r.id === `bot-${acc.id}`);
    const myBot = {
      int: clampStat(myInput.int, myEntry?.int ?? 22),
      agi: clampStat(myInput.agi, myEntry?.agi ?? 16),
      coop: clampStat(myInput.coop, myEntry?.coop ?? 19),
      behavior: validBehavior(myInput.behavior ?? myEntry?.behavior),
      policy: {
        obstacle: validObs(myInput.policy?.obstacle ?? myEntry?.policy?.obstacle),
        lowEnergy: validEng(myInput.policy?.lowEnergy ?? myEntry?.policy?.lowEnergy),
        behindRival: validRiv(myInput.policy?.behindRival ?? myEntry?.policy?.behindRival),
      },
      rating: myEntry?.rating ?? 1000,
    };
    const match = simulateRobotArenaMatch(
      myBot,
      rival,
      Date.now() % 10000 + acc.id.charCodeAt(acc.id.length - 1),
    );
    if (myEntry) {
      myEntry.rating = Math.max(850, myEntry.rating + match.ratingDelta);
      if (match.won) myEntry.wins += 1;
    }
    acc.seasonXp += match.xpWon;
    persistence.scheduleSave();
    res.json({
      ok: true,
      opponentName: rival.robotName,
      newRating: Math.max(850, (myEntry?.rating ?? 1000) + (myEntry ? 0 : match.ratingDelta)),
      result: match,
    });
  });

  app.post('/api/v1/duels/scientific-exchange', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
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

    acc.seasonXp += result.masteryXpGain;
    if (result.won) acc.duelsWon += 1;
    persistence.scheduleSave();

    res.json({
      ok: true,
      equalized: check.equalizeLevels,
      result,
      temporaryLoot,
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
    const rawPracticeXp = Number(body.practiceXp);
    const rawCoins = Number(body.coins);
    const rawGems = Number(body.gems);

    const prevXp = prev?.practiceXp ?? 0;
    const prevCoins = prev?.coins ?? 160;
    const prevGems = prev?.gems ?? 10;

    // Anti-cheat bound: prevent arbitrary client resource fabrication across syncs
    const boundedXp = Number.isFinite(rawPracticeXp)
      ? Math.max(0, Math.min(prevXp + 350, Math.floor(rawPracticeXp)))
      : prevXp;
    const boundedCoins = Number.isFinite(rawCoins)
      ? Math.max(0, Math.min(prevCoins + 350, Math.floor(rawCoins)))
      : prevCoins;
    const boundedGems = Number.isFinite(rawGems)
      ? Math.max(0, Math.min(prevGems + 50, Math.floor(rawGems)))
      : prevGems;

    const appearance =
      body.appearance && typeof body.appearance === 'object' && !Array.isArray(body.appearance)
        ? (body.appearance as Record<string, unknown>)
        : prev?.appearance ?? {};
    const homeState =
      body.homeState && typeof body.homeState === 'object' && !Array.isArray(body.homeState)
        ? (body.homeState as Record<string, unknown>)
        : prev?.homeState ?? {};

    acc.profileState = {
      practiceXp: boundedXp,
      coins: boundedCoins,
      gems: boundedGems,
      appearance,
      homeState,
      updatedAt: Date.now(),
    };

    if (typeof body.announcementAr === 'string' && typeof body.announcementEn === 'string') {
      persistence.pushWorldFeed({
        kind: 'relic',
        actorName: acc.displayName,
        textAr: body.announcementAr.slice(0, 100),
        textEn: body.announcementEn.slice(0, 100),
      });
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

  app.get('/api/v1/events/daily', (_req: Request, res: Response) => {
    res.json({ events: DAILY_EVENTS, presets: SAFE_PRESET_MESSAGES });
  });

  app.get('/api/v1/friends', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const list = acc.friends
      .map((fid) => store.accounts[fid])
      .filter((f): f is ExplorerAccount => Boolean(f))
      .map((f) => ({
        id: f.id,
        displayName: f.displayName,
        countryCode: f.countryCode,
        rating: f.rating,
        tier: getRankTier(f.rating),
        online: Date.now() - f.lastSeenAt < 120_000,
      }));
    res.json({ friends: list });
  });

  app.post('/api/v1/friends', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const targetId = String(req.body?.friendId ?? '').trim().toUpperCase();
    const target = Object.hasOwn(store.accounts, targetId) ? store.accounts[targetId] : undefined;
    if (!target || target.id === acc.id) {
      res.status(404).json({ error: 'explorer_not_found' });
      return;
    }
    if (!acc.friends.includes(target.id) && acc.friends.length < 50) acc.friends.push(target.id);
    if (!target.friends.includes(acc.id) && target.friends.length < 50) target.friends.push(acc.id);
    persistence.scheduleSave();
    res.json({ ok: true, friendId: target.id, account: publicAccountView(acc) });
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
    const name = sanitizeDisplayName(req.body?.name);
    const tag = String(req.body?.tag ?? 'RTQ').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'RTQ';
    const description = String(req.body?.description ?? '').trim().slice(0, 120);
    const id = `club-${crypto.randomBytes(3).toString('hex')}`;
    store.clubs[id] = {
      id, name, tag,
      description: description || 'نادي علمي وتعاوني في عالم رتقاء.',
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
    if (acc.clubId && store.clubs[acc.clubId]) {
      store.clubs[acc.clubId].members = store.clubs[acc.clubId].members.filter((m) => m !== acc.id);
    }
    if (!club.members.includes(acc.id)) club.members.push(acc.id);
    acc.clubId = club.id;
    club.totalRating = club.members.reduce((sum, mid) => sum + (store.accounts[mid]?.rating ?? 1000), 0);
    persistence.scheduleSave();
    res.json({ ok: true, clubId: club.id, account: publicAccountView(acc) });
  });

  app.post('/api/v1/safety/report', (_req: Request, res: Response) => {
    store.reportsCount += 1;
    persistence.scheduleSave();
    res.json({ ok: true, message: 'report_logged_for_review' });
  });

  // Offline/Practice records sync endpoint (server flags `serverAuthoritative: false` and bounds rewards!)
  app.post('/api/v1/games/records/sync', (req: Request, res: Response) => {
    const acc = getAuthAccount(req);
    if (!acc) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const body = req.body ?? {};
    const idempotencyKey = String(body.idempotencyKey ?? '').trim().slice(0, 64);
    if (!idempotencyKey || store.processedSyncKeys.includes(idempotencyKey)) {
      res.status(409).json({ error: 'duplicate_or_missing_idempotency_key' });
      return;
    }

    const victory = Boolean(body.victory);
    const duelsWon = Math.max(0, Math.min(20, Math.floor(Number(body.duelsWon) || 0)));
    const rescues = Math.max(0, Math.min(12, Math.floor(Number(body.rescues) || 0)));
    const counters = Math.max(0, Math.min(30, Math.floor(Number(body.countersTriggered) || 0)));
    const distance = Math.max(0, Math.min(15000, Number(body.distanceMeters) || 0));
    const mode: MatchMode =
      body.mode === 'solo' || body.mode === 'duo' || body.mode === 'squad' ? body.mode : 'explore';

    // Practice/client-submitted matches earn capped practice season XP and NEVER inflate official competitive rating!
    const verifiedXp = Math.min(180, Math.round((victory ? 60 : 25) + duelsWon * 15 + rescues * 12));
    const ratingDelta = 0; // Competitive rating ONLY changes in Server-Authoritative WS rooms!

    acc.matches += 1;
    if (victory) acc.wins += 1;
    acc.duelsWon += duelsWon;
    acc.rescues += rescues;
    acc.seasonXp += verifiedXp;

    if (duelsWon >= 2 && !acc.completedDailyIds.includes('daily-optics-3')) {
      acc.completedDailyIds.push('daily-optics-3');
      acc.seasonXp += 240;
    }
    if (rescues >= 1 && !acc.completedDailyIds.includes('daily-rescue-1')) {
      acc.completedDailyIds.push('daily-rescue-1');
      acc.seasonXp += 200;
    }
    if (distance >= 250 && !acc.completedDailyIds.includes('daily-island-explore')) {
      acc.completedDailyIds.push('daily-island-explore');
      acc.seasonXp += 180;
    }

    store.matchRecords.push({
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
      createdAt: Date.now(),
    });
    store.processedSyncKeys.push(idempotencyKey);
    if (store.processedSyncKeys.length > 500) store.processedSyncKeys = store.processedSyncKeys.slice(-500);
    if (victory) {
      persistence.pushWorldFeed({
        kind: 'match',
        actorName: acc.displayName,
        textAr: `${acc.displayName} حقق انتصارًا في نمط ${mode} (${duelsWon} مواجهات)`,
        textEn: `${acc.displayName} claimed victory in ${mode} (${duelsWon} duels)`,
      });
    }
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
  const wss = new WebSocketServer({ server: httpServer, path: '/ws', maxPayload: 16 * 1024 });

  wss.on('connection', (ws) => {
    let playerId: string | null = null;
    let currentRoomCode: string | null = null;
    let msgCountWindow = 0;
    let windowStart = Date.now();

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
        const acc = persistence.findAccountByToken(String(msg.token || ''));
        if (!acc) {
          ws.send(JSON.stringify({ type: 'error', error: 'invalid_token' }));
          return;
        }
        playerId = acc.id;
        ws.send(JSON.stringify({ type: 'auth:ok', playerId: acc.id, displayName: acc.displayName }));

        // Auto-detect reconnectable active room for this player!
        for (const room of rooms.values()) {
          if (room.phase === 'playing' && room.participants.has(acc.id)) {
            currentRoomCode = room.code;
            room.addHumanPlayer(acc.id, acc.displayName, '#1f6f7e', ws);
            break;
          }
        }
        return;
      }

      if (!playerId) return;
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
        const room = createRoom(playerId, isPublic, mode, mapId);
        currentRoomCode = room.code;
        room.addHumanPlayer(playerId, acc.displayName, String(msg.jacketColor || '#1f6f7e'), ws, {
          ageBracket: acc.ageBracket,
          rating: acc.rating,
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
        let targetRoom = Array.from(rooms.values()).find(
          (r) => r.isPublic && r.mode === 'explore' && r.mapId === mapId && r.participants.size < r.maxPlayers,
        );
        if (!targetRoom) {
          targetRoom = createRoom(playerId, true, 'explore', mapId);
          currentRoomCode = targetRoom.code;
          targetRoom.addHumanPlayer(playerId, acc.displayName, jacketColor, ws, {
            ageBracket: acc.ageBracket,
            rating: acc.rating,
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
          });
        }
        return;
      }

      if (type === 'room:join') {
        const code = String(msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          ws.send(JSON.stringify({ type: 'error', error: 'room_not_found' }));
          return;
        }
        if (room.participants.size >= room.maxPlayers && !room.participants.has(playerId)) {
          ws.send(JSON.stringify({ type: 'error', error: 'room_full' }));
          return;
        }
        detachFromRoom(true);
        currentRoomCode = code;
        room.addHumanPlayer(playerId, acc.displayName, String(msg.jacketColor || '#2f7a57'), ws, {
          ageBracket: acc.ageBracket,
          rating: acc.rating,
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
        room.handleMove(playerId, Number(msg.x), Number(msg.y), Number(msg.z), Number(msg.heading), String(msg.resonance || ''));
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
      } else if (type === 'player:ping') {
        room.broadcast(
          {
            type: 'player:ping',
            fromId: playerId,
            displayName: acc.displayName,
            x: Math.max(-76, Math.min(76, Number(msg.x) || 0)),
            z: Math.max(-76, Math.min(76, Number(msg.z) || 0)),
          },
          playerId,
        );
      } else if (type === 'chat:preset') {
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
      if (playerId) matchmakingQueue.delete(playerId);
      detachFromRoom(false); // Preserve avatar for 90s reconnect window!
    });
  });

  const shutdown = () => {
    persistence.flushNow();
    for (const r of rooms.values()) r.dispose();
    httpServer.close(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Rtiqa World authoritative server running on http://0.0.0.0:${PORT} (WS /ws, storage=${persistence.backendMode})`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start Rtiqa World server:', err);
  process.exit(1);
});

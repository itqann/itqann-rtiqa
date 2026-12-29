import { MapId, WeatherKind } from './catalog';
import { ChallengeKind } from './challenges';
import { MatchMode, ResonanceElement } from './matchEngine';
import type { ArenaMatchResult, ArenaRobotSnapshot, RobotBehaviorId, RobotPolicy } from './advancedAiSystems';
import {
  detectNativeStandaloneShell,
  isJsonHttpResponse,
  resolveServerConnectionState,
  ServerConnectionState,
} from './deviceAndHudConfig';

export interface RankTier {
  id: string;
  ar: string;
  en: string;
  color: string;
}

export interface EducationProgressState {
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

export interface SyncedProfileState {
  practiceXp: number;
  coins: number;
  gems: number;
  appearance: Record<string, unknown>;
  homeState: Record<string, unknown>;
  educationState?: EducationProgressState | null;
  updatedAt: number;
}

export interface WorldFeedItem {
  id: string;
  kind: 'match' | 'relic' | 'room' | 'club';
  actorName: string;
  textAr: string;
  textEn: string;
  at: number;
}

export interface LiveWorldStatus {
  serverAuthoritative: boolean;
  activeRooms: number;
  queuedPlayers: number;
  onlineExplorers: number;
  totalExplorers: number;
  openRooms: MultiplayerRoomInfo[];
  feed: WorldFeedItem[];
  presets: Record<string, PresetMessage>;
}

export interface OnlineAccount {
  id: string;
  handle?: string | null;
  isPermanent?: boolean;
  hasRecoveryCode?: boolean;
  moderationFlagged?: boolean;
  chatMutedUntil?: number | null;
  displayName: string;
  countryCode: string;
  ageBracket: 'child' | 'teen' | 'adult';
  safeMode: boolean;
  rating: number;
  rank: RankTier;
  seasonXp: number;
  wins: number;
  matches: number;
  duelsWon: number;
  rescues: number;
  clubId: string | null;
  friends: string[];
  registeredTournaments: string[];
  completedDailyIds: string[];
  profileState?: SyncedProfileState | null;
}

export interface RemotePlayerState {
  id: string;
  displayName: string;
  teamId: number;
  ready: boolean;
  x: number;
  y: number;
  z: number;
  heading: number;
  resonance: ResonanceElement;
  status: 'alive' | 'downed' | 'eliminated';
  jacketColor: string;
  vehicleId?: string | null;
  vehicleRole?: 'driver' | 'passenger' | null;
  seatIndex?: number | null;
  crouching?: boolean;
  lastMoveAt: number;
}

export interface ServerVehicleState {
  id: string;
  kind: string;
  x: number;
  z: number;
  heading: number;
  capacity: number;
  driverId: string | null;
  passengerIds: string[];
}

export interface ServerSkyTrainState {
  id: 'sky-train';
  x: number;
  z: number;
  heading: number;
  capacity: number;
  passengerIds: string[];
}

export interface MultiplayerRoomInfo {
  code: string;
  hostId: string;
  isPublic: boolean;
  mode: MatchMode;
  mapId: MapId;
  phase: 'lobby' | 'playing';
  maxPlayers: number;
  playerCount: number;
  players: RemotePlayerState[];
}

export interface LeaderboardEntry {
  rankPosition: number;
  id: string;
  displayName: string;
  countryCode: string;
  rating: number;
  tier: RankTier;
  wins: number;
  duelsWon: number;
  seasonXp: number;
}

export interface TournamentInfo {
  id: string;
  titleAr: string;
  titleEn: string;
  mode: MatchMode;
  mapId: MapId;
  startsAt: string;
  prizeBadgeAr: string;
  prizeBadgeEn: string;
  maxParticipants: number;
  participantCount: number;
  status: 'open' | 'active' | 'completed';
}

export interface DailyEventInfo {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  rewardXp: number;
  rewardRating: number;
  kind: string;
  claimed?: boolean;
  qualified?: boolean;
}

export interface ClubInfo {
  id: string;
  name: string;
  tag: string;
  description: string;
  memberCount: number;
  totalRating: number;
}

export interface FriendInfo {
  id: string;
  displayName: string;
  countryCode: string;
  rating: number;
  tier: RankTier;
  online: boolean;
}

export interface PresetMessage {
  ar: string;
  en: string;
}

const TOKEN_KEY = 'rtiqa-world.session-token.v1';

const RAW_API_BASE = (() => {
  try {
    const raw = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env?.VITE_RTIQA_API_URL;
    if (!raw || typeof raw !== 'string') return '';
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:' && u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') return '';
    return u.origin;
  } catch {
    return '';
  }
})();

export function resolveApiUrl(apiPath: string): string {
  return RAW_API_BASE ? `${RAW_API_BASE}${apiPath}` : apiPath;
}

export function resolveWsUrl(): string {
  if (RAW_API_BASE) {
    const u = new URL(RAW_API_BASE);
    const wsProto = u.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${wsProto}//${u.host}/ws`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${window.location.host}/ws`;
}

const API_CREDENTIALS: RequestCredentials = RAW_API_BASE ? 'include' : 'same-origin';

export interface ServerDuelPrompt {
  id: string;
  defenderId: string;
  kind: ChallengeKind;
  prompt: Record<string, unknown>;
}

export interface MatchRecordEntry {
  id: string;
  roomCode: string | null;
  mode: MatchMode;
  mapId: MapId;
  victory: boolean;
  duelsWon: number;
  rescues: number;
  verifiedXp: number;
  ratingDelta: number;
  serverAuthoritative: boolean;
  createdAt: number;
}

export interface RemoteAbilityFxEvent {
  kind: 'beam' | 'shield' | 'optics' | 'drone';
  fromId: string;
  x: number;
  z: number;
  tx?: number;
  tz?: number;
  color: string;
}

export interface ServerLootSnapshotItem {
  id: string;
  x: number;
  z: number;
  itemId: string;
  rarity: string;
  kp: number;
  openedBy: string | null;
}

export interface OnlineCallbacks {
  onStatus?: (connected: boolean) => void;
  onRoom?: (room: MultiplayerRoomInfo | null) => void;
  onRemotePlayers?: (players: RemotePlayerState[]) => void;
  onMatchStarted?: (room: MultiplayerRoomInfo) => void;
  onMatchmaking?: (queued: boolean, queueSize: number) => void;
  onReconnected?: (roomCode: string) => void;
  onServerMatchOver?: (result: { winnerTeamId: number; payouts: Array<{ id: string; victory: boolean; verifiedXp: number; ratingDelta: number }> }) => void;
  onServerDuel?: (duel: ServerDuelPrompt) => void;
  onAntiCheatCorrection?: (x: number, y: number, z: number) => void;
  onRemotePing?: (fromName: string, x: number, z: number) => void;
  onRemoteAbilityFx?: (fx: RemoteAbilityFxEvent) => void;
  onServerLootSync?: (loot: ServerLootSnapshotItem[]) => void;
  onLootOpened?: (ev: { lootId: string; byId: string; kpGain: number }) => void;
  onPresetChat?: (msg: { fromId: string; fromName: string; textAr: string; textEn: string }) => void;
  onEnvironmentSync?: (env: { weather: WeatherKind; timeOfDay: number }) => void;
  onVehiclesSync?: (data: { vehicles: ServerVehicleState[]; skyTrain?: ServerSkyTrainState }) => void;
  onPropState?: (ev: { propId: string; open: boolean; byId?: string }) => void;
  onAllPropsSync?: (props: Record<string, boolean>) => void;
  onRigState?: (ev: { rigId: string; value: number; calibrated: boolean; byId?: string }) => void;
  onWorldIncidentUpdate?: (inc: { id: string; progress: number; goal: number; completed: boolean }) => void;
  onWorldEventUpdate?: (ev: { id: string; progress: number; goal: number; contributorCount: number; completed: boolean }) => void;
  onNpcEffect?: (ev: { byId: string; npcId: string; shield: number; focus: number }) => void;
  onError?: (err: string) => void;
}

class RtiqaOnlineClient {
  private token: string | null = null;
  private ws: WebSocket | null = null;
  private account: OnlineAccount | null = null;
  private room: MultiplayerRoomInfo | null = null;
  private remotePlayers = new Map<string, RemotePlayerState>();
  private callbacks: OnlineCallbacks = {};
  private reconnectTimer: number | null = null;
  private wsConnectTimeout: number | null = null;
  private lastStateSentAt = 0;
  private checkingConnection = true;
  private apiReachable = false;
  private standaloneNoBackend = false;
  private wsReconnectAttempt = 0;
  private connectionState: ServerConnectionState = 'checking';
  private stateListeners = new Set<(state: ServerConnectionState) => void>();

  constructor() {
    // Keep bearer token strictly in JS memory (never persist in localStorage/sessionStorage).
    // Clear any legacy tokens stored by older builds.
    this.token = null;
    try {
      window.sessionStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem(TOKEN_KEY);
    } catch {
      // Ignore storage errors
    }
    this.standaloneNoBackend =
      typeof window !== 'undefined' &&
      detectNativeStandaloneShell(
        {
          protocol: window.location.protocol,
          hostname: window.location.hostname,
          port: window.location.port,
        },
        RAW_API_BASE,
      );
    this.refreshConnectionState(false);
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('online', () => {
        if (this.standaloneNoBackend || this.isConnected()) return;
        this.wsReconnectAttempt = 0;
        this.authRetryAfterUntil = 0;
        void this.ensureSession();
      });
    }
  }

  private refreshConnectionState(notifyStatusCallback = true): void {
    const next = resolveServerConnectionState({
      checking: this.checkingConnection,
      wsConnected: this.isConnected(),
      apiReachable: this.apiReachable,
      standaloneNoBackend: this.standaloneNoBackend,
    });
    if (next !== this.connectionState) {
      this.connectionState = next;
      for (const listener of this.stateListeners) {
        try {
          listener(next);
        } catch {
          // Ignore listener exceptions
        }
      }
    }
    if (notifyStatusCallback) {
      this.callbacks.onStatus?.(this.isConnected());
    }
  }

  public getConnectionState(): ServerConnectionState {
    return this.connectionState;
  }

  public subscribeConnectionState(listener: (state: ServerConnectionState) => void): () => void {
    this.stateListeners.add(listener);
    listener(this.connectionState);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public setCallbacks(cb: OnlineCallbacks): void {
    this.callbacks = cb;
  }

  public getAccount(): OnlineAccount | null {
    return this.account;
  }

  public getRoom(): MultiplayerRoomInfo | null {
    return this.room;
  }

  public isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  private getHeaders(): HeadersInit {
    const h: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'rtiqa-world',
    };
    if (this.token) h.Authorization = `Bearer ${this.token}`;
    return h;
  }

  private async readJsonIfValid<T>(res: Response): Promise<T | null> {
    if (!isJsonHttpResponse(res.headers.get('content-type'), res.status)) {
      return null;
    }
    try {
      return (await res.json()) as T;
    } catch {
      return null;
    }
  }

  private async fetchWithTimeout(url: string, init?: RequestInit, timeoutMs = 4500): Promise<Response> {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      return await fetch(url, {
        ...init,
        signal: controller?.signal,
      });
    } finally {
      if (timer !== null) window.clearTimeout(timer);
    }
  }

  private sessionInFlight: Promise<OnlineAccount | null> | null = null;
  private lastSessionVerifiedAt = 0;
  private authRetryAfterUntil = 0;

  private persistToken(token: string | null): void {
    this.token = token;
    try {
      window.sessionStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem(TOKEN_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  private recordRetryAfter(res: Response): void {
    const header = Number(res.headers.get('Retry-After'));
    const waitSec = Number.isFinite(header) && header > 0 ? Math.min(30, Math.max(2, header)) : 5;
    this.authRetryAfterUntil = Date.now() + waitSec * 1000;
  }

  public async ensureSession(displayName?: string, ageBracket?: 'child' | 'teen' | 'adult'): Promise<OnlineAccount | null> {
    const isRoutineCheck = !displayName && !ageBracket;
    if (isRoutineCheck) {
      if (this.account && Date.now() - this.lastSessionVerifiedAt < 30_000) {
        this.checkingConnection = false;
        this.apiReachable = true;
        this.refreshConnectionState();
        this.connectWs();
        return this.account;
      }
      if (Date.now() < this.authRetryAfterUntil) {
        this.checkingConnection = false;
        this.refreshConnectionState();
        return this.account;
      }
      if (this.sessionInFlight) {
        return this.sessionInFlight;
      }
    }

    this.checkingConnection = true;
    this.refreshConnectionState(false);

    const run = async (): Promise<OnlineAccount | null> => {
      try {
        // Restore existing session from either in-memory Bearer token OR HttpOnly cookie
        if (isRoutineCheck) {
          const statusRes = await this.fetchWithTimeout(resolveApiUrl('/api/v1/auth/status'), {
            headers: this.getHeaders(),
            credentials: API_CREDENTIALS,
          });
          if (statusRes.ok) {
            const data = await this.readJsonIfValid<{ authenticated: boolean; account: OnlineAccount | null }>(statusRes);
            if (!data) {
              // Received non-JSON response (e.g., static HTML SPA fallback in Capacitor shell)
              this.apiReachable = false;
              this.checkingConnection = false;
              this.authRetryAfterUntil = Date.now() + 30_000;
              this.refreshConnectionState();
              return this.account;
            }
            this.apiReachable = true;
            this.standaloneNoBackend = false;
            if (data.authenticated && data.account) {
              this.account = data.account;
              this.lastSessionVerifiedAt = Date.now();
              this.checkingConnection = false;
              this.refreshConnectionState();
              this.connectWs();
              return this.account;
            }
            this.persistToken(null);
            this.account = null;
          } else if (statusRes.status === 404 && this.standaloneNoBackend) {
            this.apiReachable = false;
            this.checkingConnection = false;
            this.authRetryAfterUntil = Date.now() + 30_000;
            this.refreshConnectionState();
            return this.account;
          } else if (statusRes.status === 429 || statusRes.status >= 500) {
            this.recordRetryAfter(statusRes);
            this.checkingConnection = false;
            this.refreshConnectionState();
            return this.account;
          } else if (statusRes.status === 401) {
            this.apiReachable = true;
            this.persistToken(null);
            this.account = null;
          }
        }

        const res = await this.fetchWithTimeout(resolveApiUrl('/api/v1/auth/session'), {
          method: 'POST',
          headers: this.getHeaders(),
          credentials: API_CREDENTIALS,
          body: JSON.stringify({ displayName, ageBracket }),
        });
        if (!res.ok) {
          if (res.status === 429 || res.status >= 500) {
            this.recordRetryAfter(res);
          }
          this.apiReachable = false;
          this.checkingConnection = false;
          this.refreshConnectionState();
          return this.account;
        }
        const data = await this.readJsonIfValid<{ token?: string; account: OnlineAccount }>(res);
        if (!data || !data.account) {
          this.apiReachable = false;
          this.checkingConnection = false;
          this.authRetryAfterUntil = Date.now() + 30_000;
          this.refreshConnectionState();
          return this.account;
        }
        if (data.token) {
          this.persistToken(data.token);
        }
        this.apiReachable = true;
        this.standaloneNoBackend = false;
        this.account = data.account;
        this.lastSessionVerifiedAt = Date.now();
        this.checkingConnection = false;
        this.refreshConnectionState();
        this.connectWs();
        return this.account;
      } catch {
        this.apiReachable = false;
        this.checkingConnection = false;
        this.authRetryAfterUntil = Date.now() + 8000;
        this.refreshConnectionState();
        return this.account;
      } finally {
        if (isRoutineCheck) {
          this.sessionInFlight = null;
        }
      }
    };

    const promise = run();
    if (isRoutineCheck) {
      this.sessionInFlight = promise;
    }
    return promise;
  }

  public async retryConnection(): Promise<boolean> {
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.wsConnectTimeout) {
      window.clearTimeout(this.wsConnectTimeout);
      this.wsConnectTimeout = null;
    }
    this.authRetryAfterUntil = 0;
    this.lastSessionVerifiedAt = 0;
    this.wsReconnectAttempt = 0;
    this.checkingConnection = true;
    this.refreshConnectionState(false);
    const acct = await this.ensureSession();
    return Boolean(acct && this.apiReachable);
  }

  public connectWs(): void {
    // Allow WS connection whenever we have an account (browser sends HttpOnly cookie) OR an explicit token
    if ((!this.token && !this.account) || !this.apiReachable) {
      this.checkingConnection = false;
      this.refreshConnectionState();
      return;
    }
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    try {
      const url = resolveWsUrl();
      const ws = new WebSocket(url);
      this.ws = ws;
      if (this.wsConnectTimeout) window.clearTimeout(this.wsConnectTimeout);
      this.wsConnectTimeout = window.setTimeout(() => {
        if (this.ws === ws && ws.readyState === WebSocket.CONNECTING) {
          try {
            ws.close();
          } catch {
            // Ignore close errors
          }
          this.checkingConnection = false;
          this.refreshConnectionState();
        }
      }, 4500);

      ws.onopen = () => {
        if (this.wsConnectTimeout) {
          window.clearTimeout(this.wsConnectTimeout);
          this.wsConnectTimeout = null;
        }
        ws.send(JSON.stringify(this.token ? { type: 'auth:hello', token: this.token } : { type: 'auth:hello' }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
          const type = String(msg.type || '');
          if (type === 'auth:ok') {
            this.wsReconnectAttempt = 0;
            this.checkingConnection = false;
            this.refreshConnectionState();
            if (this.room?.code) {
              ws.send(JSON.stringify({ type: 'room:join', code: this.room.code }));
            }
          } else if (type === 'matchmaking:status') {
            this.callbacks.onMatchmaking?.(Boolean(msg.queued), Number(msg.queueSize) || 0);
          } else if (type === 'matchmaking:matched') {
            this.callbacks.onMatchmaking?.(false, 0);
          } else if (type === 'match:snapshot') {
            const snap = msg.snapshot as {
              room: MultiplayerRoomInfo;
              loot?: ServerLootSnapshotItem[];
              weather?: WeatherKind;
              timeOfDay?: number;
              vehicles?: ServerVehicleState[];
              skyTrain?: ServerSkyTrainState;
              propStates?: Record<string, boolean>;
              calibratedRigs?: Record<string, { value: number; calibrated: boolean; byId: string }>;
            };
            if (snap?.room) {
              this.room = snap.room;
              this.remotePlayers.clear();
              for (const p of snap.room.players) {
                if (p.id !== this.account?.id) this.remotePlayers.set(p.id, p);
              }
              this.callbacks.onRoom?.(snap.room);
              this.callbacks.onRemotePlayers?.(Array.from(this.remotePlayers.values()));
              if (Array.isArray(snap.loot)) this.callbacks.onServerLootSync?.(snap.loot);
              if (snap.weather && typeof snap.timeOfDay === 'number') {
                this.callbacks.onEnvironmentSync?.({ weather: snap.weather, timeOfDay: snap.timeOfDay });
              }
              if (Array.isArray(snap.vehicles)) {
                this.callbacks.onVehiclesSync?.({ vehicles: snap.vehicles, skyTrain: snap.skyTrain });
              }
              if (snap.propStates) {
                this.callbacks.onAllPropsSync?.(snap.propStates);
              }
              if (snap.calibratedRigs) {
                for (const [rigId, st] of Object.entries(snap.calibratedRigs)) {
                  this.callbacks.onRigState?.({ rigId, value: st.value, calibrated: st.calibrated, byId: st.byId });
                }
              }
              if (msg.reconnected) this.callbacks.onReconnected?.(snap.room.code);
            }
          } else if (type === 'match:tick') {
            const list = (msg.players as RemotePlayerState[]) || [];
            this.remotePlayers.clear();
            for (const p of list) {
              if (p.id !== this.account?.id) this.remotePlayers.set(p.id, p);
            }
            this.callbacks.onRemotePlayers?.(Array.from(this.remotePlayers.values()));
            if (msg.weather && typeof msg.timeOfDay === 'number') {
              this.callbacks.onEnvironmentSync?.({ weather: msg.weather as WeatherKind, timeOfDay: msg.timeOfDay });
            }
            if (Array.isArray(msg.vehicles)) {
              this.callbacks.onVehiclesSync?.({
                vehicles: msg.vehicles as ServerVehicleState[],
                skyTrain: msg.skyTrain as ServerSkyTrainState | undefined,
              });
            }
          } else if (type === 'vehicle:state') {
            if (Array.isArray(msg.vehicles)) {
              this.callbacks.onVehiclesSync?.({
                vehicles: msg.vehicles as ServerVehicleState[],
                skyTrain: msg.skyTrain as ServerSkyTrainState | undefined,
              });
            }
          } else if (type === 'vehicle:board_result') {
            if (!msg.ok && msg.error) {
              this.callbacks.onError?.(String(msg.error));
            }
          } else if (type === 'world:prop_state') {
            this.callbacks.onPropState?.({
              propId: String(msg.propId || ''),
              open: Boolean(msg.open),
              byId: msg.byId ? String(msg.byId) : undefined,
            });
          } else if (type === 'world:rig_state') {
            this.callbacks.onRigState?.({
              rigId: String(msg.rigId || ''),
              value: Number(msg.value) || 0,
              calibrated: Boolean(msg.calibrated),
              byId: msg.byId ? String(msg.byId) : undefined,
            });
          } else if (type === 'world:incident_updated') {
            const inc = (msg.incident ?? msg) as { id?: string; progress?: number; goal?: number; completed?: boolean };
            if (inc.id) {
              this.callbacks.onWorldIncidentUpdate?.({
                id: String(inc.id),
                progress: Number(inc.progress) || 0,
                goal: Number(inc.goal) || 100,
                completed: Boolean(inc.completed),
              });
            }
          } else if (type === 'world:event_updated') {
            const ev = (msg.event ?? msg) as { id?: string; progress?: number; goal?: number; contributorCount?: number; completed?: boolean };
            if (ev.id) {
              this.callbacks.onWorldEventUpdate?.({
                id: String(ev.id),
                progress: Number(ev.progress) || 0,
                goal: Number(ev.goal) || 100,
                contributorCount: Number(ev.contributorCount) || 0,
                completed: Boolean(ev.completed),
              });
            }
          } else if (type === 'npc:effect') {
            this.callbacks.onNpcEffect?.({
              byId: String(msg.byId || ''),
              npcId: String(msg.npcId || ''),
              shield: Number(msg.shield) || 0,
              focus: Number(msg.focus) || 0,
            });
          } else if (type === 'match:over') {
            const res = msg.result as { winnerTeamId: number; payouts: Array<{ id: string; victory: boolean; verifiedXp: number; ratingDelta: number }> };
            this.callbacks.onServerMatchOver?.(res);
          } else if (type === 'duel:challenge') {
            this.callbacks.onServerDuel?.(msg.duel as ServerDuelPrompt);
          } else if (type === 'anticheat:correction') {
            this.callbacks.onAntiCheatCorrection?.(Number(msg.x) || 0, Number(msg.y) || 0, Number(msg.z) || 0);
          } else if (type === 'room:state') {
            const room = msg.room as MultiplayerRoomInfo;
            this.room = room;
            this.remotePlayers.clear();
            for (const p of room.players) {
              if (p.id !== this.account?.id) this.remotePlayers.set(p.id, p);
            }
            this.callbacks.onRoom?.(room);
            this.callbacks.onRemotePlayers?.(Array.from(this.remotePlayers.values()));
          } else if (type === 'room:left') {
            this.room = null;
            this.remotePlayers.clear();
            this.callbacks.onRoom?.(null);
            this.callbacks.onRemotePlayers?.([]);
          } else if (type === 'match:started') {
            const room = msg.room as MultiplayerRoomInfo;
            const snap = msg.snapshot as
              | {
                  loot?: ServerLootSnapshotItem[];
                  weather?: WeatherKind;
                  timeOfDay?: number;
                  vehicles?: ServerVehicleState[];
                  skyTrain?: ServerSkyTrainState;
                  propStates?: Record<string, boolean>;
                  calibratedRigs?: Record<string, { value: number; calibrated: boolean; byId: string }>;
                }
              | undefined;
            this.room = room;
            this.remotePlayers.clear();
            for (const p of room.players) {
              if (p.id !== this.account?.id) this.remotePlayers.set(p.id, p);
            }
            this.callbacks.onRoom?.(room);
            this.callbacks.onMatchStarted?.(room);
            if (Array.isArray(snap?.loot)) this.callbacks.onServerLootSync?.(snap.loot);
            if (snap?.weather && typeof snap.timeOfDay === 'number') {
              this.callbacks.onEnvironmentSync?.({ weather: snap.weather, timeOfDay: snap.timeOfDay });
            }
            if (Array.isArray(snap?.vehicles)) {
              this.callbacks.onVehiclesSync?.({ vehicles: snap.vehicles, skyTrain: snap.skyTrain });
            }
            if (snap?.propStates) {
              this.callbacks.onAllPropsSync?.(snap.propStates);
            }
            if (snap?.calibratedRigs) {
              for (const [rigId, st] of Object.entries(snap.calibratedRigs)) {
                this.callbacks.onRigState?.({ rigId, value: st.value, calibrated: st.calibrated, byId: st.byId });
              }
            }
            this.callbacks.onRemotePlayers?.(Array.from(this.remotePlayers.values()));
          } else if (type === 'loot:opened') {
            this.callbacks.onLootOpened?.({
              lootId: String(msg.lootId || ''),
              byId: String(msg.byId || ''),
              kpGain: Number(msg.kpGain) || 0,
            });
          } else if (type === 'player:updated') {
            const p = msg.player as RemotePlayerState;
            if (p && p.id !== this.account?.id) {
              this.remotePlayers.set(p.id, p);
              this.callbacks.onRemotePlayers?.(Array.from(this.remotePlayers.values()));
            }
          } else if (type === 'player:ping') {
            this.callbacks.onRemotePing?.(String(msg.displayName || 'Teammate'), Number(msg.x) || 0, Number(msg.z) || 0);
          } else if (type === 'fx:pulse') {
            const byId = String(msg.byId || '');
            if (byId && byId !== this.account?.id) {
              this.callbacks.onRemoteAbilityFx?.({
                kind: msg.kind === 'optics' ? 'optics' : msg.kind === 'drone' ? 'drone' : 'shield',
                fromId: byId,
                x: Number(msg.x) || 0,
                z: Number(msg.z) || 0,
                color: String(msg.color || '#38bdf8'),
              });
            }
          } else if (type === 'fx:beam') {
            const fromId = String(msg.fromId || '');
            if (fromId && fromId !== this.account?.id) {
              this.callbacks.onRemoteAbilityFx?.({
                kind: 'beam',
                fromId,
                x: Number(msg.x) || 0,
                z: Number(msg.z) || 0,
                tx: Number(msg.tx) || 0,
                tz: Number(msg.tz) || 0,
                color: String(msg.color || '#38bdf8'),
              });
            }
          } else if (type === 'chat:preset') {
            this.callbacks.onPresetChat?.({
              fromId: String(msg.fromId || ''),
              fromName: String(msg.displayName || 'Explorer'),
              textAr: String(msg.textAr || ''),
              textEn: String(msg.textEn || ''),
            });
          } else if (type === 'error') {
            this.callbacks.onError?.(String(msg.error || 'ws_error'));
          }
        } catch {
          // Ignore malformed packets
        }
      };

      ws.onclose = () => {
        if (this.wsConnectTimeout) {
          window.clearTimeout(this.wsConnectTimeout);
          this.wsConnectTimeout = null;
        }
        this.ws = null;
        this.checkingConnection = false;
        this.refreshConnectionState();
        if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
        if (!this.apiReachable || this.wsReconnectAttempt >= 5) {
          return;
        }
        const delayMs = Math.min(30_000, 3500 * Math.pow(2, this.wsReconnectAttempt));
        this.wsReconnectAttempt += 1;
        this.reconnectTimer = window.setTimeout(() => {
          if (this.token || this.account) this.connectWs();
        }, delayMs);
      };

      ws.onerror = () => {
        this.checkingConnection = false;
        this.refreshConnectionState();
      };
    } catch {
      this.checkingConnection = false;
      this.refreshConnectionState();
    }
  }

  public joinMatchmaking(mode: MatchMode, mapId: MapId, jacketColor: string): void {
    this.ws?.send(JSON.stringify({ type: 'matchmaking:join', mode, mapId, jacketColor }));
  }

  public leaveMatchmaking(): void {
    this.ws?.send(JSON.stringify({ type: 'matchmaking:leave' }));
  }

  public createRoom(mode: MatchMode, mapId: MapId, isPublic: boolean, jacketColor: string): void {
    this.ws?.send(JSON.stringify({ type: 'room:create', mode, mapId, isPublic, jacketColor }));
  }

  public joinQuickExplore(mapId: MapId, jacketColor: string): void {
    this.ws?.send(JSON.stringify({ type: 'room:quick_explore', mapId, jacketColor }));
  }

  public joinRoom(code: string, jacketColor: string): void {
    this.ws?.send(JSON.stringify({ type: 'room:join', code: code.trim().toUpperCase(), jacketColor }));
  }

  public leaveRoom(): void {
    this.ws?.send(JSON.stringify({ type: 'room:leave' }));
  }

  public setReady(ready: boolean): void {
    this.ws?.send(JSON.stringify({ type: 'room:ready', ready }));
  }

  public startRoomMatch(): void {
    this.ws?.send(JSON.stringify({ type: 'room:start' }));
  }

  public requestLootPickup(lootId: string): void {
    this.ws?.send(JSON.stringify({ type: 'loot:pickup', lootId }));
  }

  public castServerAbility(slot: 1 | 2 | 3 | 4, targetId?: string, discipline?: string): void {
    this.ws?.send(JSON.stringify({ type: 'ability:cast', slot, targetId, discipline }));
  }

  public castServerDodge(): void {
    this.ws?.send(JSON.stringify({ type: 'ability:dodge' }));
  }

  public requestServerDuel(defenderId?: string): void {
    this.ws?.send(JSON.stringify({ type: 'duel:request', defenderId }));
  }

  public submitDuelAnswer(duelId: string, answer: unknown): void {
    this.ws?.send(JSON.stringify({ type: 'duel:answer', duelId, answer }));
  }

  public async fetchMatchHistory(): Promise<MatchRecordEntry[]> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/games/records'), { headers: this.getHeaders(), credentials: API_CREDENTIALS });
      const data = res.ok ? ((await res.json()) as { records: MatchRecordEntry[] }) : null;
      return data?.records ?? [];
    } catch {
      return [];
    }
  }

  public sendPlayerState(state: {
    x: number;
    y: number;
    z: number;
    heading: number;
    resonance: ResonanceElement;
    status: 'alive' | 'downed' | 'eliminated';
    vehicleId?: string | null;
    crouching?: boolean;
  }): void {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (now - this.lastStateSentAt < 90) return; // ~11Hz delta-safe client throttle
    this.lastStateSentAt = now;
    this.ws.send(JSON.stringify({ type: 'player:state', ...state }));
  }

  public sendPing(x: number, z: number): void {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'player:ping', x, z }));
  }

  public sendPresetMessage(presetId: string): void {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'chat:preset', presetId }));
  }

  public requestBoardVehicle(vehicleId: string): void {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'vehicle:board', vehicleId }));
  }

  public requestExitVehicle(): void {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'vehicle:exit' }));
  }

  public sendPropToggle(propId: string, open?: boolean): void {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'world:prop_toggle', propId, open }));
  }

  public sendRigState(rigId: string, value: number, calibrated: boolean): void {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'world:rig_update', rigId, value, calibrated }));
  }

  public sendNpcInteract(npcId: string): void {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'npc:interact', npcId }));
  }

  public async fetchLeaderboards(): Promise<{ seasonNameAr: string; seasonNameEn: string; entries: LeaderboardEntry[] } | null> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/leaderboards'));
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  }

  public async fetchTournaments(): Promise<TournamentInfo[]> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/tournaments'));
      const data = res.ok ? ((await res.json()) as { tournaments: TournamentInfo[] }) : null;
      return data?.tournaments ?? [];
    } catch {
      return [];
    }
  }

  public async registerTournament(id: string): Promise<boolean> {
    try {
      const res = await fetch(resolveApiUrl(`/api/v1/tournaments/${encodeURIComponent(id)}/register`), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { account: OnlineAccount };
      this.account = data.account;
      return true;
    } catch {
      return false;
    }
  }

  public async fetchTournamentStandings(id: string): Promise<{
    tournamentId: string;
    titleAr: string;
    titleEn: string;
    standings: {
      rank: number;
      id: string;
      displayName: string;
      countryCode: string;
      ageBracket: 'child' | 'teen' | 'adult';
      rating: number;
      seasonXp: number;
      wins: number;
    }[];
  } | null> {
    try {
      const res = await fetch(resolveApiUrl(`/api/v1/tournaments/${encodeURIComponent(id)}/standings`));
      if (!res.ok) return null;
      return (await res.json()) as {
        tournamentId: string;
        titleAr: string;
        titleEn: string;
        standings: {
          rank: number;
          id: string;
          displayName: string;
          countryCode: string;
          ageBracket: 'child' | 'teen' | 'adult';
          rating: number;
          seasonXp: number;
          wins: number;
        }[];
      };
    } catch {
      return null;
    }
  }

  public async fetchPublicRooms(): Promise<{ rooms: MultiplayerRoomInfo[]; presets: Record<string, PresetMessage> }> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/rooms'));
      return res.ok ? await res.json() : { rooms: [], presets: {} };
    } catch {
      return { rooms: [], presets: {} };
    }
  }

  public async fetchDailyEvents(): Promise<DailyEventInfo[]> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/events/daily'));
      const data = res.ok ? ((await res.json()) as { events: DailyEventInfo[] }) : null;
      return data?.events ?? [];
    } catch {
      return [];
    }
  }

  public async fetchFriends(): Promise<FriendInfo[]> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/friends'), { headers: this.getHeaders(), credentials: API_CREDENTIALS });
      const data = res.ok ? ((await res.json()) as { friends: FriendInfo[] }) : null;
      return data?.friends ?? [];
    } catch {
      return [];
    }
  }

  public async addFriend(friendId: string): Promise<boolean> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/friends/request'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify({ friendId }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async fetchSocialState(): Promise<{
    friends: FriendInfo[];
    incomingRequests: { id: string; displayName: string; countryCode: string; rating: number }[];
    outgoingRequests: string[];
    blockedIds: string[];
  }> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/friends'), { headers: this.getHeaders(), credentials: API_CREDENTIALS });
      if (!res.ok) return { friends: [], incomingRequests: [], outgoingRequests: [], blockedIds: [] };
      const data = (await res.json()) as {
        friends?: FriendInfo[];
        incomingRequests?: { id: string; displayName: string; countryCode: string; rating: number }[];
        outgoingRequests?: string[];
        blockedIds?: string[];
      };
      return {
        friends: data.friends ?? [],
        incomingRequests: data.incomingRequests ?? [],
        outgoingRequests: data.outgoingRequests ?? [],
        blockedIds: data.blockedIds ?? [],
      };
    } catch {
      return { friends: [], incomingRequests: [], outgoingRequests: [], blockedIds: [] };
    }
  }

  public async acceptFriendRequest(requesterId: string): Promise<boolean> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/friends/accept'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify({ requesterId }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async declineFriendRequest(requesterId: string): Promise<boolean> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/friends/decline'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify({ requesterId }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async removeFriend(friendId: string): Promise<boolean> {
    try {
      const res = await fetch(resolveApiUrl(`/api/v1/friends/${encodeURIComponent(friendId)}`), {
        method: 'DELETE',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async blockExplorer(targetId: string): Promise<boolean> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/friends/block'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify({ targetId }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async unblockExplorer(targetId: string): Promise<boolean> {
    try {
      const res = await fetch(resolveApiUrl(`/api/v1/friends/block/${encodeURIComponent(targetId)}`), {
        method: 'DELETE',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async submitSafetyReport(payload: {
    targetId?: string;
    roomCode?: string;
    category: 'harassment' | 'inappropriate_name' | 'cheating' | 'privacy' | 'unsafe_behavior' | 'other';
    reason: string;
  }): Promise<{ ok: boolean; reportId?: string; autoFlagged?: boolean; error?: string }> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/safety/report'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; reportId?: string; autoFlagged?: boolean; error?: string };
      return res.ok ? { ok: true, reportId: data.reportId, autoFlagged: data.autoFlagged } : { ok: false, error: data.error };
    } catch {
      return { ok: false, error: 'network_error' };
    }
  }

  public async fetchMyReports(): Promise<Array<{ id: string; category: string; status: string; createdAt: number }>> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/safety/reports/mine'), {
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { reports?: Array<{ id: string; category: string; status: string; createdAt: number }> };
      return data.reports ?? [];
    } catch {
      return [];
    }
  }

  public async fetchDailyStatus(): Promise<DailyEventInfo[]> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/events/daily/status'), {
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
      });
      if (!res.ok) return this.fetchDailyEvents();
      const data = (await res.json()) as { events?: DailyEventInfo[] };
      return data.events ?? [];
    } catch {
      return [];
    }
  }

  public async claimDailyEvent(eventId: string): Promise<{ ok: boolean; error?: string; rewardXp?: number; rewardRating?: number }> {
    try {
      const res = await fetch(resolveApiUrl(`/api/v1/events/daily/${encodeURIComponent(eventId)}/claim`), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; rewardXp?: number; rewardRating?: number; account?: OnlineAccount };
      if (res.ok && data.account) {
        this.account = data.account;
      }
      return res.ok ? { ok: true, rewardXp: data.rewardXp, rewardRating: data.rewardRating } : { ok: false, error: data.error };
    } catch {
      return { ok: false, error: 'network_error' };
    }
  }

  public async registerPermanentAccount(payload: {
    handle: string;
    password: string;
    displayName?: string;
    ageBracket?: 'child' | 'teen' | 'adult';
  }): Promise<{ ok: boolean; error?: string; recoveryCode?: string; account?: OnlineAccount }> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/auth/register'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; recoveryCode?: string; error?: string; account?: OnlineAccount };
      if (!res.ok) return { ok: false, error: data.error };
      if (data.token) this.persistToken(data.token);
      if (data.account) {
        this.account = data.account;
        this.lastSessionVerifiedAt = Date.now();
        this.ws?.close();
        this.ws = null;
        this.connectWs();
      }
      return { ok: true, recoveryCode: data.recoveryCode, account: data.account };
    } catch {
      return { ok: false, error: 'network_error' };
    }
  }

  public async recoverPermanentAccount(payload: {
    handle: string;
    recoveryCode: string;
    newPassword: string;
  }): Promise<{ ok: boolean; error?: string; recoveryCode?: string; account?: OnlineAccount }> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/auth/recover'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; recoveryCode?: string; error?: string; account?: OnlineAccount };
      if (!res.ok) return { ok: false, error: data.error };
      if (data.token) this.persistToken(data.token);
      if (data.account) {
        this.account = data.account;
        this.lastSessionVerifiedAt = Date.now();
        this.ws?.close();
        this.ws = null;
        this.connectWs();
      }
      return { ok: true, recoveryCode: data.recoveryCode, account: data.account };
    } catch {
      return { ok: false, error: 'network_error' };
    }
  }

  public async regenerateRecoveryCode(currentPassword: string): Promise<{ ok: boolean; recoveryCode?: string; error?: string }> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/auth/recovery-code/regenerate'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify({ currentPassword }),
      });
      const data = (await res.json()) as { ok?: boolean; recoveryCode?: string; error?: string };
      return res.ok ? { ok: true, recoveryCode: data.recoveryCode } : { ok: false, error: data.error };
    } catch {
      return { ok: false, error: 'network_error' };
    }
  }

  public async submitSafetyAppeal(reason: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/safety/appeals'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify({ reason }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      return res.ok ? { ok: true } : { ok: false, error: data.error };
    } catch {
      return { ok: false, error: 'network_error' };
    }
  }

  public async fetchMyAppeals(): Promise<Array<{ id: string; reason: string; status: string; createdAt: number }>> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/safety/appeals/mine'), {
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { appeals?: Array<{ id: string; reason: string; status: string; createdAt: number }> };
      return data.appeals ?? [];
    } catch {
      return [];
    }
  }

  public async loginPermanentAccount(handle: string, password: string): Promise<{ ok: boolean; error?: string; account?: OnlineAccount }> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/auth/login'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify({ handle, password }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string; account?: OnlineAccount };
      if (!res.ok) return { ok: false, error: data.error };
      if (data.token) this.persistToken(data.token);
      if (data.account) {
        this.account = data.account;
        this.lastSessionVerifiedAt = Date.now();
        this.ws?.close();
        this.ws = null;
        this.connectWs();
      }
      return { ok: true, account: data.account };
    } catch {
      return { ok: false, error: 'network_error' };
    }
  }

  public async logout(): Promise<void> {
    try {
      await fetch(resolveApiUrl('/api/v1/auth/logout'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
      });
    } catch {
      // Clear local session regardless
    } finally {
      this.persistToken(null);
      this.account = null;
      this.room = null;
      this.remotePlayers.clear();
      this.ws?.close();
      this.ws = null;
      this.callbacks.onStatus?.(false);
    }
  }

  public async fetchClubs(): Promise<ClubInfo[]> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/clubs'));
      const data = res.ok ? ((await res.json()) as { clubs: ClubInfo[] }) : null;
      return data?.clubs ?? [];
    } catch {
      return [];
    }
  }

  public async createClub(name: string, tag: string, description: string): Promise<boolean> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/clubs'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify({ name, tag, description }),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { account: OnlineAccount };
      this.account = data.account;
      return true;
    } catch {
      return false;
    }
  }

  public async joinClub(clubId: string): Promise<boolean> {
    try {
      const res = await fetch(resolveApiUrl(`/api/v1/clubs/${encodeURIComponent(clubId)}/join`), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { account: OnlineAccount };
      this.account = data.account;
      return true;
    } catch {
      return false;
    }
  }

  public async syncMatchRecord(payload: {
    mode: MatchMode;
    victory: boolean;
    duelsWon: number;
    rescues: number;
    countersTriggered: number;
    distanceMeters: number;
  }): Promise<{ ok: boolean; verifiedXp?: number; ratingDelta?: number }> {
    try {
      const idempotencyKey = `match-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const res = await fetch(resolveApiUrl('/api/v1/games/records/sync'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify({ ...payload, idempotencyKey }),
      });
      if (!res.ok) return { ok: false };
      const data = (await res.json()) as { verifiedXp: number; ratingDelta: number; account: OnlineAccount };
      this.account = data.account;
      return { ok: true, verifiedXp: data.verifiedXp, ratingDelta: data.ratingDelta };
    } catch {
      return { ok: false };
    }
  }

  public async fetchLiveWorldStatus(): Promise<LiveWorldStatus | null> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/world/live-feed'));
      return res.ok ? ((await res.json()) as LiveWorldStatus) : null;
    } catch {
      return null;
    }
  }

  public async syncProfileState(payload: {
    practiceXp: number;
    coins: number;
    gems: number;
    appearance: Record<string, unknown>;
    homeState: Record<string, unknown>;
    announcementAr?: string;
    announcementEn?: string;
  }): Promise<OnlineAccount | null> {
    if (!this.token && !this.account) return null;
    try {
      const res = await fetch(resolveApiUrl('/api/v1/profile/sync'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify(payload),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { account: OnlineAccount };
      this.account = data.account;
      return this.account;
    } catch {
      return null;
    }
  }

  public async fetchGlobalEvents(): Promise<
    {
      id: string;
      titleAr: string;
      titleEn: string;
      descAr: string;
      descEn: string;
      goal: number;
      progress: number;
      rewardCoins: number;
      rewardXp: number;
      myContribution: number;
      contributorCount: number;
      completed: boolean;
    }[]
  > {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/world/global-events'), { headers: this.getHeaders(), credentials: API_CREDENTIALS });
      if (!res.ok) return [];
      const data = (await res.json()) as {
        events?: {
          id: string;
          titleAr: string;
          titleEn: string;
          descAr: string;
          descEn: string;
          goal: number;
          progress: number;
          rewardCoins: number;
          rewardXp: number;
          myContribution: number;
          contributorCount: number;
          completed: boolean;
        }[];
      };
      return Array.isArray(data.events) ? data.events : [];
    } catch {
      return [];
    }
  }

  public async contributeGlobalEvent(eventId: string, points: number): Promise<boolean> {
    if (!this.token && !this.account) return false;
    try {
      const res = await fetch(resolveApiUrl('/api/v1/world/global-events/contribute'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify({ eventId, points }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async fetchCityIncidents(): Promise<
    {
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
      myContribution: number;
      completed: boolean;
    }[]
  > {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/world/incidents'), { headers: this.getHeaders(), credentials: API_CREDENTIALS });
      if (!res.ok) return [];
      const data = (await res.json()) as { incidents?: never[] };
      return Array.isArray(data.incidents) ? data.incidents : [];
    } catch {
      return [];
    }
  }

  public async contributeCityIncident(incidentId: string, solutionId: string): Promise<boolean> {
    if (!this.token && !this.account) return false;
    try {
      const res = await fetch(resolveApiUrl('/api/v1/world/incidents/contribute'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify({ incidentId, solutionId }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async fetchArenaRobots(): Promise<ArenaRobotSnapshot[]> {
    try {
      const res = await fetch(resolveApiUrl('/api/v1/robots/arena'));
      if (!res.ok) return [];
      const data = (await res.json()) as { robots?: ArenaRobotSnapshot[] };
      return Array.isArray(data.robots) ? data.robots : [];
    } catch {
      return [];
    }
  }

  public async publishRobotToArena(payload: {
    robotName: string;
    level: number;
    int: number;
    agi: number;
    coop: number;
    behavior: RobotBehaviorId;
    policy: RobotPolicy;
  }): Promise<ArenaRobotSnapshot | null> {
    if (!this.token && !this.account) return null;
    try {
      const res = await fetch(resolveApiUrl('/api/v1/robots/publish'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify(payload),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { robot?: ArenaRobotSnapshot };
      return data.robot ?? null;
    } catch {
      return null;
    }
  }

  public async challengeArenaRobot(
    opponentId: string,
    myBot: { int: number; agi: number; coop: number; behavior: RobotBehaviorId; policy: RobotPolicy },
  ): Promise<{ opponentName: string; newRating: number; result: ArenaMatchResult } | null> {
    if (!this.token && !this.account) return null;
    try {
      const res = await fetch(resolveApiUrl('/api/v1/robots/challenge'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify({ opponentId, myBot }),
      });
      if (!res.ok) return null;
      return (await res.json()) as { opponentName: string; newRating: number; result: ArenaMatchResult };
    } catch {
      return null;
    }
  }

  public async runScientificExchange(payload: {
    discipline: string;
    rivalDiscipline: string;
    accuracy: number;
    responseTimeSec: number;
    gearBonusRatio: number;
    x: number;
    z: number;
    rivalLevel?: number;
    isTemporaryBorrowedTool?: boolean;
  }): Promise<{
    ok: boolean;
    error?: string;
    equalized?: boolean;
    result?: {
      won: boolean;
      playerPower: number;
      rivalPower: number;
      resonanceMultiplier: number;
      gearInfluencePercent: number;
      shieldDamageToRival: number;
      focusDelta: number;
      masteryXpGain: number;
      coinsGain: number;
      summaryAr: string;
      summaryEn: string;
    };
    temporaryLoot?: { itemId: string; labelAr: string; labelEn: string; temporary: true; grantsMastery: false }[];
  }> {
    if (!this.token && !this.account) return { ok: false, error: 'offline' };
    try {
      const res = await fetch(resolveApiUrl('/api/v1/duels/scientific-exchange'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: String(data?.error || 'failed') };
      return data;
    } catch {
      return { ok: false, error: 'network' };
    }
  }

  public async requestLearningChallenge(payload: {
    kind: 'grand_stage' | 'rig_calibration' | 'knowledge_node';
    targetId: string;
    stageIndex?: number;
    seed?: number;
  }): Promise<{
    ok: boolean;
    error?: string;
    challenge?: {
      challengeId: string;
      accountId: string;
      kind: 'grand_stage' | 'rig_calibration' | 'knowledge_node';
      targetId: string;
      stageIndex: number;
      seed: number;
      issuedAt: number;
      expiresAt: number;
      sig: string;
    };
    payload?: Record<string, unknown>;
  }> {
    if (!this.token && !this.account) return { ok: false, error: 'offline' };
    try {
      const res = await fetch(resolveApiUrl('/api/v1/learning/challenge'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: String(data?.error || 'failed') };
      return data;
    } catch {
      return { ok: false, error: 'network' };
    }
  }

  public async submitLearningVerification(payload: {
    challenge: {
      challengeId: string;
      accountId: string;
      kind: 'grand_stage' | 'rig_calibration' | 'knowledge_node';
      targetId: string;
      stageIndex: number;
      seed: number;
      issuedAt: number;
      expiresAt: number;
      sig: string;
    };
    answer: unknown;
    strictRig?: boolean;
  }): Promise<{
    ok: boolean;
    verified?: boolean;
    error?: string;
    missingRigId?: string;
    feedbackAr?: string;
    feedbackEn?: string;
    rewards?: { xp: number; coins: number; gems: number; rareToolId?: string };
    educationState?: EducationProgressState;
    account?: OnlineAccount;
  }> {
    if (!this.token && !this.account) return { ok: false, error: 'offline' };
    try {
      const res = await fetch(resolveApiUrl('/api/v1/learning/verify'), {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: API_CREDENTIALS,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data?.account) this.account = data.account;
      return data;
    } catch {
      return { ok: false, error: 'network' };
    }
  }
}

export const onlineClient = new RtiqaOnlineClient();

import { MapId } from './catalog';
import { MatchMode, ResonanceElement } from './matchEngine';

export interface RankTier {
  id: string;
  ar: string;
  en: string;
  color: string;
}

export interface OnlineAccount {
  id: string;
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
  lastMoveAt: number;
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

export interface ServerDuelPrompt {
  id: string;
  defenderId: string;
  kind: 'bridge' | 'optics' | 'water' | 'energy' | 'triangulation';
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
  onPresetChat?: (msg: { fromName: string; textAr: string; textEn: string }) => void;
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
  private lastStateSentAt = 0;

  constructor() {
    try {
      this.token = window.sessionStorage.getItem(TOKEN_KEY) || window.localStorage.getItem(TOKEN_KEY);
    } catch {
      this.token = null;
    }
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
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.token) h.Authorization = `Bearer ${this.token}`;
    return h;
  }

  public async ensureSession(displayName?: string, ageBracket?: 'child' | 'teen' | 'adult'): Promise<OnlineAccount | null> {
    try {
      if (this.token && !displayName && !ageBracket) {
        const meRes = await fetch('/api/v1/auth/me', { headers: this.getHeaders() });
        if (meRes.ok) {
          const data = (await meRes.json()) as { account: OnlineAccount };
          this.account = data.account;
          this.connectWs();
          return this.account;
        }
      }

      const res = await fetch('/api/v1/auth/session', {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ displayName, ageBracket }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { token: string; account: OnlineAccount };
      this.token = data.token;
      this.account = data.account;
      try {
        window.localStorage.setItem(TOKEN_KEY, data.token);
      } catch {
        // Ignore storage errors
      }
      this.connectWs();
      return this.account;
    } catch {
      this.callbacks.onStatus?.(false);
      return null;
    }
  }

  public connectWs(): void {
    if (!this.token) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    try {
      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const url = `${proto}://${window.location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'auth:hello', token: this.token }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
          const type = String(msg.type || '');
          if (type === 'auth:ok') {
            this.callbacks.onStatus?.(true);
            if (this.room?.code) {
              ws.send(JSON.stringify({ type: 'room:join', code: this.room.code }));
            }
          } else if (type === 'matchmaking:status') {
            this.callbacks.onMatchmaking?.(Boolean(msg.queued), Number(msg.queueSize) || 0);
          } else if (type === 'matchmaking:matched') {
            this.callbacks.onMatchmaking?.(false, 0);
          } else if (type === 'match:snapshot') {
            const snap = msg.snapshot as { room: MultiplayerRoomInfo };
            if (snap?.room) {
              this.room = snap.room;
              this.remotePlayers.clear();
              for (const p of snap.room.players) {
                if (p.id !== this.account?.id) this.remotePlayers.set(p.id, p);
              }
              this.callbacks.onRoom?.(snap.room);
              this.callbacks.onRemotePlayers?.(Array.from(this.remotePlayers.values()));
              if (msg.reconnected) this.callbacks.onReconnected?.(snap.room.code);
            }
          } else if (type === 'match:tick') {
            const list = (msg.players as RemotePlayerState[]) || [];
            this.remotePlayers.clear();
            for (const p of list) {
              if (p.id !== this.account?.id) this.remotePlayers.set(p.id, p);
            }
            this.callbacks.onRemotePlayers?.(Array.from(this.remotePlayers.values()));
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
            this.room = room;
            this.callbacks.onRoom?.(room);
            this.callbacks.onMatchStarted?.(room);
          } else if (type === 'player:updated') {
            const p = msg.player as RemotePlayerState;
            if (p && p.id !== this.account?.id) {
              this.remotePlayers.set(p.id, p);
              this.callbacks.onRemotePlayers?.(Array.from(this.remotePlayers.values()));
            }
          } else if (type === 'player:ping') {
            this.callbacks.onRemotePing?.(String(msg.displayName || 'Teammate'), Number(msg.x) || 0, Number(msg.z) || 0);
          } else if (type === 'chat:preset') {
            this.callbacks.onPresetChat?.({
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
        this.callbacks.onStatus?.(false);
        this.ws = null;
        if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = window.setTimeout(() => {
          if (this.token) this.connectWs();
        }, 3500);
      };

      ws.onerror = () => {
        this.callbacks.onStatus?.(false);
      };
    } catch {
      this.callbacks.onStatus?.(false);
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

  public castServerAbility(slot: 1 | 2 | 3 | 4, targetId?: string): void {
    this.ws?.send(JSON.stringify({ type: 'ability:cast', slot, targetId }));
  }

  public requestServerDuel(defenderId?: string): void {
    this.ws?.send(JSON.stringify({ type: 'duel:request', defenderId }));
  }

  public submitDuelAnswer(duelId: string, answer: unknown): void {
    this.ws?.send(JSON.stringify({ type: 'duel:answer', duelId, answer }));
  }

  public async fetchMatchHistory(): Promise<MatchRecordEntry[]> {
    try {
      const res = await fetch('/api/v1/games/records', { headers: this.getHeaders() });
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

  public async fetchLeaderboards(): Promise<{ seasonNameAr: string; seasonNameEn: string; entries: LeaderboardEntry[] } | null> {
    try {
      const res = await fetch('/api/v1/leaderboards');
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  }

  public async fetchTournaments(): Promise<TournamentInfo[]> {
    try {
      const res = await fetch('/api/v1/tournaments');
      const data = res.ok ? ((await res.json()) as { tournaments: TournamentInfo[] }) : null;
      return data?.tournaments ?? [];
    } catch {
      return [];
    }
  }

  public async registerTournament(id: string): Promise<boolean> {
    try {
      const res = await fetch(`/api/v1/tournaments/${encodeURIComponent(id)}/register`, {
        method: 'POST',
        headers: this.getHeaders(),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { account: OnlineAccount };
      this.account = data.account;
      return true;
    } catch {
      return false;
    }
  }

  public async fetchPublicRooms(): Promise<{ rooms: MultiplayerRoomInfo[]; presets: Record<string, PresetMessage> }> {
    try {
      const res = await fetch('/api/v1/rooms');
      return res.ok ? await res.json() : { rooms: [], presets: {} };
    } catch {
      return { rooms: [], presets: {} };
    }
  }

  public async fetchDailyEvents(): Promise<DailyEventInfo[]> {
    try {
      const res = await fetch('/api/v1/events/daily');
      const data = res.ok ? ((await res.json()) as { events: DailyEventInfo[] }) : null;
      return data?.events ?? [];
    } catch {
      return [];
    }
  }

  public async fetchFriends(): Promise<FriendInfo[]> {
    try {
      const res = await fetch('/api/v1/friends', { headers: this.getHeaders() });
      const data = res.ok ? ((await res.json()) as { friends: FriendInfo[] }) : null;
      return data?.friends ?? [];
    } catch {
      return [];
    }
  }

  public async addFriend(friendId: string): Promise<boolean> {
    try {
      const res = await fetch('/api/v1/friends', {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ friendId }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async fetchClubs(): Promise<ClubInfo[]> {
    try {
      const res = await fetch('/api/v1/clubs');
      const data = res.ok ? ((await res.json()) as { clubs: ClubInfo[] }) : null;
      return data?.clubs ?? [];
    } catch {
      return [];
    }
  }

  public async createClub(name: string, tag: string, description: string): Promise<boolean> {
    try {
      const res = await fetch('/api/v1/clubs', {
        method: 'POST',
        headers: this.getHeaders(),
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
      const res = await fetch(`/api/v1/clubs/${encodeURIComponent(clubId)}/join`, {
        method: 'POST',
        headers: this.getHeaders(),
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
      const res = await fetch('/api/v1/games/records/sync', {
        method: 'POST',
        headers: this.getHeaders(),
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

  public async submitSafetyReport(): Promise<boolean> {
    try {
      const res = await fetch('/api/v1/safety/report', { method: 'POST' });
      return res.ok;
    } catch {
      return false;
    }
  }
}

export const onlineClient = new RtiqaOnlineClient();

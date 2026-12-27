import crypto from 'crypto';
import { WebSocket } from 'ws';
import { MapId, MatchMode, PersistenceManager } from './persistence';
import { WORLD_HALF_SIZE } from '../src/core/catalog';
import { getTrainPose, VEHICLE_PATHS_INITIAL, VehicleKind } from '../src/world/cityLayout';
import { ScientificDiscipline } from '../src/core/scientificCombatEngine';
import { KnowledgeProgressMap } from '../src/core/knowledgeTreeEngine';
import { getAbilityTierUpgrade } from '../src/core/combatEnvironmentAndSynergy';
import { evaluateRigState, getInWorldRigById } from '../src/core/inWorldSimulationEngine';
import { evaluateRigState, getInWorldRigById } from '../src/core/inWorldSimulationEngine';

export type ResonanceElement = 'physics' | 'optics' | 'energy';
export type AiArchetype = 'strategist' | 'scout' | 'guardian' | 'scholar';
export type ChallengeKind =
  | 'bridge'
  | 'optics'
  | 'water'
  | 'energy'
  | 'triangulation'
  | 'chemistry'
  | 'coding'
  | 'linguistics';

export const VEHICLE_SEAT_CAPACITY: Record<VehicleKind | 'sky-train', number> = {
  bike: 1,
  'eco-car': 2,
  boat: 3,
  shuttle: 4,
  'school-bus': 8,
  'sky-train': 16,
};

export interface AuthVehicleState {
  id: string;
  kind: VehicleKind;
  axis: 'x' | 'z';
  laneOffset: number;
  dir: 1 | -1;
  speed: number;
  pos: number;
  x: number;
  z: number;
  heading: number;
  capacity: number;
  driverId: string | null;
  passengerIds: string[];
  manuallyDriven?: boolean;
}

export interface AuthSkyTrainState {
  id: 'sky-train';
  x: number;
  z: number;
  heading: number;
  capacity: number;
  passengerIds: string[];
}

const RECALL_STATIONS_BY_MAP: Record<MapId, { id: string; x: number; z: number }[]> = {
  metropolis: [
    { id: 'recall-academy', x: -16, z: 4 },
    { id: 'recall-park', x: -34, z: 34 },
    { id: 'recall-labs', x: 34, z: -12 },
  ],
  island: [
    { id: 'recall-harbor', x: 0, z: 22 },
    { id: 'recall-lighthouse', x: -32, z: -18 },
    { id: 'recall-lagoon', x: 30, z: -14 },
  ],
};

const ALLOWED_DISCIPLINES = new Set([
  'optics',
  'electricity',
  'magnetism',
  'chemistry',
  'mechanics',
  'math_geo',
  'biology',
  'language_logic',
]);

const MAP_PLAYABLE_BOUNDS: Record<MapId, number> = {
  metropolis: 78,
  island: 84,
};

const LOOT_ITEMS = [
  { itemId: 'adventurer-pack', rarity: 'rare', kind: 'backpack', kp: 6 },
  { itemId: 'scientist-pack', rarity: 'rare', kind: 'backpack', kp: 18 },
  { itemId: 'engineer-pack', rarity: 'epic', kind: 'backpack', kp: 22 },
  { itemId: 'astronaut-pack', rarity: 'legendary', kind: 'backpack', kp: 30 },
  { itemId: 'book', rarity: 'rare', kind: 'tool', kp: 14 },
  { itemId: 'calculator', rarity: 'rare', kind: 'tool', kp: 15 },
  { itemId: 'blueprint', rarity: 'epic', kind: 'tool', kp: 22 },
  { itemId: 'microscope', rarity: 'epic', kind: 'tool', kp: 24 },
  { itemId: 'tablet', rarity: 'legendary', kind: 'tool', kp: 32 },
  { itemId: 'robotics-kit', rarity: 'legendary', kind: 'tool', kp: 30 },
  { itemId: 'solar-pack', rarity: 'legendary', kind: 'tool', kp: 25 },
  { itemId: 'shield-cell', rarity: 'common', kind: 'consumable', kp: 0 },
];

const BOT_NAMES = [
  { ar: 'أمين — صنعاء', en: 'Ameen · Sanaa' },
  { ar: 'ليلى — القاهرة', en: 'Layla · Cairo' },
  { ar: 'عمر — الرياض', en: 'Omar · Riyadh' },
  { ar: 'نور — عمّان', en: 'Noor · Amman' },
  { ar: 'كينجي — طوكيو', en: 'Kenji · Tokyo' },
  { ar: 'مايا — لندن', en: 'Maya · London' },
  { ar: 'زين — نيروبي', en: 'Zain · Nairobi' },
  { ar: 'سارة — تورونتو', en: 'Sara · Toronto' },
  { ar: 'لوكا — برلين', en: 'Luka · Berlin' },
  { ar: 'جينا — سيول', en: 'Jina · Seoul' },
  { ar: 'رامي — تونس', en: 'Rami · Tunis' },
  { ar: 'إيلينا — ليما', en: 'Elena · Lima' },
];

const RESONANCE_COUNTER: Record<ResonanceElement, ResonanceElement> = {
  physics: 'optics',
  optics: 'energy',
  energy: 'physics',
};

export interface AuthParticipant {
  id: string;
  displayName: string;
  isBot: boolean;
  archetype?: AiArchetype;
  teamId: number;
  ready: boolean;
  connected: boolean;
  disconnectedAt: number | null;
  x: number;
  y: number;
  z: number;
  heading: number;
  resonance: ResonanceElement;
  status: 'alive' | 'downed' | 'eliminated';
  focus: number;
  maxFocus: number;
  shield: number;
  maxShield: number;
  knowledgePower: number;
  duelsWon: number;
  rescues: number;
  countersTriggered: number;
  deflects: number;
  gearCount: number;
  distanceMeters: number;
  downedTimer: number;
  shieldWindowUntil: number;
  dodgeWindowUntil: number;
  dodgeCooldown: number;
  perfectEvades: number;
  overchargeUntil: number;
  cooldowns: [number, number, number, number];
  jacketColor: string;
  vehicleId?: string | null;
  vehicleRole?: 'driver' | 'passenger' | null;
  seatIndex?: number | null;
  crouching?: boolean;
  ageBracket: 'child' | 'teen' | 'adult';
  rating: number;
  verifiedKnowledgeNodeIds: string[];
  lastMoveAt: number;
  aiGoalX: number;
  aiGoalZ: number;
  aiThinkTimer: number;
}

export interface ServerLootItem {
  id: string;
  x: number;
  z: number;
  itemId: string;
  rarity: string;
  kp: number;
  openedBy: string | null;
}

interface PendingDuel {
  id: string;
  attackerId: string;
  defenderId: string;
  kind: ChallengeKind;
  prompt: Record<string, unknown>;
  expectedNumeric?: number;
  expectedPair?: [number, number];
  createdAt: number;
}

export interface ServerZoneState {
  phase: number;
  centerX: number;
  centerZ: number;
  radius: number;
  targetRadius: number;
  drainPerSecond: number;
  shrinking: boolean;
}

export interface AuthoritativeMatchResult {
  roomCode: string;
  winnerTeamId: number;
  payouts: {
    id: string;
    displayName: string;
    isBot: boolean;
    teamId: number;
    victory: boolean;
    placement: number;
    duelsWon: number;
    rescues: number;
    countersTriggered: number;
    perfectEvades: number;
    verifiedXp: number;
    ratingDelta: number;
  }[];
}

export class AuthoritativeRoom {
  public readonly code: string;
  public hostId: string;
  public readonly isPublic: boolean;
  public readonly mode: MatchMode;
  public readonly mapId: MapId;
  public phase: 'lobby' | 'playing' | 'ended' = 'lobby';
  public readonly maxPlayers: number;
  public readonly createdAt = Date.now();
  public elapsedSeconds = 0;

  public readonly sockets = new Map<string, WebSocket>();
  public readonly participants = new Map<string, AuthParticipant>();
  public readonly loot: ServerLootItem[] = [];
  public readonly pendingDuels = new Map<string, PendingDuel>();
  public readonly teamRecallsUsed = new Map<number, number>();
  public readonly vehicles = new Map<string, AuthVehicleState>();
  public skyTrain: AuthSkyTrainState = {
    id: 'sky-train',
    x: -110,
    z: -110,
    heading: Math.PI / 2,
    capacity: VEHICLE_SEAT_CAPACITY['sky-train'],
    passengerIds: [],
  };
  public readonly propStates: Record<string, boolean> = {
    'home-pendant-lamp': true,
    'home-shutters': true,
  };
  public readonly calibratedRigs: Record<string, { value: number; calibrated: boolean; byId: string }> = {};
  private npcCooldowns = new Map<string, number>();
  private lastWeatherBucket = -1;
  private duelCooldowns = new Map<string, number>();
  public zone: ServerZoneState = {
    phase: 1,
    centerX: 0,
    centerZ: 0,
    radius: 74,
    targetRadius: 20,
    drainPerSecond: 3.5,
    shrinking: false,
  };
  public weather: 'clear' | 'rain' | 'breeze' | 'fog' = 'clear';
  public timeOfDay = 0.34;
  public lastResult: AuthoritativeMatchResult | null = null;
  private tickTimer: NodeJS.Timeout | null = null;
  private snapshotAccum = 0;
  private readonly persistence: PersistenceManager;
  private readonly onEmpty: (code: string) => void;

  constructor(
    code: string,
    hostId: string,
    isPublic: boolean,
    mode: MatchMode,
    mapId: MapId,
    persistence: PersistenceManager,
    onEmpty: (code: string) => void,
    maxPlayers = 100,
  ) {
    this.code = code;
    this.hostId = hostId;
    this.isPublic = isPublic;
    this.mode = mode;
    this.mapId = mapId;
    this.persistence = persistence;
    this.onEmpty = onEmpty;
    this.maxPlayers = Math.max(2, Math.min(100, Math.round(maxPlayers)));
    this.initWorldVehicles();
  }

  private initWorldVehicles(): void {
    this.vehicles.clear();
    for (const vp of VEHICLE_PATHS_INITIAL) {
      const x = vp.axis === 'x' ? vp.pos : vp.laneOffset;
      const z = vp.axis === 'z' ? vp.pos : vp.laneOffset;
      const heading = vp.axis === 'x' ? (vp.dir === 1 ? Math.PI / 2 : -Math.PI / 2) : vp.dir === 1 ? 0 : Math.PI;
      this.vehicles.set(vp.id, {
        id: vp.id,
        kind: vp.kind,
        axis: vp.axis,
        laneOffset: vp.laneOffset,
        dir: vp.dir,
        speed: vp.speed,
        pos: vp.pos,
        x,
        z,
        heading,
        capacity: VEHICLE_SEAT_CAPACITY[vp.kind] ?? 2,
        driverId: null,
        passengerIds: [],
        manuallyDriven: false,
      });
    }
    const tp = getTrainPose(this.elapsedSeconds);
    this.skyTrain = {
      id: 'sky-train',
      x: tp.x,
      z: tp.z,
      heading: tp.heading,
      capacity: VEHICLE_SEAT_CAPACITY['sky-train'],
      passengerIds: [],
    };
  }

  private computeTeamId(index: number): number {
    if (this.mode === 'explore') return 1;
    if (this.mode === 'solo') return index + 1;
    if (this.mode === 'duo') return Math.floor(index / 2) + 1;
    return Math.floor(index / 4) + 1;
  }

  public addHumanPlayer(
    id: string,
    displayName: string,
    jacketColor: string,
    ws: WebSocket,
    meta?: { ageBracket?: 'child' | 'teen' | 'adult'; rating?: number; verifiedKnowledgeNodeIds?: string[] },
  ): AuthParticipant {
    const existing = this.participants.get(id);
    if (existing) {
      // Seamless RECONNECT restoring exact server-authoritative state!
      existing.connected = true;
      existing.disconnectedAt = null;
      existing.lastMoveAt = Date.now();
      if (Array.isArray(meta?.verifiedKnowledgeNodeIds)) {
        existing.verifiedKnowledgeNodeIds = [...meta.verifiedKnowledgeNodeIds];
      }
      this.sockets.set(id, ws);
      this.sendTo(id, {
        type: 'match:snapshot',
        reconnected: true,
        snapshot: this.serializeFullSnapshot(),
      });
      this.broadcastRoomState();
      return existing;
    }

    const humanCount = Array.from(this.participants.values()).filter((p) => !p.isBot).length;
    const teamId = this.computeTeamId(humanCount);
    const spawnRing = humanCount > 4 ? 14 + (humanCount % 4) * 9 : 0;
    const spawnAngle = (humanCount * 2.39996) % (Math.PI * 2);
    const spawnX = spawnRing > 0 ? Math.round(Math.cos(spawnAngle) * spawnRing * 10) / 10 : (Math.random() - 0.5) * 18;
    const spawnZ = spawnRing > 0 ? Math.round(Math.sin(spawnAngle) * spawnRing * 10) / 10 : 24 + (Math.random() - 0.5) * 8;
    const p: AuthParticipant = {
      id,
      displayName,
      isBot: false,
      teamId,
      ready: id === this.hostId,
      connected: true,
      disconnectedAt: null,
      x: spawnX,
      y: 0,
      z: spawnZ,
      heading: 0,
      resonance: 'physics',
      status: 'alive',
      focus: 100,
      maxFocus: 100,
      shield: 50,
      maxShield: 100,
      knowledgePower: 14,
      duelsWon: 0,
      rescues: 0,
      countersTriggered: 0,
      deflects: 0,
      gearCount: 1,
      distanceMeters: 0,
      downedTimer: 0,
      shieldWindowUntil: 0,
      dodgeWindowUntil: 0,
      dodgeCooldown: 0,
      perfectEvades: 0,
      overchargeUntil: 0,
      cooldowns: [0, 0, 0, 0],
      jacketColor: jacketColor.slice(0, 12) || '#1f6f7e',
      vehicleId: null,
      vehicleRole: null,
      seatIndex: null,
      crouching: false,
      ageBracket: meta?.ageBracket ?? 'teen',
      rating: Number(meta?.rating) || 1000,
      verifiedKnowledgeNodeIds: Array.isArray(meta?.verifiedKnowledgeNodeIds) ? [...meta.verifiedKnowledgeNodeIds] : [],
      lastMoveAt: Date.now(),
      aiGoalX: 0,
      aiGoalZ: 0,
      aiThinkTimer: 0,
    };
    this.participants.set(id, p);
    this.sockets.set(id, ws);
    if (this.phase === 'playing') {
      // Late-joiner into active Shared Explore / playing room enters live 3D world immediately!
      this.sendTo(id, {
        type: 'match:started',
        room: this.serializeRoomSummary(),
        snapshot: this.serializeFullSnapshot(),
      });
      if (this.sockets.size > 16) {
        this.broadcast({ type: 'player:updated', player: this.publicPlayer(p) }, id);
      } else {
        this.broadcastRoomState();
      }
    } else {
      this.broadcastRoomState();
    }
    return p;
  }

  public disconnectHuman(id: string): void {
    this.sockets.delete(id);
    const p = this.participants.get(id);
    if (!p) return;
    if (this.phase === 'playing' && p.status !== 'eliminated') {
      // Keep avatar in match for 90s reconnect grace window!
      p.connected = false;
      p.disconnectedAt = Date.now();
      this.broadcast({ type: 'player:disconnected', playerId: id, graceSeconds: 90 });
    } else {
      this.handleExitVehicle(id, true);
      this.participants.delete(id);
      if (this.hostId === id) {
        const nextHuman = Array.from(this.participants.values()).find((x) => !x.isBot);
        if (nextHuman) this.hostId = nextHuman.id;
      }
      this.broadcastRoomState();
    }
    this.checkCleanup();
  }

  public leaveHuman(id: string): void {
    this.sockets.delete(id);
    this.handleExitVehicle(id, true);
    this.participants.delete(id);
    if (this.hostId === id) {
      const nextHuman = Array.from(this.participants.values()).find((x) => !x.isBot);
      if (nextHuman) this.hostId = nextHuman.id;
    }
    this.broadcastRoomState();
    this.checkCleanup();
  }

  private checkCleanup(): void {
    if (this.phase === 'ended' && this.sockets.size === 0) {
      this.dispose();
      this.onEmpty(this.code);
      return;
    }
    const anyActiveHumans = Array.from(this.participants.values()).some(
      (p) => !p.isBot && (p.connected || (p.disconnectedAt && Date.now() - p.disconnectedAt < 90_000)),
    );
    if (!anyActiveHumans && this.sockets.size === 0) {
      this.dispose();
      this.onEmpty(this.code);
    }
  }

  public startMatch(fillWithBots = true): void {
    if (this.phase !== 'lobby') return;
    this.phase = 'playing';
    this.elapsedSeconds = 0;
    this.timeOfDay = 0.34;
    this.lastResult = null;
    this.teamRecallsUsed.clear();
    this.pendingDuels.clear();
    this.npcCooldowns.clear();
    this.initWorldVehicles();

    // Spawn scaled authoritative world loot crates (20..100 depending on room size)
    this.loot.length = 0;
    const lootCount = Math.min(100, Math.max(20, this.participants.size * 2));
    for (let i = 0; i < lootCount; i++) {
      const item = LOOT_ITEMS[i % LOOT_ITEMS.length];
      const ang = (i / lootCount) * Math.PI * 2;
      const rad = 14 + (i % 4) * 14;
      this.loot.push({
        id: `srv-loot-${i + 1}`,
        x: Math.round(Math.cos(ang) * rad * 10) / 10,
        z: Math.round(Math.sin(ang) * rad * 10) / 10,
        itemId: item.itemId,
        rarity: item.rarity,
        kp: item.kp,
        openedBy: null,
      });
    }

    // Fill smaller rooms with diverse Smart AI Archetypes up to 6-12 combatants; skip bot filler when >= 12 real humans
    if (fillWithBots && this.participants.size < 12) {
      const archetypes: AiArchetype[] = ['strategist', 'scout', 'guardian', 'scholar'];
      const elements: ResonanceElement[] = ['physics', 'optics', 'energy'];
      let botIdx = 0;
      const targetTotal = Math.max(6, Math.min(12, this.participants.size + 4));
      while (this.participants.size < targetTotal && botIdx < BOT_NAMES.length) {
        const meta = BOT_NAMES[botIdx];
        const arch = archetypes[botIdx % archetypes.length];
        const ang = (botIdx / targetTotal) * Math.PI * 2;
        const botId = `BOT-${botIdx + 1}`;
        const teamId = this.computeTeamId(this.participants.size);
        this.participants.set(botId, {
          id: botId,
          displayName: meta.ar,
          isBot: true,
          archetype: arch,
          teamId,
          ready: true,
          connected: true,
          disconnectedAt: null,
          x: Math.cos(ang) * 32,
          y: 0,
          z: Math.sin(ang) * 32,
          heading: -ang,
          resonance: elements[botIdx % 3],
          status: 'alive',
          focus: arch === 'guardian' ? 120 : 100,
          maxFocus: arch === 'guardian' ? 120 : 100,
          shield: arch === 'guardian' ? 75 : 45,
          maxShield: 100,
          knowledgePower: arch === 'scholar' ? 20 : 12,
          duelsWon: 0,
          rescues: 0,
          countersTriggered: 0,
          deflects: 0,
          gearCount: 1,
          distanceMeters: 0,
          downedTimer: 0,
          shieldWindowUntil: 0,
          dodgeWindowUntil: 0,
          dodgeCooldown: 0,
          perfectEvades: 0,
          overchargeUntil: 0,
          cooldowns: [0, 0, 0, 0],
          jacketColor: '#475569',
          vehicleId: null,
          vehicleRole: null,
          seatIndex: null,
          crouching: false,
          ageBracket: 'teen',
          rating: 1000,
          verifiedKnowledgeNodeIds: [],
          lastMoveAt: Date.now(),
          aiGoalX: (Math.random() - 0.5) * 30,
          aiGoalZ: (Math.random() - 0.5) * 30,
          aiThinkTimer: 1 + Math.random() * 2,
        });
        botIdx++;
      }
    }

    this.broadcast({
      type: 'match:started',
      room: this.serializeRoomSummary(),
      snapshot: this.serializeFullSnapshot(),
    });

    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = setInterval(() => this.tick(0.1), 100);
  }

  public updateVerifiedKnowledgeNodes(playerId: string, nodeIds: string[]): void {
    const p = this.participants.get(playerId);
    if (p) {
      p.verifiedKnowledgeNodeIds = [...nodeIds];
    }
  }

  private computeSeatWorldOffset(
    kind: VehicleKind | 'sky-train',
    seatIndex: number,
    heading: number,
  ): { dx: number; dy: number; dz: number } {
    if (kind === 'sky-train') {
      const localZ = ((seatIndex % 5) - 2) * 1.4;
      const localX = seatIndex % 2 === 0 ? -0.42 : 0.42;
      const sin = Math.sin(heading);
      const cos = Math.cos(heading);
      return { dx: localX * cos + localZ * sin, dy: 1.45, dz: -localX * sin + localZ * cos };
    }
    let localX = 0;
    let localZ = 0;
    let dy = 0.45;
    if (kind === 'school-bus') {
      dy = 0.55;
      if (seatIndex > 0) {
        const row = Math.floor((seatIndex - 1) / 2);
        localX = seatIndex % 2 === 1 ? -0.52 : 0.52;
        localZ = 0.9 - row * 1.15;
      }
    } else if (kind === 'shuttle') {
      dy = 0.5;
      if (seatIndex > 0) {
        localX = seatIndex === 1 ? -0.48 : 0.48;
        localZ = seatIndex >= 3 ? -0.95 : -0.25;
      }
    } else if (kind === 'boat') {
      dy = 0.52;
      if (seatIndex > 0) {
        localX = seatIndex === 1 ? -0.42 : 0.42;
        localZ = -0.75;
      }
    } else if (kind === 'eco-car') {
      dy = 0.42;
      if (seatIndex > 0) {
        localX = 0.44;
        localZ = -0.18;
      }
    }
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    return {
      dx: localX * cos + localZ * sin,
      dy,
      dz: -localX * sin + localZ * cos,
    };
  }

  private syncVehicleOccupants(v: AuthVehicleState): void {
    const syncOne = (pid: string, seatIdx: number) => {
      const occ = this.participants.get(pid);
      if (!occ || occ.status === 'eliminated') return;
      occ.seatIndex = seatIdx;
      const off = this.computeSeatWorldOffset(v.kind, seatIdx, v.heading);
      occ.x = v.x + off.dx;
      occ.y = off.dy;
      occ.z = v.z + off.dz;
      occ.heading = v.heading;
    };
    if (v.driverId) syncOne(v.driverId, 0);
    v.passengerIds.forEach((pid, idx) => syncOne(pid, idx + 1));
  }

  private syncSkyTrainPassengers(): void {
    this.skyTrain.passengerIds.forEach((pid, idx) => {
      const occ = this.participants.get(pid);
      if (!occ || occ.status === 'eliminated') return;
      occ.seatIndex = idx;
      const off = this.computeSeatWorldOffset('sky-train', idx, this.skyTrain.heading);
      occ.x = this.skyTrain.x + off.dx;
      occ.y = off.dy;
      occ.z = this.skyTrain.z + off.dz;
      occ.heading = this.skyTrain.heading;
    });
  }

  public handleBoardVehicle(
    playerId: string,
    vehicleIdRaw: string,
  ): { ok: boolean; error?: string; vehicleId?: string; role?: 'driver' | 'passenger'; seatIndex?: number } {
    const p = this.participants.get(playerId);
    if (!p || p.status !== 'alive' || this.phase !== 'playing') {
      return { ok: false, error: 'invalid_state' };
    }
    const vehicleId = String(vehicleIdRaw || '').trim().slice(0, 32);
    if (!vehicleId) return { ok: false, error: 'vehicle_not_found' };

    if (p.vehicleId === vehicleId) {
      return {
        ok: true,
        vehicleId,
        role: p.vehicleRole ?? 'passenger',
        seatIndex: p.seatIndex ?? 0,
      };
    }

    if (vehicleId === 'sky-train') {
      const dist = Math.hypot(this.skyTrain.x - p.x, this.skyTrain.z - p.z);
      if (dist > 11) return { ok: false, error: 'too_far' };
      if (this.skyTrain.passengerIds.length >= this.skyTrain.capacity) {
        return { ok: false, error: 'vehicle_full' };
      }
      this.handleExitVehicle(playerId, true);
      const seatIndex = this.skyTrain.passengerIds.length;
      this.skyTrain.passengerIds.push(playerId);
      p.vehicleId = 'sky-train';
      p.vehicleRole = 'passenger';
      p.seatIndex = seatIndex;
      this.syncSkyTrainPassengers();
      this.broadcastVehicleState();
      return { ok: true, vehicleId: 'sky-train', role: 'passenger', seatIndex };
    }

    const v = this.vehicles.get(vehicleId);
    if (!v) return { ok: false, error: 'vehicle_not_found' };
    const dist = Math.hypot(v.x - p.x, v.z - p.z);
    if (dist > 9.5) return { ok: false, error: 'too_far' };

    const totalOccupants = (v.driverId ? 1 : 0) + v.passengerIds.length;
    if (totalOccupants >= v.capacity) {
      return { ok: false, error: 'vehicle_full' };
    }

    this.handleExitVehicle(playerId, true);

    if (!v.driverId) {
      v.driverId = playerId;
      p.vehicleId = v.id;
      p.vehicleRole = 'driver';
      p.seatIndex = 0;
    } else {
      const seatIndex = v.passengerIds.length + 1;
      v.passengerIds.push(playerId);
      p.vehicleId = v.id;
      p.vehicleRole = 'passenger';
      p.seatIndex = seatIndex;
    }
    this.syncVehicleOccupants(v);
    this.broadcastVehicleState();
    return {
      ok: true,
      vehicleId: v.id,
      role: p.vehicleRole ?? 'passenger',
      seatIndex: p.seatIndex ?? 0,
    };
  }

  public handleExitVehicle(playerId: string, silent = false): { ok: boolean } {
    const p = this.participants.get(playerId);
    let changed = false;
    let skyTrainChanged = false;
    const touchedVehicles: AuthVehicleState[] = [];

    const trainIdx = this.skyTrain.passengerIds.indexOf(playerId);
    if (trainIdx >= 0) {
      this.skyTrain.passengerIds.splice(trainIdx, 1);
      changed = true;
      skyTrainChanged = true;
    }

    for (const v of this.vehicles.values()) {
      let vehTouched = false;
      if (v.driverId === playerId) {
        v.driverId = null;
        changed = true;
        vehTouched = true;
      }
      const pIdx = v.passengerIds.indexOf(playerId);
      if (pIdx >= 0) {
        v.passengerIds.splice(pIdx, 1);
        changed = true;
        vehTouched = true;
      }
      if (vehTouched) touchedVehicles.push(v);
    }

    if (p && p.vehicleId) {
      changed = true;
      p.vehicleId = null;
      p.vehicleRole = null;
      p.seatIndex = null;
      p.y = 0;
    }

    if (skyTrainChanged && this.skyTrain.passengerIds.length > 0) {
      this.syncSkyTrainPassengers();
    }
    for (const v of touchedVehicles) {
      if (v.driverId || v.passengerIds.length > 0) {
        this.syncVehicleOccupants(v);
      }
    }

    if (changed && !silent) {
      this.broadcastVehicleState();
    }
    return { ok: true };
  }

  public handleToggleProp(
    playerId: string,
    propIdRaw: string,
    explicitOpen?: boolean,
  ): { ok: boolean; error?: string; propId?: string; open?: boolean } {
    const p = this.participants.get(playerId);
    if (!p || p.status !== 'alive' || this.phase !== 'playing') {
      return { ok: false, error: 'invalid_state' };
    }
    const propId = String(propIdRaw || '').trim();
    if (!/^[a-z0-9-]{2,40}$/.test(propId)) {
      return { ok: false, error: 'invalid_prop' };
    }
    const nextOpen = typeof explicitOpen === 'boolean' ? explicitOpen : !this.propStates[propId];
    this.propStates[propId] = nextOpen;
    this.broadcast({
      type: 'world:prop_state',
      propId,
      open: nextOpen,
      byId: playerId,
    });
    return { ok: true, propId, open: nextOpen };
  }

  public handleRigCalibrated(
    playerId: string,
    rigIdRaw: string,
    rawValue: number,
    _clientCalibrated?: boolean,
    options?: { serverVerified?: boolean },
  ): { ok: boolean; error?: string; calibrated?: boolean; value?: number } {
    const p = this.participants.get(playerId);
    if (!p || p.status !== 'alive' || this.phase !== 'playing') {
      return { ok: false, error: 'invalid_state' };
    }
    const rigId = String(rigIdRaw || '').trim();
    if (!/^[a-z0-9-]{3,48}$/.test(rigId) || !Number.isFinite(rawValue)) {
      return { ok: false, error: 'invalid_rig' };
    }
    const rig = getInWorldRigById(rigId);
    if (!rig) {
      return { ok: false, error: 'rig_not_found' };
    }
    const evalState = evaluateRigState(rig, rawValue);
    const authoritativeCalibrated = options?.serverVerified === true ? true : evalState.calibrated;
    const authoritativeValue = Math.round(evalState.value * 100) / 100;
    this.calibratedRigs[rigId] = {
      value: authoritativeValue,
      calibrated: authoritativeCalibrated,
      byId: playerId,
    };
    this.broadcast({
      type: 'world:rig_state',
      rigId,
      value: authoritativeValue,
      calibrated: authoritativeCalibrated,
      byId: playerId,
    });
    return { ok: true, calibrated: authoritativeCalibrated, value: authoritativeValue };
  }

  public handleNpcInteract(
    playerId: string,
    npcIdRaw: string,
  ): { ok: boolean; error?: string; shield?: number; focus?: number } {
    const p = this.participants.get(playerId);
    if (!p || p.status !== 'alive' || this.phase !== 'playing') {
      return { ok: false, error: 'invalid_state' };
    }
    const npcId = String(npcIdRaw || '').trim().slice(0, 48);
    if (!npcId) return { ok: false, error: 'invalid_npc' };
    const now = Date.now();
    const key = `${playerId}:${npcId}`;
    const last = this.npcCooldowns.get(key) ?? 0;
    if (now - last < 30_000) {
      return { ok: false, error: 'npc_cooldown' };
    }
    this.npcCooldowns.set(key, now);
    p.shield = Math.min(p.maxShield, p.shield + 12);
    p.focus = Math.min(p.maxFocus, p.focus + 12);
    for (const mate of this.participants.values()) {
      if (mate.id !== p.id && mate.teamId === p.teamId && mate.status === 'alive' && Math.hypot(mate.x - p.x, mate.z - p.z) <= 8) {
        mate.shield = Math.min(mate.maxShield, mate.shield + 10);
        mate.focus = Math.min(mate.maxFocus, mate.focus + 10);
      }
    }
    this.broadcast({
      type: 'npc:effect',
      byId: playerId,
      npcId,
      shield: Math.round(p.shield),
      focus: Math.round(p.focus),
    });
    return { ok: true, shield: Math.round(p.shield), focus: Math.round(p.focus) };
  }

  public handleMove(
    id: string,
    nxRaw: number,
    nyRaw: number,
    nzRaw: number,
    headingRaw: number,
    resonanceRaw?: string,
    extra?: { vehicleId?: string | null; crouching?: boolean },
  ): boolean {
    const p = this.participants.get(id);
    if (!p || p.status === 'eliminated') return false;
    const now = Date.now();
    const dt = Math.max(0.05, (now - p.lastMoveAt) / 1000);
    const bound = Math.max(WORLD_HALF_SIZE - 2, MAP_PLAYABLE_BOUNDS[this.mapId] ?? 80);

    const authoritativeVeh = p.vehicleId ? this.vehicles.get(p.vehicleId) : undefined;
    const isAuthPassenger =
      p.vehicleId === 'sky-train' ||
      (Boolean(authoritativeVeh) && authoritativeVeh?.driverId !== id);

    // Passengers inside sky-train or teammate-driven vehicles move strictly via server vehicle physics
    if (isAuthPassenger) {
      p.heading = Number.isFinite(Number(headingRaw)) ? Number(headingRaw) : p.heading;
      if (resonanceRaw === 'physics' || resonanceRaw === 'optics' || resonanceRaw === 'energy') {
        p.resonance = resonanceRaw;
      }
      p.lastMoveAt = now;
      return true;
    }

    const isDriver = Boolean(authoritativeVeh && authoritativeVeh.driverId === id);
    const nx = Math.max(-bound, Math.min(bound, Number(nxRaw) || 0));
    const airborneAllowed = this.elapsedSeconds < 20;
    const maxY = airborneAllowed ? 65 : 14;
    const rawY = Number(nyRaw) || 0;
    const ny = Math.max(-2, Math.min(maxY, rawY));
    const nz = Math.max(-bound, Math.min(bound, Number(nzRaw) || 0));
    const dist = Math.hypot(nx - p.x, nz - p.z);
    const maxSpeed = isDriver ? 38 : airborneAllowed && rawY > 10 ? 48 : 26;

    let accepted = true;
    if (this.phase === 'playing' && rawY > maxY + 2) {
      accepted = false;
      this.persistence.logAntiCheat(id, 'height_clamp', `y=${rawY.toFixed(1)}m max=${maxY}m`);
      this.sendTo(id, { type: 'anticheat:correction', x: p.x, y: Math.min(p.y, maxY), z: p.z, reason: 'elevation_exceeded' });
    } else if (this.phase === 'playing' && dist / dt > maxSpeed) {
      // Anti-cheat: reject impossible teleport & clamp!
      accepted = false;
      this.persistence.logAntiCheat(id, 'speed_clamp', `dist=${dist.toFixed(1)}m dt=${dt.toFixed(2)}s`);
      this.sendTo(id, { type: 'anticheat:correction', x: p.x, y: p.y, z: p.z, reason: 'speed_exceeded' });
    } else {
      p.distanceMeters += dist;
      p.x = nx;
      p.y = ny;
      p.z = nz;
    }

    p.heading = Number.isFinite(Number(headingRaw)) ? Number(headingRaw) : p.heading;
    if (resonanceRaw === 'physics' || resonanceRaw === 'optics' || resonanceRaw === 'energy') {
      p.resonance = resonanceRaw;
    }
    if (isDriver && authoritativeVeh && accepted) {
      authoritativeVeh.x = p.x;
      authoritativeVeh.z = p.z;
      authoritativeVeh.heading = p.heading;
      authoritativeVeh.manuallyDriven = true;
      this.syncVehicleOccupants(authoritativeVeh);
    } else if (extra && !authoritativeVeh && p.vehicleId !== 'sky-train') {
      if (extra.vehicleId !== undefined) {
        const cand = typeof extra.vehicleId === 'string' && extra.vehicleId.trim() ? extra.vehicleId.trim().slice(0, 32) : null;
        // Real world vehicles require handleBoardVehicle; allow decorative/test tags only for non-world IDs
        if (!cand || (!this.vehicles.has(cand) && cand !== 'sky-train')) {
          p.vehicleId = cand;
        }
      }
      if (typeof extra.crouching === 'boolean') {
        p.crouching = extra.crouching;
      }
    }
    p.lastMoveAt = now;
    // Suppress O(N^2) per-move broadcast storm when > 8 human sockets share a single room; match:tick batches everyone in one pass.
    if (this.sockets.size <= 8) {
      this.broadcast({ type: 'player:updated', player: this.publicPlayer(p) }, id);
      if (isDriver && authoritativeVeh) {
        for (const pid of authoritativeVeh.passengerIds) {
          const pass = this.participants.get(pid);
          if (pass) this.broadcast({ type: 'player:updated', player: this.publicPlayer(pass) });
        }
      }
    }
    return accepted;
  }

  public handleLootPickup(id: string, lootId: string): { ok: boolean; error?: string; item?: ServerLootItem } {
    const p = this.participants.get(id);
    if (!p || p.status !== 'alive' || this.phase !== 'playing') return { ok: false, error: 'invalid_state' };
    const crate = this.loot.find((l) => l.id === lootId);
    if (!crate) return { ok: false, error: 'loot_not_found' };
    if (crate.openedBy) return { ok: false, error: 'loot_already_opened' };
    const dist = Math.hypot(crate.x - p.x, crate.z - p.z);
    if (dist > 8.5) {
      this.persistence.logAntiCheat(id, 'loot_range', `dist=${dist.toFixed(1)}m`);
      return { ok: false, error: 'too_far' };
    }
    crate.openedBy = id;
    p.gearCount += 1;
    p.knowledgePower += crate.kp;
    if (crate.itemId === 'shield-cell') p.shield = Math.min(p.maxShield, p.shield + 45);
    this.broadcast({ type: 'loot:opened', lootId: crate.id, byId: id, kpGain: crate.kp });
    return { ok: true, item: crate };
  }

  public handleDodge(id: string): { ok: boolean; error?: string; cooldown?: number } {
    const p = this.participants.get(id);
    if (!p || p.status !== 'alive' || this.phase !== 'playing') return { ok: false, error: 'invalid_state' };
    if (p.dodgeCooldown > 0) {
      return { ok: false, error: 'cooldown', cooldown: Number(p.dodgeCooldown.toFixed(2)) };
    }
    const now = Date.now();
    p.dodgeWindowUntil = now + 380;
    p.dodgeCooldown = 1.35;
    this.broadcast({ type: 'fx:pulse', kind: 'dodge', byId: id, x: p.x, z: p.z, color: '#2dd4bf' });
    return { ok: true, cooldown: p.dodgeCooldown };
  }

  public handleAbilityCast(
    id: string,
    slot: number,
    targetId?: string,
    discipline?: string,
  ): { ok: boolean; error?: string; equalized?: boolean; mechanic?: string } {
    const p = this.participants.get(id);
    if (!p || p.status !== 'alive' || this.phase !== 'playing') return { ok: false, error: 'invalid_state' };
    if (slot < 1 || slot > 4) return { ok: false, error: 'invalid_slot' };
    const idx = slot - 1;
    if (p.cooldowns[idx] > 0) return { ok: false, error: 'cooldown' };

    const now = Date.now();
    if (slot === 2) {
      p.cooldowns[1] = 6.5;
      p.shield = Math.min(p.maxShield, p.shield + 16);
      p.shieldWindowUntil = now + 1100;
      this.broadcast({ type: 'fx:pulse', kind: 'shield', byId: id, x: p.x, z: p.z, color: '#38bdf8' });
      return { ok: true };
    }
    if (slot === 3) {
      p.cooldowns[2] = 5.5;
      p.focus = Math.min(p.maxFocus, p.focus + 10);
      this.broadcast({ type: 'fx:pulse', kind: 'optics', byId: id, x: p.x, z: p.z, color: '#f59e0b' });
      return { ok: true };
    }
    if (slot === 4) {
      p.cooldowns[3] = 7.0;
      p.focus = Math.min(p.maxFocus, p.focus + 22);
      p.shield = Math.min(p.maxShield, p.shield + 10);
      this.broadcast({ type: 'fx:pulse', kind: 'drone', byId: id, x: p.x, z: p.z, color: '#10b981' });
      return { ok: true };
    }

    const rawDisc = typeof discipline === 'string' ? discipline : 'optics';
    const disc = ALLOWED_DISCIPLINES.has(rawDisc) ? rawDisc : 'optics';
    const verifiedMap: KnowledgeProgressMap = {};
    for (const nid of p.verifiedKnowledgeNodeIds) {
      verifiedMap[nid] = { completedAt: 1, bestAccuracy: 1, experimentsDone: 1, appliedInCombat: 0 };
    }
    const serverTierUpgrade = getAbilityTierUpgrade(disc as ScientificDiscipline, verifiedMap);

    // Slot 1: Server-authoritative 8-discipline Tactical Mechanics + Fairness Equalization
    if (disc === 'math_geo') {
      p.cooldowns[0] = Math.max(2.0, 3.2 - serverTierUpgrade.cooldownTrim);
      p.shield = Math.min(p.maxShield, p.shield + Math.round(24 * serverTierUpgrade.powerBonus));
      this.broadcast({ type: 'fx:pulse', kind: 'shield', byId: id, x: p.x, z: p.z, color: '#2dd4bf' });
      return { ok: true, mechanic: 'vector_barrier' };
    }
    if (disc === 'biology') {
      p.cooldowns[0] = Math.max(2.0, 3.5 - serverTierUpgrade.cooldownTrim);
      p.focus = Math.min(p.maxFocus, p.focus + Math.round(20 * serverTierUpgrade.powerBonus));
      for (const ally of this.participants.values()) {
        if (ally.teamId === p.teamId && ally.id !== p.id && ally.status === 'alive' && Math.hypot(ally.x - p.x, ally.z - p.z) <= 12 + serverTierUpgrade.extraRadius) {
          ally.focus = Math.min(ally.maxFocus, ally.focus + Math.round(18 * serverTierUpgrade.powerBonus));
        }
      }
      this.broadcast({ type: 'fx:pulse', kind: 'drone', byId: id, x: p.x, z: p.z, color: '#4ade80' });
      return { ok: true, mechanic: 'ecosystem_bloom' };
    }
    if (disc === 'chemistry') {
      p.cooldowns[0] = Math.max(1.8, 2.8 - serverTierUpgrade.cooldownTrim);
      for (const o of this.participants.values()) {
        if (o.teamId !== p.teamId && o.status === 'alive' && Math.hypot(o.x - p.x, o.z - p.z) <= 14 + serverTierUpgrade.extraRadius) {
          // Respect target dodge i-frames and active shield deflect windows!
          if (now < o.dodgeWindowUntil) {
            o.perfectEvades += 1;
            o.focus = Math.min(o.maxFocus, o.focus + 6);
            this.broadcast({ type: 'combat:event', kind: 'evade', attackerId: id, defenderId: o.id, amount: 0, mechanic: 'reaction_mist' });
            continue;
          }
          if (now < o.shieldWindowUntil) {
            o.deflects += 1;
            this.applyDamage(p, 7);
            this.broadcast({ type: 'combat:event', kind: 'deflect', attackerId: id, defenderId: o.id, amount: 7, mechanic: 'reaction_mist' });
            continue;
          }
          o.shield = Math.max(0, o.shield - Math.round(18 * serverTierUpgrade.powerBonus));
          this.applyDamage(o, Math.round(10 * serverTierUpgrade.powerBonus));
        }
      }
      this.broadcast({ type: 'fx:pulse', kind: 'optics', byId: id, x: p.x, z: p.z, color: '#10b981' });
      this.checkMatchEnd();
      return { ok: true, mechanic: 'reaction_mist' };
    }

    p.cooldowns[0] = Math.max(1.0, 1.4 - serverTierUpgrade.cooldownTrim * 0.5);
    let target = targetId ? this.participants.get(targetId) : undefined;
    if (!target || target.status !== 'alive' || target.teamId === p.teamId) {
      target = this.findNearestRival(p, 30);
    }
    if (!target) {
      this.broadcast({ type: 'fx:beam', fromId: id, x: p.x, z: p.z, tx: p.x + Math.sin(p.heading) * 14, tz: p.z + Math.cos(p.heading) * 14, color: '#38bdf8' });
      return { ok: true };
    }
    if (Math.hypot(target.x - p.x, target.z - p.z) > 32) {
      return { ok: false, error: 'out_of_range' };
    }

    // Age-bracket / Rating fairness equalization!
    const equalized = p.ageBracket !== target.ageBracket || Math.abs(p.rating - target.rating) >= 250;
    const effectiveKp = equalized ? Math.min(p.knowledgePower, target.knowledgePower + 8) : p.knowledgePower;

    const isCounter = RESONANCE_COUNTER[p.resonance] === target.resonance;
    const isOvercharge = now < p.overchargeUntil;
    const inRiverZone = p.x > -24 && p.x < 24 && p.z > -38 && p.z < -26;
    const envMult =
      (disc === 'electricity' && (inRiverZone || this.weather === 'rain') ? 1.18 : 1.0) *
      (disc === 'language_logic' && this.weather === 'fog' ? 1.15 : 1.0) *
      (disc === 'mechanics' && this.weather === 'breeze' ? 1.12 : 1.0) *
      (p.y >= 3.2 && (disc === 'optics' || disc === 'math_geo') ? 1.12 : 1.0);
    const rawDamage =
      (12 + effectiveKp * 0.35) *
      (isCounter ? 1.6 : 1.0) *
      (isOvercharge ? 1.45 : 1.0) *
      envMult *
      serverTierUpgrade.powerBonus;

    // Server-authoritative Perfect Evade (Dodge I-Frames) check!
    if (now < target.dodgeWindowUntil) {
      target.perfectEvades += 1;
      target.focus = Math.min(target.maxFocus, target.focus + 8);
      this.broadcast({ type: 'combat:event', kind: 'evade', attackerId: id, defenderId: target.id, amount: 0, equalized });
      return { ok: true, equalized, mechanic: 'perfect_evade' };
    }

    // Perfect Shield Deflect check!
    if (now < target.shieldWindowUntil) {
      target.deflects += 1;
      const reflected = rawDamage * 0.7;
      this.applyDamage(p, reflected);
      this.broadcast({ type: 'combat:event', kind: 'deflect', attackerId: id, defenderId: target.id, amount: Math.round(reflected), equalized });
      return { ok: true, equalized };
    }

    if (disc === 'magnetism' && Math.hypot(target.x - p.x, target.z - p.z) <= 12) {
      const bound = MAP_PLAYABLE_BOUNDS[this.mapId] ?? 80;
      const d = Math.max(0.2, Math.hypot(target.x - p.x, target.z - p.z));
      target.x = Math.max(-bound, Math.min(bound, target.x + ((target.x - p.x) / d) * 4.5));
      target.z = Math.max(-bound, Math.min(bound, target.z + ((target.z - p.z) / d) * 4.5));
    } else if (disc === 'electricity') {
      target.shield = Math.max(0, target.shield - 8);
      for (const sec of this.participants.values()) {
        if (sec.id !== target.id && sec.teamId !== p.teamId && sec.status === 'alive' && Math.hypot(sec.x - target.x, sec.z - target.z) <= 9) {
          // Chain lightning also respects secondary target dodge/shield windows!
          if (now < sec.dodgeWindowUntil) {
            sec.perfectEvades += 1;
            this.broadcast({ type: 'combat:event', kind: 'evade', attackerId: id, defenderId: sec.id, amount: 0, mechanic: 'electricity_chain' });
            break;
          }
          if (now < sec.shieldWindowUntil) {
            sec.deflects += 1;
            this.applyDamage(p, Math.round(rawDamage * 0.35));
            this.broadcast({ type: 'combat:event', kind: 'deflect', attackerId: id, defenderId: sec.id, amount: Math.round(rawDamage * 0.35), mechanic: 'electricity_chain' });
            break;
          }
          this.applyDamage(sec, Math.round(rawDamage * 0.6));
          break;
        }
      }
    }

    if (isCounter) p.countersTriggered += 1;
    this.applyDamage(target, rawDamage);
    this.broadcast({
      type: 'combat:event',
      kind: isCounter ? 'counter' : 'beam',
      mechanic: disc,
      equalized,
      attackerId: id,
      defenderId: target.id,
      amount: Math.round(rawDamage),
      targetFocus: Math.round(target.focus),
      targetShield: Math.round(target.shield),
    });
    this.checkMatchEnd();
    return { ok: true, equalized, mechanic: disc };
  }

  // Server-generated Scientific Duel — secret answer stays strictly on server!
  public createServerDuel(attackerId: string, defenderId?: string): PendingDuel | null {
    const attacker = this.participants.get(attackerId);
    if (!attacker || attacker.status !== 'alive' || this.phase !== 'playing') return null;

    const now = Date.now();
    // Enforce duel cooldown & max 1 active pending duel per attacker to prevent spam/rerolling
    if (now - (this.duelCooldowns.get(attackerId) ?? 0) < 2500) return null;
    for (const pd of this.pendingDuels.values()) {
      if (pd.attackerId === attackerId && now - pd.createdAt < 45_000) return null;
    }

    const defender = defenderId ? this.participants.get(defenderId) : this.findNearestRival(attacker, 16);
    if (!defender || defender.status !== 'alive' || defender.teamId === attacker.teamId) return null;
    // Always verify duel proximity even when defenderId is explicitly provided!
    if (Math.hypot(defender.x - attacker.x, defender.z - attacker.z) > 18) return null;

    this.duelCooldowns.set(attackerId, now);

    const kinds: ChallengeKind[] = [
      'bridge',
      'optics',
      'water',
      'energy',
      'triangulation',
      'chemistry',
      'coding',
      'linguistics',
    ];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const id = `duel-${crypto.randomBytes(4).toString('hex')}`;
    let duel: PendingDuel;

    if (kind === 'bridge') {
      const rivalMass = 5 + Math.floor(Math.random() * 8);
      const rivalDist = 2 + Math.floor(Math.random() * 5);
      duel = {
        id, attackerId, defenderId: defender.id, kind,
        prompt: { titleAr: 'توازن عزم الجسر', titleEn: 'Bridge Torque Balance', rivalMass, rivalDist, instruction: 'Submit playerTorque = mass * dist matching rivalMass * rivalDist' },
        expectedNumeric: rivalMass * rivalDist,
        createdAt: now,
      };
    } else if (kind === 'energy') {
      const rOptions = [2, 4, 5];
      const r = rOptions[Math.floor(Math.random() * rOptions.length)];
      const v = r * (3 + Math.floor(Math.random() * 6));
      duel = {
        id, attackerId, defenderId: defender.id, kind,
        prompt: { titleAr: 'قانون أوم للطاقة الآمنة', titleEn: 'Ohm Grid Safety Target', voltage: v, resistance: r, instruction: 'Submit currentAmps = voltage / resistance' },
        expectedNumeric: Number((v / r).toFixed(1)),
        createdAt: now,
      };
    } else if (kind === 'triangulation') {
      const tx = 2 + Math.floor(Math.random() * 4);
      const ty = 2 + Math.floor(Math.random() * 4);
      duel = {
        id, attackerId, defenderId: defender.id, kind,
        prompt: {
          titleAr: 'التثليث الجغرافي',
          titleEn: 'Coordinate Triangulation',
          distA: Number(Math.hypot(tx, ty).toFixed(2)),
          distB: Number(Math.hypot(tx - 6, ty).toFixed(2)),
        },
        expectedPair: [tx, ty],
        createdAt: now,
      };
    } else if (kind === 'chemistry') {
      const presets = [
        { targetPh: 8.0, targetCatalyst: 2 },
        { targetPh: 8.5, targetCatalyst: 3 },
        { targetPh: 5.5, targetCatalyst: 4 },
        { targetPh: 6.0, targetCatalyst: 1 },
        { targetPh: 9.0, targetCatalyst: 2 },
        { targetPh: 5.0, targetCatalyst: 3 },
      ];
      const pick = presets[Math.floor(Math.random() * presets.length)];
      duel = {
        id, attackerId, defenderId: defender.id, kind,
        prompt: {
          titleAr: 'مختبر الكيمياء وتوازن الحموضة',
          titleEn: 'Chemistry Lab Reaction Balance',
          targetPh: pick.targetPh,
          targetCatalyst: pick.targetCatalyst,
        },
        createdAt: now,
      };
    } else if (kind === 'coding') {
      const mazes = [
        { startX: 0, startY: 2, startDir: 0, goalX: 3, goalY: 1, obstacles: [[1, 1], [2, 3]], maxSteps: 8 },
        { startX: 0, startY: 0, startDir: 0, goalX: 3, goalY: 2, obstacles: [[1, 0], [2, 2]], maxSteps: 9 },
        { startX: 1, startY: 4, startDir: 3, goalX: 3, goalY: 1, obstacles: [[1, 2], [2, 1]], maxSteps: 9 },
        { startX: 0, startY: 3, startDir: 0, goalX: 4, goalY: 2, obstacles: [[2, 3], [2, 1]], maxSteps: 9 },
      ];
      const maze = mazes[Math.floor(Math.random() * mazes.length)];
      duel = {
        id, attackerId, defenderId: defender.id, kind,
        prompt: {
          titleAr: 'برمجة المستكشف الآلي',
          titleEn: 'Algorithmic Rover Routing',
          gridSize: 5,
          ...maze,
        },
        createdAt: now,
      };
    } else if (kind === 'linguistics') {
      const qBank = [
        {
          promptAr: 'ما الجذر اللغوي العربي المشترك لكلمة «الخوارزميات» (Algorithms)؟',
          promptEn: 'Which scholar gave his name to the word "Algorithm"?',
          options: [
            { ar: 'محمد بن موسى الخوارزمي', en: 'Muhammad ibn Musa al-Khwarizmi' },
            { ar: 'ابن بطوطة', en: 'Ibn Battuta' },
            { ar: 'المتنبي', en: 'Al-Mutanabbi' },
            { ar: 'كليوباترا', en: 'Cleopatra' },
          ],
        },
        {
          promptAr: 'ما الأصل اللغوي العالمي لكلمة «Algebra»؟',
          promptEn: 'What Arabic scientific term evolved into "Algebra"?',
          options: [
            { ar: 'الجَبر (استعادة التوازن)', en: 'Al-Jabr (Restoration / Balancing)' },
            { ar: 'الهندسة', en: 'Handasa' },
            { ar: 'الفلك', en: 'Falak' },
            { ar: 'البوصلة', en: 'Bawsala' },
          ],
        },
        {
          promptAr: 'من هو مؤسس علم البصريات الحديث ومؤلف كتاب «المناظر»؟',
          promptEn: 'Who founded modern optics and wrote the Book of Optics?',
          options: [
            { ar: 'الحسن بن الهيثم', en: 'Ibn al-Haytham' },
            { ar: 'جابر بن حيان', en: 'Jabir ibn Hayyan' },
            { ar: 'أرسطو', en: 'Aristotle' },
            { ar: 'الأصمعي', en: 'Al-Asmai' },
          ],
        },
        {
          promptAr: 'أي وحدة تقيس شدة التيار الكهربائي في النظام الدولي؟',
          promptEn: 'Which SI unit measures electric current?',
          options: [
            { ar: 'الأمبير (Ampere)', en: 'Ampere (A)' },
            { ar: 'الفولت (Volt)', en: 'Volt (V)' },
            { ar: 'الأوم (Ohm)', en: 'Ohm (Ω)' },
            { ar: 'النيوتن (Newton)', en: 'Newton (N)' },
          ],
        },
        {
          promptAr: 'ما الجهاز الذي يقيس زاوية الانكسار أو يفرق الضوء الأبيض إلى طيف؟',
          promptEn: 'Which optical tool splits white light into a spectrum?',
          options: [
            { ar: 'المنشور الزجاجي', en: 'Glass Prism' },
            { ar: 'المكبس الهيدروليكي', en: 'Hydraulic Press' },
            { ar: 'البارومتر', en: 'Barometer' },
            { ar: 'البندول البسيط', en: 'Simple Pendulum' },
          ],
        },
        {
          promptAr: 'ماذا يعني الرقم الهيدروجيني (pH = 7) في المحاليل المائية؟',
          promptEn: 'What does pH = 7 indicate for an aqueous solution?',
          options: [
            { ar: 'محلول متعادل', en: 'Neutral solution' },
            { ar: 'حمض قوي جدًا', en: 'Strong acid' },
            { ar: 'قاعدة قوية جدًا', en: 'Strong base' },
            { ar: 'محلول غير قابل للقياس', en: 'Unmeasurable' },
          ],
        },
      ];
      const q = qBank[Math.floor(Math.random() * qBank.length)];
      // Shuffle option order so correct answer index is NOT always 0!
      const indexed = q.options.map((opt, idx) => ({ opt, isCorrect: idx === 0 }));
      for (let i = indexed.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
      }
      const correctIndex = indexed.findIndex((x) => x.isCorrect);
      duel = {
        id, attackerId, defenderId: defender.id, kind,
        prompt: {
          titleAr: 'فك شيفرة الجذور والحضارة',
          titleEn: 'Roots & Heritage Cipher',
          promptAr: q.promptAr,
          promptEn: q.promptEn,
          options: indexed.map((x) => x.opt),
        },
        expectedNumeric: correctIndex,
        createdAt: now,
      };
    } else {
      const opticsTargets = [30, 35, 40, 45, 50, 55, 60, 65];
      const waterTargets = [60, 65, 70, 75, 80, 85];
      const targetVal =
        kind === 'optics'
          ? opticsTargets[Math.floor(Math.random() * opticsTargets.length)]
          : waterTargets[Math.floor(Math.random() * waterTargets.length)];
      duel = {
        id, attackerId, defenderId: defender.id, kind,
        prompt: { titleAr: kind === 'optics' ? 'توجيه شعاع البصريات' : 'توازن نقاء المياه', titleEn: kind === 'optics' ? 'Optics Beam Angle' : 'Water Purity Target', targetValue: targetVal },
        expectedNumeric: targetVal,
        createdAt: now,
      };
    }

    this.pendingDuels.set(id, duel);
    // Send sanitized challenge WITHOUT expected solution!
    this.sendTo(attackerId, {
      type: 'duel:challenge',
      duel: { id: duel.id, defenderId: duel.defenderId, kind: duel.kind, prompt: duel.prompt },
    });
    return duel;
  }

  public gradeServerDuel(attackerId: string, duelId: string, answer: unknown): { ok: boolean; correct?: boolean; error?: string } {
    const duel = this.pendingDuels.get(duelId);
    if (!duel || duel.attackerId !== attackerId) return { ok: false, error: 'duel_not_found' };
    this.pendingDuels.delete(duelId);

    const elapsedMs = Date.now() - duel.createdAt;
    if (elapsedMs < 150) {
      this.persistence.logAntiCheat(attackerId, 'duel_instant_bot', `elapsed=${elapsedMs}ms`);
      return { ok: false, error: 'submitted_too_fast' };
    }
    if (elapsedMs > 45_000) return { ok: false, error: 'duel_expired' };

    const attacker = this.participants.get(attackerId);
    const defender = this.participants.get(duel.defenderId);
    if (!attacker || !defender) return { ok: false, error: 'participant_missing' };

    let correct = false;
    if (duel.kind === 'chemistry' && answer && typeof answer === 'object') {
      const a = answer as { baseDrops?: number; acidDrops?: number; catalyst?: number };
      const baseDrops = Number(a.baseDrops);
      const acidDrops = Number(a.acidDrops);
      const catalyst = Number(a.catalyst);
      // Strictly reject negative, non-integer, or absurd drop counts!
      if (
        Number.isInteger(baseDrops) &&
        Number.isInteger(acidDrops) &&
        Number.isInteger(catalyst) &&
        baseDrops >= 0 && baseDrops <= 12 &&
        acidDrops >= 0 && acidDrops <= 12 &&
        catalyst >= 0 && catalyst <= 10
      ) {
        const ph = Number(Math.max(1, Math.min(14, 7 + (baseDrops - acidDrops) * 0.5)).toFixed(1));
        correct =
          Math.abs(ph - Number(duel.prompt.targetPh)) <= 0.1 &&
          catalyst === Number(duel.prompt.targetCatalyst);
      }
    } else if (duel.kind === 'coding' && Array.isArray(answer)) {
      const gridSize = Number(duel.prompt.gridSize) || 5;
      let rx = Number(duel.prompt.startX) || 0;
      let ry = Number(duel.prompt.startY) || 0;
      let dir = Number(duel.prompt.startDir) || 0;
      const goalX = Number(duel.prompt.goalX);
      const goalY = Number(duel.prompt.goalY);
      const maxSteps = Number(duel.prompt.maxSteps) || 10;
      const obs = new Set(
        ((duel.prompt.obstacles as [number, number][]) || []).map(([ox, oy]) => `${ox},${oy}`),
      );
      const dirs: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
      let crashed = false;
      for (const cmd of answer.slice(0, maxSteps)) {
        if (cmd === 'L') dir = (dir + 3) % 4;
        else if (cmd === 'R') dir = (dir + 1) % 4;
        else if (cmd === 'F') {
          const [dx, dy] = dirs[dir];
          rx += dx;
          ry += dy;
          if (rx < 0 || rx >= gridSize || ry < 0 || ry >= gridSize || obs.has(`${rx},${ry}`)) {
            crashed = true;
            break;
          }
          if (rx === goalX && ry === goalY) break;
        }
      }
      correct = !crashed && rx === goalX && ry === goalY;
    } else if (duel.expectedPair && Array.isArray(answer) && answer.length === 2) {
      correct = Number(answer[0]) === duel.expectedPair[0] && Number(answer[1]) === duel.expectedPair[1];
    } else if (duel.expectedNumeric !== undefined) {
      correct = Math.abs(Number(answer) - duel.expectedNumeric) <= 0.15;
    }

    const equalized =
      attacker.ageBracket !== defender.ageBracket || Math.abs(attacker.rating - defender.rating) >= 250;
    if (correct) {
      attacker.duelsWon += 1;
      attacker.knowledgePower += 12;
      attacker.gearCount += 1;
      attacker.overchargeUntil = Date.now() + 12_000;
      this.applyDamage(defender, equalized ? 55 : 65);
      this.broadcast({ type: 'duel:resolved', duelId, winnerId: attackerId, loserId: defender.id, correct: true, equalized });
    } else {
      this.applyDamage(attacker, 18);
      this.broadcast({ type: 'duel:resolved', duelId, winnerId: defender.id, loserId: attackerId, correct: false, equalized });
    }
    this.checkMatchEnd();
    return { ok: true, correct };
  }

  public handleRevive(rescuerId: string): boolean {
    const rescuer = this.participants.get(rescuerId);
    if (!rescuer || rescuer.status !== 'alive') return false;
    const mate = Array.from(this.participants.values()).find(
      (p) => p.teamId === rescuer.teamId && p.id !== rescuerId && p.status === 'downed' && Math.hypot(p.x - rescuer.x, p.z - rescuer.z) < 6.5,
    );
    if (!mate) return false;
    mate.status = 'alive';
    mate.focus = 60;
    mate.downedTimer = 0;
    rescuer.rescues += 1;
    this.broadcast({ type: 'team:revived', rescuerId, teammateId: mate.id });
    return true;
  }

  public handleRecall(callerId: string): boolean {
    const caller = this.participants.get(callerId);
    if (!caller || caller.status !== 'alive') return false;
    const stations = RECALL_STATIONS_BY_MAP[this.mapId] ?? RECALL_STATIONS_BY_MAP.metropolis;
    const nearStation = stations.some((s) => Math.hypot(s.x - caller.x, s.z - caller.z) < 8);
    if (!nearStation) return false;
    const used = this.teamRecallsUsed.get(caller.teamId) ?? 0;
    if (used >= 2) return false;
    const mate = Array.from(this.participants.values()).find(
      (p) => p.teamId === caller.teamId && p.status === 'eliminated',
    );
    if (!mate) return false;
    this.teamRecallsUsed.set(caller.teamId, used + 1);
    mate.status = 'alive';
    mate.focus = 75;
    mate.shield = 40;
    mate.x = caller.x + 2;
    mate.z = caller.z + 2;
    caller.rescues += 1;
    this.broadcast({ type: 'team:recalled', callerId, teammateId: mate.id });
    return true;
  }

  private eliminateParticipant(target: AuthParticipant): void {
    this.handleExitVehicle(target.id, true);
    target.status = 'eliminated';
    const drop: ServerLootItem = {
      id: `drop-${target.id}-${Date.now()}`,
      x: Math.round(target.x * 10) / 10,
      z: Math.round(target.z * 10) / 10,
      itemId: 'shield-cell',
      rarity: 'epic',
      kp: Math.max(8, Math.min(20, Math.round(target.knowledgePower * 0.25))),
      openedBy: null,
    };
    this.loot.push(drop);
    this.broadcast({ type: 'loot:spawned', loot: drop, eliminatedId: target.id });
  }

  private applyDamage(target: AuthParticipant, rawAmount: number): void {
    let rem = Math.max(0, rawAmount);
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, rem);
      target.shield -= absorbed;
      rem -= absorbed;
    }
    target.focus = Math.max(0, target.focus - rem);
    if (target.focus <= 0 && target.status === 'alive') {
      const hasAliveMate = Array.from(this.participants.values()).some(
        (m) => m.teamId === target.teamId && m.id !== target.id && m.status === 'alive',
      );
      if (hasAliveMate) {
        target.status = 'downed';
        target.downedTimer = 25;
      } else {
        this.eliminateParticipant(target);
      }
    }
  }

  private findNearestRival(p: AuthParticipant, maxDist: number): AuthParticipant | undefined {
    let best: AuthParticipant | undefined;
    let bestD = maxDist;
    for (const o of this.participants.values()) {
      if (o.teamId === p.teamId || o.status !== 'alive') continue;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    }
    return best;
  }

  private tick(dt: number): void {
    if (this.phase !== 'playing') return;
    this.elapsedSeconds += dt;

    // Shrink safe knowledge zone
    if (this.elapsedSeconds > 15 && this.zone.radius > this.zone.targetRadius) {
      this.zone.shrinking = true;
      this.zone.radius = Math.max(this.zone.targetRadius, this.zone.radius - 0.55 * dt);
    }

    const now = Date.now();
    for (const p of this.participants.values()) {
      for (let i = 0; i < 4; i++) p.cooldowns[i] = Math.max(0, p.cooldowns[i] - dt);
      if (p.dodgeCooldown > 0) p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);

      // Reconnect timeout cleanup after 90s (run once per disconnected participant)
      if (!p.isBot && !p.connected && p.status !== 'eliminated' && p.disconnectedAt && now - p.disconnectedAt > 90_000) {
        this.eliminateParticipant(p);
      }

      if (p.status === 'downed') {
        p.downedTimer -= dt;
        if (p.downedTimer <= 0) this.eliminateParticipant(p);
        continue;
      }
      if (p.status !== 'alive') continue;

      // Zone focus drain outside safe circle
      const distFromZone = Math.hypot(p.x - this.zone.centerX, p.z - this.zone.centerZ);
      if (this.mode !== 'explore' && distFromZone > this.zone.radius) {
        this.applyDamage(p, this.zone.drainPerSecond * dt);
      }

      // Smart Server AI Archetypes
      if (p.isBot) this.tickBot(p, dt);
    }

    this.checkMatchEnd();
    if (this.sockets.size === 0) {
      this.checkCleanup();
    }
    if ((this.phase as string) !== 'playing') return;

    const weatherBucket = Math.floor(this.elapsedSeconds / 45);
    if (weatherBucket > 0 && weatherBucket !== this.lastWeatherBucket) {
      this.lastWeatherBucket = weatherBucket;
      const weathers: ('clear' | 'rain' | 'breeze' | 'fog')[] = ['clear', 'rain', 'breeze', 'fog'];
      this.weather = weathers[weatherBucket % weathers.length];
    }
    this.timeOfDay = Number(((0.34 + this.elapsedSeconds / 360) % 1).toFixed(4));

    // Advance driverless, non-parked, unoccupied lane vehicles & Sky-Train deterministically across the shared room
    for (const v of this.vehicles.values()) {
      if (v.driverId || v.manuallyDriven || v.passengerIds.length > 0) continue;
      const next = v.pos + v.dir * v.speed * dt;
      if (next > WORLD_HALF_SIZE - 3) v.pos = -WORLD_HALF_SIZE + 3;
      else if (next < -WORLD_HALF_SIZE + 3) v.pos = WORLD_HALF_SIZE - 3;
      else v.pos = next;
      v.x = v.axis === 'x' ? v.pos : v.laneOffset;
      v.z = v.axis === 'z' ? v.pos : v.laneOffset;
      v.heading = v.axis === 'x' ? (v.dir === 1 ? Math.PI / 2 : -Math.PI / 2) : v.dir === 1 ? 0 : Math.PI;
      if (v.passengerIds.length > 0) this.syncVehicleOccupants(v);
    }
    const tp = getTrainPose(this.elapsedSeconds);
    this.skyTrain.x = tp.x;
    this.skyTrain.z = tp.z;
    this.skyTrain.heading = tp.heading;
    if (this.skyTrain.passengerIds.length > 0) this.syncSkyTrainPassengers();

    this.snapshotAccum += dt;
    const tickInterval = this.sockets.size > 50 ? 0.3 : this.sockets.size > 16 ? 0.25 : 0.2;
    if (this.snapshotAccum >= tickInterval) {
      this.snapshotAccum = 0;
      this.broadcast({
        type: 'match:tick',
        zone: this.zone,
        weather: this.weather,
        timeOfDay: this.timeOfDay,
        vehicles: this.serializeVehicles(),
        skyTrain: this.serializeSkyTrain(),
        players: Array.from(this.participants.values()).map((p) => this.publicPlayer(p)),
      });
    }
  }

  private tickBot(bot: AuthParticipant, dt: number): void {
    bot.aiThinkTimer -= dt;
    if (bot.aiThinkTimer <= 0) {
      bot.aiThinkTimer = 1.6 + Math.random() * 1.4;
      const distZone = Math.hypot(bot.x - this.zone.centerX, bot.z - this.zone.centerZ);
      if (distZone > this.zone.radius * 0.8) {
        bot.aiGoalX = this.zone.centerX + (Math.random() - 0.5) * 14;
        bot.aiGoalZ = this.zone.centerZ + (Math.random() - 0.5) * 14;
      } else if (bot.archetype === 'scout') {
        const unopened = this.loot.find((l) => !l.openedBy);
        if (unopened) {
          bot.aiGoalX = unopened.x;
          bot.aiGoalZ = unopened.z;
        }
      } else if (bot.archetype === 'guardian') {
        const downedMate = Array.from(this.participants.values()).find((m) => m.teamId === bot.teamId && m.status === 'downed');
        if (downedMate) {
          bot.aiGoalX = downedMate.x;
          bot.aiGoalZ = downedMate.z;
        }
      } else {
        const rival = this.findNearestRival(bot, 48);
        if (rival) {
          bot.aiGoalX = rival.x + (Math.random() - 0.5) * 8;
          bot.aiGoalZ = rival.z + (Math.random() - 0.5) * 8;
        }
      }
    }

    const dx = bot.aiGoalX - bot.x;
    const dz = bot.aiGoalZ - bot.z;
    const d = Math.hypot(dx, dz);
    if (d > 1.2) {
      const speed = bot.archetype === 'scout' ? 6.2 : 4.8;
      bot.x = Math.max(-80, Math.min(80, bot.x + (dx / d) * speed * dt));
      bot.z = Math.max(-80, Math.min(80, bot.z + (dz / d) * speed * dt));
      bot.heading = Math.atan2(dx, dz);
    }

    // Opportunistic loot grab for bots
    const crate = this.loot.find((l) => !l.openedBy && Math.hypot(l.x - bot.x, l.z - bot.z) < 4);
    if (crate) {
      crate.openedBy = bot.id;
      bot.knowledgePower += crate.kp;
      bot.gearCount += 1;
    }

    // Fair tactical server bots: counter visible resonance, evade, shield, drone heal & optics flash
    const rival = this.findNearestRival(bot, 22);
    if (rival) {
      if (bot.archetype === 'scholar' || bot.archetype === 'strategist') {
        const counter: ResonanceElement = rival.resonance === 'optics' ? 'physics' : rival.resonance === 'energy' ? 'optics' : 'energy';
        bot.resonance = counter;
      }
      if (
        (bot.archetype === 'scout' || bot.archetype === 'strategist') &&
        bot.dodgeCooldown <= 0 &&
        bot.shield < 45 &&
        Math.hypot(rival.x - bot.x, rival.z - bot.z) < 14 &&
        Math.random() < dt * 0.55
      ) {
        this.handleDodge(bot.id);
      } else if (bot.focus < 45 && bot.cooldowns[3] <= 0) {
        this.handleAbilityCast(bot.id, 4);
      } else if (bot.shield < 30 && bot.cooldowns[1] <= 0) {
        this.handleAbilityCast(bot.id, 2);
      } else if (Math.hypot(rival.x - bot.x, rival.z - bot.z) < 12 && bot.cooldowns[2] <= 0 && bot.archetype === 'strategist') {
        this.handleAbilityCast(bot.id, 3);
      } else if (bot.cooldowns[0] <= 0) {
        this.handleAbilityCast(bot.id, 1, rival.id);
      }
    }
  }

  public checkMatchEnd(): void {
    if (this.phase !== 'playing' || this.mode === 'explore') return;
    const aliveTeams = new Set<number>();
    for (const p of this.participants.values()) {
      if (p.status !== 'eliminated') aliveTeams.add(p.teamId);
    }
    if (aliveTeams.size <= 1) {
      this.finalizeMatch(aliveTeams.values().next().value ?? 1);
    }
  }

  public finalizeMatch(winnerTeamId: number): AuthoritativeMatchResult {
    // Idempotency guard: NEVER double-pay match rewards or emit duplicate match:over!
    if (this.phase === 'ended' && this.lastResult) {
      return this.lastResult;
    }
    this.phase = 'ended';
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }

    const payouts: AuthoritativeMatchResult['payouts'] = [];
    for (const p of this.participants.values()) {
      const victory = p.teamId === winnerTeamId && p.status !== 'eliminated';
      const verifiedXp = Math.min(600, (victory ? 160 : 50) + p.duelsWon * 45 + p.rescues * 35 + p.countersTriggered * 12);
      const ratingDelta = victory ? 35 + p.duelsWon * 6 : Math.max(-18, -8 + p.duelsWon * 5 + p.rescues * 4);
      payouts.push({
        id: p.id,
        displayName: p.displayName,
        isBot: p.isBot,
        teamId: p.teamId,
        victory,
        placement: victory ? 1 : 2,
        duelsWon: p.duelsWon,
        rescues: p.rescues,
        countersTriggered: p.countersTriggered,
        perfectEvades: p.perfectEvades,
        verifiedXp,
        ratingDelta,
      });

      if (!p.isBot) {
        const acc = this.persistence.store.accounts[p.id];
        if (acc) {
          acc.matches += 1;
          if (victory) acc.wins += 1;
          acc.duelsWon += p.duelsWon;
          acc.rescues += p.rescues;
          acc.seasonXp += verifiedXp;
          acc.rating = Math.max(800, acc.rating + ratingDelta);
          this.persistence.appendMatchRecord({
            id: crypto.randomUUID(),
            idempotencyKey: `auth-${this.code}-${p.id}-${Date.now()}`,
            accountId: acc.id,
            roomCode: this.code,
            mode: this.mode,
            mapId: this.mapId,
            victory,
            placement: victory ? 1 : 2,
            duelsWon: p.duelsWon,
            rescues: p.rescues,
            countersTriggered: p.countersTriggered,
            verifiedXp,
            ratingDelta,
            serverAuthoritative: true,
            createdAt: Date.now(),
          });
        }
      }
    }
    this.persistence.scheduleSave();

    this.lastResult = { roomCode: this.code, winnerTeamId, payouts };
    this.broadcast({ type: 'match:over', result: this.lastResult });
    return this.lastResult;
  }

  public publicPlayer(p: AuthParticipant) {
    return {
      id: p.id,
      displayName: p.displayName,
      isBot: p.isBot,
      archetype: p.archetype,
      teamId: p.teamId,
      ready: p.ready,
      connected: p.connected,
      x: Math.round(p.x * 100) / 100,
      y: Math.round(p.y * 100) / 100,
      z: Math.round(p.z * 100) / 100,
      heading: Math.round(p.heading * 100) / 100,
      resonance: p.resonance,
      status: p.status,
      focus: Math.round(p.focus),
      maxFocus: p.maxFocus,
      shield: Math.round(p.shield),
      maxShield: p.maxShield,
      knowledgePower: Math.round(p.knowledgePower),
      duelsWon: p.duelsWon,
      rescues: p.rescues,
      perfectEvades: p.perfectEvades,
      dodgeCooldown: Number(p.dodgeCooldown.toFixed(2)),
      gearCount: p.gearCount,
      jacketColor: p.jacketColor,
      vehicleId: p.vehicleId ?? null,
      vehicleRole: p.vehicleRole ?? null,
      seatIndex: p.seatIndex ?? null,
      crouching: Boolean(p.crouching),
      lastMoveAt: p.lastMoveAt,
    };
  }

  public serializeVehicles() {
    return Array.from(this.vehicles.values()).map((v) => ({
      id: v.id,
      kind: v.kind,
      x: Math.round(v.x * 100) / 100,
      z: Math.round(v.z * 100) / 100,
      heading: Math.round(v.heading * 100) / 100,
      capacity: v.capacity,
      driverId: v.driverId,
      passengerIds: [...v.passengerIds],
    }));
  }

  public serializeSkyTrain() {
    return {
      id: this.skyTrain.id,
      x: Math.round(this.skyTrain.x * 100) / 100,
      z: Math.round(this.skyTrain.z * 100) / 100,
      heading: Math.round(this.skyTrain.heading * 100) / 100,
      capacity: this.skyTrain.capacity,
      passengerIds: [...this.skyTrain.passengerIds],
    };
  }

  public broadcastVehicleState(): void {
    this.broadcast({
      type: 'vehicle:state',
      vehicles: this.serializeVehicles(),
      skyTrain: this.serializeSkyTrain(),
    });
  }

  public serializeRoomSummary() {
    return {
      code: this.code,
      hostId: this.hostId,
      isPublic: this.isPublic,
      mode: this.mode,
      mapId: this.mapId,
      phase: this.phase,
      maxPlayers: this.maxPlayers,
      playerCount: this.participants.size,
      serverAuthoritative: true,
      players: Array.from(this.participants.values()).map((p) => this.publicPlayer(p)),
    };
  }

  public serializeFullSnapshot() {
    return {
      room: this.serializeRoomSummary(),
      elapsedSeconds: Math.round(this.elapsedSeconds),
      weather: this.weather,
      timeOfDay: this.timeOfDay,
      zone: this.zone,
      loot: this.loot,
      vehicles: this.serializeVehicles(),
      skyTrain: this.serializeSkyTrain(),
      propStates: { ...this.propStates },
      calibratedRigs: { ...this.calibratedRigs },
    };
  }

  public broadcastRoomState(): void {
    this.broadcast({ type: 'room:state', room: this.serializeRoomSummary() });
  }

  public broadcast(payload: object, excludeId?: string): void {
    const raw = JSON.stringify(payload);
    for (const [id, ws] of this.sockets.entries()) {
      if (excludeId && id === excludeId) continue;
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(raw);
      }
    }
  }

  public sendTo(id: string, payload: object): void {
    const ws = this.sockets.get(id);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  public dispose(): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    this.sockets.clear();
  }
}

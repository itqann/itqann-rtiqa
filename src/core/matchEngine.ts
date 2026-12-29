import {
  ACADEMY_BOTS,
  computeLoadoutStats,
  CONSUMABLE_DEFS,
  ExplorerAppearance,
  getCatalogItem,
  getItemUpgradeCost,
  HAIR_PALETTE,
  JACKET_PALETTE,
  MapId,
  OwnedItem,
  pickRandomLoot,
  RARITY_META,
  SKIN_PALETTE,
  WeatherKind,
  WeatherMode,
  WORLD_HALF_SIZE,
} from './catalog';
import {
  CITY_BUILDINGS,
  findSafeSpawn,
  isInWater,
  RECALL_STATIONS,
  resolveWorldCollisions,
  WORLD_NPCS,
  WORLD_RELICS,
} from '../world/cityLayout';
import {
  ChunkStreamingTelemetry,
  findActiveRegionAt,
  isSafeEducationalCoordinate,
  streamChunksAt,
} from './worldRegionsEngine';
import { soundEngine } from './audio';
import {
  findNearestBuildingStation,
  getCitizenStudyTip,
} from './livingWorldJourneyEngine';
import { DISCIPLINE_META, ScientificDiscipline } from './scientificCombatEngine';
import { evaluateFieldCraft, FieldCraftSchematic } from './engineeringLabEngine';
import {
  getTacticalMechanic,
  inferDisciplineFromTool,
  matchScientificCombo,
  TacticalMechanicSpec,
} from './combatMechanicsRegistry';
import {
  AbilityTierUpgrade,
  computeCustomToolGearCap,
  CustomToolSpec,
  EnvironmentTacticalResult,
  evaluateEnvironmentModifiers,
  evaluateSquadSynergy,
  getAbilityTierUpgrade,
  isNearBuildingCover,
  SquadSynergySummary,
} from './combatEnvironmentAndSynergy';
import { KnowledgeProgressMap } from './knowledgeTreeEngine';
import { diagnoseCombatOutcome, LossDiagnosisReport } from './dynamicAdventuresAndTutor';
import {
  evaluateWorldEventModifier,
  getWorldEventById,
} from './dynamicPhenomenaAndInventionEngine';
import {
  ActiveInventionEffect,
  getInventionDeployEffect,
} from './inWorldSimulationEngine';
import {
  AppliedBuildingSynergy,
  computeAppliedBuildingSynergy,
} from './contentExpansionRegistry';

export type MatchMode = 'solo' | 'duo' | 'squad' | 'explore' | 'survival' | 'domination' | 'discovery_race';
export type MatchPhase = 'lobby' | 'airship' | 'skydiving' | 'playing' | 'ended';
export type ExplorerStatus = 'alive' | 'downed' | 'eliminated';
export type ResonanceElement = 'physics' | 'optics' | 'energy';

export const RESONANCE_META: Record<
  ResonanceElement,
  { nameAr: string; nameEn: string; color: string; beats: ResonanceElement }
> = {
  physics: { nameAr: 'الفيزياء', nameEn: 'Physics', color: '#38bdf8', beats: 'optics' },
  optics: { nameAr: 'البصريات', nameEn: 'Optics', color: '#f59e0b', beats: 'energy' },
  energy: { nameAr: 'الطاقة', nameEn: 'Energy', color: '#10b981', beats: 'physics' },
};

export interface CombatCallout {
  id: string;
  textAr: string;
  textEn: string;
  color: string;
  ttl: number;
}

export interface AirshipState {
  active: boolean;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  progress: number; // 0..1
  duration: number;
}

export interface ExplorerState {
  id: string;
  nameAr: string;
  nameEn: string;
  teamId: number;
  isPlayer: boolean;
  status: ExplorerStatus;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  heading: number;
  focus: number;
  maxFocus: number;
  shield: number;
  maxShield: number;
  shieldCells: number;
  focusPacks: number;
  knowledgePoints: number;
  duelsWon: number;
  gearCaptured: number;
  rescues: number;
  downedTimer: number;
  rescueProgress: number;
  crouching: boolean;
  swimming: boolean;
  skydiving: boolean;
  parachuteOpen: boolean;
  carryingTeammateId: string | null;
  carriedById: string | null;
  abilityCooldowns: [number, number, number, number];
  shieldActiveTimer: number;
  perfectShieldWindow: number;
  dodgeWindow: number;
  dodgeCooldown: number;
  revealTimer: number;
  castTimer: number;
  resonance: ResonanceElement;
  backpack: OwnedItem;
  tools: OwnedItem[];
  appearance: ExplorerAppearance;
  aiTargetX: number;
  aiTargetZ: number;
  aiDecisionTimer: number;
  aiDuelCooldown: number;
  aiJumpProgress: number;
  aiStrafeDir: number;
  aiShieldCooldown: number;
  aiDroneCooldown: number;
  aiArchetype: 'strategist' | 'scout' | 'guardian' | 'scholar';
  aiGoal: 'loot' | 'zone' | 'engage' | 'revive' | 'recall' | 'treasure' | 'cover';
  inVehicleId: string | null;
}

export interface WorldLoot {
  id: string;
  x: number;
  y: number;
  z: number;
  itemId: string;
  level: number;
  kind: 'crate' | 'treasure' | 'drop' | 'consumable';
  consumableId?: 'shield-cell' | 'focus-pack';
  falling?: boolean;
  opened: boolean;
  bobPhase: number;
}

export interface ActiveBeam {
  id: string;
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  color: string;
  ttl: number;
  maxTtl: number;
}

export interface WorldPulseFX {
  id: string;
  kind: 'optics' | 'drone' | 'shield' | 'impact' | 'recall';
  x: number;
  y: number;
  z: number;
  maxRadius: number;
  color: string;
  ttl: number;
  maxTtl: number;
}

export interface ActiveFieldZone {
  id: string;
  kind: 'barrier' | 'mist' | 'bloom';
  ownerId: string;
  teamId: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  color: string;
  ttl: number;
  maxTtl: number;
}

export interface DamageNumber {
  id: string;
  x: number;
  y: number;
  z: number;
  amount: number;
  color: string;
  ttl: number;
}

export interface TeamPing {
  id: string;
  teamId: number;
  x: number;
  y: number;
  z: number;
  kind: 'marker' | 'pin' | 'danger' | 'loot';
  labelAr: string;
  labelEn: string;
  ttl: number;
}

export interface ZoneState {
  phase: number;
  centerX: number;
  centerZ: number;
  radius: number;
  targetCenterX: number;
  targetCenterZ: number;
  targetRadius: number;
  phaseTimer: number;
  shrinking: boolean;
  drainPerSecond: number;
}

export interface WorldEventBanner {
  id: string;
  kind: 'treasure' | 'surge' | 'zone' | 'duel' | 'rescue' | 'info' | 'recall';
  textAr: string;
  textEn: string;
  ttl: number;
}

export interface MatchSummary {
  victory: boolean;
  placement: number;
  totalTeams: number;
  duelsWon: number;
  gearCaptured: number;
  rescues: number;
  countersTriggered: number;
  deflects: number;
  knowledgePoints: number;
  xpEarned: number;
  coinsEarned: number;
  gemsEarned: number;
  distanceMeters: number;
}

export type NearbyInteract =
  | { kind: 'loot'; id: string; labelAr: string; labelEn: string }
  | { kind: 'duel'; id: string; labelAr: string; labelEn: string }
  | { kind: 'rescue'; id: string; labelAr: string; labelEn: string }
  | { kind: 'recall'; id: string; labelAr: string; labelEn: string }
  | { kind: 'share'; id: string; labelAr: string; labelEn: string }
  | { kind: 'relic'; id: string; labelAr: string; labelEn: string }
  | { kind: 'npc'; id: string; labelAr: string; labelEn: string }
  | { kind: 'home'; id: string; labelAr: string; labelEn: string }
  | { kind: 'building'; id: string; labelAr: string; labelEn: string }
  | null;

export interface MatchSnapshot {
  mode: MatchMode;
  mapId: MapId;
  phase: MatchPhase;
  regionId: string;
  regionNameAr: string;
  regionNameEn: string;
  elapsedSeconds: number;
  aliveCount: number;
  aliveTeams: number;
  totalParticipants: number;
  totalTeams: number;
  player: ExplorerState;
  explorers: ExplorerState[];
  loot: WorldLoot[];
  zone: ZoneState;
  airship: AirshipState;
  weather: WeatherKind;
  weatherMode: WeatherMode;
  landingPin: { x: number; z: number } | null;
  teamPings: TeamPing[];
  teamRecallsUsed: number;
  maxTeamRecalls: number;
  hasEliminatedTeammate: boolean;
  coinsInMatch: number;
  events: WorldEventBanner[];
  xpMultiplier: number;
  summary: MatchSummary | null;
  pendingDuelRivalId: string | null;
  nearbyInteract: NearbyInteract;
  nearbyVehicleId: string | null;
  combatCallout: CombatCallout | null;
  nearestRival: {
    id: string;
    nameAr: string;
    nameEn: string;
    distance: number;
    focus: number;
    maxFocus: number;
    shield: number;
    resonance: ResonanceElement;
  } | null;
  countersTriggered: number;
  deflects: number;
  innovationGauge: number;
  overchargeTimer: number;
  labCooldown: number;
  canCraftItemId: string | null;
  activeToolIndex: number;
  activeDiscipline: ScientificDiscipline;
  tacticalMechanic: TacticalMechanicSpec;
  activeFieldZones: ActiveFieldZone[];
  activeComboBanner: CombatCallout | null;
  sparringActive: boolean;
  environmentInfo: EnvironmentTacticalResult;
  squadSynergy: SquadSynergySummary;
  abilityTier: AbilityTierUpgrade;
  lastCombatReport: LossDiagnosisReport | null;
  isSafeZone: boolean;
  worldSeed: number;
  chunkTelemetry: ChunkStreamingTelemetry;
  appliedSynergy: AppliedBuildingSynergy;
}

export const MAX_TEAM_RECALLS = 2;
export const AIRSHIP_HEIGHT = 48;

let uidCounter = 1;
function nextUid(prefix: string): string {
  return `${prefix}-${uidCounter++}`;
}

function playSfx(fn: () => void): void {
  if (typeof window !== 'undefined') {
    fn();
  }
}

function randomBotAppearance(seed: number): ExplorerAppearance {
  const headChoices: ExplorerAppearance['headwear'][] = ['none', 'cap', 'beret', 'helmet', 'visor'];
  const eyeChoices: ExplorerAppearance['eyewear'][] = ['none', 'glasses', 'goggles', 'tech-visor'];
  return {
    skinColor: SKIN_PALETTE[seed % SKIN_PALETTE.length],
    hairColor: HAIR_PALETTE[(seed * 3) % HAIR_PALETTE.length],
    jacketColor: JACKET_PALETTE[(seed * 2 + 1) % JACKET_PALETTE.length],
    pantsColor: '#25323f',
    headwear: headChoices[seed % headChoices.length],
    eyewear: eyeChoices[(seed + 1) % eyeChoices.length],
  };
}

export class MatchEngine {
  public mode: MatchMode = 'solo';
  public mapId: MapId = 'metropolis';
  public phase: MatchPhase = 'lobby';
  public explorers: ExplorerState[] = [];
  public loot: WorldLoot[] = [];
  public zone!: ZoneState;
  public airship!: AirshipState;
  public weather: WeatherKind = 'clear';
  public weatherMode: WeatherMode = 'auto';
  public landingPin: { x: number; z: number } | null = null;
  public teamPings: TeamPing[] = [];
  public activeBeams: ActiveBeam[] = [];
  public pulseFx: WorldPulseFX[] = [];
  public activeFieldZones: ActiveFieldZone[] = [];
  public damageNumbers: DamageNumber[] = [];
  public teamRecallsUsed: Record<number, number> = {};
  public events: WorldEventBanner[] = [];
  public elapsedSeconds = 0;
  public coinsInMatch = 45;
  public xpMultiplier = 1;
  public summary: MatchSummary | null = null;
  public distanceTraveled = 0;
  public countersTriggered = 0;
  public deflects = 0;
  public innovationGauge = 0;
  public overchargeTimer = 0;
  public labCooldown = 0;
  public combatCallout: CombatCallout | null = null;
  public activeToolIndex = 0;
  public activeDiscipline: ScientificDiscipline = 'language_logic';
  public lastComboDiscipline: ScientificDiscipline | null = null;
  public comboWindowTimer = 0;
  public speedBoostTimer = 0;
  public activeComboBanner: CombatCallout | null = null;
  public sparringBotId: string | null = null;
  public knowledgeProgress: KnowledgeProgressMap = {};
  public activeCustomTool: CustomToolSpec | null = null;
  public lastCombatReport: LossDiagnosisReport | null = null;

  private eventTimer = 20;
  private weatherTimer = 42;
  private surgeTimer = 0;
  private aiBattleTimer = 6.5;
  private playerDuelCooldown = 0;
  public discoveredRelicIds = new Set<string>();
  public completedQuestIds = new Set<string>();
  public calibratedRigIds = new Set<string>();
  public appliedSynergy: AppliedBuildingSynergy = computeAppliedBuildingSynergy([]);
  public worldSeed = 104729;
  public onCombatEvent?: (ev: {
    kind: 'hit' | 'counter' | 'deflect' | 'evade' | 'ko' | 'rig';
    x: number;
    y: number;
    z: number;
    color: string;
  }) => void;
  private exploreRespawnTimers = new Map<string, number>();
  private onMatchEndCallback?: (summary: MatchSummary) => void;
  private onLootPickedCallback?: (itemId: string) => void;
  private onServerLootPickupCallback?: (lootId: string) => void;

  public setOnServerLootPickup(cb: (lootId: string) => void): void {
    this.onServerLootPickupCallback = cb;
  }

  constructor(
    initialAppearance: ExplorerAppearance,
    callbacks?: {
      onMatchEnd?: (summary: MatchSummary) => void;
      onLootPicked?: (itemId: string) => void;
    },
  ) {
    this.onMatchEndCallback = callbacks?.onMatchEnd;
    this.onLootPickedCallback = callbacks?.onLootPicked;
    this.setupMatch('solo', initialAppearance, 'lobby', 'metropolis');
  }

  public syncHomeProgress(relics: readonly string[], quests: readonly string[]): void {
    this.discoveredRelicIds = new Set(relics);
    this.completedQuestIds = new Set(quests);
  }

  public teleportPlayerToHome(): void {
    const p = this.getPlayer();
    if (!p) return;
    p.inVehicleId = null;
    p.skydiving = false;
    p.parachuteOpen = false;
    p.x = -36;
    p.y = 0;
    p.z = 48;
    p.heading = 0;
    this.pushEvent(
      'info',
      'وصلت إلى باحة منزلك! ادخل لتفقد كؤوسك وأثاثك أو تعديل غرفتك.',
      'Arrived at your Explorer Home! Step inside or press [E] to customize your room.',
      4.5,
    );
  }

  public getPlayer(): ExplorerState {
    return this.explorers.find((e) => e.isPlayer) ?? this.explorers[0];
  }

  public setWeatherMode(mode: WeatherMode): void {
    this.weatherMode = mode;
    if (mode !== 'auto') {
      this.weather = mode;
    }
  }

  public syncServerWeather(weather: WeatherKind): void {
    this.weather = weather;
  }

  public applyNpcSharedBuff(shield: number, focus: number): void {
    const p = this.getPlayer();
    if (!p || p.status !== 'alive') return;
    p.shield = Math.max(p.shield, Math.min(p.maxShield, shield));
    p.focus = Math.max(p.focus, Math.min(p.maxFocus, focus));
  }

  public setMapId(mapId: MapId): void {
    this.mapId = mapId;
    if (mapId === 'island' && this.weatherMode === 'auto') {
      this.weather = 'breeze';
    }
  }

  public setupMatch(
    mode: MatchMode,
    playerAppearance: ExplorerAppearance,
    phase: MatchPhase = 'airship',
    mapId: MapId = this.mapId,
    options?: { spawnAtHome?: boolean },
  ): void {
    this.mode = mode;
    this.mapId = mapId;
    this.phase = phase;
    this.elapsedSeconds = 0;
    this.coinsInMatch = 50;
    this.xpMultiplier = 1;
    this.summary = null;
    this.distanceTraveled = 0;
    this.countersTriggered = 0;
    this.deflects = 0;
    this.innovationGauge = 0;
    this.overchargeTimer = 0;
    this.labCooldown = 0;
    this.combatCallout = null;
    this.eventTimer = 18;
    this.weatherTimer = 38;
    this.surgeTimer = 0;
    this.aiBattleTimer = 6.5;
    this.playerDuelCooldown = 0;
    this.events = [];
    this.activeBeams = [];
    this.pulseFx = [];
    this.activeFieldZones = [];
    this.damageNumbers = [];
    this.teamPings = [];
    this.teamRecallsUsed = {};
    this.landingPin = null;
    this.activeToolIndex = 0;
    this.activeDiscipline = 'language_logic';
    this.lastComboDiscipline = null;
    this.comboWindowTimer = 0;
    this.speedBoostTimer = 0;
    this.activeComboBanner = null;
    this.sparringBotId = null;
    this.exploreRespawnTimers.clear();
    this.worldSeed = Math.floor(Math.random() * 900000) + 10000;

    if (this.weatherMode !== 'auto') {
      this.weather = this.weatherMode;
    } else {
      this.weather = mapId === 'island' ? 'breeze' : 'clear';
    }

    // Randomize futuristic Skyship flight path across the map
    const entryAngle = Math.random() * Math.PI * 2;
    const dist = WORLD_HALF_SIZE + 8;
    const sx = Math.cos(entryAngle) * dist * 0.85;
    const sz = Math.sin(entryAngle) * dist * 0.85;
    const ex = -sx;
    const ez = -sz;
    this.airship = {
      active: phase === 'airship',
      startX: sx,
      startZ: sz,
      endX: ex,
      endZ: ez,
      x: sx,
      y: AIRSHIP_HEIGHT,
      z: sz,
      heading: Math.atan2(ex - sx, ez - sz),
      progress: 0,
      duration: 24,
    };

    const totalParticipants = mode === 'explore' ? 8 : 16;
    const teamSize = mode === 'duo' ? 2 : mode === 'squad' || mode === 'domination' ? 4 : 1;
    const exploreFrontierAnchors: readonly [number, number][] = [
      [46, -42],  // Tech & Coding City
      [86, 4],    // Math & Geometry Valley
      [-82, 22],  // Biology & Nature Sanctuary
      [66, 62],   // Heritage & Civilizations Oasis
      [22, -74],  // Astronomy & Space Ridge
      [78, -68],  // Northern Frontier Trail
      [-86, -4],  // West Harbor Approach
    ];

    this.explorers = [];
    for (let i = 0; i < totalParticipants; i++) {
      const isPlayer = i === 0;
      const teamId = mode === 'explore' ? (isPlayer ? 0 : i) : Math.floor(i / teamSize);
      const isAirborne = phase === 'airship';
      const angle = (i / totalParticipants) * Math.PI * 2 + 0.35;
      const ringRadius = isPlayer ? 24 : 30 + (i % 3) * 14;
      const frontierSpot = exploreFrontierAnchors[(i - 1 + exploreFrontierAnchors.length) % exploreFrontierAnchors.length];
      const groundSpawn = isPlayer
        ? options?.spawnAtHome
          ? { x: -36, z: 46.5 }
          : findSafeSpawn(mode === 'explore' ? -10 : 0, mode === 'explore' ? 32 : 29, WORLD_HALF_SIZE)
        : mode === 'explore'
          ? findSafeSpawn(frontierSpot[0], frontierSpot[1], WORLD_HALF_SIZE - 4)
          : findSafeSpawn(Math.cos(angle) * ringRadius, Math.sin(angle) * ringRadius, WORLD_HALF_SIZE);

      const botMeta = ACADEMY_BOTS[(i - 1 + ACADEMY_BOTS.length) % ACADEMY_BOTS.length];
      const starterBackpack: OwnedItem = { uid: nextUid('bp'), itemId: 'school-bag', level: 1 };
      const starterTools: OwnedItem[] = [
        { uid: nextUid('it'), itemId: 'pencil', level: 1 },
        { uid: nextUid('it'), itemId: 'notebook', level: 1 },
      ];
      if (!isPlayer && i % 4 === 0) {
        starterTools.push({ uid: nextUid('it'), itemId: 'magnifier', level: 1 });
      }
      const stats = computeLoadoutStats(starterBackpack, starterTools);

      const aiJump =
        teamId === 0
          ? 0.42 + (i % 4) * 0.04
          : 0.14 + Math.random() * 0.72;

      const resonanceChoices: ResonanceElement[] = ['physics', 'optics', 'energy'];
      this.explorers.push({
        id: isPlayer ? 'player' : `bot-${i}`,
        nameAr: isPlayer ? 'أنت — مستكشف رتقاء' : botMeta.nameAr,
        nameEn: isPlayer ? 'You · Rtiqa Explorer' : botMeta.nameEn,
        teamId,
        isPlayer,
        status: 'alive',
        x: isAirborne ? sx : groundSpawn.x,
        y: isAirborne ? AIRSHIP_HEIGHT - 2 : 0,
        z: isAirborne ? sz : groundSpawn.z,
        vx: 0,
        vy: 0,
        vz: 0,
        heading: isPlayer ? (options?.spawnAtHome ? 0 : Math.PI) : Math.atan2(-groundSpawn.x, -groundSpawn.z),
        focus: 100 + stats.focusBonus,
        maxFocus: 100 + stats.focusBonus,
        shield: 50,
        maxShield: 100,
        shieldCells: 1,
        focusPacks: 1,
        knowledgePoints: 0,
        duelsWon: 0,
        gearCaptured: 0,
        rescues: 0,
        downedTimer: 26,
        rescueProgress: 0,
        crouching: false,
        swimming: false,
        skydiving: false,
        parachuteOpen: false,
        carryingTeammateId: null,
        carriedById: null,
        abilityCooldowns: [0, 0, 0, 0],
        shieldActiveTimer: 0,
        perfectShieldWindow: 0,
        dodgeWindow: 0,
        dodgeCooldown: 0,
        revealTimer: 0,
        castTimer: 0,
        resonance: isPlayer ? 'physics' : resonanceChoices[(i + 1) % resonanceChoices.length],
        backpack: starterBackpack,
        tools: starterTools,
        appearance: isPlayer ? { ...playerAppearance } : randomBotAppearance(i * 7 + 3),
        aiTargetX: groundSpawn.x,
        aiTargetZ: groundSpawn.z,
        aiDecisionTimer: 0.4 + Math.random() * 1.4,
        aiDuelCooldown: 3 + Math.random() * 4,
        aiJumpProgress: aiJump,
        aiStrafeDir: i % 2 === 0 ? 1 : -1,
        aiShieldCooldown: 2 + Math.random() * 3,
        aiDroneCooldown: 4 + Math.random() * 4,
        aiArchetype: (['strategist', 'scout', 'guardian', 'scholar'] as const)[i % 4],
        aiGoal: 'loot',
        inVehicleId: null,
      });
    }

    // Spawn rich loot crates across city, building interiors, AND rooftops!
    this.loot = [];
    const fixedLootSpots: [number, number, number, number][] = [
      // Ground plaza & districts [x, z, y, bias]
      [6, 26, 0, 0.3],
      [-7, 25, 0, 0.45],
      [0, 18, 0, 0.2],
      [-10, 4, 0, 0.4],
      [10, 4, 0, 0.4],
      [0, -18, 0, 0.55],
      [24, 0, 0, 0.35],
      [-24, 0, 0, 0.35],
      [-32, -20, 0, 0.45],
      [-48, -32, 0, 0.65],
      [-42, -14, 0, 0.3],
      [32, -18, 0, 0.55],
      [48, -36, 0, 0.7],
      [34, -36, 0, 0.45],
      [10, -52, 0, 0.75],
      [-10, -52, 0, 0.75],
      [36, 28, 0, 0.5],
      [54, 28, 0, 0.6],
      [52, 42, 0, 0.4],
      [-30, 32, 0, 0.35],
      [-42, 40, 0, 0.4],
      [-20, 40, 0, 0.3],
      [18, 38, 0, 0.3],
      [-58, 12, 0, 0.55],
      [60, 10, 0, 0.55],
      [28, 60, 0, 0.45],
      [-28, 60, 0, 0.45],
      [0, 56, 0, 0.65],
      // Outer frontier loot crates across clinic, farm, factory & quantum ridge
      [-74, -18, 0, 0.65],
      [90, -14, 0, 0.68],
      [-92, 24, 0, 0.72],
      [84, -76, 0, 0.85],
      [84, 24, 0, 0.6],
      [-72, 74, 0, 0.55],
    ];

    for (const [lx, lz, ly, bias] of fixedLootSpots) {
      const safe = ly > 0 ? { x: lx, z: lz } : findSafeSpawn(lx, lz, WORLD_HALF_SIZE - 4);
      const item = pickRandomLoot(bias);
      this.loot.push({
        id: nextUid('crate'),
        x: safe.x,
        y: ly,
        z: safe.z,
        itemId: item.id,
        level: bias >= 0.7 ? 2 : 1,
        kind: 'crate',
        opened: false,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }

    // Add interior loot & rooftop high-tier loot inside every enterable civic/scientific building!
    for (const b of CITY_BUILDINGS) {
      if (!b.enterable || b.kind === 'home') continue;
      // Interior loot (placed near side wall so doorway & center teaching console remain unobstructed)
      const intItem = pickRandomLoot(0.55);
      this.loot.push({
        id: nextUid('int-loot'),
        x: b.x - Math.min(4.8, b.halfW - 1.4),
        y: 0,
        z: b.z - 1.2,
        itemId: intItem.id,
        level: 1,
        kind: 'crate',
        opened: false,
        bobPhase: Math.random() * Math.PI * 2,
      });
      // Interior consumable cell (placed neatly beside east wall shelf)
      this.loot.push({
        id: nextUid('int-cell'),
        x: b.x + Math.min(4.8, b.halfW - 1.2),
        y: 0,
        z: b.z + 2.4,
        itemId: 'shield-cell',
        consumableId: Math.random() < 0.55 ? 'shield-cell' : 'focus-pack',
        level: 1,
        kind: 'consumable',
        opened: false,
        bobPhase: Math.random() * Math.PI * 2,
      });
      // Rooftop high-tier reward!
      const roofItem = pickRandomLoot(0.8);
      this.loot.push({
        id: nextUid('roof-loot'),
        x: b.x,
        y: b.height,
        z: b.z,
        itemId: roofItem.id,
        level: 2,
        kind: 'crate',
        opened: false,
        bobPhase: Math.random() * Math.PI * 2,
      });
      // Optional 2nd-story interior balcony high-tier reward!
      if (b.floor2) {
        const f2Item = pickRandomLoot(0.74);
        this.loot.push({
          id: nextUid('f2-loot'),
          x: b.x + (b.floor2.deckMinX + b.floor2.deckMaxX) * 0.5 + 1.4,
          y: b.floor2.y,
          z: b.z + (b.floor2.deckMinZ + b.floor2.deckMaxZ) * 0.5,
          itemId: f2Item.id,
          level: 2,
          kind: 'crate',
          opened: false,
          bobPhase: Math.random() * Math.PI * 2,
        });
      }
    }

    // Guaranteed backpacks
    const guaranteedBpSpots: [number, number, string][] = [
      [12, 22, 'adventurer-pack'],
      [-12, -2, 'scientist-pack'],
      [38, -14, 'engineer-pack'],
      [0, -6, 'explorer-pack'], // inside Academy main hall!
    ];
    for (const [bx, bz, bpId] of guaranteedBpSpots) {
      const inside = bx === 0 && bz === -6;
      const safe = inside ? { x: bx, z: bz } : findSafeSpawn(bx, bz, WORLD_HALF_SIZE - 4);
      this.loot.push({
        id: nextUid('bpdrop'),
        x: safe.x,
        y: 0,
        z: safe.z,
        itemId: bpId,
        level: 1,
        kind: 'crate',
        opened: false,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }

    // Consumable packs around districts
    const cellSpots: [number, number, 'shield-cell' | 'focus-pack'][] = [
      [3, 28, 'shield-cell'],
      [-4, 29, 'focus-pack'],
      [-26, 28, 'shield-cell'],
      [26, 28, 'focus-pack'],
      [0, 6, 'shield-cell'],
      [-32, -16, 'focus-pack'],
      [30, -24, 'shield-cell'],
      [-74, -20, 'focus-pack'],
      [92, 6, 'shield-cell'],
      [-94, 42, 'shield-cell'],
      [84, -74, 'focus-pack'],
    ];
    for (const [cx, cz, cid] of cellSpots) {
      const safe = findSafeSpawn(cx, cz, WORLD_HALF_SIZE - 4);
      this.loot.push({
        id: nextUid('cell'),
        x: safe.x,
        y: 0,
        z: safe.z,
        itemId: cid,
        consumableId: cid,
        level: 1,
        kind: 'consumable',
        opened: false,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }

    const targetShiftX = (Math.random() - 0.5) * 44;
    const targetShiftZ = (Math.random() - 0.5) * 36 - 4;
    this.zone = {
      phase: 1,
      centerX: 0,
      centerZ: 0,
      radius: mode === 'explore' ? 135 : 112,
      targetCenterX: targetShiftX,
      targetCenterZ: targetShiftZ,
      targetRadius: mode === 'explore' ? 135 : 64,
      phaseTimer: 34,
      shrinking: false,
      drainPerSecond: 3.5,
    };

    if (phase === 'airship') {
      this.pushEvent(
        'info',
        'الطائرة المعرفية في الأجواء! افتح الخريطة (M) وحدد موقعك ثم اضغط قفز (Space).',
        'Rtiqa Skyship airborne! Open Map (M) to mark your spot, then Jump (Space).',
        7,
      );
    } else if (phase === 'playing') {
      this.pushEvent(
        'info',
        mode === 'explore'
          ? 'انطلق في استكشاف عالم رتقاء ودخول المباني والسباحة وجمع الكنوز!'
          : 'بدأت المباراة! استخدم قدراتك العلمية (1-4) واستكشف المباني والأسطح.',
        mode === 'explore'
          ? 'Explore buildings, swim, drive boats, and discover rare treasures!'
          : 'Match started! Use scientific abilities (1–4) and loot interiors & roofs.',
        6.5,
      );
    }
  }

  public jumpFromAirship(): boolean {
    if (this.phase !== 'airship') return false;
    const p = this.getPlayer();
    if (!p) return false;
    p.x = this.airship.x;
    p.y = this.airship.y - 2.5;
    p.z = this.airship.z;
    p.vy = -8;
    p.skydiving = true;
    p.parachuteOpen = false;
    p.heading = this.airship.heading;
    this.phase = 'skydiving';
    playSfx(() => soundEngine.playDrop());

    // Bring AI squadmates along when jumping!
    for (const m of this.explorers) {
      if (!m.isPlayer && m.teamId === p.teamId && !m.skydiving && m.y >= AIRSHIP_HEIGHT - 3) {
        m.x = this.airship.x + (Math.random() - 0.5) * 4;
        m.y = this.airship.y - 3;
        m.z = this.airship.z + (Math.random() - 0.5) * 4;
        m.skydiving = true;
        m.parachuteOpen = false;
        const target = this.landingPin ?? { x: this.airship.x * 0.5, z: this.airship.z * 0.5 };
        m.aiTargetX = target.x + (Math.random() - 0.5) * 10;
        m.aiTargetZ = target.z + (Math.random() - 0.5) * 10;
      }
    }

    this.pushEvent(
      'info',
      'سقوط حر! وجّه مسارك بـ WASD واضغط (Space) لفتح المظلة.',
      'Freefall! Steer with WASD and press (Space) to deploy parachute.',
      5.5,
    );
    return true;
  }

  public deployParachute(): boolean {
    const p = this.getPlayer();
    if (!p || !p.skydiving || p.parachuteOpen) return false;
    p.parachuteOpen = true;
    p.vy = -4.5;
    playSfx(() => soundEngine.playPulse());
    return true;
  }

  public setLandingPin(x: number, z: number): void {
    const clampedX = Math.max(-WORLD_HALF_SIZE + 6, Math.min(WORLD_HALF_SIZE - 6, x));
    const clampedZ = Math.max(-WORLD_HALF_SIZE + 6, Math.min(WORLD_HALF_SIZE - 6, z));
    this.landingPin = { x: clampedX, z: clampedZ };
    this.placeTeamPing(clampedX, clampedZ, 'pin', 'موقع الهبوط', 'Drop Pin');
  }

  public placeTeamPing(
    x: number,
    z: number,
    kind: TeamPing['kind'] = 'marker',
    labelAr = 'إشارة الفريق',
    labelEn = 'Team Ping',
  ): void {
    const p = this.getPlayer();
    if (!p) return;
    // Keep at most 2 pings from player team
    this.teamPings = this.teamPings.filter((pg) => pg.teamId !== p.teamId || pg.kind !== kind);
    this.teamPings.push({
      id: nextUid('ping'),
      teamId: p.teamId,
      x: Math.max(-WORLD_HALF_SIZE + 3, Math.min(WORLD_HALF_SIZE - 3, x)),
      y: 0,
      z: Math.max(-WORLD_HALF_SIZE + 3, Math.min(WORLD_HALF_SIZE - 3, z)),
      kind,
      labelAr,
      labelEn,
      ttl: 20,
    });
    playSfx(() => soundEngine.playPing());
  }

  public pushEvent(
    kind: WorldEventBanner['kind'],
    textAr: string,
    textEn: string,
    ttl = 5.5,
  ): void {
    this.events.unshift({ id: nextUid('ev'), kind, textAr, textEn, ttl });
    if (this.events.length > 4) this.events.length = 4;
  }

  public updatePlayerAppearance(appearance: ExplorerAppearance): void {
    const p = this.getPlayer();
    if (p) p.appearance = { ...appearance };
  }

  public getExplorerStats(explorer: ExplorerState) {
    return computeLoadoutStats(explorer.backpack, explorer.tools);
  }

  public getPlayerSpeedMultiplier(): number {
    const p = this.getPlayer();
    const stats = this.getExplorerStats(p);
    let mult = 1 + stats.speed / 100 + this.appliedSynergy.speedBonusRatio;
    if (p.crouching) mult *= 0.6;
    if (p.swimming) mult *= 0.68;
    if (p.carryingTeammateId) mult *= 0.8;
    if (this.overchargeTimer > 0) mult *= 1.14;
    if (this.speedBoostTimer > 0) mult *= 1.22;
    return mult;
  }

  public syncCalibratedRigs(rigIds: readonly string[]): AppliedBuildingSynergy {
    this.calibratedRigIds = new Set(rigIds);
    this.appliedSynergy = computeAppliedBuildingSynergy(Array.from(this.calibratedRigIds));
    return this.appliedSynergy;
  }

  public triggerPlayerDodge(): boolean {
    const p = this.getPlayer();
    if (!p || p.status !== 'alive' || this.phase !== 'playing' || p.skydiving) return false;
    if (p.dodgeCooldown > 0) return false;
    p.dodgeWindow = 0.36;
    p.dodgeCooldown = 1.35;
    this.speedBoostTimer = Math.max(this.speedBoostTimer, 0.38);
    playSfx(() => soundEngine.playDodge());
    return true;
  }

  public setPlayerTransform(
    x: number,
    y: number,
    z: number,
    heading: number,
    movedDist: number,
    crouching: boolean,
  ): void {
    const p = this.getPlayer();
    if (!p || p.status !== 'alive') return;
    p.vx = (x - p.x) * 30;
    p.vz = (z - p.z) * 30;
    p.x = x;
    p.y = y;
    p.z = z;
    p.heading = heading;
    p.crouching = crouching;
    p.swimming = !p.skydiving && y <= 0.35 && isInWater(x, z) && !p.inVehicleId;
    this.distanceTraveled += movedDist;

    // Keep carried teammate riding above player's shoulder!
    if (p.carryingTeammateId) {
      const mate = this.explorers.find((e) => e.id === p.carryingTeammateId);
      if (mate && mate.status === 'downed') {
        mate.x = p.x;
        mate.y = p.y + 1.45;
        mate.z = p.z;
        mate.heading = p.heading;
      } else {
        p.carryingTeammateId = null;
      }
    }

    // Touchdown check after skydiving
    if (p.skydiving && p.y <= 0.15) {
      p.skydiving = false;
      p.parachuteOpen = false;
      p.y = 0;
      p.vy = 0;
      if (this.phase === 'skydiving') {
        this.phase = 'playing';
        this.pushEvent(
          'info',
          'هبوط آمن! ابدأ جمع الحقائب والأدوات واستخدم قدراتك العلمية (1-4).',
          'Safe touchdown! Gather gear and use scientific abilities (1–4).',
          5.5,
        );
      }
    }
  }

  /**
   * Real-time in-world scientific combat (zero weapons, zero violence!)
   * 1: Logic Beam / Physics Pulse
   * 2: Knowledge Shield Dome
   * 3: Optics Flash Ring (reveal + knockback)
   * 4: Companion Drone Overdrive (Focus & Shield restore)
   */
  public fireAbility(slot: 1 | 2 | 3 | 4): boolean {
    const p = this.getPlayer();
    if (!p || p.status !== 'alive' || this.phase !== 'playing' || p.skydiving) return false;
    const idx = slot - 1;
    if (p.abilityCooldowns[idx] > 0) return false;

    const stats = this.getExplorerStats(p);

    if (slot === 1) {
      // Data-Driven Diverse Tactical Mechanics across 8 scientific disciplines + Environment + Tree Tier + Squad Synergy
      const spec = getTacticalMechanic(this.activeDiscipline);
      const discMeta = DISCIPLINE_META[this.activeDiscipline];
      const tierUpgrade = getAbilityTierUpgrade(this.activeDiscipline, this.knowledgeProgress);
      const envMods = evaluateEnvironmentModifiers({
        x: p.x,
        z: p.z,
        y: p.y,
        weather: this.weather,
        discipline: this.activeDiscipline,
      });
      const squadDisciplines = this.explorers
        .filter((e) => e.teamId === p.teamId && e.status === 'alive')
        .map((e, idx) => (idx === 0 ? this.activeDiscipline : inferDisciplineFromTool(e.tools[0]?.itemId ?? 'pencil')));
      const synergy = evaluateSquadSynergy(squadDisciplines);
      const customGearCap = computeCustomToolGearCap(0.08, this.activeCustomTool ?? undefined);

      p.abilityCooldowns[0] = Math.max(
        0.9,
        (spec.baseCooldownSec - tierUpgrade.cooldownTrim) * (this.overchargeTimer > 0 ? 0.72 : 1),
      );
      p.castTimer = 0.35;

      // Cross-discipline synergy combo evaluation
      const combo =
        this.comboWindowTimer > 0 ? matchScientificCombo(this.lastComboDiscipline, this.activeDiscipline) : null;
      let comboDmgRatio = 0;
      if (combo) {
        comboDmgRatio = combo.damageBonusRatio;
        p.shield = Math.min(p.maxShield, p.shield + combo.shieldBonus);
        p.focus = Math.min(p.maxFocus, p.focus + combo.focusBonus);
        this.speedBoostTimer = Math.max(this.speedBoostTimer, combo.speedBoostSec);
        this.addInnovation(24);
        p.knowledgePoints += 35;
        this.activeComboBanner = {
          id: nextUid('combo'),
          textAr: `تآزر علمي: ${combo.nameAr}!`,
          textEn: `Synergy: ${combo.nameEn}!`,
          color: '#fbbf24',
          ttl: 2.6,
        };
        this.setCallout(combo.nameAr, combo.nameEn, '#fbbf24');
        this.lastComboDiscipline = null;
        this.comboWindowTimer = 0;
      } else {
        this.lastComboDiscipline = this.activeDiscipline;
        this.comboWindowTimer = 5.5;
      }

      const eventMod = evaluateWorldEventModifier(
        getWorldEventById(this._activeWorldEventId),
        this.activeDiscipline,
      );
      const range = spec.rangeMeters * envMods.rangeMultiplier * eventMod.rangeMult;
      let target: ExplorerState | null = null;
      let bestScore = Infinity;
      const fwdX = Math.sin(p.heading);
      const fwdZ = Math.cos(p.heading);
      const coneDot = spec.mechanic === 'prism_pierce' ? 0.35 : 0.18;
      for (const e of this.explorers) {
        if (e.isPlayer || e.teamId === p.teamId || e.status !== 'alive' || e.skydiving) continue;
        const dx = e.x - p.x;
        const dz = e.z - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist > range) continue;
        const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.1, dist);
        const anglePenalty = dot > coneDot ? 0 : 12;
        const score = dist + anglePenalty;
        if (score < bestScore) {
          bestScore = score;
          target = e;
        }
      }

      const activeElement = this.getActiveResonance(p);
      const isCounter = target !== null && RESONANCE_META[activeElement].beats === target.resonance;
      const overchargeMult = this.overchargeTimer > 0 ? 1.45 : 1.0;
      const speedScalar =
        spec.mechanic === 'kinetic_surge' ? 1 + Math.min(0.45, Math.hypot(p.vx, p.vz) * 0.045) : 1;
      const baseDmg =
        (18 + stats.knowledgePower * 0.45) *
        overchargeMult *
        speedScalar *
        envMods.powerMultiplier *
        eventMod.powerMult *
        tierUpgrade.powerBonus *
        (1 + this.appliedSynergy.powerBonusRatio) *
        (1 + synergy.synergyBonusRatio) *
        (1 + customGearCap * 0.5) *
        (1 + comboDmgRatio);
      const finalDmg = Math.round(isCounter ? baseDmg * 1.55 : baseDmg);

      // 1) Deployable Vector Barrier Dome (Math & Geometry)
      if (spec.mechanic === 'vector_barrier') {
        const bx = p.x + fwdX * 3.0;
        const bz = p.z + fwdZ * 3.0;
        const safeB = resolveWorldCollisions(bx, bz, 0.5, WORLD_HALF_SIZE - 4, p.y);
        this.activeFieldZones.push({
          id: nextUid('zone'),
          kind: 'barrier',
          ownerId: p.id,
          teamId: p.teamId,
          x: safeB.x,
          y: p.y,
          z: safeB.z,
          radius: spec.radiusMeters,
          color: discMeta.colorHex,
          ttl: 7.0,
          maxTtl: 7.0,
        });
        p.shield = Math.min(p.maxShield, p.shield + 28);
        for (const m of this.explorers) {
          if (!m.isPlayer && m.teamId === p.teamId && m.status === 'alive' && Math.hypot(m.x - safeB.x, m.z - safeB.z) <= spec.radiusMeters) {
            m.shield = Math.min(m.maxShield, m.shield + 24);
          }
        }
        this.setCallout('قبة متجهات هندسية لحماية الفريق!', 'Vector Barrier Dome anchored!', discMeta.colorHex);
        playSfx(() => soundEngine.playShield());
        return true;
      }

      // 2) Buffered Chemical Mist Zone (Safe Chemistry)
      if (spec.mechanic === 'reaction_mist') {
        const mx = target ? target.x : p.x + fwdX * 8.5;
        const mz = target ? target.z : p.z + fwdZ * 8.5;
        const safeM = resolveWorldCollisions(mx, mz, 0.5, WORLD_HALF_SIZE - 4, p.y);
        this.activeFieldZones.push({
          id: nextUid('zone'),
          kind: 'mist',
          ownerId: p.id,
          teamId: p.teamId,
          x: safeM.x,
          y: p.y,
          z: safeM.z,
          radius: spec.radiusMeters,
          color: discMeta.colorHex,
          ttl: 5.5,
          maxTtl: 5.5,
        });
        for (const z of this.activeFieldZones) {
          if (z.kind === 'barrier' && z.teamId !== p.teamId && Math.hypot(z.x - safeM.x, z.z - safeM.z) <= spec.radiusMeters + z.radius) {
            z.ttl = Math.min(z.ttl, 0.8);
          }
        }
        if (target) this.applyEnergyHit(target, p, Math.round(finalDmg * 0.72), isCounter);
        this.setCallout('سحابة تفاعل كيميائي آمنة!', 'Safe Reaction Mist deployed!', discMeta.colorHex);
        playSfx(() => soundEngine.playPulse());
        return true;
      }

      // 3) Biology Ecosystem Bloom (Team Focus Restore + Hazard Cleanse)
      if (spec.mechanic === 'ecosystem_bloom') {
        this.activeFieldZones.push({
          id: nextUid('zone'),
          kind: 'bloom',
          ownerId: p.id,
          teamId: p.teamId,
          x: p.x,
          y: p.y,
          z: p.z,
          radius: spec.radiusMeters,
          color: discMeta.colorHex,
          ttl: 6.0,
          maxTtl: 6.0,
        });
        this.activeFieldZones = this.activeFieldZones.filter(
          (z) => !(z.kind === 'mist' && z.teamId !== p.teamId && Math.hypot(z.x - p.x, z.z - p.z) <= spec.radiusMeters + 2),
        );
        p.focus = Math.min(p.maxFocus, p.focus + 24);
        for (const m of this.explorers) {
          if (!m.isPlayer && m.teamId === p.teamId && m.status === 'alive' && Math.hypot(m.x - p.x, m.z - p.z) <= spec.radiusMeters) {
            m.focus = Math.min(m.maxFocus, m.focus + 24);
          }
        }
        if (target) this.applyEnergyHit(target, p, Math.round(finalDmg * 0.65), isCounter);
        this.setCallout('ازدهار حيوي يبدد السحب ويعيد التركيز!', 'Ecosystem Bloom restores team focus!', discMeta.colorHex);
        playSfx(() => soundEngine.playHeal());
        return true;
      }

      // 4) Magnetic Flux (Repels close rivals + pulls nearby crates!)
      if (spec.mechanic === 'magnetic_flux') {
        this.pulseFx.push({
          id: nextUid('mag'),
          kind: 'optics',
          x: p.x,
          y: p.y + 0.5,
          z: p.z,
          maxRadius: spec.radiusMeters,
          color: discMeta.colorHex,
          ttl: 0.72,
          maxTtl: 0.72,
        });
        let pushedCount = 0;
        for (const e of this.explorers) {
          if (e.isPlayer || e.teamId === p.teamId || e.status !== 'alive' || e.skydiving) continue;
          const d = Math.hypot(e.x - p.x, e.z - p.z);
          if (d <= spec.radiusMeters) {
            const nx = (e.x - p.x) / Math.max(0.2, d);
            const nz = (e.z - p.z) / Math.max(0.2, d);
            const repelled = resolveWorldCollisions(e.x + nx * 6.0, e.z + nz * 6.0, 0.55, WORLD_HALF_SIZE - 2, e.y);
            e.x = repelled.x;
            e.z = repelled.z;
            this.applyEnergyHit(e, p, Math.round(finalDmg * 0.85), isCounter);
            pushedCount++;
          }
        }
        let pulledCrates = 0;
        for (const l of this.loot) {
          if (l.opened || l.falling) continue;
          const d = Math.hypot(l.x - p.x, l.z - p.z);
          if (d > 2.2 && d <= 15) {
            l.x = l.x + (p.x - l.x) * 0.65;
            l.z = l.z + (p.z - l.z) * 0.65;
            pulledCrates++;
            if (pulledCrates >= 4) break;
          }
        }
        this.setCallout(
          pushedCount > 0 ? `تنافر مغناطيسي! دفع ${pushedCount} وجذب ${pulledCrates} صناديق` : `جذب مغناطيسي سحب ${pulledCrates} أدوات!`,
          pushedCount > 0 ? `Magnetic Repel! Pushed ${pushedCount}, pulled ${pulledCrates} crates` : `Magnetic Pull drew ${pulledCrates} crates!`,
          discMeta.colorHex,
        );
        playSfx(() => soundEngine.playPulse());
        return true;
      }

      // 5) Directed Beams: arc_chain, prism_pierce, kinetic_surge, cipher_disrupt
      if (spec.mechanic === 'kinetic_surge') {
        const dash = resolveWorldCollisions(p.x + fwdX * 2.4, p.z + fwdZ * 2.4, 0.55, WORLD_HALF_SIZE - 2, p.y);
        p.x = dash.x;
        p.z = dash.z;
      }

      const endX = target ? target.x : p.x + fwdX * Math.min(22, range * 0.7);
      const endY = target ? target.y + 1.25 : p.y + 1.25;
      const endZ = target ? target.z : p.z + fwdZ * Math.min(22, range * 0.7);

      this.activeBeams.push({
        id: nextUid('beam'),
        fromX: p.x,
        fromY: p.y + 1.38,
        fromZ: p.z,
        toX: endX,
        toY: endY,
        toZ: endZ,
        color: isCounter ? '#fbbf24' : discMeta.colorHex,
        ttl: isCounter ? 0.38 : 0.3,
        maxTtl: isCounter ? 0.38 : 0.3,
      });

      if (target) {
        if (spec.mechanic === 'prism_pierce') {
          target.revealTimer = 6.0;
        } else if (spec.mechanic === 'cipher_disrupt') {
          target.revealTimer = 7.0;
          target.aiDuelCooldown += 2.2;
          for (let s = 0; s < 4; s++) target.abilityCooldowns[s] += 1.6;
        } else if (spec.mechanic === 'kinetic_surge') {
          const d = Math.hypot(target.x - p.x, target.z - p.z);
          const nx = (target.x - p.x) / Math.max(0.2, d);
          const nz = (target.z - p.z) / Math.max(0.2, d);
          const kb = resolveWorldCollisions(target.x + nx * 4.5, target.z + nz * 4.5, 0.55, WORLD_HALF_SIZE - 2, target.y);
          target.x = kb.x;
          target.z = kb.z;
        } else if (spec.mechanic === 'arc_chain') {
          target.shield = Math.max(0, target.shield - 10);
          let chained = 0;
          for (const sec of this.explorers) {
            if (sec.id === target.id || sec.isPlayer || sec.teamId === p.teamId || sec.status !== 'alive' || sec.skydiving) continue;
            if (Math.hypot(sec.x - target.x, sec.z - target.z) <= spec.radiusMeters) {
              this.activeBeams.push({
                id: nextUid('chain'),
                fromX: target.x,
                fromY: target.y + 1.25,
                fromZ: target.z,
                toX: sec.x,
                toY: sec.y + 1.25,
                toZ: sec.z,
                color: '#eab308',
                ttl: 0.3,
                maxTtl: 0.3,
              });
              this.applyEnergyHit(sec, p, Math.round(finalDmg * 0.65), false);
              chained++;
              if (chained >= 2) break;
            }
          }
        }

        if (isCounter) {
          this.countersTriggered += 1;
          this.addInnovation(28);
          p.knowledgePoints += 25;
          this.setCallout(
            `تفوّق ${spec.titleAr}! ×1.55`,
            `${spec.titleEn} COUNTER! ×1.55`,
            '#fbbf24',
          );
          playSfx(() => soundEngine.playCounter());
        } else {
          this.addInnovation(11);
          playSfx(() => soundEngine.playBeam());
        }
        this.applyEnergyHit(target, p, finalDmg, isCounter);
        p.knowledgePoints += 12;
      } else {
        playSfx(() => soundEngine.playBeam());
      }
      return true;
    }

    if (slot === 2) {
      // Harmonic Shield Dome with 0.65s Perfect Deflect parry window!
      p.abilityCooldowns[1] = 8.0;
      p.shieldActiveTimer = 4.2;
      p.perfectShieldWindow = 0.65;
      p.castTimer = 0.35;
      p.shield = Math.min(p.maxShield, p.shield + 30);
      this.pulseFx.push({
        id: nextUid('fx'),
        kind: 'shield',
        x: p.x,
        y: p.y + 1.1,
        z: p.z,
        maxRadius: 3.6,
        color: '#38bdf8',
        ttl: 0.72,
        maxTtl: 0.72,
      });
      // Boost nearby teammate shield too
      for (const m of this.explorers) {
        if (!m.isPlayer && m.teamId === p.teamId && m.status === 'alive') {
          if (Math.hypot(m.x - p.x, m.z - p.z) < 8.5) {
            m.shield = Math.min(m.maxShield, m.shield + 24);
          }
        }
      }
      playSfx(() => soundEngine.playShield());
      return true;
    }

    if (slot === 3) {
      // Optics Flash Ring — reveals rivals, strips shield & pushes nearby rivals back
      p.abilityCooldowns[2] = 6.2;
      p.castTimer = 0.35;
      const radius = 25 + stats.scanRange * 0.35;
      this.pulseFx.push({
        id: nextUid('fx'),
        kind: 'optics',
        x: p.x,
        y: p.y + 0.3,
        z: p.z,
        maxRadius: radius * 0.56,
        color: '#f59e0b',
        ttl: 0.85,
        maxTtl: 0.85,
      });
      let revealed = 0;
      for (const e of this.explorers) {
        if (e.isPlayer || e.teamId === p.teamId || e.status !== 'alive') continue;
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        if (d <= radius) {
          e.revealTimer = 6.5;
          revealed++;
          if (d < 10.5) {
            e.shield = Math.max(0, e.shield - 15);
            const nx = (e.x - p.x) / Math.max(0.1, d);
            const nz = (e.z - p.z) / Math.max(0.1, d);
            const pushed = resolveWorldCollisions(e.x + nx * 4.8, e.z + nz * 4.8, 0.55, WORLD_HALF_SIZE - 2, e.y);
            e.x = pushed.x;
            e.z = pushed.z;
            this.applyEnergyHit(e, p, 14);
          }
        }
      }
      if (revealed > 0) {
        this.pushEvent(
          'info',
          `ومضة بصرية: تم رصد ${revealed} منافس وإضعاف دروعهم!`,
          `Optics Flash: Revealed ${revealed} rival(s) & disrupted nearby shields!`,
          3.2,
        );
      }
      playSfx(() => soundEngine.playPulse());
      return true;
    }

    // Slot 4: Companion Drone ("رافق") Overdrive / Focus & Shield Restore + cooldown trim
    p.abilityCooldowns[3] = 9.5;
    p.abilityCooldowns[0] = Math.max(0, p.abilityCooldowns[0] - 0.5);
    p.castTimer = 0.3;
    p.focus = Math.min(p.maxFocus, p.focus + 34);
    p.shield = Math.min(p.maxShield, p.shield + 22);
    this.pulseFx.push({
      id: nextUid('fx'),
      kind: 'drone',
      x: p.x,
      y: p.y + 1.0,
      z: p.z,
      maxRadius: 4.5,
      color: '#10b981',
      ttl: 0.75,
      maxTtl: 0.75,
    });
    this.damageNumbers.push({
      id: nextUid('dmg'),
      x: p.x,
      y: p.y + 2.4,
      z: p.z,
      amount: 34,
      color: '#10b981',
      ttl: 1.0,
    });
    playSfx(() => soundEngine.playHeal());
    return true;
  }

  public getActiveResonance(e: ExplorerState): ResonanceElement {
    return e.resonance;
  }

  public addInnovation(amount: number): void {
    this.innovationGauge = Math.max(0, Math.min(100, this.innovationGauge + amount));
  }

  public cycleResonance(): ResonanceElement {
    const p = this.getPlayer();
    const order: ResonanceElement[] = ['physics', 'optics', 'energy'];
    const next = order[(order.indexOf(p.resonance) + 1) % order.length];
    p.resonance = next;
    playSfx(() => soundEngine.playSwitch());
    this.setCallout(
      `تناغم نشط: ${RESONANCE_META[next].nameAr}`,
      `Active Resonance: ${RESONANCE_META[next].nameEn}`,
      RESONANCE_META[next].color,
    );
    return next;
  }

  public cycleActiveTool(step = 1): OwnedItem | null {
    const p = this.getPlayer();
    if (!p || p.tools.length === 0) return null;
    this.activeToolIndex = ((this.activeToolIndex + step) % p.tools.length + p.tools.length) % p.tools.length;
    const item = p.tools[this.activeToolIndex];
    const disc = inferDisciplineFromTool(item.itemId);
    this.setActiveDiscipline(disc);
    const def = getCatalogItem(item.itemId);
    const spec = getTacticalMechanic(disc);
    this.setCallout(
      `أداة: ${def?.nameAr ?? item.itemId} · ${spec.titleAr}`,
      `Tool: ${def?.nameEn ?? item.itemId} · ${spec.titleEn}`,
      DISCIPLINE_META[disc].colorHex,
    );
    return item;
  }

  public selectToolIndex(idx: number): void {
    const p = this.getPlayer();
    if (!p || p.tools.length === 0) return;
    this.activeToolIndex = Math.max(0, Math.min(p.tools.length - 1, idx));
    const item = p.tools[this.activeToolIndex];
    this.setActiveDiscipline(inferDisciplineFromTool(item.itemId));
  }

  public setActiveDiscipline(disc: ScientificDiscipline): void {
    this.activeDiscipline = disc;
    const p = this.getPlayer();
    if (p) {
      p.resonance =
        disc === 'electricity' || disc === 'mechanics' || disc === 'magnetism'
          ? 'physics'
          : disc === 'optics' || disc === 'math_geo'
            ? 'optics'
            : 'energy';
    }
    playSfx(() => soundEngine.playSwitch());
  }

  public triggerExploreSparring(): boolean {
    const p = this.getPlayer();
    if (!p || p.status !== 'alive') return false;
    const bot = this.explorers.find((e) => !e.isPlayer && e.teamId !== p.teamId && e.status === 'alive');
    if (!bot) return false;
    if (this.phase === 'lobby' || this.phase === 'airship' || this.phase === 'skydiving') {
      this.phase = 'playing';
      p.skydiving = false;
      p.parachuteOpen = false;
    }
    const pos = resolveWorldCollisions(
      p.x + Math.sin(p.heading) * 9.0,
      p.z + Math.cos(p.heading) * 9.0,
      0.6,
      WORLD_HALF_SIZE - 4,
      p.y,
    );
    bot.x = pos.x;
    bot.y = p.y;
    bot.z = pos.z;
    bot.focus = bot.maxFocus;
    bot.shield = 60;
    bot.aiGoal = 'engage';
    bot.aiTargetX = p.x;
    bot.aiTargetZ = p.z;
    bot.aiDuelCooldown = 1.6;
    this.sparringBotId = bot.id;
    this.setCallout(
      `تدريب قتال ذكي ضد ${bot.nameAr}! جرّب قدرات [1-4] والمراوغة [C]`,
      `Smart Sparring vs ${bot.nameEn}! Test [1-4] & Dodge [C]`,
      '#38bdf8',
    );
    this.pushEvent(
      'duel',
      `بدأت جولة تدريب علمية ذكية ضد ${bot.nameAr} — بدّل أدواتك بـ [Tab] لكشف التآزر!`,
      `Smart Sparring started vs ${bot.nameEn} — press [Tab] to swap tools & trigger combos!`,
      5,
    );
    return true;
  }

  public applyLabCalibration(success: boolean, element: ResonanceElement): void {
    const p = this.getPlayer();
    if (!p || p.status !== 'alive') return;
    this.labCooldown = success ? 14 : 6;
    if (!success) return;
    p.resonance = element;
    this.overchargeTimer = 12;
    this.addInnovation(38);
    p.shield = Math.min(p.maxShield, p.shield + 30);
    p.focus = Math.min(p.maxFocus, p.focus + 18);
    p.knowledgePoints += 80;
    this.coinsInMatch += 30;
    this.pulseFx.push({
      id: nextUid('lab'),
      kind: 'drone',
      x: p.x,
      y: p.y + 1.0,
      z: p.z,
      maxRadius: 5.5,
      color: RESONANCE_META[element].color,
      ttl: 0.9,
      maxTtl: 0.9,
    });
    this.setCallout(
      'فرط معرفة نشط! +45% قوة علمية',
      'OVERCHARGE ACTIVE! +45% Science Power',
      RESONANCE_META[element].color,
    );
    playSfx(() => soundEngine.playEureka());
  }

  public spawnRemoteAbilityFx(fx: {
    kind: 'beam' | 'shield' | 'optics' | 'drone';
    x: number;
    z: number;
    tx?: number;
    tz?: number;
    color: string;
  }): void {
    if (fx.kind === 'beam') {
      this.activeBeams.push({
        id: nextUid('rbeam'),
        fromX: fx.x,
        fromY: 1.4,
        fromZ: fx.z,
        toX: fx.tx ?? fx.x,
        toY: 1.35,
        toZ: fx.tz ?? fx.z,
        color: fx.color,
        ttl: 0.34,
        maxTtl: 0.34,
      });
      return;
    }
    this.pulseFx.push({
      id: nextUid('rfx'),
      kind: fx.kind,
      x: fx.x,
      y: fx.kind === 'shield' ? 1.1 : 0.35,
      z: fx.z,
      maxRadius: fx.kind === 'optics' ? 10 : 3.8,
      color: fx.color,
      ttl: 0.78,
      maxTtl: 0.78,
    });
  }

  public triggerEurekaPulse(): boolean {
    const p = this.getPlayer();
    if (!p || p.status !== 'alive' || this.phase !== 'playing' || p.skydiving) return false;
    if (this.innovationGauge < 100) return false;
    this.innovationGauge = 0;
    this.overchargeTimer = Math.max(this.overchargeTimer, 10);
    p.focus = Math.min(p.maxFocus, p.focus + 35);
    p.shield = Math.min(p.maxShield, p.shield + 40);
    p.knowledgePoints += 95;

    // Heal & shield nearby squadmates
    for (const m of this.explorers) {
      if (!m.isPlayer && m.teamId === p.teamId && m.status === 'alive') {
        if (Math.hypot(m.x - p.x, m.z - p.z) < 22) {
          m.focus = Math.min(m.maxFocus, m.focus + 35);
          m.shield = Math.min(m.maxShield, m.shield + 40);
        }
      }
    }

    // Reveal & disrupt nearby rivals
    for (const e of this.explorers) {
      if (e.isPlayer || e.teamId === p.teamId || e.status !== 'alive') continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d <= 38) {
        e.revealTimer = 8;
        if (d <= 18) {
          e.shield = Math.max(0, e.shield - 28);
          this.applyEnergyHit(e, p, 24, true, false);
        }
      }
    }

    this.pulseFx.push({
      id: nextUid('eureka'),
      kind: 'optics',
      x: p.x,
      y: p.y + 0.5,
      z: p.z,
      maxRadius: 24,
      color: '#fbbf24',
      ttl: 1.15,
      maxTtl: 1.15,
    });
    this.setCallout('نبضة الإلهام! تفوّق علمي شامل', 'EUREKA PULSE! Team Overcharge', '#fbbf24');
    this.pushEvent(
      'surge',
      'نبضة الإلهام! شُحن فريقك وكُشف جميع المنافسين القريبين.',
      'Eureka Pulse! Squad shielded & nearby rivals revealed.',
      5.5,
    );
    playSfx(() => soundEngine.playEureka());
    return true;
  }

  public getCraftableItemId(): string | null {
    const p = this.getPlayer();
    if (!p) return null;
    const counts = new Map<string, number>();
    for (const t of p.tools) {
      counts.set(t.itemId, (counts.get(t.itemId) ?? 0) + 1);
    }
    for (const [id, c] of counts.entries()) {
      if (c >= 2 && getCatalogItem(id)?.craftInto) return id;
    }
    return null;
  }

  private setCallout(textAr: string, textEn: string, color: string): void {
    this.combatCallout = { id: nextUid('co'), textAr, textEn, color, ttl: 1.6 };
  }

  private applyEnergyHit(
    victim: ExplorerState,
    attacker: ExplorerState,
    rawAmount: number,
    isCounter = false,
    allowDeflect = true,
  ): void {
    // Safe Educational Zones (Home, Academy, Library) protect explorers during open-world mode!
    if (
      this.mode === 'explore' &&
      victim.isPlayer &&
      attacker.id !== victim.id &&
      attacker.id !== this.sparringBotId &&
      isSafeEducationalCoordinate(victim.x, victim.z)
    ) {
      return;
    }

    // Check Agile Dodge I-Frames (PERFECT EVADE!)
    if (victim.dodgeWindow > 0 && attacker.id !== victim.id) {
      victim.focus = Math.min(victim.maxFocus, victim.focus + 8);
      if (victim.isPlayer) {
        this.addInnovation(18);
        victim.knowledgePoints += 18;
        this.setCallout('مراوغة ذكية مثالية! 💨', 'PERFECT EVADE! 💨', '#2dd4bf');
        playSfx(() => soundEngine.playCounter());
      }
      this.pulseFx.push({
        id: nextUid('evd-fx'),
        kind: 'drone',
        x: victim.x,
        y: victim.y + 1.0,
        z: victim.z,
        maxRadius: 2.2,
        color: '#2dd4bf',
        ttl: 0.4,
        maxTtl: 0.4,
      });
      this.onCombatEvent?.({
        kind: 'evade',
        x: victim.x,
        y: victim.y + 1.1,
        z: victim.z,
        color: '#2dd4bf',
      });
      return;
    }

    // Check Perfect Harmonic Shield Deflect!
    if (allowDeflect && victim.perfectShieldWindow > 0 && attacker.id !== victim.id) {
      const reflected = Math.round(rawAmount * 1.45);
      this.activeBeams.push({
        id: nextUid('deflect'),
        fromX: victim.x,
        fromY: victim.y + 1.35,
        fromZ: victim.z,
        toX: attacker.x,
        toY: attacker.y + 1.25,
        toZ: attacker.z,
        color: '#22d3ee',
        ttl: 0.35,
        maxTtl: 0.35,
      });
      this.pulseFx.push({
        id: nextUid('def-fx'),
        kind: 'shield',
        x: victim.x,
        y: victim.y + 1.2,
        z: victim.z,
        maxRadius: 2.6,
        color: '#22d3ee',
        ttl: 0.45,
        maxTtl: 0.45,
      });
      this.onCombatEvent?.({
        kind: 'deflect',
        x: victim.x,
        y: victim.y + 1.2,
        z: victim.z,
        color: '#22d3ee',
      });
      if (victim.isPlayer) {
        this.deflects += 1;
        this.addInnovation(32);
        victim.knowledgePoints += 30;
        this.setCallout('عكس توافقي مثالي! ⚡', 'PERFECT DEFLECT! ⚡', '#22d3ee');
        playSfx(() => soundEngine.playDeflect());
      }
      this.applyEnergyHit(attacker, victim, reflected, false, false);
      return;
    }

    const coverMitigation = isNearBuildingCover(victim.x, victim.z, 2.8) ? 0.85 : 1.0;
    let remaining =
      victim.shieldActiveTimer > 0
        ? Math.round(rawAmount * 0.28 * coverMitigation)
        : Math.round(rawAmount * coverMitigation);
    if (victim.shield > 0) {
      const absorbed = Math.min(victim.shield, remaining);
      victim.shield -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      victim.focus = Math.max(0, victim.focus - remaining);
    }

    this.damageNumbers.push({
      id: nextUid('dmg'),
      x: victim.x + (Math.random() - 0.5) * 0.8,
      y: victim.y + 2.3,
      z: victim.z + (Math.random() - 0.5) * 0.8,
      amount: rawAmount,
      color: isCounter ? '#fbbf24' : victim.shield > 0 ? '#38bdf8' : '#f59e0b',
      ttl: 0.85,
    });
    const fxColor = isCounter ? '#fbbf24' : victim.shield > 0 ? '#38bdf8' : '#f59e0b';
    this.pulseFx.push({
      id: nextUid('imp'),
      kind: 'impact',
      x: victim.x,
      y: victim.y + 1.2,
      z: victim.z,
      maxRadius: isCounter ? 2.4 : 1.6,
      color: fxColor,
      ttl: 0.35,
      maxTtl: 0.35,
    });
    this.onCombatEvent?.({
      kind: isCounter ? 'counter' : 'hit',
      x: victim.x,
      y: victim.y + 1.2,
      z: victim.z,
      color: fxColor,
    });
    if ((attacker.isPlayer || victim.isPlayer) && !isCounter) {
      playSfx(() => soundEngine.playHit());
    }

    if (victim.focus <= 0) {
      this.onCombatEvent?.({
        kind: 'ko',
        x: victim.x,
        y: victim.y + 1.3,
        z: victim.z,
        color: '#f59e0b',
      });
      attacker.duelsWon += 1;
      attacker.knowledgePoints += Math.round(125 * this.xpMultiplier);
      if (attacker.isPlayer) this.coinsInMatch += 50;
      this.eliminateOrDown(victim, attacker);
      if (attacker.isPlayer) {
        this.pushEvent(
          'duel',
          `تفوّقت علميًا على ${victim.nameAr}! سقطت حقيبته وأدواته للاستحواذ.`,
          `Outsmarted ${victim.nameEn}! Capture their dropped gear.`,
          4.8,
        );
      }
      this.checkMatchEnd();
    }
  }

  public useConsumable(kind: 'shield-cell' | 'focus-pack'): boolean {
    const p = this.getPlayer();
    if (!p || p.status !== 'alive') return false;
    const def = CONSUMABLE_DEFS[kind];
    if (kind === 'shield-cell') {
      if (p.shieldCells <= 0 || p.shield >= p.maxShield) return false;
      p.shieldCells -= 1;
      p.shield = Math.min(p.maxShield, p.shield + def.shieldRestore);
    } else {
      if (p.focusPacks <= 0 || (p.focus >= p.maxFocus && p.shield >= p.maxShield)) return false;
      p.focusPacks -= 1;
      p.focus = Math.min(p.maxFocus, p.focus + def.focusRestore);
      p.shield = Math.min(p.maxShield, p.shield + def.shieldRestore);
    }
    playSfx(() => soundEngine.playHeal());
    this.pulseFx.push({
      id: nextUid('heal'),
      kind: 'drone',
      x: p.x,
      y: p.y + 1.0,
      z: p.z,
      maxRadius: 2.8,
      color: def.colorHex,
      ttl: 0.6,
      maxTtl: 0.6,
    });
    return true;
  }

  public craftFieldSchematic(schematicId: string): {
    ok: boolean;
    reason?: 'not_found' | 'not_enough_coins' | 'not_enough_tools' | 'no_player';
    schematic?: FieldCraftSchematic;
  } {
    const p = this.getPlayer();
    if (!p || p.status !== 'alive') return { ok: false, reason: 'no_player' };
    const result = evaluateFieldCraft({
      schematicId,
      coinsInMatch: this.coinsInMatch,
      toolCount: p.tools.length,
    });
    if (!result.ok || !result.schematic) {
      return { ok: false, reason: result.reason, schematic: result.schematic };
    }
    this.coinsInMatch = result.remainingCoins;
    const sc = result.schematic;
    // Strictly temporary in-match effect (never modifies permanent Home items or mastery XP)
    if (sc.effectKind === 'shield_cell') {
      p.shieldCells += 1;
      this.pulseFx.push({
        id: nextUid('fcsh'),
        kind: 'shield',
        x: p.x,
        y: p.y + 1.0,
        z: p.z,
        maxRadius: 2.4,
        color: '#38bdf8',
        ttl: 0.48,
        maxTtl: 0.48,
      });
    } else if (sc.effectKind === 'focus_pack') {
      p.focusPacks += 1;
      this.pulseFx.push({
        id: nextUid('fcfc'),
        kind: 'drone',
        x: p.x,
        y: p.y + 1.0,
        z: p.z,
        maxRadius: 2.4,
        color: '#10b981',
        ttl: 0.48,
        maxTtl: 0.48,
      });
    } else if (sc.effectKind === 'hex_barrier') {
      p.shieldActiveTimer = Math.max(p.shieldActiveTimer, 3.6);
      p.shield = Math.min(p.maxShield, p.shield + Math.round(p.maxShield * result.effectiveBonusCap));
      this.pulseFx.push({
        id: nextUid('fchx'),
        kind: 'shield',
        x: p.x,
        y: p.y + 1.1,
        z: p.z,
        maxRadius: 3.1,
        color: '#a78bfa',
        ttl: 0.55,
        maxTtl: 0.55,
      });
    } else if (sc.effectKind === 'prism_boost') {
      this.overchargeTimer = Math.max(this.overchargeTimer, 6.0);
      this.pulseFx.push({
        id: nextUid('fcpr'),
        kind: 'optics',
        x: p.x,
        y: p.y + 1.1,
        z: p.z,
        maxRadius: 3.0,
        color: '#fbbf24',
        ttl: 0.52,
        maxTtl: 0.52,
      });
    }
    playSfx(() => soundEngine.playRigLock());
    return { ok: true, schematic: sc };
  }

  public toggleCarryTeammate(): boolean {
    const p = this.getPlayer();
    if (!p || p.status !== 'alive') return false;
    if (p.carryingTeammateId) {
      const mate = this.explorers.find((e) => e.id === p.carryingTeammateId);
      if (mate) {
        mate.carriedById = null;
        mate.y = p.y;
        const dropPos = resolveWorldCollisions(
          p.x + Math.sin(p.heading) * 1.4,
          p.z + Math.cos(p.heading) * 1.4,
          0.5,
          WORLD_HALF_SIZE - 2,
          p.y,
        );
        mate.x = dropPos.x;
        mate.z = dropPos.z;
      }
      p.carryingTeammateId = null;
      return true;
    }

    const downedMate = this.explorers.find(
      (e) =>
        e.teamId === p.teamId &&
        !e.isPlayer &&
        e.status === 'downed' &&
        Math.hypot(e.x - p.x, e.z - p.z) <= 5.5,
    );
    if (!downedMate) return false;
    p.carryingTeammateId = downedMate.id;
    downedMate.carriedById = p.id;
    this.pushEvent(
      'rescue',
      `تحمل زميلك ${downedMate.nameAr} — تحرك لمكان آمن ثم اضغط G لإنزاله أو E لإنقاذه.`,
      `Carrying ${downedMate.nameEn} — move to cover, press G to drop or E to revive.`,
      4.5,
    );
    return true;
  }

  public dropTool(uid: string): boolean {
    const p = this.getPlayer();
    if (!p || p.status !== 'alive') return false;
    const idx = p.tools.findIndex((t) => t.uid === uid);
    if (idx === -1) return false;
    const [removed] = p.tools.splice(idx, 1);
    const pos = resolveWorldCollisions(
      p.x + Math.sin(p.heading) * 2.0,
      p.z + Math.cos(p.heading) * 2.0,
      0.5,
      WORLD_HALF_SIZE - 2,
      p.y,
    );
    this.loot.push({
      id: nextUid('dropped'),
      x: pos.x,
      y: p.y,
      z: pos.z,
      itemId: removed.itemId,
      level: removed.level,
      kind: 'drop',
      opened: false,
      bobPhase: 0,
    });
    this.recomputeFocusCap(p);
    return true;
  }

  public equipBackpack(itemUidOrId: string): boolean {
    const p = this.getPlayer();
    if (!p) return false;
    const def = getCatalogItem(itemUidOrId);
    if (!def || def.kind !== 'backpack') return false;
    const idx = p.tools.findIndex((t) => t.itemId === itemUidOrId);
    if (idx === -1) return false;
    const prev = p.backpack;
    p.backpack = p.tools[idx];
    p.tools.splice(idx, 1);
    if (prev.itemId !== 'school-bag') {
      p.tools.push(prev);
    }
    this.recomputeFocusCap(p);
    return true;
  }

  public upgradeItem(uid: string): boolean {
    const p = this.getPlayer();
    if (!p) return false;
    const target = p.backpack.uid === uid ? p.backpack : p.tools.find((t) => t.uid === uid);
    if (!target || target.level >= 5) return false;
    const def = getCatalogItem(target.itemId);
    if (!def) return false;
    const cost = getItemUpgradeCost(def, target.level);
    if (this.coinsInMatch < cost) return false;
    this.coinsInMatch -= cost;
    target.level += 1;
    this.recomputeFocusCap(p);
    p.focus = Math.min(p.maxFocus, p.focus + 15);
    p.knowledgePoints += 25;
    playSfx(() => soundEngine.playLoot());
    this.pushEvent(
      'info',
      `تمت ترقية ${def.nameAr} إلى المستوى ${target.level}!`,
      `Upgraded ${def.nameEn} to Lv.${target.level}!`,
      3.5,
    );
    return true;
  }

  public craftCombine(itemId: string): boolean {
    const p = this.getPlayer();
    if (!p) return false;
    const def = getCatalogItem(itemId);
    if (!def?.craftInto) return false;
    const nextDef = getCatalogItem(def.craftInto);
    if (!nextDef) return false;
    const matching = p.tools.filter((t) => t.itemId === itemId);
    if (matching.length < 2) return false;

    const uid1 = matching[0].uid;
    const uid2 = matching[1].uid;
    const newLevel = Math.max(matching[0].level, matching[1].level);
    p.tools = p.tools.filter((t) => t.uid !== uid1 && t.uid !== uid2);
    if (nextDef.kind === 'backpack') {
      const oldBp = p.backpack;
      p.backpack = { uid: nextUid('bp'), itemId: nextDef.id, level: newLevel };
      if (oldBp.itemId !== 'school-bag') p.tools.push(oldBp);
    } else {
      p.tools.push({ uid: nextUid('it'), itemId: nextDef.id, level: newLevel });
    }
    this.recomputeFocusCap(p);
    p.knowledgePoints += 60;
    playSfx(() => soundEngine.playLoot());
    this.pushEvent(
      'treasure',
      `تم دمج الأدوات وصناعة ${nextDef.nameAr}!`,
      `Crafted ${nextDef.nameEn}!`,
      4.5,
    );
    return true;
  }

  public shareSpareToolWithNearbyTeammate(): boolean {
    const p = this.getPlayer();
    if (!p || p.status !== 'alive' || p.tools.length <= 1) return false;
    const mate = this.findNearbyTeammate(p, 7.5);
    if (!mate) return false;
    const spare = p.tools[p.tools.length - 1];
    const def = getCatalogItem(spare.itemId);
    if (!def) return false;
    p.tools.pop();
    this.addItemToExplorer(mate, spare.itemId, spare.level);
    p.knowledgePoints += 35;
    playSfx(() => soundEngine.playLoot());
    this.pushEvent(
      'rescue',
      `شاركت ${def.nameAr} مع زميلك ${mate.nameAr}!`,
      `Shared ${def.nameEn} with ${mate.nameEn}!`,
      4,
    );
    return true;
  }

  public rescueNearbyTeammate(): boolean {
    const p = this.getPlayer();
    if (!p || p.status !== 'alive') return false;
    const downedMate = this.explorers.find(
      (e) =>
        e.teamId === p.teamId &&
        !e.isPlayer &&
        e.status === 'downed' &&
        (e.carriedById === p.id || Math.hypot(e.x - p.x, e.z - p.z) <= 5.5),
    );
    if (!downedMate) return false;
    if (p.carryingTeammateId === downedMate.id) p.carryingTeammateId = null;
    downedMate.carriedById = null;
    downedMate.y = p.y;
    downedMate.status = 'alive';
    downedMate.focus = Math.round(downedMate.maxFocus * 0.65);
    downedMate.shield = 25;
    downedMate.downedTimer = 26;
    downedMate.rescueProgress = 0;
    p.rescues += 1;
    p.knowledgePoints += 90;
    this.coinsInMatch += 45;
    playSfx(() => soundEngine.playHeal());
    this.pushEvent(
      'rescue',
      `تم إنقاذ زميلك ${downedMate.nameAr} بنجاح! (+90 نقطة)`,
      `Rescued teammate ${downedMate.nameEn}! (+90 pts)`,
      5,
    );
    return true;
  }

  public recallTeamMember(teamId: number): ExplorerState | null {
    const used = this.teamRecallsUsed[teamId] ?? 0;
    if (used >= MAX_TEAM_RECALLS) return null;
    const fallen = this.explorers.find((e) => e.teamId === teamId && e.status === 'eliminated');
    if (!fallen) return null;

    this.teamRecallsUsed[teamId] = used + 1;
    const starterBp: OwnedItem = { uid: nextUid('bp'), itemId: 'school-bag', level: 1 };
    fallen.status = 'alive';
    fallen.backpack = starterBp;
    fallen.tools = [{ uid: nextUid('it'), itemId: 'pencil', level: 1 }];
    this.recomputeFocusCap(fallen);
    fallen.focus = fallen.maxFocus;
    fallen.shield = 35;
    fallen.shieldCells = 1;
    fallen.x = this.zone.targetCenterX + (Math.random() - 0.5) * 16;
    fallen.y = 42;
    fallen.z = this.zone.targetCenterZ + (Math.random() - 0.5) * 16;
    fallen.vy = -4.5;
    fallen.skydiving = true;
    fallen.parachuteOpen = true;
    fallen.aiTargetX = this.zone.targetCenterX;
    fallen.aiTargetZ = this.zone.targetCenterZ;

    this.pulseFx.push({
      id: nextUid('recall'),
      kind: 'recall',
      x: fallen.x,
      y: 0.4,
      z: fallen.z,
      maxRadius: 8,
      color: '#10b981',
      ttl: 1.2,
      maxTtl: 1.2,
    });
    playSfx(() => soundEngine.playRecall());
    this.pushEvent(
      'recall',
      `استدعاء ناجح! يعود ${fallen.nameAr} بالمظلة من المركبة الجوية!`,
      `Recall complete! ${fallen.nameEn} is redeploying by parachute!`,
      6,
    );
    return fallen;
  }

  private recomputeFocusCap(e: ExplorerState): void {
    const stats = this.getExplorerStats(e);
    e.maxFocus = 100 + stats.focusBonus;
    e.focus = Math.min(e.maxFocus, e.focus);
  }

  private addItemToExplorer(e: ExplorerState, itemId: string, level: number): boolean {
    const def = getCatalogItem(itemId);
    if (!def) return false;

    if (def.kind === 'backpack') {
      const curDef = getCatalogItem(e.backpack.itemId);
      const curOrder = curDef ? RARITY_META[curDef.rarity].order : -1;
      const newOrder = RARITY_META[def.rarity].order;
      if (newOrder > curOrder || (newOrder === curOrder && level > e.backpack.level)) {
        const oldBp = e.backpack;
        e.backpack = { uid: nextUid('bp'), itemId: def.id, level };
        if (oldBp.itemId !== 'school-bag') {
          e.tools.push(oldBp);
        }
      } else {
        e.tools.push({ uid: nextUid('bp'), itemId: def.id, level });
      }
      this.recomputeFocusCap(e);
      return true;
    }

    const stats = this.getExplorerStats(e);
    const usedSlots = e.tools.filter((t) => getCatalogItem(t.itemId)?.kind !== 'backpack').length;
    if (usedSlots < stats.bagCapacity) {
      e.tools.push({ uid: nextUid('it'), itemId, level });
      this.recomputeFocusCap(e);
      return true;
    }
    const dup = e.tools.find((t) => t.itemId === itemId && t.level < 5);
    if (dup) {
      dup.level = Math.min(5, dup.level + 1);
      this.recomputeFocusCap(e);
      return true;
    }
    return false;
  }

  public tryPickupLoot(lootId: string): boolean {
    const p = this.getPlayer();
    if (!p || p.status !== 'alive') return false;
    const crate = this.loot.find((l) => l.id === lootId && !l.opened && !l.falling);
    if (!crate) return false;
    const dist = Math.hypot(crate.x - p.x, crate.z - p.z);
    if (dist > 5.0 || Math.abs(crate.y - p.y) > 3.2) return false;

    if (crate.kind === 'consumable' && crate.consumableId) {
      crate.opened = true;
      if (crate.id.startsWith('srv-loot-')) this.onServerLootPickupCallback?.(crate.id);
      if (crate.consumableId === 'shield-cell') {
        p.shieldCells += 1;
        this.pushEvent('info', 'التقطت خلية درع معرفي (+1)!', 'Picked up Knowledge Shield Cell (+1)!', 3.2);
      } else {
        p.focusPacks += 1;
        this.pushEvent('info', 'التقطت حقيبة استعادة التركيز (+1)!', 'Picked up Focus Recovery Pack (+1)!', 3.2);
      }
      playSfx(() => soundEngine.playLoot());
      return true;
    }

    const def = getCatalogItem(crate.itemId);
    if (!def) return false;
    const added = this.addItemToExplorer(p, crate.itemId, crate.level);
    if (!added) {
      this.pushEvent(
        'info',
        'حقيبتك ممتلئة! اسقط أداة أو ادمج الأدوات المتشابهة.',
        'Backpack full! Drop or craft duplicate tools.',
        3.5,
      );
      return false;
    }

    crate.opened = true;
    if (crate.id.startsWith('srv-loot-')) this.onServerLootPickupCallback?.(crate.id);
    const coinGain = crate.kind === 'treasure' ? 65 : crate.kind === 'drop' ? 35 : 22;
    this.coinsInMatch += coinGain;
    p.knowledgePoints += crate.kind === 'treasure' ? 110 : 35;
    p.focus = Math.min(p.maxFocus, p.focus + (crate.kind === 'treasure' ? 30 : 12));
    if (crate.kind === 'drop') p.gearCaptured += 1;
    this.onLootPickedCallback?.(crate.itemId);
    playSfx(() => soundEngine.playLoot());

    this.pushEvent(
      crate.kind === 'treasure' ? 'treasure' : 'info',
      crate.kind === 'treasure'
        ? `إمداد جوي نادر! حصلت على ${def.nameAr} (+${coinGain} عملة)`
        : `التقطت ${def.nameAr} (+${coinGain} عملة)`,
      crate.kind === 'treasure'
        ? `Air Drop! Acquired ${def.nameEn} (+${coinGain} coins)`
        : `Picked up ${def.nameEn} (+${coinGain} coins)`,
      4,
    );
    return true;
  }

  public syncServerLoot(
    items: Array<{ id: string; x: number; z: number; itemId: string; rarity: string; kp: number; openedBy: string | null }>,
  ): void {
    const serverIds = new Set(items.map((i) => i.id));
    this.loot = this.loot.filter((l) => !l.id.startsWith('srv-loot-') || serverIds.has(l.id));
    const existingById = new Map(this.loot.map((l) => [l.id, l]));
    for (let i = 0; i < items.length; i++) {
      const s = items[i];
      const existing = existingById.get(s.id);
      if (existing) {
        existing.opened = Boolean(s.openedBy);
        continue;
      }
      const isConsumable = s.itemId === 'shield-cell';
      this.loot.push({
        id: s.id,
        x: s.x,
        y: 0,
        z: s.z,
        itemId: isConsumable ? 'book' : s.itemId,
        level: s.rarity === 'legendary' ? 3 : s.rarity === 'epic' ? 2 : 1,
        kind: isConsumable ? 'consumable' : s.rarity === 'legendary' ? 'drop' : 'crate',
        consumableId: isConsumable ? 'shield-cell' : undefined,
        opened: Boolean(s.openedBy),
        bobPhase: i * 0.45,
      });
    }
  }

  public markServerLootOpened(lootId: string): void {
    const crate = this.loot.find((l) => l.id === lootId);
    if (crate) crate.opened = true;
  }

  public resolvePlayerDuel(rivalId: string, playerWon: boolean): void {
    const p = this.getPlayer();
    const rival = this.explorers.find((e) => e.id === rivalId);
    this.playerDuelCooldown = 3.0;
    if (!p || !rival) return;

    if (playerWon) {
      this.lastCombatReport = null;
      p.duelsWon += 1;
      p.knowledgePoints += Math.round(160 * this.xpMultiplier);
      p.focus = Math.min(p.maxFocus, p.focus + 30);
      p.shield = Math.min(p.maxShield, p.shield + 25);
      this.coinsInMatch += 65;
      this.eliminateOrDown(rival, p);
      playSfx(() => soundEngine.playVictory());
      this.pushEvent(
        'duel',
        `انتصار علمي حاسم على ${rival.nameAr}! سقطت معداته للاستحواذ.`,
        `Decisive scientific duel win vs ${rival.nameEn}! Loot their gear.`,
        5.5,
      );
    } else {
      this.lastCombatReport = diagnoseCombatOutcome({
        playerDiscipline: this.activeDiscipline,
        rivalDiscipline: inferDisciplineFromTool(rival.tools[0]?.itemId ?? 'pencil'),
        accuracy: 0.62,
        weather: this.weather,
        inWater: isInWater(p.x, p.z),
        elevated: p.y >= 3.2,
        overcharged: this.overchargeTimer > 0,
        knowledgeProgress: this.knowledgeProgress,
      });
      p.focus = Math.max(0, p.focus - 48);
      rival.duelsWon += 1;
      rival.knowledgePoints += 100;
      rival.aiDuelCooldown = 8;
      if (p.focus <= 0) {
        this.eliminateOrDown(p, rival);
      } else {
        this.pushEvent(
          'duel',
          `تقدم ${rival.nameAr} في هذه الجولة! راجع تحليل «رافق» للتفوّق عليه.`,
          `${rival.nameEn} edged ahead! Review Rafeq's diagnosis to rematch.`,
          5,
        );
      }
    }
    this.checkMatchEnd();
  }

  public syncKnowledgeProfile(
    progress: KnowledgeProgressMap,
    customTool: CustomToolSpec | null,
  ): void {
    this.knowledgeProgress = progress;
    this.activeCustomTool = customTool;
  }

  private eliminateOrDown(victim: ExplorerState, winner: ExplorerState): void {
    if (this.mode === 'explore' && victim.isPlayer) {
      // Drop ONLY temporary match-scavenged gear; recover safely inside Home Safe Quarter
      this.dropGear(victim);
      victim.tools = [
        { uid: nextUid('it'), itemId: 'pencil', level: 1 },
        { uid: nextUid('it'), itemId: 'notebook', level: 1 },
      ];
      victim.backpack = { uid: nextUid('bp'), itemId: 'school-bag', level: 1 };
      this.recomputeFocusCap(victim);
      victim.focus = Math.round(victim.maxFocus * 0.75);
      victim.shield = 40;
      victim.x = -36;
      victim.y = 0;
      victim.z = 48;
      this.pushEvent(
        'info',
        'عدت إلى منطقتك التعليمية الآمنة! حافظت على أدوات منزلك الدائمة وسقطت فقط الغنائم المؤقتة.',
        'Returned safely to your Home Quarter! Permanent assets intact; only temporary loot dropped.',
        6,
      );
      return;
    }

    const hasAliveMate = this.explorers.some(
      (e) => e.teamId === victim.teamId && e.id !== victim.id && e.status === 'alive',
    );
    if (this.mode !== 'solo' && this.mode !== 'explore' && hasAliveMate) {
      victim.status = 'downed';
      victim.downedTimer = 26;
      victim.rescueProgress = 0;
      victim.focus = 0;
      if (victim.isPlayer) {
        this.pushEvent(
          'rescue',
          'انخفضت طاقة تركيزك! انتظر زميلك لإنقاذك أو حملك إلى ساتر.',
          'Focus depleted! Wait for a teammate to carry or revive you.',
          6,
        );
      }
      return;
    }

    victim.status = 'eliminated';
    victim.focus = 0;
    victim.shield = 0;
    this.dropGear(victim);
    if (this.mode === 'explore' && !victim.isPlayer) {
      this.exploreRespawnTimers.set(victim.id, 12);
    }
    if (winner.id !== victim.id && !winner.isPlayer) {
      winner.gearCaptured += 1;
    }
  }

  private dropGear(victim: ExplorerState): void {
    const candidates: OwnedItem[] = [];
    if (victim.backpack.itemId !== 'school-bag') candidates.push(victim.backpack);
    const sortedTools = [...victim.tools].sort((a, b) => {
      const da = getCatalogItem(a.itemId);
      const db = getCatalogItem(b.itemId);
      return (db ? RARITY_META[db.rarity].order : 0) - (da ? RARITY_META[da.rarity].order : 0);
    });
    candidates.push(...sortedTools.slice(0, 2));
    if (candidates.length === 0) {
      const fallback = pickRandomLoot(0.5);
      candidates.push({ uid: nextUid('dr'), itemId: fallback.id, level: 1 });
    }
    candidates.slice(0, 2).forEach((item, idx) => {
      const offsetAngle = idx * Math.PI + Math.random() * 0.8;
      const safe = resolveWorldCollisions(
        victim.x + Math.cos(offsetAngle) * 1.9,
        victim.z + Math.sin(offsetAngle) * 1.9,
        0.6,
        WORLD_HALF_SIZE - 2,
        victim.y,
      );
      this.loot.push({
        id: nextUid('drop'),
        x: safe.x,
        y: victim.y,
        z: safe.z,
        itemId: item.itemId,
        level: item.level,
        kind: 'drop',
        opened: false,
        bobPhase: Math.random() * Math.PI * 2,
      });
    });
    // Always drop a Shield Cell on non-violent defeat!
    this.loot.push({
      id: nextUid('drop-cell'),
      x: victim.x + 0.8,
      y: victim.y,
      z: victim.z - 0.8,
      itemId: 'shield-cell',
      consumableId: 'shield-cell',
      level: 1,
      kind: 'consumable',
      opened: false,
      bobPhase: 0,
    });
  }

  private spawnTreasureEvent(): void {
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * Math.max(12, this.zone.targetRadius * 0.65);
    const tx = this.zone.targetCenterX + Math.cos(angle) * rad;
    const tz = this.zone.targetCenterZ + Math.sin(angle) * rad;
    const safe = findSafeSpawn(tx, tz, WORLD_HALF_SIZE - 6);
    const item = pickRandomLoot(0.92);
    this.loot.push({
      id: nextUid('treasure'),
      x: safe.x,
      y: 44,
      z: safe.z,
      itemId: item.id,
      level: 2,
      kind: 'treasure',
      falling: true,
      opened: false,
      bobPhase: 0,
    });
    playSfx(() => soundEngine.playAirDrop());
    this.pushEvent(
      'treasure',
      'إمداد جوي بالمظلة! صندوق كنز أسطوري يهبط الآن — اتبع الشعاع الذهبي.',
      'Parachute Air Drop incoming! Follow the golden beacon smoke.',
      7,
    );
  }

  private findNearbyTeammate(e: ExplorerState, maxDist: number): ExplorerState | undefined {
    return this.explorers.find(
      (o) =>
        o.id !== e.id &&
        o.teamId === e.teamId &&
        o.status === 'alive' &&
        Math.hypot(o.x - e.x, o.z - e.z) <= maxDist,
    );
  }

  public getNearbyInteract(): NearbyInteract {
    const p = this.getPlayer();
    if (!p || p.status !== 'alive' || this.phase !== 'playing' || p.skydiving) return null;

    // 1. Rescue downed teammate (including one being carried!)
    const downedMate = this.explorers.find(
      (e) =>
        e.teamId === p.teamId &&
        !e.isPlayer &&
        e.status === 'downed' &&
        (e.carriedById === p.id || Math.hypot(e.x - p.x, e.z - p.z) <= 5.5),
    );
    if (downedMate) {
      return {
        kind: 'rescue',
        id: downedMate.id,
        labelAr: `إنقاذ ${downedMate.nameAr} (E)`,
        labelEn: `Revive ${downedMate.nameEn} (E)`,
      };
    }

    // 2. Recall Station if team has eliminated member and recalls remaining
    const hasEliminated = this.explorers.some((e) => e.teamId === p.teamId && e.status === 'eliminated');
    const usedRecalls = this.teamRecallsUsed[p.teamId] ?? 0;
    if (hasEliminated && usedRecalls < MAX_TEAM_RECALLS) {
      for (const st of RECALL_STATIONS) {
        if (Math.hypot(st.x - p.x, st.z - p.z) <= 5.8 && p.y < 2.2) {
          return {
            kind: 'recall',
            id: st.id,
            labelAr: `استدعاء زميل في ${st.nameAr} (${MAX_TEAM_RECALLS - usedRecalls} متبقية) (E)`,
            labelEn: `Recall Teammate at ${st.nameEn} (${MAX_TEAM_RECALLS - usedRecalls} left) (E)`,
          };
        }
      }
    }

    // 3. Nearby unopened loot (same elevation)
    let closestLoot: WorldLoot | null = null;
    let closestLootDist = 4.6;
    for (const l of this.loot) {
      if (l.opened || l.falling) continue;
      if (Math.abs(l.y - p.y) > 2.8) continue;
      const d = Math.hypot(l.x - p.x, l.z - p.z);
      if (d < closestLootDist) {
        closestLootDist = d;
        closestLoot = l;
      }
    }
    if (closestLoot) {
      const labelAr =
        closestLoot.kind === 'consumable' && closestLoot.consumableId
          ? CONSUMABLE_DEFS[closestLoot.consumableId].nameAr
          : getCatalogItem(closestLoot.itemId)?.nameAr ?? 'معدة';
      const labelEn =
        closestLoot.kind === 'consumable' && closestLoot.consumableId
          ? CONSUMABLE_DEFS[closestLoot.consumableId].nameEn
          : getCatalogItem(closestLoot.itemId)?.nameEn ?? 'Gear';
      return {
        kind: 'loot',
        id: closestLoot.id,
        labelAr: `التقاط ${labelAr} (E)`,
        labelEn: `Loot ${labelEn} (E)`,
      };
    }

    // 4. Optional high-stakes interactive scientific duel nearby
    if (this.playerDuelCooldown <= 0) {
      let closestRival: ExplorerState | null = null;
      let closestRivalDist = 6.2;
      for (const e of this.explorers) {
        if (e.isPlayer || e.teamId === p.teamId || e.status !== 'alive' || e.skydiving) continue;
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        if (d < closestRivalDist) {
          closestRivalDist = d;
          closestRival = e;
        }
      }
      if (closestRival) {
        return {
          kind: 'duel',
          id: closestRival.id,
          labelAr: `مواجهة علمية حاسمة: ${closestRival.nameAr} (E)`,
          labelEn: `High-Stakes Duel: ${closestRival.nameEn} (E)`,
        };
      }
    }

    // 5. Undiscovered Knowledge Relic nearby
    for (const relic of WORLD_RELICS) {
      if (this.discoveredRelicIds.has(relic.id)) continue;
      if (Math.hypot(relic.x - p.x, relic.z - p.z) <= 4.6 && p.y < 3.5) {
        return {
          kind: 'relic',
          id: relic.id,
          labelAr: `فحص الأثر المعرفي: ${relic.nameAr} (E)`,
          labelEn: `Inspect Relic: ${relic.nameEn} (E)`,
        };
      }
    }

    // 6. Interactive World Scholar / Mentor NPC nearby
    for (const npc of WORLD_NPCS) {
      const ang = this.elapsedSeconds * 0.45 + npc.homeX;
      const nx = npc.homeX + Math.cos(ang) * Math.min(1.6, npc.patrolRadius * 0.5);
      const nz = npc.homeZ + Math.sin(ang) * Math.min(1.6, npc.patrolRadius * 0.5);
      if (Math.hypot(nx - p.x, nz - p.z) <= 5.2 && p.y < 3.5) {
        const done = this.completedQuestIds.has(npc.questId);
        return {
          kind: 'npc',
          id: npc.id,
          labelAr: done
            ? `التحدث مع ${npc.nameAr} (مهمة مكتملة) (E)`
            : `تحدي علمي مع ${npc.nameAr} (E)`,
          labelEn: done
            ? `Speak with ${npc.nameEn} (Completed) (E)`
            : `Science Quest: ${npc.nameEn} (E)`,
        };
      }
    }

    // 7. Player's Private Home ("منزل المستكشف") doorway / porch / interior
    if (Math.hypot(-36 - p.x, 56 - p.z) <= 10.2 && p.y < 3.5) {
      return {
        kind: 'home',
        id: 'player-home',
        labelAr: 'إدارة منزلك وغرفة الكؤوس (E)',
        labelEn: 'Customize My Home & Trophies (E)',
      };
    }

    // 7b. Enterable Civic & Educational Building Interiors (supports Floor 1 & Floor 2 decks)
    if (p.y < 4.5) {
      const buildingStation = findNearestBuildingStation(p.x, p.z);
      if (buildingStation) {
        return {
          kind: 'building',
          id: buildingStation.id,
          labelAr: buildingStation.labelAr,
          labelEn: buildingStation.labelEn,
        };
      }
    }

    // 8. Share spare tool with nearby teammate
    const mate = this.findNearbyTeammate(p, 5.5);
    if (mate && p.tools.length > 1) {
      return {
        kind: 'share',
        id: mate.id,
        labelAr: `مشاركة أداة مع ${mate.nameAr}`,
        labelEn: `Share tool with ${mate.nameEn}`,
      };
    }

    return null;
  }

  public interactWithCitizenTip(citizenIndex: number): { ar: string; en: string } {
    const p = this.getPlayer();
    const tip = getCitizenStudyTip(citizenIndex);
    if (p && p.status === 'alive') {
      p.focus = Math.min(p.maxFocus, p.focus + 6);
    }
    this.pushEvent('info', tip.ar, tip.en, 4.5);
    playSfx(() => soundEngine.playPing());
    return tip;
  }

  public tick(dt: number, paused: boolean): void {
    if (paused || this.phase === 'lobby' || this.phase === 'ended') return;

    this.elapsedSeconds += dt;
    if (this.playerDuelCooldown > 0) this.playerDuelCooldown -= dt;

    // Decay event banners, pings, FX, beams, cooldowns
    for (let i = this.events.length - 1; i >= 0; i--) {
      this.events[i].ttl -= dt;
      if (this.events[i].ttl <= 0) this.events.splice(i, 1);
    }
    for (let i = this.teamPings.length - 1; i >= 0; i--) {
      this.teamPings[i].ttl -= dt;
      if (this.teamPings[i].ttl <= 0) this.teamPings.splice(i, 1);
    }
    for (let i = this.activeBeams.length - 1; i >= 0; i--) {
      this.activeBeams[i].ttl -= dt;
      if (this.activeBeams[i].ttl <= 0) this.activeBeams.splice(i, 1);
    }
    for (let i = this.pulseFx.length - 1; i >= 0; i--) {
      this.pulseFx[i].ttl -= dt;
      if (this.pulseFx[i].ttl <= 0) this.pulseFx.splice(i, 1);
    }
    for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
      this.damageNumbers[i].ttl -= dt;
      this.damageNumbers[i].y += dt * 1.4;
      if (this.damageNumbers[i].ttl <= 0) this.damageNumbers.splice(i, 1);
    }

    if (this.combatCallout) {
      this.combatCallout.ttl -= dt;
      if (this.combatCallout.ttl <= 0) this.combatCallout = null;
    }
    if (this.activeComboBanner) {
      this.activeComboBanner.ttl -= dt;
      if (this.activeComboBanner.ttl <= 0) this.activeComboBanner = null;
    }
    if (this.comboWindowTimer > 0) this.comboWindowTimer = Math.max(0, this.comboWindowTimer - dt);
    if (this.speedBoostTimer > 0) this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);
    if (this.overchargeTimer > 0) this.overchargeTimer = Math.max(0, this.overchargeTimer - dt);
    if (this.labCooldown > 0) this.labCooldown = Math.max(0, this.labCooldown - dt);

    // Tick deployable scientific field zones (Barrier Dome, Chemistry Mist, Biology Bloom)
    for (let i = this.activeFieldZones.length - 1; i >= 0; i--) {
      const z = this.activeFieldZones[i];
      z.ttl -= dt;
      if (z.ttl <= 0) {
        this.activeFieldZones.splice(i, 1);
        continue;
      }
      for (const e of this.explorers) {
        if (e.status !== 'alive' || e.skydiving) continue;
        if (Math.hypot(e.x - z.x, e.z - z.z) > z.radius) continue;
        if (z.kind === 'barrier' && e.teamId === z.teamId) {
          e.shield = Math.min(e.maxShield, e.shield + 6 * dt);
        } else if (z.kind === 'mist' && e.teamId !== z.teamId) {
          e.shield = Math.max(0, e.shield - 11 * dt);
        } else if (z.kind === 'bloom' && e.teamId === z.teamId) {
          e.focus = Math.min(e.maxFocus, e.focus + 9 * dt);
        }
      }
    }

    for (const e of this.explorers) {
      for (let s = 0; s < 4; s++) {
        if (e.abilityCooldowns[s] > 0) e.abilityCooldowns[s] = Math.max(0, e.abilityCooldowns[s] - dt);
      }
      if (e.shieldActiveTimer > 0) e.shieldActiveTimer = Math.max(0, e.shieldActiveTimer - dt);
      if (e.perfectShieldWindow > 0) e.perfectShieldWindow = Math.max(0, e.perfectShieldWindow - dt);
      if (e.dodgeWindow > 0) e.dodgeWindow = Math.max(0, e.dodgeWindow - dt);
      if (e.dodgeCooldown > 0) e.dodgeCooldown = Math.max(0, e.dodgeCooldown - dt);
      if (e.revealTimer > 0) e.revealTimer = Math.max(0, e.revealTimer - dt);
      if (e.castTimer > 0) e.castTimer = Math.max(0, e.castTimer - dt);
      if (e.aiShieldCooldown > 0) e.aiShieldCooldown = Math.max(0, e.aiShieldCooldown - dt);
      if (e.aiDroneCooldown > 0) e.aiDroneCooldown = Math.max(0, e.aiDroneCooldown - dt);
      if (e.isPlayer && e.status === 'alive' && this.appliedSynergy.focusRegenPerSec > 0) {
        e.focus = Math.min(e.maxFocus, e.focus + this.appliedSynergy.focusRegenPerSec * dt);
      }
    }

    // Update futuristic Skyship flight
    if (this.airship.active) {
      this.airship.progress = Math.min(1, this.airship.progress + dt / this.airship.duration);
      this.airship.x = this.airship.startX + (this.airship.endX - this.airship.startX) * this.airship.progress;
      this.airship.z = this.airship.startZ + (this.airship.endZ - this.airship.startZ) * this.airship.progress;

      // Bots jump at their chosen flight progress
      for (const e of this.explorers) {
        if (e.isPlayer) {
          if (this.phase === 'airship') {
            e.x = this.airship.x;
            e.y = this.airship.y - 2;
            e.z = this.airship.z;
          }
        } else if (e.y >= AIRSHIP_HEIGHT - 3 && !e.skydiving && this.airship.progress >= e.aiJumpProgress) {
          e.x = this.airship.x + (Math.random() - 0.5) * 3.5;
          e.y = this.airship.y - 2.5;
          e.z = this.airship.z + (Math.random() - 0.5) * 3.5;
          e.skydiving = true;
          e.parachuteOpen = false;
          const dest = findSafeSpawn(
            (Math.random() - 0.5) * 85,
            (Math.random() - 0.5) * 85,
            WORLD_HALF_SIZE - 8,
          );
          e.aiTargetX = dest.x;
          e.aiTargetZ = dest.z;
        }
      }

      if (this.airship.progress >= 1) {
        this.airship.active = false;
        if (this.phase === 'airship') {
          this.jumpFromAirship();
        }
      }
    }

    // Falling parachute Air Drops
    for (const l of this.loot) {
      if (l.falling) {
        l.y = Math.max(0, l.y - 6.8 * dt);
        if (l.y <= 0.05) {
          l.y = 0;
          l.falling = false;
          this.pulseFx.push({
            id: nextUid('air-land'),
            kind: 'optics',
            x: l.x,
            y: 0.25,
            z: l.z,
            maxRadius: 9,
            color: '#f59e0b',
            ttl: 0.9,
            maxTtl: 0.9,
          });
        }
      }
    }

    // Dynamic weather cycle when auto
    if (this.weatherMode === 'auto') {
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        this.weatherTimer = 38 + Math.random() * 24;
        const choices: WeatherKind[] =
          this.mapId === 'island' ? ['clear', 'breeze', 'breeze', 'rain'] : ['clear', 'clear', 'breeze', 'rain', 'fog'];
        this.weather = choices[Math.floor(Math.random() * choices.length)];
      }
    }

    if (this.surgeTimer > 0) {
      this.surgeTimer -= dt;
      if (this.surgeTimer <= 0) this.xpMultiplier = 1;
    }

    // Dynamic world events only once match is actively playing
    if (this.phase === 'playing') {
      this.eventTimer -= dt;
      if (this.eventTimer <= 0) {
        this.eventTimer = 26 + Math.random() * 14;
        if (Math.random() < 0.72) {
          this.spawnTreasureEvent();
        } else {
          this.xpMultiplier = 2;
          this.surgeTimer = 20;
          this.pushEvent(
            'surge',
            'طفرة معرفة! مضاعفة نقاط الخبرة ×2 لمدة 20 ثانية.',
            'Knowledge Surge! Double XP ×2 active for 20 seconds.',
            6,
          );
        }
      }

      if (this.mode !== 'explore') {
        this.updateZone(dt);
      }
    }

    this.updateBots(dt);

    if (this.phase === 'playing' && this.mode === 'explore' && this.exploreRespawnTimers.size > 0) {
      const frontierAnchors: readonly [number, number][] = [
        [46, -42],
        [86, 4],
        [-82, 22],
        [66, 62],
        [22, -74],
      ];
      for (const [botId, rem] of this.exploreRespawnTimers.entries()) {
        const nextRem = rem - dt;
        if (nextRem > 0) {
          this.exploreRespawnTimers.set(botId, nextRem);
        } else {
          this.exploreRespawnTimers.delete(botId);
          const bot = this.explorers.find((ex) => ex.id === botId);
          if (bot) {
            const spot = frontierAnchors[Math.floor(Math.random() * frontierAnchors.length)];
            const safe = findSafeSpawn(spot[0], spot[1], WORLD_HALF_SIZE - 4);
            bot.status = 'alive';
            bot.x = safe.x;
            bot.y = 0;
            bot.z = safe.z;
            bot.focus = bot.maxFocus;
            bot.shield = 50;
            bot.aiTargetX = safe.x;
            bot.aiTargetZ = safe.z;
          }
        }
      }
    }

    if (this.phase === 'playing' && this.mode !== 'explore') {
      this.aiBattleTimer -= dt;
      if (this.aiBattleTimer <= 0) {
        this.aiBattleTimer = 5.5 + Math.random() * 3.5;
        this.simulateAiClash();
      }
    }

    this.checkMatchEnd();
  }

  private updateZone(dt: number): void {
    this.zone.phaseTimer -= dt;
    if (!this.zone.shrinking && this.zone.phaseTimer <= 0) {
      this.zone.shrinking = true;
      this.zone.phaseTimer = 24;
      this.pushEvent(
        'zone',
        `المرحلة ${this.zone.phase}: نطاق المعرفة يتقلص! اتجه داخل الدائرة.`,
        `Phase ${this.zone.phase}: Knowledge Zone shrinking! Move inside.`,
        5.5,
      );
    } else if (this.zone.shrinking) {
      const rate = Math.min(1, dt * 0.14);
      this.zone.centerX += (this.zone.targetCenterX - this.zone.centerX) * rate;
      this.zone.centerZ += (this.zone.targetCenterZ - this.zone.centerZ) * rate;
      this.zone.radius += (this.zone.targetRadius - this.zone.radius) * rate;

      if (this.zone.phaseTimer <= 0) {
        this.zone.shrinking = false;
        this.zone.centerX = this.zone.targetCenterX;
        this.zone.centerZ = this.zone.targetCenterZ;
        this.zone.radius = this.zone.targetRadius;
        this.zone.phase = Math.min(5, this.zone.phase + 1);
        const nextRadius =
          this.zone.phase === 2 ? 36 : this.zone.phase === 3 ? 22 : this.zone.phase === 4 ? 12 : 6;
        this.zone.targetRadius = nextRadius;
        this.zone.targetCenterX =
          this.zone.centerX + (Math.random() - 0.5) * Math.max(4, this.zone.radius * 0.35);
        this.zone.targetCenterZ =
          this.zone.centerZ + (Math.random() - 0.5) * Math.max(4, this.zone.radius * 0.35);
        this.zone.phaseTimer = 22;
        this.zone.drainPerSecond = 3.5 + (this.zone.phase - 1) * 1.6;
      }
    }

    for (const e of this.explorers) {
      if (e.status !== 'alive' || e.skydiving) continue;
      const dist = Math.hypot(e.x - this.zone.centerX, e.z - this.zone.centerZ);
      if (dist > this.zone.radius) {
        e.focus = Math.max(0, e.focus - this.zone.drainPerSecond * dt);
        if (e.focus <= 0) {
          this.eliminateOrDown(e, e);
        }
      }
    }
  }

  private updateBots(dt: number): void {
    for (const e of this.explorers) {
      if (e.status === 'downed') {
        e.downedTimer -= dt;
        const rescuer = this.explorers.find(
          (m) =>
            m.id !== e.id &&
            m.teamId === e.teamId &&
            m.status === 'alive' &&
            !m.isPlayer &&
            Math.hypot(m.x - e.x, m.z - e.z) < 4.5,
        );
        if (rescuer) {
          e.rescueProgress += dt * 0.45;
          if (e.rescueProgress >= 1) {
            e.status = 'alive';
            e.focus = Math.round(e.maxFocus * 0.6);
            e.shield = 25;
            e.rescueProgress = 0;
            e.carriedById = null;
            rescuer.rescues += 1;
            if (e.isPlayer) {
              this.pushEvent(
                'rescue',
                `أنقذك زميلك ${rescuer.nameAr}! واصل المغامرة.`,
                `Your teammate ${rescuer.nameEn} rescued you!`,
                5,
              );
            }
          }
        }
        if (e.downedTimer <= 0) {
          e.status = 'eliminated';
          e.carriedById = null;
          this.dropGear(e);
        }
        continue;
      }

      if (e.isPlayer || e.status !== 'alive') continue;

      // Skydiving bots descend with parachutes
      if (e.skydiving) {
        if (!e.parachuteOpen && e.y <= 22) e.parachuteOpen = true;
        const fallSpeed = e.parachuteOpen ? 5.2 : 11.5;
        e.y = Math.max(0, e.y - fallSpeed * dt);
        const dx = e.aiTargetX - e.x;
        const dz = e.aiTargetZ - e.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.2) {
          const glideSpeed = e.parachuteOpen ? 7.5 : 10.5;
          e.x += (dx / d) * glideSpeed * dt;
          e.z += (dz / d) * glideSpeed * dt;
          e.heading = Math.atan2(dx, dz);
        }
        if (e.y <= 0.1) {
          e.y = 0;
          e.skydiving = false;
          e.parachuteOpen = false;
        }
        continue;
      }

      if (e.aiDuelCooldown > 0) e.aiDuelCooldown -= dt;
      if (this.phase === 'airship' && e.y >= AIRSHIP_HEIGHT - 3) continue;

      e.aiDecisionTimer -= dt;
      if (e.aiDecisionTimer <= 0) {
        e.aiDecisionTimer = 1.4 + Math.random() * 1.4;
        this.pickBotTarget(e);
      }

      const dx = e.aiTargetX - e.x;
      const dz = e.aiTargetZ - e.z;
      const dist = Math.hypot(dx, dz);
      const stats = this.getExplorerStats(e);
      const inWater = isInWater(e.x, e.z);
      e.swimming = inWater;
      const speed = 4.7 * (1 + stats.speed / 120) * (inWater ? 0.65 : 1);

      if (e.aiGoal === 'engage' && dist < 14 && dist > 1.0) {
        // Smart lateral strafing maneuver around rival instead of straight-line charging!
        const dirX = dx / dist;
        const dirZ = dz / dist;
        const perpX = -dirZ * e.aiStrafeDir;
        const perpZ = dirX * e.aiStrafeDir;
        const radial = dist > 9 ? 0.35 : dist < 5 ? -0.45 : 0;
        const moveX = perpX * 0.85 + dirX * radial;
        const moveZ = perpZ * 0.85 + dirZ * radial;
        const safe = resolveWorldCollisions(e.x + moveX * speed * dt, e.z + moveZ * speed * dt, 0.55, WORLD_HALF_SIZE - 2, e.y);
        e.vx = (safe.x - e.x) / Math.max(dt, 0.001);
        e.vz = (safe.z - e.z) / Math.max(dt, 0.001);
        e.x = safe.x;
        e.z = safe.z;
        e.heading = Math.atan2(dx, dz);
        if (Math.random() < dt * 0.45) e.aiStrafeDir *= -1;
      } else if (dist > 1.0) {
        const nx = e.x + (dx / dist) * speed * dt;
        const nz = e.z + (dz / dist) * speed * dt;
        const safe = resolveWorldCollisions(nx, nz, 0.55, WORLD_HALF_SIZE - 2, e.y);
        e.vx = (safe.x - e.x) / Math.max(dt, 0.001);
        e.vz = (safe.z - e.z) / Math.max(dt, 0.001);
        e.x = safe.x;
        e.z = safe.z;
        e.heading = Math.atan2(dx, dz);
      } else {
        e.vx = 0;
        e.vz = 0;
      }

      // Reactive AI abilities: Shield Dome when hurt, Drone Boost when low focus
      if (this.phase === 'playing' && e.focus / Math.max(1, e.maxFocus) < 0.62 && e.aiShieldCooldown <= 0) {
        e.aiShieldCooldown = 11.5;
        e.shieldActiveTimer = 3.0;
        e.shield = Math.min(e.maxShield, e.shield + 20);
        this.pulseFx.push({
          id: nextUid('aish'),
          kind: 'shield',
          x: e.x,
          y: e.y + 1.1,
          z: e.z,
          maxRadius: 2.8,
          color: '#a78bfa',
          ttl: 0.55,
          maxTtl: 0.55,
        });
      }
      if (this.phase === 'playing' && e.focus / Math.max(1, e.maxFocus) < 0.48 && e.aiDroneCooldown <= 0) {
        e.aiDroneCooldown = 13.0;
        e.focus = Math.min(e.maxFocus, e.focus + 22);
        this.pulseFx.push({
          id: nextUid('aidr'),
          kind: 'drone',
          x: e.x,
          y: e.y + 1.0,
          z: e.z,
          maxRadius: 3.2,
          color: '#10b981',
          ttl: 0.6,
          maxTtl: 0.6,
        });
      }

      // Autonomous Recall Station use by AI teammate
      if (
        e.aiGoal === 'recall' &&
        RECALL_STATIONS.some((s) => Math.hypot(s.x - e.x, s.z - e.z) < 4.5)
      ) {
        this.recallTeamMember(e.teamId);
      }

      // Fair AI Archetype Adaptation: counter visible resonance, evade on low shield, support allies
      const isSparring = this.mode === 'explore' && e.id === this.sparringBotId;
      const botOutsideSafeZone = this.mode !== 'explore' || !isSafeEducationalCoordinate(e.x, e.z);
      if (this.phase === 'playing' && (botOutsideSafeZone || isSparring)) {
        const visibleRival = isSparring
          ? this.getPlayer()
          : this.explorers.find(
              (r) =>
                r.id !== e.id &&
                r.teamId !== e.teamId &&
                r.status === 'alive' &&
                !r.skydiving &&
                (this.mode !== 'explore' || !isSafeEducationalCoordinate(r.x, r.z)) &&
                Math.hypot(r.x - e.x, r.z - e.z) < 20,
            );

        // Scholar & Strategist bots react ONLY to visible weather & the rival's visible resonance ring
        if (visibleRival && (e.aiArchetype === 'scholar' || e.aiArchetype === 'strategist')) {
          let bestCounter: ResonanceElement =
            visibleRival.resonance === 'optics'
              ? 'physics'
              : visibleRival.resonance === 'energy'
                ? 'optics'
                : 'energy';
          // Weather-aware fair adaptation (uses publicly visible weather only)
          if (this.weather === 'rain' && visibleRival.resonance !== 'energy') {
            bestCounter = 'energy';
          } else if (this.weather === 'fog' && bestCounter === 'optics') {
            bestCounter = 'physics';
          }
          if (e.resonance !== bestCounter && Math.random() < dt * 0.45) {
            e.resonance = bestCounter;
          }
        }

        // Fair tactical retreat when Focus falls critically low (<32%) and rival is close
        if (
          visibleRival &&
          e.focus / Math.max(1, e.maxFocus) < 0.32 &&
          Math.hypot(visibleRival.x - e.x, visibleRival.z - e.z) < 16
        ) {
          const rx = e.x - visibleRival.x;
          const rz = e.z - visibleRival.z;
          const rDist = Math.hypot(rx, rz) || 1;
          const retreatTarget = resolveWorldCollisions(
            e.x + (rx / rDist) * 2.6 * dt,
            e.z + (rz / rDist) * 2.6 * dt,
            0.55,
            WORLD_HALF_SIZE - 2,
            e.y,
          );
          e.x = retreatTarget.x;
          e.z = retreatTarget.z;
          if (e.shieldCells > 0 && e.shield < e.maxShield * 0.65) {
            e.shieldCells -= 1;
            e.shield = Math.min(e.maxShield, e.shield + 45);
            this.pulseFx.push({
              id: nextUid('airc'),
              kind: 'shield',
              x: e.x,
              y: e.y + 1.0,
              z: e.z,
              maxRadius: 2.3,
              color: '#38bdf8',
              ttl: 0.45,
              maxTtl: 0.45,
            });
          }
        }

        // Scout & Strategist bots execute fair lateral dodge i-frames when close & pressured
        if (
          visibleRival &&
          (e.aiArchetype === 'scout' || e.aiArchetype === 'strategist') &&
          e.dodgeCooldown <= 0 &&
          Math.hypot(visibleRival.x - e.x, visibleRival.z - e.z) < 15 &&
          e.shield < 55 &&
          Math.random() < dt * 0.65
        ) {
          e.dodgeWindow = 0.34;
          e.dodgeCooldown = 5.2;
          const sidestepX = -Math.sin(visibleRival.heading) * e.aiStrafeDir;
          const sidestepZ = Math.cos(visibleRival.heading) * e.aiStrafeDir;
          const safe = resolveWorldCollisions(e.x + sidestepX * 2.2, e.z + sidestepZ * 2.2, 0.55, WORLD_HALF_SIZE - 2, e.y);
          e.x = safe.x;
          e.z = safe.z;
          this.pulseFx.push({
            id: nextUid('aidg'),
            kind: 'optics',
            x: e.x,
            y: e.y + 0.9,
            z: e.z,
            maxRadius: 2.0,
            color: '#2dd4bf',
            ttl: 0.35,
            maxTtl: 0.35,
          });
        }

        // Guardian bots pulse restorative Focus to nearby living teammates
        if (e.aiArchetype === 'guardian' && e.aiDroneCooldown <= 0) {
          const needyMate = this.explorers.find(
            (m) => m.id !== e.id && m.teamId === e.teamId && m.status === 'alive' && m.focus < m.maxFocus * 0.7 && Math.hypot(m.x - e.x, m.z - e.z) < 11,
          );
          if (needyMate) {
            e.aiDroneCooldown = 11;
            needyMate.focus = Math.min(needyMate.maxFocus, needyMate.focus + 18);
            this.pulseFx.push({
              id: nextUid('aigl'),
              kind: 'drone',
              x: e.x,
              y: e.y + 1.0,
              z: e.z,
              maxRadius: 6.5,
              color: '#34d399',
              ttl: 0.55,
              maxTtl: 0.55,
            });
          }
        }

        if (e.aiDuelCooldown <= 0 && visibleRival && Math.hypot(visibleRival.x - e.x, visibleRival.z - e.z) < 20) {
          e.aiDuelCooldown = isSparring ? 3.2 : (e.aiArchetype === 'scout' ? 2.5 : 3.0) + Math.random() * 1.9;
          e.castTimer = 0.28;
          this.activeBeams.push({
            id: nextUid('abeam'),
            fromX: e.x,
            fromY: e.y + 1.3,
            fromZ: e.z,
            toX: visibleRival.x,
            toY: visibleRival.y + 1.2,
            toZ: visibleRival.z,
            color: visibleRival.isPlayer ? '#f97316' : RESONANCE_META[e.resonance].color,
            ttl: 0.25,
            maxTtl: 0.25,
          });
          const dmg = isSparring ? 7 : Math.round(9 + stats.knowledgePower * 0.22);
          if (isSparring && visibleRival.isPlayer && visibleRival.focus - dmg < 18) {
            visibleRival.focus = visibleRival.maxFocus;
            visibleRival.shield = 50;
            this.sparringBotId = null;
            this.setCallout('انتهت جولة التدريب — أحسنت! جرب ساحة المواجهات.', 'Sparring round complete — great practice!', '#10b981');
          } else {
            this.applyEnergyHit(visibleRival, e, dmg);
          }
        }
      }

      // Autonomous crate looting
      for (const l of this.loot) {
        if (l.opened || l.falling || Math.abs(l.y - e.y) > 2.5) continue;
        if (Math.hypot(l.x - e.x, l.z - e.z) < 2.3) {
          if (l.kind === 'consumable') {
            l.opened = true;
            e.shield = Math.min(e.maxShield, e.shield + 35);
            e.focus = Math.min(e.maxFocus, e.focus + 20);
          } else if (this.addItemToExplorer(e, l.itemId, l.level)) {
            l.opened = true;
            e.knowledgePoints += l.kind === 'treasure' ? 95 : 30;
            e.focus = Math.min(e.maxFocus, e.focus + 14);
          }
          break;
        }
      }
    }
  }

  private pickBotTarget(bot: ExplorerState): void {
    // 1. Rescue downed teammate
    const downedMate = this.explorers.find(
      (m) => m.id !== bot.id && m.teamId === bot.teamId && m.status === 'downed',
    );
    if (downedMate) {
      bot.aiGoal = 'revive';
      bot.aiTargetX = downedMate.x;
      bot.aiTargetZ = downedMate.z;
      return;
    }

    // 2. Recall eliminated teammate if recalls remain
    const hasElim = this.explorers.some((m) => m.teamId === bot.teamId && m.status === 'eliminated');
    if (hasElim && (this.teamRecallsUsed[bot.teamId] ?? 0) < MAX_TEAM_RECALLS) {
      const st = RECALL_STATIONS[bot.teamId % RECALL_STATIONS.length];
      bot.aiGoal = 'recall';
      bot.aiTargetX = st.x;
      bot.aiTargetZ = st.z;
      return;
    }

    // 3. Tactical cover inside nearest enterable building when Focus is low
    if (this.mode !== 'explore' && bot.focus / Math.max(1, bot.maxFocus) < 0.45) {
      const cover = CITY_BUILDINGS.filter((b) => b.enterable).sort(
        (a, b) => Math.hypot(a.x - bot.x, a.z - bot.z) - Math.hypot(b.x - bot.x, b.z - bot.z),
      )[0];
      if (cover && Math.hypot(cover.x - bot.x, cover.z - bot.z) < 48) {
        bot.aiGoal = 'cover';
        bot.aiTargetX = cover.x + (Math.random() - 0.5) * 3;
        bot.aiTargetZ = cover.z + (Math.random() - 0.5) * 3;
        return;
      }
    }

    // 4. Rotate inside safe zone
    const zoneDist = Math.hypot(bot.x - this.zone.centerX, bot.z - this.zone.centerZ);
    if (this.mode !== 'explore' && zoneDist > this.zone.radius * 0.82) {
      bot.aiGoal = 'zone';
      const angle = Math.atan2(bot.z - this.zone.centerZ, bot.x - this.zone.centerX) + Math.PI;
      bot.aiTargetX = this.zone.centerX + Math.cos(angle) * (this.zone.targetRadius * 0.4);
      bot.aiTargetZ = this.zone.centerZ + Math.sin(angle) * (this.zone.targetRadius * 0.4);
      return;
    }

    // 5. Chase Air Drop
    const treasure = this.loot.find((l) => !l.opened && !l.falling && l.kind === 'treasure');
    if (treasure && Math.hypot(treasure.x - bot.x, treasure.z - bot.z) < 48) {
      bot.aiGoal = 'treasure';
      bot.aiTargetX = treasure.x;
      bot.aiTargetZ = treasure.z;
      return;
    }

    // 6. Loot nearest crate
    let bestLoot: WorldLoot | null = null;
    let bestLootDist = 30;
    for (const l of this.loot) {
      if (l.opened || l.falling || l.y > 0.5) continue;
      const d = Math.hypot(l.x - bot.x, l.z - bot.z);
      if (d < bestLootDist) {
        bestLootDist = d;
        bestLoot = l;
      }
    }
    if (bestLoot && bot.tools.length < 4) {
      bot.aiGoal = 'loot';
      bot.aiTargetX = bestLoot.x;
      bot.aiTargetZ = bestLoot.z;
      return;
    }

    // 7. Engage rival (also active for territorial open-world rivals outside Safe Educational Zones)
    let bestRival: ExplorerState | null = null;
    let bestRivalDist = 36;
    for (const r of this.explorers) {
      if (r.id === bot.id || r.teamId === bot.teamId || r.status !== 'alive' || r.skydiving) continue;
      if (this.mode === 'explore' && isSafeEducationalCoordinate(r.x, r.z)) continue;
      const d = Math.hypot(r.x - bot.x, r.z - bot.z);
      if (d < bestRivalDist) {
        bestRivalDist = d;
        bestRival = r;
      }
    }
    if (bestRival && (this.mode !== 'explore' || !isSafeEducationalCoordinate(bot.x, bot.z))) {
      bot.aiGoal = 'engage';
      bot.aiTargetX = bestRival.x;
      bot.aiTargetZ = bestRival.z;
      return;
    }

    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * Math.min(35, this.zone.radius * 0.65);
    bot.aiGoal = 'zone';
    if (this.mode === 'explore') {
      const patrolSpots: readonly [number, number][] = [
        [48, -44],
        [86, 0],
        [-84, 24],
        [66, 64],
        [26, -76],
      ];
      const spot = patrolSpots[bot.teamId % patrolSpots.length];
      bot.aiTargetX = spot[0] + Math.cos(angle) * 14;
      bot.aiTargetZ = spot[1] + Math.sin(angle) * 14;
    } else {
      bot.aiTargetX = this.zone.targetCenterX + Math.cos(angle) * rad;
      bot.aiTargetZ = this.zone.targetCenterZ + Math.sin(angle) * rad;
    }
  }

  private simulateAiClash(): void {
    const bots = this.explorers.filter((e) => !e.isPlayer && e.status === 'alive' && !e.skydiving);
    if (bots.length < 2) return;
    let a: ExplorerState | null = null;
    let b: ExplorerState | null = null;
    let minD = 32;
    for (let i = 0; i < bots.length; i++) {
      for (let j = i + 1; j < bots.length; j++) {
        if (bots[i].teamId === bots[j].teamId) continue;
        const d = Math.hypot(bots[i].x - bots[j].x, bots[i].z - bots[j].z);
        if (d < minD) {
          minD = d;
          a = bots[i];
          b = bots[j];
        }
      }
    }
    if (!a || !b) return;

    const powerA = this.getExplorerStats(a).knowledgePower + Math.random() * 28;
    const powerB = this.getExplorerStats(b).knowledgePower + Math.random() * 28;
    const winner = powerA >= powerB ? a : b;
    const loser = winner === a ? b : a;
    winner.duelsWon += 1;
    winner.knowledgePoints += 100;
    winner.focus = Math.min(winner.maxFocus, winner.focus + 20);
    this.eliminateOrDown(loser, winner);
    this.pushEvent(
      'duel',
      `حسم ${winner.nameAr} مواجهة علمية ضد ${loser.nameAr}`,
      `${winner.nameEn} won a duel vs ${loser.nameEn}`,
      4.5,
    );
  }

  private getAliveTeamIds(): Set<number> {
    const set = new Set<number>();
    for (const e of this.explorers) {
      if (e.status === 'alive' || e.status === 'downed') set.add(e.teamId);
    }
    return set;
  }

  private getTotalTeamCount(): number {
    return new Set(this.explorers.map((e) => e.teamId)).size;
  }

  private checkMatchEnd(): void {
    if ((this.phase !== 'playing' && this.phase !== 'skydiving') || this.mode === 'explore') return;
    const p = this.getPlayer();
    const aliveTeams = this.getAliveTeamIds();
    const totalTeams = this.getTotalTeamCount();
    const playerTeamAlive = aliveTeams.has(p.teamId);

    if (playerTeamAlive && aliveTeams.size <= 1) {
      this.finishMatch(true, 1, totalTeams);
    } else if (!playerTeamAlive) {
      this.finishMatch(false, aliveTeams.size + 1, totalTeams);
    }
  }

  private finishMatch(victory: boolean, placement: number, totalTeams: number): void {
    this.phase = 'ended';
    const p = this.getPlayer();
    const xpEarned = Math.round(
      p.knowledgePoints + p.duelsWon * 65 + (victory ? 320 : Math.max(40, (totalTeams - placement) * 45)),
    );
    const coinsEarned = Math.round(this.coinsInMatch * 0.5 + p.duelsWon * 35 + (victory ? 150 : 25));
    const gemsEarned = victory ? 8 : p.duelsWon >= 2 ? 3 : 1;
    this.summary = {
      victory,
      placement,
      totalTeams,
      duelsWon: p.duelsWon,
      gearCaptured: p.gearCaptured,
      rescues: p.rescues,
      countersTriggered: this.countersTriggered,
      deflects: this.deflects,
      knowledgePoints: p.knowledgePoints,
      xpEarned,
      coinsEarned,
      gemsEarned,
      distanceMeters: Math.round(this.distanceTraveled),
    };
    if (!victory && !this.lastCombatReport) {
      this.lastCombatReport = diagnoseCombatOutcome({
        playerDiscipline: this.activeDiscipline,
        rivalDiscipline: 'optics',
        accuracy: 0.65,
        weather: this.weather,
        inWater: isInWater(p.x, p.z),
        elevated: p.y >= 3.2,
        overcharged: this.overchargeTimer > 0,
        knowledgeProgress: this.knowledgeProgress,
      });
    }
    playSfx(() => soundEngine.playVictory());
    this.onMatchEndCallback?.(this.summary);
  }

  public getSnapshot(nearbyVehicleId: string | null): MatchSnapshot {
    const p = this.getPlayer();
    const aliveTeams = this.getAliveTeamIds();

    let nearestRival: MatchSnapshot['nearestRival'] = null;
    let bestDist = 30;
    for (const e of this.explorers) {
      if (e.isPlayer || e.teamId === p.teamId || e.status !== 'alive' || e.skydiving) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d < bestDist) {
        bestDist = d;
        nearestRival = {
          id: e.id,
          nameAr: e.nameAr,
          nameEn: e.nameEn,
          distance: Math.round(d),
          focus: Math.round(e.focus),
          maxFocus: Math.round(e.maxFocus),
          shield: Math.round(e.shield),
          resonance: e.resonance,
        };
      }
    }

    const activeRegion = findActiveRegionAt(p.x, p.z);

    return {
      mode: this.mode,
      mapId: this.mapId,
      phase: this.phase,
      regionId: activeRegion.id,
      regionNameAr: activeRegion.nameAr,
      regionNameEn: activeRegion.nameEn,
      elapsedSeconds: this.elapsedSeconds,
      aliveCount: this.explorers.filter((e) => e.status === 'alive' || e.status === 'downed').length,
      aliveTeams: aliveTeams.size,
      totalParticipants: this.explorers.length,
      totalTeams: this.getTotalTeamCount(),
      player: {
        ...p,
        resonance: this.getActiveResonance(p),
        tools: [...p.tools],
        abilityCooldowns: [...p.abilityCooldowns] as [number, number, number, number],
      },
      explorers: this.explorers.map((e) => ({ ...e })),
      loot: this.loot,
      zone: { ...this.zone },
      airship: { ...this.airship },
      weather: this.weather,
      weatherMode: this.weatherMode,
      landingPin: this.landingPin ? { ...this.landingPin } : null,
      teamPings: this.teamPings.filter((pg) => pg.teamId === p.teamId).map((pg) => ({ ...pg })),
      teamRecallsUsed: this.teamRecallsUsed[p.teamId] ?? 0,
      maxTeamRecalls: MAX_TEAM_RECALLS,
      hasEliminatedTeammate: this.explorers.some((e) => e.teamId === p.teamId && e.status === 'eliminated'),
      coinsInMatch: this.coinsInMatch,
      events: [...this.events],
      xpMultiplier: this.xpMultiplier,
      summary: this.summary,
      pendingDuelRivalId: null,
      nearbyInteract: this.getNearbyInteract(),
      nearbyVehicleId,
      combatCallout: this.combatCallout ? { ...this.combatCallout } : null,
      nearestRival,
      countersTriggered: this.countersTriggered,
      deflects: this.deflects,
      innovationGauge: Math.round(this.innovationGauge),
      overchargeTimer: this.overchargeTimer,
      labCooldown: this.labCooldown,
      canCraftItemId: this.getCraftableItemId(),
      activeToolIndex: this.activeToolIndex,
      activeDiscipline: this.activeDiscipline,
      tacticalMechanic: getTacticalMechanic(this.activeDiscipline),
      activeFieldZones: this.activeFieldZones.map((z) => ({ ...z })),
      activeComboBanner: this.activeComboBanner ? { ...this.activeComboBanner } : null,
      sparringActive: Boolean(this.sparringBotId),
      environmentInfo: (() => {
        const base = evaluateEnvironmentModifiers({
          x: p.x,
          z: p.z,
          y: p.y,
          weather: this.weather,
          discipline: this.activeDiscipline,
        });
        const evMod = evaluateWorldEventModifier(
          getWorldEventById(this._activeWorldEventId),
          this.activeDiscipline,
        );
        const tagsAr = evMod.powerMult !== 1 ? [...base.tagsAr, evMod.tagAr] : base.tagsAr;
        const tagsEn = evMod.powerMult !== 1 ? [...base.tagsEn, evMod.tagEn] : base.tagsEn;
        return {
          ...base,
          powerMultiplier: Number((base.powerMultiplier * evMod.powerMult).toFixed(2)),
          rangeMultiplier: Number((base.rangeMultiplier * evMod.rangeMult).toFixed(2)),
          tagsAr,
          tagsEn,
          summaryAr: tagsAr.length > 0 ? tagsAr.join(' · ') : base.summaryAr,
          summaryEn: tagsEn.length > 0 ? tagsEn.join(' · ') : base.summaryEn,
        };
      })(),
      squadSynergy: evaluateSquadSynergy(
        this.explorers
          .filter((e) => e.teamId === p.teamId && e.status === 'alive')
          .map((e, idx) => (idx === 0 ? this.activeDiscipline : inferDisciplineFromTool(e.tools[0]?.itemId ?? 'pencil'))),
      ),
      abilityTier: getAbilityTierUpgrade(this.activeDiscipline, this.knowledgeProgress),
      lastCombatReport: this.lastCombatReport,
      isSafeZone: isSafeEducationalCoordinate(p.x, p.z),
      worldSeed: this.worldSeed,
      chunkTelemetry: streamChunksAt(p.x, p.z, 1).telemetry,
      appliedSynergy: this.appliedSynergy,
    };
  }

  /**
   * Connects verified action-learning competition answers directly to live 3D combat energy.
   * Zero shield/overcharge granted when shieldDelta <= 0.
   */
  public applyCompetitionBoost(shieldDelta: number, damageMultiplier: number): void {
    const p = this.getPlayer();
    if (!p || shieldDelta <= 0) return;
    p.shield = Math.min(p.maxShield, p.shield + shieldDelta);
    p.focus = Math.min(p.maxFocus, p.focus + Math.round(shieldDelta * 0.4));
    this.innovationGauge = Math.min(100, this.innovationGauge + 18);
    if (damageMultiplier >= 1.2) {
      this.overchargeTimer = Math.max(this.overchargeTimer, 8);
    }
    this.setCallout(
      `⚡ شحن المنافسة +${shieldDelta} درع`,
      `⚡ Competition Charge +${shieldDelta} Shield`,
      '#2dd4bf',
    );
  }

  private _activeWorldEventId = 'prism_aurora';
  private _inventionCooldownUntil = 0;

  public getActiveWorldEventId(): string {
    return this._activeWorldEventId;
  }

  public setWorldEvent(eventId: string): void {
    this._activeWorldEventId = eventId;
  }

  public getInventionCooldownRemaining(): number {
    return Math.max(0, Number(((this._inventionCooldownUntil - Date.now()) / 1000).toFixed(1)));
  }

  /**
   * Deploys a discovered scientific invention directly inside live 3D gameplay
   * with real focus cost, bounded cooldown, and tactical field effects.
   */
  public deployInventionEffect(recipeId: string): {
    ok: boolean;
    effect?: ActiveInventionEffect;
    reason?: 'not_found' | 'cooldown' | 'low_focus' | 'inactive';
  } {
    const p = this.getPlayer();
    if (!p || p.status !== 'alive' || this.phase !== 'playing') {
      return { ok: false, reason: 'inactive' };
    }
    const effect = getInventionDeployEffect(recipeId);
    if (!effect) return { ok: false, reason: 'not_found' };
    if (Date.now() < this._inventionCooldownUntil) return { ok: false, reason: 'cooldown' };
    if (p.focus < effect.focusCost) return { ok: false, reason: 'low_focus' };

    p.focus = Math.max(0, p.focus - effect.focusCost);
    p.shield = Math.min(p.maxShield, p.shield + effect.shieldRestore);
    p.focus = Math.min(p.maxFocus, p.focus + effect.focusRestore);
    this.speedBoostTimer = Math.max(this.speedBoostTimer, effect.speedBoostSec);
    this.innovationGauge = Math.min(100, this.innovationGauge + 14);
    this._inventionCooldownUntil = Date.now() + effect.cooldownSec * 1000;

    // Gentle non-violent kinetic spacing / scan pulse against nearby rivals
    for (const e of this.explorers) {
      if (e.isPlayer || e.teamId === p.teamId || e.status !== 'alive') continue;
      const dist = Math.hypot(e.x - p.x, e.z - p.z);
      if (dist <= effect.radiusMeters && dist > 0.1) {
        const push = Math.min(2.2, (effect.radiusMeters - dist) * 0.35);
        const safe = resolveWorldCollisions(
          e.x + ((e.x - p.x) / dist) * push,
          e.z + ((e.z - p.z) / dist) * push,
          0.55,
          WORLD_HALF_SIZE - 4,
          e.y,
        );
        e.x = safe.x;
        e.z = safe.z;
      }
    }

    this.setCallout(effect.calloutAr, effect.calloutEn, `#${effect.colorHex.toString(16).padStart(6, '0')}`);
    playSfx(() => soundEngine.playShield());
    return { ok: true, effect };
  }
}

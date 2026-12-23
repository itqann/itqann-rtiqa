import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BuddySkinId,
  CONSUMABLE_DEFS,
  getCatalogItem,
  MapId,
  RARITY_META,
  WeatherMode,
  WORLD_HALF_SIZE,
} from '../core/catalog';
import { soundEngine } from '../core/audio';
import { MatchEngine, RESONANCE_META, WorldLoot } from '../core/matchEngine';
import { GraphicsQuality, PlayerHomeState, TimeMode } from '../core/profileStore';
import { MYSTERY_ZONES } from '../core/progressionSystems';
import { CITY_INCIDENTS_SEED, getNpcDestinationForTime } from '../core/advancedAiSystems';
import { ScientificDiscipline, WORLD_LAB_STATIONS } from '../core/scientificCombatEngine';
import {
  evaluateRigState,
  getAllInWorldRigs,
  InWorldRigDef,
  InWorldRigState,
} from '../core/inWorldSimulationEngine';
import { batchStaticMeshesByMaterial } from './staticBatching';
import {
  animateExplorerRig,
  createCitizenRig,
  createCompanionDrone,
  createExplorerRig,
  createNpcRig,
  ExplorerRig,
  syncExplorerAppearance,
} from './characterFactory';
import { createProceduralTextureSet, ProceduralTextureSet } from './textures';
import { createSkyDomeMaterial, createWaterShaderMaterial } from './shaders';
import { RemotePlayerState } from '../core/onlineClient';
import {
  BRIDGE_HALF_WIDTH,
  BRIDGE_X_CENTERS,
  BuildingCollider,
  CITY_BUILDINGS,
  DOOR_HALF_WIDTH,
  getTrainPose,
  getWalkableElevation,
  isInWater,
  RECALL_STATIONS,
  resolveWorldCollisions,
  RIVER_HALF_WIDTH,
  RIVER_Z_CENTER,
  RoadVehiclePath,
  TRAFFIC_INTERSECTIONS,
  TRAIN_LOOP_HALF_X,
  TRAIN_LOOP_HALF_Z,
  VEHICLE_PATHS_INITIAL,
  WALL_THICKNESS,
  WORLD_NPCS,
  WORLD_RELICS,
} from './cityLayout';
import {
  AnimatedDoorHandle,
  AnimatedWaterfallHandle,
  buildAcademySportsCourt,
  buildCoastalBeachCove,
  buildJetAirplane,
  buildRoadTunnelPortal,
  buildSchoolBusGroup,
  buildSculptedMountain,
  buildTrafficLightGantry,
  buildWaterfallAndCliff,
  TrafficSignalHandle,
} from './worldVisualUpgrades';

export interface WorldInput {
  x: number;
  y: number;
  sprint: boolean;
  jump: boolean;
  crouch: boolean;
}

export interface EngineCallbacks {
  getInput: () => WorldInput;
  isPaused: () => boolean;
  onSnapshot: (nearbyVehicleId: string | null) => void;
  onOpenContext: (kind: 'loot' | 'duel' | 'rescue' | 'recall' | 'share' | 'relic' | 'npc' | 'home', id: string) => void;
}

const _camTarget = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _skyColor = new THREE.Color();
const _dawnSky = new THREE.Color(0xd8a890);
const _noonSky = new THREE.Color(0x8ec3df);
const _islandNoonSky = new THREE.Color(0x70c7e6);
const _rainSky = new THREE.Color(0x526470);
const _fogSky = new THREE.Color(0x9fb0b5);
const _sunsetSky = new THREE.Color(0xd17e5a);
const _nightSky = new THREE.Color(0x0b1726);

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface VehicleRuntime {
  path: RoadVehiclePath;
  group: THREE.Group;
  headlightMat: THREE.MeshStandardMaterial;
  x: number;
  z: number;
  heading: number;
  occupied: boolean;
}

export class RtiqaWorldEngine {
  private readonly container: HTMLElement;
  private readonly match: MatchEngine;
  private readonly callbacks: EngineCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly clock = new THREE.Clock();
  private readonly envTarget: THREE.WebGLRenderTarget;

  private readonly textures: ProceduralTextureSet;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private lobbyKeyLight!: THREE.PointLight;
  private sunOrb!: THREE.Mesh;
  private moonOrb!: THREE.Mesh;
  private stars!: THREE.Points;

  private skyDome!: THREE.Mesh;
  private skyMat!: THREE.ShaderMaterial;
  private cloudsGroup!: THREE.Group;
  private offshoreGroup!: THREE.Group;
  private lighthouseBeam!: THREE.Group;
  private windStreaks!: THREE.Points;

  private outerGroundMat!: THREE.MeshStandardMaterial;
  private cityLawnMat!: THREE.MeshStandardMaterial;
  private waterShaderMat!: THREE.ShaderMaterial;
  private bankMat!: THREE.MeshStandardMaterial;
  private pierGroup!: THREE.Group;

  private buildingWindowMats: THREE.MeshStandardMaterial[] = [];
  private lampBulbMats: THREE.MeshStandardMaterial[] = [];
  private turbineRotors: THREE.Group[] = [];
  private observatoryDome!: THREE.Group;
  private holoGlobe!: THREE.Mesh;
  private fountainDrops!: THREE.Points;
  private waterMesh!: THREE.Mesh;
  private recallRings: THREE.Mesh[] = [];

  private zoneWall!: THREE.Mesh;
  private zoneRing!: THREE.Mesh;
  private nextZoneRing!: THREE.Mesh;

  private skyshipGroup!: THREE.Group;
  private lobbyPedestal!: THREE.Group;
  private pingGroup!: THREE.Group;
  private rainPoints!: THREE.Points;
  private fxGroup!: THREE.Group;

  private readonly explorerRigs = new Map<string, ExplorerRig>();
  private readonly lootMeshes = new Map<string, THREE.Group>();
  private readonly vehicles: VehicleRuntime[] = [];
  private readonly remoteRigs = new Map<
    string,
    {
      rig: ExplorerRig;
      target: THREE.Vector3;
      targetHeading: number;
      jacketColor: string;
      labelSprite: THREE.Sprite;
      chatSprite?: THREE.Sprite;
      chatExpiresAt?: number;
    }
  >();
  private remoteGroup!: THREE.Group;
  private extendedBiomesGroup!: THREE.Group;
  private isClimbing = false;
  private companionDrone!: THREE.Group;
  private currentBuddySkin: BuddySkinId = 'orb-classic';

  private homeShowcaseGroup!: THREE.Group;
  private homeFloorMat!: THREE.MeshStandardMaterial;
  private readonly homeFurnitureMeshes = new Map<string, THREE.Object3D>();
  private readonly homeTrophyMeshes: THREE.Object3D[] = [];
  private trainGroup!: THREE.Group;
  private ambientMotes!: THREE.Points;
  private cameraTrauma = 0;
  private readonly trafficSignals: TrafficSignalHandle[] = [];
  private waterfallHandle: AnimatedWaterfallHandle | null = null;
  private readonly animatedDoors: AnimatedDoorHandle[] = [];
  private cruisingJet: THREE.Group | null = null;
  private readonly towerBeacons: THREE.MeshBasicMaterial[] = [];
  private readonly citizens: {
    rig: ExplorerRig;
    axis: 'x' | 'z';
    fixedCoord: number;
    minP: number;
    maxP: number;
    speed: number;
    pos: number;
    dir: 1 | -1;
  }[] = [];
  private readonly npcRigs = new Map<string, { rig: ExplorerRig; def: (typeof WORLD_NPCS)[number]; lastX: number; lastZ: number; curX: number; curZ: number }>();
  private readonly relicMeshes = new Map<string, THREE.Group>();
  private readonly mysteryMeshes = new Map<string, THREE.Group>();
  private readonly incidentBeacons = new Map<string, THREE.Group>();
  private readonly districtBeacons: { crystal: THREE.Mesh; ring: THREE.Mesh; baseY: number; phase: number }[] = [];
  private readonly physicsRigs = new Map<
    string,
    {
      def: InWorldRigDef;
      state: InWorldRigState;
      group: THREE.Group;
      pivot: THREE.Object3D;
      indicatorMat: THREE.MeshStandardMaterial;
      beamOut?: THREE.Mesh;
      beamOutPivot?: THREE.Group;
      ring?: THREE.Mesh;
    }
  >();
  private readonly deployPulses: {
    mesh: THREE.Mesh;
    age: number;
    maxAge: number;
    maxScale: number;
  }[] = [];
  private lastCameraPhase = '';
  private readonly solarPanels: THREE.Mesh[] = [];
  private lighthouseBeamPivot: THREE.Group | null = null;
  private droneDoctrineRing: THREE.Mesh | null = null;
  private readonly vehiclePaintMats: THREE.MeshStandardMaterial[] = [];
  private discoveredMysteriesSet = new Set<string>();
  public onDiscoverMystery?: (mysteryId: string) => void;
  private readonly fxBeamGeo = new THREE.CylinderGeometry(0.11, 0.16, 1, 6);
  private readonly fxSphereGeo = new THREE.SphereGeometry(1, 14, 10);
  private readonly fxPulseRingGeo = new THREE.RingGeometry(0.82, 1.0, 28);
  private readonly fxDomeGeo = new THREE.IcosahedronGeometry(1, 1);
  private readonly fxZoneRingGeo = new THREE.RingGeometry(0.88, 1.0, 30);

  private cameraYaw = 0;
  private cameraPitch = 0.4;
  private cameraDist = 13.5;
  private lobbyYaw = -0.22;
  private cameraSensitivity = 1.0;
  private activeCameraPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private playerVelY = 0;
  private playerY = 0;
  private activeVehicleId: string | null = null;
  private timeOfDay = 0.36;
  private timeMode: TimeMode = 'auto';
  private baseFogDensity = 0.0052;
  private stepTimer = 0;

  private elapsed = 0;
  private snapshotTimer = 0;
  private frameId = 0;
  private disposed = false;
  private pageHidden = false;
  private readonly loadStartMs = performance.now();
  private loadTimeMs = 0;
  private frameCounter = 0;
  private fpsSampleStart = performance.now();
  private currentFps = 0;
  private batchInfo = { sourceMeshes: 0, mergedMeshes: 0 };
  private readonly labStations: { id: string; discipline: ScientificDiscipline; x: number; z: number; group: THREE.Group; orb: THREE.Mesh; ring: THREE.Mesh }[] = [];
  private aimArcMesh: THREE.Mesh | null = null;
  private dodgeTimer = 0;
  private dodgeCooldown = 0;
  private dodgeDirX = 0;
  private dodgeDirZ = 0;
  public onOpenLabStation?: (discipline: ScientificDiscipline) => void;

  constructor(
    container: HTMLElement,
    match: MatchEngine,
    callbacks: EngineCallbacks,
    initialGraphics: GraphicsQuality,
    initialTimeMode: TimeMode,
  ) {
    this.container = container;
    this.match = match;
    this.callbacks = callbacks;
    this.timeMode = initialTimeMode;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8ec3df);
    this.scene.fog = new THREE.FogExp2(0x8ec3df, 0.0052);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(56, width / Math.max(height, 1), 0.3, 460);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextureSet(maxAniso);

    this.buildLightsAndSky();
    this.buildTerrainAndRiver();
    this.buildRoadsAndBridges();
    this.buildPlazaFountain();
    this.buildDistrictBuildings();
    this.buildVillageCottages();
    this.buildExtendedBiomes();
    this.buildLivingLandmarksAndTransit();
    this.buildRecallStations();
    this.buildMysteryShrines();
    this.buildCityIncidentBeacons();
    this.buildHarborLighthouse();
    this.buildWorldLabStations();
    this.buildDistrictBeaconCrystals();
    this.buildInWorldPhysicsRigs();
    this.buildNatureAndStreetlamps();
    this.buildCityCitizens();
    this.buildVehicles();
    this.buildSkyship();
    this.buildLobbyPedestal();
    this.buildZoneVisuals();
    this.buildWeatherAndFx();

    this.remoteGroup = new THREE.Group();
    this.scene.add(this.remoteGroup);

    this.companionDrone = createCompanionDrone(this.currentBuddySkin);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.025, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 }),
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = -0.18;
    this.droneDoctrineRing = halo;
    this.companionDrone.add(halo);
    this.scene.add(this.companionDrone);
    this.buildAimArc();

    // Batch ALL static world geometry by material & shadow flags (zero visual loss!)
    const skipStaticBatch = new Set<THREE.Object3D>([
      this.remoteGroup,
      this.companionDrone,
      this.skyshipGroup,
      this.lobbyPedestal,
      this.fxGroup,
      this.zoneWall,
      this.zoneRing,
      this.nextZoneRing,
      this.waterMesh,
      this.cloudsGroup,
      this.pierGroup,
      this.homeShowcaseGroup,
      this.trainGroup,
      this.pingGroup,
      this.rainPoints,
      this.windStreaks,
      this.stars,
      this.sunOrb,
      this.moonOrb,
      this.ambientMotes,
      this.fountainDrops,
      ...this.vehicles.map((v) => v.group),
      ...this.citizens.map((c) => c.rig.root),
      ...Array.from(this.npcRigs.values()).map((n) => n.rig.root),
      ...this.animatedDoors.map((d) => d.leftPivot),
      ...this.animatedDoors.map((d) => d.rightPivot),
      ...this.solarPanels,
      ...this.turbineRotors,
      ...this.recallRings,
      ...Array.from(this.incidentBeacons.values()).flatMap((g) =>
        [g.getObjectByName('inc-orb'), g.getObjectByName('inc-beam')].filter(
          (o): o is THREE.Object3D => Boolean(o),
        ),
      ),
      ...Array.from(this.mysteryMeshes.values()).flatMap((g) =>
        [
          g.getObjectByName('mystery-crystal'),
          g.getObjectByName('mystery-ring'),
          g.getObjectByName('mystery-beam'),
        ].filter((o): o is THREE.Object3D => Boolean(o)),
      ),
      ...Array.from(this.relicMeshes.values()).flatMap((g) =>
        [g.getObjectByName('relic-crystal')].filter((o): o is THREE.Object3D => Boolean(o)),
      ),
      ...this.labStations.flatMap((l) => [l.orb, l.ring]),
    ]);
    if (this.observatoryDome) skipStaticBatch.add(this.observatoryDome);
    if (this.holoGlobe) skipStaticBatch.add(this.holoGlobe);
    if (this.lighthouseBeamPivot) skipStaticBatch.add(this.lighthouseBeamPivot);
    if (this.lighthouseBeam) skipStaticBatch.add(this.lighthouseBeam);
    if (this.cruisingJet) skipStaticBatch.add(this.cruisingJet);
    if (this.aimArcMesh) skipStaticBatch.add(this.aimArcMesh);
    if (this.waterfallHandle?.mistPoints) skipStaticBatch.add(this.waterfallHandle.mistPoints);

    const dynamicMaterials = new Set<THREE.Material>([
      this.outerGroundMat,
      this.cityLawnMat,
      this.bankMat,
      ...this.buildingWindowMats,
      ...this.towerBeacons,
      ...this.trafficSignals.flatMap((s) => [s.greenMat, s.amberMat, s.redMat]),
    ]);
    if (this.homeFloorMat) dynamicMaterials.add(this.homeFloorMat);
    if (this.waterfallHandle?.waterMat) dynamicMaterials.add(this.waterfallHandle.waterMat);

    const batched = batchStaticMeshesByMaterial(this.scene, skipStaticBatch, dynamicMaterials);
    this.batchInfo = { sourceMeshes: batched.sourceMeshes, mergedMeshes: batched.mergedMeshes };
    this.scene.add(batched.group);

    this.applyMapTheme(this.match.mapId);
    this.syncExplorers();
    this.syncLoot();
    this.applyGraphicsPreset(initialGraphics);
    this.updateSkyLighting(0);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: true });
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.loadTimeMs = Math.round(performance.now() - this.loadStartMs);
    this.snapLobbyCamera();
    this.clock.start();
    this.fpsSampleStart = performance.now();
    this.frameCounter = 0;
    this.tick();
  }

  private snapLobbyCamera(): void {
    const orbitDist = 6.2;
    const centerX = 0.1;
    const centerZ = 28.9;
    this.camera.position.set(
      centerX + Math.sin(this.lobbyYaw) * orbitDist,
      2.02,
      centerZ + Math.cos(this.lobbyYaw) * orbitDist,
    );
    this.camera.lookAt(centerX, 1.15, centerZ);
  }

  public snapCameraBehindPlayer(yaw = Math.PI): void {
    this.cameraYaw = yaw;
    const p = this.match.getPlayer();
    if (!p) return;
    const dist = this.cameraDist;
    this.camera.position.set(
      p.x + Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * dist,
      Math.max(1.8, this.playerY + 2.1 + Math.sin(this.cameraPitch) * dist),
      p.z + Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * dist,
    );
    this.camera.lookAt(p.x, this.playerY + 1.45, p.z);
  }

  public applyGraphicsPreset(preset: GraphicsQuality): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    if (preset === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.baseFogDensity = 0.0076;
      if (this.cloudsGroup) this.cloudsGroup.visible = false;
      if (this.waterShaderMat) this.waterShaderMat.uniforms.uWaveScale.value = 0.25;
    } else if (preset === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.baseFogDensity = 0.0052;
      if (this.cloudsGroup) this.cloudsGroup.visible = true;
      if (this.waterShaderMat) this.waterShaderMat.uniforms.uWaveScale.value = 0.75;
    } else if (preset === 'high') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.baseFogDensity = 0.0038;
      if (this.cloudsGroup) this.cloudsGroup.visible = true;
      if (this.waterShaderMat) this.waterShaderMat.uniforms.uWaveScale.value = 1.1;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.25));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.baseFogDensity = 0.0031;
      if (this.cloudsGroup) this.cloudsGroup.visible = true;
      if (this.waterShaderMat) this.waterShaderMat.uniforms.uWaveScale.value = 1.35;
    }
  }

  public setCameraSensitivity(sens: number): void {
    this.cameraSensitivity = Math.max(0.5, Math.min(1.8, sens));
  }

  public cycleResonance(): void {
    this.match.cycleResonance();
    this.callbacks.onSnapshot(this.activeVehicleId);
  }

  public triggerEurekaPulse(): void {
    if (this.match.triggerEurekaPulse()) {
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
    }
    this.callbacks.onSnapshot(this.activeVehicleId);
  }

  public setTimeMode(mode: TimeMode): void {
    this.timeMode = mode;
    if (mode === 'dawn') this.timeOfDay = 0.24;
    else if (mode === 'noon') this.timeOfDay = 0.5;
    else if (mode === 'sunset') this.timeOfDay = 0.74;
    else if (mode === 'night') this.timeOfDay = 0.96;
  }

  public setWeatherMode(mode: WeatherMode): void {
    this.match.setWeatherMode(mode);
  }

  /**
   * Shifts district beacon crystals and subtle hemisphere tint to reflect the
   * active symmetrical world event with zero extra draw calls.
   */
  public applyWorldEventVisuals(beaconHex: number, skyTintHex?: number): void {
    for (const db of this.districtBeacons) {
      const mat = db.crystal.material as THREE.MeshStandardMaterial;
      mat.color.setHex(beaconHex);
      mat.emissive.setHex(beaconHex);
      const rMat = db.ring.material as THREE.MeshBasicMaterial;
      rMat.color.setHex(beaconHex);
    }
    if (skyTintHex && this.hemiLight) {
      this.hemiLight.color.setHex(skyTintHex).lerp(new THREE.Color(0xeef6fb), 0.55);
    }
  }

  /**
   * Adjusts a live 3D physics rig directly in the world (mirror angle, Ohm resistance,
   * or fulcrum force) and updates its 3D beam, glow, coil ring, or tilt immediately.
   */
  public updateInWorldRig(rigId: string, rawValue: number): InWorldRigState | null {
    const entry = this.physicsRigs.get(rigId);
    if (!entry) return null;
    const next = evaluateRigState(entry.def, rawValue);
    entry.state = next;
    entry.indicatorMat.color.setHex(next.colorHex);
    entry.indicatorMat.emissive.setHex(next.colorHex);
    entry.indicatorMat.emissiveIntensity = next.calibrated ? 1.25 : next.overloaded ? 1.35 : 0.7;

    if (entry.def.kind === 'mirror_bench') {
      const deltaRad = ((next.value - entry.def.targetVal) * Math.PI) / 180;
      entry.pivot.rotation.y = deltaRad * 0.65;
      if (entry.beamOutPivot) {
        entry.beamOutPivot.rotation.y = -deltaRad * 1.2;
      }
      if (entry.beamOut) {
        const bMat = entry.beamOut.material as THREE.MeshBasicMaterial;
        bMat.color.setHex(next.calibrated ? 0x10b981 : 0x38bdf8);
      }
    } else if (entry.def.kind === 'ohm_pylon') {
      if (entry.ring) {
        const rMat = entry.ring.material as THREE.MeshBasicMaterial;
        rMat.color.setHex(next.colorHex);
        const s = next.overloaded ? 1.22 : next.calibrated ? 1.05 : 0.9;
        entry.ring.scale.setScalar(s);
      }
    } else if (entry.def.kind === 'lever_seesaw') {
      entry.pivot.rotation.z = next.tiltRad;
    }

    return next;
  }

  public getNearbyInWorldRig(maxDist = 10): { def: InWorldRigDef; state: InWorldRigState } | null {
    const p = this.match.getPlayer();
    if (!p || this.match.phase !== 'playing') return null;
    let best: { def: InWorldRigDef; state: InWorldRigState } | null = null;
    let bestD = maxDist;
    for (const entry of this.physicsRigs.values()) {
      const d = Math.hypot(p.x - entry.def.x, p.z - entry.def.z);
      if (d < bestD) {
        bestD = d;
        best = { def: entry.def, state: entry.state };
      }
    }
    return best;
  }

  public getAllInWorldRigStates(): { def: InWorldRigDef; state: InWorldRigState }[] {
    return Array.from(this.physicsRigs.values()).map((e) => ({ def: e.def, state: e.state }));
  }

  /**
   * Spawns a crisp expanding ground pulse around the player when deploying an
   * active scientific invention in combat (reuses shared fxPulseRingGeo).
   */
  public spawnInventionDeployFx(colorHex: number, radiusMeters: number): void {
    const p = this.match.getPlayer();
    if (!p) return;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.fxPulseRingGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(p.x, Math.max(0.18, p.y + 0.18), p.z);
    mesh.scale.set(0.6, 0.6, 1);
    this.scene.add(mesh);
    this.deployPulses.push({
      mesh,
      age: 0,
      maxAge: 0.95,
      maxScale: Math.max(2.5, radiusMeters),
    });
  }

  public setMapId(mapId: MapId): void {
    this.match.setMapId(mapId);
    this.applyMapTheme(mapId);
  }

  public getCameraYaw(): number {
    return this.cameraYaw;
  }

  public getTimeOfDay(): number {
    return this.timeOfDay;
  }

  public applyVehicleSkin(colorHex: string): void {
    for (const mat of this.vehiclePaintMats) {
      mat.color.set(colorHex);
    }
  }

  public syncProgressionVisuals(
    discoveredMysteries: readonly string[],
    vehicleColorHex?: string,
    robotLevel = 1,
    robotBehaviorColor?: string,
  ): void {
    this.discoveredMysteriesSet = new Set(discoveredMysteries);
    for (const [mid, mg] of this.mysteryMeshes.entries()) {
      mg.visible = !this.discoveredMysteriesSet.has(mid);
    }
    if (vehicleColorHex) {
      this.applyVehicleSkin(vehicleColorHex);
    }
    if (this.companionDrone) {
      const s = 1 + Math.min(0.28, Math.max(0, robotLevel - 1) * 0.045);
      this.companionDrone.scale.setScalar(s);
    }
    if (this.droneDoctrineRing && robotBehaviorColor) {
      (this.droneDoctrineRing.material as THREE.MeshBasicMaterial).color.set(robotBehaviorColor);
    }
  }

  public syncCityIncidentVisuals(resolvedIds: readonly string[]): void {
    const resolved = new Set(resolvedIds);
    for (const [id, grp] of this.incidentBeacons.entries()) {
      const isDone = resolved.has(id);
      const col = isDone ? 0x10b981 : Number(grp.userData.baseColor ?? 0xf59e0b);
      const cone = grp.getObjectByName('inc-beam') as THREE.Mesh | undefined;
      if (cone) {
        (cone.material as THREE.MeshBasicMaterial).color.setHex(col);
        (cone.material as THREE.MeshBasicMaterial).opacity = isDone ? 0.06 : 0.22;
      }
      const orb = grp.getObjectByName('inc-orb') as THREE.Mesh | undefined;
      if (orb) {
        const mat = orb.material as THREE.MeshStandardMaterial;
        mat.color.setHex(col);
        mat.emissive.setHex(col);
      }
    }
  }

  public teleportPlayerTo(x: number, z: number): void {
    const p = this.match.getPlayer();
    if (!p) return;
    if (this.activeVehicleId) {
      if (this.activeVehicleId !== 'sky-train') {
        const v = this.vehicles.find((item) => item.path.id === this.activeVehicleId);
        if (v) v.occupied = false;
      }
      this.activeVehicleId = null;
      p.inVehicleId = null;
    }
    const safe = resolveWorldCollisions(x, z, 0.6, WORLD_HALF_SIZE - 3, 0);
    const groundY = getWalkableElevation(safe.x, safe.z, 0);
    this.playerY = groundY;
    this.playerVelY = 0;
    this.match.setPlayerTransform(safe.x, groundY, safe.z, p.heading, 0, false);
    this.snapCameraBehindPlayer(this.cameraYaw);
    this.callbacks.onSnapshot(null);
  }

  private applyMapTheme(mapId: MapId): void {
    if (mapId === 'island') {
      this.outerGroundMat.map = null;
      this.outerGroundMat.color.setHex(0x1688a8);
      this.outerGroundMat.roughness = 0.22;
      this.cityLawnMat.map = this.textures.sandMap;
      this.cityLawnMat.color.setHex(0xf2e4be);
      this.waterShaderMat.uniforms.uShallowColor.value.setHex(0x28e2e8);
      this.waterShaderMat.uniforms.uDeepColor.value.setHex(0x0b6c8c);
      this.bankMat.color.setHex(0xead6af);
      this.pierGroup.visible = true;
      if (this.offshoreGroup) this.offshoreGroup.visible = true;
    } else {
      this.outerGroundMat.map = this.textures.grassMap;
      this.outerGroundMat.color.setHex(0xc4d9be);
      this.outerGroundMat.roughness = 0.94;
      this.cityLawnMat.map = this.textures.grassMap;
      this.cityLawnMat.color.setHex(0xd2e4cc);
      this.waterShaderMat.uniforms.uShallowColor.value.setHex(0x2db2d2);
      this.waterShaderMat.uniforms.uDeepColor.value.setHex(0x0d5278);
      this.bankMat.color.setHex(0xb8c0ba);
      this.pierGroup.visible = false;
      if (this.offshoreGroup) this.offshoreGroup.visible = true;
    }
    this.outerGroundMat.needsUpdate = true;
    this.cityLawnMat.needsUpdate = true;
  }

  public jumpFromAirship(): void {
    this.match.jumpFromAirship();
    const p = this.match.getPlayer();
    if (p) {
      this.playerY = p.y;
      this.playerVelY = p.vy;
    }
    this.callbacks.onSnapshot(this.activeVehicleId);
  }

  public deployParachute(): void {
    this.match.deployParachute();
    this.callbacks.onSnapshot(this.activeVehicleId);
  }

  public fireAbility(slot: 1 | 2 | 3 | 4): void {
    if (this.match.fireAbility(slot)) {
      this.cameraTrauma = Math.min(1, this.cameraTrauma + (slot === 1 ? 0.24 : slot === 3 ? 0.34 : 0.16));
    }
    this.callbacks.onSnapshot(this.activeVehicleId);
  }

  public cycleActiveTool(step = 1): void {
    this.match.cycleActiveTool(step);
    this.syncExplorers(0.016);
    this.callbacks.onSnapshot(this.activeVehicleId);
  }

  public selectToolIndex(idx: number): void {
    this.match.selectToolIndex(idx);
    this.syncExplorers(0.016);
    this.callbacks.onSnapshot(this.activeVehicleId);
  }

  public setActiveDiscipline(disc: ScientificDiscipline): void {
    this.match.setActiveDiscipline(disc);
    this.callbacks.onSnapshot(this.activeVehicleId);
  }

  public triggerExploreSparring(): void {
    this.match.triggerExploreSparring();
    this.syncExplorers(0.016);
    this.callbacks.onSnapshot(this.activeVehicleId);
  }

  public toggleCarry(): void {
    this.match.toggleCarryTeammate();
    this.callbacks.onSnapshot(this.activeVehicleId);
  }

  public placePingAhead(): void {
    const p = this.match.getPlayer();
    if (!p) return;
    const dist = 16;
    const px = p.x - Math.sin(this.cameraYaw) * dist;
    const pz = p.z - Math.cos(this.cameraYaw) * dist;
    this.match.placeTeamPing(px, pz, 'marker', 'إشارة الفريق', 'Team Ping');
    this.callbacks.onSnapshot(this.activeVehicleId);
  }

  public placePingAt(x: number, z: number): void {
    if (this.match.phase === 'airship') {
      this.match.setLandingPin(x, z);
    } else {
      this.match.placeTeamPing(x, z, 'marker', 'إشارة على الخريطة', 'Map Ping');
    }
    this.callbacks.onSnapshot(this.activeVehicleId);
  }

  public rebuildMatchEntities(): void {
    for (const rig of this.explorerRigs.values()) {
      this.scene.remove(rig.root);
    }
    this.explorerRigs.clear();
    for (const mesh of this.lootMeshes.values()) {
      this.scene.remove(mesh);
    }
    this.lootMeshes.clear();
    this.activeVehicleId = null;
    for (const v of this.vehicles) v.occupied = false;
    const p = this.match.getPlayer();
    this.playerY = p ? p.y : 0;
    this.playerVelY = 0;
    this.applyMapTheme(this.match.mapId);
    this.syncExplorers();
    this.syncLoot();
    if (this.match.phase === 'lobby') {
      this.snapLobbyCamera();
    }
  }

  public toggleVehicle(): boolean {
    const p = this.match.getPlayer();
    if (!p || p.status !== 'alive' || p.skydiving) return false;
    if (this.activeVehicleId) {
      if (this.activeVehicleId !== 'sky-train') {
        const v = this.vehicles.find((x) => x.path.id === this.activeVehicleId);
        if (v) v.occupied = false;
      } else {
        this.playerY = 0;
      }
      this.activeVehicleId = null;
      p.inVehicleId = null;
      return false;
    }
    if (this.trainGroup && Math.hypot(this.trainGroup.position.x - p.x, this.trainGroup.position.z - p.z) < 6.4) {
      this.activeVehicleId = 'sky-train';
      p.inVehicleId = 'sky-train';
      this.playerY = 1.45;
      return true;
    }
    const near = this.findNearestVehicle(p.x, p.z, 6.0);
    if (!near) return false;
    near.occupied = true;
    this.activeVehicleId = near.path.id;
    p.inVehicleId = near.path.id;
    return true;
  }

  private getNearbyVehicleOrTrainId(x: number, z: number): string | null {
    if (this.trainGroup && Math.hypot(this.trainGroup.position.x - x, this.trainGroup.position.z - z) < 6.4) {
      return 'sky-train';
    }
    return this.findNearestVehicle(x, z, 6.0)?.path.id ?? null;
  }

  private findNearestVehicle(x: number, z: number, maxDist: number): VehicleRuntime | null {
    let best: VehicleRuntime | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.x - x, v.z - z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  private buildLightsAndSky(): void {
    this.hemiLight = new THREE.HemisphereLight(0xd9effa, 0x5c7258, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.8);
    this.sunLight.position.set(60, 80, 45);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 260;
    const d = 62;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x8ec5e8, 0.45);
    this.rimLight.position.set(-60, 40, -70);
    this.scene.add(this.rimLight);

    this.skyMat = createSkyDomeMaterial();
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 20), this.skyMat);
    this.scene.add(this.skyDome);

    // Sculpted drifting sunlit cloud deck
    this.cloudsGroup = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.95,
      metalness: 0,
      transparent: true,
      opacity: 0.78,
    });
    for (let i = 0; i < 16; i++) {
      const cluster = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let k = 0; k < puffs; k++) {
        const p = new THREE.Mesh(new THREE.DodecahedronGeometry(4.2 + (k % 2) * 2.2, 1), cloudMat);
        p.position.set((k - 1) * 4.5, (k % 2) * 1.1, (k % 3 - 1) * 1.8);
        p.scale.set(1.4, 0.55, 1.0);
        cluster.add(p);
      }
      const ang = (i / 16) * Math.PI * 2;
      const dist = 62 + (i % 4) * 32;
      cluster.position.set(Math.cos(ang) * dist, 56 + (i % 3) * 8, Math.sin(ang) * dist);
      this.cloudsGroup.add(cluster);
    }
    const mergedClouds = batchStaticMeshesByMaterial(this.cloudsGroup, new Set(), undefined, this.cloudsGroup);
    if (mergedClouds.mergedMeshes > 0) {
      this.cloudsGroup.clear();
      this.cloudsGroup.add(mergedClouds.group);
    }
    this.scene.add(this.cloudsGroup);

    this.sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(7, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe9a8 }),
    );
    this.sunOrb.visible = false;
    this.scene.add(this.sunOrb);

    this.moonOrb = new THREE.Mesh(
      new THREE.SphereGeometry(5, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }),
    );
    this.scene.add(this.moonOrb);

    const starPositions: number[] = [];
    for (let i = 0; i < 520; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 240;
      starPositions.push(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi) + 12,
        r * Math.sin(phi) * Math.sin(theta),
      );
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, transparent: true, opacity: 0 }),
    );
    this.scene.add(this.stars);
  }

  private buildTerrainAndRiver(): void {
    this.outerGroundMat = new THREE.MeshStandardMaterial({
      color: 0xc4d9be,
      map: this.textures.grassMap,
      bumpMap: this.textures.grassBump,
      bumpScale: 0.08,
      roughness: 0.94,
      metalness: 0.04,
    });
    const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), this.outerGroundMat);
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.22;
    outerGround.receiveShadow = true;
    this.scene.add(outerGround);

    this.cityLawnMat = new THREE.MeshStandardMaterial({
      color: 0xd2e4cc,
      map: this.textures.grassMap,
      bumpMap: this.textures.grassBump,
      bumpScale: 0.05,
      roughness: 0.9,
    });
    const cityLawn = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD_HALF_SIZE * 2 + 12, 0.3, WORLD_HALF_SIZE * 2 + 12),
      this.cityLawnMat,
    );
    cityLawn.position.y = -0.16;
    cityLawn.receiveShadow = true;
    this.scene.add(cityLawn);

    this.waterShaderMat = createWaterShaderMaterial();
    this.waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_HALF_SIZE * 2 + 220, RIVER_HALF_WIDTH * 2, 48, 8),
      this.waterShaderMat,
    );
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(0, -0.02, RIVER_Z_CENTER);
    this.scene.add(this.waterMesh);

    // Offshore coastal islands with palm trees & rotating lighthouse beacon
    this.offshoreGroup = new THREE.Group();
    const islandSpots: [number, number, number][] = [
      [-108, -28, 16],
      [112, 34, 18],
      [-98, 92, 13],
      [104, -84, 14],
    ];
    const sandIslandMat = new THREE.MeshStandardMaterial({
      color: 0xe6d4a8,
      map: this.textures.sandMap,
      roughness: 0.92,
    });
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5634, roughness: 0.9 });
    const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x2f7d46, roughness: 0.8 });

    islandSpots.forEach(([ix, iz, rad], idx) => {
      const mound = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.65, rad, 3.2, 18), sandIslandMat);
      mound.position.set(ix, 0.7, iz);
      mound.receiveShadow = true;
      this.offshoreGroup.add(mound);
      const greenCap = new THREE.Mesh(
        new THREE.CylinderGeometry(rad * 0.45, rad * 0.64, 1.3, 14),
        new THREE.MeshStandardMaterial({ color: 0x4d7e4a, roughness: 0.9 }),
      );
      greenCap.position.set(ix, 2.3, iz);
      this.offshoreGroup.add(greenCap);

      // Curved palm silhouette
      for (let p = 0; p < 3; p++) {
        const ang = p * 2.1 + idx;
        const px = ix + Math.cos(ang) * rad * 0.28;
        const pz = iz + Math.sin(ang) * rad * 0.28;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 6.2, 7), palmTrunkMat);
        trunk.position.set(px, 5.2, pz);
        trunk.rotation.z = (p - 1) * 0.14;
        this.offshoreGroup.add(trunk);
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 0), palmLeafMat);
        crown.position.set(px - (p - 1) * 0.4, 8.3, pz);
        crown.scale.set(1.3, 0.55, 1.3);
        this.offshoreGroup.add(crown);
      }
    });

    // Iconic Coastal Lighthouse on island 0
    const lhX = islandSpots[0][0];
    const lhZ = islandSpots[0][1];
    const lhTower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 2.1, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }),
    );
    lhTower.position.set(lhX, 9.2, lhZ);
    this.offshoreGroup.add(lhTower);
    const lhBand = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.55, 3.2, 14),
      new THREE.MeshStandardMaterial({ color: 0xd9463e, roughness: 0.55 }),
    );
    lhBand.position.set(lhX, 10.2, lhZ);
    this.offshoreGroup.add(lhBand);
    this.lighthouseBeam = new THREE.Group();
    this.lighthouseBeam.position.set(lhX, 16.4, lhZ);
    const beamCone = new THREE.Mesh(
      new THREE.ConeGeometry(3.2, 26, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfff7c2,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beamCone.rotation.z = -Math.PI / 2;
    beamCone.position.x = 13;
    this.lighthouseBeam.add(beamCone);
    this.offshoreGroup.add(this.lighthouseBeam);
    this.scene.add(this.offshoreGroup);

    this.bankMat = new THREE.MeshStandardMaterial({
      color: 0xb8c0ba,
      map: this.textures.stoneMap,
      bumpMap: this.textures.stoneBump,
      bumpScale: 0.06,
      roughness: 0.84,
    });
    for (const side of [-1, 1]) {
      const bank = new THREE.Mesh(
        new THREE.BoxGeometry(WORLD_HALF_SIZE * 2 + 18, 0.34, 0.78),
        this.bankMat,
      );
      bank.position.set(0, 0.06, RIVER_Z_CENTER + side * (RIVER_HALF_WIDTH + 0.35));
      bank.receiveShadow = true;
      this.scene.add(bank);
    }

    // Wooden coastal piers (shown in Horizon Archipelago theme)
    this.pierGroup = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0xc29563,
      map: this.textures.woodMap,
      bumpMap: this.textures.woodBump,
      bumpScale: 0.06,
      roughness: 0.85,
    });
    for (const px of [-18, 18]) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.25, 10), woodMat);
      deck.position.set(px, 0.22, RIVER_Z_CENTER - RIVER_HALF_WIDTH - 1.5);
      deck.castShadow = true;
      deck.receiveShadow = true;
      this.pierGroup.add(deck);
      for (const sx of [-1.8, 1.8]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.4, 8), woodMat);
        post.position.set(px + sx, 0.5, RIVER_Z_CENTER - RIVER_HALF_WIDTH + 3);
        this.pierGroup.add(post);
      }
    }
    this.pierGroup.visible = false;
    this.scene.add(this.pierGroup);

    // Perimeter mountains
    const mountainGeo = new THREE.ConeGeometry(28, 42, 7);
    const mountainMat = new THREE.MeshStandardMaterial({ color: 0x607075, roughness: 0.92 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xe6edf0, roughness: 0.82 });
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2;
      const dist = 116 + (i % 3) * 18;
      const mh = 0.75 + (i % 4) * 0.25;
      const m = new THREE.Mesh(mountainGeo, mountainMat);
      m.position.set(Math.cos(ang) * dist, 15 * mh, Math.sin(ang) * dist);
      m.scale.set(1.25 + (i % 2) * 0.35, mh, 1.1);
      m.rotation.y = i * 1.1;
      this.scene.add(m);
      if (mh > 1.0) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(9.5, 11, 7), snowMat);
        cap.position.set(m.position.x, 26.5 * mh, m.position.z);
        cap.scale.set(1.25 + (i % 2) * 0.35, mh, 1.1);
        cap.rotation.y = i * 1.1;
        this.scene.add(cap);
      }
    }

    const hill = new THREE.Mesh(
      new THREE.CylinderGeometry(14, 24, 3.2, 16),
      new THREE.MeshStandardMaterial({ color: 0x5d8254, roughness: 0.94 }),
    );
    hill.position.set(0, 1.2, -56);
    hill.receiveShadow = true;
    this.scene.add(hill);
  }

  private buildRoadsAndBridges(): void {
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xd0d6da,
      map: this.textures.asphaltMap,
      bumpMap: this.textures.asphaltBump,
      bumpScale: 0.04,
      roughness: 0.84,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const dashMat = new THREE.MeshStandardMaterial({
      color: 0xf4e8b0,
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const crossMat = new THREE.MeshStandardMaterial({
      color: 0xeef2f5,
      roughness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    const curbMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3cb,
      map: this.textures.stoneMap,
      roughness: 0.82,
    });
    for (const rz of [26, -21]) {
      const road = new THREE.Mesh(new THREE.BoxGeometry(WORLD_HALF_SIZE * 2, 0.08, 7.6), roadMat);
      road.position.set(0, 0.04, rz);
      road.receiveShadow = true;
      this.scene.add(road);
      // Segmented raised stone sidewalks leaving crosswalk breaks at intersections (x=±22.5) and central lobby plaza
      const sidewalkSpans: [number, number][] =
        rz === 26
          ? [
              [-WORLD_HALF_SIZE, -26.2],
              [-18.8, -8.8],
              [8.8, 18.8],
              [26.2, WORLD_HALF_SIZE],
            ]
          : [
              [-WORLD_HALF_SIZE, -26.2],
              [-18.8, 18.8],
              [26.2, WORLD_HALF_SIZE],
            ];
      for (const s of [-1, 1]) {
        for (const [xStart, xEnd] of sidewalkSpans) {
          const w = xEnd - xStart;
          if (w <= 0.5) continue;
          const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 1.85), curbMat);
          sidewalk.position.set((xStart + xEnd) / 2, 0.07, rz + s * 4.85);
          sidewalk.receiveShadow = true;
          this.scene.add(sidewalk);
        }
      }
      for (let x = -WORLD_HALF_SIZE + 4; x <= WORLD_HALF_SIZE - 4; x += 6) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.03, 0.25), dashMat);
        dash.position.set(x, 0.09, rz);
        this.scene.add(dash);
      }
      // Crosswalk zebra stripes near intersections
      for (const ix of [-17.5, 17.5]) {
        for (let s = -2.6; s <= 2.6; s += 1.05) {
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.025, 0.55), crossMat);
          stripe.position.set(ix, 0.095, rz + s);
          this.scene.add(stripe);
        }
      }
    }

    for (const rx of [-22.5, 22.5]) {
      const road = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.08, WORLD_HALF_SIZE * 2), roadMat);
      road.position.set(rx, 0.04, 0);
      road.receiveShadow = true;
      this.scene.add(road);
    }

    // Live animated traffic light gantries at major intersections
    for (const inter of TRAFFIC_INTERSECTIONS) {
      const gx = buildTrafficLightGantry(inter.x - 4.4, inter.z - 4.2, 'x');
      this.scene.add(gx.group);
      this.trafficSignals.push(gx.handle);
      const gz = buildTrafficLightGantry(inter.x + 4.4, inter.z + 4.2, 'z');
      this.scene.add(gz.group);
      this.trafficSignals.push(gz.handle);
    }

    // Arched mountain road tunnel portals at East & West avenue ends
    this.scene.add(buildRoadTunnelPortal(-WORLD_HALF_SIZE + 2, 26, true));
    this.scene.add(buildRoadTunnelPortal(WORLD_HALF_SIZE - 2, 26, false));

    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(18.5, 19.5, 0.12, 36),
      new THREE.MeshStandardMaterial({
        color: 0xe6e2d5,
        map: this.textures.stoneMap,
        bumpMap: this.textures.stoneBump,
        bumpScale: 0.04,
        roughness: 0.78,
      }),
    );
    plaza.position.set(0, 0.03, -2);
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    const deckMat = new THREE.MeshStandardMaterial({
      color: 0xe2ddd0,
      map: this.textures.stoneMap,
      roughness: 0.72,
    });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.72 });
    const archMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.28, metalness: 0.65 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.8 });
    const pierMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.82 });
    const spanLen = RIVER_HALF_WIDTH * 2 + 2.4;
    for (const bx of BRIDGE_X_CENTERS) {
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(BRIDGE_HALF_WIDTH * 2, 0.42, spanLen),
        deckMat,
      );
      deck.position.set(bx, 0.18, RIVER_Z_CENTER);
      deck.receiveShadow = true;
      deck.castShadow = true;
      this.scene.add(deck);

      for (const s of [-1, 1]) {
        const railX = bx + s * (BRIDGE_HALF_WIDTH - 0.25);
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.95, spanLen - 0.4),
          railMat,
        );
        rail.position.set(railX, 0.72, RIVER_Z_CENTER);
        rail.castShadow = true;
        this.scene.add(rail);

        // Iconic suspension arch ribs + vertical steel hanger cables
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(spanLen * 0.47, 0.22, 8, 28, Math.PI),
          archMat,
        );
        arch.rotation.y = Math.PI / 2;
        arch.scale.set(1, 0.56, 1);
        arch.position.set(railX, 0.38, RIVER_Z_CENTER);
        arch.castShadow = true;
        this.scene.add(arch);

        for (let ci = -3; ci <= 3; ci++) {
          const cz = ci * 1.45;
          const norm = Math.min(0.95, Math.abs(cz) / (spanLen * 0.47));
          const ch = Math.max(0.6, Math.sqrt(1 - norm * norm) * spanLen * 0.47 * 0.56);
          const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, ch, 6), cableMat);
          cable.position.set(railX, 0.38 + ch * 0.5, RIVER_Z_CENTER + cz);
          this.scene.add(cable);
        }

        // Stone river abutment piers at north & south banks
        for (const ps of [-1, 1]) {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.85, 1.25), pierMat);
          pier.position.set(railX, -0.45, RIVER_Z_CENTER + ps * (RIVER_HALF_WIDTH + 0.8));
          pier.castShadow = true;
          this.scene.add(pier);
        }
      }
    }
  }

  private buildPlazaFountain(): void {
    const g = new THREE.Group();
    g.position.set(0, 0.08, 12.2);
    const marbleMat = new THREE.MeshStandardMaterial({
      color: 0xeef2f1,
      map: this.textures.stoneMap,
      bumpMap: this.textures.stoneBump,
      bumpScale: 0.03,
      roughness: 0.55,
      metalness: 0.08,
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.26, 12, 32), marbleMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.26;
    rim.castShadow = true;
    rim.receiveShadow = true;
    g.add(rim);

    const pool = new THREE.Mesh(
      new THREE.CylinderGeometry(2.45, 2.45, 0.18, 28),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, metalness: 0.55 }),
    );
    pool.position.y = 0.16;
    g.add(pool);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 1.55, 16), marbleMat);
    spire.position.y = 0.78;
    spire.castShadow = true;
    g.add(spire);

    const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.25, 0.28, 18), marbleMat);
    topBowl.position.y = 1.48;
    g.add(topBowl);

    const dropCount = 48;
    const dropPos = new Float32Array(dropCount * 3);
    for (let i = 0; i < dropCount; i++) {
      const a = (i / dropCount) * Math.PI * 2;
      const r = 0.25 + (i % 4) * 0.28;
      dropPos[i * 3] = Math.cos(a) * r;
      dropPos[i * 3 + 1] = 1.0 + Math.random() * 1.4;
      dropPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const dropGeo = new THREE.BufferGeometry();
    dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
    this.fountainDrops = new THREE.Points(
      dropGeo,
      new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.18, transparent: true, opacity: 0.8 }),
    );
    g.add(this.fountainDrops);
    this.scene.add(g);
  }

  private buildEnterableBuilding(b: BuildingCollider): THREE.Group {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    const t = WALL_THICKNESS;
    const h = b.height;
    const side = b.doorSide ?? 'south';
    const wallMat = new THREE.MeshStandardMaterial({
      color: b.color,
      map: this.textures.stoneMap,
      bumpMap: this.textures.stoneBump,
      bumpScale: 0.04,
      roughness: 0.68,
      metalness: 0.08,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: b.accent,
      roughness: 0.36,
      metalness: 0.38,
    });
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xd8dfe0,
      map: this.textures.stoneMap,
      roughness: 0.68,
    });

    // Interior floor tile
    const floor = new THREE.Mesh(new THREE.BoxGeometry(b.halfW * 2, 0.12, b.halfD * 2), floorMat);
    floor.position.y = 0.06;
    floor.receiveShadow = true;
    g.add(floor);

    const addWall = (w: number, d: number, px: number, pz: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      m.position.set(px, h / 2, pz);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    };

    const addSwingingDoors = (localZ: number, outwardSign: 1 | -1) => {
      const doorMat = new THREE.MeshStandardMaterial({
        color: b.kind === 'home' ? 0x7c4a26 : 0x334155,
        ...(b.kind === 'home' ? { map: this.textures.woodMap } : {}),
        roughness: b.kind === 'home' ? 0.65 : 0.32,
        metalness: b.kind === 'home' ? 0.08 : 0.55,
      });
      const glassPaneMat = new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        roughness: 0.1,
        metalness: 0.3,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.55,
      });
      const handleMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.22 });
      const leafW = DOOR_HALF_WIDTH - 0.06;

      const leftPivot = new THREE.Group();
      leftPivot.position.set(-DOOR_HALF_WIDTH, 0, localZ);
      const leftLeaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, 3.4, 0.14), doorMat);
      leftLeaf.position.set(leafW / 2, 1.7, 0);
      leftLeaf.castShadow = true;
      leftPivot.add(leftLeaf);
      const lGlass = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.6, 1.45, 0.17), glassPaneMat);
      lGlass.position.set(leafW / 2, 2.25, 0);
      leftPivot.add(lGlass);
      const lHandle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.26), handleMat);
      lHandle.position.set(leafW - 0.22, 1.35, 0);
      leftPivot.add(lHandle);

      const rightPivot = new THREE.Group();
      rightPivot.position.set(DOOR_HALF_WIDTH, 0, localZ);
      const rightLeaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, 3.4, 0.14), doorMat);
      rightLeaf.position.set(-leafW / 2, 1.7, 0);
      rightLeaf.castShadow = true;
      rightPivot.add(rightLeaf);
      const rGlass = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.6, 1.45, 0.17), glassPaneMat);
      rGlass.position.set(-leafW / 2, 2.25, 0);
      rightPivot.add(rGlass);
      const rHandle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.26), handleMat);
      rHandle.position.set(-(leafW - 0.22), 1.35, 0);
      rightPivot.add(rHandle);

      g.add(leftPivot, rightPivot);
      this.animatedDoors.push({
        hingeX: b.x,
        hingeZ: b.z + localZ + outwardSign * 0.4,
        leftPivot,
        rightPivot,
        openT: 0,
      });
    };

    const addDoorWallHorizontal = (pz: number) => {
      const segW = b.halfW - DOOR_HALF_WIDTH;
      addWall(segW, t, -(DOOR_HALF_WIDTH + segW / 2), pz);
      addWall(segW, t, DOOR_HALF_WIDTH + segW / 2, pz);
      // Architectural recessed stone lintel with bronze trim (replaces raw flat accent box)
      const lintel = new THREE.Mesh(
        new THREE.BoxGeometry(DOOR_HALF_WIDTH * 2 + 0.4, h - 3.55, t + 0.08),
        b.kind === 'academy' || b.kind === 'home' ? wallMat : accentMat,
      );
      lintel.position.set(0, 3.55 + (h - 3.55) / 2, pz);
      g.add(lintel);
      if (b.kind === 'home') {
        const homeArchTrim = new THREE.Mesh(
          new THREE.BoxGeometry(DOOR_HALF_WIDTH * 2 + 0.9, 0.24, t + 0.28),
          new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.65, roughness: 0.3 }),
        );
        homeArchTrim.position.set(0, 3.52, pz);
        g.add(homeArchTrim);
      }

      if (b.kind === 'academy') {
        const signFrame = new THREE.Mesh(
          new THREE.BoxGeometry(6.8, 2.15, 0.18),
          new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.72, roughness: 0.28 }),
        );
        signFrame.position.set(0, 5.25, pz + t * 0.55);
        g.add(signFrame);
        const signFace = new THREE.Mesh(
          new THREE.PlaneGeometry(6.45, 1.85),
          new THREE.MeshStandardMaterial({
            map: this.textures.academySignMap,
            roughness: 0.35,
            metalness: 0.12,
          }),
        );
        signFace.position.set(0, 5.25, pz + t * 0.55 + 0.1);
        g.add(signFace);
      }
      // All horizontal enterable buildings now feature proximity-activated double doors
      addSwingingDoors(pz, pz > 0 ? 1 : -1);
    };

    const addDoorWallVertical = (px: number) => {
      const segD = b.halfD - DOOR_HALF_WIDTH;
      addWall(t, segD, px, -(DOOR_HALF_WIDTH + segD / 2));
      addWall(t, segD, px, DOOR_HALF_WIDTH + segD / 2);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(t, h - 3.6, DOOR_HALF_WIDTH * 2), accentMat);
      lintel.position.set(px, 3.6 + (h - 3.6) / 2, 0);
      g.add(lintel);

      // Animated sliding/swinging vertical double glass doors (for Energy Station & Heritage Pavilion)
      const doorMat = new THREE.MeshPhysicalMaterial({
        color: b.kind === 'heritage' ? 0x92400e : 0x38bdf8,
        roughness: b.kind === 'heritage' ? 0.55 : 0.14,
        metalness: b.kind === 'heritage' ? 0.25 : 0.45,
        clearcoat: 0.85,
        transparent: b.kind !== 'heritage',
        opacity: b.kind === 'heritage' ? 1 : 0.65,
      });
      const leafW = DOOR_HALF_WIDTH - 0.06;
      const leftPivot = new THREE.Group();
      leftPivot.position.set(px, 0, -DOOR_HALF_WIDTH);
      const lLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.4, leafW), doorMat);
      lLeaf.position.set(0, 1.7, leafW / 2);
      leftPivot.add(lLeaf);

      const rightPivot = new THREE.Group();
      rightPivot.position.set(px, 0, DOOR_HALF_WIDTH);
      const rLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.4, leafW), doorMat);
      rLeaf.position.set(0, 1.7, -leafW / 2);
      rightPivot.add(rLeaf);

      g.add(leftPivot, rightPivot);
      this.animatedDoors.push({
        hingeX: b.x + px + (px > 0 ? 0.4 : -0.4),
        hingeZ: b.z,
        leftPivot,
        rightPivot,
        openT: 0,
      });
    };

    // North (-Z)
    if (side === 'north') addDoorWallHorizontal(-b.halfD + t / 2);
    else addWall(b.halfW * 2, t, 0, -b.halfD + t / 2);
    // South (+Z)
    if (side === 'south') addDoorWallHorizontal(b.halfD - t / 2);
    else addWall(b.halfW * 2, t, 0, b.halfD - t / 2);
    // West (-X)
    if (side === 'west') addDoorWallVertical(-b.halfW + t / 2);
    else addWall(t, b.halfD * 2, -b.halfW + t / 2, 0);
    // East (+X)
    if (side === 'east') addDoorWallVertical(b.halfW - t / 2);
    else addWall(t, b.halfD * 2, b.halfW - t / 2, 0);

    // Interior furniture: custom Player Home Showcase vs Academic Labs
    const deskMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      map: this.textures.woodMap,
      roughness: 0.52,
      metalness: 0.22,
    });

    if (b.kind === 'home') {
      this.homeFloorMat = new THREE.MeshStandardMaterial({
        color: 0xd97706,
        roughness: 0.78,
      });
      this.homeShowcaseGroup = new THREE.Group();
      g.add(this.homeShowcaseGroup);

      // 1. Scholar Study Desk (front-left)
      const deskGroup = new THREE.Group();
      const pDesk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 1.3), deskMat);
      pDesk.position.set(-3.2, 0.46, 2.2);
      pDesk.castShadow = true;
      deskGroup.add(pDesk);
      const laptop = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.55, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6 }),
      );
      laptop.position.set(-3.2, 1.18, 2.45);
      deskGroup.add(laptop);
      this.homeFurnitureMeshes.set('study-desk', deskGroup);
      this.homeShowcaseGroup.add(deskGroup);

      // 2. Knowledge Bookshelf (right wall)
      const shelfGroup = new THREE.Group();
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.8, 2.8), deskMat);
      shelf.position.set(b.halfW - 0.85, 1.4, 0.2);
      shelfGroup.add(shelf);
      const bMats = [0x0ea5e9, 0xf59e0b, 0x10b981, 0xbe123c].map(
        (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 }),
      );
      for (let r = 0; r < 3; r++) {
        for (let bi = 0; bi < 4; bi++) {
          const bk = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.44, 0.45),
            bMats[(r + bi) % bMats.length],
          );
          bk.position.set(b.halfW - 0.96, 0.72 + r * 0.74, -0.55 + bi * 0.5);
          shelfGroup.add(bk);
        }
      }
      this.homeFurnitureMeshes.set('bookshelf', shelfGroup);
      this.homeShowcaseGroup.add(shelfGroup);

      // 3. Home Star Telescope (left corner)
      const scopeGroup = new THREE.Group();
      const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.45, 1.4, 6), deskMat);
      tripod.position.set(-4.5, 0.7, -2.5);
      scopeGroup.add(tripod);
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.18, 1.3, 12),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.75, roughness: 0.28 }),
      );
      tube.position.set(-4.5, 1.55, -2.5);
      tube.rotation.x = 0.55;
      tube.rotation.z = -0.3;
      scopeGroup.add(tube);
      this.homeFurnitureMeshes.set('telescope-stand', scopeGroup);
      this.homeShowcaseGroup.add(scopeGroup);

      // 4. Trophy Showcase & Dynamic Golden Cups (back center)
      const trophyGroup = new THREE.Group();
      const cabinet = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 1.15, 0.95),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.45 }),
      );
      cabinet.position.set(0.6, 0.58, 4.1);
      trophyGroup.add(cabinet);
      this.homeTrophyMeshes.length = 0;
      for (let ti = 0; ti < 5; ti++) {
        const cup = new THREE.Group();
        cup.position.set(-0.9 + ti * 0.75, 1.25, 4.1);
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.18, 0.12, 12),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 }),
        );
        const bowl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.1, 0.34, 14),
          new THREE.MeshStandardMaterial({
            color: 0xfbbf24,
            emissive: 0xd97706,
            emissiveIntensity: 0.35,
            metalness: 0.85,
            roughness: 0.2,
          }),
        );
        bowl.position.y = 0.22;
        cup.add(base, bowl);
        cup.visible = false;
        this.homeTrophyMeshes.push(cup);
        trophyGroup.add(cup);
      }
      this.homeFurnitureMeshes.set('trophy-cabinet', trophyGroup);
      this.homeShowcaseGroup.add(trophyGroup);

      // 5. Buddy Docking Pad (right-front)
      const dockGroup = new THREE.Group();
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.8, 0.92, 0.16, 16),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.3 }),
      );
      pad.position.set(3.4, 0.12, -2.2);
      const glowRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.05, 8, 24),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 }),
      );
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.set(3.4, 0.22, -2.2);
      dockGroup.add(pad, glowRing);
      this.homeFurnitureMeshes.set('bot-dock', dockGroup);
      this.homeShowcaseGroup.add(dockGroup);

      // 6. Heritage Woven Rug (center floor)
      const rug = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.05, 3.8), this.homeFloorMat);
      rug.position.set(0, 0.145, 0.2);
      rug.receiveShadow = true;
      this.homeFurnitureMeshes.set('majlis-rug', rug);
      this.homeShowcaseGroup.add(rug);

      // Architectural Interior Finishing: warm pendant lamp + wall academy banner + glazed window frames
      const lampStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 1.3, 8),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 }),
      );
      lampStem.position.set(0, h - 0.8, 0.3);
      g.add(lampStem);
      const lampShade = new THREE.Mesh(
        new THREE.ConeGeometry(0.68, 0.42, 16, 1, true),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.55, side: THREE.DoubleSide }),
      );
      lampShade.position.set(0, h - 1.45, 0.3);
      g.add(lampShade);

      const bannerFrame = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 1.45, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55, metalness: 0.25 }),
      );
      bannerFrame.position.set(-2.6, 2.75, b.halfD - t - 0.06);
      g.add(bannerFrame);

      const homeGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        roughness: 0.12,
        metalness: 0.45,
        emissive: 0x0369a1,
        emissiveIntensity: 0.35,
      });
      for (const wx of [-4.4, 4.4]) {
        const winFrame = new THREE.Mesh(
          new THREE.BoxGeometry(2.38, 1.82, 0.14),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.4 }),
        );
        winFrame.position.set(wx, 2.7, -b.halfD - 0.03);
        g.add(winFrame);
        const winPane = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.58, 0.12), homeGlassMat);
        winPane.position.set(wx, 2.7, -b.halfD - 0.07);
        g.add(winPane);
        // Subtle window mullion crossbars
        const barH = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.08, 0.16), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }));
        barH.position.set(wx, 2.7, -b.halfD - 0.08);
        const barV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.62, 0.16), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }));
        barV.position.set(wx, 2.7, -b.halfD - 0.08);
        g.add(barH, barV);
        // Exterior wood shutters & flower boxes flanking home windows (north facade)
        const shutterMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.65 });
        for (const sx of [-1.28, 1.28]) {
          const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.65, 0.1), shutterMat);
          shutter.position.set(wx + sx, 2.7, -b.halfD - 0.08);
          g.add(shutter);
        }
        const planter = new THREE.Mesh(
          new THREE.BoxGeometry(2.3, 0.34, 0.45),
          new THREE.MeshStandardMaterial({ color: 0x7c4a26, map: this.textures.woodMap, roughness: 0.8 }),
        );
        planter.position.set(wx, 1.72, -b.halfD - 0.25);
        g.add(planter);
        const foliage = new THREE.Mesh(
          new THREE.BoxGeometry(2.05, 0.28, 0.32),
          new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.9 }),
        );
        foliage.position.set(wx, 1.98, -b.halfD - 0.25);
        g.add(foliage);
      }

      // Warm porch lanterns beside the Player Home double doorway
      const lanternMat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xfbbf24,
        emissiveIntensity: 0.85,
        roughness: 0.2,
      });
      this.lampBulbMats.push(lanternMat);
      for (const lx of [-DOOR_HALF_WIDTH - 0.55, DOOR_HALF_WIDTH + 0.55]) {
        const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.28), lanternMat);
        lantern.position.set(lx, 2.55, -b.halfD - 0.26);
        g.add(lantern);
      }

      // Second-story villa suite + pitched terracotta roof + front balcony facing North plaza
      const upperBody = new THREE.Mesh(
        new THREE.BoxGeometry(b.halfW * 1.48, 3.3, b.halfD * 1.28),
        wallMat,
      );
      upperBody.position.set(0, h + 1.65, 0.7);
      upperBody.castShadow = true;
      upperBody.receiveShadow = true;
      g.add(upperBody);

      const upperRoof = new THREE.Mesh(
        new THREE.ConeGeometry(b.halfW * 1.26, 2.55, 4),
        new THREE.MeshStandardMaterial({
          color: 0xc25e3c,
          map: this.textures.terracottaMap,
          roughness: 0.74,
        }),
      );
      upperRoof.rotation.y = Math.PI / 4;
      upperRoof.scale.set(1.06, 1, 0.92);
      upperRoof.position.set(0, h + 4.55, 0.7);
      upperRoof.castShadow = true;
      g.add(upperRoof);

      // Front balcony slab + glass balustrade + upper arched window
      const balcony = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.22, 2.0), floorMat);
      balcony.position.set(0, h + 0.14, -b.halfD + 1.2);
      g.add(balcony);
      const railGlass = new THREE.Mesh(
        new THREE.BoxGeometry(6.2, 0.95, 0.1),
        new THREE.MeshPhysicalMaterial({
          color: 0xbae6fd,
          transparent: true,
          opacity: 0.48,
          roughness: 0.12,
          clearcoat: 1.0,
        }),
      );
      railGlass.position.set(0, h + 0.72, -b.halfD + 0.28);
      g.add(railGlass);
      const upperWin = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.85, 0.12), homeGlassMat);
      upperWin.position.set(0, h + 1.55, 0.7 - b.halfD * 0.64 - 0.05);
      g.add(upperWin);
    } else {
      const bookColors = [0x0ea5e9, 0xf59e0b, 0x10b981, 0xec4899, 0x6366f1];
      for (const sx of [-b.halfW * 0.48, b.halfW * 0.48]) {
        const desk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 1.3), deskMat);
        desk.position.set(sx, 0.46, -b.halfD * 0.38);
        desk.castShadow = true;
        g.add(desk);
        const screen = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 0.65, 0.12),
          new THREE.MeshStandardMaterial({
            color: b.accent,
            emissive: b.accent,
            emissiveIntensity: 0.65,
            roughness: 0.2,
          }),
        );
        screen.position.set(sx, 1.22, -b.halfD * 0.38 - 0.3);
        g.add(screen);

        // Tall wooden bookshelf against side wall with colored books
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.7, 2.5), deskMat);
        shelf.position.set(sx < 0 ? -b.halfW + 0.78 : b.halfW - 0.78, 1.35, b.halfD * 0.18);
        shelf.castShadow = true;
        g.add(shelf);
        for (let row = 0; row < 3; row++) {
          for (let bi = 0; bi < 4; bi++) {
            const book = new THREE.Mesh(
              new THREE.BoxGeometry(0.32, 0.42, 0.42),
              new THREE.MeshStandardMaterial({ color: bookColors[(row * 2 + bi) % bookColors.length], roughness: 0.7 }),
            );
            book.position.set(
              sx < 0 ? -b.halfW + 0.92 : b.halfW - 0.92,
              0.7 + row * 0.72,
              b.halfD * 0.18 - 0.72 + bi * 0.48,
            );
            g.add(book);
          }
        }
      }
    }

    // Walkable flat rooftop deck
    const roofDeck = new THREE.Mesh(
      new THREE.BoxGeometry(b.halfW * 2 + 0.4, 0.32, b.halfD * 2 + 0.4),
      new THREE.MeshStandardMaterial({ color: 0xbac3c7, roughness: 0.78 }),
    );
    roofDeck.position.y = h - 0.12;
    roofDeck.receiveShadow = true;
    roofDeck.castShadow = true;
    g.add(roofDeck);

    // Parapet trim along roof edge
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(b.halfW * 2 + 0.6, 0.38, 0.35),
      accentMat,
    );
    trim.position.set(0, h + 0.2, b.halfD + 0.1);
    g.add(trim);
    const trimN = trim.clone();
    trimN.position.z = -b.halfD - 0.1;
    g.add(trimN);

    // Exterior walkable rooftop ramp (on East side for non-west doors)
    if (side !== 'west') {
      const rampLen = Math.hypot(b.halfD * 2, h);
      const ramp = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 0.28, rampLen),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65, metalness: 0.25 }),
      );
      ramp.position.set(b.halfW + 1.55, h / 2 - 0.1, 0);
      ramp.rotation.x = Math.atan2(h, b.halfD * 2);
      ramp.receiveShadow = true;
      ramp.castShadow = true;
      g.add(ramp);
      // Yellow safety rails on ramp
      const railMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, rampLen), railMat);
      rail.position.set(b.halfW + 2.85, h / 2 + 0.35, 0);
      rail.rotation.x = Math.atan2(h, b.halfD * 2);
      g.add(rail);
    }

    // Academy signature dome, holographic globe centerpiece & columns
    if (b.kind === 'academy') {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(4.6, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshPhysicalMaterial({
          color: 0x67e8f9,
          roughness: 0.08,
          metalness: 0.45,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
          transparent: true,
          opacity: 0.72,
        }),
      );
      dome.position.set(0, h + 0.1, -2.5);
      g.add(dome);
      const domeFinial = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65, 0),
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xd97706,
          emissiveIntensity: 0.55,
          metalness: 0.85,
          roughness: 0.2,
        }),
      );
      domeFinial.position.set(0, h + 5.15, -2.5);
      g.add(domeFinial);
      const domeRib = new THREE.Mesh(
        new THREE.TorusGeometry(4.62, 0.12, 8, 28, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.25 }),
      );
      domeRib.position.set(0, h + 0.1, -2.5);
      g.add(domeRib);

      // Glowing holographic knowledge globe inside main Academy atrium
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.9, 0.8, 16),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 }),
      );
      plinth.position.set(0, 0.45, -1.8);
      g.add(plinth);
      this.holoGlobe = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.88, 1),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.95,
          wireframe: true,
        }),
      );
      this.holoGlobe.position.set(0, 2.0, -1.8);
      g.add(this.holoGlobe);

      const colMat = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        map: this.textures.stoneMap,
        roughness: 0.55,
      });
      for (const cx of [-6.5, -3.8, 3.8, 6.5]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 5.2, 14), colMat);
        col.position.set(cx, 2.6, b.halfD + 1.15);
        col.castShadow = true;
        g.add(col);
      }

      // Authentic Academy classroom chalkboard (Arabic/STEM formulas) & student desk rows
      const boardFrame = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 2.55, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x7c4a26, map: this.textures.woodMap, roughness: 0.65 }),
      );
      boardFrame.position.set(0, 2.65, -b.halfD + t + 0.12);
      g.add(boardFrame);
      const boardFace = new THREE.Mesh(
        new THREE.PlaneGeometry(5.25, 2.2),
        new THREE.MeshStandardMaterial({ map: this.textures.chalkboardMap, roughness: 0.88 }),
      );
      boardFace.position.set(0, 2.65, -b.halfD + t + 0.22);
      g.add(boardFace);

      const studentWood = new THREE.MeshStandardMaterial({
        color: 0x9c6b3f,
        map: this.textures.woodMap,
        roughness: 0.72,
      });
      const chairMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55 });
      for (const rx of [-5.8, -3.2, 3.2, 5.8]) {
        for (const rz of [0.8, 3.6]) {
          const sDesk = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.72, 0.82), studentWood);
          sDesk.position.set(rx, 0.36, rz);
          sDesk.castShadow = true;
          const sChair = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.45, 0.52), chairMat);
          sChair.position.set(rx, 0.23, rz + 0.78);
          g.add(sDesk, sChair);
        }
      }

      // Academy Outdoor Sports Court (East courtyard, clear of avenues & river)
      this.scene.add(buildAcademySportsCourt(this.textures));
    } else if (b.kind === 'energy') {
      const solarMat = new THREE.MeshStandardMaterial({
        map: this.textures.solarMap,
        roughness: 0.18,
        metalness: 0.7,
      });
      const array = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.18, 4.2), solarMat);
      array.position.set(-2.2, h + 1.1, -1.5);
      array.rotation.x = 0.28;
      g.add(array);
    }

    return g;
  }

  private buildDistrictBuildings(): void {
    for (const b of CITY_BUILDINGS) {
      if (b.enterable) {
        this.scene.add(this.buildEnterableBuilding(b));
        continue;
      }
      const g = new THREE.Group();
      g.position.set(b.x, 0, b.z);

      const wallMat = new THREE.MeshStandardMaterial({
        color: b.color,
        map: b.kind === 'tower' || b.kind === 'lab' || b.kind === 'house' ? this.textures.windowMap : this.textures.stoneMap,
        emissive: 0xffd27a,
        emissiveMap:
          b.kind === 'tower' || b.kind === 'lab' || b.kind === 'house'
            ? this.textures.windowEmissiveMap
            : null,
        emissiveIntensity: 0,
        roughness: b.kind === 'tower' ? 0.32 : 0.74,
        metalness: b.kind === 'tower' ? 0.4 : 0.08,
      });
      if (wallMat.emissiveMap) this.buildingWindowMats.push(wallMat);

      const body = new THREE.Mesh(new THREE.BoxGeometry(b.halfW * 2, b.height, b.halfD * 2), wallMat);
      body.position.y = b.height / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(b.halfW * 2 + 0.6, 0.55, b.halfD * 2 + 0.6),
        new THREE.MeshStandardMaterial({ color: b.accent, roughness: 0.45, metalness: 0.3 }),
      );
      roof.position.y = b.height + 0.25;
      roof.castShadow = true;
      g.add(roof);

      // Architectural tower setbacks, rooftop HVAC penthouses, and blinking red spire beacons
      if (b.kind === 'tower') {
        const setback = new THREE.Mesh(
          new THREE.BoxGeometry(b.halfW * 1.38, 2.4, b.halfD * 1.38),
          wallMat,
        );
        setback.position.y = b.height + 1.45;
        setback.castShadow = true;
        g.add(setback);
        const capTrim = new THREE.Mesh(
          new THREE.BoxGeometry(b.halfW * 1.46, 0.32, b.halfD * 1.46),
          new THREE.MeshStandardMaterial({ color: b.accent, roughness: 0.35, metalness: 0.55 }),
        );
        capTrim.position.y = b.height + 2.75;
        g.add(capTrim);
        const spire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.22, 4.4, 8),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 }),
        );
        spire.position.y = b.height + 5.0;
        g.add(spire);
        const beaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
        this.towerBeacons.push(beaconMat);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), beaconMat);
        beacon.position.y = b.height + 7.25;
        g.add(beacon);
      }

      if (b.kind === 'observatory') {
        this.observatoryDome = new THREE.Group();
        this.observatoryDome.position.y = b.height + 0.4;
        const obsSphere = new THREE.Mesh(
          new THREE.SphereGeometry(4.8, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.7 }),
        );
        this.observatoryDome.add(obsSphere);
        const slot = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 3.6, 5.2),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }),
        );
        slot.position.set(0, 2.1, 2.2);
        this.observatoryDome.add(slot);
        g.add(this.observatoryDome);
      }

      this.scene.add(g);
    }

    const poleMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.45 });
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 });
    for (const [tx, tz] of [
      [58, 24],
      [64, 34],
      [34, 48],
    ]) {
      const base = new THREE.Group();
      base.position.set(tx, 0, tz);
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.52, 16, 10), poleMat);
      tower.position.y = 8;
      tower.castShadow = true;
      base.add(tower);
      const rotor = new THREE.Group();
      rotor.position.set(0, 16, 0.65);
      for (let k = 0; k < 3; k++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.12), bladeMat);
        blade.position.y = 2.6;
        const arm = new THREE.Group();
        arm.rotation.z = (k * Math.PI * 2) / 3;
        arm.add(blade);
        rotor.add(arm);
      }
      base.add(rotor);
      this.turbineRotors.push(rotor);
      this.scene.add(base);
    }
  }

  private buildVillageCottages(): void {
    // 4 scenic village cottages with pitched terracotta roofs & glowing windows outside roads
    const spots: [number, number, number][] = [
      [-68, 42, 0.2],
      [44, 54, -0.35],
      [-54, -52, 0.4],
      [48, -54, -0.25],
    ];
    const plasterMat = new THREE.MeshStandardMaterial({
      color: 0xf4ede0,
      map: this.textures.stoneMap,
      roughness: 0.85,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0xc25e3c,
      map: this.textures.terracottaMap,
      roughness: 0.76,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x7c5333,
      map: this.textures.woodMap,
      roughness: 0.88,
    });
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xffb347,
      emissiveIntensity: 0.15,
      roughness: 0.25,
    });
    this.buildingWindowMats.push(winMat);

    for (const [vx, vz, rot] of spots) {
      const g = new THREE.Group();
      g.position.set(vx, 0, vz);
      g.rotation.y = rot;
      const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.2, 4.8), plasterMat);
      body.position.y = 1.6;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.5, 2.3, 4), roofMat);
      roof.position.y = 4.35;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      g.add(roof);

      const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.15), woodMat);
      door.position.set(0, 0.95, 2.42);
      g.add(door);

      const awning = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.9), roofMat);
      awning.position.set(0, 2.0, 2.75);
      awning.rotation.x = 0.28;
      g.add(awning);

      for (const sx of [-1.65, 1.65]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.14), winMat);
        win.position.set(sx, 1.75, 2.42);
        g.add(win);
      }
      this.scene.add(g);
    }
  }

  private buildExtendedBiomes(): void {
    this.extendedBiomesGroup = new THREE.Group();

    // Organic sculpted multi-ridge mountains with vertex-colored elevation strata
    const peaks: [number, number, number, number][] = [
      [-92, -108, 34, 48],
      [-48, -118, 40, 62],
      [8, -124, 38, 56],
      [58, -114, 36, 52],
      [108, -92, 32, 46],
      [-118, -54, 30, 42],
      [122, -26, 28, 38],
      [-116, 48, 26, 34],
      [112, 78, 30, 40],
    ];
    peaks.forEach(([px, pz, rad, h], idx) => {
      const mtn = buildSculptedMountain(rad, h, idx + 1);
      mtn.position.set(px, h * 0.44 - 1.5, pz);
      this.extendedBiomesGroup.add(mtn);
    });

    // Animated Cliff Waterfall plunging into a turquoise basin + sandy Beach Cove
    const wf = buildWaterfallAndCliff(this.textures);
    this.waterfallHandle = wf.handle;
    this.extendedBiomesGroup.add(wf.group);
    this.extendedBiomesGroup.add(buildCoastalBeachCove(this.textures));

    // Multi-tiered Instanced Pine Forest Groves with per-instance color diversity
    const pineSpots: [number, number, number][] = [];
    const anchors: [number, number, number][] = [
      [-72, -74, 18],
      [74, -68, 16],
      [-78, 18, 14],
      [78, 20, 14],
      [-68, 72, 16],
      [68, 74, 16],
    ];
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (const [ax, az, count] of anchors) {
      for (let i = 0; i < count; i++) {
        const ang = rng() * Math.PI * 2;
        const dist = 5 + rng() * 19;
        const tx = ax + Math.cos(ang) * dist;
        const tz = az + Math.sin(ang) * dist;
        if (Math.abs(tz - RIVER_Z_CENTER) < RIVER_HALF_WIDTH + 4) continue;
        pineSpots.push([tx, tz, 0.85 + rng() * 0.55]);
      }
    }
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.92 });
    const leafLowerGeo = new THREE.ConeGeometry(2.0, 3.2, 8);
    const leafUpperGeo = new THREE.ConeGeometry(1.45, 3.0, 8);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pineSpots.length);
    const leavesLower = new THREE.InstancedMesh(leafLowerGeo, leafMat, pineSpots.length);
    const leavesUpper = new THREE.InstancedMesh(leafUpperGeo, leafMat, pineSpots.length);
    const dummy = new THREE.Object3D();
    const treeCol = new THREE.Color();
    const greens = [0x1f5940, 0x2a6c48, 0x357a4c, 0x26543d];
    pineSpots.forEach(([x, z, s], idx) => {
      dummy.position.set(x, 1.1 * s, z);
      dummy.scale.set(s, s, s);
      dummy.rotation.y = idx * 0.7;
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(x, 3.0 * s, z);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      leavesLower.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(x, 4.9 * s, z);
      dummy.scale.set(s, s * 1.05, s);
      dummy.updateMatrix();
      leavesUpper.setMatrixAt(idx, dummy.matrix);

      treeCol.setHex(greens[idx % greens.length]);
      leavesLower.setColorAt(idx, treeCol);
      treeCol.offsetHSL(0.01, 0.02, 0.04);
      leavesUpper.setColorAt(idx, treeCol);
    });
    trunks.instanceMatrix.needsUpdate = true;
    leavesLower.instanceMatrix.needsUpdate = true;
    leavesUpper.instanceMatrix.needsUpdate = true;
    if (leavesLower.instanceColor) leavesLower.instanceColor.needsUpdate = true;
    if (leavesUpper.instanceColor) leavesUpper.instanceColor.needsUpdate = true;
    this.extendedBiomesGroup.add(trunks, leavesLower, leavesUpper);

    // Solar Research Outpost (NE plateau)
    const solarFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.25, metalness: 0.7, emissive: 0x0ea5e9, emissiveIntensity: 0.14 });
    const solarStandMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.6 });
    for (let i = 0; i < 4; i++) {
      const px = 64 + (i % 2) * 5.2;
      const pz = -4 + Math.floor(i / 2) * 5.2;
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.8, 6), solarStandMat);
      stand.position.set(px, 0.9, pz);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.12, 2.2), solarFrameMat);
      panel.position.set(px, 1.85, pz);
      panel.rotation.x = 0.38;
      this.solarPanels.push(panel);
      this.extendedBiomesGroup.add(stand, panel);
    }

    this.scene.add(this.extendedBiomesGroup);
  }

  private buildLivingLandmarksAndTransit(): void {
    const group = new THREE.Group();

    // 1. Sabaean Archaeological Ruins & Desert Oasis (SE Biome around 58, 58)
    const sandPatch = new THREE.Mesh(
      new THREE.CylinderGeometry(20, 22, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: 0xe6cf9a, map: this.textures.sandMap, roughness: 0.94 }),
    );
    sandPatch.position.set(58, 0.03, 58);
    sandPatch.receiveShadow = true;
    group.add(sandPatch);

    const oasisPool = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 5.5, 0.16, 20),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.15, metalness: 0.4 }),
    );
    oasisPool.position.set(48, 0.08, 66);
    group.add(oasisPool);

    const sabaeanStoneMat = new THREE.MeshStandardMaterial({
      color: 0xdcc9a2,
      map: this.textures.stoneMap,
      bumpMap: this.textures.stoneBump,
      bumpScale: 0.05,
      roughness: 0.8,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.78, roughness: 0.28 });
    for (let i = 0; i < 6; i++) {
      const px = 49 + (i % 3) * 3.8;
      const pz = 51 + Math.floor(i / 3) * 4.4;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.42, 1.35), sabaeanStoneMat);
      plinth.position.set(px, 0.21, pz);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.6, 0.95), sabaeanStoneMat);
      pillar.position.set(px, 2.3, pz);
      pillar.castShadow = true;
      const capital = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.34, 1.26), bronzeMat);
      capital.position.set(px, 4.68, pz);
      group.add(plinth, pillar, capital);
    }
    const archLintel = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.85, 1.2), sabaeanStoneMat);
    archLintel.position.set(52.8, 5.15, 51);
    archLintel.castShadow = true;
    const friezeBand = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.22, 1.26), bronzeMat);
    friezeBand.position.set(52.8, 5.15, 51);
    group.add(archLintel, friezeBand);

    // Date Palm Trees around the Sabaean Oasis Pool
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5432, map: this.textures.woodMap, roughness: 0.9 });
    const palmFrondMat = new THREE.MeshStandardMaterial({ color: 0x2f7d3a, roughness: 0.85 });
    for (const [ox, oz] of [
      [42, 65],
      [44, 72],
      [53, 71],
    ]) {
      const palm = new THREE.Group();
      palm.position.set(ox, 0, oz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 4.4, 8), palmTrunkMat);
      trunk.position.y = 2.2;
      trunk.rotation.z = 0.08;
      palm.add(trunk);
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.3, 5), palmFrondMat);
        frond.position.set(Math.cos((f * Math.PI) / 3) * 0.95, 4.35, Math.sin((f * Math.PI) / 3) * 0.95);
        frond.rotation.z = -Math.PI * 0.35;
        frond.rotation.y = -(f * Math.PI) / 3;
        palm.add(frond);
      }
      group.add(palm);
    }

    // 2. Rtiqa Sky-Port Helipad & Control Radar (NE Biome around 54, -56)
    const padDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.6, 0.22, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.45 }),
    );
    padDisc.position.set(54, 0.11, -56);
    padDisc.receiveShadow = true;
    group.add(padDisc);
    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(5.6, 6.2, 28),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.75, side: THREE.DoubleSide }),
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.set(54, 0.24, -56);
    group.add(padRing);

    // Parked twin-engine jet at the Sky-Port apron + orbiting jet cruising high overhead
    const parkedJet = buildJetAirplane();
    parkedJet.position.set(62, 1.25, -43);
    parkedJet.rotation.y = -Math.PI * 0.62;
    parkedJet.scale.setScalar(0.86);
    group.add(parkedJet);

    this.cruisingJet = buildJetAirplane();
    this.cruisingJet.position.set(78, 48, 0);
    this.scene.add(this.cruisingJet);

    // 3. West River Harbor Port Jetty & Crane (-68, 14)
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x9c6e44, map: this.textures.woodMap, roughness: 0.85 });
    const jetty = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.32, 4.4), woodMat);
    jetty.position.set(-67, 0.24, RIVER_Z_CENTER - 2.6);
    jetty.castShadow = true;
    group.add(jetty);
    const craneMast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.35, 6.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.55 }),
    );
    craneMast.position.set(-66, 3.25, RIVER_Z_CENTER - 4.2);
    const craneArm = new THREE.Mesh(
      new THREE.BoxGeometry(5.4, 0.35, 0.35),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.55 }),
    );
    craneArm.position.set(-64.2, 6.3, RIVER_Z_CENTER - 3.6);
    group.add(craneMast, craneArm);

    // 4. Perimeter Electric Sky-Train Rail Loop & Animated 3-Car Metro (Rideable via [V])
    const railMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.35 });
    const trackLenX = TRAIN_LOOP_HALF_X * 2;
    const trackLenZ = TRAIN_LOOP_HALF_Z * 2;
    for (const tz of [-TRAIN_LOOP_HALF_Z, TRAIN_LOOP_HALF_Z]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(trackLenX, 0.14, 1.5), railMat);
      rail.position.set(0, 0.08, tz);
      group.add(rail);
    }
    for (const tx of [-TRAIN_LOOP_HALF_X, TRAIN_LOOP_HALF_X]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, trackLenZ), railMat);
      rail.position.set(tx, 0.08, 0);
      group.add(rail);
    }

    this.trainGroup = new THREE.Group();
    const trainBodyMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.22, metalness: 0.58 });
    const trainAccentMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
    });
    const trainGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0c4a6e,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      roughness: 0.1,
      metalness: 0.5,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.28,
    });
    for (const cz of [-4.6, 0, 4.6]) {
      const car = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.25, 4.15), trainBodyMat);
      car.position.set(0, 1.28, cz);
      car.castShadow = true;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.32, 4.18), trainAccentMat);
      stripe.position.set(0, 1.38, cz);
      const winStrip = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.65, 3.3), trainGlassMat);
      winStrip.position.set(0, 1.85, cz);
      this.trainGroup.add(car, stripe, winStrip);
    }
    const headlamp = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.24, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 1.2 }),
    );
    headlamp.position.set(0, 1.05, 6.72);
    const pantograph = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.42, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 }),
    );
    pantograph.position.set(0, 2.62, 0);
    this.trainGroup.add(headlamp, pantograph);
    const mergedTrain = batchStaticMeshesByMaterial(this.trainGroup, new Set(), undefined, this.trainGroup);
    if (mergedTrain.mergedMeshes > 0) {
      this.trainGroup.add(mergedTrain.group);
    }
    group.add(this.trainGroup);

    // 5. Autonomous Interactive NPCs (Scholars, Mentors, Archaeologists, Attendants)
    for (const def of WORLD_NPCS) {
      const shortName = def.nameAr.split('—')[0].trim();
      const rig = createNpcRig(def.role, def.colorHex, this.textures.contactShadow, shortName);
      rig.root.position.set(def.homeX, 0, def.homeZ);
      rig.resonanceRing.visible = true;
      (rig.resonanceRing.material as THREE.MeshBasicMaterial).color.set(def.colorHex);
      group.add(rig.root);
      this.npcRigs.set(def.id, { rig, def, lastX: def.homeX, lastZ: def.homeZ, curX: def.homeX, curZ: def.homeZ });
    }

    // 6. Hidden World Knowledge Relics
    for (const relic of WORLD_RELICS) {
      const rg = new THREE.Group();
      rg.position.set(relic.x, 0, relic.z);
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.6, 0.4, 12),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 }),
      );
      ped.position.y = 0.2;
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.48, 0),
        new THREE.MeshStandardMaterial({
          color: relic.colorHex,
          emissive: relic.colorHex,
          emissiveIntensity: 0.9,
          roughness: 0.18,
          metalness: 0.35,
        }),
      );
      crystal.name = 'relic-crystal';
      crystal.position.y = 1.15;
      rg.add(ped, crystal);
      group.add(rg);
      this.relicMeshes.set(relic.id, rg);
    }

    this.scene.add(group);
  }

  public syncHomeShowcase(homeState: PlayerHomeState, buddySkin?: BuddySkinId): void {
    if (this.homeFloorMat) {
      const themeColor =
        homeState.theme === 'sky-observatory'
          ? 0x0284c7
          : homeState.theme === 'heritage-majlis'
            ? 0x9f1239
            : 0xd97706;
      this.homeFloorMat.color.setHex(themeColor);
    }
    for (const [fid, obj] of this.homeFurnitureMeshes.entries()) {
      obj.visible = homeState.placedFurniture.includes(fid);
    }
    const trophyCount = Math.min(this.homeTrophyMeshes.length, homeState.earnedTrophies.length);
    this.homeTrophyMeshes.forEach((cup, idx) => {
      cup.visible = idx < trophyCount;
    });
    for (const [rid, rg] of this.relicMeshes.entries()) {
      rg.visible = !homeState.discoveredRelics.includes(rid);
    }
    if (buddySkin && buddySkin !== this.currentBuddySkin) {
      this.currentBuddySkin = buddySkin;
      this.scene.remove(this.companionDrone);
      this.companionDrone = createCompanionDrone(buddySkin);
      this.scene.add(this.companionDrone);
    }
  }

  private createNameSprite(text: string, colorHex: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(11, 22, 28, 0.86)';
      ctx.fillRect(10, 12, 236, 40);
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 3;
      ctx.strokeRect(10, 12, 236, 40);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 22px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text.slice(0, 18), 128, 33);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(3.2, 0.8, 1);
    sprite.position.set(0, 2.95, 0);
    return sprite;
  }

  public setRemotePlayers(players: RemotePlayerState[]): void {
    const seen = new Set<string>();
    for (const rp of players) {
      seen.add(rp.id);
      let entry = this.remoteRigs.get(rp.id);
      if (!entry) {
        const rig = createExplorerRig(
          {
            skinColor: '#c98a60',
            hairColor: '#1e2228',
            jacketColor: rp.jacketColor || '#0ea5e9',
            pantsColor: '#25323f',
            headwear: 'cap',
            eyewear: 'none',
          },
          'adventurer-pack',
          this.textures.contactShadow,
        );
        const labelSprite = this.createNameSprite(rp.displayName, '#38bdf8');
        rig.root.add(labelSprite);
        rig.root.position.set(rp.x, rp.y, rp.z);
        this.remoteGroup.add(rig.root);
        entry = {
          rig,
          target: new THREE.Vector3(rp.x, rp.y, rp.z),
          targetHeading: rp.heading,
          jacketColor: rp.jacketColor,
          labelSprite,
        };
        this.remoteRigs.set(rp.id, entry);
      }
      entry.target.set(rp.x, rp.y, rp.z);
      entry.targetHeading = rp.heading;
      entry.rig.root.visible = rp.status !== 'eliminated';
      entry.rig.resonanceRing.visible = true;
      (entry.rig.resonanceRing.material as THREE.MeshBasicMaterial).color.set(RESONANCE_META[rp.resonance].color);
    }

    for (const [id, entry] of this.remoteRigs.entries()) {
      if (!seen.has(id)) {
        this.remoteGroup.remove(entry.rig.root);
        entry.labelSprite.material.map?.dispose();
        entry.labelSprite.material.dispose();
        if (entry.chatSprite) {
          entry.chatSprite.material.map?.dispose();
          entry.chatSprite.material.dispose();
        }
        this.remoteRigs.delete(id);
      }
    }
  }

  public showRemoteSpeechBubble(playerId: string, text: string): void {
    const entry = this.remoteRigs.get(playerId);
    if (!entry) return;
    if (entry.chatSprite) {
      entry.rig.root.remove(entry.chatSprite);
      entry.chatSprite.material.map?.dispose();
      entry.chatSprite.material.dispose();
    }
    const bubble = this.createNameSprite(text.slice(0, 22), '#fbbf24');
    bubble.position.set(0, 3.8, 0);
    entry.rig.root.add(bubble);
    entry.chatSprite = bubble;
    entry.chatExpiresAt = this.elapsed + 3.8;
  }

  public isPlayerClimbing(): boolean {
    return this.isClimbing;
  }

  private getClimbableRoofHeight(x: number, z: number): number | null {
    for (const b of CITY_BUILDINGS) {
      const margin = 1.45;
      const inOuter =
        x >= b.x - b.halfW - margin &&
        x <= b.x + b.halfW + margin &&
        z >= b.z - b.halfD - margin &&
        z <= b.z + b.halfD + margin;
      const inInner =
        x >= b.x - b.halfW + 0.6 &&
        x <= b.x + b.halfW - 0.6 &&
        z >= b.z - b.halfD + 0.6 &&
        z <= b.z + b.halfD - 0.6;
      if (inOuter && !inInner) {
        return b.height;
      }
    }
    return null;
  }

  private buildRecallStations(): void {
    for (const st of RECALL_STATIONS) {
      const g = new THREE.Group();
      g.position.set(st.x, 0, st.z);

      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 2.9, 0.3, 18),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.7 }),
      );
      pad.position.y = 0.15;
      pad.receiveShadow = true;
      g.add(pad);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.1, 0.12, 10, 28),
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x10b981,
          emissiveIntensity: 0.9,
          roughness: 0.2,
        }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.42;
      g.add(ring);
      this.recallRings.push(ring);

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.45, 2.4, 10),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.75 }),
      );
      pillar.position.set(0, 1.2, -1.6);
      g.add(pillar);

      const holoBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 1.2, 9, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x10b981,
          transparent: true,
          opacity: 0.18,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      holoBeam.position.y = 4.6;
      g.add(holoBeam);

      this.scene.add(g);
    }
  }

  private buildMysteryShrines(): void {
    for (const mz of MYSTERY_ZONES) {
      const g = new THREE.Group();
      g.position.set(mz.x, 0, mz.z);

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.48, 0.42, 8),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.62 }),
      );
      base.position.y = 0.21;
      base.receiveShadow = true;
      base.castShadow = true;
      g.add(base);

      const crystalMat = new THREE.MeshStandardMaterial({
        color: mz.colorHex,
        emissive: mz.colorHex,
        emissiveIntensity: 1.05,
        roughness: 0.16,
        metalness: 0.45,
      });
      const crystal = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), crystalMat);
      crystal.name = 'mystery-crystal';
      crystal.position.y = 1.65;
      crystal.castShadow = true;
      g.add(crystal);

      const runeRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.25, 0.06, 8, 28),
        new THREE.MeshStandardMaterial({
          color: mz.colorHex,
          emissive: mz.colorHex,
          emissiveIntensity: 0.9,
          roughness: 0.25,
        }),
      );
      runeRing.name = 'mystery-ring';
      runeRing.rotation.x = Math.PI * 0.36;
      runeRing.position.y = 1.55;
      g.add(runeRing);

      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.72, 16, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: mz.colorHex,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      beam.name = 'mystery-beam';
      beam.position.y = 8.2;
      g.add(beam);

      this.scene.add(g);
      this.mysteryMeshes.set(mz.id, g);
    }
  }

  private buildCityIncidentBeacons(): void {
    for (const inc of CITY_INCIDENTS_SEED) {
      const g = new THREE.Group();
      g.position.set(inc.x, 0, inc.z);
      const col = new THREE.Color(inc.colorHex).getHex();
      g.userData.baseColor = col;

      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.15, 0.24, 10),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 }),
      );
      pad.position.y = 0.12;
      g.add(pad);

      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.46, 0),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 1.0,
          roughness: 0.2,
          metalness: 0.4,
        }),
      );
      orb.name = 'inc-orb';
      orb.position.y = 2.85;
      g.add(orb);

      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.65, 11, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      beam.name = 'inc-beam';
      beam.position.y = 5.6;
      g.add(beam);

      this.scene.add(g);
      this.incidentBeacons.set(inc.id, g);
    }
  }

  private buildHarborLighthouse(): void {
    const g = new THREE.Group();
    g.position.set(-72, 0, 21.5);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.5, 1.4, 12),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78 }),
    );
    base.position.y = 0.7;
    base.castShadow = true;
    g.add(base);

    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.8, 12.2, 14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 }),
    );
    tower.position.y = 7.2;
    tower.castShadow = true;
    g.add(tower);

    const band1 = new THREE.Mesh(
      new THREE.CylinderGeometry(1.52, 1.66, 2.1, 14),
      new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.48 }),
    );
    band1.position.y = 5.4;
    const band2 = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.38, 1.8, 14),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.48 }),
    );
    band2.position.y = 9.8;
    g.add(band1, band2);

    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.05, 1.5, 12),
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xfde047,
        emissiveIntensity: 0.95,
        roughness: 0.12,
      }),
    );
    lantern.position.y = 13.8;
    g.add(lantern);

    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(1.45, 1.6, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 }),
    );
    cap.position.y = 15.3;
    g.add(cap);

    const beamPivot = new THREE.Group();
    beamPivot.position.y = 13.8;
    const beamCone = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 14, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beamCone.rotation.z = Math.PI / 2;
    beamCone.position.x = 7.2;
    beamPivot.add(beamCone);
    this.lighthouseBeamPivot = beamPivot;
    g.add(beamPivot);

    this.scene.add(g);
  }

  private buildWorldLabStations(): void {
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.75 });
    for (const st of WORLD_LAB_STATIONS) {
      const grp = new THREE.Group();
      grp.position.set(st.x, 0, st.z);
      const col = new THREE.Color(st.colorHex);

      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.35, 0.85, 8), baseMat);
      pedestal.position.y = 0.42;
      pedestal.castShadow = true;
      pedestal.receiveShadow = true;
      grp.add(pedestal);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.25, 0.07, 8, 28),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8 }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.14;
      grp.add(ring);

      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 0),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.7,
          roughness: 0.2,
          metalness: 0.5,
        }),
      );
      orb.position.y = 1.65;
      grp.add(orb);

      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.42, 2.8, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
      );
      beam.position.y = 2.2;
      grp.add(beam);

      this.labStations.push({ id: st.id, discipline: st.discipline, x: st.x, z: st.z, group: grp, orb, ring });
      this.scene.add(grp);
    }
  }

  /**
   * Adds lightweight shared-geometry floating Knowledge District Beacon Crystals
   * above the city's primary educational landmarks for spatial wayfinding from
   * street level and during airship/parachute descent.
   */
  private buildDistrictBeaconCrystals(): void {
    const landmarkColors: Record<string, number> = {
      'academy-main': 0x14b8a6,
      'lib-main': 0xfbbf24,
      'lab-hangar': 0x38bdf8,
      'energy-core': 0xa78bfa,
      'player-home': 0x4ade80,
    };
    const crystalGeo = new THREE.OctahedronGeometry(0.95, 0);
    const ringGeo = new THREE.TorusGeometry(1.55, 0.1, 8, 28);
    let idx = 0;
    for (const b of CITY_BUILDINGS) {
      const hex = landmarkColors[b.id];
      if (!hex) continue;
      const baseY = b.height + 2.6;
      const crystalMat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.72,
        roughness: 0.18,
        metalness: 0.55,
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.65,
      });
      const crystal = new THREE.Mesh(crystalGeo, crystalMat);
      crystal.position.set(b.x, baseY, b.z);
      crystal.scale.set(0.85, 1.35, 0.85);
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(b.x, b.height + 0.55, b.z);
      this.scene.add(crystal, ring);
      this.districtBeacons.push({ crystal, ring, baseY, phase: idx * 1.35 });
      idx++;
    }
  }

  /**
   * Builds live, interactive 3D scientific simulation rigs directly inside the
   * Academy plaza so players watch beams bend, Ohm coils pulse, and torque
   * levers tilt in real time as they adjust physical parameters.
   */
  private buildInWorldPhysicsRigs(): void {
    const pedestalGeo = new THREE.CylinderGeometry(1.05, 1.25, 0.45, 12);
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.38,
      metalness: 0.7,
    });
    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.3,
      metalness: 0.85,
    });
    const mirrorGlassMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.95,
    });
    const groundRingGeo = new THREE.RingGeometry(1.55, 1.78, 32);

    for (const def of getAllInWorldRigs()) {
      const state = evaluateRigState(def, def.defaultVal);
      const group = new THREE.Group();
      group.name = `physics-rig-${def.id}`;
      group.position.set(def.x, 0, def.z);

      const indicatorMat = new THREE.MeshStandardMaterial({
        color: state.colorHex,
        emissive: state.colorHex,
        emissiveIntensity: state.calibrated ? 1.25 : 0.72,
        roughness: 0.2,
        metalness: 0.4,
      });

      const base = new THREE.Mesh(pedestalGeo, steelMat);
      base.position.y = 0.22;
      base.castShadow = true;
      base.receiveShadow = true;
      group.add(base);

      const groundRing = new THREE.Mesh(
        groundRingGeo,
        new THREE.MeshBasicMaterial({
          color: def.discipline === 'optics' ? 0x38bdf8 : def.discipline === 'electricity' ? 0xfacc15 : 0xfb923c,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      groundRing.rotation.x = -Math.PI / 2;
      groundRing.position.y = 0.04;
      group.add(groundRing);

      const pivot = new THREE.Group();
      let beamOut: THREE.Mesh | undefined;
      let beamOutPivot: THREE.Group | undefined;
      let ring: THREE.Mesh | undefined;

      if (def.kind === 'mirror_bench') {
        pivot.position.set(0, 1.35, 0);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.2, 0.14), steelMat);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.04, 0.17), mirrorGlassMat);
        pivot.add(frame, glass);
        group.add(pivot);

        const beamIn = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.08, 2.2),
          new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9 }),
        );
        beamIn.position.set(-0.9, 1.35, 0.85);
        beamIn.rotation.y = -0.68;
        group.add(beamIn);

        beamOutPivot = new THREE.Group();
        beamOutPivot.position.set(0, 1.35, 0);
        beamOut = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.09, 2.5),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 }),
        );
        beamOut.position.set(0.95, 0, 0.85);
        beamOut.rotation.y = 0.68;
        beamOutPivot.add(beamOut);
        group.add(beamOutPivot);

        const sensor = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), indicatorMat);
        sensor.position.set(1.75, 1.35, 1.55);
        const sensorPost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.35, 8), steelMat);
        sensorPost.position.set(1.75, 0.67, 1.55);
        group.add(sensor, sensorPost);
      } else if (def.kind === 'ohm_pylon') {
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 2.15, 12), steelMat);
        core.position.y = 1.4;
        core.castShadow = true;
        group.add(core);

        for (let i = 0; i < 3; i++) {
          const coil = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.09, 8, 20), copperMat);
          coil.rotation.x = Math.PI / 2;
          coil.position.y = 0.95 + i * 0.48;
          group.add(coil);
        }

        ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.95, 0.07, 10, 28),
          new THREE.MeshBasicMaterial({ color: state.colorHex, transparent: true, opacity: 0.82 }),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 2.0;
        group.add(ring);

        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), indicatorMat);
        orb.position.y = 2.75;
        pivot.add(orb);
        group.add(pivot);
      } else {
        // lever_seesaw
        const fulcrum = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 4), steelMat);
        fulcrum.position.y = 0.92;
        fulcrum.rotation.y = Math.PI / 4;
        fulcrum.castShadow = true;
        group.add(fulcrum);

        pivot.position.set(0, 1.45, 0);
        const plank = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 0.52), steelMat);
        plank.castShadow = true;
        pivot.add(plank);

        const leftMass = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 0.65, 0.65),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.5 }),
        );
        leftMass.position.set(-1.75, 0.42, 0);
        const rightMass = new THREE.Mesh(
          new THREE.BoxGeometry(0.58, 0.58, 0.58),
          new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.35, metalness: 0.5 }),
        );
        rightMass.position.set(1.75, 0.38, 0);
        pivot.add(leftMass, rightMass);
        pivot.rotation.z = state.tiltRad;
        group.add(pivot);

        const indicator = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), indicatorMat);
        indicator.position.y = 2.45;
        group.add(indicator);
      }

      this.scene.add(group);
      this.physicsRigs.set(def.id, { def, state, group, pivot, indicatorMat, beamOut, beamOutPivot, ring });
      this.updateInWorldRig(def.id, def.defaultVal);
    }
  }

  private buildAimArc(): void {
    const geo = new THREE.RingGeometry(0.85, 2.6, 20, 1, -Math.PI * 0.22, Math.PI * 0.44);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const arc = new THREE.Mesh(geo, mat);
    arc.rotation.x = -Math.PI / 2;
    arc.position.y = 0.08;
    arc.visible = false;
    this.aimArcMesh = arc;
    this.scene.add(arc);
  }

  public performDodge(): boolean {
    if (this.dodgeCooldown > 0 || this.match.phase !== 'playing') return false;
    const p = this.match.getPlayer();
    if (!p || p.status !== 'alive' || p.inVehicleId) return false;
    this.dodgeDirX = Math.sin(p.heading);
    this.dodgeDirZ = Math.cos(p.heading);
    this.dodgeTimer = 0.26;
    this.dodgeCooldown = 1.35;
    this.cameraTrauma = Math.min(0.45, this.cameraTrauma + 0.18);
    soundEngine.playPulse();
    return true;
  }

  public getNearestLabStation(maxDist = 4.6): (typeof WORLD_LAB_STATIONS)[number] | null {
    const p = this.match.getPlayer();
    if (!p) return null;
    for (const st of WORLD_LAB_STATIONS) {
      if (Math.hypot(p.x - st.x, p.z - st.z) <= maxDist) return st;
    }
    return null;
  }

  private buildNatureAndStreetlamps(): void {
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x6f4f32,
      map: this.textures.woodMap,
      bumpMap: this.textures.woodBump,
      bumpScale: 0.08,
      roughness: 0.94,
    });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const treePositions: [number, number][] = [
      [-34, 34.5], [-46, 35], [-24, 46], [-47, 46], [-26, 38], [-52, 36],
      [-15, 19.6], [15, 19.6], [-15, 34.5], [15, 34.5], [-28, 4], [28, 4],
      [-58, -4], [58, -4], [-58, -40], [58, -40], [-14, -36], [14, -36],
      [10, 62], [-10, 62], [38, 60], [-38, 60], [62, 60], [-62, 60],
      [-64, 18], [64, 18], [-44, -60], [44, -60],
    ];
    const offsets: [number, number, number, number][] = [
      [0, 3.3, 0, 1.48],
      [0.82, 2.95, 0.42, 1.02],
      [-0.75, 3.05, -0.35, 1.08],
      [0.15, 4.15, -0.25, 1.04],
      [-0.35, 2.85, 0.72, 0.88],
    ];
    const paletteHex = [0x2f6838, 0x3e7d44, 0x52944c, 0x45753d];

    // InstancedMesh trees: 28 trunks + 140 crown clusters -> ONLY 2 draw calls instead of 168!
    const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.36, 2.8, 10), trunkMat, treePositions.length);
    trunkInst.castShadow = true;
    const crownInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.0, 1), foliageMat, treePositions.length * offsets.length);
    crownInst.castShadow = true;

    const dummy = new THREE.Object3D();
    const c = new THREE.Color();
    let ci = 0;
    for (let i = 0; i < treePositions.length; i++) {
      const [x, z] = treePositions[i];
      const s = 0.85 + (i % 4) * 0.16;
      dummy.position.set(x, 1.4 * s, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      offsets.forEach(([ox, oy, oz, rad], idx) => {
        dummy.position.set(x + ox * s, oy * s, z + oz * s);
        dummy.rotation.set(0, (i + idx) * 0.9, 0);
        dummy.scale.set(rad * s * 1.12, rad * s * 0.86, rad * s * 1.08);
        dummy.updateMatrix();
        crownInst.setMatrixAt(ci, dummy.matrix);
        c.setHex(paletteHex[(i + idx) % paletteHex.length]);
        crownInst.setColorAt(ci, c);
        ci += 1;
      });
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();
    this.scene.add(trunkInst, crownInst);

    // InstancedMesh streetlamps -> 2 draw calls instead of 32!
    const lampSpots: [number, number][] = [];
    for (let x = -54; x <= 54; x += 18) {
      if (Math.abs(x) < 10) continue;
      for (const z of [21.8, -16.8]) lampSpots.push([x, z]);
    }
    const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 });
    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xffc857,
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    this.lampBulbMats.push(lampBulbMat);

    const postInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.14, 5.2, 8), lampPostMat, lampSpots.length);
    postInst.castShadow = true;
    const headInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.75, 0.22, 0.45), lampBulbMat, lampSpots.length);
    lampSpots.forEach(([x, z], i) => {
      dummy.position.set(x, 2.6, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, 5.25, z);
      dummy.updateMatrix();
      headInst.setMatrixAt(i, dummy.matrix);
    });
    postInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
    postInst.computeBoundingSphere();
    headInst.computeBoundingSphere();
    this.scene.add(postInst, headInst);
  }

  private buildCityCitizens(): void {
    const routes: { axis: 'x' | 'z'; fixedCoord: number; minP: number; maxP: number; pos: number; dir: 1 | -1; speed: number }[] = [
      { axis: 'x', fixedCoord: 21.1, minP: -52, maxP: -8, pos: -34, dir: 1, speed: 1.55 },
      { axis: 'x', fixedCoord: 21.1, minP: 8, maxP: 52, pos: 26, dir: -1, speed: 1.4 },
      { axis: 'x', fixedCoord: 30.9, minP: -48, maxP: -10, pos: -18, dir: -1, speed: 1.5 },
      { axis: 'x', fixedCoord: 30.9, minP: 10, maxP: 52, pos: 32, dir: 1, speed: 1.6 },
      { axis: 'x', fixedCoord: -16.2, minP: -44, maxP: -14, pos: -26, dir: 1, speed: 1.45 },
      { axis: 'x', fixedCoord: -16.2, minP: 14, maxP: 46, pos: 24, dir: -1, speed: 1.65 },
      { axis: 'x', fixedCoord: -25.8, minP: -46, maxP: 46, pos: -6, dir: 1, speed: 1.5 },
      { axis: 'z', fixedCoord: -27.2, minP: 2, maxP: 46, pos: 34, dir: -1, speed: 1.35 },
      { axis: 'z', fixedCoord: -17.8, minP: 2, maxP: 42, pos: 20, dir: 1, speed: 1.5 },
      { axis: 'z', fixedCoord: 17.8, minP: 2, maxP: 44, pos: 18, dir: 1, speed: 1.6 },
      { axis: 'z', fixedCoord: 27.2, minP: -12, maxP: 44, pos: 8, dir: 1, speed: 1.4 },
      { axis: 'x', fixedCoord: 4.0, minP: -12, maxP: 12, pos: -4, dir: 1, speed: 1.2 },
    ];
    routes.forEach((rt, idx) => {
      const rig = createCitizenRig(idx, this.textures.contactShadow);
      rig.root.position.set(
        rt.axis === 'x' ? rt.pos : rt.fixedCoord,
        0.12,
        rt.axis === 'z' ? rt.pos : rt.fixedCoord,
      );
      this.scene.add(rig.root);
      this.citizens.push({ rig, ...rt });
    });
  }

  private buildVehicles(): void {
    const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 18);
    const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.33, 12);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.88 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0f2b3a,
      roughness: 0.08,
      metalness: 0.92,
      transparent: true,
      opacity: 0.88,
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.85,
    });

    for (const p of VEHICLE_PATHS_INITIAL) {
      const g = new THREE.Group();
      const headlightMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfff3c4,
        emissiveIntensity: 0.35,
      });
      const paintMat = new THREE.MeshStandardMaterial({
        color: p.color,
        roughness: 0.22,
        metalness: 0.6,
      });
      if (p.kind !== 'school-bus') {
        this.vehiclePaintMats.push(paintMat);
      }

      if (p.kind === 'boat') {
        // V-Hull River Speedboat with angled windshield & outboard motor pod
        const hull = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.56, 4.1), paintMat);
        hull.position.y = 0.26;
        g.add(hull);
        const bow = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.85, 4), paintMat);
        bow.rotation.x = Math.PI / 2;
        bow.rotation.z = Math.PI / 4;
        bow.scale.set(1.06, 1, 0.52);
        bow.position.set(0, 0.28, 2.75);
        g.add(bow);
        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(1.56, 0.14, 3.6),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
        );
        deck.position.set(0, 0.58, -0.05);
        g.add(deck);
        const shield = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.58, 0.16), glassMat);
        shield.position.set(0, 0.92, 0.65);
        shield.rotation.x = -0.52;
        g.add(shield);
        const motor = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.68, 0.52),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 }),
        );
        motor.position.set(0, 0.45, -2.2);
        g.add(motor);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.12), headlightMat);
        lamp.position.set(0, 0.62, 2.25);
        g.add(lamp);
      } else if (p.kind === 'bike') {
        // Sleek Sculpted Future Eco-Bike
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 1.75), paintMat);
        frame.position.set(0, 0.68, -0.05);
        frame.castShadow = true;
        g.add(frame);
        const fairing = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.85, 8), paintMat);
        fairing.rotation.x = Math.PI * 0.34;
        fairing.position.set(0, 0.92, 0.78);
        g.add(fairing);
        const seat = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.14, 0.78),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75 }),
        );
        seat.position.set(0, 0.94, -0.25);
        g.add(seat);
        const bars = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.1), rimMat);
        bars.position.set(0, 1.15, 0.66);
        g.add(bars);
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.12), headlightMat);
        hl.position.set(0, 0.94, 1.15);
        g.add(hl);
        for (const sz of [-0.78, 0.78]) {
          const w = new THREE.Mesh(wheelGeo, wheelMat);
          w.rotation.z = Math.PI / 2;
          w.scale.set(1.06, 0.66, 1.06);
          w.position.set(0, 0.42, sz);
          g.add(w);
          const rm = new THREE.Mesh(rimGeo, rimMat);
          rm.rotation.z = Math.PI / 2;
          rm.scale.set(1.06, 0.7, 1.06);
          rm.position.set(0, 0.42, sz);
          g.add(rm);
        }
      } else if (p.kind === 'shuttle') {
        // Streamlined Autonomous Transit Shuttle
        const body = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.62, 4.9), paintMat);
        body.position.y = 1.2;
        body.castShadow = true;
        g.add(body);
        const glassBand = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.68, 4.2), glassMat);
        glassBand.position.set(0, 1.46, 0.05);
        g.add(glassBand);
        const roofPod = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.24, 2.2),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.4, roughness: 0.3 }),
        );
        roofPod.position.set(0, 2.1, 0);
        g.add(roofPod);
        const hl = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.1), headlightMat);
        hl.position.set(0, 0.8, 2.48);
        g.add(hl);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.1), tailMat);
        tl.position.set(0, 0.8, -2.48);
        g.add(tl);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const w = new THREE.Mesh(wheelGeo, wheelMat);
            w.rotation.z = Math.PI / 2;
            w.position.set(sx * 1.02, 0.4, sz * 1.55);
            g.add(w);
            const rm = new THREE.Mesh(rimGeo, rimMat);
            rm.rotation.z = Math.PI / 2;
            rm.position.set(sx * 1.03, 0.4, sz * 1.55);
            g.add(rm);
          }
        }
      } else if (p.kind === 'school-bus') {
        const bus = buildSchoolBusGroup(wheelGeo, rimGeo, wheelMat, rimMat, glassMat, headlightMat, tailMat);
        g.add(bus);
      } else {
        // Aerodynamic Sculpted Eco-Car (ExtrudeGeometry silhouette + spoiler + tail bar)
        const carProfile = new THREE.Shape();
        carProfile.moveTo(-1.85, 0.35);
        carProfile.lineTo(1.85, 0.35);
        carProfile.lineTo(1.92, 0.62);
        carProfile.lineTo(1.45, 0.92);
        carProfile.lineTo(0.75, 0.96);
        carProfile.lineTo(0.18, 1.48);
        carProfile.lineTo(-0.98, 1.46);
        carProfile.lineTo(-1.55, 0.96);
        carProfile.lineTo(-1.92, 0.88);
        carProfile.closePath();

        const carGeo = new THREE.ExtrudeGeometry(carProfile, {
          depth: 1.56,
          bevelEnabled: true,
          bevelThickness: 0.12,
          bevelSize: 0.08,
          bevelSegments: 2,
        });
        carGeo.center();
        const body = new THREE.Mesh(carGeo, paintMat);
        body.rotation.y = -Math.PI / 2;
        body.position.y = 0.86;
        body.castShadow = true;
        g.add(body);

        const glass = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.48, 1.65), glassMat);
        glass.position.set(0, 1.24, -0.22);
        g.add(glass);

        const spoiler = new THREE.Mesh(
          new THREE.BoxGeometry(1.62, 0.1, 0.36),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.7 }),
        );
        spoiler.position.set(0, 1.18, -1.72);
        g.add(spoiler);

        const hlBar = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 0.1), headlightMat);
        hlBar.position.set(0, 0.72, 1.98);
        g.add(hlBar);
        const tlBar = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 0.1), tailMat);
        tlBar.position.set(0, 0.76, -1.98);
        g.add(tlBar);

        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const w = new THREE.Mesh(wheelGeo, wheelMat);
            w.rotation.z = Math.PI / 2;
            w.position.set(sx * 0.9, 0.4, sz * 1.18);
            g.add(w);
            const rm = new THREE.Mesh(rimGeo, rimMat);
            rm.rotation.z = Math.PI / 2;
            rm.position.set(sx * 0.91, 0.4, sz * 1.18);
            g.add(rm);
          }
        }
      }

      const x = p.axis === 'x' ? p.pos : p.laneOffset;
      const z = p.axis === 'z' ? p.pos : p.laneOffset;
      const heading =
        p.axis === 'x' ? (p.dir === 1 ? Math.PI / 2 : -Math.PI / 2) : p.dir === 1 ? 0 : Math.PI;
      g.position.set(x, p.kind === 'boat' ? 0.05 : 0, z);
      g.rotation.y = heading;
      this.scene.add(g);

      this.vehicles.push({ path: { ...p }, group: g, headlightMat, x, z, heading, occupied: false });
    }
    const dynVehicleMats = new Set<THREE.Material>([
      ...this.vehiclePaintMats,
      ...this.vehicles.map((v) => v.headlightMat),
    ]);
    for (const v of this.vehicles) {
      const mergedVeh = batchStaticMeshesByMaterial(v.group, new Set(), dynVehicleMats, v.group);
      if (mergedVeh.mergedMeshes > 0) {
        v.group.add(mergedVeh.group);
      }
    }
  }

  private buildSkyship(): void {
    this.skyshipGroup = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.22,
      metalness: 0.58,
    });
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(2.8, 13.5, 10, 20), hullMat);
    hull.rotation.x = Math.PI / 2;
    this.skyshipGroup.add(hull);

    // Panoramic observation window band
    const winBand = new THREE.Mesh(
      new THREE.CylinderGeometry(2.9, 2.9, 10.5, 20, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: 0x0284c7,
        emissiveIntensity: 0.55,
        roughness: 0.12,
        metalness: 0.85,
      }),
    );
    winBand.rotation.x = Math.PI / 2;
    winBand.position.y = 0.25;
    this.skyshipGroup.add(winBand);

    // Dorsal stabilizer fin
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 3.6, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.35, metalness: 0.5 }),
    );
    fin.position.set(0, 3.2, -5.8);
    fin.rotation.x = -0.35;
    this.skyshipGroup.add(fin);

    // Swept wings & twin ducted turbines
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(8.5, 0.42, 4.2),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.32, metalness: 0.72 }),
      );
      wing.position.set(sx * 5.2, -0.1, -1.8);
      wing.rotation.y = sx * -0.22;
      this.skyshipGroup.add(wing);
      const pod = new THREE.Mesh(
        new THREE.CylinderGeometry(1.05, 1.2, 2.8, 16),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.28, metalness: 0.78 }),
      );
      pod.rotation.x = Math.PI / 2;
      pod.position.set(sx * 7.6, -0.2, -2.6);
      this.skyshipGroup.add(pod);
      const glow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.92, 0.7, 14),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      );
      glow.rotation.x = Math.PI / 2;
      glow.position.set(sx * 7.6, -0.2, -4.1);
      this.skyshipGroup.add(glow);
    }

    this.skyshipGroup.visible = false;
    this.scene.add(this.skyshipGroup);
  }

  private buildLobbyPedestal(): void {
    this.lobbyPedestal = new THREE.Group();
    this.lobbyPedestal.position.set(0, 0.08, 29);
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.5, 4.1, 0.42, 40),
      new THREE.MeshStandardMaterial({ color: 0x14202b, roughness: 0.28, metalness: 0.78 }),
    );
    disc.position.y = -0.2;
    disc.receiveShadow = true;
    this.lobbyPedestal.add(disc);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.56, 0.075, 10, 48),
      new THREE.MeshStandardMaterial({
        color: 0x2dd4bf,
        emissive: 0x14b8a6,
        emissiveIntensity: 1.05,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    this.lobbyPedestal.add(ring);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.035, 8, 36),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.75,
      }),
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.04;
    this.lobbyPedestal.add(innerRing);

    this.lobbyKeyLight = new THREE.PointLight(0xe0f2fe, 2.2, 14);
    this.lobbyKeyLight.position.set(-1.8, 3.2, 3.4);
    this.lobbyPedestal.add(this.lobbyKeyLight);

    this.scene.add(this.lobbyPedestal);
  }

  private buildZoneVisuals(): void {
    this.zoneWall = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 36, 48, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x14b8a6,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.zoneWall.position.y = 18;
    this.scene.add(this.zoneWall);

    this.zoneRing = new THREE.Mesh(
      new THREE.RingGeometry(0.985, 1.0, 64),
      new THREE.MeshBasicMaterial({ color: 0x2dd4bf, side: THREE.DoubleSide }),
    );
    this.zoneRing.rotation.x = -Math.PI / 2;
    this.zoneRing.position.y = 0.18;
    this.scene.add(this.zoneRing);

    this.nextZoneRing = new THREE.Mesh(
      new THREE.RingGeometry(0.98, 1.0, 64),
      new THREE.MeshBasicMaterial({
        color: 0xfef3c7,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    this.nextZoneRing.rotation.x = -Math.PI / 2;
    this.nextZoneRing.position.y = 0.16;
    this.scene.add(this.nextZoneRing);
  }

  private buildWeatherAndFx(): void {
    this.fxGroup = new THREE.Group();
    this.scene.add(this.fxGroup);

    // 3D Team Ping Beacon
    this.pingGroup = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.28, 34, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beam.position.y = 17;
    this.pingGroup.add(beam);
    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.65),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
    );
    diamond.position.y = 3.2;
    this.pingGroup.add(diamond);
    this.pingGroup.visible = false;
    this.scene.add(this.pingGroup);

    // 3D Rain particles
    const rainCount = 420;
    const pos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 60;
      pos[i * 3 + 1] = Math.random() * 28;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.22, transparent: true, opacity: 0.72 }),
    );
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);

    // Skydiving high-altitude wind streaks
    const windCount = 120;
    const wpos = new Float32Array(windCount * 3);
    for (let i = 0; i < windCount; i++) {
      wpos[i * 3] = (Math.random() - 0.5) * 18;
      wpos[i * 3 + 1] = (Math.random() - 0.5) * 18;
      wpos[i * 3 + 2] = (Math.random() - 0.5) * 18;
    }
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.BufferAttribute(wpos, 3));
    this.windStreaks = new THREE.Points(
      wGeo,
      new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.18, transparent: true, opacity: 0.58 }),
    );
    this.windStreaks.visible = false;
    this.scene.add(this.windStreaks);

    // Ambient floating knowledge & firefly motes pooled around Oasis, Park, and Plaza
    const moteCount = 120;
    const mPos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      mPos[i * 3] = (Math.random() - 0.5) * 140;
      mPos[i * 3 + 1] = 0.8 + Math.random() * 4.5;
      mPos[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    this.ambientMotes = new THREE.Points(
      mGeo,
      new THREE.PointsMaterial({
        color: 0xfde68a,
        size: 0.24,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    this.scene.add(this.ambientMotes);
  }

  private buildLootMesh(loot: WorldLoot): THREE.Group {
    const g = new THREE.Group();
    g.position.set(loot.x, loot.y, loot.z);

    let rarColor = '#94a3b8';
    if (loot.kind === 'consumable' && loot.consumableId) {
      rarColor = CONSUMABLE_DEFS[loot.consumableId].colorHex;
    } else {
      const def = getCatalogItem(loot.itemId);
      if (def) rarColor = RARITY_META[def.rarity].color;
    }

    const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.78 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: rarColor,
      emissive: rarColor,
      emissiveIntensity: loot.kind === 'treasure' ? 1.1 : 0.72,
      roughness: 0.2,
    });

    // Sleek alloy pedestal beneath every pickup
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.14, 16), metalMat);
    ped.position.y = 0.07;
    g.add(ped);

    const floating = new THREE.Group();
    floating.name = 'floating';
    floating.position.y = 0.68;

    if (loot.kind === 'consumable') {
      if (loot.consumableId === 'shield-cell') {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.54, 16), glowMat);
        floating.add(cyl);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.1, 16), metalMat);
        cap.position.y = 0.28;
        floating.add(cap);
        const bot = cap.clone();
        bot.position.y = -0.28;
        floating.add(bot);
      } else {
        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.28), glowMat);
        floating.add(pack);
        const crossMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        floating.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.3), crossMat));
        floating.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.3), crossMat));
      }
    } else if (loot.kind === 'treasure') {
      const chest = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.78, 0.92),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.72 }),
      );
      chest.castShadow = true;
      floating.add(chest);
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.16, 0.98), glowMat);
      floating.add(band);
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.12), metalMat);
      latch.position.set(0, 0.05, 0.49);
      floating.add(latch);
    } else if (loot.itemId === 'pencil') {
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.85, 6),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
      );
      shaft.rotation.z = 0.6;
      floating.add(shaft);
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.22, 6),
        new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.7 }),
      );
      tip.position.set(-0.3, 0.44, 0);
      tip.rotation.z = 0.6;
      floating.add(tip);
    } else if (loot.itemId === 'notebook' || loot.itemId === 'encyclopedia' || loot.itemId === 'atlas') {
      const cover = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.76, 0.14),
        new THREE.MeshStandardMaterial({ color: rarColor, roughness: 0.55 }),
      );
      cover.rotation.x = -0.35;
      floating.add(cover);
      const pages = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.7, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 }),
      );
      pages.position.z = 0.03;
      pages.rotation.x = -0.35;
      floating.add(pages);
    } else if (loot.itemId === 'magnifier' || loot.itemId === 'compass') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 10, 22), new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.2 }));
      floating.add(ring);
      const lens = new THREE.Mesh(
        new THREE.CircleGeometry(0.24, 18),
        new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
      );
      floating.add(lens);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.4, 8), metalMat);
      handle.position.set(0, -0.4, 0);
      floating.add(handle);
    } else {
      // Sculpted sleek scientific case for backpacks & devices
      const caseBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.54, 0.42),
        new THREE.MeshStandardMaterial({ color: 0x1e3a4c, roughness: 0.34, metalness: 0.5 }),
      );
      caseBody.castShadow = true;
      floating.add(caseBody);
      const accent = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.11, 0.46), glowMat);
      floating.add(accent);
    }
    g.add(floating);

    // Parachute canopy attached to falling air drops!
    if (loot.kind === 'treasure') {
      const chute = new THREE.Group();
      chute.name = 'airdrop-chute';
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(2.6, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, roughness: 0.7 }),
      );
      dome.position.y = 3.2;
      chute.add(dome);
      chute.visible = !!loot.falling;
      g.add(chute);
    }

    const def = getCatalogItem(loot.itemId);
    if (loot.kind === 'treasure' || (def && (def.rarity === 'epic' || def.rarity === 'legendary'))) {
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.34, loot.kind === 'treasure' ? 38 : 11, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: rarColor,
          transparent: true,
          opacity: loot.kind === 'treasure' ? 0.34 : 0.18,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      beam.position.y = loot.kind === 'treasure' ? 19 : 5.5;
      g.add(beam);
    }

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.92, 28),
      new THREE.MeshBasicMaterial({ color: rarColor, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    g.add(ring);

    return g;
  }

  private syncExplorers(dt = 0.016): void {
    const p = this.match.getPlayer();
    const isLobby = this.match.phase === 'lobby';
    const input = this.callbacks.getInput();
    const squadFormation: [number, number][] = [
      [-1.55, 27.6],
      [1.55, 27.6],
      [0, 26.7],
    ];
    let squadSlot = 0;

    for (const e of this.match.explorers) {
      let rig = this.explorerRigs.get(e.id);
      if (!rig) {
        rig = createExplorerRig(
          e.appearance,
          e.backpack.itemId,
          this.textures.contactShadow,
          e.isPlayer ? undefined : { text: e.nameEn, isTeammate: e.teamId === p.teamId },
        );
        this.scene.add(rig.root);
        this.explorerRigs.set(e.id, rig);
      }

      const toolIdx = e.isPlayer
        ? Math.max(0, Math.min(e.tools.length - 1, this.match.activeToolIndex))
        : Math.max(0, e.tools.length - 1);
      const bestToolId = e.tools.length > 0 ? e.tools[toolIdx].itemId : 'pencil';

      if (e.status === 'eliminated' || (this.match.phase === 'airship' && !isLobby)) {
        rig.root.visible = false;
        continue;
      }

      if (isLobby) {
        // Full-body hero pedestal + squadmates standing in V-formation behind player!
        const isMate = !e.isPlayer && e.teamId === p.teamId && squadSlot < squadFormation.length;
        rig.root.visible = e.isPlayer || isMate;
        if (e.isPlayer) {
          rig.root.position.set(0, 0.12, 29);
          rig.model.rotation.set(0, Math.sin(this.elapsed * 0.55) * 0.28, 0);
          rig.model.scale.setScalar(1.0);
          rig.parachuteGroup.visible = false;
          rig.shieldMesh.visible = false;
          rig.revealRing.visible = false;
          rig.resonanceRing.visible = false;
          syncExplorerAppearance(rig, e.appearance, e.backpack.itemId, bestToolId);
          animateExplorerRig(rig, this.elapsed, dt, {
            speed: 0,
            sprinting: false,
            crouching: false,
            swimming: false,
            skydiving: false,
            parachuteOpen: false,
            downed: false,
            casting: false,
          });
        } else if (isMate) {
          const [fx, fz] = squadFormation[squadSlot++];
          rig.root.position.set(fx, 0.08, fz);
          rig.model.rotation.set(0, Math.sin(this.elapsed * 0.6 + squadSlot) * 0.12, 0);
          rig.model.scale.setScalar(0.95);
          rig.parachuteGroup.visible = false;
          rig.shieldMesh.visible = false;
          rig.revealRing.visible = false;
          rig.resonanceRing.visible = false;
          syncExplorerAppearance(rig, e.appearance, e.backpack.itemId, bestToolId);
          animateExplorerRig(rig, this.elapsed + squadSlot, dt, {
            speed: 0,
            sprinting: false,
            crouching: false,
            swimming: false,
            skydiving: false,
            parachuteOpen: false,
            downed: false,
            casting: false,
          });
        }
        continue;
      }

      const camDist = Math.hypot(e.x - this.camera.position.x, e.z - this.camera.position.z);
      const maxExplorerVis = e.teamId === p.teamId ? 40 : 32;
      if (!e.isPlayer && camDist > maxExplorerVis) {
        rig.root.visible = false;
        continue;
      }

      rig.root.visible = !e.inVehicleId;
      const yPos = e.isPlayer ? this.playerY : e.y;
      const swimSink = e.swimming && !e.skydiving ? -0.58 : 0;
      rig.root.position.set(e.x, yPos + swimSink, e.z);
      rig.model.rotation.y = e.heading;
      rig.model.rotation.x = e.skydiving && !e.parachuteOpen ? 0.55 : 0;
      rig.model.rotation.z = e.skydiving ? THREE.MathUtils.clamp(-e.vx * 0.03, -0.25, 0.25) : 0;
      rig.model.scale.setScalar(1.0);

      rig.parachuteGroup.visible = e.skydiving && e.parachuteOpen;
      rig.shieldMesh.visible = e.status === 'downed' || e.shieldActiveTimer > 0;
      rig.revealRing.visible = e.revealTimer > 0;

      // Show rival Field Resonance ring when nearby so players can pick counters!
      if (!e.isPlayer && e.teamId !== p.teamId && e.status === 'alive' && Math.hypot(e.x - p.x, e.z - p.z) < 28) {
        rig.resonanceRing.visible = true;
        (rig.resonanceRing.material as THREE.MeshBasicMaterial).color.set(RESONANCE_META[e.resonance].color);
      } else {
        rig.resonanceRing.visible = false;
      }

      syncExplorerAppearance(rig, e.appearance, e.backpack.itemId, bestToolId);
      const speed = e.isPlayer ? Math.hypot(input.x, input.y) * 5 : Math.hypot(e.vx, e.vz);
      animateExplorerRig(rig, this.elapsed + (e.isPlayer ? 0 : e.x * 0.13), dt, {
        speed,
        sprinting: e.isPlayer ? input.sprint && !input.crouch && speed > 0.2 : speed > 4.2,
        crouching: e.crouching,
        swimming: e.swimming,
        skydiving: e.skydiving,
        parachuteOpen: e.parachuteOpen,
        downed: e.status === 'downed',
        casting: e.castTimer > 0,
      });
    }
  }

  private syncLoot(): void {
    const camX = this.camera.position.x;
    const camZ = this.camera.position.z;
    for (const l of this.match.loot) {
      let obj = this.lootMeshes.get(l.id);
      if (!obj && !l.opened) {
        obj = this.buildLootMesh(l);
        this.scene.add(obj);
        this.lootMeshes.set(l.id, obj);
      }
      if (obj) {
        const inLod = l.falling || Math.hypot(l.x - camX, l.z - camZ) < 40;
        obj.visible = !l.opened && inLod;
        if (obj.visible) {
          obj.position.set(l.x, l.y, l.z);
          const chute = obj.getObjectByName('airdrop-chute');
          if (chute) chute.visible = !!l.falling;
          const fl = obj.getObjectByName('floating');
          if (fl) {
            fl.position.y = 0.62 + Math.sin(this.elapsed * 2.5 + l.bobPhase) * 0.14;
            fl.rotation.y = this.elapsed * 0.9 + l.bobPhase;
          }
        }
      }
    }
  }

  private syncCombatFx(): void {
    while (this.fxGroup.children.length > 0) {
      const ch = this.fxGroup.children[0] as THREE.Mesh;
      if (ch.material) {
        if (Array.isArray(ch.material)) ch.material.forEach((m) => m.dispose());
        else ch.material.dispose();
      }
      this.fxGroup.remove(ch);
    }

    // Active scientific Logic Beams (pooled unit cylinder geometry)
    for (const b of this.match.activeBeams) {
      const start = new THREE.Vector3(b.fromX, b.fromY, b.fromZ);
      const end = new THREE.Vector3(b.toX, b.toY, b.toZ);
      const dir = end.clone().sub(start);
      const len = Math.max(0.2, dir.length());
      const mat = new THREE.MeshBasicMaterial({
        color: b.color,
        transparent: true,
        opacity: Math.max(0.15, b.ttl / b.maxTtl),
      });
      const mesh = new THREE.Mesh(this.fxBeamGeo, mat);
      mesh.scale.set(1, len, 1);
      mesh.position.copy(start).addScaledVector(dir, 0.5);
      mesh.quaternion.setFromUnitVectors(_upAxis, dir.normalize());
      this.fxGroup.add(mesh);
    }

    // Expanding pulse rings (pooled sphere & ring geometries)
    for (const fx of this.match.pulseFx) {
      const prog = 1 - fx.ttl / fx.maxTtl;
      const r = Math.max(0.4, fx.maxRadius * prog);
      const isShield = fx.kind === 'shield';
      const mat = new THREE.MeshBasicMaterial({
        color: fx.color,
        transparent: true,
        opacity: Math.max(0, 0.72 * (1 - prog)),
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(isShield ? this.fxSphereGeo : this.fxPulseRingGeo, mat);
      mesh.scale.set(r, r, isShield ? r : 1);
      mesh.position.set(fx.x, fx.y, fx.z);
      if (!isShield) mesh.rotation.x = -Math.PI / 2;
      this.fxGroup.add(mesh);
    }

    // Deployable Scientific Field Zones (pooled dome, ring, and orb geometries)
    for (const z of this.match.activeFieldZones) {
      const fade = Math.min(1, Math.max(0.25, z.ttl / Math.max(1, z.maxTtl)));
      if (z.kind === 'barrier') {
        const domeMat = new THREE.MeshBasicMaterial({
          color: z.color,
          wireframe: true,
          transparent: true,
          opacity: 0.42 * fade,
        });
        const dome = new THREE.Mesh(this.fxDomeGeo, domeMat);
        dome.scale.setScalar(z.radius * 0.62);
        dome.position.set(z.x, z.y + z.radius * 0.25, z.z);
        dome.rotation.y = this.elapsed * 0.35;
        this.fxGroup.add(dome);
      } else {
        const zoneMat = new THREE.MeshBasicMaterial({
          color: z.color,
          transparent: true,
          opacity: 0.55 * fade,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(this.fxZoneRingGeo, zoneMat);
        ring.scale.set(z.radius, z.radius, 1);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(z.x, z.y + 0.14, z.z);
        this.fxGroup.add(ring);

        for (let b = 0; b < 3; b++) {
          const ang = this.elapsed * (z.kind === 'mist' ? 1.4 : 0.9) + b * ((Math.PI * 2) / 3);
          const orb = new THREE.Mesh(
            this.fxSphereGeo,
            new THREE.MeshBasicMaterial({ color: z.color, transparent: true, opacity: 0.65 * fade }),
          );
          orb.scale.setScalar(z.kind === 'mist' ? 0.32 : 0.22);
          orb.position.set(
            z.x + Math.cos(ang) * (z.radius * 0.52),
            z.y + 0.7 + Math.abs(Math.sin(this.elapsed * 2.2 + b)) * 1.1,
            z.z + Math.sin(ang) * (z.radius * 0.52),
          );
          this.fxGroup.add(orb);
        }
      }
    }

    // 3D Team Ping Beacon
    const ping = this.match.teamPings[0];
    if (ping) {
      this.pingGroup.visible = true;
      this.pingGroup.position.set(ping.x, 0, ping.z);
      this.pingGroup.children[1].rotation.y = this.elapsed * 2.5;
    } else {
      this.pingGroup.visible = false;
    }
  }

  private updateSkyLighting(dt: number): void {
    if (this.timeMode === 'auto') {
      this.timeOfDay = (this.timeOfDay + dt / 180) % 1;
    }

    const sunAngle = (this.timeOfDay - 0.25) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle);
    const sunHoriz = Math.cos(sunAngle);

    this.sunLight.position.set(sunHoriz * 95, Math.max(8, sunElev * 95), 40);
    this.sunOrb.position.set(sunHoriz * 160, sunElev * 130, -80);
    this.sunOrb.visible = sunElev > -0.15 && this.match.weather !== 'rain';
    this.moonOrb.position.set(-sunHoriz * 160, -sunElev * 130, -80);
    this.moonOrb.visible = sunElev < 0.15;

    const noonTarget = this.match.mapId === 'island' ? _islandNoonSky : _noonSky;
    if (sunElev > 0.25) _skyColor.copy(noonTarget);
    else if (sunElev > 0) {
      const t = sunElev / 0.25;
      _skyColor.copy(this.timeOfDay < 0.5 ? _dawnSky : _sunsetSky).lerp(noonTarget, t);
    } else if (sunElev > -0.25) {
      const t = (sunElev + 0.25) / 0.25;
      _skyColor.copy(_nightSky).lerp(this.timeOfDay < 0.5 ? _dawnSky : _sunsetSky, t);
    } else {
      _skyColor.copy(_nightSky);
    }

    // Weather atmospheric tinting
    const fog = this.scene.fog as THREE.FogExp2;
    if (this.match.weather === 'rain') {
      _skyColor.lerp(_rainSky, 0.55);
      fog.density = this.baseFogDensity * 1.6;
    } else if (this.match.weather === 'fog') {
      _skyColor.lerp(_fogSky, 0.58);
      fog.density = this.baseFogDensity * 2.35;
    } else {
      fog.density = this.baseFogDensity;
    }

    const sunVec = this.sunLight.position.clone().normalize();
    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.15) / 0.65, 0, 1);
    const nightFactor = THREE.MathUtils.clamp(1 - dayFactor * 1.15, 0, 1);

    if (this.skyMat) {
      this.skyMat.uniforms.uTime.value = this.elapsed;
      this.skyMat.uniforms.uHorizonColor.value.copy(_skyColor);
      this.skyMat.uniforms.uTopColor.value
        .setHex(this.match.mapId === 'island' ? 0x0f5d8f : 0x1a4b84)
        .lerp(_nightSky, nightFactor * 0.85);
      this.skyMat.uniforms.uSunDir.value.copy(sunVec);
      this.skyMat.uniforms.uSunColor.value.setHex(
        this.timeOfDay > 0.66 || this.timeOfDay < 0.3 ? 0xffb37a : 0xfff4d2,
      );
      this.skyMat.uniforms.uCloudAmount.value =
        this.match.weather === 'rain' ? 0.85 : this.match.weather === 'fog' ? 0.72 : 0.44;
      this.skyMat.uniforms.uNightFactor.value = nightFactor;
    }

    if (this.waterShaderMat) {
      this.waterShaderMat.uniforms.uTime.value = this.elapsed;
      this.waterShaderMat.uniforms.uSkyColor.value.copy(_skyColor);
      this.waterShaderMat.uniforms.uSunDir.value.copy(sunVec);
    }

    (this.scene.background as THREE.Color).copy(_skyColor);
    fog.color.copy(_skyColor);

    const rainDim = this.match.weather === 'rain' ? 0.85 : 1.0;
    this.sunLight.intensity = (0.45 + dayFactor * 1.55) * rainDim;
    this.hemiLight.intensity = 0.55 + dayFactor * 0.48;
    this.rimLight.intensity = 0.45 + (1 - dayFactor) * 0.45;

    const nightGlow = THREE.MathUtils.clamp(1 - dayFactor * 1.25, 0, 1);
    for (const m of this.buildingWindowMats) m.emissiveIntensity = nightGlow * 1.05;
    for (const m of this.lampBulbMats) m.emissiveIntensity = nightGlow * 1.6;
    for (const v of this.vehicles) v.headlightMat.emissiveIntensity = 0.2 + nightGlow * 1.4;
    (this.stars.material as THREE.PointsMaterial).opacity =
      this.match.weather === 'rain' ? 0 : nightGlow * 0.9;

    // Rain particle update
    const showRain = this.match.weather === 'rain' && this.match.phase !== 'lobby';
    this.rainPoints.visible = showRain;
    if (showRain) {
      const p = this.match.getPlayer();
      this.rainPoints.position.set(p ? p.x : 0, 0, p ? p.z : 0);
      const pos = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        let ry = pos.getY(i) - 24 * dt;
        if (ry < 0) ry = 28;
        pos.setY(i, ry);
      }
      pos.needsUpdate = true;
    }
  }

  private updateVehicles(dt: number): void {
    const p = this.match.getPlayer();
    for (const v of this.vehicles) {
      if (v.occupied && p && p.inVehicleId === v.path.id) {
        const input = this.callbacks.getInput();
        const steer = -input.x;
        const drive = input.y;
        if (Math.abs(drive) > 0.05) {
          v.heading += steer * dt * (v.path.kind === 'bike' ? 3.1 : 2.35) * (drive >= 0 ? 1 : -1);
        }
        const maxSpd =
          v.path.kind === 'bike'
            ? 19.5
            : v.path.kind === 'school-bus'
              ? 12.5
              : v.path.kind === 'shuttle'
                ? 13
                : v.path.kind === 'boat'
                  ? 13.5
                  : 15.5;
        const nx = v.x + Math.sin(v.heading) * maxSpd * drive * dt;
        const nz = v.z + Math.cos(v.heading) * maxSpd * drive * dt;
        if (v.path.kind === 'boat') {
          // Keep boat in river corridor!
          const bx = Math.max(-WORLD_HALF_SIZE + 4, Math.min(WORLD_HALF_SIZE - 4, nx));
          const bz = Math.max(
            RIVER_Z_CENTER - RIVER_HALF_WIDTH + 1.2,
            Math.min(RIVER_Z_CENTER + RIVER_HALF_WIDTH - 1.2, nz),
          );
          const moved = Math.hypot(bx - v.x, bz - v.z);
          v.x = bx;
          v.z = bz;
          v.group.position.set(v.x, 0.06, v.z);
          v.group.rotation.y = v.heading;
          this.match.setPlayerTransform(v.x, 0.4, v.z, v.heading, moved, false);
        } else {
          const safe = resolveWorldCollisions(nx, nz, 1.3, WORLD_HALF_SIZE - 3, 0);
          const moved = Math.hypot(safe.x - v.x, safe.z - v.z);
          v.x = safe.x;
          v.z = safe.z;
          v.group.position.set(v.x, 0, v.z);
          v.group.rotation.y = v.heading;
          this.match.setPlayerTransform(v.x, 0, v.z, v.heading, moved, false);
        }
      } else {
        const next = v.path.pos + v.path.dir * v.path.speed * dt;
        if (next > WORLD_HALF_SIZE - 3) v.path.pos = -WORLD_HALF_SIZE + 3;
        else if (next < -WORLD_HALF_SIZE + 3) v.path.pos = WORLD_HALF_SIZE - 3;
        else v.path.pos = next;
        v.x = v.path.axis === 'x' ? v.path.pos : v.path.laneOffset;
        v.z = v.path.axis === 'z' ? v.path.pos : v.path.laneOffset;
        v.group.position.set(v.x, v.path.kind === 'boat' ? 0.05 : 0, v.z);
        v.group.rotation.y = v.heading;
      }
      v.group.visible =
        p?.inVehicleId === v.path.id ||
        Math.hypot(v.x - this.camera.position.x, v.z - this.camera.position.z) < 54;
    }
  }

  private stepSimulation(dt: number): void {
    this.elapsed += dt;
    this.updateSkyLighting(dt);

    if (this.cloudsGroup) {
      this.cloudsGroup.rotation.y += dt * 0.012;
    }
    if (this.lighthouseBeam) {
      this.lighthouseBeam.rotation.y += dt * 0.85;
    }
    if (this.holoGlobe) {
      this.holoGlobe.rotation.y += dt * 0.55;
      this.holoGlobe.rotation.x = Math.sin(this.elapsed * 0.5) * 0.15;
    }
    if (this.fountainDrops) {
      const fpos = this.fountainDrops.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < fpos.count; i++) {
        let fy = fpos.getY(i) - 1.8 * dt;
        if (fy < 0.25) fy = 2.15 + Math.random() * 0.35;
        fpos.setY(i, fy);
      }
      fpos.needsUpdate = true;
    }
    for (const r of this.turbineRotors) r.rotation.z -= dt * 1.15;
    for (const ring of this.recallRings) {
      ring.position.y = 0.42 + Math.sin(this.elapsed * 3) * 0.08;
    }
    if (this.observatoryDome) this.observatoryDome.rotation.y = Math.sin(this.elapsed * 0.15) * 0.6;

    // Animated waterfall scrolling sheet + drifting splash mist
    if (this.waterfallHandle) {
      if (this.waterfallHandle.waterMat.map) {
        this.waterfallHandle.waterMat.map.offset.y -= dt * 0.85;
      }
      const mpos = this.waterfallHandle.mistPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < mpos.count; i++) {
        let my = mpos.getY(i) + dt * 0.75;
        if (my > 2.6) my = 0.25 + Math.random() * 0.35;
        mpos.setY(i, my);
      }
      mpos.needsUpdate = true;
    }

    // Live intersection traffic signal cycling (alternating X vs Z avenues)
    if (this.trafficSignals.length > 0) {
      const cycle = this.elapsed % 11.4;
      for (const sig of this.trafficSignals) {
        const isX = sig.axis === 'x';
        const phase = isX ? cycle : (cycle + 5.7) % 11.4;
        const greenOn = phase < 4.5;
        const amberOn = phase >= 4.5 && phase < 5.7;
        const redOn = phase >= 5.7;
        sig.greenMat.emissiveIntensity = greenOn ? 1.45 : 0.04;
        sig.amberMat.emissiveIntensity = amberOn ? 1.45 : 0.04;
        sig.redMat.emissiveIntensity = redOn ? 1.45 : 0.04;
      }
    }

    // Blinking skyscraper aviation warning beacons
    const beaconPulse = (Math.sin(this.elapsed * 3.8) > 0.25) ? 0xef4444 : 0x450a0a;
    for (const bm of this.towerBeacons) bm.color.setHex(beaconPulse);

    // High-altitude cruising jet orbiting the city skyline
    if (this.cruisingJet) {
      const ang = this.elapsed * 0.14;
      const r = 78;
      const jx = Math.cos(ang) * r;
      const jz = Math.sin(ang) * r;
      this.cruisingJet.position.set(jx, 48 + Math.sin(ang * 2) * 2.5, jz);
      this.cruisingJet.rotation.y = Math.atan2(-Math.sin(ang), Math.cos(ang));
      this.cruisingJet.rotation.z = -0.14;
    }

    // Sidewalk wandering citizens / students with Distance LOD culling
    const camPos = this.camera.position;
    for (let i = 0; i < this.citizens.length; i++) {
      const c = this.citizens[i];
      c.pos += c.dir * c.speed * dt;
      if (c.pos > c.maxP) {
        c.pos = c.maxP;
        c.dir = -1;
      } else if (c.pos < c.minP) {
        c.pos = c.minP;
        c.dir = 1;
      }
      const cx = c.axis === 'x' ? c.pos : c.fixedCoord;
      const cz = c.axis === 'z' ? c.pos : c.fixedCoord;
      if (Math.hypot(cx - camPos.x, cz - camPos.z) > 20) {
        c.rig.root.visible = false;
        continue;
      }
      c.rig.root.visible = true;
      c.rig.root.position.set(cx, c.fixedCoord === 4.0 ? 0.08 : 0.14, cz);
      c.rig.model.rotation.y = c.axis === 'x' ? (c.dir === 1 ? Math.PI / 2 : -Math.PI / 2) : c.dir === 1 ? 0 : Math.PI;
      animateExplorerRig(c.rig, this.elapsed + i * 0.65, dt, {
        speed: c.speed,
        sprinting: false,
        crouching: false,
        swimming: false,
        skydiving: false,
        parachuteOpen: false,
        downed: false,
        casting: false,
      });
    }

    // Smooth proximity-activated swinging double doors on Home & Academy
    const localPlayer = this.match.getPlayer();
    for (const door of this.animatedDoors) {
      const nearPlayer =
        localPlayer &&
        this.match.phase === 'playing' &&
        Math.hypot(localPlayer.x - door.hingeX, localPlayer.z - door.hingeZ) < 5.6;
      const targetOpen = nearPlayer ? 1 : 0;
      door.openT += (targetOpen - door.openT) * Math.min(1, dt * 6);
      const swing = door.openT * (Math.PI * 0.46);
      door.leftPivot.rotation.y = -swing;
      door.rightPivot.rotation.y = swing;
    }

    // Animated Rtiqa Electric Metro Train
    if (this.trainGroup) {
      const tp = getTrainPose(this.elapsed);
      this.trainGroup.position.set(tp.x, 0.08, tp.z);
      this.trainGroup.rotation.y = tp.heading;
      const pTrain = this.match.getPlayer();
      if (pTrain && pTrain.inVehicleId === 'sky-train') {
        this.playerY = 1.45;
        this.match.setPlayerTransform(tp.x, 1.45, tp.z, tp.heading, 13.5 * dt, false);
      }
    }

    // Drift pooled ambient firefly / knowledge motes
    if (this.ambientMotes) {
      const mPos = this.ambientMotes.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < mPos.count; i++) {
        const y = mPos.getY(i) + Math.sin(this.elapsed * 1.4 + i) * 0.22 * dt;
        mPos.setY(i, y < 0.5 ? 4.8 : y > 5.4 ? 0.9 : y);
      }
      mPos.needsUpdate = true;
    }

    // Rotate harbor lighthouse beacon beam & sun-tracking solar panels
    if (this.lighthouseBeamPivot) {
      this.lighthouseBeamPivot.rotation.y = this.elapsed * 0.55;
    }
    const sunTilt = Math.sin(((this.timeOfDay - 0.25) * Math.PI) * 1.2) * 0.52;
    for (const sp of this.solarPanels) {
      sp.rotation.z = sunTilt;
    }
    if (this.droneDoctrineRing) {
      this.droneDoctrineRing.rotation.z = this.elapsed * 1.8;
    }
    for (const incGrp of this.incidentBeacons.values()) {
      const orb = incGrp.getObjectByName('inc-orb');
      if (orb) {
        orb.rotation.y = this.elapsed * 1.6;
        orb.position.y = 2.85 + Math.sin(this.elapsed * 2.6) * 0.22;
      }
    }
    for (const ls of this.labStations) {
      ls.orb.rotation.y = this.elapsed * 1.4;
      ls.orb.position.y = 1.65 + Math.sin(this.elapsed * 2.3 + ls.x) * 0.14;
      ls.ring.rotation.z = this.elapsed * 0.9;
      // Distance LOD cull far lab beam particles (>110m)
      ls.group.visible = Math.hypot(this.camera.position.x - ls.x, this.camera.position.z - ls.z) < 120;
    }
    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (this.dodgeTimer > 0) {
      this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
      const pl = this.match.getPlayer();
      if (pl && pl.status === 'alive' && !pl.inVehicleId) {
        const step = 18 * dt;
        const safe = resolveWorldCollisions(
          pl.x + this.dodgeDirX * step,
          pl.z + this.dodgeDirZ * step,
          0.55,
          WORLD_HALF_SIZE - 2,
          this.playerY,
        );
        this.match.setPlayerTransform(safe.x, this.playerY, safe.z, pl.heading, step, false);
      }
    }
    if (this.aimArcMesh) {
      const pl = this.match.getPlayer();
      if (this.match.phase === 'playing' && pl && pl.status === 'alive' && !pl.inVehicleId) {
        this.aimArcMesh.visible = true;
        this.aimArcMesh.position.set(pl.x, this.playerY + 0.09, pl.z);
        this.aimArcMesh.rotation.z = -pl.heading + Math.PI / 2;
        (this.aimArcMesh.material as THREE.MeshBasicMaterial).color.set(RESONANCE_META[pl.resonance].color);
      } else {
        this.aimArcMesh.visible = false;
      }
    }

    // Autonomous World NPCs follow linked daily time-of-day schedules & walk smoothly between districts
    const showNpcLabels = this.match.phase !== 'lobby';
    for (const entry of this.npcRigs.values()) {
      const dest = getNpcDestinationForTime(entry.def.id, entry.def.homeX, entry.def.homeZ, this.timeOfDay);
      const ang = this.elapsed * 0.42 + entry.def.homeX;
      const rad = Math.min(1.6, entry.def.patrolRadius * 0.48);
      const targetX = dest.x + Math.cos(ang) * rad;
      const targetZ = dest.z + Math.sin(ang) * rad;
      const toX = targetX - entry.curX;
      const toZ = targetZ - entry.curZ;
      const dist = Math.hypot(toX, toZ);
      const walkStep = Math.min(dist, 2.35 * dt);
      if (dist > 0.05) {
        entry.curX += (toX / dist) * walkStep;
        entry.curZ += (toZ / dist) * walkStep;
      }
      const dx = entry.curX - entry.lastX;
      const dz = entry.curZ - entry.lastZ;
      const spd = Math.hypot(dx, dz) / Math.max(0.016, dt);
      entry.lastX = entry.curX;
      entry.lastZ = entry.curZ;
      if (Math.hypot(entry.curX - camPos.x, entry.curZ - camPos.z) > 28) {
        entry.rig.root.visible = false;
        continue;
      }
      entry.rig.root.visible = true;
      entry.rig.root.position.set(entry.curX, 0, entry.curZ);
      if (entry.rig.nameSprite) entry.rig.nameSprite.visible = showNpcLabels;
      if (spd > 0.08) entry.rig.model.rotation.y = Math.atan2(dx, dz);
      animateExplorerRig(entry.rig, this.elapsed, dt, {
        speed: spd,
        sprinting: false,
        crouching: false,
        swimming: false,
        skydiving: false,
        parachuteOpen: false,
        downed: false,
        casting: false,
      });
    }

    // Spin & bob undiscovered Knowledge Relics
    for (const rg of this.relicMeshes.values()) {
      if (!rg.visible) continue;
      const cry = rg.getObjectByName('relic-crystal');
      if (cry) {
        cry.rotation.y = this.elapsed * 1.4;
        cry.position.y = 1.15 + Math.sin(this.elapsed * 2.4) * 0.14;
      }
    }

    // Gently rotate rooftop Knowledge District Beacon Crystals
    for (const db of this.districtBeacons) {
      db.crystal.rotation.y = this.elapsed * 0.9 + db.phase;
      db.crystal.position.y = db.baseY + Math.sin(this.elapsed * 1.6 + db.phase) * 0.38;
      db.ring.rotation.z = -this.elapsed * 0.55 + db.phase;
    }

    // Animate live in-world physics rigs (subtle pulse on Ohm coil rings & calibrated beacons)
    for (const entry of this.physicsRigs.values()) {
      if (entry.def.kind === 'ohm_pylon' && entry.ring) {
        const pulse = entry.state.overloaded ? 0.16 : 0.06;
        entry.ring.position.y = 2.0 + Math.sin(this.elapsed * (entry.state.overloaded ? 9 : 2.6)) * pulse;
        entry.ring.rotation.z = this.elapsed * (entry.state.calibrated ? 1.4 : 0.7);
      } else if (entry.def.kind === 'lever_seesaw' && entry.state.calibrated) {
        entry.pivot.rotation.z = Math.sin(this.elapsed * 1.8) * 0.015;
      }
    }

    // Expand and fade active invention deployment pulse rings
    for (let i = this.deployPulses.length - 1; i >= 0; i--) {
      const dp = this.deployPulses[i];
      dp.age += dt;
      const t = dp.age / dp.maxAge;
      if (t >= 1) {
        this.scene.remove(dp.mesh);
        (dp.mesh.material as THREE.Material).dispose();
        this.deployPulses.splice(i, 1);
      } else {
        const ease = 1 - (1 - t) * (1 - t);
        const s = 0.6 + ease * dp.maxScale;
        dp.mesh.scale.set(s, s, 1);
        (dp.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.92;
      }
    }

    // Spin & discover Mystery Zone Shrines
    const activePlayer = this.match.getPlayer();
    for (const mz of MYSTERY_ZONES) {
      const mg = this.mysteryMeshes.get(mz.id);
      if (!mg || !mg.visible) continue;
      const cry = mg.getObjectByName('mystery-crystal');
      const ring = mg.getObjectByName('mystery-ring');
      if (cry) {
        cry.rotation.y = -this.elapsed * 1.25;
        cry.rotation.x = Math.sin(this.elapsed * 1.3) * 0.25;
        cry.position.y = 1.65 + Math.sin(this.elapsed * 2.2 + mz.x) * 0.18;
      }
      if (ring) {
        ring.rotation.z = this.elapsed * 0.9;
      }
      if (
        this.match.phase === 'playing' &&
        activePlayer &&
        !this.discoveredMysteriesSet.has(mz.id) &&
        Math.hypot(activePlayer.x - mz.x, activePlayer.z - mz.z) < 4.8
      ) {
        this.discoveredMysteriesSet.add(mz.id);
        mg.visible = false;
        this.onDiscoverMystery?.(mz.id);
      }
    }

    const paused = this.callbacks.isPaused();
    if (!paused && (this.match.phase === 'airship' || this.match.phase === 'skydiving' || this.match.phase === 'playing')) {
      this.match.tick(dt, false);

      // Update Skyship mesh
      this.skyshipGroup.visible = this.match.airship.active;
      if (this.match.airship.active) {
        this.skyshipGroup.position.set(this.match.airship.x, this.match.airship.y, this.match.airship.z);
        this.skyshipGroup.rotation.y = this.match.airship.heading;
      }

      if (this.match.phase === 'playing') {
        this.updateVehicles(dt);
      }

      const p = this.match.getPlayer();
      if (p && p.status === 'alive' && !p.inVehicleId) {
        const input = this.callbacks.getInput();
        let ix = input.x;
        let iy = input.y;
        const mag = Math.hypot(ix, iy);
        if (mag > 1) {
          ix /= mag;
          iy /= mag;
        }

        if (this.match.phase === 'skydiving' && p.skydiving) {
          // Freefall & Parachute gliding physics
          const fallSpd = p.parachuteOpen ? 5.2 : 12.2;
          this.playerY = Math.max(0, this.playerY - fallSpd * dt);
          const sinY = Math.sin(this.cameraYaw);
          const cosY = Math.cos(this.cameraYaw);
          const moveX = ix * cosY - iy * sinY;
          const moveZ = -ix * sinY - iy * cosY;
          const glideSpd = p.parachuteOpen ? 10.5 : 15.5;
          const nx = Math.max(-WORLD_HALF_SIZE + 4, Math.min(WORLD_HALF_SIZE - 4, p.x + moveX * glideSpd * dt));
          const nz = Math.max(-WORLD_HALF_SIZE + 4, Math.min(WORLD_HALF_SIZE - 4, p.z + moveZ * glideSpd * dt));
          const heading = mag > 0.05 ? Math.atan2(moveX, moveZ) : p.heading;
          this.match.setPlayerTransform(nx, this.playerY, nz, heading, Math.hypot(nx - p.x, nz - p.z), false);
          if (this.playerY <= 12 && !p.parachuteOpen) {
            this.match.deployParachute();
          }
        } else if (this.match.phase === 'playing') {
          let nx = p.x;
          let nz = p.z;
          let heading = p.heading;
          let moved = 0;

          if (mag > 0.05) {
            const speedMult = this.match.getPlayerSpeedMultiplier() * (input.sprint && !input.crouch ? 1.48 : 1.0);
            const baseSpeed = 7.4 * speedMult;
            const sinY = Math.sin(this.cameraYaw);
            const cosY = Math.cos(this.cameraYaw);
            const moveX = ix * cosY - iy * sinY;
            const moveZ = -ix * sinY - iy * cosY;
            const safe = resolveWorldCollisions(
              p.x + moveX * baseSpeed * dt,
              p.z + moveZ * baseSpeed * dt,
              0.55,
              WORLD_HALF_SIZE - 2,
              this.playerY,
            );
            moved = Math.hypot(safe.x - p.x, safe.z - p.z);
            nx = safe.x;
            nz = safe.z;
            heading = Math.atan2(moveX, moveZ);

            if (moved > 0.01 && Math.abs(this.playerY - getWalkableElevation(nx, nz, this.playerY)) <= 0.12 && !isInWater(nx, nz)) {
              this.stepTimer -= dt;
              if (this.stepTimer <= 0) {
                this.stepTimer = input.sprint ? 0.28 : 0.42;
                soundEngine.playStep();
              }
            }
          }

          // Ground elevation including rooftop ramps, decks & wall climbing!
          const groundY = getWalkableElevation(nx, nz, this.playerY);
          const waterHere = groundY <= 0.1 && isInWater(nx, nz);
          const climbRoofY = this.getClimbableRoofHeight(nx, nz);

          if (input.jump && climbRoofY !== null && this.playerY < climbRoofY && !waterHere) {
            this.isClimbing = true;
            this.playerVelY = 4.6;
            this.playerY = Math.min(climbRoofY + 0.05, this.playerY + 5.2 * dt);
          } else {
            this.isClimbing = false;
            if (input.jump && Math.abs(this.playerY - groundY) <= 0.08 && !waterHere) {
              this.playerVelY = 7.9;
            }
            this.playerVelY -= 21 * dt;
            this.playerY += this.playerVelY * dt;
            if (this.playerY <= groundY) {
              this.playerY = groundY;
              this.playerVelY = 0;
            }
          }

          this.match.setPlayerTransform(nx, this.playerY, nz, heading, moved, input.crouch);
        }
      }
    } else if (this.match.phase === 'lobby') {
      this.skyshipGroup.visible = false;
    }

    // Lobby Pedestal & Home Interior LOD visibility
    this.lobbyPedestal.visible = this.match.phase === 'lobby';
    if (this.homeShowcaseGroup) {
      this.homeShowcaseGroup.visible =
        this.match.phase === 'lobby' ||
        Math.hypot(this.camera.position.x, this.camera.position.z - 32) < 36;
    }

    // Knowledge Safe Zone visuals
    const z = this.match.zone;
    const showZone = this.match.mode !== 'explore' && this.match.phase !== 'lobby';
    this.zoneWall.visible = showZone;
    this.zoneRing.visible = showZone;
    this.nextZoneRing.visible = showZone;
    this.zoneWall.position.set(z.centerX, 18, z.centerZ);
    this.zoneWall.scale.set(Math.max(1, z.radius), 1, Math.max(1, z.radius));
    this.zoneRing.position.set(z.centerX, 0.2, z.centerZ);
    this.zoneRing.scale.set(Math.max(1, z.radius), Math.max(1, z.radius), 1);
    this.nextZoneRing.position.set(z.targetCenterX, 0.16, z.targetCenterZ);
    this.nextZoneRing.scale.set(Math.max(1, z.targetRadius), Math.max(1, z.targetRadius), 1);

    this.syncExplorers(dt);
    // Smooth interpolation of real WebSocket remote human players + speech bubble TTL
    for (const entry of this.remoteRigs.values()) {
      const prevPos = entry.rig.root.position.clone();
      entry.rig.root.position.lerp(entry.target, Math.min(1, dt * 10));
      entry.rig.model.rotation.y = entry.targetHeading;
      if (entry.chatSprite && entry.chatExpiresAt && this.elapsed > entry.chatExpiresAt) {
        entry.rig.root.remove(entry.chatSprite);
        entry.chatSprite.material.map?.dispose();
        entry.chatSprite.material.dispose();
        entry.chatSprite = undefined;
      }
      const moveSpeed = entry.rig.root.position.distanceTo(prevPos) / Math.max(0.01, dt);
      animateExplorerRig(entry.rig, this.elapsed, dt, {
        speed: moveSpeed,
        sprinting: moveSpeed > 5,
        crouching: false,
        swimming: isInWater(entry.rig.root.position.x, entry.rig.root.position.z),
        skydiving: entry.rig.root.position.y > 12,
        parachuteOpen: entry.rig.root.position.y > 14,
        downed: false,
        casting: false,
      });
    }
    this.syncLoot();
    this.syncCombatFx();

    // Companion Drone hovering near player
    const p = this.match.getPlayer();
    if (p && p.status === 'alive') {
      const targetDX =
        this.match.phase === 'lobby' ? 1.5 : p.x + Math.cos(p.heading) * 1.45;
      const targetDZ =
        this.match.phase === 'lobby' ? 29.2 : p.z - Math.sin(p.heading) * 1.45;
      const targetDY =
        (this.match.phase === 'lobby' ? 2.1 : this.playerY + 2.35) +
        Math.sin(this.elapsed * 3.1) * 0.14;
      this.companionDrone.visible = this.match.phase !== 'airship';
      this.companionDrone.position.lerp(_camTarget.set(targetDX, targetDY, targetDZ), Math.min(1, dt * 6));
      _tmpQuat.setFromAxisAngle(_upAxis, p.heading + Math.sin(this.elapsed) * 0.12);
      this.companionDrone.quaternion.slerp(_tmpQuat, Math.min(1, dt * 6));
    }

    // Camera Choreography + dynamic FOV boost on sprint/skydive/vehicle!
    const inputForFov = this.callbacks.getInput();
    const targetFov =
      this.match.phase === 'skydiving'
        ? 64
        : p && (p.inVehicleId || (inputForFov.sprint && Math.hypot(inputForFov.x, inputForFov.y) > 0.2))
          ? 62
          : 56;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 6));
      this.camera.updateProjectionMatrix();
    }

    // Skydiving wind streak particles
    if (this.windStreaks) {
      const showWind = this.match.phase === 'skydiving' && !!p;
      this.windStreaks.visible = showWind;
      if (showWind && p) {
        this.windStreaks.position.set(p.x, this.playerY, p.z);
        const wpos = this.windStreaks.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < wpos.count; i++) {
          let wy = wpos.getY(i) + (p.parachuteOpen ? 10 : 28) * dt;
          if (wy > 9) wy = -9;
          wpos.setY(i, wy);
        }
        wpos.needsUpdate = true;
      }
    }

    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);
    const shakeMag = this.cameraTrauma * this.cameraTrauma * 0.36;
    const shakeX = shakeMag > 0.002 ? Math.sin(this.elapsed * 43) * shakeMag : 0;
    const shakeY = shakeMag > 0.002 ? Math.cos(this.elapsed * 37) * shakeMag : 0;

    if (this.match.phase === 'lobby') {
      const orbitDist = 6.2;
      const centerX = 0.1;
      const centerZ = 28.9;
      const lx = centerX + Math.sin(this.lobbyYaw) * orbitDist;
      const lz = centerZ + Math.cos(this.lobbyYaw) * orbitDist;
      this.camera.position.lerp(_camPos.set(lx, 2.02, lz), 1 - Math.exp(-7 * dt));
      this.camera.lookAt(centerX, 1.15, centerZ);
    } else if (this.match.phase === 'airship') {
      const sx = this.match.airship.x;
      const sy = this.match.airship.y;
      const sz = this.match.airship.z;
      const h = this.match.airship.heading;
      // Aspect-compensated elevated three-quarter chase view so the full skyship
      // AND sprawling Rtiqa metropolis below remain framed on desktop & narrow mobile.
      const aspectComp = this.camera.aspect < 0.85 ? 1.55 : 1.0;
      const back = 42 * aspectComp;
      const side = 16 * aspectComp;
      const up = 20 * aspectComp;
      const desiredX = sx - Math.sin(h) * back + Math.cos(h) * side;
      const desiredY = sy + up;
      const desiredZ = sz - Math.cos(h) * back - Math.sin(h) * side;
      if (this.lastCameraPhase !== 'airship') {
        this.camera.position.set(desiredX, desiredY, desiredZ);
      } else {
        this.camera.position.lerp(_camPos.set(desiredX, desiredY, desiredZ), 1 - Math.exp(-5 * dt));
      }
      this.camera.lookAt(sx, sy - 4, sz);
    } else if (p) {
      const rawDist = p.skydiving ? 16 : this.cameraDist;
      const insideBuilding =
        this.playerY < 4.8 &&
        CITY_BUILDINGS.some(
          (b) =>
            b.enterable &&
            Math.abs(p.x - b.x) < b.halfW + 0.4 &&
            Math.abs(p.z - b.z) < b.halfD + 0.4,
        );
      const dist = insideBuilding ? Math.min(rawDist, 4.6) : rawDist;
      const camX = p.x + Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * dist;
      const camZ = p.z + Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * dist;
      const camY = Math.max(
        insideBuilding ? 1.5 : 1.8,
        this.playerY + (p.skydiving ? 5.5 : insideBuilding ? 1.45 : 2.1) + Math.sin(this.cameraPitch) * dist,
      );
      const alpha = 1 - Math.exp(-10 * dt);
      this.camera.position.lerp(_camPos.set(camX + shakeX, camY + shakeY, camZ), alpha);
      _lookAt.set(p.x + shakeX * 0.5, this.playerY + (p.crouching ? 1.0 : 1.45) + shakeY * 0.5, p.z);
      this.camera.lookAt(_lookAt);
    }

    this.lastCameraPhase = this.match.phase;
    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.12) {
      this.snapshotTimer = 0;
      const nearVehId = p ? this.getNearbyVehicleOrTrainId(p.x, p.z) : null;
      this.callbacks.onSnapshot(this.activeVehicleId ?? nearVehId);
    }
  }

  public triggerContextInteract(): void {
    const ctx = this.match.getNearbyInteract();
    if (!ctx) return;
    if (ctx.kind === 'loot') {
      this.match.tryPickupLoot(ctx.id);
      this.syncLoot();
      this.callbacks.onSnapshot(this.activeVehicleId);
    } else if (ctx.kind === 'rescue') {
      this.match.rescueNearbyTeammate();
      this.callbacks.onSnapshot(this.activeVehicleId);
    } else if (ctx.kind === 'share') {
      this.match.shareSpareToolWithNearbyTeammate();
      this.callbacks.onSnapshot(this.activeVehicleId);
    } else if (ctx.kind === 'recall') {
      this.callbacks.onOpenContext('recall', ctx.id);
    } else if (ctx.kind === 'relic') {
      this.callbacks.onOpenContext('relic', ctx.id);
    } else if (ctx.kind === 'npc') {
      this.callbacks.onOpenContext('npc', ctx.id);
    } else if (ctx.kind === 'home') {
      this.callbacks.onOpenContext('home', ctx.id);
    } else {
      this.callbacks.onOpenContext('duel', ctx.id);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private handleVisibilityChange = (): void => {
    this.pageHidden = document.hidden;
    if (!this.pageHidden && !this.disposed) {
      this.clock.getDelta(); // Reset delta so animations don't jump after tab return
      cancelAnimationFrame(this.frameId);
      window.clearTimeout(this.frameId);
      this.tick();
    }
  };

  public getPerfStats(): {
    loadTimeMs: number;
    fps: number;
    isSoftwareGl: boolean;
    drawCalls: number;
    triangles: number;
    geometries: number;
    textures: number;
    batchedSourceMeshes: number;
    batchedMergedMeshes: number;
    jsHeapMB: number | null;
  } {
    const info = this.renderer.info;
    const perfMem = (performance as unknown as { memory?: { usedJSHeapSize?: number } }).memory;
    const jsHeapMB =
      perfMem && typeof perfMem.usedJSHeapSize === 'number'
        ? Math.round((perfMem.usedJSHeapSize / (1024 * 1024)) * 10) / 10
        : null;
    return {
      loadTimeMs: this.loadTimeMs,
      fps: this.currentFps,
      isSoftwareGl: this.isSoftwareGl,
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      batchedSourceMeshes: this.batchInfo.sourceMeshes,
      batchedMergedMeshes: this.batchInfo.mergedMeshes,
      jsHeapMB,
    };
  }

  private tick = (): void => {
    if (this.disposed) return;
    if (this.pageHidden) {
      this.frameId = window.setTimeout(this.tick, 250);
      return;
    }
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    this.frameCounter += 1;
    const now = performance.now();
    if (now - this.fpsSampleStart >= 400) {
      this.currentFps = Math.max(1, Math.round((this.frameCounter * 1000) / Math.max(1, now - this.fpsSampleStart)));
      this.frameCounter = 0;
      this.fpsSampleStart = now;
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.activeCameraPointerId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.activeCameraPointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.activeCameraPointerId !== e.pointerId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (this.match.phase === 'lobby') {
      this.lobbyYaw -= dx * 0.008 * this.cameraSensitivity;
      return;
    }
    this.cameraYaw -= dx * 0.0065 * this.cameraSensitivity;
    this.cameraPitch = THREE.MathUtils.clamp(
      this.cameraPitch + dy * 0.0045 * this.cameraSensitivity,
      0.16,
      1.05,
    );
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.activeCameraPointerId === e.pointerId) {
      this.activeCameraPointerId = null;
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    this.cameraDist = THREE.MathUtils.clamp(this.cameraDist + e.deltaY * 0.012, 8, 26);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / Math.max(height, 1);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (!this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    if (this.ambientMotes) {
      this.ambientMotes.geometry.dispose();
      (this.ambientMotes.material as THREE.Material).dispose();
    }
    if (this.waterfallHandle) {
      this.waterfallHandle.waterMat.map?.dispose();
      this.waterfallHandle.waterMat.dispose();
      this.waterfallHandle.mistPoints.geometry.dispose();
      (this.waterfallHandle.mistPoints.material as THREE.Material).dispose();
    }

    // Thorough scene graph traversal to eliminate GPU geometry/material/sprite-map leaks on unmount
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    const disposedTex = new Set<THREE.Texture>();
    this.scene.traverse((obj) => {
      const anyObj = obj as unknown as {
        geometry?: THREE.BufferGeometry;
        material?: THREE.Material | THREE.Material[];
      };
      if (anyObj.geometry && !disposedGeos.has(anyObj.geometry)) {
        disposedGeos.add(anyObj.geometry);
        anyObj.geometry.dispose();
      }
      if (anyObj.material) {
        const mats = Array.isArray(anyObj.material) ? anyObj.material : [anyObj.material];
        for (const m of mats) {
          if (disposedMats.has(m)) continue;
          disposedMats.add(m);
          const rec = m as unknown as Record<string, unknown>;
          for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
            const tex = rec[key];
            if (tex && tex instanceof THREE.Texture && !disposedTex.has(tex)) {
              disposedTex.add(tex);
              tex.dispose();
            }
          }
          m.dispose();
        }
      }
    });

    this.fxBeamGeo.dispose();
    this.fxSphereGeo.dispose();
    this.fxPulseRingGeo.dispose();
    this.fxDomeGeo.dispose();
    this.fxZoneRingGeo.dispose();
    this.textures.dispose();
    this.envTarget.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

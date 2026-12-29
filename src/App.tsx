import { useCallback, useEffect, useRef, useState } from 'react';
import { CharacterStudioModal } from './components/CharacterStudioModal';
import { FullMapModal } from './components/FullMapModal';
import { GameLobby } from './components/GameLobby';
import { GlobalHubModal } from './components/GlobalHubModal';
import { InventoryDrawer } from './components/InventoryDrawer';
import { LabPulseModal } from './components/LabPulseModal';
import { PlayerHomeModal } from './components/PlayerHomeModal';
import { PlayingHud } from './components/PlayingHud';
import { PostLossCoachModal } from './components/PostLossCoachModal';
import { ProgressionHubModal } from './components/ProgressionHubModal';
import { SmartTutorDrawer } from './components/SmartTutorDrawer';
import { ScientificAcademyModal } from './components/ScientificAcademyModal';
import { ScientificDuelModal } from './components/ScientificDuelModal';
import { OnboardingGuidedModal } from './components/OnboardingGuidedModal';
import { InteractiveCompetitionModal } from './components/InteractiveCompetitionModal';
import {
  DynamicLabEncounterModal,
  DynamicProgressMetrics,
} from './components/DynamicLabEncounterModal';
import { GrandAdventuresModal } from './components/GrandAdventuresModal';
import { SettingsModal } from './components/SettingsModal';
import { soundEngine } from './core/audio';
import { DifficultyLevel } from './core/challenges';
import { ServerConnectionState } from './core/deviceAndHudConfig';
import { AppLang, LANG_META, translateUI } from './core/i18n';
import {
  MultiplayerRoomInfo,
  OnlineAccount,
  onlineClient,
} from './core/onlineClient';
import { useDeviceProfile } from './hooks/useDeviceProfile';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  computeLoadoutStats,
  ExplorerAppearance,
  HomeThemeId,
  MapId,
  WeatherMode,
} from './core/catalog';
import {
  ExplorerState,
  MatchEngine,
  MatchMode,
  MatchSnapshot,
  MatchSummary,
} from './core/matchEngine';
import {
  awardMysteryDiscovery,
  awardRelicDiscovery,
  completeProfileKnowledgeNode,
  completeWorldQuest,
  computeLevel,
  craftProfileCustomTool,
  GraphicsQuality,
  loadProfile,
  PlayerProfile,
  purchaseHomeCosmetic,
  purchaseHomeFurniture,
  recordDisciplineAssist,
  recordDisciplineLearning,
  recordProfileCombatDiagnostics,
  recordScientificClashOutcome,
  saveProfile,
  setLearnerTier,
  TimeMode,
  toggleHomeFurniture,
  unlockBadges,
} from './core/profileStore';
import { ScientificDiscipline } from './core/scientificCombatEngine';
import {
  getWorldEventById,
  selectActiveWorldEvent,
} from './core/dynamicPhenomenaAndInventionEngine';
import {
  getInventionDeployEffect,
  InWorldRigDef,
  InWorldRigState,
} from './core/inWorldSimulationEngine';
import { KnowledgeDomainId } from './core/knowledgeTreeEngine';
import { disciplineToDomain, LossDiagnosisReport } from './core/dynamicAdventuresAndTutor';
import { MYSTERY_ZONES, VEHICLE_SKINS } from './core/progressionSystems';
import { ROBOT_BEHAVIORS } from './core/advancedAiSystems';
import { WORLD_NPCS, WORLD_RELICS } from './world/cityLayout';
import { RtiqaWorldEngine, WorldInput } from './world/RtiqaWorldEngine';
import {
  claimJourneyChapterReward,
  createInitialJourneyProgressState,
  evaluateLocationStepUpdates,
  getBuildingStationById,
  JourneyEventKind,
  JourneyProgressState,
  recordJourneyEvent,
} from './core/livingWorldJourneyEngine';
import {
  createInitialGrandAdventureProgress,
  GrandAdventureProgressState,
} from './core/grandAdventuresEngine';

type OverlayPanel = 'none' | 'inventory' | 'studio' | 'settings' | 'map' | 'rankings' | 'home' | 'progression' | 'academy';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const matchRef = useRef<MatchEngine | null>(null);
  const worldRef = useRef<RtiqaWorldEngine | null>(null);

  const keysRef = useRef<Set<string>>(new Set());
  const touchPadRef = useRef({
    joyX: 0,
    joyY: 0,
    joySprint: false,
    sprint: false,
    jump: false,
    crouch: false,
  });
  const panelRef = useRef<OverlayPanel>('none');
  const duelRivalRef = useRef<string | null>(null);
  const recallStationRef = useRef<string | null>(null);
  const activeNpcRef = useRef<string | null>(null);
  const labOpenRef = useRef(false);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const profileRef = useRef<PlayerProfile>(profile);
  profileRef.current = profile;

  const [selectedMode, setSelectedMode] = useState<MatchMode>('squad');
  const [selectedMap, setSelectedMap] = useState<MapId>('metropolis');
  const [panel, setPanel] = useState<OverlayPanel>('none');
  const [duelRivalId, setDuelRivalId] = useState<string | null>(null);
  const [recallStationId, setRecallStationId] = useState<string | null>(null);
  const [activeNpcId, setActiveNpcId] = useState<string | null>(null);
  const [academyDiscipline, setAcademyDiscipline] = useState<ScientificDiscipline>('electricity');
  const [academyTab, setAcademyTab] = useState<'tree' | 'learn' | 'workbench' | 'dynamic' | 'foundations' | 'clash' | 'mastery'>('tree');
  const [academyDomain, setAcademyDomain] = useState<KnowledgeDomainId>('physics');
  const [academyNodeId, setAcademyNodeId] = useState<string | null>(null);
  const [activeCoachReport, setActiveCoachReport] = useState<LossDiagnosisReport | null>(null);
  const [labOpen, setLabOpen] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);
  const tutorOpenRef = useRef(false);
  tutorOpenRef.current = tutorOpen;
  const [snapshot, setSnapshot] = useState<MatchSnapshot | null>(null);
  const [inviteCode] = useState(() => `RTQ-${Math.floor(1000 + Math.random() * 8999)}`);
  const [lang, setLang] = useState<AppLang>(() => (profile.arabic ? 'ar' : 'en'));
  const [onlineAccount, setOnlineAccount] = useState<OnlineAccount | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [connectionState, setConnectionState] = useState<ServerConnectionState>(() =>
    onlineClient.getConnectionState(),
  );
  const [activeRoom, setActiveRoom] = useState<MultiplayerRoomInfo | null>(null);
  const [matchmakingQueued, setMatchmakingQueued] = useState(false);
  const [matchmakingQueueSize, setMatchmakingQueueSize] = useState(0);
  const [remoteToast, setRemoteToast] = useState<string | null>(null);
  const [syncResult, setSyncResult] = useState<{ verifiedXp?: number; ratingDelta?: number } | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showCompetition, setShowCompetition] = useState(false);
  const [showDynamicLab, setShowDynamicLab] = useState(false);
  const [activeWorldEventId, setActiveWorldEventId] = useState<string>(() =>
    selectActiveWorldEvent(Math.floor(Date.now() / (1000 * 60 * 15))).id,
  );
  const [solvedControlSeeds, setSolvedControlSeeds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('rtiqa_solved_ctrl_seeds_v1');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [dynamicMetrics, setDynamicMetrics] = useState<DynamicProgressMetrics>(() => {
    try {
      const raw = window.localStorage.getItem('rtiqa_dynamic_metrics_v1');
      if (raw) return JSON.parse(raw) as DynamicProgressMetrics;
    } catch {
      // ignore storage errors
    }
    return {
      recallAccuracy: 0.72,
      controlAccuracy: 0,
      unseenTransferSuccesses: 0,
      discoveredInventions: [],
    };
  });
  const [nearbyRig, setNearbyRig] = useState<{ def: InWorldRigDef; state: InWorldRigState } | null>(null);
  const [nearbyProp, setNearbyProp] = useState<{ id: string; labelAr: string; labelEn: string } | null>(null);
  const rigChallengeRef = useRef<{
    key: string;
    challenge: NonNullable<Awaited<ReturnType<typeof onlineClient.requestLearningChallenge>>['challenge']>;
  } | null>(null);
  const [calibratedRigIds, setCalibratedRigIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('rtiqa_calibrated_rigs_v1');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [activeInventionIdx, setActiveInventionIdx] = useState(0);
  const [inventionCooldown, setInventionCooldown] = useState(0);
  const [touchCrouchActive, setTouchCrouchActive] = useState(false);
  const [touchSprintActive, setTouchSprintActive] = useState(false);
  const [journeyProgress, setJourneyProgress] = useState<JourneyProgressState>(() => {
    try {
      const raw = window.localStorage.getItem('rtiqa_journey_progress_v1');
      if (raw) return JSON.parse(raw) as JourneyProgressState;
    } catch {
      // ignore storage errors
    }
    return createInitialJourneyProgressState();
  });
  const [showGrandAdventures, setShowGrandAdventures] = useState(false);
  const [grandAdventureSeed] = useState<number>(() => Math.floor(Date.now() % 100000) + 17);
  const [grandAdventureProgress, setGrandAdventureProgress] = useState<GrandAdventureProgressState>(() => {
    try {
      const raw = window.localStorage.getItem('rtiqa_grand_adventures_v1');
      if (raw) return JSON.parse(raw) as GrandAdventureProgressState;
    } catch {
      // ignore storage errors
    }
    return createInitialGrandAdventureProgress();
  });
  const showGrandAdventuresRef = useRef(false);
  showGrandAdventuresRef.current = showGrandAdventures;
  const prevDuelsWonRef = useRef(0);
  const lastJourneyToastKeyRef = useRef('');
  const deployInventionRef = useRef<() => void>(() => {});
  const rigSyncAtRef = useRef<number>(0);
  const resolvedIncidentsRef = useRef<Set<string>>(new Set());
  const device = useDeviceProfile();
  const browserOnline = useOnlineStatus();
  const profileSyncTimerRef = useRef<number | null>(null);

  labOpenRef.current = labOpen;

  panelRef.current = panel;
  duelRivalRef.current = duelRivalId;
  recallStationRef.current = recallStationId;
  activeNpcRef.current = activeNpcId;

  const arabic = lang === 'ar';
  const L = useCallback((ar: string, en: string) => translateUI(lang, ar, en), [lang]);

  useEffect(() => {
    document.documentElement.dir = LANG_META[lang].dir;
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    soundEngine.setMuted(profile.audioMuted);
    soundEngine.setMix({
      master: profile.audioMaster ?? 0.8,
      sfx: profile.audioSfx ?? 0.85,
      music: profile.audioMusic ?? 0.55,
      tutorVoice: profile.audioTutorVoice ?? 0.9,
    });
  }, [profile.audioMuted, profile.audioMaster, profile.audioSfx, profile.audioMusic, profile.audioTutorVoice]);

  // Keep 3D Home showcase, Knowledge Tree, Mystery Shrines, Vehicle Paint & MatchEngine trackers in sync
  useEffect(() => {
    const activeTool = profile.customTools.find((t) => t.id === profile.activeCustomToolId) ?? null;
    matchRef.current?.syncKnowledgeProfile(profile.knowledgeNodes, activeTool);
    matchRef.current?.syncHomeProgress(profile.homeState.discoveredRelics, profile.homeState.completedQuests);
    worldRef.current?.syncHomeShowcase(profile.homeState, profile.appearance.buddySkin);
    const activeVeh = VEHICLE_SKINS.find((v) => v.id === profile.activeVehicleSkin);
    const activeBeh = ROBOT_BEHAVIORS.find((b) => b.id === profile.robotTraining.behavior);
    worldRef.current?.syncProgressionVisuals(
      profile.discoveredMysteries,
      activeVeh?.colorHex,
      profile.robotState.level,
      activeBeh?.colorHex,
    );
  }, [
    profile.homeState,
    profile.appearance.buddySkin,
    profile.discoveredMysteries,
    profile.activeVehicleSkin,
    profile.robotState.level,
    profile.robotTraining.behavior,
    profile.knowledgeNodes,
    profile.customTools,
    profile.activeCustomToolId,
  ]);

  useEffect(() => {
    try {
      window.localStorage.setItem('rtiqa_journey_progress_v1', JSON.stringify(journeyProgress));
    } catch {
      // ignore storage errors
    }
  }, [journeyProgress]);

  const notifyJourneyStageCompleted = useCallback((stageId: string, titleAr: string, titleEn: string) => {
    if (lastJourneyToastKeyRef.current === stageId) return;
    lastJourneyToastKeyRef.current = stageId;
    const msg = profileRef.current.arabic
      ? `✓ أُنجزت خطوة الرحلة: ${titleAr}`
      : `✓ Journey Step Done: ${titleEn}`;
    matchRef.current?.pushEvent('treasure', msg, msg, 4.2);
    setRemoteToast(msg);
    window.setTimeout(() => setRemoteToast(null), 3200);
    soundEngine.playRelic();
  }, []);

  const advanceJourneyEvent = useCallback((kind: JourneyEventKind) => {
    setJourneyProgress((prev) => {
      const res = recordJourneyEvent(prev, kind);
      if (res.newlyCompletedStage) {
        const st = res.newlyCompletedStage;
        window.queueMicrotask(() => notifyJourneyStageCompleted(st.id, st.titleAr, st.titleEn));
      }
      return res.state;
    });
  }, [notifyJourneyStageCompleted]);

  // Expose semantic game lifecycle state on document.body.dataset.state
  useEffect(() => {
    const phase = snapshot?.phase ?? 'lobby';
    let state: 'title' | 'playing' | 'paused' | 'gameover' = 'title';
    if (phase === 'ended') {
      state = 'gameover';
    } else if (phase === 'lobby') {
      state = panel !== 'none' ? 'paused' : 'title';
    } else if (
      (panel !== 'none' && panel !== 'map') ||
      duelRivalId !== null ||
      recallStationId !== null ||
      activeNpcId !== null ||
      labOpen
    ) {
      state = 'paused';
    } else {
      state = 'playing';
    }
    document.body.dataset.state = state;
  }, [snapshot?.phase, panel, duelRivalId, recallStationId, activeNpcId, labOpen]);

  const persistProfile = useCallback((updater: (prev: PlayerProfile) => PlayerProfile, announcement?: { ar: string; en: string }) => {
    setProfile((prev) => {
      const next = updater(prev);
      next.level = computeLevel(next.practiceXp).level;
      next.badges = unlockBadges(next);
      saveProfile(next);
      if (profileSyncTimerRef.current) window.clearTimeout(profileSyncTimerRef.current);
      profileSyncTimerRef.current = window.setTimeout(() => {
        onlineClient
          .syncProfileState({
            practiceXp: next.practiceXp,
            coins: next.coins,
            gems: next.gems,
            appearance: next.appearance as unknown as Record<string, unknown>,
            homeState: next.homeState as unknown as Record<string, unknown>,
            announcementAr: announcement?.ar,
            announcementEn: announcement?.en,
          })
          .catch(() => {});
      }, announcement ? 50 : 450);
      return next;
    });
  }, []);

  const refreshSnap = useCallback((vehId: string | null = null) => {
    const m = matchRef.current;
    if (!m) return;
    setSnapshot(m.getSnapshot(vehId));
  }, []);

  const handleMatchEnd = useCallback(
    (summary: MatchSummary) => {
      persistProfile((prev) => ({
        ...prev,
        practiceXp: prev.practiceXp + summary.xpEarned,
        coins: prev.coins + summary.coinsEarned,
        gems: prev.gems + summary.gemsEarned,
        matchesPlayed: prev.matchesPlayed + 1,
        wins: prev.wins + (summary.victory ? 1 : 0),
        duelsWon: prev.duelsWon + summary.duelsWon,
        rescues: prev.rescues + summary.rescues,
        gearCaptured: prev.gearCaptured + summary.gearCaptured,
      }));
      const m = matchRef.current;
      onlineClient
        .syncMatchRecord({
          mode: m?.mode ?? 'explore',
          victory: summary.victory,
          duelsWon: summary.duelsWon,
          rescues: summary.rescues,
          countersTriggered: summary.countersTriggered,
          distanceMeters: summary.distanceMeters,
        })
        .then((res) => {
          if (res.ok) {
            setSyncResult({ verifiedXp: res.verifiedXp, ratingDelta: res.ratingDelta });
            const acc = onlineClient.getAccount();
            if (acc) setOnlineAccount({ ...acc });
          }
        })
        .catch(() => {});
    },
    [persistProfile],
  );

  // Initialize MatchEngine + Three.js World once
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const match = new MatchEngine(profileRef.current.appearance, {
      onMatchEnd: handleMatchEnd,
    });
    match.setOnServerLootPickup((lootId) => {
      onlineClient.requestLootPickup(lootId);
    });
    match.setWeatherMode(profileRef.current.weatherMode);
    match.syncKnowledgeProfile(
      profileRef.current.knowledgeNodes,
      profileRef.current.customTools.find((t) => t.id === profileRef.current.activeCustomToolId) ?? null,
    );
    match.syncHomeProgress(
      profileRef.current.homeState.discoveredRelics,
      profileRef.current.homeState.completedQuests,
    );
    matchRef.current = match;

    const world = new RtiqaWorldEngine(
      mount,
      match,
      {
        getInput: (): WorldInput => {
          const k = keysRef.current;
          const t = touchPadRef.current;
          const kbX = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
          const kbY = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
          const x = Math.abs(t.joyX) > 0.05 ? t.joyX : kbX;
          const y = Math.abs(t.joyY) > 0.05 ? t.joyY : kbY;
          return {
            x,
            y,
            sprint: t.sprint || t.joySprint || k.has('ShiftLeft') || k.has('ShiftRight'),
            jump: t.jump || k.has('Space'),
            crouch: t.crouch || k.has('KeyZ') || k.has('ControlLeft'),
          };
        },
        isPaused: () =>
          (panelRef.current !== 'none' && panelRef.current !== 'map') ||
          duelRivalRef.current !== null ||
          recallStationRef.current !== null ||
          activeNpcRef.current !== null ||
          labOpenRef.current ||
          showGrandAdventuresRef.current,
        onSnapshot: (vehId) => {
          const snap = match.getSnapshot(vehId);
          setSnapshot(snap);
          const rigNear = worldRef.current?.getNearbyInWorldRig() ?? null;
          setNearbyRig((prev) => {
            if (!prev && !rigNear) return prev;
            if (
              prev &&
              rigNear &&
              prev.def.id === rigNear.def.id &&
              prev.state.value === rigNear.state.value &&
              prev.state.calibrated === rigNear.state.calibrated
            ) {
              return prev;
            }
            return rigNear;
          });
          const propNear = worldRef.current?.getNearbyWorldProp() ?? null;
          setNearbyProp((prev) => (prev?.id === propNear?.id ? prev : propNear));
          const invCd = Math.round(match.getInventionCooldownRemaining() * 10) / 10;
          setInventionCooldown((prev) => (prev === invCd ? prev : invCd));
          if (snap.phase === 'playing' || snap.phase === 'skydiving') {
            onlineClient.sendPlayerState({
              x: snap.player.x,
              y: snap.player.y,
              z: snap.player.z,
              heading: snap.player.heading,
              resonance: snap.player.resonance,
              status: snap.player.status,
              vehicleId: snap.player.inVehicleId,
              crouching: snap.player.crouching,
            });
          }
        },
        onOpenContext: (kind, id) => {
          keysRef.current.clear();
          if (kind === 'duel') {
            setDuelRivalId(id);
          } else if (kind === 'recall') {
            setRecallStationId(id);
          } else if (kind === 'npc') {
            setActiveNpcId(id);
          } else if (kind === 'home') {
            advanceJourneyEvent('home_checked');
            setPanel('home');
          } else if (kind === 'building') {
            const stCfg = getBuildingStationById(id);
            if (stCfg) {
              setAcademyDiscipline(stCfg.discipline);
              setAcademyDomain(stCfg.domain);
              setAcademyTab(stCfg.academyTab);
            } else {
              setAcademyDiscipline('language_logic');
              setAcademyDomain('languages');
              setAcademyTab('foundations');
            }
            setAcademyNodeId(null);
            setPanel('academy');
          } else if (kind === 'relic') {
            const relic = WORLD_RELICS.find((r) => r.id === id);
            persistProfile(
              (prev) => {
                const res = awardRelicDiscovery(prev, id, 50, 40);
                if (res.discoveredNew) {
                  match.syncHomeProgress(
                    res.profile.homeState.discoveredRelics,
                    res.profile.homeState.completedQuests,
                  );
                  worldRef.current?.syncHomeShowcase(
                    res.profile.homeState,
                    res.profile.appearance.buddySkin,
                  );
                }
                return res.profile;
              },
              relic
                ? {
                    ar: `اكتشف ${relic.nameAr} في عالم رتقاء!`,
                    en: `Discovered ${relic.nameEn} in Rtiqa World!`,
                  }
                : undefined,
            );
            soundEngine.playRelic();
            if (relic) {
              match.pushEvent(
                'treasure',
                `اكتشفت أثرًا معرفيًا: ${relic.nameAr} (+50 خبرة · +40 عملة)!`,
                `Discovered Knowledge Relic: ${relic.nameEn} (+50 XP · +40 Coins)!`,
                5.5,
              );
              setRemoteToast(`★ ${profileRef.current.arabic ? relic.nameAr : relic.nameEn}`);
              window.setTimeout(() => setRemoteToast(null), 3500);
            }
            refreshSnap();
          }
        },
        onPropToggled: (propId, open) => {
          onlineClient.sendPropToggle(propId, open);
        },
        onVehicleBoardRequest: (vehicleId) => {
          if (vehicleId) onlineClient.requestBoardVehicle(vehicleId);
          else onlineClient.requestExitVehicle();
        },
      },
      profileRef.current.graphics,
      profileRef.current.timeMode,
    );
    world.setCameraSensitivity(profileRef.current.cameraSensitivity);
    world.syncHomeShowcase(profileRef.current.homeState, profileRef.current.appearance.buddySkin);
    const initVeh = VEHICLE_SKINS.find((v) => v.id === profileRef.current.activeVehicleSkin);
    const initBeh = ROBOT_BEHAVIORS.find((b) => b.id === profileRef.current.robotTraining.behavior);
    world.syncProgressionVisuals(
      profileRef.current.discoveredMysteries,
      initVeh?.colorHex,
      profileRef.current.robotState.level,
      initBeh?.colorHex,
    );
    world.onDiscoverMystery = (mysteryId: string) => {
      const mz = MYSTERY_ZONES.find((m) => m.id === mysteryId);
      let gained: { xpGain: number; coinsGain: number; gemsGain: number } | null = null;
      persistProfile(
        (prev) => {
          const res = awardMysteryDiscovery(prev, mysteryId);
          if (res.discoveredNew) {
            gained = { xpGain: res.xpGain, coinsGain: res.coinsGain, gemsGain: res.gemsGain };
          }
          return res.profile;
        },
        mz
          ? {
              ar: `اكتشف المنطقة الغامضة: ${mz.nameAr}!`,
              en: `Discovered Mystery Zone: ${mz.nameEn}!`,
            }
          : undefined,
      );
      if (mz) {
        soundEngine.playSecretFound();
        const text = gained
          ? profileRef.current.arabic
            ? `◆ سرّ مكتشف: ${mz.nameAr} (+${(gained as { xpGain: number }).xpGain} XP · +${(gained as { gemsGain: number }).gemsGain} جواهر)`
            : `◆ Secret Found: ${mz.nameEn} (+${(gained as { xpGain: number }).xpGain} XP · +${(gained as { gemsGain: number }).gemsGain} Gems)`
          : profileRef.current.arabic
            ? `◆ ${mz.nameAr}`
            : `◆ ${mz.nameEn}`;
        setRemoteToast(text);
        window.setTimeout(() => setRemoteToast(null), 4200);
        match.pushEvent(
          'treasure',
          `اكتشفت المنطقة الغامضة: ${mz.nameAr}!`,
          `Discovered Mystery Zone: ${mz.nameEn}!`,
          5.5,
        );
      }
      refreshSnap();
    };
    match.syncCalibratedRigs(calibratedRigIds);
    world.setAimAssistStrength(profileRef.current.aimAssistStrength);
    worldRef.current = world;

    // Support ?autostart=1 to enter live Explore World immediately
    try {
      const qs = new URLSearchParams(window.location.search);
      if (qs.get('autostart') === '1') {
        setSelectedMode('explore');
        match.setupMatch('explore', profileRef.current.appearance, 'playing', 'metropolis');
        wRebuildSafe();
      } else if (!localStorage.getItem('rtiqa_onboarding_completed')) {
        setShowOnboarding(true);
      }
    } catch {
      // Ignore query/storage parse failures
    }
    function wRebuildSafe() {
      world.rebuildMatchEntities();
      world.syncHomeShowcase(profileRef.current.homeState, profileRef.current.appearance.buddySkin);
    }

    setSnapshot(match.getSnapshot(null));

    const onKeyDown = (e: KeyboardEvent) => {
      soundEngine.unlock();
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
      }
      keysRef.current.add(e.code);

      if (e.repeat) return;
      if (e.code === 'Escape') {
        if (duelRivalRef.current || recallStationRef.current || activeNpcRef.current) return;
        if (tutorOpenRef.current) {
          setTutorOpen(false);
          return;
        }
        setPanel('none');
        return;
      }

      if (match.phase === 'lobby' && panelRef.current === 'none' && (e.code === 'Enter' || e.code === 'Space')) {
        const btn = document.querySelector('[data-start="true"]') as HTMLButtonElement | null;
        btn?.click();
        return;
      }

      if (e.code === 'KeyM' && match.phase !== 'lobby' && !duelRivalRef.current && !recallStationRef.current && !activeNpcRef.current) {
        setPanel((p) => (p === 'map' ? 'none' : 'map'));
        return;
      }

      if (match.phase === 'airship' && e.code === 'Space') {
        world.jumpFromAirship();
        return;
      }
      if (match.phase === 'skydiving' && e.code === 'Space') {
        world.deployParachute();
        return;
      }

      if (match.phase === 'playing' && !duelRivalRef.current && !recallStationRef.current && !activeNpcRef.current && !labOpenRef.current) {
        if (panelRef.current === 'none') {
          if (e.code === 'Digit1') {
            world.fireAbility(1);
            onlineClient.castServerAbility(1, undefined, match.activeDiscipline);
          } else if (e.code === 'Digit2') {
            world.fireAbility(2);
            onlineClient.castServerAbility(2);
          } else if (e.code === 'Digit3') {
            world.fireAbility(3);
            onlineClient.castServerAbility(3);
          } else if (e.code === 'Digit4') {
            world.fireAbility(4);
            onlineClient.castServerAbility(4);
          } else if (e.code === 'Tab') {
            e.preventDefault();
            world.cycleActiveTool(1);
          } else if (e.code === 'KeyQ') world.cycleResonance();
          else if (e.code === 'KeyR') world.triggerEurekaPulse();
          else if (e.code === 'KeyT' && match.labCooldown <= 0) {
            keysRef.current.clear();
            setLabOpen(true);
          } else if (e.code === 'KeyE') {
            const st = world.getNearestLabStation();
            if (st) {
              setAcademyDiscipline(st.discipline);
              setAcademyDomain(disciplineToDomain(st.discipline));
              setAcademyNodeId(null);
              setAcademyTab('tree');
              setPanel('academy');
            } else {
              world.triggerContextInteract();
            }
          } else if (e.code === 'KeyC') {
            if (world.performDodge()) onlineClient.castServerDodge();
          } else if (e.code === 'KeyX') {
            deployInventionRef.current();
          } else if (e.code === 'KeyG') world.toggleCarry();
          else if (e.code === 'KeyF') {
            world.placePingAhead();
            const pl = match.getPlayer();
            if (pl) onlineClient.sendPing(pl.x, pl.z);
          } else if (e.code === 'KeyO') {
            world.toggleNearbyWorldProp();
          } else if (e.code === 'KeyV') {
            world.toggleVehicle();
            refreshSnap();
          } else if (e.code === 'KeyH') {
            world.soundVehicleHorn();
          }
        }
        if (e.code === 'KeyI') setPanel((p) => (p === 'inventory' ? 'none' : 'inventory'));
        else if (e.code === 'KeyU') setPanel((p) => (p === 'studio' ? 'none' : 'studio'));
        else if (e.code === 'KeyB') setTutorOpen((v) => !v);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
      touchPadRef.current = {
        joyX: 0,
        joyY: 0,
        joySprint: false,
        sprint: false,
        jump: false,
        crouch: false,
      };
      setTouchCrouchActive(false);
      setTouchSprintActive(false);
    };

    const flushProfileNow = () => {
      try {
        saveProfile(profileRef.current);
      } catch {
        // Best-effort flush during page teardown
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        onBlur();
        flushProfileNow();
      }
    };

    const onOnline = () => {
      void onlineClient.retryConnection();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pagehide', flushProfileNow);
    window.addEventListener('beforeunload', flushProfileNow);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    (window as unknown as { __rtiqaPerf?: () => unknown }).__rtiqaPerf = () =>
      worldRef.current?.getPerfStats() ?? null;

    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1') {
      match.setupMatch('explore', profileRef.current.appearance, 'playing', 'metropolis');
      world.rebuildMatchEntities();
      setSnapshot(match.getSnapshot(null));
    }

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pagehide', flushProfileNow);
      window.removeEventListener('beforeunload', flushProfileNow);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
      flushProfileNow();
      delete (window as unknown as { __rtiqaPerf?: () => unknown }).__rtiqaPerf;
      world.dispose();
      worldRef.current = null;
    };
  }, [advanceJourneyEvent, handleMatchEnd, persistProfile, refreshSnap]);

  // Pre-fetch signed learning challenge when player steps up to a live 3D apparatus rig
  useEffect(() => {
    const rigId = nearbyRig?.def.id;
    const seed = snapshot?.worldSeed;
    if (!rigId || !seed || !onlineClient.getAccount()) return;
    const chKey = `${rigId}:${seed}`;
    if (rigChallengeRef.current?.key === chKey) return;
    let cancelled = false;
    onlineClient
      .requestLearningChallenge({
        kind: 'rig_calibration',
        targetId: rigId,
        seed,
      })
      .then((res) => {
        if (!cancelled && res.ok && res.challenge) {
          rigChallengeRef.current = { key: chKey, challenge: res.challenge };
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [nearbyRig?.def.id, snapshot?.worldSeed]);

  // Evaluate Living Journey spatial arrivals & real combat victories continuously
  useEffect(() => {
    if (!snapshot || snapshot.phase !== 'playing') {
      prevDuelsWonRef.current = snapshot?.player.duelsWon ?? 0;
      return;
    }
    setJourneyProgress((prev) => {
      const res = evaluateLocationStepUpdates(prev, snapshot.player.x, snapshot.player.z);
      if (res.newlyCompletedStage) {
        const st = res.newlyCompletedStage;
        window.queueMicrotask(() => notifyJourneyStageCompleted(st.id, st.titleAr, st.titleEn));
      }
      return res.state;
    });
    if (snapshot.player.duelsWon > prevDuelsWonRef.current) {
      prevDuelsWonRef.current = snapshot.player.duelsWon;
      advanceJourneyEvent('clash_won');
    }
  }, [snapshot?.phase, snapshot?.player.x, snapshot?.player.z, snapshot?.player.duelsWon, advanceJourneyEvent, notifyJourneyStageCompleted]);

  useEffect(() => {
    const phase = snapshot?.phase ?? 'lobby';
    const anyModal =
      panel !== 'none' ||
      labOpen ||
      showCompetition ||
      showDynamicLab ||
      showGrandAdventures ||
      showOnboarding ||
      duelRivalId !== null ||
      recallStationId !== null ||
      activeNpcId !== null;
    const state =
      phase === 'lobby'
        ? 'title'
        : phase === 'ended'
          ? 'gameover'
          : anyModal
            ? 'paused'
            : 'playing';
    document.body.dataset.state = state;
  }, [
    snapshot?.phase,
    panel,
    labOpen,
    showCompetition,
    showDynamicLab,
    showGrandAdventures,
    showOnboarding,
    duelRivalId,
    recallStationId,
    activeNpcId,
  ]);

  const startMatch = useCallback((mode: MatchMode, mapId: MapId, options?: { spawnAtHome?: boolean }) => {
    soundEngine.unlock();
    const m = matchRef.current;
    const w = worldRef.current;
    if (!m || !w) return;
    setSyncResult(null);
    const startPhase = mode === 'explore' ? 'playing' : 'airship';
    m.setupMatch(mode, profileRef.current.appearance, startPhase, mapId, options);
    m.syncKnowledgeProfile(
      profileRef.current.knowledgeNodes,
      profileRef.current.customTools.find((t) => t.id === profileRef.current.activeCustomToolId) ?? null,
    );
    m.syncHomeProgress(
      profileRef.current.homeState.discoveredRelics,
      profileRef.current.homeState.completedQuests,
    );
    w.rebuildMatchEntities();
    w.syncHomeShowcase(profileRef.current.homeState, profileRef.current.appearance.buddySkin);
    if (options?.spawnAtHome) {
      w.snapCameraBehindPlayer(Math.PI);
      advanceJourneyEvent('home_checked');
    }
    setPanel('none');
    setTouchCrouchActive(false);
    setTouchSprintActive(false);
    setActiveCoachReport(null);
    setDuelRivalId(null);
    setRecallStationId(null);
    setActiveNpcId(null);
    setSnapshot(m.getSnapshot(null));
  }, [advanceJourneyEvent]);

  // Subscribe to structured server connection state (checking / online / offline_standalone / offline_unreachable)
  useEffect(() => onlineClient.subscribeConnectionState(setConnectionState), []);

  // Connect real WebSocket multiplayer & global account session
  useEffect(() => {
    onlineClient.setCallbacks({
      onStatus: (connected) => setWsConnected(connected),
      onRoom: (room) => {
        setActiveRoom(room ? { ...room } : null);
        if (!room) worldRef.current?.resetServerWorldControl();
      },
      onRemotePlayers: (players) => worldRef.current?.setRemotePlayers(players),
      onMatchStarted: (room) => {
        setMatchmakingQueued(false);
        setSelectedMode(room.mode);
        setSelectedMap(room.mapId);
        startMatch(room.mode, room.mapId);
      },
      onMatchmaking: (queued, queueSize) => {
        setMatchmakingQueued(queued);
        setMatchmakingQueueSize(queueSize);
      },
      onReconnected: (roomCode) => {
        setRemoteToast(
          lang === 'ar'
            ? `تمت إعادة الاتصال بالمباراة ${roomCode}!`
            : `Reconnected to live match ${roomCode}!`,
        );
        window.setTimeout(() => setRemoteToast(null), 3500);
      },
      onServerMatchOver: (result) => {
        const myId = onlineClient.getAccount()?.id;
        const myPayout = result.payouts.find((p) => p.id === myId);
        if (myPayout) {
          setSyncResult({ verifiedXp: myPayout.verifiedXp, ratingDelta: myPayout.ratingDelta });
          setRemoteToast(
            lang === 'ar'
              ? `نتيجة موثقة بالخادم: +${myPayout.verifiedXp} خبرة · ${myPayout.ratingDelta >= 0 ? '+' : ''}${myPayout.ratingDelta} تقييم`
              : `Server Verified: +${myPayout.verifiedXp} XP · ${myPayout.ratingDelta >= 0 ? '+' : ''}${myPayout.ratingDelta} Rating`,
          );
          window.setTimeout(() => setRemoteToast(null), 4500);
          onlineClient.ensureSession().then((acc) => {
            if (acc) setOnlineAccount({ ...acc });
          });
        }
      },
      onAntiCheatCorrection: (x, y, z) => {
        const p = matchRef.current?.getPlayer();
        if (p) {
          p.x = x;
          p.y = y;
          p.z = z;
        }
        setRemoteToast(
          lang === 'ar'
            ? 'تمت مزامنة موقعك مع الخادم الموثوق'
            : 'Position synchronized with authoritative server',
        );
        window.setTimeout(() => setRemoteToast(null), 2200);
      },
      onRemotePing: (fromName, x, z) => {
        matchRef.current?.placeTeamPing(x, z, 'marker');
        setRemoteToast(`📍 ${fromName}`);
        window.setTimeout(() => setRemoteToast(null), 2600);
      },
      onRemoteAbilityFx: (fx) => {
        matchRef.current?.spawnRemoteAbilityFx(fx);
      },
      onServerLootSync: (loot) => {
        matchRef.current?.syncServerLoot(loot);
        worldRef.current?.syncLoot();
      },
      onLootOpened: (ev) => {
        matchRef.current?.markServerLootOpened(ev.lootId);
        worldRef.current?.syncLoot();
      },
      onPresetChat: (msg) => {
        const text = lang === 'ar' ? msg.textAr : msg.textEn;
        if (msg.fromId) worldRef.current?.showRemoteSpeechBubble(msg.fromId, text);
        setRemoteToast(`${msg.fromName}: ${text}`);
        window.setTimeout(() => setRemoteToast(null), 3200);
      },
      onEnvironmentSync: ({ weather, timeOfDay }) => {
        worldRef.current?.setServerEnvironment(weather, timeOfDay);
      },
      onVehiclesSync: ({ vehicles, skyTrain }) => {
        worldRef.current?.setServerVehicles(vehicles, skyTrain, onlineClient.getAccount()?.id);
      },
      onPropState: ({ propId, open }) => {
        worldRef.current?.applyRemotePropState(propId, open);
      },
      onAllPropsSync: (props) => {
        for (const [propId, open] of Object.entries(props)) {
          worldRef.current?.applyRemotePropState(propId, open);
        }
      },
      onRigState: ({ rigId, value, calibrated, byId }) => {
        if (byId && byId === onlineClient.getAccount()?.id) return;
        worldRef.current?.updateInWorldRig(rigId, value);
        if (calibrated) {
          setCalibratedRigIds((prev) => {
            if (prev.includes(rigId)) return prev;
            const next = [...prev, rigId];
            matchRef.current?.syncCalibratedRigs(next);
            return next;
          });
        }
      },
      onWorldIncidentUpdate: (inc) => {
        if (inc.completed) {
          resolvedIncidentsRef.current.add(inc.id);
          worldRef.current?.syncCityIncidentVisuals(Array.from(resolvedIncidentsRef.current));
        }
        window.dispatchEvent(new CustomEvent('rtiqa:world-incident', { detail: inc }));
      },
      onWorldEventUpdate: (ev) => {
        window.dispatchEvent(new CustomEvent('rtiqa:world-event', { detail: ev }));
      },
      onNpcEffect: (ev) => {
        matchRef.current?.applyNpcSharedBuff(ev.shield, ev.focus);
        if (ev.byId !== onlineClient.getAccount()?.id) {
          setRemoteToast(
            lang === 'ar'
              ? '✨ تم تفعيل بركة علمية جماعية من المرشد (+درع وتركيز)!'
              : '✨ Shared mentor blessing activated (+Shield & Focus)!',
          );
          window.setTimeout(() => setRemoteToast(null), 2600);
        }
      },
      onError: (err) => {
        const msgMap: Record<string, [string, string]> = {
          vehicle_full: ['المركبة ممتلئة بالكامل حاليًا!', 'This vehicle is currently full!'],
          too_far: ['اقترب أكثر للتفاعل.', 'Move closer to interact.'],
          npc_cooldown: ['المرشد يستعيد طاقته قليلًا — انتظر بضع ثوانٍ.', 'Mentor is recharging — wait a few seconds.'],
          account_muted: ['حسابك مكتوم مؤقتًا.', 'Your account is temporarily muted.'],
          room_full: ['الغرفة ممتلئة.', 'Room is full.'],
        };
        const pair = msgMap[err];
        if (pair) {
          setRemoteToast(lang === 'ar' ? pair[0] : pair[1]);
          window.setTimeout(() => setRemoteToast(null), 2800);
        }
      },
    });
    onlineClient.ensureSession().then((acc) => {
      if (acc) {
        setOnlineAccount({ ...acc });
        const srv = acc.profileState;
        const edu = srv?.educationState;
        if (edu) {
          if (Array.isArray(edu.completedRigs) && edu.completedRigs.length > 0) {
            setCalibratedRigIds((prev) => {
              const merged = Array.from(new Set([...prev, ...edu.completedRigs]));
              matchRef.current?.syncCalibratedRigs(merged);
              try {
                window.localStorage.setItem('rtiqa_calibrated_rigs_v1', JSON.stringify(merged));
              } catch {
                // ignore storage errors
              }
              return merged;
            });
          }
          if (edu.grandAdventureProgress) {
            setGrandAdventureProgress((prev) => {
              const merged: GrandAdventureProgressState = {
                completedStageKeys: Array.from(
                  new Set([...prev.completedStageKeys, ...(edu.grandAdventureProgress.completedStageKeys ?? [])]),
                ),
                completedAdventureIds: Array.from(
                  new Set([...prev.completedAdventureIds, ...(edu.grandAdventureProgress.completedAdventureIds ?? [])]),
                ),
                discoveredSecrets: Array.from(
                  new Set([...prev.discoveredSecrets, ...(edu.grandAdventureProgress.discoveredSecrets ?? [])]),
                ),
                unlockedHiddenLabs: Array.from(
                  new Set([...prev.unlockedHiddenLabs, ...(edu.grandAdventureProgress.unlockedHiddenLabs ?? [])]),
                ),
              };
              try {
                window.localStorage.setItem('rtiqa_grand_adventures_v1', JSON.stringify(merged));
              } catch {
                // ignore storage errors
              }
              return merged;
            });
          }
        }
        if (srv || edu) {
          persistProfile((prev) => {
            const nextKnowledge = { ...prev.knowledgeNodes };
            if (edu?.knowledgeNodeIds) {
              for (const nid of edu.knowledgeNodeIds) {
                if (!nextKnowledge[nid]) {
                  nextKnowledge[nid] = {
                    completedAt: edu.updatedAt || Date.now(),
                    bestAccuracy: 1,
                    experimentsDone: 1,
                    appliedInCombat: 0,
                  };
                }
              }
            }
            const nextRareTools = Array.from(new Set([...(prev.rareTools ?? []), ...(edu?.rareTools ?? [])]));
            return {
              ...prev,
              practiceXp: srv ? Math.max(prev.practiceXp, srv.practiceXp) : prev.practiceXp,
              coins: srv ? Math.max(prev.coins, srv.coins) : prev.coins,
              gems: srv ? Math.max(prev.gems, srv.gems) : prev.gems,
              appearance: srv ? { ...prev.appearance, ...(srv.appearance as Partial<ExplorerAppearance>) } : prev.appearance,
              homeState: srv ? { ...prev.homeState, ...(srv.homeState as Partial<PlayerProfile['homeState']>) } : prev.homeState,
              knowledgeNodes: nextKnowledge,
              rareTools: nextRareTools,
            };
          });
        }
      }
    });
  }, [lang, startMatch, persistProfile]);

  const returnToLobby = useCallback(() => {
    const m = matchRef.current;
    const w = worldRef.current;
    if (!m || !w) return;
    w.resetServerWorldControl();
    m.setupMatch(selectedMode, profileRef.current.appearance, 'lobby', selectedMap);
    w.rebuildMatchEntities();
    setPanel('none');
    setTouchCrouchActive(false);
    setTouchSprintActive(false);
    setDuelRivalId(null);
    setRecallStationId(null);
    setSnapshot(m.getSnapshot(null));
  }, [selectedMode, selectedMap]);

  const handleAppearanceChange = useCallback(
    (next: ExplorerAppearance) => {
      persistProfile((prev) => ({ ...prev, appearance: next }));
      matchRef.current?.updatePlayerAppearance(next);
      refreshSnap();
    },
    [persistProfile, refreshSnap],
  );

  const handleMapSelect = useCallback((mapId: MapId) => {
    setSelectedMap(mapId);
    worldRef.current?.setMapId(mapId);
    refreshSnap();
  }, [refreshSnap]);

  const handleGraphicsChange = useCallback(
    (g: GraphicsQuality) => {
      persistProfile((prev) => ({ ...prev, graphics: g }));
      worldRef.current?.applyGraphicsPreset(g);
    },
    [persistProfile],
  );

  const handleTimeModeChange = useCallback(
    (t: TimeMode) => {
      persistProfile((prev) => ({ ...prev, timeMode: t }));
      worldRef.current?.setTimeMode(t);
    },
    [persistProfile],
  );

  const handleWeatherModeChange = useCallback(
    (w: WeatherMode) => {
      persistProfile((prev) => ({ ...prev, weatherMode: w }));
      worldRef.current?.setWeatherMode(w);
      refreshSnap();
    },
    [persistProfile, refreshSnap],
  );

  const handleToggleAudio = useCallback(() => {
    persistProfile((prev) => ({ ...prev, audioMuted: !prev.audioMuted }));
  }, [persistProfile]);

  const handleToggleLang = useCallback(() => {
    const order: AppLang[] = ['ar', 'en', 'fr', 'es'];
    const nextLang = order[(order.indexOf(lang) + 1) % order.length];
    setLang(nextLang);
    persistProfile((prev) => ({ ...prev, arabic: nextLang === 'ar' }));
  }, [lang, persistProfile]);

  const handleCompleteOnboarding = useCallback(
    (doctrine: ScientificDiscipline, dest: 'school' | 'battle' | 'world') => {
      setShowOnboarding(false);
      try {
        localStorage.setItem('rtiqa_onboarding_completed', '1');
      } catch {
        // ignore storage errors
      }
      persistProfile((prev) => {
        const nextXp = prev.practiceXp + 50;
        const nextCoins = prev.coins + 30;
        return {
          ...prev,
          practiceXp: nextXp,
          coins: nextCoins,
          level: computeLevel(nextXp).level,
        };
      });
      setAcademyDiscipline(doctrine);
      if (dest === 'school') {
        setAcademyTab('foundations');
        setPanel('academy');
      } else if (dest === 'battle') {
        setAcademyTab('clash');
        setPanel('academy');
      } else {
        setPanel('none');
      }
    },
    [persistProfile],
  );

  const handleCompetitionRoundScored = useCallback(
    (payload: {
      discipline: ScientificDiscipline;
      correct: boolean;
      xpAwarded: number;
      coinsAwarded: number;
      shieldDelta: number;
      damageMultiplier: number;
      masteryCredit: number;
    }) => {
      if (!payload.correct || payload.masteryCredit <= 0) return;
      persistProfile((prev) => {
        const learned = recordDisciplineLearning(prev, payload.discipline, 'compete', 1);
        const bonusXp = Math.max(0, payload.xpAwarded - learned.xpGain);
        const nextXp = learned.profile.practiceXp + bonusXp;
        return {
          ...learned.profile,
          practiceXp: nextXp,
          level: computeLevel(nextXp).level,
          coins: learned.profile.coins + payload.coinsAwarded,
        };
      });
      matchRef.current?.applyCompetitionBoost(payload.shieldDelta, payload.damageMultiplier);
      advanceJourneyEvent('skill_learned');
      refreshSnap();
    },
    [advanceJourneyEvent, persistProfile, refreshSnap],
  );

  const persistDynamicMetrics = useCallback((next: DynamicProgressMetrics) => {
    setDynamicMetrics(next);
    try {
      window.localStorage.setItem('rtiqa_dynamic_metrics_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSelectWorldEvent = useCallback((eventId: string) => {
    setActiveWorldEventId(eventId);
    const ev = getWorldEventById(eventId);
    matchRef.current?.setWorldEvent(ev.id);
    worldRef.current?.applyWorldEventVisuals(ev.beaconTintHex, ev.skyTintHex);
    refreshSnap();
  }, [refreshSnap]);

  const handleControlVerified = useCallback(
    (payload: {
      discipline: ScientificDiscipline;
      accuracyRatio: number;
      shieldCharge: number;
      xpAwarded: number;
      seedId: string;
    }) => {
      const isNewSeed = !solvedControlSeeds.includes(payload.seedId);
      const nextSeeds = isNewSeed ? [...solvedControlSeeds, payload.seedId].slice(-60) : solvedControlSeeds;
      if (isNewSeed) {
        setSolvedControlSeeds(nextSeeds);
        try {
          window.localStorage.setItem('rtiqa_solved_ctrl_seeds_v1', JSON.stringify(nextSeeds));
        } catch {
          // ignore
        }
      }
      persistDynamicMetrics({
        ...dynamicMetrics,
        controlAccuracy: Math.max(dynamicMetrics.controlAccuracy, payload.accuracyRatio),
        unseenTransferSuccesses: dynamicMetrics.unseenTransferSuccesses + (isNewSeed ? 1 : 0),
      });
      persistProfile((prev) => {
        const learned = recordDisciplineLearning(prev, payload.discipline, 'apply', payload.accuracyRatio);
        const bonusXp = isNewSeed ? Math.max(0, payload.xpAwarded - learned.xpGain) : 0;
        const nextXp = learned.profile.practiceXp + bonusXp;
        return {
          ...learned.profile,
          practiceXp: nextXp,
          level: computeLevel(nextXp).level,
          coins: learned.profile.coins + (isNewSeed ? 22 : 6),
        };
      });
      matchRef.current?.applyCompetitionBoost(payload.shieldCharge, 1.35);
      advanceJourneyEvent('experiment_applied');
      refreshSnap();
    },
    [advanceJourneyEvent, dynamicMetrics, persistDynamicMetrics, persistProfile, refreshSnap, solvedControlSeeds],
  );

  const handleInventionUnlocked = useCallback(
    (payload: {
      recipeId: string;
      discipline: ScientificDiscipline;
      xpAwarded: number;
      nameAr: string;
      nameEn: string;
    }) => {
      if (dynamicMetrics.discoveredInventions.includes(payload.recipeId)) return;
      persistDynamicMetrics({
        ...dynamicMetrics,
        discoveredInventions: [...dynamicMetrics.discoveredInventions, payload.recipeId],
      });
      persistProfile((prev) => {
        const learned = recordDisciplineLearning(prev, payload.discipline, 'experiment', 1);
        const bonusXp = Math.max(0, payload.xpAwarded - learned.xpGain);
        const nextXp = learned.profile.practiceXp + bonusXp;
        return {
          ...learned.profile,
          practiceXp: nextXp,
          level: computeLevel(nextXp).level,
          coins: learned.profile.coins + 35,
          gems: learned.profile.gems + 2,
        };
      });
      setRemoteToast(L(`اختراع جديد: ${payload.nameAr}`, `New Invention: ${payload.nameEn}`));
      window.setTimeout(() => setRemoteToast(null), 3200);
    },
    [L, dynamicMetrics, persistDynamicMetrics, persistProfile],
  );

  const handleAdjustInWorldRig = useCallback(
    (rigId: string, rawVal: number) => {
      const nextState = worldRef.current?.updateInWorldRig(rigId, rawVal);
      if (!nextState) return;
      const now = performance.now();
      if (nextState.calibrated || now - rigSyncAtRef.current > 120) {
        rigSyncAtRef.current = now;
        onlineClient.sendRigState(rigId, rawVal, nextState.calibrated);
      }
      const near = worldRef.current?.getNearbyInWorldRig(24);
      if (near && near.def.id === rigId) {
        setNearbyRig(near);
        if (nextState.calibrated && !calibratedRigIds.includes(rigId)) {
          const nextIds = [...calibratedRigIds, rigId];
          setCalibratedRigIds(nextIds);
          try {
            window.localStorage.setItem('rtiqa_calibrated_rigs_v1', JSON.stringify(nextIds));
          } catch {
            // ignore storage errors
          }
          matchRef.current?.syncCalibratedRigs(nextIds);
          matchRef.current?.applyCompetitionBoost(near.def.rewardShield, 1.35);
          worldRef.current?.spawnInventionDeployFx(0x10b981, 6.5);
          worldRef.current?.spawnBurstParticles(near.def.x, 1.8, near.def.z, 0x10b981, 18, 5.2);
          soundEngine.playRigLock();
          persistProfile((prev) => {
            const learned = recordDisciplineLearning(prev, near.def.discipline, 'experiment', 1);
            const bonusXp = Math.max(0, near.def.rewardXp - learned.xpGain);
            const nextXp = learned.profile.practiceXp + bonusXp;
            return {
              ...learned.profile,
              practiceXp: nextXp,
              level: computeLevel(nextXp).level,
              coins: learned.profile.coins + 20,
            };
          });
          setRemoteToast(
            L(
              `تمت معايرة ${near.def.titleAr} (+${near.def.rewardXp} XP)`,
              `Calibrated ${near.def.titleEn} (+${near.def.rewardXp} XP)`,
            ),
          );
          window.setTimeout(() => setRemoteToast(null), 3200);
          const cached = rigChallengeRef.current;
          const seed = matchRef.current?.worldSeed;
          if (onlineClient.getAccount() && cached && seed && cached.key === `${rigId}:${seed}`) {
            const waitMs = Math.max(0, 560 - (Date.now() - cached.challenge.issuedAt));
            window.setTimeout(() => {
              void onlineClient.submitLearningVerification({
                challenge: cached.challenge,
                answer: rawVal,
              });
              rigChallengeRef.current = null;
            }, waitMs);
          }
          advanceJourneyEvent('experiment_applied');
          refreshSnap();
        }
      }
    },
    [L, advanceJourneyEvent, calibratedRigIds, persistProfile, refreshSnap],
  );

  const handleDeployInvention = useCallback(() => {
    const unlocked = dynamicMetrics.discoveredInventions;
    if (unlocked.length === 0) return;
    const recipeId = unlocked[activeInventionIdx % unlocked.length];
    const effect = getInventionDeployEffect(recipeId);
    if (!effect) return;
    const res = matchRef.current?.deployInventionEffect(recipeId);
    if (res?.ok && res.effect) {
      worldRef.current?.spawnInventionDeployFx(res.effect.colorHex, res.effect.radiusMeters);
      soundEngine.playEureka();
      setInventionCooldown(res.effect.cooldownSec);
      refreshSnap();
    } else if (res?.reason === 'cooldown') {
      setRemoteToast(L('الأداة في فترة تهدئة', 'Invention cooling down'));
      window.setTimeout(() => setRemoteToast(null), 1800);
    } else if (res?.reason === 'low_focus') {
      setRemoteToast(L('التركيز غير كافٍ لتفعيل الاختراع', 'Not enough focus to deploy'));
      window.setTimeout(() => setRemoteToast(null), 1800);
    }
  }, [L, activeInventionIdx, dynamicMetrics.discoveredInventions, refreshSnap]);

  deployInventionRef.current = handleDeployInvention;

  const handleDuelFinish = useCallback(
    (playerWon: boolean) => {
      const m = matchRef.current;
      const rivalId = duelRivalRef.current;
      setDuelRivalId(null);
      if (!m || !rivalId) return;
      const snapBefore = m.getSnapshot(null);
      m.resolvePlayerDuel(rivalId, playerWon);
      const snapAfter = m.getSnapshot(null);
      persistProfile((prev) => {
        const res = recordProfileCombatDiagnostics(prev, {
          won: playerWon,
          accuracy: playerWon ? 0.9 : 0.48,
          playerDiscipline: m.activeDiscipline,
          rivalDiscipline: 'optics',
          weather: m.weather,
          inWater: snapBefore.environmentInfo.inWater,
          elevated: snapBefore.environmentInfo.elevated,
          overcharged: m.overchargeTimer > 0,
        });
        return res.profile;
      });
      if (playerWon) {
        advanceJourneyEvent('clash_won');
      } else if (snapAfter.lastCombatReport) {
        setActiveCoachReport(snapAfter.lastCombatReport);
      }
      refreshSnap();
    },
    [advanceJourneyEvent, persistProfile, refreshSnap],
  );

  const handleClaimJourneyReward = useCallback(() => {
    const res = claimJourneyChapterReward(journeyProgress);
    if (!res.ok) return;
    setJourneyProgress(res.state);
    soundEngine.playVictory();
    persistProfile(
      (prev) => {
        const nextXp = prev.practiceXp + res.xpAwarded;
        const base = {
          ...prev,
          practiceXp: nextXp,
          level: computeLevel(nextXp).level,
          coins: prev.coins + res.coinsAwarded,
          gems: prev.gems + res.gemsAwarded,
        };
        return { ...base, badges: unlockBadges(base) };
      },
      {
        ar: `أتممت فصل: ${res.chapter.titleAr}!`,
        en: `Completed Chapter: ${res.chapter.titleEn}!`,
      },
    );
    const toast = L(
      `🏆 استلمت مكافأة الرحلة: +${res.xpAwarded} XP · +${res.coinsAwarded} عملة · +${res.gemsAwarded} جواهر`,
      `🏆 Claimed Journey Reward: +${res.xpAwarded} XP · +${res.coinsAwarded} Coins · +${res.gemsAwarded} Gems`,
    );
    setRemoteToast(toast);
    matchRef.current?.pushEvent('treasure', toast, toast, 6);
    window.setTimeout(() => setRemoteToast(null), 4200);
    refreshSnap();
  }, [L, journeyProgress, persistProfile, refreshSnap]);

  const handleGrandAdventureProgress = useCallback(
    (
      next: GrandAdventureProgressState,
      reward: { xpEarned: number; coinsEarned: number; gemsEarned: number; badgeId?: string; rareToolId?: string; message: string },
    ) => {
      setGrandAdventureProgress(next);
      try {
        window.localStorage.setItem('rtiqa_grand_adventures_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      soundEngine.playQuestComplete();
      persistProfile((prev) => {
        const nextXp = prev.practiceXp + reward.xpEarned;
        const nextBadges =
          reward.badgeId && !prev.badges.includes(reward.badgeId)
            ? [...prev.badges, reward.badgeId]
            : prev.badges;
        const prevRareTools = prev.rareTools ?? [];
        const nextRareTools =
          reward.rareToolId && !prevRareTools.includes(reward.rareToolId)
            ? [...prevRareTools, reward.rareToolId]
            : prevRareTools;
        return {
          ...prev,
          practiceXp: nextXp,
          level: computeLevel(nextXp).level,
          coins: prev.coins + reward.coinsEarned,
          gems: prev.gems + reward.gemsEarned,
          badges: nextBadges,
          rareTools: nextRareTools,
        };
      });
      setRemoteToast(reward.message);
      matchRef.current?.pushEvent('treasure', reward.message, reward.message, 5.5);
      window.setTimeout(() => setRemoteToast(null), 3800);
      refreshSnap();
    },
    [persistProfile, refreshSnap],
  );

  const handleRecallChallengeFinish = useCallback(
    (won: boolean) => {
      const m = matchRef.current;
      setRecallStationId(null);
      if (!m) return;
      if (won) {
        m.recallTeamMember(m.getPlayer().teamId);
      } else {
        m.pushEvent(
          'info',
          'لم ينجح تحدي الاستدعاء — حاول مرة أخرى في المحطة!',
          'Recall challenge incomplete — try again at the station!',
          4,
        );
      }
      refreshSnap();
    },
    [refreshSnap],
  );

  const handleNpcQuestFinish = useCallback(
    (won: boolean) => {
      const m = matchRef.current;
      const npcId = activeNpcRef.current;
      setActiveNpcId(null);
      const npc = npcId ? WORLD_NPCS.find((n) => n.id === npcId) : undefined;
      if (!m || !npc) return;
      if (won) {
        onlineClient.sendNpcInteract(npc.id);
        persistProfile((prev) => {
          const res = completeWorldQuest(prev, npc.questId, 60, 45);
          m.syncHomeProgress(
            res.profile.homeState.discoveredRelics,
            res.profile.homeState.completedQuests,
          );
          worldRef.current?.syncHomeShowcase(
            res.profile.homeState,
            res.profile.appearance.buddySkin,
          );
          return res.profile;
        });
        soundEngine.playQuestComplete();
        m.pushEvent(
          'treasure',
          `أتممت مهمة ${npc.questTitleAr} (+60 خبرة · +45 عملة)!`,
          `Completed Quest: ${npc.questTitleEn} (+60 XP · +45 Coins)!`,
          5.5,
        );
      }
      refreshSnap();
    },
    [persistProfile, refreshSnap],
  );

  const handleVisitHomeInWorld = useCallback(() => {
    const m = matchRef.current;
    const w = worldRef.current;
    if (!m || !w) return;
    if (m.phase === 'lobby' || m.phase === 'ended') {
      setSelectedMode('explore');
      m.setupMatch('explore', profileRef.current.appearance, 'playing', selectedMap);
      m.syncHomeProgress(
        profileRef.current.homeState.discoveredRelics,
        profileRef.current.homeState.completedQuests,
      );
      w.rebuildMatchEntities();
      w.syncHomeShowcase(profileRef.current.homeState, profileRef.current.appearance.buddySkin);
    }
    m.teleportPlayerToHome();
    w.snapCameraBehindPlayer(Math.PI);
    setPanel('none');
    refreshSnap();
  }, [selectedMap, refreshSnap]);

  const handleFastTravel = useCallback(
    (x: number, z: number, label: string) => {
      const m = matchRef.current;
      const w = worldRef.current;
      if (!m || !w) return;
      if (m.phase === 'lobby' || m.phase === 'ended') {
        setSelectedMode('explore');
        m.setupMatch('explore', profileRef.current.appearance, 'playing', selectedMap);
        m.syncHomeProgress(
          profileRef.current.homeState.discoveredRelics,
          profileRef.current.homeState.completedQuests,
        );
        w.rebuildMatchEntities();
        w.syncHomeShowcase(profileRef.current.homeState, profileRef.current.appearance.buddySkin);
      }
      w.teleportPlayerTo(x, z);
      setPanel('none');
      setRemoteToast(`⇄ ${label}`);
      window.setTimeout(() => setRemoteToast(null), 2600);
      refreshSnap();
    },
    [selectedMap, refreshSnap],
  );

  const setTouch = (key: 'sprint' | 'jump' | 'crouch', val: boolean) => {
    touchPadRef.current[key] = val;
    if (key === 'crouch') {
      setTouchCrouchActive(val);
      if (val) {
        touchPadRef.current.sprint = false;
        setTouchSprintActive(false);
      }
    } else if (key === 'sprint') {
      setTouchSprintActive(val);
      if (val) {
        touchPadRef.current.crouch = false;
        setTouchCrouchActive(false);
      }
    }
  };

  const handleJoystickChange = useCallback((x: number, y: number, sprintLock: boolean) => {
    touchPadRef.current.joyX = x;
    touchPadRef.current.joyY = y;
    touchPadRef.current.joySprint = sprintLock;
  }, []);

  const handleRequestFullscreen = useCallback(() => {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen) {
        el.requestFullscreen()
          .then(() => {
            const orient = (screen as unknown as { orientation?: { lock?: (m: string) => Promise<void> } }).orientation;
            orient?.lock?.('landscape').catch(() => {});
          })
          .catch(() => {});
      }
    } catch {
      // Ignore fullscreen denial in sandboxed iframes
    }
  }, []);

  const getCompassInfo = () => {
    const yaw = worldRef.current?.getCameraYaw() ?? 0;
    const deg = ((Math.round((-yaw * 180) / Math.PI) % 360) + 360) % 360;
    const dirsAr = ['ش', 'ش.ش', 'ق', 'ج.ق', 'ج', 'ج.غ', 'غ', 'ش.غ'];
    const dirsEn = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const idx = Math.round(deg / 45) % 8;
    return { deg, label: arabic ? dirsAr[idx] : dirsEn[idx] };
  };
  const compass = getCompassInfo();

  const duelRival =
    duelRivalId && snapshot ? snapshot.explorers.find((e) => e.id === duelRivalId) : undefined;
  const playerStats = snapshot
    ? computeLoadoutStats(snapshot.player.backpack, snapshot.player.tools)
    : null;
  const rivalStats = duelRival
    ? computeLoadoutStats(duelRival.backpack, duelRival.tools)
    : null;

  const syntheticRecallRival: ExplorerState | null = snapshot
    ? {
        ...snapshot.player,
        id: 'recall-system',
        nameAr: 'بوابة الاستدعاء العلمي',
        nameEn: 'Recall Station Gate',
      }
    : null;

  const modes: { id: MatchMode; ar: string; en: string; descAr: string; descEn: string }[] = [
    { id: 'solo', ar: 'فردي', en: 'Solo', descAr: '16 مستكشفًا', descEn: '16 Explorers' },
    { id: 'duo', ar: 'ثنائي', en: 'Duo', descAr: '8 فرق ثنائية', descEn: '8 Duos' },
    { id: 'squad', ar: 'رباعي', en: 'Squad', descAr: '4 فرق رباعية', descEn: '4 Squads' },
    { id: 'survival', ar: 'البقاء المعرفي', en: 'Cognitive Survival', descAr: 'البقاء للأخير', descEn: 'Last Standing' },
    { id: 'domination', ar: 'السيطرة العلمية', en: 'Scientific Domination', descAr: 'السيطرة على المحطات', descEn: 'Station Control' },
    { id: 'discovery_race', ar: 'سباق الاكتشاف', en: 'Discovery Race', descAr: 'سباق الكنوز والآثار', descEn: 'Artifact Sprint' },
    { id: 'explore', ar: 'استكشاف', en: 'Explore', descAr: 'تدريب وحرية', descEn: 'Free Roam' },
  ];

  const abilities: { slot: 1 | 2 | 3 | 4; key: string; ar: string; en: string; color: string }[] = [
    {
      slot: 1,
      key: '1',
      ar: snapshot?.tacticalMechanic.titleAr ?? 'شعاع المنطق',
      en: snapshot?.tacticalMechanic.titleEn ?? 'Logic Beam',
      color: 'border-sky-400/60 bg-sky-500/20 text-sky-100',
    },
    { slot: 2, key: '2', ar: 'درع المعرفة', en: 'Shield Dome', color: 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100' },
    { slot: 3, key: '3', ar: 'ومضة بصرية', en: 'Optics Flash', color: 'border-amber-400/60 bg-amber-500/20 text-amber-100' },
    { slot: 4, key: '4', ar: 'رافق', en: 'Buddy Boost', color: 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100' },
  ];

  return (
    <div className="relative h-[100dvh] w-screen select-none overflow-hidden bg-[#0b161c] text-[#eef5f4]">
      {/* Full-Viewport 3D WebGL World */}
      <div
        ref={mountRef}
        className="absolute inset-0 touch-none cursor-grab active:cursor-grabbing"
      />

      {/* Real startup loading indicator while 3D world compiles its first frame */}
      {!snapshot && (
        <div
          data-testid="world-loading-overlay"
          dir={arabic ? 'rtl' : 'ltr'}
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#0b161c]"
        >
          <div className="flex items-center gap-3 rounded-xl border border-teal-400/35 bg-slate-900/90 px-5 py-3 shadow-lg">
            <span className="h-3 w-3 animate-pulse rounded-full bg-teal-400" />
            <span className="text-sm font-semibold text-teal-50">
              {L('جاري تجهيز عالم رتقاء ثلاثي الأبعاد...', 'Preparing Rtiqa 3D World...')}
            </span>
          </div>
        </div>
      )}

      {/* LOBBY — Sleek 3D Game Shell leaving Hero Pedestal unobstructed */}
      {snapshot && snapshot.phase === 'lobby' && (
        <GameLobby
          profile={profile}
          arabic={arabic}
          lang={lang}
          L={L}
          device={device}
          connectionState={connectionState}
          wsConnected={wsConnected}
          selectedMap={selectedMap}
          selectedMode={selectedMode}
          modes={modes}
          activeRoom={activeRoom}
          inviteCode={inviteCode}
          matchmakingQueued={matchmakingQueued}
          matchmakingQueueSize={matchmakingQueueSize}
          onRetryConnection={() => {
            void onlineClient.retryConnection();
          }}
          onMapSelect={handleMapSelect}
          onModeSelect={setSelectedMode}
          onOpenPanel={setPanel}
          onOpenOnboarding={() => setShowOnboarding(true)}
          onOpenCompetition={() => setShowCompetition(true)}
          onOpenDynamicLab={() => setShowDynamicLab(true)}
          onOpenGrandAdventures={() => setShowGrandAdventures(true)}
          onToggleAudio={handleToggleAudio}
          onToggleLang={handleToggleLang}
          onRequestFullscreen={handleRequestFullscreen}
          onStartFromHome={() => {
            setSelectedMode('explore');
            startMatch('explore', selectedMap, { spawnAtHome: true });
          }}
          onStartMatch={startMatch}
          onQuickExploreOnline={() => {
            onlineClient.joinQuickExplore(selectedMap, profile.appearance.jacketColor);
          }}
          onToggleMatchmaking={() => {
            if (matchmakingQueued) {
              onlineClient.leaveMatchmaking();
            } else {
              onlineClient.joinMatchmaking(selectedMode, selectedMap, profile.appearance.jacketColor);
            }
          }}
        />
      )}

      {/* AIRSHIP, SKYDIVING & ACTIVE PLAYING HUD */}
      {snapshot &&
        (snapshot.phase === 'airship' ||
          snapshot.phase === 'skydiving' ||
          snapshot.phase === 'playing') && (
          <PlayingHud
            snapshot={snapshot}
            profile={profile}
            arabic={arabic}
            lang={lang}
            L={L}
            device={device}
            activeRoom={activeRoom}
            activeWorldEventId={activeWorldEventId}
            calibratedRigIds={calibratedRigIds}
            nearbyRig={nearbyRig}
            nearbyProp={nearbyProp}
            nearestLabStation={worldRef.current?.getNearestLabStation() ?? null}
            isPlayerClimbing={Boolean(worldRef.current?.isPlayerClimbing())}
            compass={compass}
            abilities={abilities}
            journeyProgress={journeyProgress}
            discoveredInventions={dynamicMetrics.discoveredInventions}
            activeInventionIdx={activeInventionIdx}
            inventionCooldown={inventionCooldown}
            tutorOpen={tutorOpen}
            touchCrouchActive={touchCrouchActive}
            touchSprintActive={touchSprintActive}
            onJumpFromAirship={() => worldRef.current?.jumpFromAirship()}
            onDeployParachute={() => worldRef.current?.deployParachute()}
            onOpenPanel={setPanel}
            onOpenAcademyAtStation={(disc, dom) => {
              setAcademyDiscipline(disc);
              setAcademyDomain(dom);
              setAcademyNodeId(null);
              setAcademyTab('tree');
              setPanel('academy');
            }}
            disciplineToDomain={disciplineToDomain}
            onSelectJourneyChapter={setJourneyProgress}
            onClaimJourneyReward={handleClaimJourneyReward}
            onTriggerExploreSparring={() => worldRef.current?.triggerExploreSparring()}
            onReturnToLobby={returnToLobby}
            onOpenCompetition={() => setShowCompetition(true)}
            onOpenDynamicLab={() => setShowDynamicLab(true)}
            onOpenGrandAdventures={() => setShowGrandAdventures(true)}
            onToggleAudio={handleToggleAudio}
            onPlacePingAhead={() => {
              worldRef.current?.placePingAhead();
              const pl = matchRef.current?.getPlayer();
              if (pl) onlineClient.sendPing(pl.x, pl.z);
            }}
            onSendPresetChat={(presetId) => {
              onlineClient.sendPresetMessage(presetId);
            }}
            onJoystickChange={handleJoystickChange}
            onCraftCombine={(itemId) => {
              matchRef.current?.craftCombine(itemId);
              refreshSnap();
            }}
            onAdjustRig={handleAdjustInWorldRig}
            onFireAbility={(slot) => {
              worldRef.current?.fireAbility(slot);
              onlineClient.castServerAbility(
                slot,
                undefined,
                slot === 1 ? snapshot.activeDiscipline : undefined,
              );
            }}
            onCycleActiveTool={() => worldRef.current?.cycleActiveTool(1)}
            onCycleResonance={() => worldRef.current?.cycleResonance()}
            onOpenFieldLab={() => setLabOpen(true)}
            onToggleTutor={() => setTutorOpen((v) => !v)}
            onTriggerEurekaPulse={() => worldRef.current?.triggerEurekaPulse()}
            onUseShieldCell={() => {
              matchRef.current?.useConsumable('shield-cell');
              refreshSnap();
            }}
            onPerformDodge={() => {
              if (worldRef.current?.performDodge()) onlineClient.castServerDodge();
            }}
            onDeployInvention={handleDeployInvention}
            onCycleInventionIdx={() =>
              setActiveInventionIdx(
                (i) => (i + 1) % Math.max(1, dynamicMetrics.discoveredInventions.length),
              )
            }
            onSoundVehicleHorn={() => worldRef.current?.soundVehicleHorn()}
            onToggleVehicle={() => {
              worldRef.current?.toggleVehicle();
              refreshSnap();
            }}
            onToggleProp={() => worldRef.current?.toggleNearbyWorldProp()}
            onToggleCarry={() => worldRef.current?.toggleCarry()}
            onTriggerInteract={() => worldRef.current?.triggerContextInteract()}
            onTouchFlag={(key, val) => setTouch(key, val)}
          />
        )}

      {/* MATCH ENDED OVERLAY */}
      {snapshot && snapshot.phase === 'ended' && snapshot.summary && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#050e12]/82 p-4">
          <div className="w-full max-w-[480px] rounded-xl border border-teal-400/40 bg-[#0e1f27] p-6 text-center shadow-2xl">
            <div className={`text-sm font-bold ${snapshot.summary.victory ? 'text-amber-300' : 'text-sky-300'}`}>
              {snapshot.summary.victory
                ? L('تتويج بطل رتقاء المعرفي!', 'Rtiqa Knowledge Champion!')
                : L(`المركز #${snapshot.summary.placement} من ${snapshot.summary.totalTeams}`, `Rank #${snapshot.summary.placement} of ${snapshot.summary.totalTeams}`)}
            </div>
            <h2 className="mt-1 text-3xl font-extrabold text-slate-50">
              {snapshot.summary.victory ? L('انتصار!', 'Victory!') : L('انتهت الجولة التدريبية', 'Match Complete')}
            </h2>

            <div className="mt-5 grid grid-cols-3 gap-2 text-center font-mono-num">
              <div className="rounded-lg border border-slate-700/70 bg-slate-900/60 p-2.5">
                <div className="text-[11px] text-slate-400">{L('التفوّقات', 'Duels Won')}</div>
                <div className="text-xl font-bold text-teal-300">{snapshot.summary.duelsWon}</div>
              </div>
              <div className="rounded-lg border border-slate-700/70 bg-slate-900/60 p-2.5">
                <div className="text-[11px] text-slate-400">{L('الإنقاذات', 'Rescues')}</div>
                <div className="text-xl font-bold text-amber-300">{snapshot.summary.rescues}</div>
              </div>
              <div className="rounded-lg border border-slate-700/70 bg-slate-900/60 p-2.5">
                <div className="text-[11px] text-slate-400">{L('الخبرة', 'Local XP')}</div>
                <div className="text-xl font-bold text-sky-300">+{snapshot.summary.xpEarned}</div>
              </div>
              <div className="rounded-lg border border-slate-700/70 bg-slate-900/60 p-2.5">
                <div className="text-[11px] text-slate-400">{L('تفوّق الرنين', 'Counters')}</div>
                <div className="text-lg font-bold text-amber-200">{snapshot.summary.countersTriggered}</div>
              </div>
              <div className="rounded-lg border border-slate-700/70 bg-slate-900/60 p-2.5">
                <div className="text-[11px] text-slate-400">{L('العكس المثالي', 'Deflects')}</div>
                <div className="text-lg font-bold text-cyan-300">{snapshot.summary.deflects}</div>
              </div>
              <div className="rounded-lg border border-slate-700/70 bg-slate-900/60 p-2.5">
                <div className="text-[11px] text-slate-400">{L('الاستحواذ', 'Gear Loot')}</div>
                <div className="text-lg font-bold text-emerald-300">{snapshot.summary.gearCaptured}</div>
              </div>
            </div>

            <div className="mt-3 text-xs font-mono-num text-slate-300">
              {L(
                `+${snapshot.summary.coinsEarned} عملة · +${snapshot.summary.gemsEarned} جواهر · المسافة ${snapshot.summary.distanceMeters}م`,
                `+${snapshot.summary.coinsEarned} Coins · +${snapshot.summary.gemsEarned} Gems · ${snapshot.summary.distanceMeters}m traveled`,
              )}
            </div>
            {syncResult && (
              <div className="mt-2 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-bold text-emerald-200 font-mono-num">
                {L(
                  `✓ موثق بالخادم: +${syncResult.verifiedXp ?? 0} خبرة موسمية · ${((syncResult.ratingDelta ?? 0) >= 0 ? '+' : '')}${syncResult.ratingDelta ?? 0} تقييم`,
                  `✓ Server Verified: +${syncResult.verifiedXp ?? 0} Season XP · ${((syncResult.ratingDelta ?? 0) >= 0 ? '+' : '')}${syncResult.ratingDelta ?? 0} Rating`,
                )}
              </div>
            )}

            {snapshot.lastCombatReport && (
              <button
                type="button"
                data-open-loss-coach="true"
                onClick={() => setActiveCoachReport(snapshot.lastCombatReport)}
                className="mt-4 w-full cursor-pointer rounded-lg border border-amber-400/60 bg-amber-500/20 py-2 text-xs font-extrabold text-amber-200 hover:bg-amber-500/30"
              >
                {L('عرض تحليل «رافق» بعد المواجهة', 'View Rafeq Post-Match Analysis')}
              </button>
            )}

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => startMatch(snapshot.mode, snapshot.mapId)}
                className="flex-1 cursor-pointer rounded-lg bg-teal-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-teal-400"
              >
                {L('مباراة جديدة', 'Play Again')}
              </button>
              <button
                type="button"
                onClick={returnToLobby}
                className="flex-1 cursor-pointer rounded-lg bg-slate-800 py-3 text-sm font-semibold text-slate-100 hover:bg-slate-700"
              >
                {L('الصالة الرئيسية', 'Lobby')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GLOBAL MULTIPLAYER, TOURNAMENTS, SOCIAL & SAFETY HUB */}
      {panel === 'rankings' && (
        <GlobalHubModal
          arabic={arabic}
          L={L}
          profile={profile}
          onlineAccount={onlineAccount}
          wsConnected={wsConnected}
          connectionState={connectionState}
          onRetryConnection={() => {
            void onlineClient.retryConnection();
          }}
          activeRoom={activeRoom}
          matchmakingQueued={matchmakingQueued}
          matchmakingQueueSize={matchmakingQueueSize}
          selectedMode={selectedMode}
          selectedMap={selectedMap}
          onRefreshAccount={async () => {
            const acc = await onlineClient.ensureSession();
            if (acc) setOnlineAccount({ ...acc });
          }}
          onUpdateAccount={async (displayName, ageBracket) => {
            const acc = await onlineClient.ensureSession(displayName, ageBracket);
            if (acc) setOnlineAccount({ ...acc });
          }}
          onCreateRoom={(isPublic) =>
            onlineClient.createRoom(selectedMode, selectedMap, isPublic, profile.appearance.jacketColor)
          }
          onQuickExplore={() => {
            onlineClient.joinQuickExplore(selectedMap, profile.appearance.jacketColor);
            setPanel('none');
          }}
          onJoinRoom={(code) => onlineClient.joinRoom(code, profile.appearance.jacketColor)}
          onLeaveRoom={() => onlineClient.leaveRoom()}
          onToggleReady={(ready) => onlineClient.setReady(ready)}
          onStartRoomMatch={() => onlineClient.startRoomMatch()}
          onJoinMatchmaking={() =>
            onlineClient.joinMatchmaking(selectedMode, selectedMap, profile.appearance.jacketColor)
          }
          onLeaveMatchmaking={() => onlineClient.leaveMatchmaking()}
          onClose={() => setPanel('none')}
        />
      )}

      {/* Remote Ping / Safe Preset Toast */}
      {remoteToast && (
        <div className="pointer-events-none fixed top-16 left-1/2 z-40 -translate-x-1/2 rounded-lg border border-sky-400/50 bg-[#0b1c24]/92 px-4 py-1.5 text-xs font-bold text-sky-200 shadow-xl">
          {remoteToast}
        </div>
      )}

      {/* Network Reconnect Banner */}
      {!browserOnline && (
        <div className="pointer-events-none fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] start-3 z-50 rounded-lg bg-amber-500/95 px-3 py-1.5 text-[11px] font-bold text-slate-950 shadow-lg">
          {L('انقطع الاتصال بالشبكة — جاري إعادة المحاولة...', 'Connection lost — attempting reconnect...')}
        </div>
      )}

      {/* PROGRESSION, BRANCHING STORIES, ROBOT RAFEQ & LIVE EVENTS HUB */}
      {panel === 'progression' && (
        <ProgressionHubModal
          profile={profile}
          arabic={arabic}
          L={L}
          timeOfDay={worldRef.current?.getTimeOfDay() ?? 0.36}
          wsConnected={wsConnected}
          onUpdateProfile={persistProfile}
          onApplyVehicleSkin={(colorHex) => worldRef.current?.applyVehicleSkin(colorHex)}
          onFastTravel={handleFastTravel}
          onSyncIncidentResolved={(ids) => worldRef.current?.syncCityIncidentVisuals(ids)}
          onOpenHome={() => setPanel('home')}
          onOpenGlobalHub={() => setPanel('rankings')}
          onClose={() => setPanel('none')}
        />
      )}

      {/* FULL TACTICAL MAP (M) */}
      {snapshot && panel === 'map' && (
        <FullMapModal
          snapshot={snapshot}
          discoveredRelics={profile.homeState.discoveredRelics}
          discoveredMysteries={profile.discoveredMysteries}
          arabic={arabic}
          isTouch={device.isTouch}
          onPlacePin={(x, z) => worldRef.current?.placePingAt(x, z)}
          onFastTravel={handleFastTravel}
          onClose={() => setPanel('none')}
        />
      )}

      {/* HIGH-STAKES SCIENTIFIC DUEL */}
      {duelRival && playerStats && rivalStats && (
        <ScientificDuelModal
          rival={duelRival}
          playerKnowledgePower={playerStats.knowledgePower}
          rivalKnowledgePower={rivalStats.knowledgePower}
          arabic={arabic}
          difficulty={profile.difficulty}
          onFinish={handleDuelFinish}
          onCancel={() => setDuelRivalId(null)}
        />
      )}

      {/* RECALL STATION CHALLENGE */}
      {recallStationId && syntheticRecallRival && playerStats && (
        <ScientificDuelModal
          rival={syntheticRecallRival}
          playerKnowledgePower={playerStats.knowledgePower + 8}
          rivalKnowledgePower={12}
          arabic={arabic}
          difficulty={profile.difficulty}
          onFinish={handleRecallChallengeFinish}
          onCancel={() => setRecallStationId(null)}
        />
      )}

      {/* WORLD NPC SCIENCE QUEST CHALLENGE */}
      {(() => {
        const npc = activeNpcId ? WORLD_NPCS.find((n) => n.id === activeNpcId) : undefined;
        if (!npc || !snapshot || !playerStats) return null;
        const syntheticNpc: ExplorerState = {
          ...snapshot.player,
          id: npc.id,
          nameAr: npc.nameAr,
          nameEn: npc.nameEn,
        };
        return (
          <ScientificDuelModal
            rival={syntheticNpc}
            playerKnowledgePower={playerStats.knowledgePower}
            rivalKnowledgePower={10}
            arabic={arabic}
            difficulty={profile.difficulty}
            forcedKind={npc.challengeKind}
            hideRivalTimer={true}
            questContext={{
              titleAr: npc.questTitleAr,
              titleEn: npc.questTitleEn,
              subtitleAr: npc.greetingAr,
              subtitleEn: npc.greetingEn,
            }}
            onFinish={handleNpcQuestFinish}
            onCancel={() => setActiveNpcId(null)}
          />
        );
      })()}

      {/* SCIENTIFIC ACADEMY, KNOWLEDGE TREE, WORKBENCH & LIVE CLASH */}
      {panel === 'academy' && (
        <ScientificAcademyModal
          profile={profile}
          arabic={arabic}
          playerX={snapshot?.player.x ?? 0}
          playerZ={snapshot?.player.z ?? 0}
          weather={snapshot?.weather ?? 'clear'}
          initialTab={academyTab}
          initialDiscipline={academyDiscipline}
          initialTreeDomain={academyDomain}
          initialTreeNodeId={academyNodeId}
          isTouch={device.isTouch}
          onChangeTier={(tier) => persistProfile((prev) => setLearnerTier(prev, tier))}
          onCompleteLearningStage={(discipline, stage, accuracy) => {
            persistProfile((prev) => recordDisciplineLearning(prev, discipline, stage, accuracy).profile);
            advanceJourneyEvent('skill_learned');
          }}
          onCompleteKnowledgeNode={(nodeId, accuracy) => {
            persistProfile((prev) => completeProfileKnowledgeNode(prev, nodeId, accuracy, true).profile);
            advanceJourneyEvent('skill_learned');
            refreshSnap();
          }}
          onCraftCustomTool={(baseItemId, modAId, modBId) => {
            const res = craftProfileCustomTool(profileRef.current, baseItemId, modAId, modBId, 35);
            if (res.ok) {
              persistProfile(() => res.profile);
              refreshSnap();
            }
            return { ok: res.ok, reason: res.reason };
          }}
          onSelectActiveCustomTool={(toolId) => {
            persistProfile((prev) => ({ ...prev, activeCustomToolId: toolId }));
            refreshSnap();
          }}
          onCompleteDynamicAdventure={(xpGain, coinsGain, summaryMsg) => {
            persistProfile((prev) => ({
              ...prev,
              practiceXp: prev.practiceXp + xpGain,
              coins: prev.coins + coinsGain,
            }));
            advanceJourneyEvent('experiment_applied');
            matchRef.current?.pushEvent('treasure', summaryMsg, summaryMsg, 5.5);
            refreshSnap();
          }}
          onRecordAssist={(discipline) =>
            persistProfile((prev) => recordDisciplineAssist(prev, discipline))
          }
          onClashComplete={(discipline, won, masteryXpGain, coinsGain) => {
            persistProfile((prev) =>
              recordScientificClashOutcome(prev, discipline, won, masteryXpGain, coinsGain),
            );
            if (won) {
              advanceJourneyEvent('clash_won');
            }
          }}
          onFastTravel={(x, z) => {
            const m = matchRef.current;
            if (!m) return;
            const p = m.getPlayer();
            if (p) {
              p.x = x;
              p.z = z;
              worldRef.current?.snapCameraBehindPlayer();
              refreshSnap();
            }
          }}
          onClose={() => {
            setPanel('none');
            setAcademyTab('tree');
          }}
        />
      )}

      {/* POST-LOSS SMART TUTOR & WEAKNESS COACH */}
      {activeCoachReport && (
        <PostLossCoachModal
          report={activeCoachReport}
          profile={profile}
          arabic={arabic}
          onPracticeInTree={(domId, nodeId) => {
            setActiveCoachReport(null);
            setAcademyDomain(domId);
            setAcademyNodeId(nodeId);
            setAcademyTab('tree');
            setPanel('academy');
          }}
          onRematch={() => {
            setActiveCoachReport(null);
            if (snapshot?.phase === 'ended') {
              startMatch(snapshot.mode, snapshot.mapId);
            }
          }}
          onClose={() => setActiveCoachReport(null)}
        />
      )}

      {/* IN-WORLD SMART TUTOR COMPANION (B) */}
      {tutorOpen && snapshot && snapshot.phase === 'playing' && (
        <SmartTutorDrawer
          arabic={arabic}
          weaknessStats={profile.weaknessStats}
          knowledgeProgress={profile.knowledgeNodes}
          weather={snapshot.weather}
          seed={Math.max(1, Math.floor((snapshot.elapsedSeconds || 1) * 3) + profile.practiceXp)}
          isTouch={device.isTouch}
          onPracticeDomain={(domId) => {
            setAcademyDomain(domId);
            setAcademyNodeId(null);
            setAcademyTab('tree');
            setPanel('academy');
          }}
          onOpenFoundations={() => {
            setAcademyTab('foundations');
            setPanel('academy');
          }}
          onClose={() => setTutorOpen(false)}
        />
      )}

      {/* PLAYER HOME & ACHIEVEMENT ROOM */}
      {panel === 'home' && (
        <PlayerHomeModal
          profile={profile}
          arabic={arabic}
          onChangeTheme={(theme: HomeThemeId) => {
            persistProfile((prev) => ({
              ...prev,
              homeState: { ...prev.homeState, theme },
            }));
          }}
          onBuyFurniture={(id) => {
            persistProfile((prev) => purchaseHomeFurniture(prev, id).profile);
          }}
          onToggleFurniture={(id) => {
            persistProfile((prev) => toggleHomeFurniture(prev, id));
          }}
          onSelectCosmetic={(cat, id) => {
            persistProfile((prev) => {
              const res = purchaseHomeCosmetic(prev, cat, id);
              if (res.ok) {
                matchRef.current?.updatePlayerAppearance(res.profile.appearance);
              }
              return res.profile;
            });
          }}
          onSelectShoeColor={(shoeColor) => {
            handleAppearanceChange({ ...profile.appearance, shoeColor });
          }}
          onVisitHomeInWorld={handleVisitHomeInWorld}
          onClose={() => setPanel('none')}
        />
      )}

      {/* INVENTORY / UPGRADES / CRAFTING / CONSUMABLES / DROP */}
      {snapshot && panel === 'inventory' && (
        <InventoryDrawer
          snapshot={snapshot}
          arabic={arabic}
          onClose={() => setPanel('none')}
          onEquipBackpack={(id) => {
            matchRef.current?.equipBackpack(id);
            refreshSnap();
          }}
          onUpgrade={(uid) => {
            matchRef.current?.upgradeItem(uid);
            refreshSnap();
          }}
          onCraft={(itemId) => {
            matchRef.current?.craftCombine(itemId);
            refreshSnap();
          }}
          onFieldCraft={(schematicId) => {
            matchRef.current?.craftFieldSchematic(schematicId);
            refreshSnap();
          }}
          onShare={() => {
            matchRef.current?.shareSpareToolWithNearbyTeammate();
            refreshSnap();
          }}
          onDrop={(uid) => {
            matchRef.current?.dropTool(uid);
            refreshSnap();
          }}
          onUseConsumable={(kind) => {
            matchRef.current?.useConsumable(kind);
            refreshSnap();
          }}
        />
      )}

      {/* CHARACTER STUDIO */}
      {panel === 'studio' && (
        <CharacterStudioModal
          appearance={profile.appearance}
          homeState={profile.homeState}
          arabic={arabic}
          onChange={handleAppearanceChange}
          onClose={() => setPanel('none')}
        />
      )}

      {/* FIELD LAB CALIBRATION (T) */}
      {labOpen && snapshot && snapshot.phase === 'playing' && (
        <LabPulseModal
          arabic={arabic}
          onFinish={(ok, el) => {
            setLabOpen(false);
            matchRef.current?.applyLabCalibration(ok, el);
            refreshSnap();
          }}
          onClose={() => setLabOpen(false)}
        />
      )}

      {/* SETTINGS, WEATHER, AUDIO & TOUCH CONTROLS */}
      {panel === 'settings' && (
        <SettingsModal
          difficulty={profile.difficulty}
          ageBracket={profile.ageBracket}
          connectionState={connectionState}
          isTouch={device.isTouch}
          graphics={profile.graphics}
          timeMode={profile.timeMode}
          weatherMode={profile.weatherMode}
          audioMuted={profile.audioMuted}
          audioMaster={profile.audioMaster ?? 0.8}
          audioSfx={profile.audioSfx ?? 0.85}
          audioMusic={profile.audioMusic ?? 0.55}
          audioTutorVoice={profile.audioTutorVoice ?? 0.9}
          touchScale={profile.touchScale}
          touchOpacity={profile.touchOpacity}
          touchHandedness={profile.touchHandedness}
          touchActionOffsetX={profile.touchActionOffsetX}
          touchActionOffsetY={profile.touchActionOffsetY}
          aimAssistStrength={profile.aimAssistStrength}
          cameraSensitivity={profile.cameraSensitivity}
          arabic={arabic}
          onDifficultyChange={(d: DifficultyLevel) => persistProfile((prev) => ({ ...prev, difficulty: d }))}
          onAgeBracketChange={(b) => persistProfile((prev) => ({ ...prev, ageBracket: b }))}
          onRetryConnection={() => {
            void onlineClient.retryConnection();
          }}
          onGraphicsChange={handleGraphicsChange}
          onTimeModeChange={handleTimeModeChange}
          onWeatherModeChange={handleWeatherModeChange}
          onToggleAudio={handleToggleAudio}
          onAudioMixChange={(channel, val) => {
            soundEngine.unlock();
            soundEngine.setMix({ [channel]: val });
            persistProfile((prev) => ({
              ...prev,
              audioMaster: channel === 'master' ? val : (prev.audioMaster ?? 0.8),
              audioSfx: channel === 'sfx' ? val : (prev.audioSfx ?? 0.85),
              audioMusic: channel === 'music' ? val : (prev.audioMusic ?? 0.55),
              audioTutorVoice: channel === 'tutorVoice' ? val : (prev.audioTutorVoice ?? 0.9),
            }));
          }}
          onTouchScaleChange={(s) => persistProfile((prev) => ({ ...prev, touchScale: s }))}
          onTouchOpacityChange={(o) => persistProfile((prev) => ({ ...prev, touchOpacity: o }))}
          onTouchHandednessChange={(h) => persistProfile((prev) => ({ ...prev, touchHandedness: h }))}
          onTouchActionOffsetChange={(x, y) =>
            persistProfile((prev) => ({ ...prev, touchActionOffsetX: x, touchActionOffsetY: y }))
          }
          onAimAssistChange={(a) => {
            persistProfile((prev) => ({ ...prev, aimAssistStrength: a }));
            worldRef.current?.setAimAssistStrength(a);
          }}
          onOpenOnboarding={() => setShowOnboarding(true)}
          onCameraSensitivityChange={(c) => {
            persistProfile((prev) => ({ ...prev, cameraSensitivity: c }));
            worldRef.current?.setCameraSensitivity(c);
          }}
          onRequestFullscreen={handleRequestFullscreen}
          onToggleLang={handleToggleLang}
          onClose={() => setPanel('none')}
        />
      )}

      {showOnboarding && (
        <OnboardingGuidedModal
          arabic={arabic}
          isTouch={device.isTouch}
          initialOutfit={profile.appearance.outfitStyle}
          initialJacketColor={profile.appearance.jacketColor}
          initialDifficulty={profile.difficulty}
          initialAgeBracket={profile.ageBracket}
          onSelectLang={(isAr) => {
            const nextLang: AppLang = isAr ? 'ar' : 'en';
            setLang(nextLang);
            persistProfile((prev) => ({ ...prev, arabic: isAr }));
          }}
          onSelectAppearance={(patch) => {
            persistProfile((prev) => {
              const nextApp = { ...prev.appearance, ...patch };
              matchRef.current?.updatePlayerAppearance(nextApp);
              return { ...prev, appearance: nextApp };
            });
          }}
          onSelectDifficulty={(d) => persistProfile((prev) => ({ ...prev, difficulty: d }))}
          onSelectAgeBracket={(b) => persistProfile((prev) => ({ ...prev, ageBracket: b }))}
          onClose={() => {
            setShowOnboarding(false);
            try {
              localStorage.setItem('rtiqa_onboarding_completed', '1');
            } catch {
              // ignore storage errors
            }
          }}
          onComplete={handleCompleteOnboarding}
        />
      )}

      {showCompetition && (
        <InteractiveCompetitionModal
          initialTier={profile.learnerTier}
          arabic={arabic}
          onTierChange={(tier) => persistProfile((prev) => setLearnerTier(prev, tier))}
          onRoundScored={handleCompetitionRoundScored}
          onClose={() => setShowCompetition(false)}
        />
      )}

      {showDynamicLab && (
        <DynamicLabEncounterModal
          arabic={arabic}
          activeEvent={getWorldEventById(activeWorldEventId)}
          metrics={dynamicMetrics}
          onSelectWorldEvent={handleSelectWorldEvent}
          onControlVerified={handleControlVerified}
          onInventionUnlocked={handleInventionUnlocked}
          onClose={() => setShowDynamicLab(false)}
        />
      )}

      {showGrandAdventures && (
        <GrandAdventuresModal
          arabic={arabic}
          playerX={snapshot?.player.x ?? 0}
          playerZ={snapshot?.player.z ?? 0}
          canFastTravel={!snapshot || snapshot.mode === 'explore' || snapshot.phase === 'lobby'}
          progress={grandAdventureProgress}
          calibratedRigIds={calibratedRigIds}
          rareTools={profile.rareTools ?? []}
          seed={grandAdventureSeed}
          onProgressChange={handleGrandAdventureProgress}
          onFastTravelToStage={(x, z, label) => {
            setShowGrandAdventures(false);
            handleFastTravel(x, z, label);
          }}
          onClose={() => setShowGrandAdventures(false)}
        />
      )}
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { CharacterStudioModal } from './components/CharacterStudioModal';
import { FullMapModal } from './components/FullMapModal';
import { GlobalHubModal } from './components/GlobalHubModal';
import { InventoryDrawer } from './components/InventoryDrawer';
import { LabPulseModal } from './components/LabPulseModal';
import { MiniMap } from './components/MiniMap';
import { PlayerHomeModal } from './components/PlayerHomeModal';
import { PostLossCoachModal } from './components/PostLossCoachModal';
import { ProgressionHubModal } from './components/ProgressionHubModal';
import { SmartTutorDrawer } from './components/SmartTutorDrawer';
import { PWAInstallButton } from './components/PWAInstallButton';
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
import { VirtualJoystick } from './components/VirtualJoystick';
import { soundEngine } from './core/audio';
import { DifficultyLevel } from './core/challenges';
import { AppLang, LANG_META, translateUI } from './core/i18n';
import {
  MultiplayerRoomInfo,
  OnlineAccount,
  onlineClient,
} from './core/onlineClient';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  computeLoadoutStats,
  ExplorerAppearance,
  getCatalogItem,
  HomeThemeId,
  MAP_DEFS,
  MapId,
  WeatherMode,
} from './core/catalog';
import {
  ExplorerState,
  MatchEngine,
  MatchMode,
  MatchSnapshot,
  MatchSummary,
  RESONANCE_META,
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
import { DISCIPLINE_META, getZoneAt, ScientificDiscipline } from './core/scientificCombatEngine';
import { getSuggestedComboPartners } from './core/combatMechanicsRegistry';
import {
  getWorldEventById,
  selectActiveWorldEvent,
} from './core/dynamicPhenomenaAndInventionEngine';
import {
  getInventionDeployEffect,
  getLiveCounterplayTip,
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
  getAllJourneyChapters,
  getBuildingStationById,
  getJourneyStageStatus,
  JourneyEventKind,
  JourneyProgressState,
  recordJourneyEvent,
  selectActiveJourneyChapter,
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
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [lang, setLang] = useState<AppLang>(() => (profile.arabic ? 'ar' : 'en'));
  const [onlineAccount, setOnlineAccount] = useState<OnlineAccount | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [activeRoom, setActiveRoom] = useState<MultiplayerRoomInfo | null>(null);
  const [matchmakingQueued, setMatchmakingQueued] = useState(false);
  const [matchmakingQueueSize, setMatchmakingQueueSize] = useState(0);
  const [remoteToast, setRemoteToast] = useState<string | null>(null);
  const [syncResult, setSyncResult] = useState<{ verifiedXp?: number; ratingDelta?: number } | null>(null);
  const [commsOpen, setCommsOpen] = useState(false);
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
  const [mobileHudMenuOpen, setMobileHudMenuOpen] = useState(false);
  const [lobbyToolsOpen, setLobbyToolsOpen] = useState(false);
  const [journeyDrawerOpen, setJourneyDrawerOpen] = useState(false);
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
  }, [profile.audioMuted]);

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
    };

    const onVisibility = () => {
      if (document.hidden) onBlur();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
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
      document.removeEventListener('visibilitychange', onVisibility);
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
    setLobbyToolsOpen(false);
    setMobileHudMenuOpen(false);
    setActiveCoachReport(null);
    setDuelRivalId(null);
    setRecallStationId(null);
    setActiveNpcId(null);
    setSnapshot(m.getSnapshot(null));
  }, [advanceJourneyEvent]);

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

  const speakCounterplay = useCallback((text: string, isArabic: boolean) => {
    try {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = isArabic ? 'ar-SA' : 'en-US';
      u.rate = 1.05;
      window.speechSynthesis.speak(u);
    } catch {
      // ignore unsupported TTS
    }
  }, []);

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

  const formatTimer = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  };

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
  const bpDef = snapshot ? getCatalogItem(snapshot.player.backpack.itemId) : undefined;

  const syntheticRecallRival: ExplorerState | null = snapshot
    ? {
        ...snapshot.player,
        id: 'recall-system',
        nameAr: 'بوابة الاستدعاء العلمي',
        nameEn: 'Recall Station Gate',
      }
    : null;

  const squadMembers = snapshot
    ? snapshot.explorers.filter((e) => e.teamId === snapshot.player.teamId && !e.isPlayer)
    : [];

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
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b161c] text-[#eef5f4]">
      {/* Full-Viewport 3D WebGL World */}
      <div ref={mountRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" />

      {/* LOBBY — Sleek 3D Game Shell leaving Hero Pedestal unobstructed */}
      {snapshot && snapshot.phase === 'lobby' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-5 [@media(max-height:520px)]:p-2.5">
          {/* Top Bar */}
          <div className="pointer-events-auto relative flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 rounded-lg border border-teal-300/25 bg-[#0b161c]/88 px-3.5 py-2 shadow-lg [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1.5">
              <div>
                <div className="text-base font-extrabold tracking-tight text-slate-50 sm:text-xl [@media(max-height:520px)]:text-sm">
                  {L('رتقاء — المعركة المعرفية العالمية', 'Rtiqa World — Knowledge Arena')}
                </div>
                <div className="flex items-center gap-2 text-[11px] text-teal-300 font-mono-num">
                  <span>
                    {L(
                      `المستوى ${profile.level} · الخبرة ${profile.practiceXp} · ${profile.coins} عملة · ${profile.gems} جواهر`,
                      `Lv.${profile.level} · XP ${profile.practiceXp} · ${profile.coins} Coins · ${profile.gems} Gems`,
                    )}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className={wsConnected ? 'text-emerald-300' : 'text-amber-200'}>
                    {wsConnected ? L('مباشر', 'Online') : L('اتصال...', 'Connecting...')}
                  </span>
                </div>
              </div>
            </div>

            <div className="relative flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPanel('academy')}
                className="cursor-pointer rounded-lg border border-sky-400/70 bg-[#07141d]/95 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-slate-800 [@media(max-height:520px)]:py-1.5"
              >
                {L('الأكاديمية', 'Academy')}
              </button>
              <button
                type="button"
                onClick={() => setPanel('studio')}
                className="hidden cursor-pointer rounded-lg border border-slate-600/70 bg-[#0b161c]/88 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 sm:inline-flex [@media(max-height:520px)]:py-1.5"
              >
                {L('الشخصية والمعدات', 'Customize')}
              </button>
              <button
                type="button"
                onClick={handleToggleAudio}
                aria-label={profile.audioMuted ? 'SFX Off' : 'SFX On'}
                className="cursor-pointer rounded-lg border border-slate-600/70 bg-[#0b161c]/88 px-2.5 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 [@media(max-height:520px)]:py-1.5"
              >
                {profile.audioMuted ? '🔇' : '🔊'}
              </button>
              <button
                type="button"
                onClick={handleToggleLang}
                className="cursor-pointer rounded-lg border border-slate-600/70 bg-[#0b161c]/88 px-2.5 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 [@media(max-height:520px)]:py-1.5"
              >
                {lang.toUpperCase()}
              </button>
              <button
                type="button"
                onClick={() => setLobbyToolsOpen((v) => !v)}
                aria-expanded={lobbyToolsOpen}
                className="cursor-pointer rounded-lg border border-teal-400/50 bg-[#0b161c]/92 px-3 py-2 text-xs font-bold text-teal-200 hover:bg-slate-800 [@media(max-height:520px)]:py-1.5"
              >
                {lobbyToolsOpen ? L('إغلاق ✕', 'Close ✕') : L('الأنظمة ☰', 'Menu ☰')}
              </button>

              {lobbyToolsOpen && (
                <div className="absolute top-12 end-0 z-30 grid w-[276px] grid-cols-2 gap-1.5 rounded-xl border border-teal-400/40 bg-[#071218]/96 p-2.5 shadow-2xl">
                  <button
                    type="button"
                    onClick={() => {
                      setLobbyToolsOpen(false);
                      setShowOnboarding(true);
                    }}
                    className="cursor-pointer rounded-lg border border-teal-300/70 bg-[#062428] px-2.5 py-2 text-start text-xs font-bold text-teal-100 hover:bg-[#0a363c]"
                  >
                    {L('جولة البداية 🤖', 'Guided Tour 🤖')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLobbyToolsOpen(false);
                      setShowCompetition(true);
                    }}
                    className="cursor-pointer rounded-lg border border-amber-300/70 bg-[#241b07] px-2.5 py-2 text-start text-xs font-bold text-amber-100 hover:bg-[#362809]"
                  >
                    {L('منافسة علمية ⚡', 'Action Duel ⚡')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLobbyToolsOpen(false);
                      setShowDynamicLab(true);
                    }}
                    className="cursor-pointer rounded-lg border border-emerald-300/70 bg-[#08261e] px-2.5 py-2 text-start text-xs font-bold text-emerald-100 hover:bg-[#0d3b2f]"
                  >
                    {L('مختبر ديناميكي 🧪', 'Dynamic Lab 🧪')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLobbyToolsOpen(false);
                      setPanel('home');
                    }}
                    className="cursor-pointer rounded-lg border border-teal-400/50 bg-[#0b161c] px-2.5 py-2 text-start text-xs font-bold text-teal-200 hover:bg-slate-800"
                  >
                    {L('منزلي وغرفتي', 'My Home')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLobbyToolsOpen(false);
                      setPanel('progression');
                    }}
                    className="cursor-pointer rounded-lg border border-violet-400/50 bg-[#0b161c] px-2.5 py-2 text-start text-xs font-bold text-violet-200 hover:bg-slate-800"
                  >
                    {L('المغامرات والمهارات', 'Adventures')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLobbyToolsOpen(false);
                      setShowGrandAdventures(true);
                    }}
                    className="cursor-pointer rounded-lg border border-amber-300/60 bg-[#1a1608] px-2.5 py-2 text-start text-xs font-bold text-amber-200 hover:bg-[#2c240c]"
                  >
                    {L('الملاحم الكبرى 🧭', 'Grand Quests 🧭')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLobbyToolsOpen(false);
                      setPanel('rankings');
                    }}
                    className="cursor-pointer rounded-lg border border-amber-400/50 bg-[#0b161c] px-2.5 py-2 text-start text-xs font-bold text-amber-200 hover:bg-slate-800"
                  >
                    {L('المركز العالمي', 'Global Hub')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLobbyToolsOpen(false);
                      setPanel('studio');
                    }}
                    className="cursor-pointer rounded-lg border border-slate-600/70 bg-[#0b161c] px-2.5 py-2 text-start text-xs font-semibold text-slate-100 hover:bg-slate-800"
                  >
                    {L('الشخصية والمعدات', 'Customize')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLobbyToolsOpen(false);
                      setPanel('settings');
                    }}
                    className="cursor-pointer rounded-lg border border-slate-600/70 bg-[#0b161c] px-2.5 py-2 text-start text-xs font-semibold text-slate-100 hover:bg-slate-800"
                  >
                    {L('الإعدادات', 'Settings')}
                  </button>
                  <div className="col-span-2 flex justify-end pt-1">
                    <PWAInstallButton label={L('تثبيت التطبيق', 'Install App')} />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sleek Bottom Launch Bar leaving Hero Pedestal & Academy unobstructed */}
          <div className="pointer-events-auto mx-auto flex w-full max-w-[1080px] flex-col gap-2 rounded-2xl border border-teal-300/25 bg-[#071218]/92 px-3.5 py-2.5 shadow-2xl [@media(max-height:520px)]:gap-1.5 [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-2">
            {/* Row 1: Map chips, Mode chips, Room code badge */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/50 pb-2 [@media(max-height:520px)]:pb-1.5">
              {/* Map Switcher Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {MAP_DEFS.map((mp) => (
                  <button
                    key={mp.id}
                    type="button"
                    onClick={() => handleMapSelect(mp.id)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                      selectedMap === mp.id
                        ? 'border-teal-400 bg-[#0c2d31] text-teal-100'
                        : 'border-slate-700/80 bg-[#0b1822]/90 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span>{L(mp.nameAr, mp.nameEn)}</span>
                    <span className="ms-1.5 text-[10px] font-normal text-teal-300/90 [@media(max-height:520px)]:hidden">
                      {L(mp.biomeTagAr, mp.biomeTagEn)}
                    </span>
                  </button>
                ))}
              </div>

              {/* Mode Selector Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {modes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMode(m.id)}
                    title={L(m.descAr, m.descEn)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                      selectedMode === m.id
                        ? 'border-amber-300/80 bg-[#241b07] text-amber-100'
                        : 'border-slate-700/80 bg-[#0b1822]/90 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {L(m.ar, m.en)}
                  </button>
                ))}
              </div>

              {/* Compact Room Invite Code */}
              <div className="hidden items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/85 px-2.5 py-1 sm:flex">
                <span className="font-mono-num text-[11px] font-bold text-amber-300">
                  {activeRoom ? activeRoom.code : inviteCode}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const code = activeRoom ? activeRoom.code : inviteCode;
                    navigator.clipboard?.writeText(code).catch(() => {});
                    setCopiedInvite(true);
                    window.setTimeout(() => setCopiedInvite(false), 1800);
                  }}
                  className="cursor-pointer rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-semibold text-slate-100 hover:bg-teal-600"
                >
                  {copiedInvite ? L('تم', 'OK') : L('نسخ', 'Copy')}
                </button>
                <button
                  type="button"
                  onClick={() => setPanel('rankings')}
                  className="cursor-pointer text-[10px] font-bold text-teal-300 hover:underline"
                >
                  {L('الغرف', 'Hub')}
                </button>
              </div>
            </div>

            {/* Row 2: Primary Launch CTAs + Hint */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="hidden items-center gap-3 text-[11px] text-slate-400 md:flex [@media(max-height:520px)]:hidden">
                <span>{L('اسحب لتدوير الشخصية', 'Drag to rotate explorer')}</span>
                <span className="text-slate-600">·</span>
                <button
                  type="button"
                  onClick={handleRequestFullscreen}
                  className="cursor-pointer font-semibold text-sky-300 hover:underline"
                >
                  {L('ملء الشاشة', 'Fullscreen')}
                </button>
              </div>

              <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                {selectedMode === 'explore' ? (
                  <button
                    type="button"
                    disabled={!wsConnected}
                    onClick={() => {
                      onlineClient.joinQuickExplore(selectedMap, profile.appearance.jacketColor);
                    }}
                    className="cursor-pointer rounded-lg border border-emerald-400/50 bg-[#07211a] px-3 py-2 text-[11px] font-bold text-emerald-200 transition hover:bg-[#0d352a] disabled:opacity-40 [@media(max-height:520px)]:py-1.5"
                  >
                    {L('عالم مشترك (أونلاين)', 'Shared World')}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!wsConnected}
                    onClick={() => {
                      if (matchmakingQueued) {
                        onlineClient.leaveMatchmaking();
                      } else {
                        onlineClient.joinMatchmaking(selectedMode, selectedMap, profile.appearance.jacketColor);
                      }
                    }}
                    className={`cursor-pointer rounded-lg border px-3 py-2 text-[11px] font-bold transition disabled:opacity-40 [@media(max-height:520px)]:py-1.5 ${
                      matchmakingQueued
                        ? 'border-amber-300 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                        : 'border-amber-400/50 bg-slate-900/80 text-amber-200 hover:bg-slate-800'
                    }`}
                  >
                    {matchmakingQueued
                      ? L(`جاري المطابقة (${matchmakingQueueSize}) · إلغاء`, `Searching (${matchmakingQueueSize}) · Cancel`)
                      : L('مطابقة بالخادم', 'Server Match')}
                  </button>
                )}

                <button
                  type="button"
                  data-start-journey="true"
                  onClick={() => {
                    setSelectedMode('explore');
                    startMatch('explore', selectedMap, { spawnAtHome: true });
                  }}
                  className="cursor-pointer rounded-lg border border-amber-300/70 bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-lg transition hover:bg-amber-300 [@media(max-height:520px)]:py-1.5"
                >
                  {L('رحلة من منزلك 🏠', 'Start From Home 🏠')}
                </button>

                <button
                  type="button"
                  data-start="true"
                  onClick={() => startMatch(selectedMode, selectedMap)}
                  className="min-w-[140px] cursor-pointer rounded-lg bg-teal-400 px-5 py-2 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-teal-300 active:bg-teal-200 [@media(max-height:520px)]:py-1.5"
                >
                  {selectedMode === 'explore'
                    ? L('انطلق للاستكشاف', 'Start Exploring')
                    : L('انطلق بالمركبة', 'Board Skyship')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AIRSHIP & SKYDIVING HUD */}
      {snapshot && (snapshot.phase === 'airship' || snapshot.phase === 'skydiving') && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-4">
          <div className="pointer-events-auto flex items-start justify-between gap-3">
            <div className="rounded-lg border border-sky-400/40 bg-[#0b161c]/90 px-4 py-2.5 shadow-lg">
              <div className="text-sm font-extrabold text-sky-300">
                {snapshot.phase === 'airship'
                  ? L('المركبة الجوية — رتقاء سكاي شيب', 'Rtiqa Skyship Airborne')
                  : snapshot.player.parachuteOpen
                    ? L('هبوط بالمظلة العلمية', 'Parachute Glide')
                    : L('سقوط حر فوق المدينة', 'Freefall Descent')}
              </div>
              <div className="mt-0.5 flex items-center gap-3 text-xs font-mono-num text-slate-200">
                <span>
                  {L('الارتفاع', 'ALT')} {Math.round(snapshot.player.y)}m
                </span>
                <span>
                  {snapshot.phase === 'airship'
                    ? `${Math.round(snapshot.airship.progress * 100)}%`
                    : snapshot.player.parachuteOpen
                      ? '19 km/h'
                      : '44 km/h'}
                </span>
                <span>
                  {L('المشاركون', 'Players')} {snapshot.aliveCount}
                </span>
              </div>
            </div>
            <MiniMap snapshot={snapshot} arabic={arabic} onOpenFullMap={() => setPanel('map')} />
          </div>

          <div className="pointer-events-auto mx-auto flex flex-col items-center gap-2 rounded-xl border border-sky-400/40 bg-[#0b161c]/92 px-6 py-4 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setPanel('map')}
                className="cursor-pointer rounded-lg border border-slate-500 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-100 hover:bg-slate-700"
              >
                {L('حدد موقع الهبوط (M)', 'Mark Drop Pin (M)')}
              </button>
              {snapshot.phase === 'airship' ? (
                <button
                  type="button"
                  onClick={() => worldRef.current?.jumpFromAirship()}
                  className="cursor-pointer rounded-lg bg-amber-400 px-6 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300"
                >
                  {L('اقفز الآن (Space)', 'Jump Now (Space)')}
                </button>
              ) : !snapshot.player.parachuteOpen ? (
                <button
                  type="button"
                  onClick={() => worldRef.current?.deployParachute()}
                  className="cursor-pointer rounded-lg bg-teal-400 px-6 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-teal-300"
                >
                  {L('افتح المظلة (Space)', 'Open Parachute (Space)')}
                </button>
              ) : (
                <span className="rounded-lg bg-teal-500/20 px-4 py-2 text-xs font-bold text-teal-200">
                  {L('وجّه بـ WASD نحو السطح أو المبنى', 'Steer with WASD toward rooftops')}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE PLAYING HUD */}
      {snapshot && snapshot.phase === 'playing' && (
        <>
          {/* Compact Top Status Bar */}
          <div className="pointer-events-none absolute top-2 right-2 left-2 z-10 flex items-start justify-between gap-2 sm:top-3 sm:right-3 sm:left-3 sm:gap-3">
            <div className="pointer-events-auto flex flex-col gap-1.5 sm:gap-2">
              <div className="flex max-w-[92vw] items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-lg border border-teal-300/25 bg-[#071218]/92 px-2.5 py-1 text-[11px] shadow-lg sm:gap-2 sm:px-3 sm:py-1.5 sm:text-xs">
                <span className="font-extrabold text-teal-300">
                  {snapshot.mapId === 'island' ? L('أرخبيل الأفق', 'Archipelago') : L('رتقاء', 'Rtiqa')}
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-mono-num text-slate-100">{snapshot.aliveCount}</span>
                {snapshot.mode !== 'explore' && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className={`font-mono-num ${snapshot.zone.shrinking ? 'font-bold text-amber-300' : 'text-slate-300'}`}>
                      {formatTimer(snapshot.zone.phaseTimer)}
                    </span>
                  </>
                )}
                <span className="text-slate-600">·</span>
                <span className="font-mono-num text-amber-300">{snapshot.coinsInMatch}</span>
                {snapshot.xpMultiplier > 1 && (
                  <span className="font-mono-num font-bold text-emerald-300">×{snapshot.xpMultiplier}</span>
                )}
                {(() => {
                  const zone = getZoneAt(snapshot.player.x, snapshot.player.z);
                  return (
                    <>
                      <span className="hidden text-slate-600 sm:inline">·</span>
                      <span className="hidden max-w-[140px] truncate font-bold sm:inline" style={{ color: zone.colorHex }}>
                        {L(snapshot.regionNameAr, snapshot.regionNameEn)}
                      </span>
                    </>
                  );
                })()}
                <span className="hidden text-slate-600 sm:inline">·</span>
                <span
                  className="hidden text-[11px] sm:inline"
                  title={snapshot.isSafeZone ? L('منطقة آمنة', 'Safe Zone') : L('منافسون إقليميون', 'Rival Frontier')}
                >
                  {snapshot.isSafeZone ? '🛡' : '⚔'}
                </span>
              </div>
              {/* Living World Journey Objective Tracker */}
              {(() => {
                const jStatus = getJourneyStageStatus(journeyProgress);
                const st = jStatus.currentStage;
                const distM = st
                  ? Math.round(Math.hypot(snapshot.player.x - st.waypointX, snapshot.player.z - st.waypointZ))
                  : 0;
                return (
                  <div className="relative flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-amber-400/35 bg-[#071218]/92 px-2.5 py-1 text-[11px] shadow-md [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-[10px]">
                      <span className="font-mono-num font-extrabold text-amber-300">
                        {jStatus.readyToClaim
                          ? L('★ مكتمل', '★ DONE')
                          : `${jStatus.currentIndex}/${jStatus.totalStages}`}
                      </span>
                      <span className="max-w-[230px] truncate font-bold text-slate-100 sm:max-w-[320px]">
                        {jStatus.readyToClaim
                          ? L(jStatus.chapter.titleAr, jStatus.chapter.titleEn)
                          : st
                            ? L(st.titleAr, st.titleEn)
                            : L('الرحلة مكتملة', 'Journey Complete')}
                      </span>
                      {st && (
                        <span className="font-mono-num text-[10px] text-teal-300">
                          📍 {distM}m
                        </span>
                      )}
                      {jStatus.readyToClaim ? (
                        <button
                          type="button"
                          data-claim-journey="true"
                          onClick={handleClaimJourneyReward}
                          className="cursor-pointer rounded bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950 hover:bg-amber-300"
                        >
                          {L(`استلام +${jStatus.chapter.rewardXp} XP 🎁`, `Claim +${jStatus.chapter.rewardXp} XP 🎁`)}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setJourneyDrawerOpen((v) => !v)}
                          className="cursor-pointer rounded border border-slate-600 bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200 hover:bg-slate-700"
                        >
                          {journeyDrawerOpen ? L('إخفاء', 'Hide') : L('الرحلة ▾', 'Guide ▾')}
                        </button>
                      )}
                    </div>
                    {journeyDrawerOpen && st && (
                      <div className="max-w-[340px] rounded-lg border border-teal-400/35 bg-[#071218]/96 p-2.5 text-[11px] shadow-2xl">
                        <div className="font-bold text-amber-200">
                          {L(jStatus.chapter.titleAr, jStatus.chapter.titleEn)}
                        </div>
                        <p className="mt-1 text-[10px] leading-relaxed text-slate-300">
                          {L(st.hintAr, st.hintEn)}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {getAllJourneyChapters().map((ch) => (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => setJourneyProgress((prev) => selectActiveJourneyChapter(prev, ch.id))}
                              className={`cursor-pointer rounded border px-1.5 py-0.5 text-[9px] font-bold ${
                                ch.id === journeyProgress.activeChapterId
                                  ? 'border-teal-400 bg-teal-500/20 text-teal-200'
                                  : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {L(ch.titleAr, ch.titleEn)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
              {/* Tactical Environment & Squad Synergy Context Strip */}
              {(snapshot.environmentInfo.tagsEn.length > 0 || snapshot.squadSynergy.distinctRoles > 1) && (
                <div className="hidden flex-wrap items-center gap-2 rounded border border-teal-400/25 bg-[#0b161c]/82 px-2.5 py-1 text-[10px] text-teal-200 shadow sm:flex [@media(max-height:520px)]:hidden">
                  {snapshot.environmentInfo.tagsEn.length > 0 && (
                    <span>{L(snapshot.environmentInfo.summaryAr, snapshot.environmentInfo.summaryEn)}</span>
                  )}
                  {snapshot.squadSynergy.distinctRoles > 1 && (
                    <span className="text-sky-300">
                      · {L(snapshot.squadSynergy.roleBadgeAr, snapshot.squadSynergy.roleBadgeEn)}
                    </span>
                  )}
                </div>
              )}

              {/* Squad Status Strip */}
              {squadMembers.length > 0 && (
                <div className="flex flex-col gap-1">
                  {squadMembers.map((m) => (
                    <div
                      key={m.id}
                      className="flex w-[190px] items-center justify-between gap-2 rounded border border-slate-700/70 bg-[#0b161c]/88 px-2.5 py-1 text-[10px]"
                    >
                      <span className="truncate font-semibold text-slate-100">
                        {L(m.nameAr, m.nameEn)}
                      </span>
                      <span
                        className={`font-mono-num font-bold ${
                          m.status === 'eliminated'
                            ? 'text-rose-400'
                            : m.status === 'downed'
                              ? 'text-amber-300'
                              : 'text-sky-300'
                        }`}
                      >
                        {m.status === 'eliminated'
                          ? L('مُستبعَد', 'OUT')
                          : m.status === 'downed'
                            ? L('يحتاج إنقاذ', 'DOWN')
                            : `${Math.round(m.focus)}`}
                      </span>
                    </div>
                  ))}
                  {snapshot.hasEliminatedTeammate && (
                    <div className="text-[10px] font-semibold text-emerald-300">
                      {L(
                        `الاستدعاء المتاح: ${snapshot.maxTeamRecalls - snapshot.teamRecallsUsed}/${snapshot.maxTeamRecalls} عند المحطة الخضراء`,
                        `Recalls left: ${snapshot.maxTeamRecalls - snapshot.teamRecallsUsed}/${snapshot.maxTeamRecalls} at Recall Station`,
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="pointer-events-auto relative flex flex-col items-end gap-1.5 sm:gap-2">
              {/* Mobile Compact Action Header (active on narrow viewports OR short landscape screens < 520px height) */}
              <div className="flex items-center gap-1.5 sm:hidden [@media(max-height:520px)]:!flex">
                {snapshot.mode === 'explore' && (
                  <button
                    type="button"
                    onClick={() => worldRef.current?.triggerExploreSparring()}
                    className={`cursor-pointer whitespace-nowrap rounded border px-2 py-1 text-[11px] font-bold transition ${
                      snapshot.sparringActive
                        ? 'border-amber-300 bg-amber-400 text-slate-950'
                        : 'border-amber-400/60 bg-[#0b161c]/92 text-amber-200'
                    }`}
                  >
                    {snapshot.sparringActive ? L('قتال نشط', 'Sparring') : L('قتال', 'Spar')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMobileHudMenuOpen((v) => !v)}
                  aria-expanded={mobileHudMenuOpen}
                  className="cursor-pointer whitespace-nowrap rounded border border-teal-400/50 bg-[#0b161c]/92 px-2.5 py-1 text-[11px] font-bold text-teal-200"
                >
                  {mobileHudMenuOpen ? L('إغلاق ✕', 'Close ✕') : L('القائمة ☰', 'Menu ☰')}
                </button>
                <button
                  type="button"
                  onClick={returnToLobby}
                  className="cursor-pointer whitespace-nowrap rounded border border-slate-600/60 bg-[#0b161c]/92 px-2 py-1 text-[11px] font-semibold text-rose-200"
                >
                  {L('خروج', 'Lobby')}
                </button>
              </div>
              {mobileHudMenuOpen && (
                <div className="absolute top-9 end-0 z-30 grid max-h-[72vh] w-[260px] grid-cols-2 gap-1.5 overflow-y-auto rounded-xl border border-teal-400/40 bg-[#071218]/96 p-2.5 shadow-2xl">
                  {activeRoom && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileHudMenuOpen(false);
                        setCommsOpen((o) => !o);
                      }}
                      className="cursor-pointer rounded border border-sky-400/50 bg-[#0b161c] px-2 py-2 text-[11px] font-bold text-sky-200 hover:bg-slate-800"
                    >
                      {L('تواصل آمن', 'Comms')}
                    </button>
                  )}
                  {snapshot.mode === 'explore' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileHudMenuOpen(false);
                        worldRef.current?.triggerExploreSparring();
                      }}
                      className={`cursor-pointer rounded border px-2 py-2 text-[11px] font-bold transition ${
                        snapshot.sparringActive
                          ? 'border-amber-300 bg-amber-400 text-slate-950'
                          : 'border-amber-400/60 bg-[#0b161c] text-amber-200 hover:bg-amber-500/25'
                      }`}
                    >
                      {snapshot.sparringActive ? L('قتال نشط', 'Sparring') : L('تدريب قتال ذكي', 'Smart Spar')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileHudMenuOpen(false);
                      setShowCompetition(true);
                    }}
                    className="cursor-pointer rounded border border-amber-300/80 bg-[#241b07] px-2 py-2 text-[11px] font-bold text-amber-100 hover:bg-[#362809]"
                  >
                    {L('منافسة علمية ⚡', 'Action Duel ⚡')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileHudMenuOpen(false);
                      setShowDynamicLab(true);
                    }}
                    className="cursor-pointer rounded border border-emerald-300/80 bg-[#08261e] px-2 py-2 text-[11px] font-bold text-emerald-100 hover:bg-[#0d3b2f]"
                  >
                    {L('مختبر 🧪', 'Lab 🧪')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileHudMenuOpen(false);
                      setPanel('academy');
                    }}
                    className="cursor-pointer rounded border border-sky-400/60 bg-[#0b161c] px-2 py-2 text-[11px] font-bold text-sky-200 hover:bg-slate-800"
                  >
                    {L('التعليم والمواجهة', 'Academy')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileHudMenuOpen(false);
                      setPanel('progression');
                    }}
                    className="cursor-pointer rounded border border-violet-400/50 bg-[#0b161c] px-2 py-2 text-[11px] font-bold text-violet-200 hover:bg-slate-800"
                  >
                    {L('المغامرات', 'Quests')}
                  </button>
                  <button
                    type="button"
                    data-open-grand-adventures="true"
                    onClick={() => {
                      setMobileHudMenuOpen(false);
                      setShowGrandAdventures(true);
                    }}
                    className="cursor-pointer rounded border border-amber-300/60 bg-[#1a1608] px-2 py-2 text-[11px] font-bold text-amber-200 hover:bg-[#2c240c]"
                  >
                    {L('الملاحم الكبرى 🧭', 'Grand Quests 🧭')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileHudMenuOpen(false);
                      setPanel('home');
                    }}
                    className="cursor-pointer rounded border border-teal-400/50 bg-[#0b161c] px-2 py-2 text-[11px] font-bold text-teal-200 hover:bg-slate-800"
                  >
                    {L('منزلي', 'Home')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      worldRef.current?.placePingAhead();
                      const pl = matchRef.current?.getPlayer();
                      if (pl) onlineClient.sendPing(pl.x, pl.z);
                      setMobileHudMenuOpen(false);
                    }}
                    className="cursor-pointer rounded border border-amber-400/40 bg-[#0b161c] px-2 py-2 text-[11px] font-semibold text-amber-200 hover:bg-slate-800"
                  >
                    {L('إشارة (F)', 'Ping (F)')}
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleAudio}
                    className="cursor-pointer rounded border border-slate-600/60 bg-[#0b161c] px-2 py-2 text-[11px] font-semibold text-slate-100 hover:bg-slate-800"
                  >
                    {profile.audioMuted ? L('الصوت: مكتوم 🔇', 'Audio: Off 🔇') : L('الصوت: مفعّل 🔊', 'Audio: On 🔊')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileHudMenuOpen(false);
                      setPanel('settings');
                    }}
                    className="cursor-pointer rounded border border-slate-600/60 bg-[#0b161c] px-2 py-2 text-[11px] font-semibold text-slate-100 hover:bg-slate-800"
                  >
                    {L('إعدادات', 'Settings')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileHudMenuOpen(false);
                      returnToLobby();
                    }}
                    className="cursor-pointer rounded border border-rose-500/40 bg-[#1a0b0e] px-2 py-2 text-[11px] font-semibold text-rose-200 hover:bg-rose-950/60"
                  >
                    {L('خروج للردهة', 'Lobby')}
                  </button>
                </div>
              )}

              {/* Desktop Streamlined Toolbar: 4 quick buttons + Menu popover */}
              <div className="hidden items-center justify-end gap-1.5 sm:flex [@media(max-height:520px)]:!hidden">
                {activeRoom && (
                  <div className="rounded border border-emerald-400/50 bg-emerald-950/70 px-2 py-1 text-[10px] font-bold text-emerald-200 font-mono-num">
                    {activeRoom.code} · {activeRoom.playerCount}/{activeRoom.maxPlayers}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setShowCompetition(true)}
                  className="cursor-pointer rounded border border-amber-300/80 bg-[#241b07]/95 px-2.5 py-1.5 text-xs font-bold text-amber-100 hover:bg-[#362809]"
                  title={L('ساحة المنافسات العلمية التفاعلية', 'Interactive Scientific Competition Arena')}
                >
                  {L('منافسة ⚡', 'Duel ⚡')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowDynamicLab(true)}
                  className="cursor-pointer rounded border border-emerald-300/80 bg-[#08261e]/95 px-2.5 py-1.5 text-xs font-bold text-emerald-100 hover:bg-[#0d3b2f]"
                  title={L('المختبر الديناميكي والاكتشافات العلمية', 'Dynamic Lab & Inventions')}
                >
                  {L('مختبر 🧪', 'Lab 🧪')}
                </button>
                <button
                  type="button"
                  onClick={() => setPanel('home')}
                  className="cursor-pointer rounded border border-teal-400/50 bg-[#071218]/92 px-2.5 py-1.5 text-xs font-bold text-teal-200 hover:bg-slate-800"
                  title={L('منزل المستكشف وغرفة الإنجازات', 'Explorer Home & Trophies')}
                >
                  {L('منزلي', 'Home')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    worldRef.current?.placePingAhead();
                    const pl = matchRef.current?.getPlayer();
                    if (pl) onlineClient.sendPing(pl.x, pl.z);
                  }}
                  className="cursor-pointer rounded border border-amber-400/40 bg-[#071218]/92 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-slate-800"
                  title={L('إشارة فريق (F)', 'Team Ping (F)')}
                >
                  {L('إشارة', 'Ping')}
                </button>
                <button
                  type="button"
                  onClick={() => setMobileHudMenuOpen((v) => !v)}
                  aria-expanded={mobileHudMenuOpen}
                  className="cursor-pointer rounded border border-teal-400/50 bg-[#071218]/94 px-2.5 py-1.5 text-xs font-bold text-teal-100 hover:bg-slate-800"
                >
                  {mobileHudMenuOpen ? L('إغلاق ✕', 'Close ✕') : L('القائمة ☰', 'Menu ☰')}
                </button>
              </div>
              <div className="origin-top-right [@media(max-height:520px)]:!hidden">
                <MiniMap snapshot={snapshot} arabic={arabic} onOpenFullMap={() => setPanel('map')} />
              </div>
            </div>
          </div>

          {/* Crisp Top Compass Bar */}
          <div className="pointer-events-none absolute top-[72px] left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-1 xl:flex [@media(max-height:520px)]:!hidden">
            <div className="flex items-center gap-3 rounded-lg border border-teal-300/25 bg-[#071218]/92 px-4 py-1 text-[11px] font-mono-num shadow">
              <span className="text-slate-500">·</span>
              <span className="font-extrabold text-teal-300">{compass.label}</span>
              <span className="font-bold text-slate-100">{String(compass.deg).padStart(3, '0')}°</span>
              <span className="text-slate-500">·</span>
              <span
                className="text-[10px] font-bold"
                style={{ color: RESONANCE_META[snapshot.player.resonance].color }}
              >
                {L(
                  RESONANCE_META[snapshot.player.resonance].nameAr,
                  RESONANCE_META[snapshot.player.resonance].nameEn,
                )}
              </span>
            </div>
            {snapshot.nearestRival && (
              <div className="flex items-center gap-2 rounded-md border border-amber-400/35 bg-[#071218]/92 px-3 py-1 text-[10px] shadow">
                <span className="font-bold text-slate-100">
                  {L(snapshot.nearestRival.nameAr, snapshot.nearestRival.nameEn)}
                </span>
                <span className="font-mono-num text-slate-400">{snapshot.nearestRival.distance}m</span>
                <span
                  className="rounded px-1.5 py-0.5 text-[9px] font-bold text-slate-950"
                  style={{ backgroundColor: RESONANCE_META[snapshot.nearestRival.resonance].color }}
                >
                  {L(
                    RESONANCE_META[snapshot.nearestRival.resonance].nameAr,
                    RESONANCE_META[snapshot.nearestRival.resonance].nameEn,
                  )}
                </span>
                <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-amber-400"
                    style={{
                      width: `${Math.max(0, Math.min(100, (snapshot.nearestRival.focus / Math.max(1, snapshot.nearestRival.maxFocus)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Floating Combat Callout & Synergy Combo Toast */}
          {snapshot.activeComboBanner && (
            <div className="pointer-events-none absolute top-[18%] left-1/2 z-20 -translate-x-1/2">
              <div className="rounded-lg border border-amber-300 bg-[#1a1608]/95 px-4 py-1.5 text-sm font-extrabold text-amber-200 shadow-2xl">
                {L(snapshot.activeComboBanner.textAr, snapshot.activeComboBanner.textEn)}
              </div>
            </div>
          )}
          {snapshot.combatCallout && (
            <div className="pointer-events-none absolute top-[24%] left-1/2 z-20 -translate-x-1/2">
              <div
                className="rounded-lg border px-4 py-1.5 text-sm font-extrabold tracking-wide shadow-2xl animate-bounce"
                style={{
                  borderColor: snapshot.combatCallout.color,
                  backgroundColor: 'rgba(11, 22, 28, 0.92)',
                  color: snapshot.combatCallout.color,
                }}
              >
                {L(snapshot.combatCallout.textAr, snapshot.combatCallout.textEn)}
              </div>
            </div>
          )}

          {/* Event Ticker — safely centered below top bar & compass so nothing overlaps */}
          <div className="pointer-events-none absolute top-[134px] left-1/2 z-10 hidden w-full max-w-[440px] -translate-x-1/2 flex-col items-center gap-1 px-3 sm:flex [@media(max-height:520px)]:!hidden">
            {snapshot.events.slice(0, 2).map((ev) => (
              <div
                key={ev.id}
                className={`rounded border px-3 py-1 text-center text-[11px] font-medium shadow ${
                  ev.kind === 'treasure'
                    ? 'border-amber-400/50 bg-[#1a1608]/92 text-amber-200'
                    : ev.kind === 'recall'
                      ? 'border-emerald-400/50 bg-[#061f16]/92 text-emerald-200'
                      : ev.kind === 'zone'
                        ? 'border-teal-400/50 bg-[#071f1d]/92 text-teal-200'
                        : 'border-slate-600/50 bg-[#071218]/92 text-slate-100'
                }`}
              >
                {L(ev.textAr, ev.textEn)}
              </div>
            ))}
          </div>

          {/* Bottom HUD Dock: Analog Virtual Joystick, Abilities, Science Controls & Mobile Action Cluster */}
          <div
            className={`pointer-events-none absolute right-2 bottom-2 left-2 z-10 flex items-end justify-between gap-1.5 sm:right-3 sm:bottom-3 sm:left-3 sm:gap-2 ${
              profile.touchHandedness === 'left' ? 'flex-row-reverse' : ''
            }`}
          >
            {/* Multi-Touch Analog Virtual Joystick */}
            <div className="flex shrink-0 origin-bottom flex-col items-start gap-1 max-sm:scale-90 [@media(max-height:520px)]:scale-75">
              {snapshot.canCraftItemId && (
                <button
                  type="button"
                  onClick={() => {
                    matchRef.current?.craftCombine(snapshot.canCraftItemId!);
                    refreshSnap();
                  }}
                  className="pointer-events-auto cursor-pointer rounded-lg border border-amber-300 bg-amber-500/95 px-2.5 py-1 text-[10px] font-extrabold text-slate-950 shadow hover:bg-amber-400"
                >
                  {L('دمج وترقية فورية ⚡', 'Quick Craft ⚡')}
                </button>
              )}
              <div className="hidden max-lg:flex [@media(pointer:coarse)]:flex">
                <VirtualJoystick
                  scale={profile.touchScale}
                  opacity={profile.touchOpacity}
                  onChange={handleJoystickChange}
                />
              </div>
            </div>

            {/* Center Real-Time Scientific Ability Hotbar + Focus/Shield Bars */}
            <div className="pointer-events-auto mx-auto flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl border border-teal-300/25 bg-[#071218]/94 px-2 py-1.5 shadow-xl sm:flex-initial sm:max-w-[82vw] sm:gap-1.5 sm:px-3 sm:py-2 [@media(max-height:520px)]:flex-1 [@media(max-height:520px)]:max-w-[60vw] [@media(max-height:520px)]:gap-1 [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1">
              {/* Shield & Focus Bars */}
              <div className="w-full min-w-0 space-y-1 sm:min-w-[260px]">
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num">
                  <span className="whitespace-nowrap font-semibold text-sky-300">
                    {L('درع', 'SHD')} {Math.round(snapshot.player.shield)}/{snapshot.player.maxShield}
                  </span>
                  <span className="hidden truncate font-semibold text-slate-300 sm:inline">
                    {bpDef ? L(bpDef.nameAr, bpDef.nameEn) : ''}
                    {snapshot.player.swimming ? ` · ${L('سباحة', 'Swim')}` : ''}
                    {snapshot.player.crouching ? ` · ${L('انحناء', 'Crouch')}` : ''}
                    {worldRef.current?.isPlayerClimbing() ? ` · ${L('تسلق', 'Climb')}` : ''}
                  </span>
                  <span className="whitespace-nowrap font-semibold text-teal-300">
                    {L('تركيز', 'FOC')} {Math.round(snapshot.player.focus)}/{snapshot.player.maxFocus}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-sky-400 transition-all duration-150"
                      style={{
                        width: `${Math.max(0, Math.min(100, (snapshot.player.shield / Math.max(1, snapshot.player.maxShield)) * 100))}%`,
                      }}
                    />
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full transition-all duration-150 ${snapshot.player.focus < 30 ? 'bg-amber-400' : 'bg-teal-400'}`}
                      style={{
                        width: `${Math.max(0, Math.min(100, (snapshot.player.focus / Math.max(1, snapshot.player.maxFocus)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Floating Live In-World 3D Physics Rig Controller (no full-screen modal!) */}
              {nearbyRig && (
                <div className="mb-0.5 flex w-full flex-col gap-1 rounded-lg border border-emerald-400/50 bg-[#040e15]/95 px-2.5 py-1.5 text-[11px] shadow-xl max-sm:fixed max-sm:inset-x-2 max-sm:bottom-[88px] max-sm:z-20 max-sm:w-auto sm:mb-1 sm:gap-1.5 sm:px-3 sm:py-2 [@media(max-height:520px)]:py-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor: `#${nearbyRig.state.colorHex.toString(16).padStart(6, '0')}`,
                        }}
                      />
                      <span className="font-extrabold text-emerald-200">
                        {L(nearbyRig.def.titleAr, nearbyRig.def.titleEn)}
                      </span>
                      {calibratedRigIds.includes(nearbyRig.def.id) && (
                        <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[9px] font-bold text-emerald-200">
                          {L('معاير ✓', 'Locked ✓')}
                        </span>
                      )}
                    </div>
                    <span className="font-mono-num font-bold text-sky-200">
                      {nearbyRig.state.value}
                      {nearbyRig.def.unit} → {nearbyRig.state.computedDisplay}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-300 [@media(max-height:520px)]:hidden">
                    {L(nearbyRig.def.promptAr, nearbyRig.def.promptEn)}
                  </div>
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                    <input
                      type="range"
                      aria-label={L(nearbyRig.def.titleAr, nearbyRig.def.titleEn)}
                      min={nearbyRig.def.minVal}
                      max={nearbyRig.def.maxVal}
                      step={nearbyRig.def.step}
                      value={nearbyRig.state.value}
                      onChange={(e) => handleAdjustInWorldRig(nearbyRig.def.id, Number(e.target.value))}
                      className="h-2 w-full flex-1 cursor-pointer accent-emerald-400"
                    />
                    <span
                      className={`text-[10px] font-bold sm:shrink-0 [@media(max-height:520px)]:hidden ${
                        nearbyRig.state.calibrated
                          ? 'text-emerald-300'
                          : nearbyRig.state.overloaded
                            ? 'text-rose-300'
                            : 'text-sky-200'
                      }`}
                    >
                      {L(nearbyRig.state.readoutAr, nearbyRig.state.readoutEn)}
                    </span>
                  </div>
                </div>
              )}

              {/* Active Synergy Combo Hint + Live Tactical Counterplay Coach */}
              {(() => {
                const partners = getSuggestedComboPartners(snapshot.activeDiscipline);
                const rivalRes = snapshot.nearestRival?.resonance;
                const rivalDisc: ScientificDiscipline | null =
                  rivalRes === 'optics'
                    ? 'optics'
                    : rivalRes === 'energy'
                      ? 'electricity'
                      : rivalRes === 'physics'
                        ? 'mechanics'
                        : null;
                const tip = rivalDisc
                  ? getLiveCounterplayTip(snapshot.activeDiscipline, rivalDisc, activeWorldEventId)
                  : null;
                const hasSynergy = (snapshot.appliedSynergy?.activeCount ?? 0) > 0;
                if (partners.length === 0 && !tip && !hasSynergy) return null;
                const p0 = partners[0];
                const actMeta = DISCIPLINE_META[snapshot.activeDiscipline];
                const partMeta = p0 ? DISCIPLINE_META[p0.partnerDiscipline] : null;
                return (
                  <div className="flex w-full flex-wrap items-center justify-center gap-1.5 sm:gap-2 [@media(max-height:520px)]:hidden">
                    {hasSynergy && (
                      <div
                        className="flex items-center gap-1 rounded-md border border-emerald-400/35 bg-[#062119]/95 px-2 py-0.5 text-[10px] font-bold text-emerald-200"
                        title={L(snapshot.appliedSynergy.summaryAr, snapshot.appliedSynergy.summaryEn)}
                      >
                        <span>🧪</span>
                        <span>{L(snapshot.appliedSynergy.tierLabelAr, snapshot.appliedSynergy.tierLabelEn)}</span>
                        <span className="font-mono-num text-emerald-300">
                          +{Math.round(snapshot.appliedSynergy.powerBonusRatio * 100)}%
                        </span>
                      </div>
                    )}
                    {p0 && partMeta && (
                      <div className="hidden items-center gap-1.5 rounded-md border border-teal-500/25 bg-[#0a1d27]/95 px-2 py-0.5 text-[10px] text-teal-200 sm:flex">
                        <span className="font-bold text-amber-300">T{snapshot.abilityTier.tier}</span>
                        <span className="text-slate-500">·</span>
                        <span>{L('دمج:', 'Combo:')}</span>
                        <span style={{ color: actMeta.colorHex }}>{actMeta.shortIcon}</span>
                        <span>+</span>
                        <span style={{ color: partMeta.colorHex }}>{partMeta.shortIcon}</span>
                        <span className="font-bold text-slate-100">{L(p0.combo.nameAr, p0.combo.nameEn)}</span>
                      </div>
                    )}
                    {tip && (
                      <div
                        className={`flex max-w-full items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                          tip.playerHasAdvantage
                            ? 'border-emerald-400/45 bg-[#062119]/95 text-emerald-200'
                            : 'border-amber-400/45 bg-[#221706]/95 text-amber-200'
                        }`}
                      >
                        <span className="truncate">{L(tip.tipAr, tip.tipEn)}</span>
                        <button
                          type="button"
                          onClick={() => speakCounterplay(lang === 'ar' ? tip.voiceAr : tip.voiceEn, lang === 'ar')}
                          aria-label={L('نطق التلميح التكتيكي', 'Speak Tactical Hint')}
                          className="shrink-0 cursor-pointer rounded bg-white/10 px-1 text-[9px] hover:bg-white/20"
                          title={L('نطق التلميح التكتيكي', 'Speak Tactical Hint')}
                        >
                          🔊
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 4 Real-Time Scientific Ability Slots (1–4) — horizontal scroll on mobile so it never crowds joystick */}
              <div className="flex w-full flex-nowrap items-center justify-start gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:justify-center sm:overflow-visible sm:pb-0 [@media(max-height:520px)]:!flex-nowrap [@media(max-height:520px)]:!justify-start [@media(max-height:520px)]:!overflow-x-auto [@media(max-height:520px)]:!pb-0.5">
                {abilities.map((ab) => {
                  const cd = snapshot.player.abilityCooldowns[ab.slot - 1];
                  const ready = cd <= 0;
                  return (
                    <button
                      key={ab.slot}
                      type="button"
                      disabled={!ready}
                      onClick={() => {
                        worldRef.current?.fireAbility(ab.slot);
                        onlineClient.castServerAbility(
                          ab.slot,
                          undefined,
                          ab.slot === 1 ? snapshot.activeDiscipline : undefined,
                        );
                      }}
                      className={`relative shrink-0 cursor-pointer whitespace-nowrap rounded-lg border px-2 py-1.5 text-[11px] font-bold transition sm:px-2.5 ${
                        ready ? ab.color + ' hover:brightness-125' : 'border-slate-700 bg-slate-900 text-slate-500'
                      }`}
                    >
                      <span className="font-mono-num me-1 opacity-75">[{ab.key}]</span>
                      {L(ab.ar, ab.en)}
                      {!ready && <span className="font-mono-num ms-1 text-amber-300">{cd.toFixed(1)}s</span>}
                    </button>
                  );
                })}
                {/* Active Scientific Tool & Discipline Switcher (Tab) */}
                {(() => {
                  const tools = snapshot.player.tools;
                  const activeItem = tools[Math.min(tools.length - 1, snapshot.activeToolIndex)];
                  const itemDef = activeItem ? getCatalogItem(activeItem.itemId) : null;
                  const discMeta = DISCIPLINE_META[snapshot.activeDiscipline];
                  return (
                    <button
                      type="button"
                      onClick={() => worldRef.current?.cycleActiveTool(1)}
                      className="shrink-0 cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition hover:brightness-125"
                      style={{
                        borderColor: discMeta.colorHex,
                        backgroundColor: 'rgba(11, 22, 28, 0.92)',
                        color: discMeta.colorHex,
                      }}
                      title={L('تبديل الأداة العلمية والتخصص القتالي (Tab)', 'Switch Active Tool & Discipline (Tab)')}
                    >
                      [Tab] {discMeta.shortIcon}{' '}
                      {itemDef ? L(itemDef.nameAr, itemDef.nameEn) : L(discMeta.nameAr, discMeta.nameEn)}
                    </button>
                  );
                })()}
                {/* Active Discipline Resonance Switcher (Q) */}
                <button
                  type="button"
                  onClick={() => worldRef.current?.cycleResonance()}
                  className="shrink-0 cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition hover:brightness-125"
                  style={{
                    borderColor: RESONANCE_META[snapshot.player.resonance].color,
                    backgroundColor: 'rgba(11, 22, 28, 0.92)',
                    color: RESONANCE_META[snapshot.player.resonance].color,
                  }}
                  title={L('تبديل التناغم العلمي (Q)', 'Switch Resonance (Q)')}
                >
                  [Q] {L(RESONANCE_META[snapshot.player.resonance].nameAr, RESONANCE_META[snapshot.player.resonance].nameEn)}
                </button>

                {/* Field Lab Calibration (T) */}
                <button
                  type="button"
                  disabled={snapshot.labCooldown > 0}
                  onClick={() => setLabOpen(true)}
                  className={`shrink-0 cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                    snapshot.overchargeTimer > 0
                      ? 'border-amber-300 bg-amber-500/25 text-amber-200'
                      : snapshot.labCooldown > 0
                        ? 'border-slate-700 bg-slate-900 text-slate-500'
                        : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/35'
                  }`}
                  title={L('معايرة علمية ميدانية (T)', 'Field Lab Calibration (T)')}
                >
                  [T]{' '}
                  {snapshot.overchargeTimer > 0
                    ? `${Math.ceil(snapshot.overchargeTimer)}s ×1.45`
                    : snapshot.labCooldown > 0
                      ? `${Math.ceil(snapshot.labCooldown)}s`
                      : L('معايرة', 'Lab')}
                </button>

                {/* Smart Tutor Companion (B) */}
                <button
                  type="button"
                  data-testid="hud-smart-tutor-btn"
                  onClick={() => setTutorOpen((v) => !v)}
                  className={`shrink-0 cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                    tutorOpen
                      ? 'border-sky-300 bg-sky-500/35 text-white'
                      : 'border-sky-400/55 bg-sky-500/15 text-sky-100 hover:bg-sky-500/30'
                  }`}
                  title={L('المعلم الذكي — رافق (B)', 'Rafeq Smart Tutor (B)')}
                >
                  🎓 [B] {L('رافق', 'Tutor')}
                </button>

                {/* Eureka Pulse / Innovation Gauge (R) */}
                <button
                  type="button"
                  disabled={snapshot.innovationGauge < 100}
                  onClick={() => worldRef.current?.triggerEurekaPulse()}
                  className={`shrink-0 cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-extrabold transition font-mono-num ${
                    snapshot.innovationGauge >= 100
                      ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-lg hover:bg-amber-300'
                      : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                  title={L('نبضة الإلهام (R)', 'Eureka Pulse (R)')}
                >
                  [R] {snapshot.innovationGauge >= 100 ? L('إلهام!', 'EUREKA!') : `${snapshot.innovationGauge}%`}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    matchRef.current?.useConsumable('shield-cell');
                    refreshSnap();
                  }}
                  disabled={snapshot.player.shieldCells <= 0 || snapshot.player.shield >= snapshot.player.maxShield}
                  className="shrink-0 cursor-pointer whitespace-nowrap rounded border border-sky-400/40 bg-slate-800 px-2 py-1.5 text-[10px] font-bold text-sky-200 hover:bg-slate-700 disabled:opacity-40 font-mono-num"
                  title={L('استخدام خلية درع', 'Use Shield Cell')}
                >
                  🛡×{snapshot.player.shieldCells}
                </button>
                {(() => {
                  const dodgeCd = snapshot.player.dodgeCooldown ?? 0;
                  const dodgeReady = dodgeCd <= 0;
                  return (
                    <button
                      type="button"
                      disabled={!dodgeReady}
                      onClick={() => {
                        if (worldRef.current?.performDodge()) onlineClient.castServerDodge();
                      }}
                      className={`shrink-0 cursor-pointer whitespace-nowrap rounded border px-2.5 py-1.5 text-[11px] font-bold font-mono-num transition ${
                        dodgeReady
                          ? 'border-emerald-400/50 bg-emerald-900/60 text-emerald-100 hover:bg-emerald-800'
                          : 'border-slate-700 bg-slate-900 text-slate-400'
                      }`}
                      title={L('مراوغة سريعة مع حماية لحظية (C)', 'Quick Evade Dodge with I-Frames (C)')}
                    >
                      [C] {dodgeReady ? L('مراوغة', 'Dodge') : `${dodgeCd.toFixed(1)}s`}
                    </button>
                  );
                })()}
                {dynamicMetrics.discoveredInventions.length > 0 && (() => {
                  const invId =
                    dynamicMetrics.discoveredInventions[
                      activeInventionIdx % dynamicMetrics.discoveredInventions.length
                    ];
                  const fx = getInventionDeployEffect(invId);
                  if (!fx) return null;
                  const ready = inventionCooldown <= 0;
                  return (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={!ready}
                        onClick={handleDeployInvention}
                        className={`cursor-pointer whitespace-nowrap rounded border px-2.5 py-1.5 text-[11px] font-extrabold transition ${
                          ready
                            ? 'border-amber-300/75 bg-amber-500/25 text-amber-100 hover:bg-amber-500/40'
                            : 'border-slate-700 bg-slate-900 text-slate-500'
                        }`}
                        title={L(`تفعيل ${fx.nameAr} (X)`, `Deploy ${fx.nameEn} (X)`)}
                      >
                        [X] {fx.icon} {ready ? L(fx.nameAr, fx.nameEn) : `${inventionCooldown.toFixed(1)}s`}
                      </button>
                      {dynamicMetrics.discoveredInventions.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setActiveInventionIdx((i) => (i + 1) % dynamicMetrics.discoveredInventions.length)
                          }
                          className="cursor-pointer rounded border border-slate-600 bg-slate-800 px-1.5 py-1.5 text-[10px] font-bold text-slate-200 hover:bg-slate-700"
                          title={L('تبديل الاختراع الميداني', 'Cycle Active Invention')}
                        >
                          ⇄
                        </button>
                      )}
                    </div>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => setPanel('inventory')}
                  className="shrink-0 cursor-pointer whitespace-nowrap rounded bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 hover:bg-slate-700"
                >
                  {L(`الحقيبة (${snapshot.player.tools.length})`, `Bag (${snapshot.player.tools.length})`)}
                </button>
                {(snapshot.nearbyVehicleId || snapshot.player.inVehicleId) && (
                  <div className="flex shrink-0 items-center gap-1">
                    {snapshot.player.inVehicleId && (
                      <button
                        type="button"
                        onClick={() => worldRef.current?.soundVehicleHorn()}
                        className="cursor-pointer whitespace-nowrap rounded border border-amber-300/60 bg-amber-600/90 px-2 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-500"
                        title={L('بوق المركبة والتفاعل مع السكان (H)', 'Vehicle Horn & Citizen Wave (H)')}
                      >
                        🔊 {L('بوق (H)', 'Horn (H)')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        worldRef.current?.toggleVehicle();
                        refreshSnap();
                      }}
                      className="cursor-pointer whitespace-nowrap rounded bg-sky-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-sky-500"
                    >
                      {snapshot.player.inVehicleId
                        ? L('ترجل (V)', 'Exit (V)')
                        : snapshot.nearbyVehicleId === 'sky-train'
                          ? L('ركوب القطار (V)', 'Board Train (V)')
                          : snapshot.nearbyVehicleId?.startsWith('bus-')
                            ? L('ركوب الحافلة المدرسية (V)', 'Board School Bus (V)')
                            : L('قيادة (V)', 'Drive (V)')}
                    </button>
                  </div>
                )}
                {nearbyProp && (
                  <button
                    type="button"
                    onClick={() => worldRef.current?.toggleNearbyWorldProp()}
                    className="shrink-0 cursor-pointer whitespace-nowrap rounded border border-amber-300/60 bg-amber-900/60 px-2.5 py-1.5 text-[11px] font-bold text-amber-100 hover:bg-amber-800"
                    title={L(nearbyProp.labelAr, nearbyProp.labelEn)}
                  >
                    [O] {L(nearbyProp.labelAr, nearbyProp.labelEn)}
                  </button>
                )}
              </div>
              {commsOpen && activeRoom && (
                <div className="flex flex-wrap items-center justify-center gap-1 border-t border-slate-700/60 pt-1.5">
                  {[
                    { id: 'hello', ar: 'مرحبًا!', en: 'Hello!' },
                    { id: 'lets_go', ar: 'للأكاديمية!', en: 'To Academy!' },
                    { id: 'need_shield', ar: 'أحتاج درعًا', en: 'Need Shield' },
                    { id: 'help_revive', ar: 'سأنقذك', en: 'Reviving' },
                    { id: 'airdrop', ar: 'إمداد جوي', en: 'Airdrop' },
                    { id: 'gg', ar: 'مواجهة رائعة', en: 'Great Duel' },
                  ].map((pr) => (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => {
                        onlineClient.sendPresetMessage(pr.id);
                        setCommsOpen(false);
                      }}
                      className="cursor-pointer rounded border border-teal-400/40 bg-slate-900 px-2 py-1 text-[10px] font-bold text-teal-200 hover:bg-teal-600/30"
                    >
                      {L(pr.ar, pr.en)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right Context Actions (Interact / Carry / Mobile Jump/Crouch) */}
            <div className="pointer-events-auto flex max-w-[108px] shrink-0 origin-bottom flex-col items-end gap-1 sm:max-w-none sm:gap-1.5 [@media(max-height:520px)]:max-w-[140px] [@media(max-height:520px)]:scale-90">
              {(snapshot.player.carryingTeammateId || snapshot.nearbyInteract?.kind === 'rescue') && (
                <button
                  type="button"
                  onClick={() => worldRef.current?.toggleCarry()}
                  className="cursor-pointer rounded-lg border border-indigo-300/60 bg-indigo-600/90 px-2 py-1.5 text-center text-[10px] font-bold text-white shadow hover:bg-indigo-500 sm:px-3.5 sm:py-2 sm:text-xs"
                >
                  {snapshot.player.carryingTeammateId
                    ? L('إنزال الزميل (G)', 'Drop Teammate (G)')
                    : L('حمل الزميل (G)', 'Carry Teammate (G)')}
                </button>
              )}
              {(() => {
                const st = worldRef.current?.getNearestLabStation();
                if (!st) return null;
                return (
                  <button
                    type="button"
                    onClick={() => {
                      setAcademyDiscipline(st.discipline);
                      setAcademyDomain(disciplineToDomain(st.discipline));
                      setAcademyNodeId(null);
                      setAcademyTab('tree');
                      setPanel('academy');
                    }}
                    className="cursor-pointer rounded-lg border border-sky-300/70 bg-sky-600/90 px-2 py-1.5 text-center text-[10px] font-extrabold text-white shadow hover:bg-sky-500 sm:px-3.5 sm:py-2 sm:text-xs"
                  >
                    {L(`تجربة: ${st.labelAr} (E)`, `Lab: ${st.labelEn} (E)`)}
                  </button>
                );
              })()}
              {snapshot.nearbyInteract && (
                <button
                  type="button"
                  onClick={() => worldRef.current?.triggerContextInteract()}
                  className={`cursor-pointer rounded-lg border px-2 py-1.5 text-center text-[10px] leading-tight font-extrabold shadow-lg sm:px-4 sm:py-2.5 sm:text-sm ${
                    snapshot.nearbyInteract.kind === 'recall'
                      ? 'border-emerald-300 bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                      : snapshot.nearbyInteract.kind === 'duel'
                        ? 'border-amber-300 bg-amber-500 text-slate-950 hover:bg-amber-400'
                        : snapshot.nearbyInteract.kind === 'rescue'
                          ? 'border-sky-300 bg-sky-500 text-slate-950 hover:bg-sky-400'
                          : 'border-teal-300 bg-teal-500 text-slate-950 hover:bg-teal-400'
                  }`}
                >
                  {L(snapshot.nearbyInteract.labelAr, snapshot.nearbyInteract.labelEn)}
                </button>
              )}
              <div
                className="hidden origin-bottom-right gap-1 max-lg:flex [@media(max-height:540px)]:flex [@media(pointer:coarse)]:flex"
                style={{
                  transform: `translate(${profile.touchActionOffsetX}px, ${-profile.touchActionOffsetY}px) scale(${Math.min(1, profile.touchScale)})`,
                  opacity: profile.touchOpacity,
                }}
              >
                <button
                  type="button"
                  onPointerDown={() => setTouch('crouch', !touchPadRef.current.crouch)}
                  className="rounded border border-slate-600 bg-[#0b161c]/90 px-1.5 py-1.5 text-[10px] font-semibold text-slate-100 sm:px-2.5 sm:py-2 sm:text-xs"
                >
                  {L('انحناء', 'Crouch')}
                </button>
                <button
                  type="button"
                  onPointerDown={() => setTouch('sprint', true)}
                  onPointerUp={() => setTouch('sprint', false)}
                  onPointerCancel={() => setTouch('sprint', false)}
                  className="rounded border border-slate-600 bg-[#0b161c]/90 px-1.5 py-1.5 text-[10px] font-semibold text-slate-100 sm:px-2.5 sm:py-2 sm:text-xs"
                >
                  {L('جري', 'Run')}
                </button>
                <button
                  type="button"
                  onPointerDown={() => setTouch('jump', true)}
                  onPointerUp={() => setTouch('jump', false)}
                  onPointerCancel={() => setTouch('jump', false)}
                  className="rounded border border-slate-600 bg-[#0b161c]/90 px-1.5 py-1.5 text-[10px] font-semibold text-slate-100 sm:px-2.5 sm:py-2 sm:text-xs"
                >
                  {L('قفز', 'Jump')}
                </button>
              </div>
            </div>
          </div>

          {snapshot.player.status === 'downed' && (
            <div className="pointer-events-none absolute inset-x-0 top-1/3 z-20 flex justify-center">
              <div className="rounded-xl border border-amber-400/60 bg-[#1a1506]/95 px-6 py-4 text-center shadow-2xl">
                <div className="text-lg font-extrabold text-amber-300">
                  {L('انخفض تركيزك — زميلك في طريقه لإنقاذك!', 'Focus depleted — teammate en route!')}
                </div>
                <div className="mt-1 font-mono-num text-sm text-slate-200">
                  {Math.ceil(snapshot.player.downedTimer)}s
                </div>
              </div>
            </div>
          )}
        </>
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

            {!snapshot.summary.victory && snapshot.lastCombatReport && (
              <button
                type="button"
                data-open-loss-coach="true"
                onClick={() => setActiveCoachReport(snapshot.lastCombatReport)}
                className="mt-4 w-full cursor-pointer rounded-lg border border-amber-400/60 bg-amber-500/20 py-2 text-xs font-extrabold text-amber-200 hover:bg-amber-500/30"
              >
                {L('عرض تشخيص «رافق» للتعويض والتحسين', 'View Rafeq Post-Match Coaching')}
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
        <div className="pointer-events-none fixed bottom-3 left-3 z-50 rounded-lg bg-amber-500/95 px-3 py-1.5 text-[11px] font-bold text-slate-950 shadow-lg">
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
          onPracticeDomain={(domId) => {
            setAcademyDomain(domId);
            setAcademyNodeId(null);
            setAcademyTab('tree');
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
          graphics={profile.graphics}
          timeMode={profile.timeMode}
          weatherMode={profile.weatherMode}
          audioMuted={profile.audioMuted}
          touchScale={profile.touchScale}
          touchOpacity={profile.touchOpacity}
          touchHandedness={profile.touchHandedness}
          touchActionOffsetX={profile.touchActionOffsetX}
          touchActionOffsetY={profile.touchActionOffsetY}
          aimAssistStrength={profile.aimAssistStrength}
          cameraSensitivity={profile.cameraSensitivity}
          arabic={arabic}
          onDifficultyChange={(d: DifficultyLevel) => persistProfile((prev) => ({ ...prev, difficulty: d }))}
          onGraphicsChange={handleGraphicsChange}
          onTimeModeChange={handleTimeModeChange}
          onWeatherModeChange={handleWeatherModeChange}
          onToggleAudio={handleToggleAudio}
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
          initialOutfit={profile.appearance.outfitStyle}
          initialJacketColor={profile.appearance.jacketColor}
          initialDifficulty={profile.difficulty}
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

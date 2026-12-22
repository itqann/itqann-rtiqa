import { useCallback, useEffect, useRef, useState } from 'react';
import { CharacterStudioModal } from './components/CharacterStudioModal';
import { FullMapModal } from './components/FullMapModal';
import { GlobalHubModal } from './components/GlobalHubModal';
import { InventoryDrawer } from './components/InventoryDrawer';
import { LabPulseModal } from './components/LabPulseModal';
import { MiniMap } from './components/MiniMap';
import { PlayerHomeModal } from './components/PlayerHomeModal';
import { ProgressionHubModal } from './components/ProgressionHubModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ScientificDuelModal } from './components/ScientificDuelModal';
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
  completeWorldQuest,
  computeLevel,
  GraphicsQuality,
  loadProfile,
  PlayerProfile,
  purchaseHomeCosmetic,
  purchaseHomeFurniture,
  saveProfile,
  TimeMode,
  toggleHomeFurniture,
  unlockBadges,
} from './core/profileStore';
import { MYSTERY_ZONES, VEHICLE_SKINS } from './core/progressionSystems';
import { ROBOT_BEHAVIORS } from './core/advancedAiSystems';
import { WORLD_NPCS, WORLD_RELICS } from './world/cityLayout';
import { RtiqaWorldEngine, WorldInput } from './world/RtiqaWorldEngine';

type OverlayPanel = 'none' | 'inventory' | 'studio' | 'settings' | 'map' | 'rankings' | 'home' | 'progression';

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
  const [labOpen, setLabOpen] = useState(false);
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

  // Keep 3D Home showcase, Mystery Shrines, Vehicle Paint & MatchEngine relic/quest trackers in sync with PlayerProfile
  useEffect(() => {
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
  ]);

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
    match.setWeatherMode(profileRef.current.weatherMode);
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
          labOpenRef.current,
        onSnapshot: (vehId) => {
          const snap = match.getSnapshot(vehId);
          setSnapshot(snap);
          if (snap.phase === 'playing' || snap.phase === 'skydiving') {
            onlineClient.sendPlayerState({
              x: snap.player.x,
              y: snap.player.y,
              z: snap.player.z,
              heading: snap.player.heading,
              resonance: snap.player.resonance,
              status: snap.player.status,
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
            setPanel('home');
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
        soundEngine.playQuestComplete();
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
    worldRef.current = world;

    // Support ?autostart=1 to enter live Explore World immediately
    try {
      const qs = new URLSearchParams(window.location.search);
      if (qs.get('autostart') === '1') {
        setSelectedMode('explore');
        match.setupMatch('explore', profileRef.current.appearance, 'playing', 'metropolis');
        wRebuildSafe();
      }
    } catch {
      // Ignore query parse failures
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
            onlineClient.castServerAbility(1);
          } else if (e.code === 'Digit2') {
            world.fireAbility(2);
            onlineClient.castServerAbility(2);
          } else if (e.code === 'Digit3') {
            world.fireAbility(3);
            onlineClient.castServerAbility(3);
          } else if (e.code === 'Digit4') {
            world.fireAbility(4);
            onlineClient.castServerAbility(4);
          } else if (e.code === 'KeyQ') world.cycleResonance();
          else if (e.code === 'KeyR') world.triggerEurekaPulse();
          else if (e.code === 'KeyT' && match.labCooldown <= 0) {
            keysRef.current.clear();
            setLabOpen(true);
          } else if (e.code === 'KeyE') world.triggerContextInteract();
          else if (e.code === 'KeyG') world.toggleCarry();
          else if (e.code === 'KeyF') {
            world.placePingAhead();
            const pl = match.getPlayer();
            if (pl) onlineClient.sendPing(pl.x, pl.z);
          } else if (e.code === 'KeyV') {
            world.toggleVehicle();
            refreshSnap();
          }
        }
        if (e.code === 'KeyI') setPanel((p) => (p === 'inventory' ? 'none' : 'inventory'));
        else if (e.code === 'KeyC') setPanel((p) => (p === 'studio' ? 'none' : 'studio'));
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

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      world.dispose();
      worldRef.current = null;
    };
  }, [handleMatchEnd, persistProfile, refreshSnap]);

  const startMatch = useCallback((mode: MatchMode, mapId: MapId) => {
    soundEngine.unlock();
    const m = matchRef.current;
    const w = worldRef.current;
    if (!m || !w) return;
    setSyncResult(null);
    const startPhase = mode === 'explore' ? 'playing' : 'airship';
    m.setupMatch(mode, profileRef.current.appearance, startPhase, mapId);
    m.syncHomeProgress(
      profileRef.current.homeState.discoveredRelics,
      profileRef.current.homeState.completedQuests,
    );
    w.rebuildMatchEntities();
    w.syncHomeShowcase(profileRef.current.homeState, profileRef.current.appearance.buddySkin);
    setPanel('none');
    setDuelRivalId(null);
    setRecallStationId(null);
    setActiveNpcId(null);
    setSnapshot(m.getSnapshot(null));
  }, []);

  // Connect real WebSocket multiplayer & global account session
  useEffect(() => {
    onlineClient.setCallbacks({
      onStatus: (connected) => setWsConnected(connected),
      onRoom: (room) => setActiveRoom(room ? { ...room } : null),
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
      onPresetChat: (msg) => {
        const text = lang === 'ar' ? msg.textAr : msg.textEn;
        if (msg.fromId) worldRef.current?.showRemoteSpeechBubble(msg.fromId, text);
        setRemoteToast(`${msg.fromName}: ${text}`);
        window.setTimeout(() => setRemoteToast(null), 3200);
      },
    });
    onlineClient.ensureSession().then((acc) => {
      if (acc) {
        setOnlineAccount({ ...acc });
        const srv = acc.profileState;
        if (srv && srv.practiceXp > profileRef.current.practiceXp) {
          persistProfile((prev) => ({
            ...prev,
            practiceXp: Math.max(prev.practiceXp, srv.practiceXp),
            coins: Math.max(prev.coins, srv.coins),
            gems: Math.max(prev.gems, srv.gems),
            appearance: { ...prev.appearance, ...(srv.appearance as Partial<ExplorerAppearance>) },
            homeState: { ...prev.homeState, ...(srv.homeState as Partial<PlayerProfile['homeState']>) },
          }));
        }
      }
    });
  }, [lang, startMatch, persistProfile]);

  const returnToLobby = useCallback(() => {
    const m = matchRef.current;
    const w = worldRef.current;
    if (!m || !w) return;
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

  const handleDuelFinish = useCallback(
    (playerWon: boolean) => {
      const m = matchRef.current;
      const rivalId = duelRivalRef.current;
      setDuelRivalId(null);
      if (!m || !rivalId) return;
      m.resolvePlayerDuel(rivalId, playerWon);
      refreshSnap();
    },
    [refreshSnap],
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

  const weatherLabel = (w: string) => {
    if (w === 'rain') return L('مطر', 'Rain');
    if (w === 'fog') return L('ضباب', 'Fog');
    if (w === 'breeze') return L('نسيم', 'Breeze');
    return L('صحو', 'Clear');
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
    { id: 'explore', ar: 'استكشاف', en: 'Explore', descAr: 'تدريب وحرية', descEn: 'Free Roam' },
  ];

  const abilities: { slot: 1 | 2 | 3 | 4; key: string; ar: string; en: string; color: string }[] = [
    { slot: 1, key: '1', ar: 'شعاع المنطق', en: 'Logic Beam', color: 'border-sky-400/60 bg-sky-500/20 text-sky-100' },
    { slot: 2, key: '2', ar: 'درع المعرفة', en: 'Shield Dome', color: 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100' },
    { slot: 3, key: '3', ar: 'ومضة بصرية', en: 'Optics Flash', color: 'border-amber-400/60 bg-amber-500/20 text-amber-100' },
    { slot: 4, key: '4', ar: 'رافق', en: 'Buddy Boost', color: 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100' },
  ];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b161c] text-[#eef5f4]">
      {/* Full-Viewport 3D WebGL World */}
      <div ref={mountRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" />

      {/* LOBBY — Full-body hero pedestal unobstructed in center */}
      {snapshot && snapshot.phase === 'lobby' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-4 sm:p-6">
          {/* Top Bar */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3">
            <div className="rounded-lg border border-teal-300/25 bg-[#0b161c]/88 px-4 py-2.5 shadow-lg">
              <div className="text-xl font-extrabold tracking-tight text-slate-50">
                {L('رتقاء — المعركة المعرفية العالمية', 'Rtiqa World — Knowledge Arena')}
              </div>
              <div className="text-[11px] text-teal-300 font-mono-num">
                {L(
                  `المستوى ${profile.level} · الخبرة ${profile.practiceXp} · ${profile.coins} عملة · ${profile.gems} جواهر`,
                  `Lv.${profile.level} · XP ${profile.practiceXp} · ${profile.coins} Coins · ${profile.gems} Gems`,
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-600/60 bg-[#0b161c]/88 px-2.5 py-2 text-[11px] font-semibold">
                <span className={wsConnected ? 'text-emerald-300' : 'text-amber-200'}>
                  {wsConnected ? L('متصل مباشر', 'Live Online') : L('يتصل بالخادم...', 'Connecting...')}
                </span>
              </div>
              <PWAInstallButton label={L('تثبيت التطبيق', 'Install App')} />
              <button
                type="button"
                onClick={handleToggleAudio}
                className="cursor-pointer rounded-lg border border-slate-600/70 bg-[#0b161c]/88 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800"
              >
                {profile.audioMuted ? L('صوت: مكتوم', 'SFX Off') : L('صوت: مفعّل', 'SFX On')}
              </button>
              <button
                type="button"
                onClick={handleToggleLang}
                className="cursor-pointer rounded-lg border border-slate-600/70 bg-[#0b161c]/88 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800"
              >
                {lang.toUpperCase()}
              </button>
              <button
                type="button"
                onClick={() => setPanel('progression')}
                className="cursor-pointer rounded-lg border border-violet-400/50 bg-[#0b161c]/88 px-3 py-2 text-xs font-bold text-violet-200 hover:bg-slate-800"
              >
                {L('المغامرات والمهارات', 'Adventures & Skills')}
              </button>
              <button
                type="button"
                onClick={() => setPanel('rankings')}
                className="cursor-pointer rounded-lg border border-amber-400/50 bg-[#0b161c]/88 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-slate-800"
              >
                {L('المركز العالمي والغرف', 'Global Hub')}
              </button>
              <button
                type="button"
                onClick={() => setPanel('home')}
                className="cursor-pointer rounded-lg border border-teal-400/50 bg-[#0b161c]/88 px-3 py-2 text-xs font-bold text-teal-200 hover:bg-slate-800"
              >
                {L('منزلي وغرفتي', 'My Home')}
              </button>
              <button
                type="button"
                onClick={() => setPanel('studio')}
                className="cursor-pointer rounded-lg border border-slate-600/70 bg-[#0b161c]/88 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800"
              >
                {L('الشخصية والمعدات', 'Customize')}
              </button>
              <button
                type="button"
                onClick={() => setPanel('settings')}
                className="cursor-pointer rounded-lg border border-slate-600/70 bg-[#0b161c]/88 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800"
              >
                {L('الإعدادات', 'Settings')}
              </button>
            </div>
          </div>

          {/* Left/Right Slim Control Wings leaving Hero Pedestal visible! */}
          <div className="flex flex-1 items-center justify-between gap-4 py-3">
            {/* Map & Squad Panel */}
            <div className="pointer-events-auto hidden w-[260px] flex-col gap-3 rounded-xl border border-teal-300/25 bg-[#0b161c]/88 p-4 shadow-xl md:flex">
              <div className="text-xs font-bold text-slate-200">
                {L('اختيار الخريطة', 'Select Map')}
              </div>
              <div className="flex flex-col gap-2">
                {MAP_DEFS.map((mp) => (
                  <button
                    key={mp.id}
                    type="button"
                    onClick={() => handleMapSelect(mp.id)}
                    className={`cursor-pointer rounded-lg border p-2.5 text-start transition ${
                      selectedMap === mp.id
                        ? 'border-teal-400 bg-teal-500/20 text-slate-50'
                        : 'border-slate-700/70 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{L(mp.nameAr, mp.nameEn)}</span>
                      <span className="text-[10px] text-teal-300">{L(mp.biomeTagAr, mp.biomeTagEn)}</span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-400">{L(mp.descAr, mp.descEn)}</div>
                  </button>
                ))}
              </div>

              <div className="border-t border-slate-700/60 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">
                    {activeRoom ? L('غرفة مباشرة نشطة', 'Active Live Room') : L('اللعب الجماعي والغرف', 'Multiplayer Rooms')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPanel('rankings')}
                    className="cursor-pointer text-[10px] font-bold text-teal-300 hover:underline"
                  >
                    {L('فتح الغرف', 'Open Hub')}
                  </button>
                </div>
                <div className="mt-1.5 flex items-center justify-between rounded bg-slate-900/80 px-2.5 py-2">
                  <span className="font-mono-num text-sm font-bold text-amber-300">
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
                    className="cursor-pointer rounded bg-slate-700 px-2 py-1 text-[10px] font-semibold text-slate-100 hover:bg-teal-600"
                  >
                    {copiedInvite ? L('تم النسخ', 'Copied') : L('نسخ', 'Copy')}
                  </button>
                </div>
                <p className="mt-1.5 text-[10px] leading-relaxed text-sky-200/85">
                  {L(
                    'انضم لغرف مباشرة مع أصدقائك أو شارك الرمز للتدريب والمنافسة المعرفية الجماعية.',
                    'Join live rooms with friends or share your invite code for team knowledge matches.',
                  )}
                </p>
              </div>
            </div>

            {/* Bottom-right Launch Dock */}
            <div className="pointer-events-auto ms-auto w-full max-w-[300px] rounded-xl border border-teal-300/25 bg-[#0b161c]/90 p-4 shadow-2xl">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200">{L('نمط المباراة', 'Match Mode')}</span>
                <span className="text-[11px] text-teal-300 md:hidden">{selectedMap === 'island' ? L('أرخبيل الأفق', 'Archipelago') : L('مدينة رتقاء', 'Metropolis')}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {modes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMode(m.id)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-2 text-start transition ${
                      selectedMode === m.id
                        ? 'border-teal-400 bg-teal-500/20 text-slate-50'
                        : 'border-slate-700/70 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-xs font-bold">{L(m.ar, m.en)}</div>
                    <div className="text-[10px] text-slate-400">{L(m.descAr, m.descEn)}</div>
                  </button>
                ))}
              </div>
              <div className="mt-2 flex gap-1.5 md:hidden">
                {MAP_DEFS.map((mp) => (
                  <button
                    key={mp.id}
                    type="button"
                    onClick={() => handleMapSelect(mp.id)}
                    className={`flex-1 rounded py-1.5 text-[10px] font-bold ${
                      selectedMap === mp.id ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {L(mp.nameAr, mp.nameEn)}
                  </button>
                ))}
              </div>
              <button
                type="button"
                data-start="true"
                onClick={() => startMatch(selectedMode, selectedMap)}
                className="mt-3 w-full cursor-pointer rounded-lg bg-teal-500 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-teal-400 active:bg-teal-300"
              >
                {selectedMode === 'explore'
                  ? L('ابدأ الاستكشاف الحر', 'Start Free Explore')
                  : L('انطلق بالمركبة الجوية', 'Board Rtiqa Skyship')}
              </button>
              {selectedMode === 'explore' ? (
                <button
                  type="button"
                  disabled={!wsConnected}
                  onClick={() => {
                    onlineClient.joinQuickExplore(selectedMap, profile.appearance.jacketColor);
                  }}
                  className="mt-2 w-full cursor-pointer rounded-lg border border-emerald-400/50 bg-slate-900/75 py-2 text-xs font-extrabold text-emerald-200 transition hover:bg-slate-800 disabled:opacity-40"
                >
                  {L('دخول عالم الاستكشاف المشترك (أونلاين)', 'Join Shared Live World (Online)')}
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
                  className={`mt-2 w-full cursor-pointer rounded-lg border py-2 text-xs font-extrabold transition disabled:opacity-40 ${
                    matchmakingQueued
                      ? 'border-amber-300 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                      : 'border-amber-400/50 bg-slate-900/70 text-amber-200 hover:bg-slate-800'
                  }`}
                >
                  {matchmakingQueued
                    ? L(`جاري المطابقة العالمية (${matchmakingQueueSize}) · إلغاء`, `Searching Global (${matchmakingQueueSize}) · Cancel`)
                    : L('مطابقة عالمية موثوقة بالخادم', 'Global Server-Authoritative Match')}
                </button>
              )}
              <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                <span>{L('اسحب الشاشة لتدوير الشخصية', 'Drag to rotate explorer')}</span>
                <button
                  type="button"
                  onClick={handleRequestFullscreen}
                  className="cursor-pointer font-semibold text-sky-300 hover:underline"
                >
                  {L('ملء الشاشة', 'Fullscreen')}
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
          <div className="pointer-events-none absolute top-3 right-3 left-3 z-10 flex items-start justify-between gap-3">
            <div className="pointer-events-auto flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-teal-300/25 bg-[#0b161c]/90 px-3 py-2 text-xs shadow-lg">
                <span className="font-extrabold text-teal-300">
                  {snapshot.mapId === 'island' ? L('أرخبيل الأفق', 'Archipelago') : L('رتقاء', 'Rtiqa')}
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-mono-num text-slate-100">
                  {L(`الأحياء ${snapshot.aliveCount}`, `Alive ${snapshot.aliveCount}`)} ({snapshot.aliveTeams}{' '}
                  {L('فرق', 'Teams')})
                </span>
                {snapshot.mode !== 'explore' && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className={`font-mono-num ${snapshot.zone.shrinking ? 'font-bold text-amber-300' : 'text-slate-300'}`}>
                      {snapshot.zone.shrinking
                        ? L(`تقلص ${formatTimer(snapshot.zone.phaseTimer)}`, `Shrink ${formatTimer(snapshot.zone.phaseTimer)}`)
                        : L(`النطاق ${formatTimer(snapshot.zone.phaseTimer)}`, `Zone ${formatTimer(snapshot.zone.phaseTimer)}`)}
                    </span>
                  </>
                )}
                <span className="text-slate-600">·</span>
                <span className="text-sky-200">{weatherLabel(snapshot.weather)}</span>
                <span className="text-slate-600">·</span>
                <span className="font-mono-num text-amber-300">{snapshot.coinsInMatch}</span>
                {snapshot.xpMultiplier > 1 && (
                  <span className="font-mono-num font-bold text-emerald-300">×{snapshot.xpMultiplier}</span>
                )}
              </div>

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

            <div className="pointer-events-auto flex flex-col items-end gap-2">
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                {activeRoom && (
                  <div className="rounded border border-emerald-400/50 bg-emerald-950/70 px-2 py-1 text-[10px] font-bold text-emerald-200 font-mono-num">
                    {activeRoom.code} · {activeRoom.playerCount}/{activeRoom.maxPlayers}
                  </div>
                )}
                {activeRoom && (
                  <button
                    type="button"
                    onClick={() => setCommsOpen((o) => !o)}
                    className="cursor-pointer rounded border border-sky-400/50 bg-[#0b161c]/90 px-2.5 py-1.5 text-xs font-bold text-sky-200 hover:bg-slate-800"
                  >
                    {L('تواصل آمن', 'Comms')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPanel('progression')}
                  className="cursor-pointer rounded border border-violet-400/50 bg-[#0b161c]/90 px-2.5 py-1.5 text-xs font-bold text-violet-200 hover:bg-slate-800"
                  title={L('المهارات والمغامرات والروبوت رافق', 'Skills, Stories & Robot Rafeq')}
                >
                  {L('المغامرات', 'Quests')}
                </button>
                <button
                  type="button"
                  onClick={() => setPanel('home')}
                  className="cursor-pointer rounded border border-teal-400/50 bg-[#0b161c]/90 px-2.5 py-1.5 text-xs font-bold text-teal-200 hover:bg-slate-800"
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
                  className="cursor-pointer rounded border border-amber-400/40 bg-[#0b161c]/90 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-slate-800"
                  title={L('إشارة فريق (F)', 'Team Ping (F)')}
                >
                  {L('إشارة (F)', 'Ping (F)')}
                </button>
                <button
                  type="button"
                  onClick={handleToggleAudio}
                  className="cursor-pointer rounded border border-slate-600/60 bg-[#0b161c]/90 px-2 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800"
                >
                  {profile.audioMuted ? '🔇' : '🔊'}
                </button>
                <button
                  type="button"
                  onClick={() => setPanel('settings')}
                  className="cursor-pointer rounded border border-slate-600/60 bg-[#0b161c]/90 px-2.5 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800"
                >
                  {L('إعدادات', 'Settings')}
                </button>
                <button
                  type="button"
                  onClick={returnToLobby}
                  className="cursor-pointer rounded border border-slate-600/60 bg-[#0b161c]/90 px-2.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-950/60"
                >
                  {L('خروج', 'Lobby')}
                </button>
              </div>
              <MiniMap snapshot={snapshot} arabic={arabic} onOpenFullMap={() => setPanel('map')} />
            </div>
          </div>

          {/* Crisp Top Compass Bar */}
          <div className="pointer-events-none absolute top-3 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-1 lg:flex">
            <div className="flex items-center gap-3 rounded-lg border border-teal-300/25 bg-[#0b161c]/88 px-4 py-1 text-[11px] font-mono-num shadow">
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
              <div className="flex items-center gap-2 rounded-md border border-amber-400/35 bg-[#0b161c]/88 px-3 py-1 text-[10px] shadow">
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

          {/* Floating Combat Callout Toast (Resonance Counter / Perfect Deflect) */}
          {snapshot.combatCallout && (
            <div className="pointer-events-none absolute top-[22%] left-1/2 z-20 -translate-x-1/2">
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

          {/* Event Ticker */}
          <div className="pointer-events-none absolute top-28 right-44 left-3 z-10 flex max-w-[380px] flex-col gap-1">
            {snapshot.events.slice(0, 2).map((ev) => (
              <div
                key={ev.id}
                className={`rounded border px-2.5 py-1 text-[11px] font-medium shadow ${
                  ev.kind === 'treasure'
                    ? 'border-amber-400/50 bg-[#1a1608]/90 text-amber-200'
                    : ev.kind === 'recall'
                      ? 'border-emerald-400/50 bg-[#061f16]/90 text-emerald-200'
                      : ev.kind === 'zone'
                        ? 'border-teal-400/50 bg-[#071f1d]/90 text-teal-200'
                        : 'border-slate-600/50 bg-[#0b161c]/88 text-slate-200'
                }`}
              >
                {L(ev.textAr, ev.textEn)}
              </div>
            ))}
          </div>

          {/* Bottom HUD Dock: Analog Virtual Joystick, Abilities, Science Controls & Mobile Action Cluster */}
          <div className="pointer-events-none absolute right-2 bottom-2 left-2 z-10 flex items-end justify-between gap-2 sm:right-3 sm:bottom-3 sm:left-3">
            {/* Multi-Touch Analog Virtual Joystick */}
            <div className="flex flex-col items-start gap-1.5">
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
              <VirtualJoystick
                scale={profile.touchScale}
                opacity={profile.touchOpacity}
                onChange={handleJoystickChange}
              />
            </div>

            {/* Center Real-Time Scientific Ability Hotbar + Focus/Shield Bars */}
            <div className="pointer-events-auto mx-auto flex flex-col items-center gap-2 rounded-xl border border-teal-300/25 bg-[#0b161c]/92 px-3 py-2 shadow-xl [@media(max-height:520px)]:gap-1 [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1.5">
              {/* Shield & Focus Bars */}
              <div className="w-full min-w-[260px] space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono-num">
                  <span className="font-semibold text-sky-300">
                    {L('الدرع', 'Shield')} {Math.round(snapshot.player.shield)}/{snapshot.player.maxShield}
                  </span>
                  <span className="font-semibold text-slate-300">
                    {bpDef ? L(bpDef.nameAr, bpDef.nameEn) : ''}
                    {snapshot.player.swimming ? ` · ${L('سباحة', 'Swim')}` : ''}
                    {snapshot.player.crouching ? ` · ${L('انحناء', 'Crouch')}` : ''}
                    {worldRef.current?.isPlayerClimbing() ? ` · ${L('تسلق', 'Climb')}` : ''}
                  </span>
                  <span className="font-semibold text-teal-300">
                    {L('تركيز', 'Focus')} {Math.round(snapshot.player.focus)}/{snapshot.player.maxFocus}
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

              {/* 4 Real-Time Scientific Ability Slots (1–4) */}
              <div className="flex flex-wrap items-center justify-center gap-1.5">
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
                        onlineClient.castServerAbility(ab.slot);
                      }}
                      className={`relative cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                        ready ? ab.color + ' hover:brightness-125' : 'border-slate-700 bg-slate-900 text-slate-500'
                      }`}
                    >
                      <span className="font-mono-num me-1 opacity-75">[{ab.key}]</span>
                      {L(ab.ar, ab.en)}
                      {!ready && <span className="font-mono-num ms-1 text-amber-300">{cd.toFixed(1)}s</span>}
                    </button>
                  );
                })}
                {/* Active Discipline Resonance Switcher (Q) */}
                <button
                  type="button"
                  onClick={() => worldRef.current?.cycleResonance()}
                  className="cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition hover:brightness-125"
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
                  className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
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

                {/* Eureka Pulse / Innovation Gauge (R) */}
                <button
                  type="button"
                  disabled={snapshot.innovationGauge < 100}
                  onClick={() => worldRef.current?.triggerEurekaPulse()}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-extrabold transition font-mono-num ${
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
                  className="cursor-pointer rounded border border-sky-400/40 bg-slate-800 px-2 py-1.5 text-[10px] font-bold text-sky-200 hover:bg-slate-700 disabled:opacity-40 font-mono-num"
                  title={L('استخدام خلية درع', 'Use Shield Cell')}
                >
                  🛡×{snapshot.player.shieldCells}
                </button>
                <button
                  type="button"
                  onClick={() => setPanel('inventory')}
                  className="cursor-pointer rounded bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 hover:bg-slate-700"
                >
                  {L(`الحقيبة (${snapshot.player.tools.length})`, `Bag (${snapshot.player.tools.length})`)}
                </button>
                {(snapshot.nearbyVehicleId || snapshot.player.inVehicleId) && (
                  <button
                    type="button"
                    onClick={() => {
                      worldRef.current?.toggleVehicle();
                      refreshSnap();
                    }}
                    className="cursor-pointer rounded bg-sky-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-sky-500"
                  >
                    {snapshot.player.inVehicleId
                      ? L('ترجل (V)', 'Exit (V)')
                      : snapshot.nearbyVehicleId === 'sky-train'
                        ? L('ركوب القطار (V)', 'Board Train (V)')
                        : L('قيادة (V)', 'Drive (V)')}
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
            <div className="pointer-events-auto flex flex-col items-end gap-1.5">
              {(snapshot.player.carryingTeammateId || snapshot.nearbyInteract?.kind === 'rescue') && (
                <button
                  type="button"
                  onClick={() => worldRef.current?.toggleCarry()}
                  className="cursor-pointer rounded-lg border border-indigo-300/60 bg-indigo-600/90 px-3.5 py-2 text-xs font-bold text-white shadow hover:bg-indigo-500"
                >
                  {snapshot.player.carryingTeammateId
                    ? L('إنزال الزميل (G)', 'Drop Teammate (G)')
                    : L('حمل الزميل (G)', 'Carry Teammate (G)')}
                </button>
              )}
              {snapshot.nearbyInteract && (
                <button
                  type="button"
                  onClick={() => worldRef.current?.triggerContextInteract()}
                  className={`cursor-pointer rounded-lg border px-4 py-2.5 text-xs font-extrabold shadow-lg sm:text-sm ${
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
                className="hidden origin-bottom-right gap-1.5 max-lg:flex [@media(max-height:540px)]:flex [@media(pointer:coarse)]:flex"
                style={{ transform: `scale(${profile.touchScale})`, opacity: profile.touchOpacity }}
              >
                <button
                  type="button"
                  onPointerDown={() => setTouch('crouch', !touchPadRef.current.crouch)}
                  className="rounded border border-slate-600 bg-[#0b161c]/90 px-2.5 py-2 text-xs font-semibold text-slate-100"
                >
                  {L('انحناء', 'Crouch')}
                </button>
                <button
                  type="button"
                  onPointerDown={() => setTouch('sprint', true)}
                  onPointerUp={() => setTouch('sprint', false)}
                  onPointerCancel={() => setTouch('sprint', false)}
                  className="rounded border border-slate-600 bg-[#0b161c]/90 px-2.5 py-2 text-xs font-semibold text-slate-100"
                >
                  {L('جري', 'Run')}
                </button>
                <button
                  type="button"
                  onPointerDown={() => setTouch('jump', true)}
                  onPointerUp={() => setTouch('jump', false)}
                  onPointerCancel={() => setTouch('jump', false)}
                  className="rounded border border-slate-600 bg-[#0b161c]/90 px-2.5 py-2 text-xs font-semibold text-slate-100"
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

            <div className="mt-6 flex gap-2.5">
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
          cameraSensitivity={profile.cameraSensitivity}
          arabic={arabic}
          onDifficultyChange={(d: DifficultyLevel) => persistProfile((prev) => ({ ...prev, difficulty: d }))}
          onGraphicsChange={handleGraphicsChange}
          onTimeModeChange={handleTimeModeChange}
          onWeatherModeChange={handleWeatherModeChange}
          onToggleAudio={handleToggleAudio}
          onTouchScaleChange={(s) => persistProfile((prev) => ({ ...prev, touchScale: s }))}
          onTouchOpacityChange={(o) => persistProfile((prev) => ({ ...prev, touchOpacity: o }))}
          onCameraSensitivityChange={(c) => {
            persistProfile((prev) => ({ ...prev, cameraSensitivity: c }));
            worldRef.current?.setCameraSensitivity(c);
          }}
          onRequestFullscreen={handleRequestFullscreen}
          onToggleLang={handleToggleLang}
          onClose={() => setPanel('none')}
        />
      )}
    </div>
  );
}

import {
  BUDDY_SKIN_OPTIONS,
  BuddySkinId,
  DEFAULT_APPEARANCE,
  ExplorerAppearance,
  HOME_FURNITURE_CATALOG,
  HomeThemeId,
  OwnedItem,
  PARACHUTE_SKIN_OPTIONS,
  ParachuteSkinId,
  SHOE_OPTIONS,
  ShoeStyleId,
} from './catalog';
import { DifficultyLevel } from './challenges';
import {
  createDefaultRobotState,
  MYSTERY_ZONES,
  ROBOT_MODULES,
  ROBOT_OPPONENTS,
  RobotState,
  runRobotChallenge,
  SKILL_TREE,
  STORY_ADVENTURES,
  StoryProgressEntry,
  trainRobot,
  VEHICLE_SKINS,
} from './progressionSystems';
import {
  createDefaultRobotTraining,
  evaluateLabPrototype,
  GRAND_EXPEDITIONS,
  LAB_BLUEPRINTS,
  RobotBehaviorId,
  RobotPolicy,
  RobotTrainingProfile,
  simulateAutonomousRobotRun,
} from './advancedAiSystems';
import {
  createDefaultDisciplineMastery,
  DisciplineMasteryMap,
  recordAssistedUse,
  ScientificDiscipline,
} from './scientificCombatEngine';
import { LearnerTier, LearningStageId, recordLearningStage } from './smartLearningEngine';
import {
  completeKnowledgeNode,
  KnowledgeProgressMap,
} from './knowledgeTreeEngine';
import {
  craftCustomToolSpec,
  CustomToolSpec,
} from './combatEnvironmentAndSynergy';
import {
  diagnoseCombatOutcome,
  LossDiagnosisReport,
  updateWeaknessStats,
  WeaknessStatsMap,
} from './dynamicAdventuresAndTutor';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra' | 'auto';
export type TimeMode = 'auto' | 'dawn' | 'noon' | 'sunset' | 'night';

export interface PlayerHomeState {
  theme: HomeThemeId;
  unlockedFurniture: string[];
  placedFurniture: string[];
  earnedTrophies: string[];
  discoveredRelics: string[];
  completedQuests: string[];
  unlockedShoes: ShoeStyleId[];
  unlockedParachutes: ParachuteSkinId[];
  unlockedBuddies: BuddySkinId[];
}

export interface PlayerProfile {
  version: number;
  practiceXp: number;
  level: number;
  coins: number;
  gems: number;
  matchesPlayed: number;
  wins: number;
  duelsWon: number;
  rescues: number;
  gearCaptured: number;
  badges: string[];
  appearance: ExplorerAppearance;
  difficulty: DifficultyLevel;
  ageBracket: 'child' | 'teen' | 'adult';
  homeState: PlayerHomeState;
  unlockedSkills: string[];
  storyProgress: Record<string, StoryProgressEntry>;
  discoveredMysteries: string[];
  robotState: RobotState;
  robotTraining: RobotTrainingProfile;
  craftedInventions: string[];
  expeditionTools: string[];
  expeditionProgress: Record<string, number>;
  solvedScenarios: string[];
  unlockedVehicleSkins: string[];
  activeVehicleSkin: string;
  learnerTier: LearnerTier;
  disciplineMastery: DisciplineMasteryMap;
  arabic: boolean;
  graphics: GraphicsQuality;
  timeMode: TimeMode;
  weatherMode: 'auto' | 'clear' | 'rain' | 'breeze' | 'fog';
  audioMuted: boolean;
  audioMaster?: number;
  audioSfx?: number;
  audioMusic?: number;
  audioTutorVoice?: number;
  touchScale: number;
  touchOpacity: number;
  touchHandedness: 'right' | 'left';
  touchActionOffsetX: number;
  touchActionOffsetY: number;
  aimAssistStrength: number;
  cameraSensitivity: number;
  knowledgeNodes: KnowledgeProgressMap;
  customTools: CustomToolSpec[];
  activeCustomToolId: string | null;
  weaknessStats: WeaknessStatsMap;
  lastLossDiagnosis: LossDiagnosisReport | null;
  rareTools: string[];
}

const PROFILE_KEY_V3 = 'rtiqa-world.profile.v3';
const PROFILE_KEY_V2 = 'rtiqa-world.profile.v2';
const MAX_BYTES = 40960;
const encoder = new TextEncoder();

export function computeLevel(xp: number): { level: number; into: number; next: number } {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(Math.sqrt(safeXp / 120)) + 1;
  const currentFloor = Math.pow(level - 1, 2) * 120;
  const nextFloor = Math.pow(level, 2) * 120;
  return { level, into: safeXp - currentFloor, next: nextFloor - currentFloor };
}

export function createDefaultHomeState(): PlayerHomeState {
  return {
    theme: 'oasis-study',
    unlockedFurniture: ['study-desk'],
    placedFurniture: ['study-desk'],
    earnedTrophies: [],
    discoveredRelics: [],
    completedQuests: [],
    unlockedShoes: ['sneakers'],
    unlockedParachutes: ['rtiqa-teal'],
    unlockedBuddies: ['orb-classic'],
  };
}

export function createDefaultProfile(): PlayerProfile {
  return {
    version: 3,
    practiceXp: 0,
    level: 1,
    coins: 160,
    gems: 10,
    matchesPlayed: 0,
    wins: 0,
    duelsWon: 0,
    rescues: 0,
    gearCaptured: 0,
    badges: [],
    appearance: { ...DEFAULT_APPEARANCE },
    difficulty: 'scholar',
    ageBracket: 'child',
    homeState: createDefaultHomeState(),
    unlockedSkills: [],
    storyProgress: {},
    discoveredMysteries: [],
    robotState: createDefaultRobotState(),
    robotTraining: createDefaultRobotTraining(),
    craftedInventions: [],
    expeditionTools: [],
    expeditionProgress: {},
    solvedScenarios: [],
    unlockedVehicleSkins: ['veh-rtiqa-teal'],
    activeVehicleSkin: 'veh-rtiqa-teal',
    learnerTier: 'school',
    disciplineMastery: createDefaultDisciplineMastery(),
    arabic: true,
    graphics: 'medium',
    timeMode: 'auto',
    weatherMode: 'auto',
    audioMuted: false,
    audioMaster: 0.8,
    audioSfx: 0.85,
    audioMusic: 0.55,
    audioTutorVoice: 0.9,
    touchScale: 1.0,
    touchOpacity: 0.85,
    touchHandedness: 'right',
    touchActionOffsetX: 0,
    touchActionOffsetY: 0,
    aimAssistStrength: 0.55,
    cameraSensitivity: 1.0,
    knowledgeNodes: {},
    customTools: [],
    activeCustomToolId: null,
    weaknessStats: {},
    lastLossDiagnosis: null,
    rareTools: [],
  };
}

export function parseProfilePayload(raw: string | null): PlayerProfile {
  if (!raw || encoder.encode(raw).length > MAX_BYTES) return createDefaultProfile();
  try {
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    if (!parsed || typeof parsed !== 'object' || (parsed.version !== 2 && parsed.version !== 3)) {
      return createDefaultProfile();
    }
    const base = createDefaultProfile();
    const xp =
      typeof parsed.practiceXp === 'number' && Number.isFinite(parsed.practiceXp)
        ? Math.max(0, Math.floor(parsed.practiceXp))
        : 0;
    const appearance: ExplorerAppearance = {
      skinColor: typeof parsed.appearance?.skinColor === 'string' ? parsed.appearance.skinColor : base.appearance.skinColor,
      hairColor: typeof parsed.appearance?.hairColor === 'string' ? parsed.appearance.hairColor : base.appearance.hairColor,
      jacketColor: typeof parsed.appearance?.jacketColor === 'string' ? parsed.appearance.jacketColor : base.appearance.jacketColor,
      pantsColor: typeof parsed.appearance?.pantsColor === 'string' ? parsed.appearance.pantsColor : base.appearance.pantsColor,
      headwear: parsed.appearance?.headwear ?? base.appearance.headwear,
      eyewear: parsed.appearance?.eyewear ?? base.appearance.eyewear,
      outfitStyle: parsed.appearance?.outfitStyle ?? base.appearance.outfitStyle,
      shoeStyle: parsed.appearance?.shoeStyle ?? base.appearance.shoeStyle,
      shoeColor: typeof parsed.appearance?.shoeColor === 'string' ? parsed.appearance.shoeColor : base.appearance.shoeColor,
      parachuteSkin: parsed.appearance?.parachuteSkin ?? base.appearance.parachuteSkin,
      buddySkin: parsed.appearance?.buddySkin ?? base.appearance.buddySkin,
    };

    const rawHome = parsed.homeState;
    const defHome = createDefaultHomeState();
    const homeState: PlayerHomeState = {
      theme:
        rawHome?.theme === 'sky-observatory' || rawHome?.theme === 'heritage-majlis'
          ? rawHome.theme
          : 'oasis-study',
      unlockedFurniture: Array.isArray(rawHome?.unlockedFurniture)
        ? Array.from(new Set(['study-desk', ...rawHome.unlockedFurniture.filter((s): s is string => typeof s === 'string')]))
        : defHome.unlockedFurniture,
      placedFurniture: Array.isArray(rawHome?.placedFurniture)
        ? rawHome.placedFurniture.filter((s): s is string => typeof s === 'string').slice(0, 16)
        : defHome.placedFurniture,
      earnedTrophies: Array.isArray(rawHome?.earnedTrophies)
        ? Array.from(new Set(rawHome.earnedTrophies.filter((s): s is string => typeof s === 'string'))).slice(0, 24)
        : [],
      discoveredRelics: Array.isArray(rawHome?.discoveredRelics)
        ? Array.from(new Set(rawHome.discoveredRelics.filter((s): s is string => typeof s === 'string'))).slice(0, 24)
        : [],
      completedQuests: Array.isArray(rawHome?.completedQuests)
        ? Array.from(new Set(rawHome.completedQuests.filter((s): s is string => typeof s === 'string'))).slice(0, 32)
        : [],
      unlockedShoes: Array.isArray(rawHome?.unlockedShoes)
        ? Array.from(new Set(['sneakers', ...rawHome.unlockedShoes])) as ShoeStyleId[]
        : defHome.unlockedShoes,
      unlockedParachutes: Array.isArray(rawHome?.unlockedParachutes)
        ? Array.from(new Set(['rtiqa-teal', ...rawHome.unlockedParachutes])) as ParachuteSkinId[]
        : defHome.unlockedParachutes,
      unlockedBuddies: Array.isArray(rawHome?.unlockedBuddies)
        ? Array.from(new Set(['orb-classic', ...rawHome.unlockedBuddies])) as BuddySkinId[]
        : defHome.unlockedBuddies,
    };

    const difficulty: DifficultyLevel =
      parsed.difficulty === 'explorer' || parsed.difficulty === 'master' ? parsed.difficulty : 'scholar';
    const ageBracket: 'child' | 'teen' | 'adult' =
      parsed.ageBracket === 'teen' || parsed.ageBracket === 'adult' ? parsed.ageBracket : 'child';

    return {
      version: 3,
      practiceXp: xp,
      level: computeLevel(xp).level,
      coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins)) : base.coins,
      gems: typeof parsed.gems === 'number' && Number.isFinite(parsed.gems) ? Math.max(0, Math.floor(parsed.gems)) : base.gems,
      matchesPlayed: typeof parsed.matchesPlayed === 'number' ? Math.max(0, Math.floor(parsed.matchesPlayed)) : 0,
      wins: typeof parsed.wins === 'number' ? Math.max(0, Math.floor(parsed.wins)) : 0,
      duelsWon: typeof parsed.duelsWon === 'number' ? Math.max(0, Math.floor(parsed.duelsWon)) : 0,
      rescues: typeof parsed.rescues === 'number' ? Math.max(0, Math.floor(parsed.rescues)) : 0,
      gearCaptured: typeof parsed.gearCaptured === 'number' ? Math.max(0, Math.floor(parsed.gearCaptured)) : 0,
      badges: Array.isArray(parsed.badges) ? parsed.badges.filter((b): b is string => typeof b === 'string').slice(0, 32) : [],
      appearance,
      difficulty,
      ageBracket,
      homeState,
      unlockedSkills: Array.isArray(parsed.unlockedSkills)
        ? Array.from(new Set(parsed.unlockedSkills.filter((s): s is string => typeof s === 'string'))).slice(0, 24)
        : [],
      storyProgress:
        parsed.storyProgress && typeof parsed.storyProgress === 'object'
          ? (parsed.storyProgress as Record<string, StoryProgressEntry>)
          : {},
      discoveredMysteries: Array.isArray(parsed.discoveredMysteries)
        ? Array.from(new Set(parsed.discoveredMysteries.filter((s): s is string => typeof s === 'string'))).slice(0, 24)
        : [],
      robotState:
        parsed.robotState && typeof parsed.robotState === 'object'
          ? {
              ...createDefaultRobotState(),
              ...parsed.robotState,
              energy:
                typeof parsed.robotState.energy === 'number'
                  ? Math.max(0, Math.min(100, Math.floor(parsed.robotState.energy)))
                  : 100,
              unlockedModules: Array.isArray(parsed.robotState.unlockedModules)
                ? Array.from(new Set(['core-basic', ...parsed.robotState.unlockedModules.filter((s): s is string => typeof s === 'string')]))
                : ['core-basic'],
            }
          : createDefaultRobotState(),
      robotTraining:
        parsed.robotTraining && typeof parsed.robotTraining === 'object'
          ? {
              ...createDefaultRobotTraining(),
              ...parsed.robotTraining,
              policy: {
                ...createDefaultRobotTraining().policy,
                ...(parsed.robotTraining.policy ?? {}),
              },
            }
          : createDefaultRobotTraining(),
      craftedInventions: Array.isArray(parsed.craftedInventions)
        ? Array.from(new Set(parsed.craftedInventions.filter((s): s is string => typeof s === 'string'))).slice(0, 32)
        : [],
      expeditionTools: Array.isArray(parsed.expeditionTools)
        ? Array.from(new Set(parsed.expeditionTools.filter((s): s is string => typeof s === 'string'))).slice(0, 32)
        : [],
      expeditionProgress:
        parsed.expeditionProgress && typeof parsed.expeditionProgress === 'object'
          ? (parsed.expeditionProgress as Record<string, number>)
          : {},
      solvedScenarios: Array.isArray(parsed.solvedScenarios)
        ? Array.from(new Set(parsed.solvedScenarios.filter((s): s is string => typeof s === 'string'))).slice(0, 32)
        : [],
      unlockedVehicleSkins: Array.isArray(parsed.unlockedVehicleSkins)
        ? Array.from(new Set(['veh-rtiqa-teal', ...parsed.unlockedVehicleSkins.filter((s): s is string => typeof s === 'string')]))
        : ['veh-rtiqa-teal'],
      activeVehicleSkin:
        typeof parsed.activeVehicleSkin === 'string' && VEHICLE_SKINS.some((v) => v.id === parsed.activeVehicleSkin)
          ? parsed.activeVehicleSkin
          : 'veh-rtiqa-teal',
      learnerTier:
        parsed.learnerTier === 'kids' ||
        parsed.learnerTier === 'beginner' ||
        parsed.learnerTier === 'school' ||
        parsed.learnerTier === 'university' ||
        parsed.learnerTier === 'advanced'
          ? parsed.learnerTier
          : 'school',
      disciplineMastery: {
        ...createDefaultDisciplineMastery(),
        ...(parsed.disciplineMastery && typeof parsed.disciplineMastery === 'object' ? parsed.disciplineMastery : {}),
      },
      arabic: typeof parsed.arabic === 'boolean' ? parsed.arabic : true,
      graphics:
        parsed.graphics === 'low' ||
        parsed.graphics === 'high' ||
        parsed.graphics === 'ultra' ||
        parsed.graphics === 'auto'
          ? parsed.graphics
          : 'medium',
      timeMode:
        parsed.timeMode === 'dawn' ||
        parsed.timeMode === 'noon' ||
        parsed.timeMode === 'sunset' ||
        parsed.timeMode === 'night'
          ? parsed.timeMode
          : 'auto',
      weatherMode:
        parsed.weatherMode === 'clear' ||
        parsed.weatherMode === 'rain' ||
        parsed.weatherMode === 'breeze' ||
        parsed.weatherMode === 'fog'
          ? parsed.weatherMode
          : 'auto',
      audioMuted: typeof parsed.audioMuted === 'boolean' ? parsed.audioMuted : false,
      audioMaster:
        typeof parsed.audioMaster === 'number' && Number.isFinite(parsed.audioMaster)
          ? Math.max(0, Math.min(1, parsed.audioMaster))
          : 0.8,
      audioSfx:
        typeof parsed.audioSfx === 'number' && Number.isFinite(parsed.audioSfx)
          ? Math.max(0, Math.min(1, parsed.audioSfx))
          : 0.85,
      audioMusic:
        typeof parsed.audioMusic === 'number' && Number.isFinite(parsed.audioMusic)
          ? Math.max(0, Math.min(1, parsed.audioMusic))
          : 0.55,
      audioTutorVoice:
        typeof parsed.audioTutorVoice === 'number' && Number.isFinite(parsed.audioTutorVoice)
          ? Math.max(0, Math.min(1, parsed.audioTutorVoice))
          : 0.9,
      touchScale:
        typeof parsed.touchScale === 'number' && Number.isFinite(parsed.touchScale)
          ? Math.max(0.7, Math.min(1.4, parsed.touchScale))
          : 1.0,
      touchOpacity:
        typeof parsed.touchOpacity === 'number' && Number.isFinite(parsed.touchOpacity)
          ? Math.max(0.4, Math.min(1.0, parsed.touchOpacity))
          : 0.85,
      touchHandedness: parsed.touchHandedness === 'left' ? 'left' : 'right',
      touchActionOffsetX:
        typeof parsed.touchActionOffsetX === 'number' && Number.isFinite(parsed.touchActionOffsetX)
          ? Math.max(-40, Math.min(40, Math.round(parsed.touchActionOffsetX)))
          : 0,
      touchActionOffsetY:
        typeof parsed.touchActionOffsetY === 'number' && Number.isFinite(parsed.touchActionOffsetY)
          ? Math.max(-20, Math.min(40, Math.round(parsed.touchActionOffsetY)))
          : 0,
      aimAssistStrength:
        typeof parsed.aimAssistStrength === 'number' && Number.isFinite(parsed.aimAssistStrength)
          ? Math.max(0, Math.min(1, parsed.aimAssistStrength))
          : 0.55,
      cameraSensitivity:
        typeof parsed.cameraSensitivity === 'number' && Number.isFinite(parsed.cameraSensitivity)
          ? Math.max(0.5, Math.min(1.8, parsed.cameraSensitivity))
          : 1.0,
      knowledgeNodes:
        parsed.knowledgeNodes && typeof parsed.knowledgeNodes === 'object'
          ? (parsed.knowledgeNodes as KnowledgeProgressMap)
          : {},
      customTools: Array.isArray(parsed.customTools)
        ? (parsed.customTools as CustomToolSpec[]).slice(0, 4)
        : [],
      activeCustomToolId:
        typeof parsed.activeCustomToolId === 'string' ? parsed.activeCustomToolId : null,
      weaknessStats:
        parsed.weaknessStats && typeof parsed.weaknessStats === 'object'
          ? (parsed.weaknessStats as WeaknessStatsMap)
          : {},
      lastLossDiagnosis:
        parsed.lastLossDiagnosis && typeof parsed.lastLossDiagnosis === 'object'
          ? (parsed.lastLossDiagnosis as LossDiagnosisReport)
          : null,
      rareTools: Array.isArray(parsed.rareTools)
        ? Array.from(new Set(parsed.rareTools.filter((s): s is string => typeof s === 'string'))).slice(0, 24)
        : [],
    };
  } catch {
    return createDefaultProfile();
  }
}

export function loadProfile(): PlayerProfile {
  try {
    const rawV3 = window.localStorage.getItem(PROFILE_KEY_V3);
    if (rawV3) return parseProfilePayload(rawV3);
    const rawV2 = window.localStorage.getItem(PROFILE_KEY_V2);
    if (rawV2) return parseProfilePayload(rawV2);
    return createDefaultProfile();
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile): boolean {
  try {
    const serialized = JSON.stringify({ ...profile, version: 3 });
    if (encoder.encode(serialized).length > MAX_BYTES) return false;
    window.localStorage.setItem(PROFILE_KEY_V3, serialized);
    return true;
  } catch {
    return false;
  }
}

export function unlockBadges(profile: PlayerProfile): string[] {
  const earned = new Set(profile.badges);
  if (profile.duelsWon >= 1) earned.add('first-duel');
  if (profile.duelsWon >= 5) earned.add('science-champion');
  if (profile.wins >= 1) earned.add('first-victory');
  if (profile.rescues >= 1) earned.add('team-rescuer');
  if (profile.gearCaptured >= 3) earned.add('gear-collector');
  if (profile.level >= 3) earned.add('rising-scholar');
  if (profile.homeState.discoveredRelics.length >= 3) earned.add('relic-hunter');
  if (profile.homeState.completedQuests.length >= 2) earned.add('world-mentor-ally');
  if (profile.discoveredMysteries.length >= 2) earned.add('mystery-seeker');
  if (profile.robotState.wins >= 1) earned.add('robot-trainer');
  if (Object.values(profile.storyProgress).some((st) => Boolean(st.endingId))) earned.add('story-finisher');
  for (const adv of STORY_ADVENTURES) {
    if (profile.storyProgress[adv.id]?.endingId) earned.add(adv.badgeId);
  }
  if (profile.craftedInventions.length >= 2) earned.add('master-inventor');
  if (profile.robotTraining.arenaWins >= 1) earned.add('arena-strategist');
  if (profile.solvedScenarios.length >= 2) earned.add('ai-trainer');
  if (Object.values(profile.expeditionProgress).some((st) => st >= 2)) earned.add('grand-explorer');
  if ((profile.disciplineMastery.language_logic?.stagesCompleted.length ?? 0) >= 1) earned.add('foundations-reader');
  if (profile.homeState.completedQuests.includes('quest-crystal-cave')) earned.add('crystal-geologist');
  return Array.from(earned);
}

export function computeEarnedTrophies(profile: PlayerProfile): string[] {
  const trophies = new Set(profile.homeState.earnedTrophies);
  if (profile.duelsWon >= 1) trophies.add('trophy-first-duel');
  if (profile.duelsWon >= 5 || profile.level >= 3) trophies.add('trophy-scholar-crown');
  if (profile.wins >= 1) trophies.add('trophy-champion-cup');
  if (profile.homeState.discoveredRelics.length >= 3) trophies.add('trophy-relic-hunter');
  if (profile.rescues >= 1 || profile.homeState.completedQuests.length >= 1) trophies.add('trophy-rescuer-star');
  if ((profile.disciplineMastery.language_logic?.stagesCompleted.length ?? 0) >= 1) {
    trophies.add('trophy-foundations-reader');
  }
  if (
    profile.homeState.completedQuests.includes('quest-crystal-cave') ||
    profile.homeState.discoveredRelics.includes('relic-crystal-quartz')
  ) {
    trophies.add('trophy-crystal-geologist');
  }
  return Array.from(trophies);
}

export function purchaseHomeFurniture(
  profile: PlayerProfile,
  furnitureId: string,
): { ok: boolean; profile: PlayerProfile; reason?: 'not_found' | 'already_owned' | 'insufficient_coins' } {
  const def = HOME_FURNITURE_CATALOG.find((f) => f.id === furnitureId);
  if (!def) return { ok: false, profile, reason: 'not_found' };
  if (profile.homeState.unlockedFurniture.includes(furnitureId)) {
    return { ok: false, profile, reason: 'already_owned' };
  }
  if (profile.coins < def.costCoins) {
    return { ok: false, profile, reason: 'insufficient_coins' };
  }
  const next: PlayerProfile = {
    ...profile,
    coins: profile.coins - def.costCoins,
    homeState: {
      ...profile.homeState,
      unlockedFurniture: [...profile.homeState.unlockedFurniture, furnitureId],
      placedFurniture: profile.homeState.placedFurniture.includes(furnitureId)
        ? profile.homeState.placedFurniture
        : [...profile.homeState.placedFurniture, furnitureId],
    },
  };
  return { ok: true, profile: next };
}

export function toggleHomeFurniture(profile: PlayerProfile, furnitureId: string): PlayerProfile {
  if (!profile.homeState.unlockedFurniture.includes(furnitureId)) return profile;
  const placed = profile.homeState.placedFurniture.includes(furnitureId)
    ? profile.homeState.placedFurniture.filter((id) => id !== furnitureId)
    : [...profile.homeState.placedFurniture, furnitureId];
  return {
    ...profile,
    homeState: {
      ...profile.homeState,
      placedFurniture: placed,
    },
  };
}

export function purchaseHomeCosmetic(
  profile: PlayerProfile,
  category: 'shoe' | 'parachute' | 'buddy',
  cosmeticId: string,
): { ok: boolean; profile: PlayerProfile; reason?: 'not_found' | 'insufficient_coins' } {
  const option =
    category === 'shoe'
      ? SHOE_OPTIONS.find((o) => o.id === cosmeticId)
      : category === 'parachute'
        ? PARACHUTE_SKIN_OPTIONS.find((o) => o.id === cosmeticId)
        : BUDDY_SKIN_OPTIONS.find((o) => o.id === cosmeticId);
  if (!option) return { ok: false, profile, reason: 'not_found' };

  const owned =
    category === 'shoe'
      ? profile.homeState.unlockedShoes.includes(cosmeticId as ShoeStyleId)
      : category === 'parachute'
        ? profile.homeState.unlockedParachutes.includes(cosmeticId as ParachuteSkinId)
        : profile.homeState.unlockedBuddies.includes(cosmeticId as BuddySkinId);

  if (!owned && profile.coins < option.costCoins) {
    return { ok: false, profile, reason: 'insufficient_coins' };
  }

  const nextCoins = owned ? profile.coins : profile.coins - option.costCoins;
  const nextAppearance: ExplorerAppearance = {
    ...profile.appearance,
    shoeStyle: category === 'shoe' ? (cosmeticId as ShoeStyleId) : profile.appearance.shoeStyle,
    parachuteSkin: category === 'parachute' ? (cosmeticId as ParachuteSkinId) : profile.appearance.parachuteSkin,
    buddySkin: category === 'buddy' ? (cosmeticId as BuddySkinId) : profile.appearance.buddySkin,
  };
  const nextHome: PlayerHomeState = {
    ...profile.homeState,
    unlockedShoes:
      category === 'shoe' && !owned
        ? [...profile.homeState.unlockedShoes, cosmeticId as ShoeStyleId]
        : profile.homeState.unlockedShoes,
    unlockedParachutes:
      category === 'parachute' && !owned
        ? [...profile.homeState.unlockedParachutes, cosmeticId as ParachuteSkinId]
        : profile.homeState.unlockedParachutes,
    unlockedBuddies:
      category === 'buddy' && !owned
        ? [...profile.homeState.unlockedBuddies, cosmeticId as BuddySkinId]
        : profile.homeState.unlockedBuddies,
  };

  return {
    ok: true,
    profile: {
      ...profile,
      coins: nextCoins,
      appearance: nextAppearance,
      homeState: nextHome,
    },
  };
}

export function awardRelicDiscovery(
  profile: PlayerProfile,
  relicId: string,
  xpReward = 45,
  coinsReward = 35,
): { discoveredNew: boolean; profile: PlayerProfile } {
  if (profile.homeState.discoveredRelics.includes(relicId)) {
    return { discoveredNew: false, profile };
  }
  const nextXp = profile.practiceXp + xpReward;
  const draft: PlayerProfile = {
    ...profile,
    practiceXp: nextXp,
    level: computeLevel(nextXp).level,
    coins: profile.coins + coinsReward,
    homeState: {
      ...profile.homeState,
      discoveredRelics: [...profile.homeState.discoveredRelics, relicId],
    },
  };
  draft.badges = unlockBadges(draft);
  draft.homeState.earnedTrophies = computeEarnedTrophies(draft);
  return { discoveredNew: true, profile: draft };
}

export function completeWorldQuest(
  profile: PlayerProfile,
  questId: string,
  xpReward = 55,
  coinsReward = 45,
): { completedNew: boolean; profile: PlayerProfile } {
  if (profile.homeState.completedQuests.includes(questId)) {
    return { completedNew: false, profile };
  }
  const nextXp = profile.practiceXp + xpReward;
  const draft: PlayerProfile = {
    ...profile,
    practiceXp: nextXp,
    level: computeLevel(nextXp).level,
    coins: profile.coins + coinsReward,
    homeState: {
      ...profile.homeState,
      completedQuests: [...profile.homeState.completedQuests, questId],
    },
  };
  draft.badges = unlockBadges(draft);
  draft.homeState.earnedTrophies = computeEarnedTrophies(draft);
  return { completedNew: true, profile: draft };
}

/**
 * Enforces Rtiqa World fairness rule:
 * When eliminated in a match, only temporary in-match scavenged tools can be dropped;
 * permanent Home items, trophies, furniture, and unlocked cosmetics are NEVER dropped.
 */
export function getSafeMatchDropCandidates(
  inMatchTools: readonly OwnedItem[],
  permanentHomeState: PlayerHomeState,
): OwnedItem[] {
  const permanentKeys = new Set<string>([
    ...permanentHomeState.unlockedFurniture,
    ...permanentHomeState.earnedTrophies,
    ...permanentHomeState.unlockedShoes,
    ...permanentHomeState.unlockedParachutes,
    ...permanentHomeState.unlockedBuddies,
  ]);
  return inMatchTools.filter((item) => !permanentKeys.has(item.itemId));
}

export function getAvailableSkillPoints(profile: PlayerProfile): number {
  // Earn 1 skill point per level + 1 starter point so players can explore skill branching immediately
  const totalEarned = Math.max(1, profile.level);
  const spent = profile.unlockedSkills.reduce((acc, sid) => {
    const def = SKILL_TREE.find((n) => n.id === sid);
    return acc + (def ? def.costSp : 0);
  }, 0);
  return Math.max(0, totalEarned - spent);
}

export function unlockSkillNode(
  profile: PlayerProfile,
  skillId: string,
): { ok: boolean; profile: PlayerProfile; reason?: 'not_found' | 'already_unlocked' | 'missing_req' | 'no_sp' } {
  const def = SKILL_TREE.find((s) => s.id === skillId);
  if (!def) return { ok: false, profile, reason: 'not_found' };
  if (profile.unlockedSkills.includes(skillId)) return { ok: false, profile, reason: 'already_unlocked' };
  if (def.requires && !profile.unlockedSkills.includes(def.requires)) return { ok: false, profile, reason: 'missing_req' };
  if (getAvailableSkillPoints(profile) < def.costSp) return { ok: false, profile, reason: 'no_sp' };
  return {
    ok: true,
    profile: {
      ...profile,
      unlockedSkills: [...profile.unlockedSkills, skillId],
    },
  };
}

export function advanceStoryChoice(
  profile: PlayerProfile,
  storyId: string,
  choiceId: string,
): { ok: boolean; profile: PlayerProfile; outcomeAr?: string; outcomeEn?: string; finishedEndingId?: string } {
  const adv = STORY_ADVENTURES.find((a) => a.id === storyId);
  if (!adv) return { ok: false, profile };
  const current: StoryProgressEntry = profile.storyProgress[storyId] ?? { stage: 0, choices: [] };
  if (current.endingId) return { ok: false, profile };
  const stageDef = adv.stages[current.stage];
  if (!stageDef) return { ok: false, profile };
  const choice = stageDef.choices.find((c) => c.id === choiceId);
  if (!choice) return { ok: false, profile };

  const clarityMult = profile.unlockedSkills.includes('sci-clarity') ? 1.15 : 1;
  const coinMult = profile.unlockedSkills.includes('sci-lab-master') ? 1.2 : 1;
  const nextXp = profile.practiceXp + Math.round(choice.xpBonus * clarityMult);
  const nextCoins = profile.coins + Math.round(choice.coinsBonus * coinMult);
  const isEnding = choice.nextStage === 'ending';

  const nextEntry: StoryProgressEntry = {
    stage: typeof choice.nextStage === 'number' ? choice.nextStage : current.stage,
    choices: [...current.choices, choice.id],
    ...(isEnding ? { endingId: choice.endingId, completedAt: Date.now() } : {}),
  };

  const draft: PlayerProfile = {
    ...profile,
    practiceXp: nextXp,
    level: computeLevel(nextXp).level,
    coins: nextCoins,
    storyProgress: {
      ...profile.storyProgress,
      [storyId]: nextEntry,
    },
  };
  draft.badges = unlockBadges(draft);
  draft.homeState = { ...draft.homeState, earnedTrophies: computeEarnedTrophies(draft) };
  return {
    ok: true,
    profile: draft,
    outcomeAr: choice.outcomeAr,
    outcomeEn: choice.outcomeEn,
    finishedEndingId: isEnding ? choice.endingId : undefined,
  };
}

export function awardMysteryDiscovery(
  profile: PlayerProfile,
  mysteryId: string,
): { discoveredNew: boolean; profile: PlayerProfile; xpGain: number; coinsGain: number; gemsGain: number } {
  const def = MYSTERY_ZONES.find((m) => m.id === mysteryId);
  if (!def || profile.discoveredMysteries.includes(mysteryId)) {
    return { discoveredNew: false, profile, xpGain: 0, coinsGain: 0, gemsGain: 0 };
  }
  const gemBonus = profile.unlockedSkills.includes('exp-curator') ? def.rewardGems : 0;
  const xpGain = def.rewardXp;
  const coinsGain = def.rewardCoins;
  const gemsGain = def.rewardGems + gemBonus;
  const nextXp = profile.practiceXp + xpGain;
  const draft: PlayerProfile = {
    ...profile,
    practiceXp: nextXp,
    level: computeLevel(nextXp).level,
    coins: profile.coins + coinsGain,
    gems: profile.gems + gemsGain,
    discoveredMysteries: [...profile.discoveredMysteries, mysteryId],
  };
  draft.badges = unlockBadges(draft);
  draft.homeState = { ...draft.homeState, earnedTrophies: computeEarnedTrophies(draft) };
  return { discoveredNew: true, profile: draft, xpGain, coinsGain, gemsGain };
}

export function trainProfileRobot(
  profile: PlayerProfile,
  focus: 'intelligence' | 'agility' | 'cooperation',
): { ok: boolean; profile: PlayerProfile; xpGain: number; statGain: number; reason?: 'low_energy' } {
  const res = trainRobot(profile.robotState, focus, {
    bonusMultiplier: profile.unlockedSkills.includes('sci-ai-tuning') ? 1.25 : 1,
    reducedEnergy: profile.unlockedSkills.includes('team-mentor'),
  });
  if (!res.ok) return { ok: false, profile, xpGain: 0, statGain: 0, reason: res.reason };
  return {
    ok: true,
    xpGain: res.xpGain,
    statGain: res.statGain,
    profile: { ...profile, robotState: res.robot },
  };
}

export function rechargeProfileRobot(profile: PlayerProfile): PlayerProfile {
  return {
    ...profile,
    robotState: {
      ...profile.robotState,
      energy: 100,
    },
  };
}

export function purchaseRobotModule(
  profile: PlayerProfile,
  moduleId: string,
): { ok: boolean; profile: PlayerProfile; reason?: 'not_found' | 'low_level' | 'insufficient_coins' } {
  const def = ROBOT_MODULES.find((m) => m.id === moduleId);
  if (!def) return { ok: false, profile, reason: 'not_found' };
  const owned = profile.robotState.unlockedModules.includes(moduleId);
  if (owned) {
    return { ok: true, profile: { ...profile, robotState: { ...profile.robotState, activeModule: moduleId } } };
  }
  if (profile.robotState.level < def.minLevel) return { ok: false, profile, reason: 'low_level' };
  if (profile.coins < def.costCoins) return { ok: false, profile, reason: 'insufficient_coins' };
  return {
    ok: true,
    profile: {
      ...profile,
      coins: profile.coins - def.costCoins,
      robotState: {
        ...profile.robotState,
        activeModule: moduleId,
        unlockedModules: [...profile.robotState.unlockedModules, moduleId],
      },
    },
  };
}

export function runProfileRobotChallenge(
  profile: PlayerProfile,
  opponentId: string,
  quizCorrect: boolean,
): {
  ok: boolean;
  won: boolean;
  playerScore: number;
  opponentScore: number;
  coinsWon: number;
  xpWon: number;
  profile: PlayerProfile;
} {
  const opp = ROBOT_OPPONENTS.find((o) => o.id === opponentId);
  if (!opp) {
    return { ok: false, won: false, playerScore: 0, opponentScore: 0, coinsWon: 0, xpWon: 0, profile };
  }
  const sim = runRobotChallenge(profile.robotState, opp, quizCorrect ? 18 : 0);
  const nextXp = profile.practiceXp + sim.xpWon;
  const draft: PlayerProfile = {
    ...profile,
    practiceXp: nextXp,
    level: computeLevel(nextXp).level,
    coins: profile.coins + sim.coinsWon,
    robotState: sim.robot,
  };
  draft.badges = unlockBadges(draft);
  return { ok: true, won: sim.won, playerScore: sim.playerScore, opponentScore: sim.opponentScore, coinsWon: sim.coinsWon, xpWon: sim.xpWon, profile: draft };
}

export function purchaseVehicleSkin(
  profile: PlayerProfile,
  skinId: string,
): { ok: boolean; profile: PlayerProfile; reason?: 'not_found' | 'insufficient_coins' } {
  const def = VEHICLE_SKINS.find((v) => v.id === skinId);
  if (!def) return { ok: false, profile, reason: 'not_found' };
  const owned = profile.unlockedVehicleSkins.includes(skinId);
  if (owned) {
    return { ok: true, profile: { ...profile, activeVehicleSkin: skinId } };
  }
  if (profile.coins < def.costCoins) return { ok: false, profile, reason: 'insufficient_coins' };
  return {
    ok: true,
    profile: {
      ...profile,
      coins: profile.coins - def.costCoins,
      unlockedVehicleSkins: [...profile.unlockedVehicleSkins, skinId],
      activeVehicleSkin: skinId,
    },
  };
}

export function setRobotBehaviorAndPolicy(
  profile: PlayerProfile,
  behavior: RobotBehaviorId,
  policy: RobotPolicy,
): PlayerProfile {
  return {
    ...profile,
    robotTraining: {
      ...profile.robotTraining,
      behavior,
      policy: { ...policy },
    },
  };
}

export function recordNovelScenarioRun(
  profile: PlayerProfile,
  scenarioId: string,
): {
  profile: PlayerProfile;
  sim: ReturnType<typeof simulateAutonomousRobotRun>;
} {
  const sim = simulateAutonomousRobotRun(profile.robotState, profile.robotTraining, scenarioId);
  const nextXp = profile.practiceXp + sim.xpGain;
  const nextRobotXp = profile.robotState.xp + Math.round(sim.xpGain * 0.65);
  const draft: PlayerProfile = {
    ...profile,
    practiceXp: nextXp,
    level: computeLevel(nextXp).level,
    coins: profile.coins + sim.coinsGain,
    robotState: {
      ...profile.robotState,
      xp: nextRobotXp,
      level: Math.floor(Math.sqrt(nextRobotXp / 65)) + 1,
      energy: Math.max(0, profile.robotState.energy - 8),
    },
    robotTraining: {
      ...profile.robotTraining,
      memoryScore: Math.min(200, profile.robotTraining.memoryScore + sim.memoryGain),
    },
    solvedScenarios: sim.succeeded
      ? Array.from(new Set([...profile.solvedScenarios, scenarioId]))
      : profile.solvedScenarios,
  };
  draft.badges = unlockBadges(draft);
  return { profile: draft, sim };
}

export function craftLabPrototype(
  profile: PlayerProfile,
  selectedIds: readonly string[],
): {
  profile: PlayerProfile;
  evalResult: ReturnType<typeof evaluateLabPrototype>;
  newlyCrafted: boolean;
} {
  const evalResult = evaluateLabPrototype(selectedIds);
  const bp = evalResult.matchedBlueprint;
  if (!bp) {
    return { profile, evalResult, newlyCrafted: false };
  }
  const already = profile.craftedInventions.includes(bp.id);
  const nextXp = profile.practiceXp + (already ? 15 : bp.xpReward);
  const nextCoins = profile.coins + (already ? 10 : bp.coinsReward);
  const draft: PlayerProfile = {
    ...profile,
    practiceXp: nextXp,
    level: computeLevel(nextXp).level,
    coins: nextCoins,
    craftedInventions: already ? profile.craftedInventions : [...profile.craftedInventions, bp.id],
    expeditionTools: Array.from(new Set([...profile.expeditionTools, bp.expeditionToolId])),
  };
  draft.badges = unlockBadges(draft);
  return { profile: draft, evalResult, newlyCrafted: !already };
}

export function advanceGrandExpedition(
  profile: PlayerProfile,
  expeditionId: string,
  robotTotalPower: number,
): {
  ok: boolean;
  profile: PlayerProfile;
  reason?: 'not_found' | 'already_complete' | 'missing_tool' | 'low_robot_power';
  missingToolAr?: string;
  missingToolEn?: string;
  xpGain?: number;
  coinsGain?: number;
} {
  const exp = GRAND_EXPEDITIONS.find((e) => e.id === expeditionId);
  if (!exp) return { ok: false, profile, reason: 'not_found' };
  const idx = profile.expeditionProgress[expeditionId] ?? 0;
  if (idx >= exp.stages.length) return { ok: false, profile, reason: 'already_complete' };
  const stage = exp.stages[idx];
  if (stage.requiredToolId && !profile.expeditionTools.includes(stage.requiredToolId)) {
    return {
      ok: false,
      profile,
      reason: 'missing_tool',
      missingToolAr: stage.requiredToolNameAr,
      missingToolEn: stage.requiredToolNameEn,
    };
  }
  if (robotTotalPower < stage.minRobotPower) {
    return { ok: false, profile, reason: 'low_robot_power' };
  }
  const nextXp = profile.practiceXp + stage.xpReward;
  const draft: PlayerProfile = {
    ...profile,
    practiceXp: nextXp,
    level: computeLevel(nextXp).level,
    coins: profile.coins + stage.coinsReward,
    expeditionProgress: {
      ...profile.expeditionProgress,
      [expeditionId]: idx + 1,
    },
  };
  draft.badges = unlockBadges(draft);
  draft.homeState = { ...draft.homeState, earnedTrophies: computeEarnedTrophies(draft) };
  return { ok: true, profile: draft, xpGain: stage.xpReward, coinsGain: stage.coinsReward };
}

export function getBlueprintByToolId(toolId: string) {
  return LAB_BLUEPRINTS.find((b) => b.expeditionToolId === toolId);
}

export function setLearnerTier(profile: PlayerProfile, tier: LearnerTier): PlayerProfile {
  return { ...profile, learnerTier: tier };
}

export function recordDisciplineLearning(
  profile: PlayerProfile,
  discipline: ScientificDiscipline,
  stage: LearningStageId,
  accuracy: number,
): { profile: PlayerProfile; xpGain: number } {
  const { map, xpGain } = recordLearningStage(profile.disciplineMastery, discipline, stage, accuracy);
  const nextXp = profile.practiceXp + xpGain;
  const draft: PlayerProfile = {
    ...profile,
    practiceXp: nextXp,
    level: computeLevel(nextXp).level,
    coins: profile.coins + (accuracy >= 0.7 ? 12 : 4),
    disciplineMastery: map,
  };
  draft.badges = unlockBadges(draft);
  return { profile: draft, xpGain };
}

export function recordDisciplineAssist(
  profile: PlayerProfile,
  discipline: ScientificDiscipline,
): PlayerProfile {
  return {
    ...profile,
    disciplineMastery: recordAssistedUse(profile.disciplineMastery, discipline),
  };
}

export function recordScientificClashOutcome(
  profile: PlayerProfile,
  discipline: ScientificDiscipline,
  won: boolean,
  masteryXpGain: number,
  coinsGain: number,
): PlayerProfile {
  const nextXp = profile.practiceXp + masteryXpGain;
  const prevEntry = profile.disciplineMastery[discipline] ?? {
    masteryXp: 0,
    level: 1,
    stagesCompleted: [],
    correctStreak: 0,
    assistedUses: 0,
  };
  const nextMasteryXp = prevEntry.masteryXp + masteryXpGain;
  const draft: PlayerProfile = {
    ...profile,
    practiceXp: nextXp,
    level: computeLevel(nextXp).level,
    coins: profile.coins + coinsGain,
    duelsWon: profile.duelsWon + (won ? 1 : 0),
    disciplineMastery: {
      ...profile.disciplineMastery,
      [discipline]: {
        ...prevEntry,
        masteryXp: nextMasteryXp,
        level: Math.min(10, Math.floor(Math.sqrt(nextMasteryXp / 55)) + 1),
        stagesCompleted: prevEntry.stagesCompleted.includes('compete')
          ? prevEntry.stagesCompleted
          : [...prevEntry.stagesCompleted, 'compete'],
        correctStreak: won ? prevEntry.correctStreak + 1 : 0,
      },
    },
  };
  draft.badges = unlockBadges(draft);
  return draft;
}

export function completeProfileKnowledgeNode(
  profile: PlayerProfile,
  nodeId: string,
  accuracy: number,
  performedDirectly = true,
): { ok: boolean; profile: PlayerProfile; xpGain: number; coinsGain: number; reason?: string } {
  const res = completeKnowledgeNode(profile.knowledgeNodes, nodeId, accuracy, performedDirectly);
  if (!res.ok) return { ok: false, profile, xpGain: 0, coinsGain: 0, reason: res.reason };
  const nextXp = profile.practiceXp + res.xpGain;
  const draft: PlayerProfile = {
    ...profile,
    practiceXp: nextXp,
    level: computeLevel(nextXp).level,
    coins: profile.coins + res.coinsGain,
    knowledgeNodes: res.progress,
  };
  draft.badges = unlockBadges(draft);
  return { ok: true, profile: draft, xpGain: res.xpGain, coinsGain: res.coinsGain };
}

export function craftProfileCustomTool(
  profile: PlayerProfile,
  baseItemId: string,
  modAId: string,
  modBId: string,
  costCoins = 35,
): { ok: boolean; profile: PlayerProfile; reason?: string } {
  if (profile.coins < costCoins) return { ok: false, profile, reason: 'insufficient_coins' };
  const crafted = craftCustomToolSpec(baseItemId, modAId, modBId);
  if (!crafted.ok || !crafted.tool) return { ok: false, profile, reason: crafted.reason };
  const nextTools = [crafted.tool, ...profile.customTools.filter((t) => t.id !== crafted.tool!.id)].slice(0, 4);
  return {
    ok: true,
    profile: {
      ...profile,
      coins: profile.coins - costCoins,
      customTools: nextTools,
      activeCustomToolId: crafted.tool.id,
    },
  };
}

export function recordProfileCombatDiagnostics(
  profile: PlayerProfile,
  input: {
    won: boolean;
    accuracy: number;
    playerDiscipline: ScientificDiscipline;
    rivalDiscipline: ScientificDiscipline;
    weather: 'clear' | 'rain' | 'breeze' | 'fog';
    inWater: boolean;
    elevated: boolean;
    overcharged: boolean;
  },
): { profile: PlayerProfile; diagnosis: LossDiagnosisReport | null } {
  const nextWeakness = updateWeaknessStats(
    profile.weaknessStats,
    input.playerDiscipline,
    input.won,
    input.accuracy,
  );
  const diagnosis = input.won
    ? null
    : diagnoseCombatOutcome({
        playerDiscipline: input.playerDiscipline,
        rivalDiscipline: input.rivalDiscipline,
        accuracy: input.accuracy,
        weather: input.weather,
        inWater: input.inWater,
        elevated: input.elevated,
        overcharged: input.overcharged,
        knowledgeProgress: profile.knowledgeNodes,
      });
  return {
    diagnosis,
    profile: {
      ...profile,
      weaknessStats: nextWeakness,
      lastLossDiagnosis: diagnosis ?? profile.lastLossDiagnosis,
    },
  };
}





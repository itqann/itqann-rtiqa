import { DEFAULT_APPEARANCE, ExplorerAppearance } from './catalog';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type TimeMode = 'auto' | 'dawn' | 'noon' | 'sunset' | 'night';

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
  arabic: boolean;
  graphics: GraphicsQuality;
  timeMode: TimeMode;
  weatherMode: 'auto' | 'clear' | 'rain' | 'breeze' | 'fog';
  audioMuted: boolean;
  touchScale: number;
  touchOpacity: number;
  cameraSensitivity: number;
}

const PROFILE_KEY = 'rtiqa-world.profile.v2';
const MAX_BYTES = 8192;
const encoder = new TextEncoder();

export function computeLevel(xp: number): { level: number; into: number; next: number } {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(Math.sqrt(safeXp / 120)) + 1;
  const currentFloor = Math.pow(level - 1, 2) * 120;
  const nextFloor = Math.pow(level, 2) * 120;
  return { level, into: safeXp - currentFloor, next: nextFloor - currentFloor };
}

export function createDefaultProfile(): PlayerProfile {
  return {
    version: 2,
    practiceXp: 0,
    level: 1,
    coins: 120,
    gems: 10,
    matchesPlayed: 0,
    wins: 0,
    duelsWon: 0,
    rescues: 0,
    gearCaptured: 0,
    badges: [],
    appearance: { ...DEFAULT_APPEARANCE },
    arabic: true,
    graphics: 'medium',
    timeMode: 'auto',
    weatherMode: 'auto',
    audioMuted: false,
    touchScale: 1.0,
    touchOpacity: 0.85,
    cameraSensitivity: 1.0,
  };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw || encoder.encode(raw).length > MAX_BYTES) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 2) {
      return createDefaultProfile();
    }
    const base = createDefaultProfile();
    const xp = typeof parsed.practiceXp === 'number' && Number.isFinite(parsed.practiceXp) ? Math.max(0, Math.floor(parsed.practiceXp)) : 0;
    const appearance: ExplorerAppearance = {
      skinColor: typeof parsed.appearance?.skinColor === 'string' ? parsed.appearance.skinColor : base.appearance.skinColor,
      hairColor: typeof parsed.appearance?.hairColor === 'string' ? parsed.appearance.hairColor : base.appearance.hairColor,
      jacketColor: typeof parsed.appearance?.jacketColor === 'string' ? parsed.appearance.jacketColor : base.appearance.jacketColor,
      pantsColor: typeof parsed.appearance?.pantsColor === 'string' ? parsed.appearance.pantsColor : base.appearance.pantsColor,
      headwear: parsed.appearance?.headwear ?? base.appearance.headwear,
      eyewear: parsed.appearance?.eyewear ?? base.appearance.eyewear,
    };
    return {
      version: 2,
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
      arabic: typeof parsed.arabic === 'boolean' ? parsed.arabic : true,
      graphics:
        parsed.graphics === 'low' ||
        parsed.graphics === 'high' ||
        parsed.graphics === 'ultra'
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
      touchScale:
        typeof parsed.touchScale === 'number' && Number.isFinite(parsed.touchScale)
          ? Math.max(0.7, Math.min(1.4, parsed.touchScale))
          : 1.0,
      touchOpacity:
        typeof parsed.touchOpacity === 'number' && Number.isFinite(parsed.touchOpacity)
          ? Math.max(0.4, Math.min(1.0, parsed.touchOpacity))
          : 0.85,
      cameraSensitivity:
        typeof parsed.cameraSensitivity === 'number' && Number.isFinite(parsed.cameraSensitivity)
          ? Math.max(0.5, Math.min(1.8, parsed.cameraSensitivity))
          : 1.0,
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile): boolean {
  try {
    const serialized = JSON.stringify(profile);
    if (encoder.encode(serialized).length > MAX_BYTES) return false;
    window.localStorage.setItem(PROFILE_KEY, serialized);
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
  return Array.from(earned);
}

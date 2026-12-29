/**
 * Rtiqa World — Pure Progressive Asset Streaming, LOD & Memory Budget Manager.
 *
 * Completely decoupled from WebGL/DOM so it can be unit-tested in Node and
 * shared across Web (Three.js) and future native targets.
 */

export type LodTier = 'high' | 'medium' | 'low' | 'culled';

export interface LodThresholds {
  readonly highMaxDist: number;
  readonly mediumMaxDist: number;
  readonly lowMaxDist: number;
}

export const DEFAULT_LOD_THRESHOLDS: LodThresholds = {
  highMaxDist: 28,
  mediumMaxDist: 62,
  lowMaxDist: 120,
};

export interface StreamAssetRecord {
  readonly id: string;
  readonly estimatedBytes: number;
  readonly priority: number; // higher = kept longer
  lastUsedTick: number;
  refCount: number;
}

export function computeLodTier(
  distance: number,
  thresholds: LodThresholds = DEFAULT_LOD_THRESHOLDS,
): LodTier {
  if (!Number.isFinite(distance) || distance < 0) return 'high';
  if (distance <= thresholds.highMaxDist) return 'high';
  if (distance <= thresholds.mediumMaxDist) return 'medium';
  if (distance <= thresholds.lowMaxDist) return 'low';
  return 'culled';
}

export function computePixelRatioBudget(
  devicePixelRatio: number,
  isSoftwareGl: boolean,
  quality: 'low' | 'medium' | 'high' | 'auto',
): number {
  if (isSoftwareGl) return 1.0;
  const safeDpr = Math.max(1, Number.isFinite(devicePixelRatio) ? devicePixelRatio : 1);
  if (quality === 'low') return Math.min(safeDpr, 1.0);
  if (quality === 'medium' || quality === 'auto') return Math.min(safeDpr, 1.5);
  return Math.min(safeDpr, 2.0);
}

/**
 * Hysteresis controller for 'auto' adaptive graphics mode.
 * Drops tier smoothly when FPS dips below 28, steps up when sustained above 52.
 */
export function computeAutoQualityTarget(
  avgFps: number,
  currentTier: 'low' | 'medium' | 'high',
): 'low' | 'medium' | 'high' {
  if (!Number.isFinite(avgFps) || avgFps <= 0) return currentTier;
  if (avgFps < 28) {
    return currentTier === 'high' ? 'medium' : 'low';
  }
  if (avgFps > 52) {
    return currentTier === 'low' ? 'medium' : 'high';
  }
  return currentTier;
}

/**
 * Tracks GPU-resident 3D asset memory with reference counting and deterministic
 * LRU eviction when total memory exceeds `maxBytes`.
 */
export class AssetStreamBudget {
  private readonly records = new Map<string, StreamAssetRecord>();
  private tick = 0;

  constructor(private readonly maxBytes: number = 48 * 1024 * 1024) {}

  public register(id: string, estimatedBytes: number, priority = 1): void {
    this.tick += 1;
    const existing = this.records.get(id);
    if (existing) {
      existing.lastUsedTick = this.tick;
      existing.refCount += 1;
      return;
    }
    this.records.set(id, {
      id,
      estimatedBytes: Math.max(0, Math.round(estimatedBytes)),
      priority,
      lastUsedTick: this.tick,
      refCount: 1,
    });
  }

  public touch(id: string): void {
    this.tick += 1;
    const rec = this.records.get(id);
    if (rec) rec.lastUsedTick = this.tick;
  }

  public release(id: string): void {
    const rec = this.records.get(id);
    if (!rec) return;
    rec.refCount = Math.max(0, rec.refCount - 1);
    this.tick += 1;
    rec.lastUsedTick = this.tick;
  }

  public getTotalBytes(): number {
    let sum = 0;
    for (const r of this.records.values()) sum += r.estimatedBytes;
    return sum;
  }

  public getCount(): number {
    return this.records.size;
  }

  /**
   * Returns IDs evicted to bring memory usage within `maxBytes`. Never evicts
   * assets with active references (`refCount > 0`).
   */
  public evictOverBudget(): string[] {
    const evicted: string[] = [];
    if (this.getTotalBytes() <= this.maxBytes) return evicted;

    const candidates = Array.from(this.records.values())
      .filter((r) => r.refCount === 0)
      .sort((a, b) => a.priority - b.priority || a.lastUsedTick - b.lastUsedTick);

    for (const item of candidates) {
      if (this.getTotalBytes() <= this.maxBytes) break;
      this.records.delete(item.id);
      evicted.push(item.id);
    }
    return evicted;
  }

  public clear(): void {
    this.records.clear();
  }
}

export interface HumanoidPoseInput {
  speed: number;
  sprinting: boolean;
  crouching: boolean;
  swimming: boolean;
  skydiving: boolean;
  parachuteOpen: boolean;
  downed: boolean;
  casting: boolean;
  waving?: boolean;
  dodging?: boolean;
  climbing?: boolean;
  sitting?: boolean;
  phase: number;
  elapsed: number;
}

export interface HumanoidPoseAngles {
  hipsYOffset: number;
  torsoPitch: number;
  torsoYaw: number;
  torsoRoll: number;
  headPitch: number;
  headYaw: number;
  leftLegPitch: number;
  rightLegPitch: number;
  leftKneePitch: number;
  rightKneePitch: number;
  leftArmPitch: number;
  rightArmPitch: number;
  leftArmRoll: number;
  rightArmRoll: number;
  leftElbowPitch: number;
  rightElbowPitch: number;
}

/**
 * Pure biomechanics pose solver shared by both the CC0 Quaternius 49-bone
 * skeletal humanoid rig and procedural fallback characters.
 */
export function solveHumanoidPose(input: HumanoidPoseInput): HumanoidPoseAngles {
  const breath = Math.sin(input.elapsed * 2.1);

  if (input.downed) {
    return {
      hipsYOffset: -0.42,
      torsoPitch: 0.35,
      torsoYaw: 0,
      torsoRoll: 0,
      headPitch: 0.15,
      headYaw: 0,
      leftLegPitch: -0.65,
      rightLegPitch: -0.82,
      leftKneePitch: 1.05,
      rightKneePitch: 1.15,
      leftArmPitch: 0.45,
      rightArmPitch: 0.4,
      leftArmRoll: 0.25,
      rightArmRoll: -0.25,
      leftElbowPitch: -0.6,
      rightElbowPitch: -0.6,
    };
  }

  if (input.sitting) {
    return {
      hipsYOffset: -0.28,
      torsoPitch: -0.06 + breath * 0.015,
      torsoYaw: 0,
      torsoRoll: 0,
      headPitch: 0.04,
      headYaw: Math.sin(input.elapsed * 0.6) * 0.06,
      leftLegPitch: -1.42,
      rightLegPitch: -1.42,
      leftKneePitch: 1.42,
      rightKneePitch: 1.42,
      leftArmPitch: -0.95,
      rightArmPitch: -0.95,
      leftArmRoll: 0.12,
      rightArmRoll: -0.12,
      leftElbowPitch: -0.55,
      rightElbowPitch: -0.55,
    };
  }

  if (input.climbing) {
    const ph = input.elapsed * 5.2;
    const alt = Math.sin(ph);
    return {
      hipsYOffset: 0.05 + Math.abs(alt) * 0.04,
      torsoPitch: 0.22,
      torsoYaw: alt * 0.12,
      torsoRoll: 0,
      headPitch: -0.35,
      headYaw: 0,
      leftLegPitch: -0.55 + alt * 0.45,
      rightLegPitch: -0.55 - alt * 0.45,
      leftKneePitch: 0.85 - alt * 0.35,
      rightKneePitch: 0.85 + alt * 0.35,
      leftArmPitch: -2.05 - alt * 0.55,
      rightArmPitch: -2.05 + alt * 0.55,
      leftArmRoll: 0.18,
      rightArmRoll: -0.18,
      leftElbowPitch: -0.65 + alt * 0.25,
      rightElbowPitch: -0.65 - alt * 0.25,
    };
  }

  if (input.dodging) {
    return {
      hipsYOffset: -0.2,
      torsoPitch: 0.55,
      torsoYaw: 0.32,
      torsoRoll: 0.22,
      headPitch: -0.15,
      headYaw: -0.2,
      leftLegPitch: -0.45,
      rightLegPitch: 0.58,
      leftKneePitch: 0.72,
      rightKneePitch: 0.8,
      leftArmPitch: 0.72,
      rightArmPitch: -0.68,
      leftArmRoll: 0.3,
      rightArmRoll: -0.3,
      leftElbowPitch: -0.55,
      rightElbowPitch: -0.45,
    };
  }

  if (input.skydiving) {
    const sway = Math.sin(input.elapsed * 2.2) * 0.08;
    return {
      hipsYOffset: 0,
      torsoPitch: input.parachuteOpen ? 0.05 : 0.92,
      torsoYaw: 0,
      torsoRoll: sway,
      headPitch: input.parachuteOpen ? 0.1 : -0.45,
      headYaw: 0,
      leftLegPitch: input.parachuteOpen ? 0.18 : -0.25,
      rightLegPitch: input.parachuteOpen ? 0.1 : -0.16,
      leftKneePitch: 0.35,
      rightKneePitch: 0.35,
      leftArmPitch: input.parachuteOpen ? -2.35 : -0.8,
      rightArmPitch: input.parachuteOpen ? -2.35 : -0.8,
      leftArmRoll: input.parachuteOpen ? 0.42 : 0.9,
      rightArmRoll: input.parachuteOpen ? -0.42 : -0.9,
      leftElbowPitch: -0.3,
      rightElbowPitch: -0.3,
    };
  }

  if (input.swimming) {
    const ph = input.elapsed * 5.2;
    const stroke = Math.sin(ph);
    return {
      hipsYOffset: stroke * 0.04,
      torsoPitch: 0.25,
      torsoYaw: stroke * 0.14,
      torsoRoll: 0,
      headPitch: -0.2,
      headYaw: 0,
      leftLegPitch: Math.sin(ph * 1.4) * 0.42,
      rightLegPitch: -Math.sin(ph * 1.4) * 0.42,
      leftKneePitch: 0.25,
      rightKneePitch: 0.25,
      leftArmPitch: stroke * 0.8 - 1.15,
      rightArmPitch: -stroke * 0.8 - 1.15,
      leftArmRoll: 0.25,
      rightArmRoll: -0.25,
      leftElbowPitch: -0.35,
      rightElbowPitch: -0.35,
    };
  }

  if (input.speed > 0.2) {
    const stride = input.sprinting ? 0.7 : input.crouching ? 0.36 : 0.46;
    const sinP = Math.sin(input.phase);
    return {
      hipsYOffset: Math.abs(sinP) * (input.sprinting ? 0.068 : 0.036) - (input.crouching ? 0.18 : 0),
      torsoPitch: input.sprinting ? 0.18 : input.crouching ? 0.28 : 0.06,
      torsoYaw: sinP * 0.075,
      torsoRoll: 0,
      headPitch: input.sprinting ? -0.08 : 0,
      headYaw: -sinP * 0.04,
      leftLegPitch: sinP * stride,
      rightLegPitch: -sinP * stride,
      leftKneePitch: Math.max(0, -sinP) * (input.sprinting ? 0.88 : 0.56) + (input.crouching ? 0.42 : 0),
      rightKneePitch: Math.max(0, sinP) * (input.sprinting ? 0.88 : 0.56) + (input.crouching ? 0.42 : 0),
      leftArmPitch: -sinP * stride * 0.74,
      rightArmPitch: input.casting ? -1.3 : sinP * stride * 0.74,
      leftArmRoll: 0.045,
      rightArmRoll: -0.045,
      leftElbowPitch: -0.32 - Math.max(0, sinP) * 0.36,
      rightElbowPitch: input.casting ? -0.22 : -0.32 - Math.max(0, -sinP) * 0.36,
    };
  }

  const waveOsc = input.waving ? Math.sin(input.elapsed * 7.2) * 0.26 : 0;
  return {
    hipsYOffset: breath * 0.015 - (input.crouching ? 0.2 : 0),
    torsoPitch: input.crouching ? 0.28 : 0.01 + breath * 0.01,
    torsoYaw: 0,
    torsoRoll: 0,
    headPitch: Math.sin(input.elapsed * 0.52) * 0.04,
    headYaw: input.waving ? Math.sin(input.elapsed * 2.1) * 0.08 : Math.sin(input.elapsed * 0.75) * 0.14,
    leftLegPitch: 0,
    rightLegPitch: 0,
    leftKneePitch: input.crouching ? 0.55 : 0.04,
    rightKneePitch: input.crouching ? 0.55 : 0.04,
    leftArmPitch: 0.03 + breath * 0.025,
    rightArmPitch: input.casting ? -1.25 : input.waving ? -2.25 + waveOsc : -0.05 - breath * 0.025,
    leftArmRoll: 0.025,
    rightArmRoll: input.waving ? -0.45 + waveOsc * 0.45 : -0.025,
    leftElbowPitch: -0.22,
    rightElbowPitch: input.waving ? -0.65 + waveOsc * 0.4 : -0.26,
  };
}

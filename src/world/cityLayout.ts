export interface BuildingCollider {
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
  kind: 'academy' | 'library' | 'lab' | 'tower' | 'house' | 'energy' | 'observatory';
  color: number;
  accent: number;
  enterable?: boolean;
  doorSide?: 'south' | 'north' | 'east' | 'west';
}

export interface RecallStationDef {
  id: string;
  x: number;
  z: number;
  nameAr: string;
  nameEn: string;
}

export interface WallSegment {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

export const RIVER_Z_CENTER = 14;
export const RIVER_HALF_WIDTH = 5.2;
export const BRIDGE_X_CENTERS = [0, -34, 34] as const;
export const BRIDGE_HALF_WIDTH = 4.5;

export const RECALL_STATIONS: readonly RecallStationDef[] = [
  { id: 'recall-academy', x: -16, z: 4, nameAr: 'محطة استدعاء الأكاديمية', nameEn: 'Academy Recall' },
  { id: 'recall-park', x: -34, z: 34, nameAr: 'محطة استدعاء الحديقة', nameEn: 'Eco-Park Recall' },
  { id: 'recall-labs', x: 34, z: -12, nameAr: 'محطة استدعاء المختبرات', nameEn: 'Labs Recall' },
];

export const CITY_BUILDINGS: readonly BuildingCollider[] = [
  // Enterable Grand Science Academy (open interior + stairs to rooftop!)
  {
    id: 'academy-main',
    x: 0,
    z: -6,
    halfW: 10.5,
    halfD: 8.5,
    height: 7.2,
    kind: 'academy',
    color: 0xe6e4db,
    accent: 0x0d9488,
    enterable: true,
    doorSide: 'south',
  },
  // Enterable Grand Library Hall (open interior + rooftop)
  {
    id: 'lib-main',
    x: -40,
    z: -28,
    halfW: 9.0,
    halfD: 7.0,
    height: 6.8,
    kind: 'library',
    color: 0xdccfc0,
    accent: 0xb45309,
    enterable: true,
    doorSide: 'south',
  },
  // Enterable Innovation Lab Pavilion
  {
    id: 'lab-hangar',
    x: 32,
    z: -44,
    halfW: 8.5,
    halfD: 6.5,
    height: 6.4,
    kind: 'lab',
    color: 0xc9d4d8,
    accent: 0x06b6d4,
    enterable: true,
    doorSide: 'south',
  },
  // Enterable Energy Station Hall
  {
    id: 'energy-core',
    x: 44,
    z: 36,
    halfW: 8.0,
    halfD: 6.5,
    height: 6.2,
    kind: 'energy',
    color: 0xc4d4d8,
    accent: 0x10b981,
    enterable: true,
    doorSide: 'west',
  },

  // Surrounding solid architectural skyline
  { id: 'academy-east', x: 16, z: -12, halfW: 4.2, halfD: 4.2, height: 9.5, kind: 'lab', color: 0xcbd7dc, accent: 0x0ea5e9 },
  { id: 'academy-west', x: -16, z: -12, halfW: 4.2, halfD: 4.2, height: 9.0, kind: 'library', color: 0xd9d2c4, accent: 0xd97706 },
  { id: 'lib-annex', x: -57, z: -18, halfW: 5, halfD: 6, height: 7.5, kind: 'house', color: 0xd7dfe2, accent: 0x3b82f6 },
  { id: 'lib-hall', x: -28, z: -48, halfW: 6, halfD: 5, height: 12, kind: 'tower', color: 0xb9ccd4, accent: 0x0284c7 },
  { id: 'lab-tower-1', x: 42, z: -26, halfW: 6, halfD: 6, height: 20, kind: 'tower', color: 0x8ea7b5, accent: 0x06b6d4 },
  { id: 'lab-tower-2', x: 56, z: -16, halfW: 5.5, halfD: 5.5, height: 15, kind: 'lab', color: 0xaabcc6, accent: 0x14b8a6 },
  { id: 'obs-base', x: 0, z: -56, halfW: 6, halfD: 6, height: 7.5, kind: 'observatory', color: 0xd8dce0, accent: 0xf59e0b },
  { id: 'energy-sub', x: 60, z: 48, halfW: 4.5, halfD: 4.5, height: 6.0, kind: 'energy', color: 0xadc2c8, accent: 0xf59e0b },
  { id: 'civic-1', x: -54, z: 34, halfW: 5, halfD: 5, height: 8.5, kind: 'house', color: 0xd8dad6, accent: 0x10b981 },
  { id: 'civic-2', x: -46, z: 52, halfW: 6, halfD: 4.5, height: 7.0, kind: 'house', color: 0xe2dfd5, accent: 0xf59e0b },
  { id: 'civic-3', x: -16, z: 52, halfW: 5.5, halfD: 4.5, height: 10.5, kind: 'tower', color: 0xbacbd1, accent: 0x0ea5e9 },
  { id: 'civic-4', x: 18, z: 50, halfW: 5.5, halfD: 4.5, height: 12.5, kind: 'tower', color: 0xaabdc5, accent: 0x14b8a6 },
];

export const WALL_THICKNESS = 0.55;
export const DOOR_HALF_WIDTH = 2.4;

function buildEnterableWalls(b: BuildingCollider): WallSegment[] {
  const t = WALL_THICKNESS;
  const h = b.height;
  const walls: WallSegment[] = [];
  const side = b.doorSide ?? 'south';

  // North wall (-Z)
  if (side === 'north') {
    walls.push({ minX: b.x - b.halfW, maxX: b.x - DOOR_HALF_WIDTH, minZ: b.z - b.halfD, maxZ: b.z - b.halfD + t, maxY: h });
    walls.push({ minX: b.x + DOOR_HALF_WIDTH, maxX: b.x + b.halfW, minZ: b.z - b.halfD, maxZ: b.z - b.halfD + t, maxY: h });
  } else {
    walls.push({ minX: b.x - b.halfW, maxX: b.x + b.halfW, minZ: b.z - b.halfD, maxZ: b.z - b.halfD + t, maxY: h });
  }
  // South wall (+Z)
  if (side === 'south') {
    walls.push({ minX: b.x - b.halfW, maxX: b.x - DOOR_HALF_WIDTH, minZ: b.z + b.halfD - t, maxZ: b.z + b.halfD, maxY: h });
    walls.push({ minX: b.x + DOOR_HALF_WIDTH, maxX: b.x + b.halfW, minZ: b.z + b.halfD - t, maxZ: b.z + b.halfD, maxY: h });
  } else {
    walls.push({ minX: b.x - b.halfW, maxX: b.x + b.halfW, minZ: b.z + b.halfD - t, maxZ: b.z + b.halfD, maxY: h });
  }
  // West wall (-X)
  if (side === 'west') {
    walls.push({ minX: b.x - b.halfW, maxX: b.x - b.halfW + t, minZ: b.z - b.halfD, maxZ: b.z - DOOR_HALF_WIDTH, maxY: h });
    walls.push({ minX: b.x - b.halfW, maxX: b.x - b.halfW + t, minZ: b.z + DOOR_HALF_WIDTH, maxZ: b.z + b.halfD, maxY: h });
  } else {
    walls.push({ minX: b.x - b.halfW, maxX: b.x - b.halfW + t, minZ: b.z - b.halfD, maxZ: b.z + b.halfD, maxY: h });
  }
  // East wall (+X)
  if (side === 'east') {
    walls.push({ minX: b.x + b.halfW - t, maxX: b.x + b.halfW, minZ: b.z - b.halfD, maxZ: b.z - DOOR_HALF_WIDTH, maxY: h });
    walls.push({ minX: b.x + b.halfW - t, maxX: b.x + b.halfW, minZ: b.z + DOOR_HALF_WIDTH, maxZ: b.z + b.halfD, maxY: h });
  } else {
    walls.push({ minX: b.x + b.halfW - t, maxX: b.x + b.halfW, minZ: b.z - b.halfD, maxZ: b.z + b.halfD, maxY: h });
  }

  return walls;
}

const ENTERABLE_WALLS: WallSegment[] = CITY_BUILDINGS.filter((b) => b.enterable).flatMap(buildEnterableWalls);

export function isOnBridge(x: number): boolean {
  for (const bx of BRIDGE_X_CENTERS) {
    if (Math.abs(x - bx) <= BRIDGE_HALF_WIDTH) return true;
  }
  return false;
}

export function isInWater(x: number, z: number): boolean {
  return !isOnBridge(x) && Math.abs(z - RIVER_Z_CENTER) < RIVER_HALF_WIDTH;
}

/**
 * Returns walkable ground height (handles exterior rooftop ramps on enterable buildings!).
 */
export function getWalkableElevation(x: number, z: number, currentY = 0): number {
  for (const b of CITY_BUILDINGS) {
    if (!b.enterable) continue;
    // Exterior rooftop ramp along East side of south-door buildings (or North for west-door)
    const isEastRamp = b.doorSide !== 'west';
    if (isEastRamp) {
      const rxMin = b.x + b.halfW + 0.1;
      const rxMax = b.x + b.halfW + 3.0;
      const rzMin = b.z - b.halfD;
      const rzMax = b.z + b.halfD;
      if (x >= rxMin && x <= rxMax && z >= rzMin && z <= rzMax) {
        const t = (rzMax - z) / Math.max(0.1, rzMax - rzMin);
        return Math.max(0, Math.min(b.height, t * b.height));
      }
    }
    // Standing ON rooftop deck
    if (
      currentY >= b.height - 1.5 &&
      x >= b.x - b.halfW &&
      x <= b.x + b.halfW &&
      z >= b.z - b.halfD &&
      z <= b.z + b.halfD
    ) {
      return b.height;
    }
  }
  return 0;
}

export function resolveWorldCollisions(
  x: number,
  z: number,
  radius: number,
  halfBound: number,
  currentY = 0,
): { x: number; z: number } {
  let rx = Math.max(-halfBound, Math.min(halfBound, x));
  let rz = Math.max(-halfBound, Math.min(halfBound, z));

  // If elevated on rooftop of an enterable building, only clamp to rooftop perimeter
  for (const b of CITY_BUILDINGS) {
    if (b.enterable && currentY >= b.height - 1.2) {
      const onRoof =
        rx >= b.x - b.halfW - 3.2 &&
        rx <= b.x + b.halfW + 3.2 &&
        rz >= b.z - b.halfD - 1.0 &&
        rz <= b.z + b.halfD + 1.0;
      if (onRoof) {
        return { x: rx, z: rz };
      }
    }
  }

  for (const b of CITY_BUILDINGS) {
    if (b.enterable) continue;
    const minX = b.x - b.halfW - radius;
    const maxX = b.x + b.halfW + radius;
    const minZ = b.z - b.halfD - radius;
    const maxZ = b.z + b.halfD + radius;
    if (rx > minX && rx < maxX && rz > minZ && rz < maxZ) {
      const dLeft = rx - minX;
      const dRight = maxX - rx;
      const dBack = rz - minZ;
      const dFront = maxZ - rz;
      const m = Math.min(dLeft, dRight, dBack, dFront);
      if (m === dLeft) rx = minX;
      else if (m === dRight) rx = maxX;
      else if (m === dBack) rz = minZ;
      else rz = maxZ;
    }
  }

  // Hollow walls for enterable buildings (players can walk straight through doorways!)
  for (const w of ENTERABLE_WALLS) {
    if (currentY >= w.maxY - 0.5) continue;
    const minX = w.minX - radius;
    const maxX = w.maxX + radius;
    const minZ = w.minZ - radius;
    const maxZ = w.maxZ + radius;
    if (rx > minX && rx < maxX && rz > minZ && rz < maxZ) {
      const dLeft = rx - minX;
      const dRight = maxX - rx;
      const dBack = rz - minZ;
      const dFront = maxZ - rz;
      const m = Math.min(dLeft, dRight, dBack, dFront);
      if (m === dLeft) rx = minX;
      else if (m === dRight) rx = maxX;
      else if (m === dBack) rz = minZ;
      else rz = maxZ;
    }
  }

  return { x: rx, z: rz };
}

export function findSafeSpawn(
  preferredX: number,
  preferredZ: number,
  halfBound: number,
): { x: number; z: number } {
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const dist = i === 0 ? 0 : 2 + i * 1.4;
    const tx = preferredX + Math.cos(angle) * dist;
    const tz = preferredZ + Math.sin(angle) * dist;
    const safe = resolveWorldCollisions(tx, tz, 1.2, halfBound - 4, 0);
    if (!isInWater(safe.x, safe.z)) return safe;
  }
  return { x: 0, z: 26 };
}

export type VehicleKind = 'shuttle' | 'eco-car' | 'bike' | 'boat';

export interface RoadVehiclePath {
  id: string;
  axis: 'x' | 'z';
  laneOffset: number;
  dir: 1 | -1;
  speed: number;
  color: number;
  kind: VehicleKind;
  pos: number;
}

export const VEHICLE_PATHS_INITIAL: readonly RoadVehiclePath[] = [
  { id: 'v1', axis: 'x', laneOffset: 24.5, dir: 1, speed: 9.5, color: 0x10b981, kind: 'shuttle', pos: -40 },
  { id: 'v2', axis: 'x', laneOffset: 27.5, dir: -1, speed: 12, color: 0xf59e0b, kind: 'eco-car', pos: 28 },
  { id: 'v3', axis: 'x', laneOffset: -19.5, dir: 1, speed: 10.5, color: 0x0ea5e9, kind: 'eco-car', pos: -12 },
  { id: 'v4', axis: 'x', laneOffset: -22.5, dir: -1, speed: 14, color: 0x2dd4bf, kind: 'bike', pos: 38 },
  { id: 'v5', axis: 'z', laneOffset: 22.5, dir: 1, speed: 13.5, color: 0x6366f1, kind: 'bike', pos: -32 },
  { id: 'v6', axis: 'z', laneOffset: -22.5, dir: -1, speed: 9.5, color: 0xe2e8f0, kind: 'eco-car', pos: 22 },
  // Driveable River Boats!
  { id: 'boat-1', axis: 'x', laneOffset: RIVER_Z_CENTER, dir: 1, speed: 7.5, color: 0x0284c7, kind: 'boat', pos: -16 },
  { id: 'boat-2', axis: 'x', laneOffset: RIVER_Z_CENTER, dir: -1, speed: 7.5, color: 0xf97316, kind: 'boat', pos: 18 },
];

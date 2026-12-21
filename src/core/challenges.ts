export type ChallengeKind = 'bridge' | 'optics' | 'water' | 'energy' | 'triangulation';

export interface BridgeChallenge {
  kind: 'bridge';
  titleAr: string;
  titleEn: string;
  rivalMass: number; // left load in kg (e.g. 6..12)
  rivalDist: number; // left distance in m (e.g. 2..5)
  targetTorque: number;
  initialPlayerDist: number;
  initialPlayerMass: number;
}

export interface OpticsChallenge {
  kind: 'optics';
  titleAr: string;
  titleEn: string;
  // Grid 4x4: laser emits from (0, row) moving East (+x)
  // Two rotatable diagonal mirrors: '/' (slope +1 screen flipped) or '\'
  startRow: number;
  targetCol: number;
  targetRow: number;
  m1: { col: number; row: number; targetSlash: '/' | '\\'; initialSlash: '/' | '\\' };
  m2: { col: number; row: number; targetSlash: '/' | '\\'; initialSlash: '/' | '\\' };
}

export interface WaterChallenge {
  kind: 'water';
  titleAr: string;
  titleEn: string;
  targetLevel: number; // 0..100
  targetPurity: number; // 0..100
  initialIntake: number; // 0..100
  initialFilter: number; // 0..100
  initialDrain: number; // 0..100
}

export interface EnergyChallenge {
  kind: 'energy';
  titleAr: string;
  titleEn: string;
  targetAmps: number; // e.g. 2.0 .. 5.0
  minVoltage: number;
  maxVoltage: number;
  switchesTarget: [boolean, boolean, boolean];
  initialVoltage: number;
  initialResistance: number;
}

export interface TriangulationChallenge {
  kind: 'triangulation';
  titleAr: string;
  titleEn: string;
  gridSize: number; // 7x7
  targetX: number;
  targetY: number;
  beaconA: { x: number; y: number; dist: number; labelAr: string; labelEn: string };
  beaconB: { x: number; y: number; dist: number; labelAr: string; labelEn: string };
}

export type ScientificChallenge =
  | BridgeChallenge
  | OpticsChallenge
  | WaterChallenge
  | EnergyChallenge
  | TriangulationChallenge;

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateChallenge(preferred?: ChallengeKind): ScientificChallenge {
  const kinds: ChallengeKind[] = ['bridge', 'optics', 'water', 'energy', 'triangulation'];
  const kind = preferred ?? kinds[Math.floor(Math.random() * kinds.length)];

  if (kind === 'bridge') {
    const rivalMass = randInt(5, 10);
    const rivalDist = randInt(2, 5);
    const targetTorque = rivalMass * rivalDist;
    return {
      kind: 'bridge',
      titleAr: 'هندسة الجسور وتوازن العزم',
      titleEn: 'Bridge Truss Torque Balance',
      rivalMass,
      rivalDist,
      targetTorque,
      initialPlayerMass: 4,
      initialPlayerDist: 2,
    };
  }

  if (kind === 'optics') {
    const startRow = randInt(0, 1);
    const midCol = randInt(1, 2);
    const midRow = randInt(2, 3);
    // Laser goes East from (0, startRow) to (midCol, startRow) -> hits m1 ('\') -> goes South to (midCol, midRow) -> hits m2 ('\') -> goes East to (3, midRow)
    return {
      kind: 'optics',
      titleAr: 'مختبر البصريات وتوجيه الشعاع',
      titleEn: 'Optical Prism Beam Alignment',
      startRow,
      targetCol: 3,
      targetRow: midRow,
      m1: { col: midCol, row: startRow, targetSlash: '\\', initialSlash: '/' },
      m2: { col: midCol, row: midRow, targetSlash: '\\', initialSlash: '/' },
    };
  }

  if (kind === 'water') {
    const targetLevel = randInt(55, 75);
    const targetPurity = randInt(78, 92);
    return {
      kind: 'water',
      titleAr: 'موازنة تدفق وتنقية المياه',
      titleEn: 'Water Flow & Purity Balance',
      targetLevel,
      targetPurity,
      initialIntake: 35,
      initialFilter: 30,
      initialDrain: 60,
    };
  }

  if (kind === 'energy') {
    const targetV = randInt(12, 24);
    const targetR = randInt(4, 8);
    const targetAmps = Number((targetV / targetR).toFixed(1));
    return {
      kind: 'energy',
      titleAr: 'موازنة أحمال الشبكة الآمنة',
      titleEn: 'Safe Grid Load Balancing',
      targetAmps,
      minVoltage: 6,
      maxVoltage: 30,
      switchesTarget: [true, true, false],
      initialVoltage: 12,
      initialResistance: 10,
    };
  }

  // Triangulation on 7x7 grid (0..6)
  const targetX = randInt(2, 5);
  const targetY = randInt(2, 5);
  const beaconA = {
    x: 0,
    y: 0,
    dist: Math.hypot(targetX - 0, targetY - 0),
    labelAr: 'برج الأكاديمية (0,0)',
    labelEn: 'Academy Tower (0,0)',
  };
  const beaconB = {
    x: 6,
    y: 0,
    dist: Math.hypot(targetX - 6, targetY - 0),
    labelAr: 'المرصد الشرقي (6,0)',
    labelEn: 'East Beacon (6,0)',
  };
  return {
    kind: 'triangulation',
    titleAr: 'الملاحة والتثليث الجغرافي',
    titleEn: 'Coordinate Triangulation',
    gridSize: 7,
    targetX,
    targetY,
    beaconA,
    beaconB,
  };
}

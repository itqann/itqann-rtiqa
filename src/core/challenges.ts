export type DifficultyLevel = 'explorer' | 'scholar' | 'master';

export type ChallengeKind =
  | 'bridge'
  | 'optics'
  | 'water'
  | 'energy'
  | 'triangulation'
  | 'chemistry'
  | 'coding'
  | 'linguistics';

export const ALL_CHALLENGE_KINDS: readonly ChallengeKind[] = [
  'bridge',
  'optics',
  'water',
  'energy',
  'triangulation',
  'chemistry',
  'coding',
  'linguistics',
];

export interface BridgeChallenge {
  kind: 'bridge';
  difficulty: DifficultyLevel;
  titleAr: string;
  titleEn: string;
  rivalMass: number; // left load in kg (e.g. 5..12)
  rivalDist: number; // left distance in m (e.g. 2..6)
  targetTorque: number;
  initialPlayerDist: number;
  initialPlayerMass: number;
}

export interface OpticsChallenge {
  kind: 'optics';
  difficulty: DifficultyLevel;
  titleAr: string;
  titleEn: string;
  startRow: number;
  targetCol: number;
  targetRow: number;
  m1: { col: number; row: number; targetSlash: '/' | '\\'; initialSlash: '/' | '\\' };
  m2: { col: number; row: number; targetSlash: '/' | '\\'; initialSlash: '/' | '\\' };
}

export interface WaterChallenge {
  kind: 'water';
  difficulty: DifficultyLevel;
  titleAr: string;
  titleEn: string;
  targetLevel: number;
  targetPurity: number;
  initialIntake: number;
  initialFilter: number;
  initialDrain: number;
}

export interface EnergyChallenge {
  kind: 'energy';
  difficulty: DifficultyLevel;
  titleAr: string;
  titleEn: string;
  targetAmps: number;
  minVoltage: number;
  maxVoltage: number;
  switchesTarget: [boolean, boolean, boolean];
  initialVoltage: number;
  initialResistance: number;
}

export interface TriangulationChallenge {
  kind: 'triangulation';
  difficulty: DifficultyLevel;
  titleAr: string;
  titleEn: string;
  gridSize: number;
  targetX: number;
  targetY: number;
  beaconA: { x: number; y: number; dist: number; labelAr: string; labelEn: string };
  beaconB: { x: number; y: number; dist: number; labelAr: string; labelEn: string };
}

export interface ChemistryChallenge {
  kind: 'chemistry';
  difficulty: DifficultyLevel;
  titleAr: string;
  titleEn: string;
  formulaAr: string;
  formulaEn: string;
  targetPh: number; // 4.0 .. 9.5
  targetCatalyst: number; // 1 .. 5 drops
  initialBaseDrops: number; // 0..10
  initialAcidDrops: number; // 0..10
  initialCatalyst: number; // 0..5
}

export type RoverCommand = 'F' | 'L' | 'R';

export interface CodingChallenge {
  kind: 'coding';
  difficulty: DifficultyLevel;
  titleAr: string;
  titleEn: string;
  gridSize: number; // 5x5
  startX: number;
  startY: number;
  startDir: 0 | 1 | 2 | 3; // 0=East, 1=South, 2=West, 3=North
  goalX: number;
  goalY: number;
  obstacles: readonly [number, number][];
  maxSteps: number;
}

export interface LinguisticsChallenge {
  kind: 'linguistics';
  difficulty: DifficultyLevel;
  titleAr: string;
  titleEn: string;
  promptAr: string;
  promptEn: string;
  clueAr: string;
  clueEn: string;
  options: readonly { ar: string; en: string }[];
  correctIndex: number;
}

export type ScientificChallenge =
  | BridgeChallenge
  | OpticsChallenge
  | WaterChallenge
  | EnergyChallenge
  | TriangulationChallenge
  | ChemistryChallenge
  | CodingChallenge
  | LinguisticsChallenge;

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

const LINGUISTICS_BANK: readonly {
  level: DifficultyLevel;
  promptAr: string;
  promptEn: string;
  clueAr: string;
  clueEn: string;
  options: readonly { ar: string; en: string }[];
  correctIndex: number;
}[] = [
  {
    level: 'explorer',
    promptAr: 'ما الجذر اللغوي العربي المشترك لكلمة «الخوارزميات» (Algorithms)؟',
    promptEn: 'Which scholar gave his name to the word "Algorithm"?',
    clueAr: 'عالم رياضيات فذ من القرن التاسع الميلادي وضع أسس الجبر والحساب.',
    clueEn: 'A 9th-century mathematician who pioneered systematic algebra.',
    options: [
      { ar: 'محمد بن موسى الخوارزمي', en: 'Muhammad ibn Musa al-Khwarizmi' },
      { ar: 'ابن بطوطة', en: 'Ibn Battuta' },
      { ar: 'المتنبي', en: 'Al-Mutanabbi' },
      { ar: 'كليوباترا', en: 'Cleopatra' },
    ],
    correctIndex: 0,
  },
  {
    level: 'explorer',
    promptAr: 'أي معلم هندسي يمني قديم اشتهر بنظام الري الدقيق للزراعة في سبأ؟',
    promptEn: 'Which ancient Yemeni engineering marvel regulated Sabaean desert irrigation?',
    clueAr: 'بُني لاحتجاز السيول الموسمية وتوزيعها على الجنتين.',
    clueEn: 'Constructed to capture seasonal floods across ancient gardens.',
    options: [
      { ar: 'سد مأرب العظيم', en: 'Great Dam of Ma’rib' },
      { ar: 'منارة الإسكندرية', en: 'Lighthouse of Alexandria' },
      { ar: 'الأهرامات', en: 'Pyramids of Giza' },
      { ar: 'سور الصين', en: 'Great Wall' },
    ],
    correctIndex: 0,
  },
  {
    level: 'scholar',
    promptAr: 'في البصريات، أسّس الحسن بن الهيثم علم الضوء الحديث في كتابه الشهير:',
    promptEn: 'Ibn al-Haytham laid the foundations of experimental optics in his treatise:',
    clueAr: 'يُعرف باللاتينية باسم De Aspectibus ودرس فيه القمرة المظلمة.',
    clueEn: 'Known for studying the camera obscura and light refraction.',
    options: [
      { ar: 'القانون في الطب', en: 'Canon of Medicine' },
      { ar: 'كتاب المناظر', en: 'Book of Optics (Kitab al-Manazir)' },
      { ar: 'مقدمة ابن خلدون', en: 'Muqaddimah' },
      { ar: 'الزيج الصابئ', en: 'Al-Zij al-Sabi' },
    ],
    correctIndex: 1,
  },
  {
    level: 'scholar',
    promptAr: 'ما الأصل اللغوي العالمي لكلمة «Algebra» المستعملة في جميع لغات العالم؟',
    promptEn: 'What Arabic scientific term evolved into the English word "Algebra"?',
    clueAr: 'عنوان كتاب شهير في الحساب والمقابلة.',
    clueEn: 'Appears in the title of al-Khwarizmi’s book on balancing equations.',
    options: [
      { ar: 'الجَبر (استعادة التوازن)', en: 'Al-Jabr (Restoration / Balancing)' },
      { ar: 'الهندسة', en: 'Handasa' },
      { ar: 'الفلك', en: 'Falak' },
      { ar: 'البوصلة', en: 'Bawsala' },
    ],
    correctIndex: 0,
  },
  {
    level: 'master',
    promptAr: 'فكّ الشيفرة المعرفية: مدينة يمنية تاريخية صمدت ناطحات طينها عبر القرون، ما هي؟',
    promptEn: 'Heritage Cipher: Which historic Yemeni city is famed for ancient high-rise mudbrick towers?',
    clueAr: 'يُطلق عليها «مانهاتن الصحراء» في حضرموت.',
    clueEn: 'Nicknamed the "Manhattan of the Desert" in Hadhramaut.',
    options: [
      { ar: 'شبام حضرموت', en: 'Shibam Hadhramaut' },
      { ar: 'قرطبة', en: 'Cordoba' },
      { ar: 'بترا', en: 'Petra' },
      { ar: 'بابل', en: 'Babylon' },
    ],
    correctIndex: 0,
  },
  {
    level: 'master',
    promptAr: 'أي مصطلح كيميائي عالمي اشتُق من الكلمة العربية «القِلْي» المستخدمة في استخلاص الرماد؟',
    promptEn: 'Which chemistry term originates from the Arabic word "al-qaly" (plant ashes)?',
    clueAr: 'يمثل المواد التي ترفع درجة الحموضة فوق 7.',
    clueEn: 'Describes basic substances raising pH above 7.',
    options: [
      { ar: 'أكسجين (Oxygen)', en: 'Oxygen' },
      { ar: 'قلوي (Alkali)', en: 'Alkali' },
      { ar: 'نيترون (Neutron)', en: 'Neutron' },
      { ar: 'فوتون (Photon)', en: 'Photon' },
    ],
    correctIndex: 1,
  },
];

const CODING_LAYOUTS: readonly {
  level: DifficultyLevel;
  startX: number;
  startY: number;
  startDir: 0 | 1 | 2 | 3;
  goalX: number;
  goalY: number;
  obstacles: readonly [number, number][];
  maxSteps: number;
}[] = [
  {
    level: 'explorer',
    startX: 0,
    startY: 2,
    startDir: 0, // facing East
    goalX: 3,
    goalY: 1,
    obstacles: [
      [1, 1],
      [2, 3],
    ],
    maxSteps: 8,
  },
  {
    level: 'scholar',
    startX: 0,
    startY: 4,
    startDir: 3, // facing North
    goalX: 4,
    goalY: 1,
    obstacles: [
      [0, 1],
      [2, 2],
      [2, 3],
      [3, 1],
    ],
    maxSteps: 11,
  },
  {
    level: 'master',
    startX: 0,
    startY: 0,
    startDir: 0, // facing East
    goalX: 4,
    goalY: 4,
    obstacles: [
      [1, 0],
      [1, 1],
      [2, 3],
      [3, 2],
      [3, 4],
    ],
    maxSteps: 12,
  },
];

export function computeChemistryPh(baseDrops: number, acidDrops: number): number {
  const ph = 7 + (baseDrops - acidDrops) * 0.5;
  return Number(Math.max(1, Math.min(14, ph)).toFixed(1));
}

export function simulateRoverProgram(
  challenge: CodingChallenge,
  commands: readonly RoverCommand[],
): {
  path: [number, number][];
  finalX: number;
  finalY: number;
  finalDir: number;
  hitObstacle: boolean;
  reachedGoal: boolean;
} {
  let x = challenge.startX;
  let y = challenge.startY;
  let dir: number = challenge.startDir;
  const path: [number, number][] = [[x, y]];
  let hitObstacle = false;
  const obstacleSet = new Set(challenge.obstacles.map(([ox, oy]) => `${ox},${oy}`));

  const dirs: [number, number][] = [
    [1, 0], // East
    [0, 1], // South
    [-1, 0], // West
    [0, -1], // North
  ];

  for (const cmd of commands.slice(0, challenge.maxSteps)) {
    if (cmd === 'L') {
      dir = (dir + 3) % 4;
    } else if (cmd === 'R') {
      dir = (dir + 1) % 4;
    } else {
      const [dx, dy] = dirs[dir];
      const nx = x + dx;
      const ny = y + dy;
      if (
        nx < 0 ||
        nx >= challenge.gridSize ||
        ny < 0 ||
        ny >= challenge.gridSize ||
        obstacleSet.has(`${nx},${ny}`)
      ) {
        hitObstacle = true;
        break;
      }
      x = nx;
      y = ny;
      path.push([x, y]);
      if (x === challenge.goalX && y === challenge.goalY) {
        return { path, finalX: x, finalY: y, finalDir: dir, hitObstacle: false, reachedGoal: true };
      }
    }
  }
  return {
    path,
    finalX: x,
    finalY: y,
    finalDir: dir,
    hitObstacle,
    reachedGoal: !hitObstacle && x === challenge.goalX && y === challenge.goalY,
  };
}

export function generateChallenge(
  preferred?: ChallengeKind,
  difficulty: DifficultyLevel = 'scholar',
): ScientificChallenge {
  const kinds = ALL_CHALLENGE_KINDS;
  const kind = preferred ?? kinds[Math.floor(Math.random() * kinds.length)];

  if (kind === 'bridge') {
    const rivalMass = difficulty === 'explorer' ? randInt(4, 7) : difficulty === 'scholar' ? randInt(5, 10) : randInt(7, 12);
    const rivalDist = difficulty === 'explorer' ? randInt(2, 4) : randInt(2, 5);
    const targetTorque = rivalMass * rivalDist;
    return {
      kind: 'bridge',
      difficulty,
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
    return {
      kind: 'optics',
      difficulty,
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
    const targetLevel = difficulty === 'explorer' ? randInt(58, 68) : randInt(55, 76);
    const targetPurity = difficulty === 'explorer' ? 75 : difficulty === 'scholar' ? 84 : 90;
    return {
      kind: 'water',
      difficulty,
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
    const targetV = difficulty === 'explorer' ? 12 : randInt(12, 24);
    const targetR = difficulty === 'explorer' ? randInt(3, 6) : randInt(4, 8);
    const targetAmps = Number((targetV / targetR).toFixed(1));
    return {
      kind: 'energy',
      difficulty,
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

  if (kind === 'chemistry') {
    const targetPh = difficulty === 'explorer' ? 8.0 : difficulty === 'scholar' ? 8.5 : 5.5;
    const targetCatalyst = difficulty === 'explorer' ? 2 : difficulty === 'scholar' ? 3 : 4;
    return {
      kind: 'chemistry',
      difficulty,
      titleAr: 'مختبر الكيمياء وتوازن الحموضة',
      titleEn: 'Chemistry Lab Reaction Balance',
      formulaAr: 'اضبط قطرات المحلول القلوي والحمضي والمحفز للوصول إلى التفاعل المستقر',
      formulaEn: 'Balance Base drops, Acid drops, and Catalyst for stable reaction equilibrium',
      targetPh,
      targetCatalyst,
      initialBaseDrops: 2,
      initialAcidDrops: 2,
      initialCatalyst: 1,
    };
  }

  if (kind === 'coding') {
    const pool = CODING_LAYOUTS.filter((l) => l.level === difficulty);
    const layout = pool[0] ?? CODING_LAYOUTS[1];
    return {
      kind: 'coding',
      difficulty,
      titleAr: 'برمجة المستكشف الآلي',
      titleEn: 'Algorithmic Rover Routing',
      gridSize: 5,
      startX: layout.startX,
      startY: layout.startY,
      startDir: layout.startDir,
      goalX: layout.goalX,
      goalY: layout.goalY,
      obstacles: layout.obstacles,
      maxSteps: layout.maxSteps,
    };
  }

  if (kind === 'linguistics') {
    const matching = LINGUISTICS_BANK.filter((q) => q.level === difficulty);
    const pool = matching.length > 0 ? matching : LINGUISTICS_BANK;
    const item = pool[Math.floor(Math.random() * pool.length)];
    return {
      kind: 'linguistics',
      difficulty,
      titleAr: 'فك شيفرة الجذور والحضارة',
      titleEn: 'Roots & Heritage Cipher',
      promptAr: item.promptAr,
      promptEn: item.promptEn,
      clueAr: item.clueAr,
      clueEn: item.clueEn,
      options: item.options,
      correctIndex: item.correctIndex,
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
    difficulty,
    titleAr: 'الملاحة والتثليث الجغرافي',
    titleEn: 'Coordinate Triangulation',
    gridSize: 7,
    targetX,
    targetY,
    beaconA,
    beaconB,
  };
}

export function evaluateChallengeSolution(
  challenge: ScientificChallenge,
  answer: unknown,
): boolean {
  if (challenge.kind === 'bridge') {
    if (typeof answer === 'number') {
      return Math.abs(answer - challenge.targetTorque) <= 0.1;
    }
    if (answer && typeof answer === 'object') {
      const a = answer as { mass?: number; dist?: number };
      return Number(a.mass) * Number(a.dist) === challenge.targetTorque;
    }
    return false;
  }
  if (challenge.kind === 'energy') {
    return typeof answer === 'number' && Math.abs(answer - challenge.targetAmps) <= 0.15;
  }
  if (challenge.kind === 'chemistry') {
    if (!answer || typeof answer !== 'object') return false;
    const a = answer as { baseDrops?: number; acidDrops?: number; catalyst?: number };
    const ph = computeChemistryPh(Number(a.baseDrops) || 0, Number(a.acidDrops) || 0);
    return Math.abs(ph - challenge.targetPh) <= 0.1 && Number(a.catalyst) === challenge.targetCatalyst;
  }
  if (challenge.kind === 'coding') {
    if (!Array.isArray(answer)) return false;
    return simulateRoverProgram(challenge, answer as RoverCommand[]).reachedGoal;
  }
  if (challenge.kind === 'linguistics') {
    return Number(answer) === challenge.correctIndex;
  }
  if (challenge.kind === 'triangulation') {
    if (Array.isArray(answer) && answer.length === 2) {
      return Number(answer[0]) === challenge.targetX && Number(answer[1]) === challenge.targetY;
    }
    return false;
  }
  if (challenge.kind === 'water' && answer && typeof answer === 'object') {
    const a = answer as { intake?: number; filter?: number; drain?: number };
    const level = Math.max(0, Math.min(100, Math.round(50 + ((a.intake ?? 0) - (a.drain ?? 0)) * 0.65)));
    const purity = Math.max(0, Math.min(100, Math.round((a.filter ?? 0) * 0.85 + (100 - Math.abs((a.intake ?? 0) - 55)) * 0.25)));
    return Math.abs(level - challenge.targetLevel) <= 6 && purity >= challenge.targetPurity;
  }
  return false;
}

import { ChallengeKind } from '../core/challenges';

export interface BuildingFloor2 {
  readonly y: number;
  readonly stairsMinX: number;
  readonly stairsMaxX: number;
  readonly stairsMinZ: number;
  readonly stairsMaxZ: number;
  readonly deckMinX: number;
  readonly deckMaxX: number;
  readonly deckMinZ: number;
  readonly deckMaxZ: number;
}

export interface BuildingCollider {
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
  kind:
    | 'academy'
    | 'library'
    | 'lab'
    | 'tower'
    | 'house'
    | 'energy'
    | 'observatory'
    | 'home'
    | 'heritage'
    | 'skyport'
    | 'harbor'
    | 'market'
    | 'hospital'
    | 'farm'
    | 'factory'
    | 'vault'
    | 'cave';
  color: number;
  accent: number;
  enterable?: boolean;
  doorSide?: 'south' | 'north' | 'east' | 'west';
  floor2?: BuildingFloor2;
}

export interface RecallStationDef {
  id: string;
  x: number;
  z: number;
  nameAr: string;
  nameEn: string;
}

export interface WorldNpcDef {
  id: string;
  nameAr: string;
  nameEn: string;
  role: 'mentor' | 'scholar' | 'archaeologist' | 'attendant' | 'student' | 'citizen';
  homeX: number;
  homeZ: number;
  patrolRadius: number;
  challengeKind: ChallengeKind;
  questId: string;
  questTitleAr: string;
  questTitleEn: string;
  greetingAr: string;
  greetingEn: string;
  colorHex: string;
}

export interface WorldRelicDef {
  id: string;
  nameAr: string;
  nameEn: string;
  clueAr: string;
  clueEn: string;
  x: number;
  z: number;
  colorHex: string;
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
export const BRIDGE_X_CENTERS = [0, -34, 34, -84, 84] as const;
export const BRIDGE_HALF_WIDTH = 4.5;
export const TRAIN_LOOP_HALF_X = 110;
export const TRAIN_LOOP_HALF_Z = 110;

export interface SkyTrainStationDef {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly rotY: number;
  readonly accentHex: number;
  readonly nameAr: string;
  readonly nameEn: string;
}

export const WORLD_SKYTRAIN_STATIONS: readonly SkyTrainStationDef[] = [
  { id: 'st-north', x: 0, z: -115, rotY: 0, accentHex: 0x8b5cf6, nameAr: 'محطة قطار المرصد', nameEn: 'Observatory Rail Station' },
  { id: 'st-south', x: 0, z: 115, rotY: Math.PI, accentHex: 0xf59e0b, nameAr: 'محطة القطار الجنوبية', nameEn: 'South Village Station' },
  { id: 'st-east', x: 115, z: 0, rotY: -Math.PI / 2, accentHex: 0x10b981, nameAr: 'محطة وادي الرياضيات', nameEn: 'Math Valley Station' },
  { id: 'st-west', x: -115, z: 0, rotY: Math.PI / 2, accentHex: 0x0ea5e9, nameAr: 'محطة الميناء والطبيعة', nameEn: 'Harbor Sanctuary Station' },
];

export function getTrainPose(elapsedSeconds: number): { x: number; z: number; heading: number } {
  const perimeter = (TRAIN_LOOP_HALF_X * 2 + TRAIN_LOOP_HALF_Z * 2) * 2;
  const speed = 13.5; // smooth scenic electric metro speed
  let d = ((elapsedSeconds * speed) % perimeter + perimeter) % perimeter;
  const sideX = TRAIN_LOOP_HALF_X * 2;
  const sideZ = TRAIN_LOOP_HALF_Z * 2;

  if (d < sideX) {
    return { x: -TRAIN_LOOP_HALF_X + d, z: -TRAIN_LOOP_HALF_Z, heading: Math.PI / 2 };
  }
  d -= sideX;
  if (d < sideZ) {
    return { x: TRAIN_LOOP_HALF_X, z: -TRAIN_LOOP_HALF_Z + d, heading: 0 };
  }
  d -= sideZ;
  if (d < sideX) {
    return { x: TRAIN_LOOP_HALF_X - d, z: TRAIN_LOOP_HALF_Z, heading: -Math.PI / 2 };
  }
  d -= sideX;
  return { x: -TRAIN_LOOP_HALF_X, z: TRAIN_LOOP_HALF_Z - d, heading: Math.PI };
}

export const RECALL_STATIONS: readonly RecallStationDef[] = [
  { id: 'recall-academy', x: -16, z: 4, nameAr: 'محطة استدعاء الأكاديمية', nameEn: 'Academy Recall' },
  { id: 'recall-park', x: -34, z: 34, nameAr: 'محطة استدعاء الحديقة', nameEn: 'Eco-Park Recall' },
  { id: 'recall-labs', x: 34, z: -12, nameAr: 'محطة استدعاء المختبرات', nameEn: 'Labs Recall' },
];

export const WORLD_NPCS: readonly WorldNpcDef[] = [
  {
    id: 'npc-mentor-sanaa',
    nameAr: 'د. سلمى — مرشدة الأكاديمية',
    nameEn: 'Dr. Salma · Academy Mentor',
    role: 'mentor',
    homeX: 6,
    homeZ: 6,
    patrolRadius: 3.5,
    challengeKind: 'chemistry',
    questId: 'quest-chemistry-catalyst',
    questTitleAr: 'توازن المختبر الكيميائي',
    questTitleEn: 'Lab Reaction Calibration',
    greetingAr: 'مرحبًا أيها المستكشف! ساعدني في موازنة المحفز الكيميائي للأكاديمية.',
    greetingEn: 'Welcome Explorer! Help me stabilize the Academy chemistry catalyst.',
    colorHex: '#0d9488',
  },
  {
    id: 'npc-engineer-labs',
    nameAr: 'م. طارق — مهندس الروبوتات',
    nameEn: 'Eng. Tariq · Robotics Lead',
    role: 'scholar',
    homeX: 30,
    homeZ: -32,
    patrolRadius: 4.0,
    challengeKind: 'coding',
    questId: 'quest-rover-routing',
    questTitleAr: 'توجيه مركبة الاستكشاف الآلية',
    questTitleEn: 'Autonomous Rover Routing',
    greetingAr: 'المسبار ينتظر أوامر الحركة الآمنة لعبور حقل التجارب!',
    greetingEn: 'Our lab rover needs a clean command route across the test grid!',
    colorHex: '#0284c7',
  },
  {
    id: 'npc-arch-marib',
    nameAr: 'أ. همدان — باحث آثار سبأ',
    nameEn: 'Prof. Hamdan · Sabaean Historian',
    role: 'archaeologist',
    homeX: 52,
    homeZ: 58,
    patrolRadius: 3.8,
    challengeKind: 'linguistics',
    questId: 'quest-sabaean-cipher',
    questTitleAr: 'فك شيفرة الجذور والحضارة',
    questTitleEn: 'Sabaean Heritage Cipher',
    greetingAr: 'هذه الأعمدة الحجرية تحكي تاريخ المعرفة من اليمن إلى العالم.',
    greetingEn: 'These stone pillars chronicle science from Yemen to the world.',
    colorHex: '#d97706',
  },
  {
    id: 'npc-captain-harbor',
    nameAr: 'الربان ياسين — ميناء النهر',
    nameEn: 'Capt. Yassin · Harbor Master',
    role: 'attendant',
    homeX: -62,
    homeZ: 20,
    patrolRadius: 3.2,
    challengeKind: 'water',
    questId: 'quest-harbor-purifier',
    questTitleAr: 'موازنة محطة تحلية الميناء',
    questTitleEn: 'Harbor Water Purification',
    greetingAr: 'مياه الميناء تغذي الحديقة البيئية، لنتحقق من منسوبها ونقائها.',
    greetingEn: 'The harbor purifiers supply Eco Park—let us verify flow and purity.',
    colorHex: '#0ea5e9',
  },
  {
    id: 'npc-pilot-skyport',
    nameAr: 'القائدة ريم — ميناء السماء',
    nameEn: 'Capt. Reem · Sky-Port Control',
    role: 'attendant',
    homeX: 55,
    homeZ: -52,
    patrolRadius: 3.6,
    challengeKind: 'triangulation',
    questId: 'quest-skyport-nav',
    questTitleAr: 'معايرة إحداثيات الملاحة الجوية',
    questTitleEn: 'Skyship Navigation Triangulation',
    greetingAr: 'نحتاج تحديد موقع الإرسال الدقيق قبل إقلاع المنطاد القادم.',
    greetingEn: 'Help triangulate the beacon signal before the next Skyship departure.',
    colorHex: '#6366f1',
  },
  {
    id: 'npc-neighbor-home',
    nameAr: 'الجار كريم — حي المستكشفين',
    nameEn: 'Karim · Neighborhood Host',
    role: 'scholar',
    homeX: -28,
    homeZ: 48,
    patrolRadius: 2.8,
    challengeKind: 'energy',
    questId: 'quest-home-solar',
    questTitleAr: 'ضبط شبكة الطاقة الحيوية للحي',
    questTitleEn: 'Neighborhood Solar Grid Balance',
    greetingAr: 'منزلك في نهاية الساحة مفتوح دائمًا! لنظبط تيار الطاقة الشمسية معًا.',
    greetingEn: 'Your home is right across the plaza! Let us balance our solar feeder.',
    colorHex: '#10b981',
  },
  {
    id: 'npc-teacher-noura',
    nameAr: 'المعلمة نورة — مدرسة رتقاء الأساسية',
    nameEn: 'Teacher Noura · Foundations & Phonics',
    role: 'mentor',
    homeX: -12,
    homeZ: -8,
    patrolRadius: 3.0,
    challengeKind: 'linguistics',
    questId: 'quest-foundations-phonics',
    questTitleAr: 'إتقان مخارج الحروف وبناء الكلمات',
    questTitleEn: 'Phonics & Syllable Assembly Mastery',
    greetingAr: 'أهلًا بك في مدرسة رتقاء! أصوات الحروف ومخارجها مفتاح فك كل أسرار العلوم.',
    greetingEn: 'Welcome to Rtiqa School! Phonics and articulation unlock all scientific codices.',
    colorHex: '#ec4899',
  },
  {
    id: 'npc-optics-rayan',
    nameAr: 'د. ريان — مرصد البصريات والفلك',
    nameEn: 'Dr. Rayan · Optics & Observatory',
    role: 'scholar',
    homeX: -38,
    homeZ: -40,
    patrolRadius: 3.2,
    challengeKind: 'optics',
    questId: 'quest-observatory-refraction',
    questTitleAr: 'معايرة مرايا المرصد وانكسار الضوء',
    questTitleEn: 'Observatory Lens Refraction Calibration',
    greetingAr: 'الضوء يخبرنا بأسرار النجوم والمجرات البعيدة! لنضبط زوايا الانكسار في عدسات المرصد.',
    greetingEn: 'Light carries cosmic secrets of distant stars! Let us align the observatory lenses.',
    colorHex: '#8b5cf6',
  },
  {
    id: 'npc-merchant-souq',
    nameAr: 'التاجرة لبنى — سوق العلم والأرقام',
    nameEn: 'Merchant Lubna · Science Market',
    role: 'attendant',
    homeX: -14,
    homeZ: 40.5,
    patrolRadius: 2.6,
    challengeKind: 'bridge',
    questId: 'quest-souq-trade-scale',
    questTitleAr: 'معايرة ميزان السوق العلمي',
    questTitleEn: 'Science Market Scale Calibration',
    greetingAr: 'أهلًا بك في سوق العلم! نحتاج ضبط موازين التجارة والكتل بدقة رياضية.',
    greetingEn: 'Welcome to the Science Market! Let us balance trade masses and arithmetic ratios.',
    colorHex: '#f59e0b',
  },
  {
    id: 'npc-scholar-obs',
    nameAr: 'أ. مازن — مرصد الجامعة والفلك',
    nameEn: 'Prof. Mazen · University Observatory',
    role: 'mentor',
    homeX: 0,
    homeZ: -47.5,
    patrolRadius: 2.5,
    challengeKind: 'triangulation',
    questId: 'quest-university-cosmos',
    questTitleAr: 'تتبع مدارات المرصد والجامعة',
    questTitleEn: 'University Observatory Orbital Lock',
    greetingAr: 'مرحبًا بك في مرصد الجامعة المفتوح! ادخل القبة وتفقد الطابق العلوي والمنظار.',
    greetingEn: 'Welcome to the enterable University Observatory! Climb inside to inspect the upper dome deck.',
    colorHex: '#6366f1',
  },
  {
    id: 'npc-doctor-clinic',
    nameAr: 'د. سماح — المستشفى العلمي',
    nameEn: 'Dr. Samah · Science Clinic',
    role: 'mentor',
    homeX: -64,
    homeZ: -26,
    patrolRadius: 2.6,
    challengeKind: 'chemistry',
    questId: 'quest-clinic-biology',
    questTitleAr: 'فحص التوازن الحيوي بالعيادة',
    questTitleEn: 'Medical Clinic Bio-Balance',
    greetingAr: 'أهلًا بك في المستشفى العلمي! نفحص هنا الخلايا والغذاء والتركيز الحيوي بالعلم.',
    greetingEn: 'Welcome to the Science Medical Clinic! Here we test cellular biology and safe recovery.',
    colorHex: '#ec4899',
  },
  {
    id: 'npc-botanist-farm',
    nameAr: 'م. زيد — المزرعة الزجاجية',
    nameEn: 'Botanist Zaid · Smart Bio-Farm',
    role: 'scholar',
    homeX: 82,
    homeZ: -4,
    patrolRadius: 2.8,
    challengeKind: 'water',
    questId: 'quest-smart-farm',
    questTitleAr: 'توازن البناء الضوئي بالمزرعة',
    questTitleEn: 'Smart Greenhouse Photosynthesis',
    greetingAr: 'المزرعة الزجاجية تربط وادي الرياضيات بالزراعة الذكية! تفقد القناطر ثم ادخل المزرعة.',
    greetingEn: 'Our Smart Greenhouse blends Math Valley aqueducts with hydroponic ecology!',
    colorHex: '#10b981',
  },
  {
    id: 'npc-chief-factory',
    nameAr: 'م. منصور — المصنع النظيف',
    nameEn: 'Eng. Mansour · Harbor Eco-Factory',
    role: 'attendant',
    homeX: -94,
    homeZ: 24,
    patrolRadius: 2.8,
    challengeKind: 'bridge',
    questId: 'quest-eco-factory',
    questTitleAr: 'تصنيع مرشحات المياه النظيفة',
    questTitleEn: 'Clean Eco-Factory Filtration',
    greetingAr: 'مصنعنا النظيف يعمل بطاقة الرياح والمياه لتطوير معدات تنقية النهر والمدينة.',
    greetingEn: 'Our Clean Eco-Factory uses wind energy to build safe purifiers for the whole city.',
    colorHex: '#0ea5e9',
  },
  {
    id: 'npc-keeper-vault',
    nameAr: 'الباحث قيس — المختبر السري',
    nameEn: 'Keeper Qays · Quantum Vault',
    role: 'archaeologist',
    homeX: 84,
    homeZ: -77,
    patrolRadius: 2.2,
    challengeKind: 'coding',
    questId: 'quest-hidden-vault',
    questTitleAr: 'فك شيفرة المختبر السري المخفي',
    questTitleEn: 'Hidden Quantum Vault Decryption',
    greetingAr: 'لقد عثرت على المختبر المخفي في أقصى الشمال الشرقي! شيفرته مرتبطة بملحمة النور الكبرى.',
    greetingEn: 'You discovered the hidden north-east Quantum Vault! Its terminal links to the Grand Light Odyssey.',
    colorHex: '#a855f7',
  },
  {
    id: 'npc-geologist-cave',
    nameAr: 'د. سامي — مرشد الكهف البلوري',
    nameEn: 'Dr. Sami · Crystal Cave Geologist',
    role: 'archaeologist',
    homeX: -24,
    homeZ: -77.5,
    patrolRadius: 2.5,
    challengeKind: 'optics',
    questId: 'quest-crystal-cave',
    questTitleAr: 'رنين البلورات وانكسار الضوء بالكهف',
    questTitleEn: 'Crystal Cave Quartz Acoustics & Optics',
    greetingAr: 'أهلًا بك في الكهف البلوري شمالًا! ادخل الغرفة الجبلية وافحص رنين الكوارتز الصافي.',
    greetingEn: 'Welcome to the Crystal Cave! Step inside the mountain chamber to inspect pure quartz resonance.',
    colorHex: '#2dd4bf',
  },
  {
    id: 'npc-student-yara',
    nameAr: 'الطالبة يارا — مسار الأكاديمية',
    nameEn: 'Student Yara · Academy Commuter',
    role: 'student',
    homeX: -31,
    homeZ: 51,
    patrolRadius: 3.0,
    challengeKind: 'linguistics',
    questId: 'quest-student-literacy-club',
    questTitleAr: 'مراجعة الكلمات والتأسيس مع الطلبة',
    questTitleEn: 'Student Literacy & Syllable Club',
    greetingAr: 'أسير كل صباح من الحي السكني إلى الأكاديمية ثم المكتبة — هل راجعت الحروف اليوم؟',
    greetingEn: 'Walking daily from the Home Quarter to Academy and Library — ready for a quick literacy warm-up?',
    colorHex: '#f59e0b',
  },
  {
    id: 'npc-student-zaid',
    nameAr: 'الطالب زيد — نادي الروبوتات',
    nameEn: 'Student Zaid · Coding Apprentice',
    role: 'student',
    homeX: -22,
    homeZ: 38,
    patrolRadius: 3.0,
    challengeKind: 'coding',
    questId: 'quest-student-coding-club',
    questTitleAr: 'خوارزميات نادي الطلبة الصباحي',
    questTitleEn: 'Morning Student Coding Club',
    greetingAr: 'أنتقل بين سوق العلم ومختبر الروبوتات لاختبار مسار المسبار الذكي!',
    greetingEn: 'Commuting between Science Market and Robotics Hub to test rover routing!',
    colorHex: '#38bdf8',
  },
  {
    id: 'npc-citizen-amira',
    nameAr: 'أميرة — منسقة القرية والحديقة',
    nameEn: 'Amira · Village Community Host',
    role: 'citizen',
    homeX: -48,
    homeZ: 52,
    patrolRadius: 3.2,
    challengeKind: 'water',
    questId: 'quest-village-oasis-care',
    questTitleAr: 'حماية ممر القرية والنهر',
    questTitleEn: 'Village Bridge & River Stewardship',
    greetingAr: 'مرحبًا بك في أحياء رتقاء! تفقّد نُزُل القرية الجنوبية وجسر العبور نحو الميناء.',
    greetingEn: 'Welcome to our living quarters! Check out the South Village Inn and riverfront promenade.',
    colorHex: '#10b981',
  },
];

export const WORLD_RELICS: readonly WorldRelicDef[] = [
  {
    id: 'relic-sabaean-sundial',
    nameAr: 'مزولة مأرب الشمسية',
    nameEn: 'Ma’rib Solar Dial Relic',
    clueAr: 'ساحة أطلال سبأ الأثرية',
    clueEn: 'Sabaean Heritage Courtyard',
    x: 62,
    z: 60,
    colorHex: '#f59e0b',
  },
  {
    id: 'relic-observatory-astrolabe',
    nameAr: 'أسطرلاب المرصد الفلكي',
    nameEn: 'Observatory Celestial Astrolabe',
    clueAr: 'أمام المرصد الجبلي شمالًا',
    clueEn: 'Northern Mountain Observatory',
    x: 0,
    z: -66,
    colorHex: '#a78bfa',
  },
  {
    id: 'relic-harbor-sextant',
    nameAr: 'سدس الملاح التراثي',
    nameEn: 'Harbor Mariner Sextant',
    clueAr: 'رصيف ميناء النهر الغربي',
    clueEn: 'West River Harbor Pier',
    x: -70,
    z: 14,
    colorHex: '#38bdf8',
  },
  {
    id: 'relic-skyport-compass',
    nameAr: 'بوصلة الملاح الجوي',
    nameEn: 'Sky-Port Aero Compass',
    clueAr: 'منصة ميناء السماء الشمالية الشرقية',
    clueEn: 'North-East Sky-Port Helipad',
    x: 64,
    z: -48,
    colorHex: '#14b8a6',
  },
  {
    id: 'relic-library-codex',
    nameAr: 'مخطوطة بيت الحكمة',
    nameEn: 'House of Wisdom Codex',
    clueAr: 'قاعة المكتبة الكبرى',
    clueEn: 'Inside Grand Library Hall',
    x: -40,
    z: -28,
    colorHex: '#fbbf24',
  },
  {
    id: 'relic-farm-emerald-seed',
    nameAr: 'بذرة الزمرد الحيوية',
    nameEn: 'Emerald Bio-Seed Crystal',
    clueAr: 'المزرعة الزجاجية بوادي الرياضيات شرقًا',
    clueEn: 'Inside Smart Bio-Farm East Valley',
    x: 92,
    z: -4,
    colorHex: '#10b981',
  },
  {
    id: 'relic-quantum-prism',
    nameAr: 'منشور المختبر الكمي السري',
    nameEn: 'Hidden Quantum Vault Prism',
    clueAr: 'المختبر السري المخفي شمال شرق الجبال',
    clueEn: 'Inside Hidden Quantum Vault NE Ridge',
    x: 84,
    z: -86,
    colorHex: '#a855f7',
  },
  {
    id: 'relic-crystal-quartz',
    nameAr: 'بلورة الكوارتز الصافية',
    nameEn: 'Mountain Cave Quartz Crystal',
    clueAr: 'داخل الكهف البلوري في الجبال الشمالية',
    clueEn: 'Inside the Northern Crystal Cave Chamber',
    x: -24,
    z: -86,
    colorHex: '#2dd4bf',
  },
  {
    id: 'relic-village-lantern',
    nameAr: 'فانوس القرية والتأسيس',
    nameEn: 'South Village Knowledge Lantern',
    clueAr: 'ساحة نُزُل القرية الجنوبية الغربية',
    clueEn: 'South-West Village Pavilion Courtyard',
    x: -64,
    z: 75,
    colorHex: '#fbbf24',
  },
];

export const CITY_BUILDINGS: readonly BuildingCollider[] = [
  // Enterable Grand Science Academy (2-story interior + staircase + walkable rooftop!)
  {
    id: 'academy-main',
    x: 0,
    z: -6,
    halfW: 10.5,
    halfD: 8.5,
    height: 7.4,
    kind: 'academy',
    color: 0xe6e4db,
    accent: 0x0d9488,
    enterable: true,
    doorSide: 'south',
    floor2: {
      y: 3.45,
      stairsMinX: -9.5,
      stairsMaxX: -6.8,
      stairsMinZ: -2.0,
      stairsMaxZ: 4.5,
      deckMinX: -9.8,
      deckMaxX: 9.8,
      deckMinZ: -7.8,
      deckMaxZ: -2.0,
    },
  },
  // Enterable Grand Library Hall (2-story archive balcony + interior stairs)
  {
    id: 'lib-main',
    x: -40,
    z: -28,
    halfW: 9.0,
    halfD: 7.0,
    height: 7.0,
    kind: 'library',
    color: 0xdccfc0,
    accent: 0xb45309,
    enterable: true,
    doorSide: 'south',
    floor2: {
      y: 3.35,
      stairsMinX: -8.1,
      stairsMaxX: -5.6,
      stairsMinZ: -1.5,
      stairsMaxZ: 4.0,
      deckMinX: -8.3,
      deckMaxX: 8.3,
      deckMinZ: -6.3,
      deckMaxZ: -1.5,
    },
  },
  // Enterable Innovation Lab Pavilion (2-story robotics observation deck)
  {
    id: 'lab-hangar',
    x: 32,
    z: -44,
    halfW: 8.5,
    halfD: 6.5,
    height: 6.8,
    kind: 'lab',
    color: 0xc9d4d8,
    accent: 0x06b6d4,
    enterable: true,
    doorSide: 'south',
    floor2: {
      y: 3.25,
      stairsMinX: -7.6,
      stairsMaxX: -5.2,
      stairsMinZ: -1.4,
      stairsMaxZ: 3.8,
      deckMinX: -7.8,
      deckMaxX: 7.8,
      deckMinZ: -5.8,
      deckMaxZ: -1.4,
    },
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
  // Enterable Private Player Home ("منزل المستكشف") with live Trophy & Furniture showcase!
  {
    id: 'player-home',
    x: -36,
    z: 56,
    halfW: 6.8,
    halfD: 5.8,
    height: 5.6,
    kind: 'home',
    color: 0xede6d8,
    accent: 0xf59e0b,
    enterable: true,
    doorSide: 'north',
  },
  // Enterable Sabaean Heritage Archaeological Pavilion
  {
    id: 'heritage-pavilion',
    x: 62,
    z: 60,
    halfW: 6.4,
    halfD: 5.6,
    height: 5.8,
    kind: 'heritage',
    color: 0xdfd0b4,
    accent: 0xd97706,
    enterable: true,
    doorSide: 'west',
  },

  // Surrounding solid architectural skyline + Sky-Port + Harbor Port
  { id: 'academy-east', x: 16, z: -12, halfW: 4.2, halfD: 4.2, height: 9.5, kind: 'lab', color: 0xcbd7dc, accent: 0x0ea5e9 },
  { id: 'academy-west', x: -16, z: -12, halfW: 4.2, halfD: 4.2, height: 9.0, kind: 'library', color: 0xd9d2c4, accent: 0xd97706 },
  { id: 'lib-annex', x: -57, z: -18, halfW: 5, halfD: 6, height: 7.5, kind: 'house', color: 0xd7dfe2, accent: 0x3b82f6 },
  { id: 'lib-hall', x: -28, z: -48, halfW: 6, halfD: 5, height: 12, kind: 'tower', color: 0xb9ccd4, accent: 0x0284c7 },
  { id: 'lab-tower-1', x: 42, z: -26, halfW: 6, halfD: 6, height: 20, kind: 'tower', color: 0x8ea7b5, accent: 0x06b6d4 },
  { id: 'lab-tower-2', x: 56, z: -16, halfW: 5.5, halfD: 5.5, height: 15, kind: 'lab', color: 0xaabcc6, accent: 0x14b8a6 },
  // Enterable University & Astronomical Observatory Hall (2-story planetarium gallery!)
  {
    id: 'obs-base',
    x: 0,
    z: -56,
    halfW: 6.4,
    halfD: 6.0,
    height: 7.4,
    kind: 'observatory',
    color: 0xd8dce0,
    accent: 0xf59e0b,
    enterable: true,
    doorSide: 'south',
    floor2: {
      y: 3.3,
      stairsMinX: -5.6,
      stairsMaxX: -3.5,
      stairsMinZ: -1.2,
      stairsMaxZ: 3.5,
      deckMinX: -5.7,
      deckMaxX: 5.7,
      deckMinZ: -5.3,
      deckMaxZ: -1.2,
    },
  },
  // Enterable Science Market Hall ("سوق العلم والمعرفة") across residential avenue from Home
  {
    id: 'market-souq',
    x: -14,
    z: 48,
    halfW: 6.4,
    halfD: 5.0,
    height: 5.6,
    kind: 'market',
    color: 0xe6d8c3,
    accent: 0xd97706,
    enterable: true,
    doorSide: 'north',
  },
  // NEW Enterable Science Medical Clinic & Biology Wing
  {
    id: 'hospital-clinic',
    x: -74,
    z: -26,
    halfW: 7.5,
    halfD: 6.0,
    height: 6.6,
    kind: 'hospital',
    color: 0xf1f5f9,
    accent: 0xec4899,
    enterable: true,
    doorSide: 'east',
  },
  // NEW Enterable Smart Bio-Farm Greenhouse in Math Valley
  {
    id: 'farm-greenhouse',
    x: 92,
    z: -4,
    halfW: 8.0,
    halfD: 6.5,
    height: 6.2,
    kind: 'farm',
    color: 0xdcfce7,
    accent: 0x10b981,
    enterable: true,
    doorSide: 'west',
  },
  // NEW Enterable Harbor Clean Eco-Factory
  {
    id: 'harbor-factory',
    x: -94,
    z: 34,
    halfW: 8.5,
    halfD: 6.5,
    height: 6.8,
    kind: 'factory',
    color: 0xcbd5e1,
    accent: 0x0ea5e9,
    enterable: true,
    doorSide: 'north',
  },
  // NEW Enterable Hidden Quantum Vault Lab in North-East Ridge
  {
    id: 'secret-vault-lab',
    x: 84,
    z: -86,
    halfW: 6.5,
    halfD: 5.5,
    height: 5.6,
    kind: 'vault',
    color: 0x1e293b,
    accent: 0xa855f7,
    enterable: true,
    doorSide: 'south',
  },
  // Enterable Mountain Crystal Geology Cave in Northern Ridge
  {
    id: 'cave-geology',
    x: -24,
    z: -86,
    halfW: 6.5,
    halfD: 5.5,
    height: 5.2,
    kind: 'cave',
    color: 0x334155,
    accent: 0x2dd4bf,
    enterable: true,
    doorSide: 'south',
  },
  { id: 'skyport-terminal', x: 64, z: -60, halfW: 6.2, halfD: 4.8, height: 7.2, kind: 'skyport', color: 0xcfe2eb, accent: 0x0284c7 },
  { id: 'harbor-warehouse', x: -64, z: 26, halfW: 5.2, halfD: 4.5, height: 5.8, kind: 'harbor', color: 0xd4c9b8, accent: 0x0ea5e9 },
  { id: 'energy-sub', x: 60, z: 46, halfW: 4.5, halfD: 4.5, height: 6.0, kind: 'energy', color: 0xadc2c8, accent: 0xf59e0b },
  { id: 'civic-1', x: -54, z: 34, halfW: 5, halfD: 5, height: 8.5, kind: 'house', color: 0xd8dad6, accent: 0x10b981 },
  { id: 'civic-2-west', x: -54, z: 58, halfW: 5.2, halfD: 4.2, height: 6.6, kind: 'house', color: 0xe2dfd5, accent: 0xf59e0b },
  { id: 'civic-4', x: 18, z: 50, halfW: 5.5, halfD: 4.5, height: 12.5, kind: 'tower', color: 0xaabdc5, accent: 0x14b8a6 },
  // Outer Region Skyline Landmarks
  { id: 'math-valley-tower', x: 96, z: -38, halfW: 5.2, halfD: 5.2, height: 14.0, kind: 'tower', color: 0xb8d4cc, accent: 0x10b981 },
  { id: 'heritage-south-keep', x: 86, z: 86, halfW: 5.5, halfD: 4.8, height: 8.4, kind: 'heritage', color: 0xdfd0b4, accent: 0xd97706 },
  { id: 'clinic-west-annex', x: -94, z: -46, halfW: 5.0, halfD: 4.5, height: 7.5, kind: 'house', color: 0xe2e8f0, accent: 0xec4899 },
  { id: 'south-village-inn', x: -72, z: 82, halfW: 5.2, halfD: 4.4, height: 6.2, kind: 'house', color: 0xede6d8, accent: 0xf59e0b },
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
 * Returns walkable ground height (handles interior 2nd-floor staircases/balconies
 * AND exterior rooftop ramps on enterable buildings!).
 */
export function getWalkableElevation(x: number, z: number, currentY = 0): number {
  for (const b of CITY_BUILDINGS) {
    if (!b.enterable) continue;
    // Interior 2nd-floor staircase + upper balcony deck!
    if (b.floor2 && currentY < b.height - 0.8) {
      const f2 = b.floor2;
      const lx = x - b.x;
      const lz = z - b.z;
      const eps = 1e-4;
      if (lx >= f2.stairsMinX - eps && lx <= f2.stairsMaxX + eps && lz >= f2.stairsMinZ - eps && lz <= f2.stairsMaxZ + eps) {
        const t = (f2.stairsMaxZ - lz) / Math.max(0.2, f2.stairsMaxZ - f2.stairsMinZ);
        const h = Math.max(0, Math.min(f2.y, t * f2.y));
        return h < 1e-4 ? 0 : h > f2.y - 1e-4 ? f2.y : h;
      }
      if (currentY >= f2.y - 1.2 && lx >= f2.deckMinX - eps && lx <= f2.deckMaxX + eps && lz >= f2.deckMinZ - eps && lz <= f2.deckMaxZ + eps) {
        return f2.y;
      }
    }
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

export type VehicleKind = 'shuttle' | 'school-bus' | 'eco-car' | 'bike' | 'boat';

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

export const TRAFFIC_INTERSECTIONS: readonly { x: number; z: number }[] = [
  { x: -22.5, z: 26 },
  { x: 22.5, z: 26 },
  { x: -22.5, z: -21 },
  { x: 22.5, z: -21 },
];

export const VEHICLE_PATHS_INITIAL: readonly RoadVehiclePath[] = [
  { id: 'bus-1', axis: 'x', laneOffset: 24.4, dir: 1, speed: 9.2, color: 0xf59e0b, kind: 'school-bus', pos: -18 },
  { id: 'v1', axis: 'x', laneOffset: 24.5, dir: 1, speed: 9.2, color: 0x10b981, kind: 'shuttle', pos: -52 },
  { id: 'v2', axis: 'x', laneOffset: 27.6, dir: -1, speed: 12.2, color: 0xe11d48, kind: 'eco-car', pos: 28 },
  { id: 'v3', axis: 'x', laneOffset: -19.5, dir: 1, speed: 10.6, color: 0x0ea5e9, kind: 'eco-car', pos: -12 },
  { id: 'bus-2', axis: 'z', laneOffset: 24.1, dir: -1, speed: 8.5, color: 0xfbbf24, kind: 'school-bus', pos: 46 },
  { id: 'v4', axis: 'x', laneOffset: -22.5, dir: -1, speed: 14, color: 0x2dd4bf, kind: 'bike', pos: 38 },
  { id: 'v5', axis: 'z', laneOffset: 20.9, dir: 1, speed: 13.5, color: 0x6366f1, kind: 'bike', pos: -32 },
  { id: 'v6', axis: 'z', laneOffset: -22.5, dir: -1, speed: 9.5, color: 0xe2e8f0, kind: 'eco-car', pos: 22 },
  // Outer regional transit loop vehicles (Math Valley, Clinic, Harbor, Farm)
  { id: 'bus-3', axis: 'z', laneOffset: -84, dir: 1, speed: 9.0, color: 0xf59e0b, kind: 'school-bus', pos: -42 },
  { id: 'v7', axis: 'z', laneOffset: 84, dir: -1, speed: 11.4, color: 0x10b981, kind: 'eco-car', pos: 36 },
  { id: 'v8', axis: 'x', laneOffset: -70, dir: 1, speed: 13.0, color: 0x06b6d4, kind: 'bike', pos: -24 },
  // Driveable River Boats!
  { id: 'boat-1', axis: 'x', laneOffset: RIVER_Z_CENTER, dir: 1, speed: 7.5, color: 0x0284c7, kind: 'boat', pos: -16 },
  { id: 'boat-2', axis: 'x', laneOffset: RIVER_Z_CENTER, dir: -1, speed: 7.5, color: 0xf97316, kind: 'boat', pos: 18 },
];

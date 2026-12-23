import { ScientificDiscipline } from './scientificCombatEngine';

export type KnowledgeDomainId =
  | 'math'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'languages'
  | 'engineering'
  | 'coding'
  | 'geography'
  | 'history'
  | 'astronomy';

export interface KnowledgeDomainDef {
  id: KnowledgeDomainId;
  nameAr: string;
  nameEn: string;
  icon: string;
  colorHex: string;
  combatDiscipline: ScientificDiscipline;
  schoolStationId: string;
  descriptionAr: string;
  descriptionEn: string;
}

export interface KnowledgeNodeChallenge {
  promptAr: string;
  promptEn: string;
  options: { id: string; ar: string; en: string; visualSymbol: string }[];
  correctId: string;
  hintAr: string;
  hintEn: string;
}

export interface KnowledgeNodeDef {
  id: string;
  domainId: KnowledgeDomainId;
  unitNumber: number; // 1..4+
  tier: 1 | 2 | 3 | 4; // 1: Zero/Kids audio-first -> 4: Advanced synthesis
  prerequisites: string[];
  titleAr: string;
  titleEn: string;
  visualSymbol: string;
  audioCueAr: string;
  audioCueEn: string;
  explainAr: string;
  explainEn: string;
  experimentAr: string;
  experimentEn: string;
  combatUnlockAr: string;
  combatUnlockEn: string;
  challenge: KnowledgeNodeChallenge;
}

export interface KnowledgeNodeProgress {
  completedAt: number;
  bestAccuracy: number;
  experimentsDone: number;
  appliedInCombat: number;
}

export type KnowledgeProgressMap = Record<string, KnowledgeNodeProgress>;

export type NodeAvailability = 'locked' | 'available' | 'completed';

const DOMAIN_REGISTRY: KnowledgeDomainDef[] = [
  {
    id: 'math',
    nameAr: 'الرياضيات والمنطق العددي',
    nameEn: 'Mathematics & Vectors',
    icon: '∑',
    colorHex: '#2dd4bf',
    combatDiscipline: 'math_geo',
    schoolStationId: 'lab-math',
    descriptionAr: 'من العدّ المرئي البسيط إلى المتجهات والهندسة الدفاعية.',
    descriptionEn: 'From visual counting to vectors and defensive geometry.',
  },
  {
    id: 'physics',
    nameAr: 'الفيزياء والطاقة',
    nameEn: 'Physics & Electromagnetism',
    icon: '⚡',
    colorHex: '#eab308',
    combatDiscipline: 'electricity',
    schoolStationId: 'lab-electricity',
    descriptionAr: 'الكهرباء والبصريات والمغناطيسية والميكانيكا التفاعلية.',
    descriptionEn: 'Electricity, optics, magnetism, and interactive mechanics.',
  },
  {
    id: 'chemistry',
    nameAr: 'الكيمياء والمحاليل',
    nameEn: 'Chemistry & Solutions',
    icon: '⚗',
    colorHex: '#10b981',
    combatDiscipline: 'chemistry',
    schoolStationId: 'lab-chemistry',
    descriptionAr: 'الحالات الفيزيائية والأحماض والقواعد والتفاعلات المتزنة.',
    descriptionEn: 'States of matter, pH balance, and safe chemical reactions.',
  },
  {
    id: 'biology',
    nameAr: 'الأحياء والبيئة',
    nameEn: 'Biology & Ecosystems',
    icon: '🌿',
    colorHex: '#4ade80',
    combatDiscipline: 'biology',
    schoolStationId: 'lab-biology',
    descriptionAr: 'الكائنات الحية والبناء الضوئي والتوازن البيئي والشفاء الجماعي.',
    descriptionEn: 'Living cells, photosynthesis, ecosystems, and team recovery.',
  },
  {
    id: 'languages',
    nameAr: 'اللغات والتواصل',
    nameEn: 'Languages & Logic',
    icon: '🔤',
    colorHex: '#a78bfa',
    combatDiscipline: 'language_logic',
    schoolStationId: 'lab-coding',
    descriptionAr: 'الحروف والأصوات والكلمات والتركيب المنطقي متعدد اللغات.',
    descriptionEn: 'Phonetics, vocabulary roots, and multilingual reasoning.',
  },
  {
    id: 'engineering',
    nameAr: 'الهندسة والتصميم',
    nameEn: 'Engineering & Structures',
    icon: '⚙',
    colorHex: '#fb923c',
    combatDiscipline: 'mechanics',
    schoolStationId: 'lab-mechanics',
    descriptionAr: 'الروافع والاتزان الهيكلي وتصميم الجسور والأدوات العلمية.',
    descriptionEn: 'Levers, structural torque, bridges, and modular tools.',
  },
  {
    id: 'coding',
    nameAr: 'البرمجة والخوارزميات',
    nameEn: 'Coding & Algorithms',
    icon: '⌘',
    colorHex: '#8b5cf6',
    combatDiscipline: 'language_logic',
    schoolStationId: 'lab-coding',
    descriptionAr: 'التسلسل المنطقي والشروط والحلقات وتفكيك الأنماط.',
    descriptionEn: 'Sequencing, conditionals, loops, and tactical ciphers.',
  },
  {
    id: 'geography',
    nameAr: 'الجغرافيا والملاحة',
    nameEn: 'Geography & Navigation',
    icon: '🧭',
    colorHex: '#0ea5e9',
    combatDiscipline: 'math_geo',
    schoolStationId: 'lab-math',
    descriptionAr: 'الاتجاهات والإحداثيات والمناخ والتضاريس الميدانية.',
    descriptionEn: 'Bearings, triangulation, weather systems, and terrain tactics.',
  },
  {
    id: 'history',
    nameAr: 'التاريخ والحضارات',
    nameEn: 'History & Civilization',
    icon: '🏛',
    colorHex: '#f59e0b',
    combatDiscipline: 'language_logic',
    schoolStationId: 'lab-coding',
    descriptionAr: 'الخطوط الزمنية واكتشافات العلماء وحفظ التراث المعرفي.',
    descriptionEn: 'Timelines, scientific heritage, and historical reasoning.',
  },
  {
    id: 'astronomy',
    nameAr: 'الفلك والفضاء',
    nameEn: 'Astronomy & Space',
    icon: '🪐',
    colorHex: '#38bdf8',
    combatDiscipline: 'optics',
    schoolStationId: 'lab-optics',
    descriptionAr: 'المدارات والجاذبية وتحليل أطياف النجوم عن بُعد.',
    descriptionEn: 'Orbits, gravity, and stellar spectrum optics analysis.',
  },
];

const NODE_REGISTRY: KnowledgeNodeDef[] = [
  // 1. MATH (4 linked units)
  {
    id: 'math-u1',
    domainId: 'math',
    unitNumber: 1,
    tier: 1,
    prerequisites: [],
    titleAr: 'العدّ البصري والمقارنة',
    titleEn: 'Visual Counting & Sets',
    visualSymbol: '1+2=3',
    audioCueAr: 'استمع وعدّ المكعبات: مجموعتان من ثلاث وحدات تساوي ستًا.',
    audioCueEn: 'Listen and count blocks: two groups of three equal six.',
    explainAr: 'الجمع يعني ضم مجموعات متساوية أو مختلفة في عدد واحد واضح.',
    explainEn: 'Addition combines groups of units into a single exact total.',
    experimentAr: 'رتّب 3 وحدات طاقة مع 4 وحدات لفتح بوابة المختبر الأولى.',
    experimentEn: 'Combine 3 energy cubes with 4 cubes to power the first lab gate.',
    combatUnlockAr: 'أساس قوة الحاجز الهندسي (المستوى 1)',
    combatUnlockEn: 'Unlocks Foundation Vector Shield (Tier 1)',
    challenge: {
      promptAr: 'لديك 3 خلايا ضوئية وأضفت إليها 4 خلايا، كم المجموع؟',
      promptEn: 'You have 3 light cells and add 4 more. What is the total?',
      options: [
        { id: 'a', ar: '6 خلايا', en: '6 cells', visualSymbol: '6' },
        { id: 'b', ar: '7 خلايا', en: '7 cells', visualSymbol: '7' },
        { id: 'c', ar: '8 خلايا', en: '8 cells', visualSymbol: '8' },
      ],
      correctId: 'b',
      hintAr: 'ابدأ من العدد 4 ثم عدّ ثلاث خطوات للأمام: 5، 6، ...',
      hintEn: 'Start at 4 and count three steps forward: 5, 6, ...',
    },
  },
  {
    id: 'math-u2',
    domainId: 'math',
    unitNumber: 2,
    tier: 2,
    prerequisites: ['math-u1'],
    titleAr: 'النسب والضرب المتوازن',
    titleEn: 'Ratios & Balanced Scaling',
    visualSymbol: '× / %',
    audioCueAr: 'الضرب يكرر المجموعة نفسها عدة مرات لتقدير الكميات بسرعة.',
    audioCueEn: 'Multiplication repeats an equal group to scale resources fast.',
    explainAr: 'النسبة تقارن بين قيمتين وتحافظ على توازن الخلطات والدوائر.',
    explainEn: 'Ratios compare two quantities and keep formulas balanced.',
    experimentAr: 'اضبط نسبة الطاقة 3:1 لتغذية ثلاث محطات بالتساوي.',
    experimentEn: 'Scale a 3:1 ratio to feed three stations equally.',
    combatUnlockAr: 'توسيع نصف قطر القبة الهندسية +15%',
    combatUnlockEn: 'Widens Vector Barrier radius by +15%',
    challenge: {
      promptAr: 'إذا كان كل درع يستهلك 6 وحدات طاقة، فكم نحتاج لـ 4 دروع؟',
      promptEn: 'If 1 shield needs 6 energy units, how much do 4 shields need?',
      options: [
        { id: 'a', ar: '20 وحدة', en: '20 units', visualSymbol: '20' },
        { id: 'b', ar: '24 وحدة', en: '24 units', visualSymbol: '24' },
        { id: 'c', ar: '28 وحدة', en: '28 units', visualSymbol: '28' },
      ],
      correctId: 'b',
      hintAr: 'اجمع العدد 6 أربع مرات: 6 + 6 + 6 + 6.',
      hintEn: 'Add 6 four times: 6 + 6 + 6 + 6.',
    },
  },
  {
    id: 'math-u3',
    domainId: 'math',
    unitNumber: 3,
    tier: 3,
    prerequisites: ['math-u2'],
    titleAr: 'المتجهات وزوايا الحماية',
    titleEn: 'Vectors & Shield Geometry',
    visualSymbol: '📐',
    audioCueAr: 'المتجه يملك مقدارًا واتجاهًا، وبه نوجّه القبة والأشعة بدقة.',
    audioCueEn: 'A vector has magnitude and direction to orient shields accurately.',
    explainAr: 'في المثلث القائم، يحدد طولا الضلعين القائمين المسافة القطرية عبر فيثاغورس.',
    explainEn: 'Right-triangle legs determine diagonal distance via Pythagoras.',
    experimentAr: 'احسب المسافة المباشرة بين برجين يبعدان 3م شرقًا و4م شمالًا.',
    experimentEn: 'Compute direct distance between towers 3m east and 4m north.',
    combatUnlockAr: 'ترقية درع الفريق: +20% امتصاص للمتجهات',
    combatUnlockEn: 'Tier 2 Vector Dome: +20% ally shield absorption',
    challenge: {
      promptAr: 'مثلث قائم أضلاعه 3 م و4 م، ما طول الوتر المباشر؟',
      promptEn: 'A right triangle has legs 3m and 4m. What is the hypotenuse?',
      options: [
        { id: 'a', ar: '5 م', en: '5 m', visualSymbol: '5m' },
        { id: 'b', ar: '7 م', en: '7 m', visualSymbol: '7m' },
        { id: 'c', ar: '12 م', en: '12 m', visualSymbol: '12m' },
      ],
      correctId: 'a',
      hintAr: 'احسب جذر (3×3 + 4×4) = جذر (9 + 16).',
      hintEn: 'Compute sqrt(3*3 + 4*4) = sqrt(9 + 16).',
    },
  },
  {
    id: 'math-u4',
    domainId: 'math',
    unitNumber: 4,
    tier: 4,
    prerequisites: ['math-u3'],
    titleAr: 'الاحتمالات والنمذجة التكتيكية',
    titleEn: 'Probability & Tactical Modeling',
    visualSymbol: '🎲',
    audioCueAr: 'حساب الاحتمال يساعدك على اختيار الزاوية والموقع الأعلى نجاحًا.',
    audioCueEn: 'Probability helps you choose high-success routes and angles.',
    explainAr: 'الاحتمال يساوي عدد النتائج المطلوبة مقسومًا على إجمالي النتائج الممكنة.',
    explainEn: 'Probability equals favorable outcomes divided by total possible outcomes.',
    experimentAr: 'اختر الاستراتيجية ذات الاحتمال الأعلى لتقليل استهلاك التركيز.',
    experimentEn: 'Select the route with highest expected focus efficiency.',
    combatUnlockAr: 'المستوى 3: قبة متجهات مزدوجة ومقاومة للتبديد',
    combatUnlockEn: 'Tier 3: Reinforced Vector Dome resists mist break',
    challenge: {
      promptAr: 'في ساحة بها 10 بطاريات منها 4 شمسية، ما احتمال سحب بطارية شمسية؟',
      promptEn: 'Out of 10 cells, 4 are solar. What is the chance of picking solar?',
      options: [
        { id: 'a', ar: '25%', en: '25%', visualSymbol: '1/4' },
        { id: 'b', ar: '40%', en: '40%', visualSymbol: '4/10' },
        { id: 'c', ar: '60%', en: '60%', visualSymbol: '6/10' },
      ],
      correctId: 'b',
      hintAr: 'اقسم 4 على 10 وحوّل الناتج إلى نسبة مئوية.',
      hintEn: 'Divide 4 by 10 and convert to a percentage.',
    },
  },

  // 2. PHYSICS
  {
    id: 'phys-u1',
    domainId: 'physics',
    unitNumber: 1,
    tier: 1,
    prerequisites: [],
    titleAr: 'الدائرة المغلقة والموصلات',
    titleEn: 'Closed Circuits & Conductors',
    visualSymbol: '🔋',
    audioCueAr: 'لكي يضيء المصباح يجب أن يكتمل المسار عبر مادة موصلة.',
    audioCueEn: 'A bulb lights only when a conductive loop is fully closed.',
    explainAr: 'المعادن والماء المالح توصل الشحنات، بينما المطاط والخشب الجاف يعزلانها.',
    explainEn: 'Metals and mineralized water conduct charges; rubber insulates.',
    experimentAr: 'أكمل الدائرة ولاحظ أثر الرطوبة على سرعة الانتقال الكهربائي.',
    experimentEn: 'Close the loop and observe moisture boost on conductivity.',
    combatUnlockAr: 'أساس قوس الكهرباء (المستوى 1)',
    combatUnlockEn: 'Unlocks Foundation Electric Arc (Tier 1)',
    challenge: {
      promptAr: 'أي وسط يضاعف انتقال القوس الكهربائي بين الأهداف المتجاورة؟',
      promptEn: 'Which environment strengthens electric arc conduction?',
      options: [
        { id: 'a', ar: 'المطاط الجاف', en: 'Dry rubber', visualSymbol: '🧱' },
        { id: 'b', ar: 'الماء والمطر', en: 'Water & Rain', visualSymbol: '💧' },
        { id: 'c', ar: 'الفراغ التام', en: 'Empty vacuum', visualSymbol: '⬛' },
      ],
      correctId: 'b',
      hintAr: 'فكّر في المادة التي تسمح للشحنات بالانتقال عبر النهر والمطر.',
      hintEn: 'Think which substance lets charge travel in rivers and rain.',
    },
  },
  {
    id: 'phys-u2',
    domainId: 'physics',
    unitNumber: 2,
    tier: 2,
    prerequisites: ['phys-u1'],
    titleAr: 'قانون أوم وحماية الشبكة',
    titleEn: 'Ohm Law & Grid Balance',
    visualSymbol: 'Ω',
    audioCueAr: 'التيار يساوي الجهد مقسومًا على المقاومة (I = V / R).',
    audioCueEn: 'Current equals voltage divided by resistance (I = V / R).',
    explainAr: 'زيادة المقاومة تحدّ من التيار الزائد وتحمي الأجهزة من الحمل المفرط.',
    explainEn: 'Increasing resistance limits surge current and protects circuits.',
    experimentAr: 'وازن الجهد والمقاومة لمنع هبوط طاقة الشبكة.',
    experimentEn: 'Balance voltage and resistance to prevent grid overload.',
    combatUnlockAr: 'زيادة تفريغ درع المنافس عبر القوس الكهربائي +25%',
    combatUnlockEn: 'Tier 2 Arc drains +25% extra rival shield',
    challenge: {
      promptAr: 'إذا كان الجهد 24 فولت والمقاومة 6 أوم، كم يبلغ شدة التيار؟',
      promptEn: 'With 24V voltage and 6 Ohm resistance, what is the current?',
      options: [
        { id: 'a', ar: '4 أمبير', en: '4 A', visualSymbol: '4A' },
        { id: 'b', ar: '18 أمبير', en: '18 A', visualSymbol: '18A' },
        { id: 'c', ar: '144 أمبير', en: '144 A', visualSymbol: '144A' },
      ],
      correctId: 'a',
      hintAr: 'استخدم I = V ÷ R: اقسم 24 على 6.',
      hintEn: 'Apply I = V / R: divide 24 by 6.',
    },
  },
  {
    id: 'phys-u3',
    domainId: 'physics',
    unitNumber: 3,
    tier: 3,
    prerequisites: ['phys-u2'],
    titleAr: 'البصريات وانكسار الضوء',
    titleEn: 'Optics & Refraction Angles',
    visualSymbol: '🔦',
    audioCueAr: 'المرآة تعكس الضوء بنفس الزاوية، والعدسة تكسر مساره بدقة.',
    audioCueEn: 'Mirrors reflect at equal angles; lenses bend light beams.',
    explainAr: 'الارتفاع العالي يمنح شعاع البصريات خط رؤية أطول، بينما الضباب يشتته.',
    explainEn: 'High rooftops extend optics line-of-sight; fog scatters beams.',
    experimentAr: 'اضبط زاوية المرآة للالتفاف حول الحاجز دون خسارة الشدة.',
    experimentEn: 'Set the mirror angle to route around cover cleanly.',
    combatUnlockAr: 'مدى شعاع البصريات +15% وكشف الأعداء خلف الغطاء',
    combatUnlockEn: 'Prism beam gains +15% reach and longer target reveal',
    challenge: {
      promptAr: 'إذا سقط شعاع ضوئي بزاوية 35 درجة على مرآة مستوية، فبأي زاوية ينعكس؟',
      promptEn: 'If light hits a flat mirror at 35 degrees, what is the reflection angle?',
      options: [
        { id: 'a', ar: '70 درجة', en: '70 deg', visualSymbol: '70°' },
        { id: 'b', ar: '35 درجة', en: '35 deg', visualSymbol: '35°' },
        { id: 'c', ar: '90 درجة', en: '90 deg', visualSymbol: '90°' },
      ],
      correctId: 'b',
      hintAr: 'قانون الانعكاس: زاوية السقوط تساوي دائمًا زاوية الانعكاس.',
      hintEn: 'Reflection law: angle of incidence always equals reflection angle.',
    },
  },
  {
    id: 'phys-u4',
    domainId: 'physics',
    unitNumber: 4,
    tier: 4,
    prerequisites: ['phys-u3'],
    titleAr: 'المغناطيسية والطاقة الحركية',
    titleEn: 'Electromagnetism & Impulse',
    visualSymbol: '🧲',
    audioCueAr: 'تغيّر المجال المغناطيسي يولّد تيارًا، والسرعة تضاعف الزخم الحركي.',
    audioCueEn: 'Changing magnetic flux induces current; velocity amplifies momentum.',
    explainAr: 'الدفع السريع مع التنافر المغناطيسي يسيطر على المسافات ويمنع الاقتراب.',
    explainEn: 'Kinetic momentum paired with magnetic flux controls combat spacing.',
    experimentAr: 'تحقق من تفاعل السرعة والكتلة أثناء الاندفاع الحركي.',
    experimentEn: 'Verify mass × velocity kinetic momentum scaling.',
    combatUnlockAr: 'المستوى 3: قوس كهربائي يتفرع لهدف إضافي ثالث',
    combatUnlockEn: 'Tier 3: Electric Arc chains to a 3rd nearby rival',
    challenge: {
      promptAr: 'عند مضاعفة سرعة الاندفاع مع ثبات الكتلة، ماذا يحدث لكمية الحركة (p=mv)؟',
      promptEn: 'Doubling velocity at constant mass does what to momentum (p = mv)?',
      options: [
        { id: 'a', ar: 'تقل للنصف', en: 'Halves', visualSymbol: '÷2' },
        { id: 'b', ar: 'تتضاعف مرتين', en: 'Doubles', visualSymbol: '×2' },
        { id: 'c', ar: 'تبقى ثابتة', en: 'Stays same', visualSymbol: '=1' },
      ],
      correctId: 'b',
      hintAr: 'انظر إلى العلاقة الخطية في المعادلة p = m × v.',
      hintEn: 'Check the linear relation in p = m × v.',
    },
  },

  // 3. CHEMISTRY
  {
    id: 'chem-u1',
    domainId: 'chemistry',
    unitNumber: 1,
    tier: 1,
    prerequisites: [],
    titleAr: 'حالات المادة الثلاث',
    titleEn: 'States of Matter',
    visualSymbol: '🧊',
    audioCueAr: 'المادة قد تكون صلبة كالثلج، أو سائلة كالماء، أو غازية كالبخار.',
    audioCueEn: 'Matter shifts between solid ice, liquid water, and gas vapor.',
    explainAr: 'التسخين يزيد حركة الجزيئات فيتحول الصلب إلى سائل ثم غاز.',
    explainEn: 'Heat increases particle motion from solid to liquid to vapor.',
    experimentAr: 'راقب تشتت البخار عند ارتفاع الحرارة.',
    experimentEn: 'Observe vapor diffusion rates as temperature shifts.',
    combatUnlockAr: 'أساس سحابة التفاعل الآمنة (المستوى 1)',
    combatUnlockEn: 'Unlocks Safe Reaction Mist (Tier 1)',
    challenge: {
      promptAr: 'ماذا نسمي تحوّل الماء السائل إلى بخار غازي بالحرارة؟',
      promptEn: 'What is the shift from liquid water to gas vapor called?',
      options: [
        { id: 'a', ar: 'التجمّد', en: 'Freezing', visualSymbol: '❄' },
        { id: 'b', ar: 'التبخّر', en: 'Evaporation', visualSymbol: '♨' },
        { id: 'c', ar: 'التكثّف', en: 'Condensation', visualSymbol: '💧' },
      ],
      correctId: 'b',
      hintAr: 'تذكّر ما يحدث للماء على سطح ساخن تحت الشمس.',
      hintEn: 'Think of warm water rising into vapor under sunlight.',
    },
  },
  {
    id: 'chem-u2',
    domainId: 'chemistry',
    unitNumber: 2,
    tier: 2,
    prerequisites: ['chem-u1'],
    titleAr: 'مقياس الحموضة والتعادل pH',
    titleEn: 'pH Scale & Neutralization',
    visualSymbol: '🧪',
    audioCueAr: 'القيمة 7 تعادل نقي، أقل من 7 حمضي، وأعلى من 7 قاعدي.',
    audioCueEn: 'pH 7 is neutral, below 7 acidic, above 7 basic.',
    explainAr: 'موازنة الحمض والقاعدة تعيد المحلول لدرجة تعادل آمنة.',
    explainEn: 'Balancing acid and base brings a solution to safe neutralization.',
    experimentAr: 'اضبط القطرات في المختبر للوصول إلى pH 7.0 تمامًا.',
    experimentEn: 'Balance drops in the lab to reach an exact pH of 7.0.',
    combatUnlockAr: 'إضعاف درع المنافس الكيميائي +15%',
    combatUnlockEn: 'Tier 2 Mist dissolves shields +15% faster',
    challenge: {
      promptAr: 'محلول درجة حموضته pH = 4، ماذا نضيف للوصول للتعادل الآمن (7)؟',
      promptEn: 'A solution has pH 4. What moves it toward safe neutral pH 7?',
      options: [
        { id: 'a', ar: 'محلول قاعدي متزن', en: 'Balanced base drops', visualSymbol: '⚗+' },
        { id: 'b', ar: 'المزيد من الحمض القوي', en: 'More strong acid', visualSymbol: '🍋' },
        { id: 'c', ar: 'تعتيم الإضاءة', en: 'Dimming lights', visualSymbol: '🌑' },
      ],
      correctId: 'a',
      hintAr: 'الرقم 4 أقل من 7، لذا نحتاج مكونًا يرفع قيمة pH.',
      hintEn: '4 is below 7, so choose what raises the pH upward.',
    },
  },
  {
    id: 'chem-u3',
    domainId: 'chemistry',
    unitNumber: 3,
    tier: 3,
    prerequisites: ['chem-u2'],
    titleAr: 'المحاليل والمحفزات الآمنة',
    titleEn: 'Catalysts & Diffusion Control',
    visualSymbol: '🫧',
    audioCueAr: 'المحفز يسرّع التفاعل الآمن دون أن يُستهلك هو نفسه.',
    audioCueEn: 'A catalyst accelerates a reaction without being consumed.',
    explainAr: 'في الهواء الساكن تبقى السحابة مركّزة، بينما الرياح تشتتها أسرع.',
    explainEn: 'Calm air keeps reaction zones denser; wind disperses mist faster.',
    experimentAr: 'اختبر سرعة تفكيك حاجز خصم باستخدام محفز متوازن.',
    experimentEn: 'Test how catalysts break rival barriers reliably.',
    combatUnlockAr: 'سحابة التفاعل تخترق القباب الهندسية بشكل أسرع',
    combatUnlockEn: 'Mist weakens Vector Barriers faster on contact',
    challenge: {
      promptAr: 'ما وظيفة المحفّز (Catalyst) داخل التجربة الكيميائية؟',
      promptEn: 'What does a catalyst do in a chemical reaction?',
      options: [
        { id: 'a', ar: 'يُبطئ التفاعل تمامًا', en: 'Stops reaction completely', visualSymbol: '🛑' },
        { id: 'b', ar: 'يسرّع التفاعل دون استهلاكه', en: 'Speeds reaction without being consumed', visualSymbol: '⚡' },
        { id: 'c', ar: 'يحوّل الماء إلى صخر', en: 'Turns water to rock', visualSymbol: '🪨' },
      ],
      correctId: 'b',
      hintAr: 'هو عامل مساعد يقلل طاقة التنشيط المطلوبة للتفاعل.',
      hintEn: 'It acts as a helper that lowers activation energy.',
    },
  },
  {
    id: 'chem-u4',
    domainId: 'chemistry',
    unitNumber: 4,
    tier: 4,
    prerequisites: ['chem-u3'],
    titleAr: 'تخزين الطاقة والبطاريات النظيفة',
    titleEn: 'Clean Electrochemical Cells',
    visualSymbol: '⚡⚗',
    audioCueAr: 'تحويل الطاقة الكيميائية المتوازنة إلى كهرباء يغذي الروبوت والدروع.',
    audioCueEn: 'Balanced electrochemistry converts chemical energy cleanly.',
    explainAr: 'البطارية تضم قطبين ومحلولًا موصلًا لتوليد جهد مستقر.',
    explainEn: 'A cell pairs two electrodes with an electrolyte for steady voltage.',
    experimentAr: 'ادمج الكيمياء مع الكهرباء لتفوّق تآزري في المواجهة.',
    experimentEn: 'Combine Chemistry with Electricity for tactical synergy.',
    combatUnlockAr: 'المستوى 3: سحابة التفاعل تمنحك شحن درع جزئي +12',
    combatUnlockEn: 'Tier 3: Deploying Mist recovers +12 personal shield',
    challenge: {
      promptAr: 'كيف تشتغل البطارية الكيميائية النظيفة لإمداد الأدوات بالطاقة؟',
      promptEn: 'How does a clean chemical cell power scientific tools?',
      options: [
        { id: 'a', ar: 'بتفاعل أكسدة واختزال بين قطبين', en: 'Redox reaction between electrodes', visualSymbol: '🔋' },
        { id: 'b', ar: 'بتلوين الغلاف فقط', en: 'Painting the casing', visualSymbol: '🎨' },
        { id: 'c', ar: 'بالتصفيق الصوتي', en: 'Clapping hands', visualSymbol: '👏' },
      ],
      correctId: 'a',
      hintAr: 'الأمر يعتمد على انتقال الإلكترونات بين القطب السالب والموجب.',
      hintEn: 'It depends on electron transfer between two electrodes.',
    },
  },

  // 4. BIOLOGY
  {
    id: 'bio-u1',
    domainId: 'biology',
    unitNumber: 1,
    tier: 1,
    prerequisites: [],
    titleAr: 'أجزاء النبات والنمو',
    titleEn: 'Plant Growth & Roots',
    visualSymbol: '🌱',
    audioCueAr: 'الجذر يشرب الماء، والساق يرفعه، والورقة تصنع الغذاء بالضوء.',
    audioCueEn: 'Roots drink water, stems lift it, and leaves make food with light.',
    explainAr: 'كل نبات يحتاج ماءً وضوءًا وتربة نظيفة ليعيش وينتج الأكسجين.',
    explainEn: 'Plants need water, sunlight, and clean soil to produce oxygen.',
    experimentAr: 'وازن الماء والضوء لإحياء حديقة المدرسة.',
    experimentEn: 'Balance water and light to grow the school garden.',
    combatUnlockAr: 'أساس حقل الازدهار الحيوي (المستوى 1)',
    combatUnlockEn: 'Unlocks Foundation Ecosystem Bloom (Tier 1)',
    challenge: {
      promptAr: 'أي جزء في النبات يمتص الماء والأملاح من التربة؟',
      promptEn: 'Which part of a plant absorbs water from soil?',
      options: [
        { id: 'a', ar: 'الجذور', en: 'Roots', visualSymbol: '🌿' },
        { id: 'b', ar: 'البتلات فقط', en: 'Petals only', visualSymbol: '🌸' },
        { id: 'c', ar: 'اللحاء الجاف', en: 'Dry bark', visualSymbol: '🪵' },
      ],
      correctId: 'a',
      hintAr: 'ابحث عن الجزء الموجود تحت سطح التربة.',
      hintEn: 'Look for the part anchored beneath the soil.',
    },
  },
  {
    id: 'bio-u2',
    domainId: 'biology',
    unitNumber: 2,
    tier: 2,
    prerequisites: ['bio-u1'],
    titleAr: 'البناء الضوئي والأكسجين',
    titleEn: 'Photosynthesis & Oxygen',
    visualSymbol: '☀🍃',
    audioCueAr: 'يمتص النبات الضوء وثاني أكسيد الكربون ليطلق أكسجينًا نقيًا.',
    audioCueEn: 'Leaves absorb sunlight and CO2 to release fresh oxygen.',
    explainAr: 'الكلوروفيل الأخضر يحوّل طاقة الشمس إلى غذاء وسكر يبني الخلايا.',
    explainEn: 'Chlorophyll turns sunlight into glucose energy for growth.',
    experimentAr: 'راقب ارتفاع نقاء الهواء عند تشغيل البناء الضوئي.',
    experimentEn: 'Measure air purity rise during active photosynthesis.',
    combatUnlockAr: 'شفاء الفريق داخل الازدهار +20%',
    combatUnlockEn: 'Tier 2 Bloom heals allies +20% faster',
    challenge: {
      promptAr: 'ما الغاز الحيوي الذي تطلقه النباتات أثناء البناء الضوئي نهارًا؟',
      promptEn: 'Which vital gas do plants release during daytime photosynthesis?',
      options: [
        { id: 'a', ar: 'الأكسجين', en: 'Oxygen', visualSymbol: 'O₂' },
        { id: 'b', ar: 'النيون', en: 'Neon', visualSymbol: 'Ne' },
        { id: 'c', ar: 'الهيليوم', en: 'Helium', visualSymbol: 'He' },
      ],
      correctId: 'a',
      hintAr: 'هو الغاز الذي نتنفسه جميعًا للحفاظ على التركيز والحياة.',
      hintEn: 'It is the gas humans breathe to stay alive and focused.',
    },
  },
  {
    id: 'bio-u3',
    domainId: 'biology',
    unitNumber: 3,
    tier: 3,
    prerequisites: ['bio-u2'],
    titleAr: 'الخلية وتنقية البيئة',
    titleEn: 'Cell Biology & Cleansing',
    visualSymbol: '🧬',
    audioCueAr: 'النواة تنظم الخلية، والغشاء الخلوي يسمح بدخول المفيد ويمنع الضار.',
    audioCueEn: 'Nuclei coordinate cells while membranes filter nutrients.',
    explainAr: 'الأغشية الانتقائية والترشيح الحيوي تبدد الملوثات والسحب الحمضية.',
    explainEn: 'Selective membranes and bio-filtration neutralize chemical clouds.',
    experimentAr: 'استخدم المرشح الحيوي لتنقية منطقة سحابة كيميائية.',
    experimentEn: 'Use bio-filtration to cleanse a contaminated mist zone.',
    combatUnlockAr: 'تبديد سحب الخصوم وتقوية مناعة الفريق',
    combatUnlockEn: 'Neutralizes rival mist zones over wider area',
    challenge: {
      promptAr: 'ما وظيفة الغشاء البلازمي حول الخلية الحية؟',
      promptEn: 'What is the role of the cell membrane?',
      options: [
        { id: 'a', ar: 'تنظيم مرور المواد للداخل والخارج', en: 'Controls entry & exit of substances', visualSymbol: '🛡' },
        { id: 'b', ar: 'تحطيم الخلية فورًا', en: 'Breaks the cell', visualSymbol: '💥' },
        { id: 'c', ar: 'إصدار أصوات عالية', en: 'Emits loud noise', visualSymbol: '🔊' },
      ],
      correctId: 'a',
      hintAr: 'يشبه بوابة ذكية تختار ما يدخل وما يخرج.',
      hintEn: 'Think of a selective gate deciding what passes through.',
    },
  },
  {
    id: 'bio-u4',
    domainId: 'biology',
    unitNumber: 4,
    tier: 4,
    prerequisites: ['bio-u3'],
    titleAr: 'الشبكات البيئية والتوازن الحيوي',
    titleEn: 'Food Webs & Symbiosis',
    visualSymbol: '🌐🌿',
    audioCueAr: 'التكافل بين الكائنات يحافظ على استقرار النظام البيئي بأكمله.',
    audioCueEn: 'Symbiosis between species stabilizes the entire ecosystem.',
    explainAr: 'تنوّع الأدوار في الفريق العلمي يحاكي التوازن التكافلي في الطبيعة.',
    explainEn: 'Complementary squad roles mirror ecological symbiosis.',
    experimentAr: 'صمّم فريقًا متكامل الأدوار (حماية + دعم + تحليل).',
    experimentEn: 'Compose a balanced team synergy (Barrier + Support + Pulse).',
    combatUnlockAr: 'المستوى 3: الازدهار يرفع درع الفريق وتركيزه معًا',
    combatUnlockEn: 'Tier 3: Bloom restores both Focus & Shield to allies',
    challenge: {
      promptAr: 'لماذا ينهار النظام البيئي عند اختفاء الكائنات المنتجة (النباتات)؟',
      promptEn: 'Why does an ecosystem destabilize if producers disappear?',
      options: [
        { id: 'a', ar: 'لأنها المصدر الأساسي للغذاء والطاقة', en: 'They form the base of food & energy', visualSymbol: '🌱⚡' },
        { id: 'b', ar: 'لأن الصخور تذوب وحدها', en: 'Rocks melt instantly', visualSymbol: '🪨' },
        { id: 'c', ar: 'لا يتأثر شيء إطلاقًا', en: 'Nothing changes', visualSymbol: '➖' },
      ],
      correctId: 'a',
      hintAr: 'جميع السلاسل الغذائية تبدأ من الكائنات التي تصنع غذاءها بنفسها.',
      hintEn: 'Every food chain starts with organisms making their own food.',
    },
  },

  // 5. LANGUAGES
  {
    id: 'lang-u1',
    domainId: 'languages',
    unitNumber: 1,
    tier: 1,
    prerequisites: [],
    titleAr: 'الأصوات والحروف وبناء الكلمة',
    titleEn: 'Phonetics & Word Building',
    visualSymbol: 'أ ب ت',
    audioCueAr: 'اسمع صوت الحرف: الباء مع الفتحة تُنطق بَ مثل بيت وباب.',
    audioCueEn: 'Listen to the letter sound: B as in Book and Bridge.',
    explainAr: 'ربط الصوت بالشكل والمثال الحقيقي يساعد الأطفال وغير القارئين على القراءة بثقة.',
    explainEn: 'Linking sounds to letter shapes builds reading confidence from zero.',
    experimentAr: 'اختر الكلمة المطابقة للصوت والشكل البصري.',
    experimentEn: 'Match the spoken word to its exact visual icon.',
    combatUnlockAr: 'أساس نبضة التفكيك اللغوي (المستوى 1)',
    combatUnlockEn: 'Unlocks Foundation Cipher Disrupt (Tier 1)',
    challenge: {
      promptAr: 'أي كلمة تبدأ بحرف «ق» وتدل على القراءة والمعرفة؟',
      promptEn: 'Which word means learning from written pages (starts with B)?',
      options: [
        { id: 'a', ar: 'قلم / كتاب 📖', en: 'Book 📖', visualSymbol: '📖' },
        { id: 'b', ar: 'سحابة ☁', en: 'Cloud ☁', visualSymbol: '☁' },
        { id: 'c', ar: 'جبل ⛰', en: 'Mountain ⛰', visualSymbol: '⛰' },
      ],
      correctId: 'a',
      hintAr: 'ابحث عن الرمز المرتبط بالقراءة والمدرسة.',
      hintEn: 'Look for the symbol used for reading in class.',
    },
  },
  {
    id: 'lang-u2',
    domainId: 'languages',
    unitNumber: 2,
    tier: 2,
    prerequisites: ['lang-u1'],
    titleAr: 'الجذور اللغوية والمرادفات',
    titleEn: 'Word Roots & Synonyms',
    visualSymbol: 'ع-ل-م',
    audioCueAr: 'من جذر ع-ل-م نشتق عِلم وعالِم ومعلم ومعلومة.',
    audioCueEn: 'From root SCI we build Science, Scientist, and Scientific.',
    explainAr: 'فهم جذر الكلمة يمكّنك من تفسير مصطلحات جديدة دون حفظ أعمى.',
    explainEn: 'Knowing roots lets you decode unfamiliar words naturally.',
    experimentAr: 'استخرج الكلمات المنتمية لجذر واحد في لغات العالم.',
    experimentEn: 'Group related terms sharing one scientific root.',
    combatUnlockAr: 'إطالة كشف الخصم عبر التشفير اللغوي +1.5ث',
    combatUnlockEn: 'Tier 2 Cipher reveals targets for +1.5s longer',
    challenge: {
      promptAr: 'أي كلمة عربية اشتُق منها مصطلح (Algebra) عالميًا؟',
      promptEn: 'Which Arabic term gave the world the word "Algebra"?',
      options: [
        { id: 'a', ar: 'الجَبر (استعادة التوازن)', en: 'Al-Jabr (Restoration)', visualSymbol: '⚖' },
        { id: 'b', ar: 'البحر', en: 'Al-Bahr', visualSymbol: '🌊' },
        { id: 'c', ar: 'السحاب', en: 'Al-Sahab', visualSymbol: '☁' },
      ],
      correctId: 'a',
      hintAr: 'مؤلف الكتاب هو العالم الخوارزمي حول توازن المعادلات.',
      hintEn: 'Think of Al-Khwarizmi balancing equations.',
    },
  },
  {
    id: 'lang-u3',
    domainId: 'languages',
    unitNumber: 3,
    tier: 3,
    prerequisites: ['lang-u2'],
    titleAr: 'الترجمة العلمية والربط السياقي',
    titleEn: 'Scientific Context & Translation',
    visualSymbol: '🌍💬',
    audioCueAr: 'السياق يحدد المعنى الدقيق للمصطلح بين العربية والإنجليزية وغيرها.',
    audioCueEn: 'Context locks the exact scientific meaning across languages.',
    explainAr: 'الوضوح اللغوي يمنع الالتباس أثناء التعاون الجماعي العالمي.',
    explainEn: 'Clear bilingual precision strengthens international squad play.',
    experimentAr: 'طابق التعريف العلمي السياقي بدقة.',
    experimentEn: 'Match the technical term to its exact context.',
    combatUnlockAr: 'تأخير مهارات المنافس عند الإصابة بالضباب أو التشفير',
    combatUnlockEn: 'Adds +0.6s cooldown disruption on Cipher hit',
    challenge: {
      promptAr: 'ما المقابل العلمي الدقيق لمصطلح (Refraction) في الفيزياء؟',
      promptEn: 'What is the accurate meaning of "Refraction" in Physics?',
      options: [
        { id: 'a', ar: 'انكسار الضوء عند عبور وسطين', en: 'Light bending across media', visualSymbol: '🌈' },
        { id: 'b', ar: 'تجمد المعادن', en: 'Metal freezing', visualSymbol: '❄' },
        { id: 'c', ar: 'احتكاك العجلات', en: 'Wheel friction', visualSymbol: '🛞' },
      ],
      correctId: 'a',
      hintAr: 'يحدث عندما يدخل الشعاع من الهواء إلى الماء أو الزجاج.',
      hintEn: 'Occurs as light moves from air into glass or water.',
    },
  },
  {
    id: 'lang-u4',
    domainId: 'languages',
    unitNumber: 4,
    tier: 4,
    prerequisites: ['lang-u3'],
    titleAr: 'الاستدلال المنطقي والحجاج',
    titleEn: 'Deductive Logic & Arguments',
    visualSymbol: '∴',
    audioCueAr: 'الاستنتاج الصحيح يبني النتيجة من مقدمتين صادقتين.',
    audioCueEn: 'Valid deduction derives conclusions cleanly from true premises.',
    explainAr: 'كشف المغالطة المنطقية يحصّن قراراتك داخل المواجهات والألغاز.',
    explainEn: 'Spotting logical fallacies sharpens duel & quest choices.',
    experimentAr: 'تحقق من صحة قياس منطقي مركّب.',
    experimentEn: 'Verify a multi-step deductive syllogism.',
    combatUnlockAr: 'المستوى 3: تفوّق استراتيجي في الضباب والشتات المعلوماتي',
    combatUnlockEn: 'Tier 3: Bonus Cipher precision inside Fog weather',
    challenge: {
      promptAr: 'كل المعادن توصل الكهرباء، والنحاس معدن؛ ماذا نستنتج؟',
      promptEn: 'All metals conduct electricity, and copper is a metal. Therefore?',
      options: [
        { id: 'a', ar: 'النحاس يوصل الكهرباء', en: 'Copper conducts electricity', visualSymbol: '✓' },
        { id: 'b', ar: 'النحاس يطفو في الهواء', en: 'Copper floats in air', visualSymbol: '✗' },
        { id: 'c', ar: 'لا توجد علاقة', en: 'No conclusion', visualSymbol: '?' },
      ],
      correctId: 'a',
      hintAr: 'طبّق القاعدة العامة للمعادن على النحاس.',
      hintEn: 'Apply the general rule about metals directly to copper.',
    },
  },

  // 6. ENGINEERING
  {
    id: 'eng-u1',
    domainId: 'engineering',
    unitNumber: 1,
    tier: 1,
    prerequisites: [],
    titleAr: 'الأشكال الثابتة والمثلث الهندسي',
    titleEn: 'Stable Shapes & Triangles',
    visualSymbol: '🔺',
    audioCueAr: 'المثلث هو الشكل الهندسي الأقوى لأنه لا ينحني تحت الضغط.',
    audioCueEn: 'A triangle is the strongest structural shape under load.',
    explainAr: 'تستخدم الجسور والأبراج شبكات من المثلثات لتوزيع الوزن بأمان.',
    explainEn: 'Bridges and towers use trusses of triangles to carry heavy loads.',
    experimentAr: 'قارن متانة المربع والمثلث عند وضع حمل في المنتصف.',
    experimentEn: 'Compare square vs triangular frame stiffness under weight.',
    combatUnlockAr: 'أساس الاندفاع الميكانيكي (المستوى 1)',
    combatUnlockEn: 'Unlocks Kinetic Surge Basics (Tier 1)',
    challenge: {
      promptAr: 'أي شكل هندسي يُفضّله المهندسون لدعم الجسور من الانهيار؟',
      promptEn: 'Which geometric shape best resists bending in bridges?',
      options: [
        { id: 'a', ar: 'المثلث (الدعامة القطرية)', en: 'Triangle Truss', visualSymbol: '🔺' },
        { id: 'b', ar: 'خط رفيع منفرد', en: 'Single thin line', visualSymbol: '➖' },
        { id: 'c', ar: 'دائرة مفرغة لينة', en: 'Soft hollow loop', visualSymbol: '⭕' },
      ],
      correctId: 'a',
      hintAr: 'انظر إلى أعمدة الجسور المعلقة في مدينتك.',
      hintEn: 'Look at the truss beams along suspension bridges.',
    },
  },
  {
    id: 'eng-u2',
    domainId: 'engineering',
    unitNumber: 2,
    tier: 2,
    prerequisites: ['eng-u1'],
    titleAr: 'الروافع واتزان العزوم',
    titleEn: 'Levers & Torque Balance',
    visualSymbol: '⚖',
    audioCueAr: 'العزم يساوي القوة مضروبة في ذراع الرافعة (τ = F × d).',
    audioCueEn: 'Torque equals Force times Distance (τ = F × d).',
    explainAr: 'كلما زادت مسافة الذراع احتجت قوة أقل لرفع الحمل الثقيل.',
    explainEn: 'Longer lever distance lets smaller force balance heavier loads.',
    experimentAr: 'وازن كفة الجسر بكتلة مختلفة ومسافة محسوبة.',
    experimentEn: 'Balance the bridge beam using mass × distance.',
    combatUnlockAr: 'زيادة دفع الاندفاع الميكانيكي +15%',
    combatUnlockEn: 'Tier 2 Surge boosts kinetic knockback +15%',
    challenge: {
      promptAr: 'وزن 10 كجم على بعد 2 م من المرتكز، أي مسافة توازن وزن 5 كجم؟',
      promptEn: '10 kg at 2m balances 5 kg at what distance?',
      options: [
        { id: 'a', ar: '1 متر', en: '1 m', visualSymbol: '1m' },
        { id: 'b', ar: '4 متر', en: '4 m', visualSymbol: '4m' },
        { id: 'c', ar: '10 متر', en: '10 m', visualSymbol: '10m' },
      ],
      correctId: 'b',
      hintAr: 'اجعل 10 × 2 يساوي 5 × المسافة.',
      hintEn: 'Solve 10 × 2 = 5 × distance.',
    },
  },
  {
    id: 'eng-u3',
    domainId: 'engineering',
    unitNumber: 3,
    tier: 3,
    prerequisites: ['eng-u2'],
    titleAr: 'الديناميكا الهوائية وتقليل السحب',
    titleEn: 'Aerodynamics & Breeze Boost',
    visualSymbol: '💨⚙',
    audioCueAr: 'الشكل الانسيابي يقلل مقاومة الهواء ويزيد كفاءة الحركة.',
    audioCueEn: 'Streamlined bodies cut air drag and ride wind currents.',
    explainAr: 'طقس النسيم يمنح الأدوات الانسيابية طاقة اندفاع إضافية.',
    explainEn: 'Breeze conditions amplify aerodynamic kinetic dashes.',
    experimentAr: 'اختبر كفاءة الطيران والانسياب في طقس النسيم.',
    experimentEn: 'Test aerodynamic glide efficiency in breeze weather.',
    combatUnlockAr: 'تفوّق حركي إضافي في طقس النسيم',
    combatUnlockEn: 'Gains extra surge momentum during Breeze weather',
    challenge: {
      promptAr: 'لماذا يُصمم مقدّم القطار السريع والطائرة بشكل مدبّب؟',
      promptEn: 'Why are high-speed trains and jets shaped smoothly at the nose?',
      options: [
        { id: 'a', ar: 'لتقليل مقاومة الهواء (السحب)', en: 'To reduce air drag resistance', visualSymbol: '✈' },
        { id: 'b', ar: 'لزيادة الوزن إلى الضعف', en: 'To double weight', visualSymbol: '🏋' },
        { id: 'c', ar: 'لتبطيء السرعة عمدًا', en: 'To slow down', visualSymbol: '🐢' },
      ],
      correctId: 'a',
      hintAr: 'الهواء ينساب بسهولة حول الأشكال الملساء والمدببة.',
      hintEn: 'Air flows smoothly past streamlined profiles.',
    },
  },
  {
    id: 'eng-u4',
    domainId: 'engineering',
    unitNumber: 4,
    tier: 4,
    prerequisites: ['eng-u3'],
    titleAr: 'هندسة الوحدات والأدوات المخصصة',
    titleEn: 'Modular Tool Systems',
    visualSymbol: '🛠',
    audioCueAr: 'دمج وحدات معيارية متوافقة يصنع أدوات مبتكرة مخصصة للموقف.',
    audioCueEn: 'Combining modular cores builds specialized tools for any field.',
    explainAr: 'يمكنك تركيب وحدتين داخل ورشة الأدوات مع احترام توازن اللعب العادل.',
    explainEn: 'Mount two compatible modules in the Workbench within fair rules.',
    experimentAr: 'ركّب أداة مخصصة في ورشة العمل.',
    experimentEn: 'Assemble a modular custom tool in the Workbench.',
    combatUnlockAr: 'المستوى 3: استخدام كامل للوحدات المركّبة بالورشة',
    combatUnlockEn: 'Tier 3: Full custom workbench synergy unlocked',
    challenge: {
      promptAr: 'ما ميزة التصميم الهندسي المعياري (Modular Design) في الأدوات؟',
      promptEn: 'What is the strength of modular engineering design?',
      options: [
        { id: 'a', ar: 'تبديل وترقية الوحدات حسب المهمة', en: 'Swap & adapt modules per task', visualSymbol: '🧩' },
        { id: 'b', ar: 'منع الإصلاح نهائيًا', en: 'Prevent any repairs', visualSymbol: '🔒' },
        { id: 'c', ar: 'إزالة مصادر الطاقة', en: 'Remove all power', visualSymbol: '🪫' },
      ],
      correctId: 'a',
      hintAr: 'مثل تركيب المكعبات الذكية لتناسب كل بيئة.',
      hintEn: 'Think of interchangeable parts adapting to new tasks.',
    },
  },

  // 7. CODING
  {
    id: 'code-u1',
    domainId: 'coding',
    unitNumber: 1,
    tier: 1,
    prerequisites: [],
    titleAr: 'التسلسل البرمجي والخطوات',
    titleEn: 'Algorithmic Sequencing',
    visualSymbol: '▶⏭',
    audioCueAr: 'البرنامج ينفّذ الأوامر خطوة تلو الأخرى بالترتيب الصحيح.',
    audioCueEn: 'A program runs instructions step by step in exact order.',
    explainAr: 'عكس الترتيب قد يغيّر موقع الروبوت ويبعده عن الهدف.',
    explainEn: 'Swapping instruction order shifts a rover off course.',
    experimentAr: 'رتّب خطوات حركة المستكشف للوصول للهدف بأمان.',
    experimentEn: 'Order rover commands to reach the marker safely.',
    combatUnlockAr: 'تحسين دقة التوجيه والتعقب (المستوى 1)',
    combatUnlockEn: 'Improves Cipher tracking lock (Tier 1)',
    challenge: {
      promptAr: 'لتصل لهدف يبعد خطوتين للأمام ثم خطوة يمينًا، أي تسلسل صحيح؟',
      promptEn: 'Target is 2 steps forward then 1 turn right. Pick the sequence:',
      options: [
        { id: 'a', ar: 'أمام، أمام، يمين، أمام', en: 'Forward, Forward, Right, Forward', visualSymbol: '⬆⬆➡' },
        { id: 'b', ar: 'يسار، للخلف، توقف', en: 'Left, Back, Stop', visualSymbol: '⬅⬇' },
        { id: 'c', ar: 'دوران عشوائي فقط', en: 'Spin endlessly', visualSymbol: '🔄' },
      ],
      correctId: 'a',
      hintAr: 'تتبّع كل خطوة على الشبكة خطوة بخطوة.',
      hintEn: 'Trace each command step by step on the grid.',
    },
  },
  {
    id: 'code-u2',
    domainId: 'coding',
    unitNumber: 2,
    tier: 2,
    prerequisites: ['code-u1'],
    titleAr: 'الشروط المنطقية (إذا / وإلا)',
    titleEn: 'Conditionals (If / Else)',
    visualSymbol: '⎇',
    audioCueAr: 'الشرط يعلّم الروبوت: إذا رأيت عائقًا فالتفّ، وإلا فاستمر.',
    audioCueEn: 'Conditionals teach bots: IF obstacle THEN detour, ELSE advance.',
    explainAr: 'بهذا المنطق يتكيف الروبوت «رافق» مع المواقف الجديدة.',
    explainEn: 'Conditionals allow Robot Rafeq to adapt to unseen scenarios.',
    experimentAr: 'اختبر قاعدة طوارئ عند انخفاض الطاقة.',
    experimentEn: 'Test a low-energy conditional policy on Rafeq.',
    combatUnlockAr: 'استجابة أسرع بنسبة +10% عند صد الهجمات',
    combatUnlockEn: 'Tier 2: Faster skill cooldown recovery',
    challenge: {
      promptAr: 'إذا برمجت شرطًا: «إذا كانت الطاقة < 20% اشحن شمسيًا»، متى يشحن؟',
      promptEn: 'Rule: "IF energy < 20% THEN solar recharge". When does it recharge?',
      options: [
        { id: 'a', ar: 'عندما تصبح الطاقة 15%', en: 'When energy is 15%', visualSymbol: '15%' },
        { id: 'b', ar: 'عندما تكون الطاقة 95%', en: 'When energy is 95%', visualSymbol: '95%' },
        { id: 'c', ar: 'أبدًا في النهار', en: 'Never during daytime', visualSymbol: '🚫' },
      ],
      correctId: 'a',
      hintAr: 'أي قيمة أصغر من 20%؟',
      hintEn: 'Which value satisfies being strictly below 20%?',
    },
  },
  {
    id: 'code-u3',
    domainId: 'coding',
    unitNumber: 3,
    tier: 3,
    prerequisites: ['code-u2'],
    titleAr: 'الحلقات التكرارية والأنماط',
    titleEn: 'Loops & Pattern Optimization',
    visualSymbol: '🔁',
    audioCueAr: 'الحلقة تختصر كتابة 10 أوامر متشابهة في سطر واحد منظم.',
    audioCueEn: 'A loop replaces repetitive instructions cleanly.',
    explainAr: 'اكتشاف الأنماط المتكررة يوفّر الوقت والذاكرة في البرمجة.',
    explainEn: 'Pattern recognition reduces code bloat and boosts clarity.',
    experimentAr: 'استبدل سلسلة خطوات متكررة بحلقة Repeat(4).',
    experimentEn: 'Replace repeated moves with Repeat(4).',
    combatUnlockAr: 'كفاءة أكبر في استخدام الأدوات المركّبة',
    combatUnlockEn: 'Boosts consecutive tool combo window',
    challenge: {
      promptAr: 'كم خطوة يقطعها الروبوت إذا نفّذ حلقة Repeat(3) لأمر «أمام خطوتين»؟',
      promptEn: 'How many steps does Repeat(3) { Forward 2 } move?',
      options: [
        { id: 'a', ar: '5 خطوات', en: '5 steps', visualSymbol: '5' },
        { id: 'b', ar: '6 خطوات', en: '6 steps', visualSymbol: '6' },
        { id: 'c', ar: '2 خطوات', en: '2 steps', visualSymbol: '2' },
      ],
      correctId: 'b',
      hintAr: 'كرر خطوتين 3 مرات: 2 × 3.',
      hintEn: 'Multiply 2 steps × 3 repetitions.',
    },
  },
  {
    id: 'code-u4',
    domainId: 'coding',
    unitNumber: 4,
    tier: 4,
    prerequisites: ['code-u3'],
    titleAr: 'البنية المعيارية والتشفير',
    titleEn: 'Modular Architectures & Ciphers',
    visualSymbol: '🔐',
    audioCueAr: 'تقسيم الأنظمة لوحدات مستقلة يجعل التوسع العالمي سهلًا وآمنًا.',
    audioCueEn: 'Modular architecture scales safely across large systems.',
    explainAr: 'تشفير البيانات وحماية القواعد يضمنان عدالة اللعب الجماعي.',
    explainEn: 'Modular contracts and validation protect fair multiplayer.',
    experimentAr: 'فك شيفرة المسار المعتمد دون كشف المفاتيح.',
    experimentEn: 'Decode a multi-unit logic cipher.',
    combatUnlockAr: 'المستوى 3: تفكيك التشفير يعطل دروع الخصم في الضباب',
    combatUnlockEn: 'Tier 3: Cipher strike disrupts rivals longer in Fog',
    challenge: {
      promptAr: 'لماذا تفصل الألعاب الاحترافية منطق القواعد عن واجهة العرض؟',
      promptEn: 'Why separate game rules from rendering visuals?',
      options: [
        { id: 'a', ar: 'لسهولة الاختبار والتوسع ومنع الغش', en: 'Easy testing, scaling & anti-cheat', visualSymbol: '🧱' },
        { id: 'b', ar: 'لتعطيل الرسومات ثلاثية الأبعاد', en: 'To disable 3D graphics', visualSymbol: '🚫' },
        { id: 'c', ar: 'لإبطاء الحسابات', en: 'To slow math down', visualSymbol: '🐢' },
      ],
      correctId: 'a',
      hintAr: 'فكّر في قابلية التوسع إلى آلاف الدروس والاختبار المستقل.',
      hintEn: 'Think about scalability and pure unit verification.',
    },
  },

  // 8. GEOGRAPHY
  {
    id: 'geo-u1',
    domainId: 'geography',
    unitNumber: 1,
    tier: 1,
    prerequisites: [],
    titleAr: 'البوصلة والجهات الأربع',
    titleEn: 'Compass & Cardinal Directions',
    visualSymbol: '🧭',
    audioCueAr: 'الشمال للأمام والجنوب للخلف، والشرق من حيث تشرق الشمس.',
    audioCueEn: 'North, South, East where the sun rises, and West where it sets.',
    explainAr: 'استخدام البوصلة يحدد مسارك نحو المدرسة أو المحطة الخضراء.',
    explainEn: 'Compass bearings guide you directly to schools or recall beacons.',
    experimentAr: 'حدّد جهة الميناء مقارنة بقلب المدينة.',
    experimentEn: 'Identify Harbor bearing relative to City Plaza.',
    combatUnlockAr: 'رؤية أوسع على الخريطة المصغرة (المستوى 1)',
    combatUnlockEn: 'Compass tactical awareness boost (Tier 1)',
    challenge: {
      promptAr: 'إذا كنت تنظر شمالًا (N) وأدرت وجهك يمينًا 90 درجة، فأين تتجه؟',
      promptEn: 'Facing North (N) and turning 90° right points which way?',
      options: [
        { id: 'a', ar: 'الشرق (E)', en: 'East (E)', visualSymbol: '➡' },
        { id: 'b', ar: 'الغرب (W)', en: 'West (W)', visualSymbol: '⬅' },
        { id: 'c', ar: 'الجنوب (S)', en: 'South (S)', visualSymbol: '⬇' },
      ],
      correctId: 'a',
      hintAr: 'على بوصلة الساعة: الأعلى شمال، واليمين شرق.',
      hintEn: 'Top is North; clockwise 90° is East.',
    },
  },
  {
    id: 'geo-u2',
    domainId: 'geography',
    unitNumber: 2,
    tier: 2,
    prerequisites: ['geo-u1'],
    titleAr: 'التضاريس والارتفاع التكتيكي',
    titleEn: 'Landforms & High Ground',
    visualSymbol: '⛰',
    audioCueAr: 'المرتفعات تمنح مدى رؤية أبعد، والأنهار توفر ممرات وطاقة مائية.',
    audioCueEn: 'Highlands boost sightlines; rivers channel transport & energy.',
    explainAr: 'فهم التضاريس يساعدك على استغلال الأسقف والساتر الطبيعي.',
    explainEn: 'Reading terrain turns rooftops and walls into real advantages.',
    experimentAr: 'تسلّق سقف الأكاديمية وقس تغيّر مدى الرؤية.',
    experimentEn: 'Climb to elevated ground and inspect sightline range.',
    combatUnlockAr: '+10% دقة واستفادة إضافية من الارتفاع',
    combatUnlockEn: 'Tier 2: High Ground elevation bonus +10%',
    challenge: {
      promptAr: 'ما الميزة العلمية والتكتيكية للتمركز في موقع مرتفع (سقف أو هضبة)؟',
      promptEn: 'What tactical/scientific advantage comes from elevated terrain?',
      options: [
        { id: 'a', ar: 'خط رؤية أوضح ومدى أطول للأشعة البصرية', en: 'Clearer sightlines & longer optics reach', visualSymbol: '🔭' },
        { id: 'b', ar: 'انعدام الجاذبية كليًا', en: 'Zero gravity', visualSymbol: '🪐' },
        { id: 'c', ar: 'تحوّل الماء إلى رمل', en: 'Water turns to sand', visualSymbol: '🏜' },
      ],
      correctId: 'a',
      hintAr: 'الأجسام العالية ترى أبعد فوق العوائق الأرضية.',
      hintEn: 'Height looks over ground obstacles.',
    },
  },
  {
    id: 'geo-u3',
    domainId: 'geography',
    unitNumber: 3,
    tier: 3,
    prerequisites: ['geo-u2'],
    titleAr: 'الطقس والمناخ والتأثير الميداني',
    titleEn: 'Weather & Field Conditions',
    visualSymbol: '🌦',
    audioCueAr: 'المطر يوصّل الكهرباء، والضباب يقلل الرؤية البصرية، والنسيم يدفع الحركة.',
    audioCueEn: 'Rain boosts conductivity, Fog softens sight, Breeze boosts speed.',
    explainAr: 'تكييف أداتك مع طقس الجولة سرّ الفوز في رتقاء.',
    explainEn: 'Adapting your tool to current weather wins clashes.',
    experimentAr: 'غيّر التخصص حسب الطقس الحالي في الساحة.',
    experimentEn: 'Match your active tool to the current dynamic weather.',
    combatUnlockAr: 'قراءة أثر الطقس الحي داخل شاشة المواجهة',
    combatUnlockEn: 'Unlocks live tactical weather advisory insights',
    challenge: {
      promptAr: 'أثناء طقس الضباب الكثيف، أي أسلوب أفضل للتغلب على ضعف مدى البصريات؟',
      promptEn: 'In dense Fog, which tactic handles shorter optics sightlines best?',
      options: [
        { id: 'a', ar: 'التشفير اللغوي أو الكيمياء/المغناطيسية القريبة', en: 'Cipher disrupt or close-range Chemistry/Magnetism', visualSymbol: '🌫' },
        { id: 'b', ar: 'إطفاء الدروع تمامًا', en: 'Turn off shields', visualSymbol: '🪫' },
        { id: 'c', ar: 'التصويب من 100 متر بدون رؤية', en: 'Blind 100m shots', visualSymbol: '❌' },
      ],
      correctId: 'a',
      hintAr: 'الضباب يضعف البصريات البعيدة لكنه يدعم الكشف المنطقي والتفاعل القريب.',
      hintEn: 'Fog weakens long optics while favoring close/logic tactics.',
    },
  },
  {
    id: 'geo-u4',
    domainId: 'geography',
    unitNumber: 4,
    tier: 4,
    prerequisites: ['geo-u3'],
    titleAr: 'التثليث وتحديد المواقع (GPS)',
    titleEn: 'Triangulation & Global Grid',
    visualSymbol: '🛰',
    audioCueAr: 'بثلاث إشارات مسافة من أبراج معلومة نحدد إحداثياتك بدقة.',
    audioCueEn: 'Distance readings from known beacons pinpoint coordinates.',
    explainAr: 'نفس الفكرة تقود الطائرات والمركبات والبعثات حول العالم.',
    explainEn: 'This same math guides aircraft, ships, and expeditions.',
    experimentAr: 'حدّد نقطة تقاطع دائرتي مسافة على الخريطة.',
    experimentEn: 'Locate the coordinate intersection on the grid.',
    combatUnlockAr: 'المستوى 3: تحديد مواقع الإمدادات والمنافسين بسرعة أكبر',
    combatUnlockEn: 'Tier 3: Faster beacon & rival triangulation',
    challenge: {
      promptAr: 'كم قمرًا أو محطة نحتاج كحد أدنى لتثليث موقع دقيق ثلاثي الأبعاد؟',
      promptEn: 'What math concept combines distances from multiple known stations?',
      options: [
        { id: 'a', ar: 'التثليث الهندسي وتقاطع الدوائر', en: 'Geometric Triangulation', visualSymbol: '📐' },
        { id: 'b', ar: 'التخمين العشوائي', en: 'Random guessing', visualSymbol: '🎲' },
        { id: 'c', ar: 'العد التنازلي فقط', en: 'Countdown only', visualSymbol: '⏱' },
      ],
      correctId: 'a',
      hintAr: 'يأتي اسمه من تكوين مثلثات قياس مع المحطات.',
      hintEn: 'Its name comes from forming triangles with stations.',
    },
  },

  // 9. HISTORY
  {
    id: 'hist-u1',
    domainId: 'history',
    unitNumber: 1,
    tier: 1,
    prerequisites: [],
    titleAr: 'الخطوط الزمنية والآثار',
    titleEn: 'Timelines & Heritage Relics',
    visualSymbol: '⏳',
    audioCueAr: 'الخط الزمني يرتّب الأحداث من الأقدم في الماضي إلى الأحدث اليوم.',
    audioCueEn: 'A timeline orders past discoveries from oldest to newest.',
    explainAr: 'حفظ الآثار المعرفية يربط الأجيال الجديدة بإنجازات الأسلاف.',
    explainEn: 'Preserving heritage relics links new learners to past wisdom.',
    experimentAr: 'رتّب ثلاث محطات تاريخية في جناح التراث.',
    experimentEn: 'Order three heritage milestones at the Pavilion.',
    combatUnlockAr: 'تقدير مضاعف لنقاط الآثار والاستكشاف',
    combatUnlockEn: 'Bonus relic discovery insight (Tier 1)',
    challenge: {
      promptAr: 'ما الغرض الأساسي من الخط الزمني في دراسة التاريخ؟',
      promptEn: 'Why do historians organize events along a timeline?',
      options: [
        { id: 'a', ar: 'معرفة تتابع الأسباب والنتائج عبر الزمن', en: 'See sequence, cause & effect over time', visualSymbol: '📜' },
        { id: 'b', ar: 'حذف جميع التواريخ', en: 'Erase all dates', visualSymbol: '🧹' },
        { id: 'c', ar: 'تغيير وزن الأشياء', en: 'Change physical weight', visualSymbol: '⚖' },
      ],
      correctId: 'a',
      hintAr: 'كيف نعرف ما جاء أولًا وأثّر فيما بعده؟',
      hintEn: 'How do we tell what came earlier and shaped later events?',
    },
  },
  {
    id: 'hist-u2',
    domainId: 'history',
    unitNumber: 2,
    tier: 2,
    prerequisites: ['hist-u1'],
    titleAr: 'حضارات الهندسة المائية والري',
    titleEn: 'Ancient Hydro-Engineering',
    visualSymbol: '🏺💧',
    audioCueAr: 'بنت الحضارات القديمة سدودًا كسد مأرب وقنوات لتنظيم المياه.',
    audioCueEn: 'Ancient engineers built dams and aqueducts to share water.',
    explainAr: 'ابتكارات إدارة المياه سمحت بازدهار الزراعة والمدن الصحراوية.',
    explainEn: 'Water control allowed desert cities and farms to flourish.',
    experimentAr: 'ادرس بوابة السد القديمة في الحي التراثي.',
    experimentEn: 'Inspect the ancient sluice gate model in Heritage Hall.',
    combatUnlockAr: 'تعزيز استقرار الطاقة والماء داخل الخريطة',
    combatUnlockEn: 'Tier 2: River tactical awareness boost',
    challenge: {
      promptAr: 'بمَ اشتُهر سد مأرب التاريخي في شبه الجزيرة العربية؟',
      promptEn: 'What made the ancient Dam of Marib a famous engineering marvel?',
      options: [
        { id: 'a', ar: 'تخزين مياه السيول وتنظيم الري بدقة', en: 'Capturing floodwater & regulating irrigation', visualSymbol: '🌊' },
        { id: 'b', ar: 'إطلاق صواريخ فضائية', en: 'Launching rockets', visualSymbol: '🚀' },
        { id: 'c', ar: 'تجميد البحار', en: 'Freezing oceans', visualSymbol: '🧊' },
      ],
      correctId: 'a',
      hintAr: 'يتعلق بتحويل السيول الموسمية إلى حياة زراعية مستدامة.',
      hintEn: 'It turned seasonal rain floods into steady agriculture.',
    },
  },
  {
    id: 'hist-u3',
    domainId: 'history',
    unitNumber: 3,
    tier: 3,
    prerequisites: ['hist-u2'],
    titleAr: 'ابن الهيثم وعلم البصريات',
    titleEn: 'Ibn al-Haytham & Scientific Method',
    visualSymbol: '🔬',
    audioCueAr: 'أثبت ابن الهيثم أن الضوء يدخل العين وأرسى المنهج التجريبي.',
    audioCueEn: 'Ibn al-Haytham proved light enters the eye via experiments.',
    explainAr: 'قبل ابن الهيثم ظنّ كثيرون أن العين تُطلق أشعة، فاختبر ذلك بالتجربة والغرفة المظلمة.',
    explainEn: 'He used camera obscura experiments to prove scientific claims.',
    experimentAr: 'أجرِ تجربة اختبار الفرضية في مختبر المدرسة.',
    experimentEn: 'Run a controlled hypothesis test in the school lab.',
    combatUnlockAr: 'كفاءة متقدمة في موازنة الضوء والتجربة',
    combatUnlockEn: 'Enhances Field Lab calibration clarity',
    challenge: {
      promptAr: 'كيف أثبت الحسن بن الهيثم نظريته في الإبصار والضوء؟',
      promptEn: 'How did Ibn al-Haytham validate his optics discoveries?',
      options: [
        { id: 'a', ar: 'بالتجربة المنظمة والملاحظة (المنهج العلمي)', en: 'Controlled experiments & evidence', visualSymbol: '🧪' },
        { id: 'b', ar: 'بالحكايات الأسطورية فقط', en: 'Myths without testing', visualSymbol: '🎭' },
        { id: 'c', ar: 'بإغماض العينين تمامًا', en: 'Avoiding observation', visualSymbol: '🙈' },
      ],
      correctId: 'a',
      hintAr: 'يُعد من أوائل رواد المنهج التجريبي الحديث.',
      hintEn: 'He pioneered modern experimental verification.',
    },
  },
  {
    id: 'hist-u4',
    domainId: 'history',
    unitNumber: 4,
    tier: 4,
    prerequisites: ['hist-u3'],
    titleAr: 'الخوارزمي وبدايات الحوسبة',
    titleEn: 'Al-Khwarizmi & Computing Legacy',
    visualSymbol: '📜⌘',
    audioCueAr: 'الخطوات المنظمة لحل المسائل سُمّيت خوارزميات تكريمًا للخوارزمي.',
    audioCueEn: 'Step-by-step problem solving is named "Algorithm" after Al-Khwarizmi.',
    explainAr: 'تربط هذه الوحدة تاريخ المعرفة الإنسانية بالبرمجة الحديثة.',
    explainEn: 'Connects historical scholarship directly to modern computing.',
    experimentAr: 'طبّق خطوات جبرية ومنطقية متدرجة لحل معضلة.',
    experimentEn: 'Solve a structured problem with step-by-step logic.',
    combatUnlockAr: 'المستوى 3: شرف «باحث الحضارات» وتناغم المنطق',
    combatUnlockEn: 'Tier 3: Scholarly Logic synergy bonus',
    challenge: {
      promptAr: 'ما الجسر العلمي الذي يربط بين مؤلفات الخوارزمي وعالم الحاسوب اليوم؟',
      promptEn: 'How do Al-Khwarizmi works connect to modern computer science?',
      options: [
        { id: 'a', ar: 'مفهوم الخوارزميات والحل المتسلسل للمعادلات', en: 'Algorithms & systematic problem solving', visualSymbol: '⌘' },
        { id: 'b', ar: 'صناعة السفن الخشبية', en: 'Carving wooden boats', visualSymbol: '⛵' },
        { id: 'c', ar: 'زراعة النخيل فقط', en: 'Palm farming only', visualSymbol: '🌴' },
      ],
      correctId: 'a',
      hintAr: 'ابحث عن أصل كلمة Algorithm.',
      hintEn: 'Recall the origin of the word Algorithm.',
    },
  },

  // 10. ASTRONOMY
  {
    id: 'astro-u1',
    domainId: 'astronomy',
    unitNumber: 1,
    tier: 1,
    prerequisites: [],
    titleAr: 'الأرض والشمس والليل والنهار',
    titleEn: 'Earth Rotation & Day/Night',
    visualSymbol: '🌍☀',
    audioCueAr: 'تدور الأرض حول نفسها كل 24 ساعة فيتعاقب الليل والنهار.',
    audioCueEn: 'Earth spins on its axis every 24 hours, creating day and night.',
    explainAr: 'الجانب المواجه للشمس يعيش النهار، والجانب الآخر يعيش الليل.',
    explainEn: 'The side facing the Sun has day while the opposite side has night.',
    experimentAr: 'راقب تغيّر الظلال في ساحة المدينة مع حركة الشمس.',
    experimentEn: 'Watch campus shadows shift across the day cycle.',
    combatUnlockAr: 'إدراك توقيت الرؤية في المرصد (المستوى 1)',
    combatUnlockEn: 'Observatory solar cycle insight (Tier 1)',
    challenge: {
      promptAr: 'ما سبب تعاقب الليل والنهار بانتظام على كوكب الأرض؟',
      promptEn: 'What causes the regular cycle of day and night on Earth?',
      options: [
        { id: 'a', ar: 'دوران الأرض حول محورها أمام الشمس', en: 'Earth rotating on its axis', visualSymbol: '🔄' },
        { id: 'b', ar: 'انطفاء الشمس كل مساء', en: 'Sun turning off every night', visualSymbol: '💡' },
        { id: 'c', ar: 'توقّف الرياح', en: 'Wind stopping', visualSymbol: '🌬' },
      ],
      correctId: 'a',
      hintAr: 'الشمس تضيء باستمرار، لكن أي جسم يدور تتبدل جهته المضيئة.',
      hintEn: 'The Sun shines steadily while Earth spins around.',
    },
  },
  {
    id: 'astro-u2',
    domainId: 'astronomy',
    unitNumber: 2,
    tier: 2,
    prerequisites: ['astro-u1'],
    titleAr: 'النظام الشمسي والمدارات',
    titleEn: 'Solar System & Orbits',
    visualSymbol: '🪐',
    audioCueAr: 'تدور الكواكب حول الشمس في مدارات متزنة بفعل الجاذبية.',
    audioCueEn: 'Planets orbit the Sun along balanced gravitational paths.',
    explainAr: 'كلما كان الكوكب أقرب للشمس قصُر عامه الفلكي وزادت حرارته.',
    explainEn: 'Closer planets orbit faster and complete shorter years.',
    experimentAr: 'قارن سرعة دوران كوكب داخلي مقارنة بكوكب خارجي.',
    experimentEn: 'Compare inner vs outer planetary orbit speeds.',
    combatUnlockAr: 'دقة دوران وتوجيه الأدوات البصرية',
    combatUnlockEn: 'Tier 2: Improved Optics tracking stability',
    challenge: {
      promptAr: 'ما القوة غير المرئية التي تُبقي الكواكب في مداراتها حول الشمس؟',
      promptEn: 'What force holds planets steadily in orbit around the Sun?',
      options: [
        { id: 'a', ar: 'الجاذبية', en: 'Gravity', visualSymbol: '🌀' },
        { id: 'b', ar: 'الاحتكاك بالهواء', en: 'Air friction', visualSymbol: '💨' },
        { id: 'c', ar: 'ضغط الصوت', en: 'Sound pressure', visualSymbol: '🔊' },
      ],
      correctId: 'a',
      hintAr: 'القوة نفسها التي تسحب الأجسام نحو الأرض.',
      hintEn: 'The same pull that keeps you standing on Earth.',
    },
  },
  {
    id: 'astro-u3',
    domainId: 'astronomy',
    unitNumber: 3,
    tier: 3,
    prerequisites: ['astro-u2'],
    titleAr: 'أطوار القمر والمدّ والجزر',
    titleEn: 'Moon Phases & Tides',
    visualSymbol: '🌙🌊',
    audioCueAr: 'جذب القمر يحرك مياه البحار في مدٍ وجزر، ويتغير شكله المضاء كل شهر.',
    audioCueEn: 'Moon gravity drives ocean tides while its sunlit phase cycles monthly.',
    explainAr: 'الإضاءة القمرية انعكاس لضوء الشمس وليست ضوءًا ذاتيًا.',
    explainEn: 'Moonlight is reflected sunlight changing angle as it orbits.',
    experimentAr: 'تابع دورة القمر من الهلال إلى البدر في المرصد.',
    experimentEn: 'Track Moon phase geometry in the Observatory dome.',
    combatUnlockAr: 'تناغم الملاحة الليلية والمائية',
    combatUnlockEn: 'Bonus focus stability during Night cycle',
    challenge: {
      promptAr: 'من أين يأتي الضوء الذي نراه في القمر ليلًا؟',
      promptEn: 'Where does the moonlight we see at night originate?',
      options: [
        { id: 'a', ar: 'انعكاس ضوء الشمس عن سطح القمر', en: 'Reflected sunlight off the Moon', visualSymbol: '☀🌙' },
        { id: 'b', ar: 'براكين مضيئة تغطي القمر كله', en: 'Glowing volcanoes', visualSymbol: '🌋' },
        { id: 'c', ar: 'مصابيح مدينة على القمر', en: 'Lunar streetlamps', visualSymbol: '🏮' },
      ],
      correctId: 'a',
      hintAr: 'القمر جسم صخري معتم بطبيعته مثل الأرض.',
      hintEn: 'The Moon is rocky and reflects light from our star.',
    },
  },
  {
    id: 'astro-u4',
    domainId: 'astronomy',
    unitNumber: 4,
    tier: 4,
    prerequisites: ['astro-u3'],
    titleAr: 'تحليل أطياف النجوم والتلسكوبات',
    titleEn: 'Stellar Spectroscopy',
    visualSymbol: '🔭🌈',
    audioCueAr: 'بتحليل طيف ضوء النجم نعرف عناصره الكيميائية ودرجة حرارته عن بُعد.',
    audioCueEn: 'Splitting starlight reveals a star’s elements and temperature from light-years away.',
    explainAr: 'النجوم الزرقاء أشد حرارة من النجوم الحمراء، ولكل عنصر بصمة طيفية فريدة.',
    explainEn: 'Blue stars burn hotter than red stars; each element leaves spectral lines.',
    experimentAr: 'طابق بصمة الهيدروجين والهيليوم الطيفية.',
    experimentEn: 'Match spectral lines to identify stellar composition.',
    combatUnlockAr: 'المستوى 3: شعاع بصري يفكك الدروع بدقة طيفية',
    combatUnlockEn: 'Tier 3: Spectral Prism Beam pierces shields cleanly',
    challenge: {
      promptAr: 'كيف يكتشف علماء الفلك العناصر الموجودة داخل نجم بعيد جدًا؟',
      promptEn: 'How do astronomers identify elements inside distant stars?',
      options: [
        { id: 'a', ar: 'بتحليل خطوط الطيف الضوئي المنبعث منه', en: 'Analyzing its optical light spectrum', visualSymbol: '🌈' },
        { id: 'b', ar: 'بإرسال غواصة بحرية إليه', en: 'Sending a submarine', visualSymbol: '🚢' },
        { id: 'c', ar: 'بلمس النجم مباشرة', en: 'Touching the star directly', visualSymbol: '✋' },
      ],
      correctId: 'a',
      hintAr: 'تذكّر أداة المنشور الزجاجي وتفكيك الضوء إلى ألوان.',
      hintEn: 'Think of splitting light with a prism into spectral fingerprints.',
    },
  },
];

export function registerKnowledgeDomain(domain: KnowledgeDomainDef): void {
  if (!DOMAIN_REGISTRY.some((d) => d.id === domain.id)) {
    DOMAIN_REGISTRY.push(domain);
  }
}

export function registerKnowledgeNode(node: KnowledgeNodeDef): void {
  if (!NODE_REGISTRY.some((n) => n.id === node.id)) {
    NODE_REGISTRY.push(node);
  }
}

export function getKnowledgeDomains(): readonly KnowledgeDomainDef[] {
  return DOMAIN_REGISTRY;
}

export function getKnowledgeDomain(domainId: KnowledgeDomainId): KnowledgeDomainDef {
  return DOMAIN_REGISTRY.find((d) => d.id === domainId) ?? DOMAIN_REGISTRY[0];
}

export function getNodesForDomain(domainId: KnowledgeDomainId): KnowledgeNodeDef[] {
  return NODE_REGISTRY.filter((n) => n.domainId === domainId).sort((a, b) => a.unitNumber - b.unitNumber);
}

export function getAllKnowledgeNodes(): readonly KnowledgeNodeDef[] {
  return NODE_REGISTRY;
}

export function getKnowledgeNodeById(nodeId: string): KnowledgeNodeDef | undefined {
  return NODE_REGISTRY.find((n) => n.id === nodeId);
}

export function getNodeAvailability(nodeId: string, progress: KnowledgeProgressMap): NodeAvailability {
  const node = getKnowledgeNodeById(nodeId);
  if (!node) return 'locked';
  if (progress[node.id]?.completedAt) return 'completed';
  const reqsMet = node.prerequisites.every((pid) => Boolean(progress[pid]?.completedAt));
  return reqsMet ? 'available' : 'locked';
}

export function computeDomainMastery(
  domainId: KnowledgeDomainId,
  progress: KnowledgeProgressMap,
): {
  domainId: KnowledgeDomainId;
  completedNodes: number;
  totalNodes: number;
  percent: number;
  mastered: boolean;
  unlockedAbilityTier: 1 | 2 | 3;
} {
  const nodes = getNodesForDomain(domainId);
  const totalNodes = nodes.length;
  const completedNodes = nodes.filter((n) => Boolean(progress[n.id]?.completedAt)).length;
  const percent = totalNodes > 0 ? Math.round((completedNodes / totalNodes) * 100) : 0;
  // Critical rule: mastering 1 node NEVER marks the whole scientific field as mastered!
  const mastered = totalNodes > 0 && completedNodes === totalNodes;
  const unlockedAbilityTier: 1 | 2 | 3 =
    completedNodes >= Math.max(3, totalNodes) ? 3 : completedNodes >= 2 ? 2 : 1;
  return {
    domainId,
    completedNodes,
    totalNodes,
    percent,
    mastered,
    unlockedAbilityTier,
  };
}

export function completeKnowledgeNode(
  progress: KnowledgeProgressMap,
  nodeId: string,
  accuracy: number,
  performedDirectly: boolean,
): {
  ok: boolean;
  reason?: 'not_found' | 'locked' | 'not_direct_player' | 'low_accuracy';
  progress: KnowledgeProgressMap;
  xpGain: number;
  coinsGain: number;
} {
  const node = getKnowledgeNodeById(nodeId);
  if (!node) return { ok: false, reason: 'not_found', progress, xpGain: 0, coinsGain: 0 };
  if (!performedDirectly) {
    // Anti-free-ride guarantee: teammate completion never unlocks your Knowledge Tree
    return { ok: false, reason: 'not_direct_player', progress, xpGain: 0, coinsGain: 0 };
  }
  const avail = getNodeAvailability(nodeId, progress);
  if (avail === 'locked') {
    return { ok: false, reason: 'locked', progress, xpGain: 0, coinsGain: 0 };
  }
  const clampedAcc = Math.max(0, Math.min(1, accuracy));
  if (clampedAcc < 0.7) {
    return { ok: false, reason: 'low_accuracy', progress, xpGain: 0, coinsGain: 0 };
  }

  const prev = progress[nodeId];
  const isFirst = !prev?.completedAt;
  const nextEntry: KnowledgeNodeProgress = {
    completedAt: prev?.completedAt ?? Date.now(),
    bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, Number(clampedAcc.toFixed(2))),
    experimentsDone: (prev?.experimentsDone ?? 0) + 1,
    appliedInCombat: prev?.appliedInCombat ?? 0,
  };
  return {
    ok: true,
    progress: { ...progress, [nodeId]: nextEntry },
    xpGain: isFirst ? 45 + node.tier * 15 : 15,
    coinsGain: isFirst ? 24 + node.tier * 8 : 6,
  };
}

export function getDisciplineAbilityTierFromTree(
  discipline: ScientificDiscipline,
  progress: KnowledgeProgressMap,
): 1 | 2 | 3 {
  const matchingDomains = DOMAIN_REGISTRY.filter((d) => d.combatDiscipline === discipline);
  let bestTier: 1 | 2 | 3 = 1;
  for (const dom of matchingDomains) {
    const res = computeDomainMastery(dom.id, progress);
    if (res.unlockedAbilityTier > bestTier) bestTier = res.unlockedAbilityTier;
  }
  return bestTier;
}

export function getOverallKnowledgeTreeStats(progress: KnowledgeProgressMap): {
  completedNodes: number;
  totalNodes: number;
  masteredDomains: number;
  totalDomains: number;
} {
  const totalNodes = NODE_REGISTRY.length;
  const completedNodes = NODE_REGISTRY.filter((n) => Boolean(progress[n.id]?.completedAt)).length;
  const masteredDomains = DOMAIN_REGISTRY.filter(
    (d) => computeDomainMastery(d.id, progress).mastered,
  ).length;
  return {
    completedNodes,
    totalNodes,
    masteredDomains,
    totalDomains: DOMAIN_REGISTRY.length,
  };
}

export type SkillBranchId = 'science' | 'explorer' | 'teamwork';

export interface RankTier {
  levelMin: number;
  id: string;
  ar: string;
  en: string;
  color: string;
}

export const RANK_LADDER: readonly RankTier[] = [
  { levelMin: 1, id: 'novice', ar: 'مستكشف مبتدئ', en: 'Junior Explorer', color: '#94a3b8' },
  { levelMin: 2, id: 'seeker', ar: 'باحث معرفي', en: 'Knowledge Seeker', color: '#38bdf8' },
  { levelMin: 4, id: 'scholar', ar: 'عالِم ناشئ', en: 'Rising Scholar', color: '#2dd4bf' },
  { levelMin: 6, id: 'engineer', ar: 'مهندس الابتكار', en: 'Innovation Engineer', color: '#10b981' },
  { levelMin: 9, id: 'navigator', ar: 'ملاح الأفق', en: 'Horizon Navigator', color: '#a78bfa' },
  { levelMin: 12, id: 'warden', ar: 'حارس الحكمة', en: 'Wisdom Warden', color: '#f59e0b' },
  { levelMin: 16, id: 'legend', ar: 'أسطورة رتقاء', en: 'Rtiqa Legend', color: '#fbbf24' },
];

export function getRankForLevel(level: number): RankTier {
  let chosen = RANK_LADDER[0];
  for (const r of RANK_LADDER) {
    if (level >= r.levelMin) chosen = r;
  }
  return chosen;
}

export interface SkillNodeDef {
  id: string;
  branch: SkillBranchId;
  tier: 1 | 2 | 3;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  costSp: number;
  requires?: string;
}

export const SKILL_TREE: readonly SkillNodeDef[] = [
  // Science & Logic Branch
  {
    id: 'sci-clarity',
    branch: 'science',
    tier: 1,
    nameAr: 'صفاء التحليل',
    nameEn: 'Analytical Clarity',
    descAr: '+15% خبرة إضافية عند حل التحديات العلمية.',
    descEn: '+15% bonus XP from solving science challenges.',
    costSp: 1,
  },
  {
    id: 'sci-lab-master',
    branch: 'science',
    tier: 2,
    nameAr: 'دقة المختبر',
    nameEn: 'Lab Precision',
    descAr: '+20% عملات من مهام الأكاديمية والمختبرات.',
    descEn: '+20% coins from Academy and Lab quests.',
    costSp: 1,
    requires: 'sci-clarity',
  },
  {
    id: 'sci-ai-tuning',
    branch: 'science',
    tier: 3,
    nameAr: 'هندسة الذكاء',
    nameEn: 'AI Neural Tuning',
    descAr: '+25% كفاءة تدريب الروبوت «رافق» وتطوير ذكائه.',
    descEn: '+25% Robot Rafeq training XP and intelligence growth.',
    costSp: 2,
    requires: 'sci-lab-master',
  },
  // Exploration & Mobility Branch
  {
    id: 'exp-compass',
    branch: 'explorer',
    tier: 1,
    nameAr: 'بوصلة الأسرار',
    nameEn: 'Secret Compass',
    descAr: 'تكشف اتجاه أقرب منطقة غامضة أو أثر معرفي.',
    descEn: 'Highlights nearest mystery zone and hidden relic.',
    costSp: 1,
  },
  {
    id: 'exp-stride',
    branch: 'explorer',
    tier: 2,
    nameAr: 'خطوات الاستكشاف',
    nameEn: 'Explorer Stride',
    descAr: '+12% سرعة استجابة وتحرك في المناطق المفتوحة.',
    descEn: '+12% responsive movement bonus in open districts.',
    costSp: 1,
    requires: 'exp-compass',
  },
  {
    id: 'exp-curator',
    branch: 'explorer',
    tier: 3,
    nameAr: 'أمين الكنوز',
    nameEn: 'Relic Curator',
    descAr: 'مضاعفة مكافآت الجواهر عند اكتشاف المناطق السرية.',
    descEn: 'Bonus gems earned when discovering secret zones.',
    costSp: 2,
    requires: 'exp-stride',
  },
  // Teamwork & Leadership Branch
  {
    id: 'team-bond',
    branch: 'teamwork',
    tier: 1,
    nameAr: 'روح الفريق',
    nameEn: 'Team Synergy',
    descAr: '+20% نقاط مساهمة في الأحداث العالمية المشتركة.',
    descEn: '+20% contribution power in global co-op events.',
    costSp: 1,
  },
  {
    id: 'team-mentor',
    branch: 'teamwork',
    tier: 2,
    nameAr: 'إرشاد الزملاء',
    nameEn: 'Peer Mentor',
    descAr: 'تقليل استهلاك طاقة الروبوت «رافق» أثناء التدريب.',
    descEn: 'Reduces Robot Rafeq energy usage during training.',
    costSp: 1,
    requires: 'team-bond',
  },
  {
    id: 'team-ambassador',
    branch: 'teamwork',
    tier: 3,
    nameAr: 'سفير رتقاء',
    nameEn: 'Rtiqa Ambassador',
    descAr: 'لقب سفير عالمي ومكافآت عملات إضافية من البطولات.',
    descEn: 'Unlocks Ambassador prestige and bonus club rewards.',
    costSp: 2,
    requires: 'team-mentor',
  },
];

export interface StoryChoice {
  id: string;
  labelAr: string;
  labelEn: string;
  nextStage: number | 'ending';
  endingId?: string;
  xpBonus: number;
  coinsBonus: number;
  outcomeAr: string;
  outcomeEn: string;
}

export interface StoryStage {
  promptAr: string;
  promptEn: string;
  locationLabelAr: string;
  locationLabelEn: string;
  targetX: number;
  targetZ: number;
  choices: readonly StoryChoice[];
}

export interface StoryAdventureDef {
  id: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  badgeId: string;
  stages: readonly StoryStage[];
  endings: Record<string, { titleAr: string; titleEn: string; descAr: string; descEn: string }>;
}

export const STORY_ADVENTURES: readonly StoryAdventureDef[] = [
  {
    id: 'story-sabaean-sundial',
    titleAr: 'سرّ مزولة مأرب الشمسية',
    titleEn: 'Secret of the Ma’rib Sundial',
    summaryAr: 'رحلة أثرية من 3 مراحل تكشف كيف قاس الأجداد الزمن وحموا المياه بالعلم.',
    summaryEn: 'A 3-stage archaeological mystery exploring ancient astronomy and water engineering.',
    badgeId: 'story-sabaean-keeper',
    stages: [
      {
        promptAr: 'وجدت نقشًا فلكيًا على أعمدة سبأ يربط ظل الظهيرة بقنوات الري. كيف تبدأ التحقيق؟',
        promptEn: 'You found an astronomical carving linking noon shadows to irrigation channels. How do you begin?',
        locationLabelAr: 'أطلال سبأ الأثرية',
        locationLabelEn: 'Sabaean Heritage Ruins',
        targetX: 56,
        targetZ: 58,
        choices: [
          {
            id: 'measure-angles',
            labelAr: 'قياس زوايا الظل بدقة هندسية',
            labelEn: 'Measure shadow angles precisely',
            nextStage: 1,
            xpBonus: 40,
            coinsBonus: 30,
            outcomeAr: 'سجّلت قياسات دقيقة كشفت بوابة مائية مدفونة تحت الرمال!',
            outcomeEn: 'Exact measurements revealed a buried sluice gate orientation!',
          },
          {
            id: 'consult-hamdan',
            labelAr: 'استشارة أ. همدان ومقارنة المخطوطات',
            labelEn: 'Consult Prof. Hamdan & archives',
            nextStage: 1,
            xpBonus: 35,
            coinsBonus: 35,
            outcomeAr: 'المخطوطات تطابقت مع الرموز ودلّتك على مسار المكتبة الكبرى.',
            outcomeEn: 'The archives matched the runes and pointed to the Grand Library.',
          },
        ],
      },
      {
        promptAr: 'أظهرت القياسات أن المِزولة كانت تُشغّل إنذارًا مبكرًا لموسم الفيضان. ما خطوتك التالية؟',
        promptEn: 'Your findings show the sundial alerted farmers before seasonal floods. What next?',
        locationLabelAr: 'المكتبة الكبرى',
        locationLabelEn: 'Grand Library Hall',
        targetX: -40,
        targetZ: -28,
        choices: [
          {
            id: 'build-model',
            labelAr: 'بناء مجسّم رقمي في الأكاديمية',
            labelEn: 'Build a digital model in Academy',
            nextStage: 2,
            xpBonus: 50,
            coinsBonus: 40,
            outcomeAr: 'انبهر الطلاب بالمحاكاة وتطوعوا لاختبارها في حوض النهر!',
            outcomeEn: 'Students cheered and volunteered to test it along the river!',
          },
          {
            id: 'share-club',
            labelAr: 'توثيق الكشف ومشاركته مع الأندية العالمية',
            labelEn: 'Share discovery with global clubs',
            nextStage: 2,
            xpBonus: 45,
            coinsBonus: 45,
            outcomeAr: 'تعاون باحثون من عدة دول في إثراء خريطة الآثار!',
            outcomeEn: 'Explorers worldwide contributed notes to enrich the heritage map!',
          },
        ],
      },
      {
        promptAr: 'اكتمل اللغز! كيف تخلّد إرث مِزولة مأرب داخل مدينة رتقاء؟',
        promptEn: 'The mystery is solved! How will you preserve the Ma’rib Sundial legacy in Rtiqa?',
        locationLabelAr: 'الأكاديمية العلمية',
        locationLabelEn: 'Science Academy',
        targetX: 0,
        targetZ: -6,
        choices: [
          {
            id: 'end-preserve',
            labelAr: 'تحويل الموقع إلى متحف مفتوح للتعليم',
            labelEn: 'Create an open-air heritage museum',
            nextStage: 'ending',
            endingId: 'guardian-of-heritage',
            xpBonus: 90,
            coinsBonus: 80,
            outcomeAr: 'أصبح الموقع منارة ثقافية يزورها الطلاب كل يوم!',
            outcomeEn: 'The site became an open cultural landmark visited daily!',
          },
          {
            id: 'end-modernize',
            labelAr: 'دمج فكرتها في شبكة الطاقة الشمسية الحديثة',
            labelEn: 'Adapt its design for smart solar grids',
            nextStage: 'ending',
            endingId: 'solar-innovator',
            xpBonus: 90,
            coinsBonus: 80,
            outcomeAr: 'ألهم التراث ابتكار متعقّبات شمسية عالية الكفاءة في المدينة!',
            outcomeEn: 'Ancient geometry inspired high-efficiency solar trackers!',
          },
        ],
      },
    ],
    endings: {
      'guardian-of-heritage': {
        titleAr: 'نهاية: حارس التراث الحيّ',
        titleEn: 'Ending: Guardian of Living Heritage',
        descAr: 'حفظت قصة الحضارة في متحف مفتوح يجمع التاريخ بالمعرفة.',
        descEn: 'You preserved civilization in an open museum blending history and science.',
      },
      'solar-innovator': {
        titleAr: 'نهاية: مُبتكر الطاقة الشمسية',
        titleEn: 'Ending: Solar Grid Innovator',
        descAr: 'حوّلت عبقرية الماضي إلى تقنية نظيفة تضيء مستقبل رتقاء.',
        descEn: 'You turned ancient wisdom into clean solar engineering for the future.',
      },
    },
  },
  {
    id: 'story-green-city',
    titleAr: 'مبادرة المدينة الخضراء',
    titleEn: 'Green City Initiative',
    summaryAr: 'طوّر خطة متكاملة للطاقة النظيفة والمياه النقية عبر أحياء المدينة.',
    summaryEn: 'Lead a 3-stage sustainability mission across the Harbor, Academy, and Energy Core.',
    badgeId: 'story-eco-architect',
    stages: [
      {
        promptAr: 'لاحظ الربان ياسين انخفاض نقاء مياه القناة الغربية صباحًا. ما أول إجراء تتخذه؟',
        promptEn: 'Capt. Yassin spotted lowered clarity in the west harbor canal. Your first action?',
        locationLabelAr: 'ميناء النهر الغربي',
        locationLabelEn: 'West River Harbor',
        targetX: -62,
        targetZ: 20,
        choices: [
          {
            id: 'bio-filter',
            labelAr: 'تركيب مرشّح نباتي طبيعي على الضفة',
            labelEn: 'Install natural bio-filtration reeds',
            nextStage: 1,
            xpBonus: 40,
            coinsBonus: 35,
            outcomeAr: 'بدأت النباتات بتصفية الشوائب وعادت الأسماك للظهور!',
            outcomeEn: 'Aquatic reeds purified the flow and restored river life!',
          },
          {
            id: 'sensor-grid',
            labelAr: 'توزيع حساسات ذكية لمراقبة النقاء لحظيًا',
            labelEn: 'Deploy live water-quality sensors',
            nextStage: 1,
            xpBonus: 45,
            coinsBonus: 30,
            outcomeAr: 'كشفت الحساسات مصدر الهدر وسهّلت إغلاقه فورًا.',
            outcomeEn: 'Sensors pinpointed the leak and sealed it instantly.',
          },
        ],
      },
      {
        promptAr: 'أصبح بإمكان محطة الطاقة توليد فائض نظيف للمدارس والمنازل. كيف توزّعه؟',
        promptEn: 'The Energy Core now produces clean surplus power. How should it be allocated?',
        locationLabelAr: 'محطة الطاقة',
        locationLabelEn: 'Energy Core Station',
        targetX: 44,
        targetZ: 36,
        choices: [
          {
            id: 'schools-first',
            labelAr: 'إضاءة مختبرات المدارس والملاعب المسائية',
            labelEn: 'Power school labs & evening sports courts',
            nextStage: 2,
            xpBonus: 50,
            coinsBonus: 40,
            outcomeAr: 'امتدت أنشطة الأندية الطلابية والملاعب حتى المساء!',
            outcomeEn: 'Student labs and sports courts glowed sustainably into evening!',
          },
          {
            id: 'transit-first',
            labelAr: 'تطوير الحافلات المدرسية والقطار الكهربائي',
            labelEn: 'Upgrade electric buses & Sky-Train',
            nextStage: 2,
            xpBonus: 50,
            coinsBonus: 40,
            outcomeAr: 'انخفضت الانبعاثات وتسارعت رحلات التنقل بين الأحياء!',
            outcomeEn: 'Zero-emission buses and trains connected every district smoothly!',
          },
        ],
      },
      {
        promptAr: 'حان وقت القرار الختامي: ما هو شعار حيّك البيئي الجديد؟',
        promptEn: 'Final stage: choose the lasting vision for your green neighborhood.',
        locationLabelAr: 'منزل المستكشف',
        locationLabelEn: 'Explorer Home Plaza',
        targetX: -36,
        targetZ: 56,
        choices: [
          {
            id: 'end-forest',
            labelAr: 'توسيع الغابة التعليمية حول النهر والشلال',
            labelEn: 'Expand the river & waterfall eco-forest',
            nextStage: 'ending',
            endingId: 'eco-forest-champion',
            xpBonus: 95,
            coinsBonus: 85,
            outcomeAr: 'ازدهرت أشجار الصنوبر وأصبحت المدينة أكثر برودة ونقاءً!',
            outcomeEn: 'Pine groves flourished and cooled the whole valley!',
          },
          {
            id: 'end-smart-grid',
            labelAr: 'بناء شبكة شمسية ذكية تربط كل المنازل',
            labelEn: 'Connect every home in a smart solar grid',
            nextStage: 'ending',
            endingId: 'smart-grid-pioneer',
            xpBonus: 95,
            coinsBonus: 85,
            outcomeAr: 'تحولت أسطح المدينة إلى مصدر طاقة مشترك ومستدام!',
            outcomeEn: 'Every home rooftop now shares clean community energy!',
          },
        ],
      },
    ],
    endings: {
      'eco-forest-champion': {
        titleAr: 'نهاية: بطل الغابة الحية',
        titleEn: 'Ending: Living Forest Champion',
        descAr: 'جعلت الطبيعة والشلال قلبًا نابضًا للعلم والاستجمام في رتقاء.',
        descEn: 'You made rivers and forests the beating heart of learning and recreation.',
      },
      'smart-grid-pioneer': {
        titleAr: 'نهاية: رائد الشبكة الذكية',
        titleEn: 'Ending: Smart Grid Pioneer',
        descAr: 'ابتكرت مدينة مكتفية ذاتيًا بالطاقة المتجددة وتعاون الجيران.',
        descEn: 'You built a self-sustaining city powered by neighborhood cooperation.',
      },
    },
  },
  {
    id: 'story-skyport-expedition',
    titleAr: 'بعثة مرصد الأفق',
    titleEn: 'Horizon Observatory Expedition',
    summaryAr: 'انطلق من ميناء السماء نحو المرصد الجبلي لإرسال رسالة علمية للنجوم.',
    summaryEn: 'Coordinate navigation from Sky-Port to the mountain Observatory.',
    badgeId: 'story-star-navigator',
    stages: [
      {
        promptAr: 'القائدة ريم تستعد لإقلاع منطاد الأرصاد. ما المعدات التي تفضّل تحميلها؟',
        promptEn: 'Capt. Reem is prepping the weather airship. What payload do you prioritize?',
        locationLabelAr: 'ميناء السماء',
        locationLabelEn: 'Sky-Port Terminal',
        targetX: 55,
        targetZ: -52,
        choices: [
          {
            id: 'optics-kit',
            labelAr: 'مناظير طيفية لدراسة السحب والرياح',
            labelEn: 'Spectral optics for cloud research',
            nextStage: 1,
            xpBonus: 45,
            coinsBonus: 35,
            outcomeAr: 'رصدت البعثة تيارات هوائية تساعد الطيارين على التوفير بالطاقة!',
            outcomeEn: 'You mapped wind currents that save flight energy!',
          },
          {
            id: 'relay-kit',
            labelAr: 'مكررات اتصال لربط الجزر والقرى الجبلية',
            labelEn: 'Signal relays for distant villages',
            nextStage: 1,
            xpBonus: 45,
            coinsBonus: 35,
            outcomeAr: 'تواصلت المدارس الجبلية فورًا مع مكتبة الأكاديمية!',
            outcomeEn: 'Mountain schools linked directly to the Academy library!',
          },
        ],
      },
      {
        promptAr: 'وصلتم إلى المرصد الفلكي الشمالي وسط سماء صافية. كيف تكملون الرصد؟',
        promptEn: 'You reached the Northern Observatory beneath clear skies. How do you proceed?',
        locationLabelAr: 'المرصد الفلكي',
        locationLabelEn: 'Northern Observatory',
        targetX: 0,
        targetZ: -56,
        choices: [
          {
            id: 'star-map',
            labelAr: 'رسم خريطة كوكبات يستفيد منها طلاب المدارس',
            labelEn: 'Chart star maps for school students',
            nextStage: 'ending',
            endingId: 'celestial-teacher',
            xpBonus: 110,
            coinsBonus: 95,
            outcomeAr: 'وُزّع أطلس النجوم على كل الفصول الدراسية في رتقاء!',
            outcomeEn: 'Your star atlas is now displayed in every Academy classroom!',
          },
          {
            id: 'global-beacon',
            labelAr: 'بث تحية علمية مشتركة لجميع الأندية العالمية',
            labelEn: 'Broadcast a global club science greeting',
            nextStage: 'ending',
            endingId: 'horizon-diplomat',
            xpBonus: 110,
            coinsBonus: 95,
            outcomeAr: 'تفاعلت فرق استكشاف من 20 دولة بإشارات ترحيب متزامنة!',
            outcomeEn: 'Explorer teams across regions responded with welcome beacons!',
          },
        ],
      },
    ],
    endings: {
      'celestial-teacher': {
        titleAr: 'نهاية: معلّم النجوم',
        titleEn: 'Ending: Celestial Teacher',
        descAr: 'حوّلت رحلة السماء إلى مرجع فلكي ممتع للأجيال القادمة.',
        descEn: 'You turned a high-altitude voyage into a lasting classroom atlas.',
      },
      'horizon-diplomat': {
        titleAr: 'نهاية: سفير الأفق العالمي',
        titleEn: 'Ending: Horizon Global Ambassador',
        descAr: 'وحّدت الأندية العلمية برسالة سلام ومعرفة عابرة للحدود.',
        descEn: 'You united global clubs with a peaceful scientific greeting.',
      },
    },
  },
];

export interface StoryProgressEntry {
  stage: number;
  choices: string[];
  endingId?: string;
  completedAt?: number;
}

export interface MysteryZoneDef {
  id: string;
  nameAr: string;
  nameEn: string;
  hintAr: string;
  hintEn: string;
  loreAr: string;
  loreEn: string;
  x: number;
  z: number;
  colorHex: string;
  rewardXp: number;
  rewardCoins: number;
  rewardGems: number;
}

export const MYSTERY_ZONES: readonly MysteryZoneDef[] = [
  {
    id: 'mystery-waterfall-grotto',
    nameAr: 'مغارة الشلال الخفية',
    nameEn: 'Hidden Waterfall Grotto',
    hintAr: 'خلف ستارة المياه عند الجرف الشمالي الغربي.',
    hintEn: 'Beside the cascading plunge pool in the NW cliff.',
    loreAr: 'سجل الجيولوجيا يظهر بلورات كوارتز تتشكل من صفاء مياه الجبال.',
    loreEn: 'Geological logs reveal quartz crystals nourished by pure mountain meltwater.',
    x: -46,
    z: -71,
    colorHex: '#38bdf8',
    rewardXp: 75,
    rewardCoins: 60,
    rewardGems: 4,
  },
  {
    id: 'mystery-beach-cove',
    nameAr: 'خليج المظلات والساحل',
    nameEn: 'Whispering Beach Cove',
    hintAr: 'الضفة الرملية الشمالية مقابل الشلال.',
    hintEn: 'Sandy northern riverbank cove lined with umbrellas.',
    loreAr: 'تيارات النهر الدافئة شكّلت مرفأً طبيعيًا لدراسة التنوع البيئي.',
    loreEn: 'Gentle currents formed a sheltered sandbar rich in river biodiversity.',
    x: -44,
    z: 5.2,
    colorHex: '#10b981',
    rewardXp: 60,
    rewardCoins: 50,
    rewardGems: 3,
  },
  {
    id: 'mystery-skyport-terrace',
    nameAr: 'شرفة ملاحة السماء',
    nameEn: 'Sky-Port Beacon Terrace',
    hintAr: 'بجانب الطائرة المتوقفة شمال شرق المدينة.',
    hintEn: 'Beside the parked twin-engine jet at Sky-Port.',
    loreAr: 'من هذه المنصة تُعاير بوصلات الرحلات التعليمية بين الجزر.',
    loreEn: 'From this terrace, student navigators calibrate eco-flight compasses.',
    x: 62,
    z: -48,
    colorHex: '#a78bfa',
    rewardXp: 80,
    rewardCoins: 65,
    rewardGems: 4,
  },
  {
    id: 'mystery-sabaean-vault',
    nameAr: 'قبو النقوش السبئية',
    nameEn: 'Sabaean Inscription Vault',
    hintAr: 'جنوب شرق الواحة خلف الأعمدة البرونزية.',
    hintEn: 'South-east desert oasis behind the bronze colonnade.',
    loreAr: 'لوحات هندسية تشرح كيف وزّع مهندسو سبأ المياه بعدالة طوال العام.',
    loreEn: 'Carved tablets show how Sabaean engineers distributed water year-round.',
    x: 59,
    z: 63,
    colorHex: '#f59e0b',
    rewardXp: 85,
    rewardCoins: 70,
    rewardGems: 5,
  },
];

export interface RobotModuleDef {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  costCoins: number;
  minLevel: number;
  bonusInt: number;
  bonusAgi: number;
  bonusCoop: number;
}

export const ROBOT_MODULES: readonly RobotModuleDef[] = [
  {
    id: 'core-basic',
    nameAr: 'وحدة التحليل الأساسية',
    nameEn: 'Basic Logic Core',
    descAr: 'الوحدة القياسية للروبوت التعليمي «رافق».',
    descEn: 'Standard guidance core for Rafeq.',
    costCoins: 0,
    minLevel: 1,
    bonusInt: 4,
    bonusAgi: 2,
    bonusCoop: 3,
  },
  {
    id: 'mod-optics',
    nameAr: 'مستشعر البصريات الذكي',
    nameEn: 'Smart Optics Sensor',
    descAr: 'يرفع دقة القراءة والمسح البيئي.',
    descEn: 'Boosts optical analysis and terrain scanning.',
    costCoins: 85,
    minLevel: 2,
    bonusInt: 12,
    bonusAgi: 4,
    bonusCoop: 2,
  },
  {
    id: 'mod-aero',
    nameAr: 'أجنحة التوازن الخفيفة',
    nameEn: 'Aero Balance Fins',
    descAr: 'تعزز سرعة المناورة في سباقات الاستكشاف.',
    descEn: 'Increases agility during navigation courses.',
    costCoins: 110,
    minLevel: 3,
    bonusInt: 4,
    bonusAgi: 14,
    bonusCoop: 4,
  },
  {
    id: 'mod-empathy',
    nameAr: 'منارة التعاون والإرشاد',
    nameEn: 'Empathy Beacon Array',
    descAr: 'تزيد فعالية الدعم الجماعي والأحداث العالمية.',
    descEn: 'Strengthens teamwork synergy and global event aid.',
    costCoins: 130,
    minLevel: 4,
    bonusInt: 8,
    bonusAgi: 4,
    bonusCoop: 15,
  },
];

export interface RobotState {
  name: string;
  level: number;
  xp: number;
  intelligence: number;
  agility: number;
  cooperation: number;
  energy: number; // 0..100 (gentle child-safe pacing)
  activeModule: string;
  unlockedModules: string[];
  wins: number;
}

export function createDefaultRobotState(): RobotState {
  return {
    name: 'رافق',
    level: 1,
    xp: 0,
    intelligence: 18,
    agility: 14,
    cooperation: 16,
    energy: 100,
    activeModule: 'core-basic',
    unlockedModules: ['core-basic'],
    wins: 0,
  };
}

export function getRobotPower(robot: RobotState): { int: number; agi: number; coop: number; total: number } {
  const mod = ROBOT_MODULES.find((m) => m.id === robot.activeModule) ?? ROBOT_MODULES[0];
  const int = robot.intelligence + mod.bonusInt;
  const agi = robot.agility + mod.bonusAgi;
  const coop = robot.cooperation + mod.bonusCoop;
  return { int, agi, coop, total: int + agi + coop };
}

export interface RobotOpponentDef {
  id: string;
  nameAr: string;
  nameEn: string;
  specialty: 'int' | 'agi' | 'coop';
  powerTarget: number;
  rewardXp: number;
  rewardCoins: number;
}

export const ROBOT_OPPONENTS: readonly RobotOpponentDef[] = [
  { id: 'bot-siraj', nameAr: 'المسبار سراج', nameEn: 'Probe Siraj', specialty: 'int', powerTarget: 55, rewardXp: 35, rewardCoins: 28 },
  { id: 'bot-ofoq', nameAr: 'الروبوت أفق', nameEn: 'Scout Ofoq', specialty: 'agi', powerTarget: 74, rewardXp: 50, rewardCoins: 42 },
  { id: 'bot-saba', nameAr: 'حارس سبأ الآلي', nameEn: 'Sabaean Automaton', specialty: 'coop', powerTarget: 96, rewardXp: 70, rewardCoins: 60 },
];

export interface VehicleSkinDef {
  id: string;
  nameAr: string;
  nameEn: string;
  colorHex: string;
  costCoins: number;
}

export const VEHICLE_SKINS: readonly VehicleSkinDef[] = [
  { id: 'veh-rtiqa-teal', nameAr: 'تركواز رتقاء', nameEn: 'Rtiqa Teal', colorHex: '#0d9488', costCoins: 0 },
  { id: 'veh-sky-cobalt', nameAr: 'أزرق الأفق', nameEn: 'Horizon Cobalt', colorHex: '#0284c7', costCoins: 65 },
  { id: 'veh-desert-gold', nameAr: 'ذهب الصحراء', nameEn: 'Desert Gold', colorHex: '#d97706', costCoins: 80 },
  { id: 'veh-emerald-eco', nameAr: 'زمرد الطبيعة', nameEn: 'Eco Emerald', colorHex: '#10b981', costCoins: 90 },
  { id: 'veh-royal-indigo', nameAr: 'بنفسجي المرصد', nameEn: 'Observatory Indigo', colorHex: '#6366f1', costCoins: 110 },
];

export interface FastTravelPoint {
  id: string;
  nameAr: string;
  nameEn: string;
  x: number;
  z: number;
  color: string;
}

export const FAST_TRAVEL_POINTS: readonly FastTravelPoint[] = [
  { id: 'ft-academy', nameAr: 'الأكاديمية العلمية', nameEn: 'Science Academy', x: 0, z: 6, color: '#0d9488' },
  { id: 'ft-home', nameAr: 'منزلي وحديقته', nameEn: 'Explorer Home', x: -36, z: 47, color: '#f59e0b' },
  { id: 'ft-library', nameAr: 'المكتبة الكبرى', nameEn: 'Grand Library', x: -40, z: -18, color: '#38bdf8' },
  { id: 'ft-court', nameAr: 'الملعب والمختبرات', nameEn: 'Court & Labs', x: 37, z: -6, color: '#10b981' },
  { id: 'ft-skyport', nameAr: 'ميناء السماء', nameEn: 'Sky-Port', x: 52, z: -48, color: '#a78bfa' },
  { id: 'ft-waterfall', nameAr: 'الشلال والغابة', nameEn: 'Waterfall & Forest', x: -46, z: -66, color: '#0ea5e9' },
  { id: 'ft-harbor', nameAr: 'الميناء والشاطئ', nameEn: 'Harbor & Beach', x: -44, z: 3.5, color: '#22d3ee' },
  { id: 'ft-sabaean', nameAr: 'واحة سبأ الأثرية', nameEn: 'Sabaean Oasis', x: 54, z: 54, color: '#fbbf24' },
  { id: 'ft-clinic', nameAr: 'المستشفى العلمي', nameEn: 'Medical Clinic', x: -64, z: -26, color: '#ec4899' },
  { id: 'ft-farm', nameAr: 'وادي الرياضيات والمزرعة', nameEn: 'Math Valley & Farm', x: 80, z: -4, color: '#10b981' },
  { id: 'ft-factory', nameAr: 'المصنع البيئي النظيف', nameEn: 'Harbor Eco-Factory', x: -94, z: 24, color: '#38bdf8' },
];

export function getNpcScheduleActivity(timeOfDay: number, arabic: boolean): { label: string; slot: 'morning' | 'noon' | 'afternoon' | 'evening' } {
  const t = ((timeOfDay % 1) + 1) % 1;
  if (t >= 0.22 && t < 0.42) {
    return { slot: 'morning', label: arabic ? 'حصة دراسية صباحية' : 'Morning Class Session' };
  }
  if (t >= 0.42 && t < 0.62) {
    return { slot: 'noon', label: arabic ? 'تجارب المختبر والأبحاث' : 'Noon Lab Research' };
  }
  if (t >= 0.62 && t < 0.8) {
    return { slot: 'afternoon', label: arabic ? 'أنشطة الساحة والأندية' : 'Afternoon Club Courtyard' };
  }
  return { slot: 'evening', label: arabic ? 'رصد النجوم والمراجعة' : 'Evening Stargazing' };
}

export interface RobotTrainResult {
  ok: boolean;
  robot: RobotState;
  xpGain: number;
  statGain: number;
  reason?: 'low_energy';
}

export function trainRobot(
  robot: RobotState,
  focus: 'intelligence' | 'agility' | 'cooperation',
  options?: { bonusMultiplier?: number; reducedEnergy?: boolean },
): RobotTrainResult {
  const cost = options?.reducedEnergy ? 14 : 20;
  if (robot.energy < cost) {
    return { ok: false, robot, xpGain: 0, statGain: 0, reason: 'low_energy' };
  }
  const mult = options?.bonusMultiplier ?? 1;
  const xpGain = Math.round(32 * mult);
  const statGain = Math.max(2, Math.round(3 * mult));
  const nextXp = robot.xp + xpGain;
  const nextLevel = Math.floor(Math.sqrt(nextXp / 65)) + 1;
  return {
    ok: true,
    xpGain,
    statGain,
    robot: {
      ...robot,
      xp: nextXp,
      level: nextLevel,
      energy: Math.max(0, robot.energy - cost),
      intelligence: focus === 'intelligence' ? robot.intelligence + statGain : robot.intelligence,
      agility: focus === 'agility' ? robot.agility + statGain : robot.agility,
      cooperation: focus === 'cooperation' ? robot.cooperation + statGain : robot.cooperation,
    },
  };
}

export function runRobotChallenge(
  robot: RobotState,
  opponent: RobotOpponentDef,
  quizBonusPoints: number,
): { won: boolean; playerScore: number; opponentScore: number; robot: RobotState; coinsWon: number; xpWon: number } {
  const p = getRobotPower(robot);
  const specialtyBonus = opponent.specialty === 'int' ? p.int : opponent.specialty === 'agi' ? p.agi : p.coop;
  const playerScore = Math.round(p.total * 0.65 + specialtyBonus * 0.8 + quizBonusPoints);
  const won = playerScore >= opponent.powerTarget;
  const xpWon = won ? opponent.rewardXp : Math.round(opponent.rewardXp * 0.35);
  const coinsWon = won ? opponent.rewardCoins : Math.round(opponent.rewardCoins * 0.25);
  const nextXp = robot.xp + xpWon;
  return {
    won,
    playerScore,
    opponentScore: opponent.powerTarget,
    coinsWon,
    xpWon,
    robot: {
      ...robot,
      xp: nextXp,
      level: Math.floor(Math.sqrt(nextXp / 65)) + 1,
      wins: won ? robot.wins + 1 : robot.wins,
      energy: Math.max(0, robot.energy - 10),
    },
  };
}

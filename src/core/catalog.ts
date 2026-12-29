export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type ItemKind = 'backpack' | 'tool' | 'optic' | 'device' | 'instrument' | 'consumable';
export type MapId = 'metropolis' | 'island';
export type WeatherKind = 'clear' | 'rain' | 'breeze' | 'fog';
export type WeatherMode = 'auto' | WeatherKind;
export type BackpackId =
  | 'school-bag'
  | 'adventurer-pack'
  | 'scientist-pack'
  | 'engineer-pack'
  | 'medic-pack'
  | 'explorer-pack'
  | 'astronaut-pack';

export interface StatBonus {
  speed: number; // % movement boost (e.g., 8 = +8%)
  scanRange: number; // meters added to radar & pickup detection
  knowledgePower: number; // bonus duel score rate & stability buffer
  bagCapacity: number; // max tool slots carried
  focusBonus: number; // max focus energy added
}

export interface CatalogItem {
  readonly id: string;
  readonly kind: ItemKind;
  readonly rarity: Rarity;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly descAr: string;
  readonly descEn: string;
  readonly icon: string; // concise glyph or symbol
  readonly colorHex: string;
  readonly baseStats: StatBonus;
  readonly upgradeCostBase: number;
  readonly craftInto?: string; // combine 2 copies -> upgraded rarity item
  readonly worldScale?: number;
}

export interface OwnedItem {
  uid: string;
  itemId: string;
  level: number; // 1..5
}

export const RARITY_META: Record<
  Rarity,
  { labelAr: string; labelEn: string; color: string; border: string; bg: string; order: number }
> = {
  common: {
    labelAr: 'عادي',
    labelEn: 'Common',
    color: '#94A3B8',
    border: 'rgba(148,163,184,0.45)',
    bg: 'rgba(148,163,184,0.12)',
    order: 0,
  },
  rare: {
    labelAr: 'نادر',
    labelEn: 'Rare',
    color: '#38BDF8',
    border: 'rgba(56,189,248,0.55)',
    bg: 'rgba(56,189,248,0.14)',
    order: 1,
  },
  epic: {
    labelAr: 'ملحمي',
    labelEn: 'Epic',
    color: '#A78BFA',
    border: 'rgba(167,139,250,0.6)',
    bg: 'rgba(167,139,250,0.16)',
    order: 2,
  },
  legendary: {
    labelAr: 'أسطوري',
    labelEn: 'Legendary',
    color: '#F59E0B',
    border: 'rgba(245,158,11,0.7)',
    bg: 'rgba(245,158,11,0.16)',
    order: 3,
  },
};

export const BACKPACK_CATALOG: readonly CatalogItem[] = [
  {
    id: 'school-bag',
    kind: 'backpack',
    rarity: 'common',
    nameAr: 'حقيبة مدرسية',
    nameEn: 'School Bag',
    descAr: 'حقيبة البداية العملية لحمل الأدوات الأساسية.',
    descEn: 'Reliable starter satchel for essential study tools.',
    icon: 'SB',
    colorHex: '#d99b38',
    baseStats: { speed: 0, scanRange: 0, knowledgePower: 0, bagCapacity: 4, focusBonus: 0 },
    upgradeCostBase: 40,
    craftInto: 'adventurer-pack',
  },
  {
    id: 'adventurer-pack',
    kind: 'backpack',
    rarity: 'rare',
    nameAr: 'حقيبة المغامر',
    nameEn: 'Adventurer Pack',
    descAr: 'خفيفة الوزن وتمنح سرعة إضافية ومساحة أكبر للاستكشاف.',
    descEn: 'Lightweight field pack with extra speed and storage.',
    icon: 'AV',
    colorHex: '#2f855a',
    baseStats: { speed: 10, scanRange: 6, knowledgePower: 6, bagCapacity: 6, focusBonus: 15 },
    upgradeCostBase: 60,
    craftInto: 'explorer-pack',
  },
  {
    id: 'scientist-pack',
    kind: 'backpack',
    rarity: 'rare',
    nameAr: 'حقيبة العالم',
    nameEn: 'Scientist Pack',
    descAr: 'مزوّدة بأنابيب تحليل ترفع كفاءة المواجهات العلمية.',
    descEn: 'Equipped with lab canisters that boost duel precision.',
    icon: 'SC',
    colorHex: '#0ea5e9',
    baseStats: { speed: 4, scanRange: 10, knowledgePower: 18, bagCapacity: 6, focusBonus: 15 },
    upgradeCostBase: 65,
    craftInto: 'astronaut-pack',
  },
  {
    id: 'engineer-pack',
    kind: 'backpack',
    rarity: 'epic',
    nameAr: 'حقيبة المهندس',
    nameEn: 'Engineer Pack',
    descAr: 'هيكل معدني متين يوسع السعة ويعزز الهندسة والتوازن.',
    descEn: 'Reinforced toolkit frame expanding capacity and control.',
    icon: 'EN',
    colorHex: '#eab308',
    baseStats: { speed: 6, scanRange: 12, knowledgePower: 22, bagCapacity: 8, focusBonus: 25 },
    upgradeCostBase: 90,
    craftInto: 'astronaut-pack',
  },
  {
    id: 'medic-pack',
    kind: 'backpack',
    rarity: 'epic',
    nameAr: 'حقيبة الإسعاف العلمي',
    nameEn: 'Field Aid Pack',
    descAr: 'تسرّع إنقاذ الزملاء وتزيد طاقة التركيز القصوى.',
    descEn: 'Accelerates teammate rescues and expands max focus energy.',
    icon: 'MD',
    colorHex: '#10b981',
    baseStats: { speed: 12, scanRange: 10, knowledgePower: 14, bagCapacity: 7, focusBonus: 40 },
    upgradeCostBase: 85,
    craftInto: 'astronaut-pack',
  },
  {
    id: 'explorer-pack',
    kind: 'backpack',
    rarity: 'epic',
    nameAr: 'حقيبة المستكشف',
    nameEn: 'Explorer Pack',
    descAr: 'تضم بوصلة وقمر رصد يكشف الكنوز والمنافسين من بعيد.',
    descEn: 'Features compass housing to detect distant crates and rivals.',
    icon: 'EX',
    colorHex: '#c084fc',
    baseStats: { speed: 14, scanRange: 22, knowledgePower: 16, bagCapacity: 8, focusBonus: 25 },
    upgradeCostBase: 95,
    craftInto: 'astronaut-pack',
  },
  {
    id: 'astronaut-pack',
    kind: 'backpack',
    rarity: 'legendary',
    nameAr: 'حقيبة رائد الفضاء',
    nameEn: 'Astronaut Pack',
    descAr: 'أرقى حقيبة في رتقاء بأجنحة طاقة وقدرات استثنائية.',
    descEn: 'Apex orbital pack delivering unmatched capacity and boosts.',
    icon: 'AS',
    colorHex: '#f59e0b',
    baseStats: { speed: 20, scanRange: 28, knowledgePower: 30, bagCapacity: 10, focusBonus: 50 },
    upgradeCostBase: 140,
  },
];

export const TOOL_CATALOG: readonly CatalogItem[] = [
  {
    id: 'pencil',
    kind: 'tool',
    rarity: 'common',
    nameAr: 'قلم رصاص',
    nameEn: 'Graphite Pencil',
    descAr: 'يساعد في الحسابات السريعة أثناء المواجهات.',
    descEn: 'Supports rapid calculations in scientific duels.',
    icon: '✎',
    colorHex: '#fbbf24',
    baseStats: { speed: 0, scanRange: 0, knowledgePower: 5, bagCapacity: 0, focusBonus: 0 },
    upgradeCostBase: 25,
    craftInto: 'color-pencils',
  },
  {
    id: 'notebook',
    kind: 'tool',
    rarity: 'common',
    nameAr: 'دفتر ملاحظات',
    nameEn: 'Field Notebook',
    descAr: 'يزيد ثبات التركيز ويحفظ المعطيات.',
    descEn: 'Improves focus stability and logs discoveries.',
    icon: '▤',
    colorHex: '#2dd4bf',
    baseStats: { speed: 0, scanRange: 2, knowledgePower: 4, bagCapacity: 0, focusBonus: 10 },
    upgradeCostBase: 25,
    craftInto: 'book',
  },
  {
    id: 'color-pencils',
    kind: 'tool',
    rarity: 'rare',
    nameAr: 'أقلام ملونة',
    nameEn: 'Color Pencils',
    descAr: 'تحسّن التخطيط البصري وتضاعف سرعة الرسم الهندسي.',
    descEn: 'Enhances visual mapping and geometry speed.',
    icon: '⟠',
    colorHex: '#fb7185',
    baseStats: { speed: 2, scanRange: 3, knowledgePower: 10, bagCapacity: 0, focusBonus: 5 },
    upgradeCostBase: 40,
    craftInto: 'blueprint',
  },
  {
    id: 'book',
    kind: 'tool',
    rarity: 'rare',
    nameAr: 'موسوعة علمية',
    nameEn: 'Science Encyclopedia',
    descAr: 'مرجع شامل يعزز القوة المعرفية وطاقة التركيز.',
    descEn: 'Rich reference boosting duel efficiency and focus.',
    icon: '▣',
    colorHex: '#38bdf8',
    baseStats: { speed: 0, scanRange: 4, knowledgePower: 14, bagCapacity: 0, focusBonus: 18 },
    upgradeCostBase: 45,
    craftInto: 'tablet',
  },
  {
    id: 'ruler-set',
    kind: 'instrument',
    rarity: 'common',
    nameAr: 'مسطرة ومنقلة',
    nameEn: 'Geometry Set',
    descAr: 'ترفع دقة موازنة الجسور والزوايا البصرية.',
    descEn: 'Sharpens bridge torque and optical angle precision.',
    icon: '∠',
    colorHex: '#cbd5e1',
    baseStats: { speed: 0, scanRange: 2, knowledgePower: 8, bagCapacity: 0, focusBonus: 4 },
    upgradeCostBase: 30,
    craftInto: 'blueprint',
  },
  {
    id: 'calculator',
    kind: 'device',
    rarity: 'rare',
    nameAr: 'آلة حاسبة علمية',
    nameEn: 'Scientific Calculator',
    descAr: 'تختصر وقت الحسابات وتكشف مؤشرات أدق.',
    descEn: 'Accelerates computation and stabilizes target readouts.',
    icon: '∑',
    colorHex: '#60a5fa',
    baseStats: { speed: 2, scanRange: 3, knowledgePower: 15, bagCapacity: 0, focusBonus: 8 },
    upgradeCostBase: 45,
    craftInto: 'tablet',
  },
  {
    id: 'compass',
    kind: 'optic',
    rarity: 'rare',
    nameAr: 'بوصلة ميدانية',
    nameEn: 'Field Compass',
    descAr: 'توسّع مدى الكشف على الخريطة المصغرة وتزيد الحركة.',
    descEn: 'Expands mini-map scan radius and field navigation speed.',
    icon: '⊕',
    colorHex: '#f59e0b',
    baseStats: { speed: 6, scanRange: 14, knowledgePower: 6, bagCapacity: 0, focusBonus: 0 },
    upgradeCostBase: 45,
    craftInto: 'telescope',
  },
  {
    id: 'magnifier',
    kind: 'optic',
    rarity: 'common',
    nameAr: 'عدسة مكبّرة',
    nameEn: 'Magnifying Lens',
    descAr: 'تكشف تفاصيل الصناديق والكنوز القريبة بوضوح.',
    descEn: 'Highlights nearby supply crates and subtle clues.',
    icon: '⌕',
    colorHex: '#94a3b8',
    baseStats: { speed: 0, scanRange: 10, knowledgePower: 6, bagCapacity: 0, focusBonus: 0 },
    upgradeCostBase: 30,
    craftInto: 'microscope',
  },
  {
    id: 'battery',
    kind: 'device',
    rarity: 'rare',
    nameAr: 'خلية طاقة',
    nameEn: 'Energy Cell',
    descAr: 'تزيد سرعة الركض وتمنح احتياطي تركيز إضافيًا.',
    descEn: 'Powers faster sprinting and reserves extra focus energy.',
    icon: '⚡',
    colorHex: '#a78bfa',
    baseStats: { speed: 8, scanRange: 2, knowledgePower: 8, bagCapacity: 0, focusBonus: 20 },
    upgradeCostBase: 50,
    craftInto: 'solar-pack',
  },
  {
    id: 'wire',
    kind: 'instrument',
    rarity: 'common',
    nameAr: 'ملف أسلاك معزولة',
    nameEn: 'Wire Spool',
    descAr: 'مكوّن هندسي مهم لتعزيز كفاءة الطاقة.',
    descEn: 'Core engineering component for power simulations.',
    icon: '◎',
    colorHex: '#fb923c',
    baseStats: { speed: 2, scanRange: 0, knowledgePower: 7, bagCapacity: 0, focusBonus: 8 },
    upgradeCostBase: 30,
    craftInto: 'robotics-kit',
  },
  {
    id: 'camera',
    kind: 'optic',
    rarity: 'rare',
    nameAr: 'كاميرا بحثية',
    nameEn: 'Research Camera',
    descAr: 'توسّع استشعار المنافسين وترصد الكنوز مبكرًا.',
    descEn: 'Extends rival detection and documents golden drops.',
    icon: '◩',
    colorHex: '#38bdf8',
    baseStats: { speed: 4, scanRange: 16, knowledgePower: 8, bagCapacity: 0, focusBonus: 5 },
    upgradeCostBase: 50,
    craftInto: 'telescope',
  },
  {
    id: 'blueprint',
    kind: 'instrument',
    rarity: 'epic',
    nameAr: 'مخطط هندسي متقدم',
    nameEn: 'Master Blueprint',
    descAr: 'يمنح أفضلية قوية في تحديات الهندسة والاتزان.',
    descEn: 'Grants strong leverage in engineering and torque duels.',
    icon: '◈',
    colorHex: '#818cf8',
    baseStats: { speed: 4, scanRange: 8, knowledgePower: 22, bagCapacity: 0, focusBonus: 18 },
    upgradeCostBase: 70,
    craftInto: 'robotics-kit',
  },
  {
    id: 'microscope',
    kind: 'optic',
    rarity: 'epic',
    nameAr: 'مجهر رقمي',
    nameEn: 'Digital Microscope',
    descAr: 'يعزز دقة التحليل العلمي ويوسع نطاق الرصد.',
    descEn: 'Boosts scientific accuracy and extends radar clarity.',
    icon: '◉',
    colorHex: '#a78bfa',
    baseStats: { speed: 2, scanRange: 18, knowledgePower: 24, bagCapacity: 0, focusBonus: 14 },
    upgradeCostBase: 75,
    craftInto: 'tablet',
  },
  {
    id: 'telescope',
    kind: 'optic',
    rarity: 'epic',
    nameAr: 'تلسكوب استكشافي',
    nameEn: 'Survey Telescope',
    descAr: 'يكشف تحركات المنافسين والكنوز عبر أحياء كاملة.',
    descEn: 'Tracks rivals and rare drops across entire districts.',
    icon: '⌖',
    colorHex: '#c084fc',
    baseStats: { speed: 5, scanRange: 30, knowledgePower: 18, bagCapacity: 0, focusBonus: 12 },
    upgradeCostBase: 75,
    craftInto: 'solar-pack',
  },
  {
    id: 'tablet',
    kind: 'device',
    rarity: 'legendary',
    nameAr: 'حاسوب لوحي علمي',
    nameEn: 'Research Tablet',
    descAr: 'أداة أسطورية تضاعف سرعة الحل ودقة المحاكيات.',
    descEn: 'Legendary field computer elevating every duel system.',
    icon: '⊞',
    colorHex: '#f59e0b',
    baseStats: { speed: 6, scanRange: 20, knowledgePower: 32, bagCapacity: 0, focusBonus: 26 },
    upgradeCostBase: 110,
  },
  {
    id: 'robotics-kit',
    kind: 'instrument',
    rarity: 'legendary',
    nameAr: 'طقم روبوتات ذكي',
    nameEn: 'Robotics Kit',
    descAr: 'يعزز الرفيق «رافق» ويمنح تفوقًا استراتيجيًا مذهلًا.',
    descEn: 'Supercharges Buddy drone for major tactical advantage.',
    icon: '⬡',
    colorHex: '#fbbf24',
    baseStats: { speed: 12, scanRange: 22, knowledgePower: 30, bagCapacity: 0, focusBonus: 30 },
    upgradeCostBase: 115,
  },
  {
    id: 'solar-pack',
    kind: 'device',
    rarity: 'legendary',
    nameAr: 'وحدة شمسية فائقة',
    nameEn: 'Apex Solar Core',
    descAr: 'تولّد طاقة مستدامة ترفع السرعة والتركيز معًا.',
    descEn: 'Sustained clean power boosting both speed and focus.',
    icon: '☼',
    colorHex: '#f59e0b',
    baseStats: { speed: 15, scanRange: 14, knowledgePower: 25, bagCapacity: 0, focusBonus: 42 },
    upgradeCostBase: 115,
  },
];

export const ALL_ITEMS: readonly CatalogItem[] = [...BACKPACK_CATALOG, ...TOOL_CATALOG];

const ITEM_MAP = new Map<string, CatalogItem>();
for (const item of ALL_ITEMS) ITEM_MAP.set(item.id, item);

export function getCatalogItem(id: string): CatalogItem | undefined {
  return ITEM_MAP.get(id);
}

export function getItemUpgradeCost(item: CatalogItem, currentLevel: number): number {
  return Math.round(item.upgradeCostBase * Math.pow(1.45, Math.max(0, currentLevel - 1)));
}

export function getScaledStats(item: CatalogItem, level: number): StatBonus {
  const mult = 1 + (Math.max(1, Math.min(5, level)) - 1) * 0.22;
  return {
    speed: Math.round(item.baseStats.speed * mult),
    scanRange: Math.round(item.baseStats.scanRange * mult),
    knowledgePower: Math.round(item.baseStats.knowledgePower * mult),
    bagCapacity: item.baseStats.bagCapacity + (item.kind === 'backpack' ? Math.floor((level - 1) / 2) : 0),
    focusBonus: Math.round(item.baseStats.focusBonus * mult),
  };
}

export function computeLoadoutStats(backpack: OwnedItem, tools: readonly OwnedItem[]): StatBonus {
  const total: StatBonus = {
    speed: 0,
    scanRange: 28, // base mini-map & detection radius in meters
    knowledgePower: 10,
    bagCapacity: 4,
    focusBonus: 0,
  };
  const bpDef = getCatalogItem(backpack.itemId);
  if (bpDef) {
    const bpStats = getScaledStats(bpDef, backpack.level);
    total.speed += bpStats.speed;
    total.scanRange += bpStats.scanRange;
    total.knowledgePower += bpStats.knowledgePower;
    total.bagCapacity = bpStats.bagCapacity;
    total.focusBonus += bpStats.focusBonus;
  }
  for (const t of tools) {
    const def = getCatalogItem(t.itemId);
    if (!def) continue;
    const s = getScaledStats(def, t.level);
    total.speed += s.speed;
    total.scanRange += s.scanRange;
    total.knowledgePower += s.knowledgePower;
    total.focusBonus += s.focusBonus;
  }
  total.speed = Math.min(60, total.speed);
  total.scanRange = Math.min(95, total.scanRange);
  return total;
}

export function pickRandomLoot(rarityBias: number): CatalogItem {
  // rarityBias 0 (normal crate) .. 1 (golden treasure drop)
  const roll = Math.random();
  let target: Rarity = 'common';
  if (rarityBias >= 0.8) {
    target = roll < 0.48 ? 'legendary' : roll < 0.9 ? 'epic' : 'rare';
  } else if (rarityBias >= 0.4) {
    target = roll < 0.14 ? 'legendary' : roll < 0.46 ? 'epic' : roll < 0.84 ? 'rare' : 'common';
  } else {
    target = roll < 0.05 ? 'legendary' : roll < 0.2 ? 'epic' : roll < 0.55 ? 'rare' : 'common';
  }

  const pool = ALL_ITEMS.filter(
    (item) => item.rarity === target && item.id !== 'school-bag',
  );
  if (pool.length === 0) return TOOL_CATALOG[0];
  return pool[Math.floor(Math.random() * pool.length)];
}

export type HeadwearId = 'none' | 'cap' | 'beret' | 'helmet' | 'visor' | 'keffiyeh' | 'hijab' | 'straw-hat';
export type EyewearId = 'none' | 'glasses' | 'goggles' | 'tech-visor';
export type OutfitStyleId =
  | 'explorer-jacket'
  | 'lab-coat'
  | 'heritage-robe'
  | 'sport-hoodie'
  | 'astro-suit'
  | 'field-vest';
export type ShoeStyleId = 'sneakers' | 'hiking-boots' | 'aero-runners' | 'desert-boots';
export type ParachuteSkinId = 'rtiqa-teal' | 'sunrise-gold' | 'crimson-wing' | 'emerald-star';
export type BuddySkinId = 'orb-classic' | 'aero-owl' | 'solar-hex' | 'crystal-core';
export type HomeThemeId = 'oasis-study' | 'sky-observatory' | 'heritage-majlis';

export interface ExplorerAppearance {
  skinColor: string;
  hairColor: string;
  jacketColor: string;
  pantsColor: string;
  headwear: HeadwearId;
  eyewear: EyewearId;
  outfitStyle?: OutfitStyleId;
  shoeStyle?: ShoeStyleId;
  shoeColor?: string;
  parachuteSkin?: ParachuteSkinId;
  buddySkin?: BuddySkinId;
}

export const DEFAULT_APPEARANCE: ExplorerAppearance = {
  skinColor: '#c98a60',
  hairColor: '#252a30',
  jacketColor: '#1f6f7e',
  pantsColor: '#283847',
  headwear: 'cap',
  eyewear: 'none',
  outfitStyle: 'explorer-jacket',
  shoeStyle: 'sneakers',
  shoeColor: '#e2e8f0',
  parachuteSkin: 'rtiqa-teal',
  buddySkin: 'orb-classic',
};

export const SKIN_PALETTE = ['#f0c8a8', '#d7a078', '#c98a60', '#9f6640', '#6e4228'];
export const HAIR_PALETTE = ['#1e2228', '#463222', '#7d4f2a', '#243a4c', '#b4874b'];
export const JACKET_PALETTE = ['#1f6f7e', '#2f7a57', '#355070', '#8d5b2d', '#4f46e5', '#be4a56'];
export const SHOE_PALETTE = ['#e2e8f0', '#0ea5e9', '#f59e0b', '#10b981', '#1e293b', '#be123c'];

export interface CosmeticOption<T extends string> {
  readonly id: T;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly colorHex: string;
  readonly costCoins: number;
}

export const OUTFIT_OPTIONS: readonly CosmeticOption<OutfitStyleId>[] = [
  { id: 'explorer-jacket', nameAr: 'سترة المستكشف', nameEn: 'Explorer Jacket', colorHex: '#1f6f7e', costCoins: 0 },
  { id: 'lab-coat', nameAr: 'معطف المختبر العلمي', nameEn: 'Scientist Lab Coat', colorHex: '#f8fafc', costCoins: 0 },
  { id: 'heritage-robe', nameAr: 'الزي التراثي الأصيل', nameEn: 'Heritage Scholar Robe', colorHex: '#b45309', costCoins: 0 },
  { id: 'sport-hoodie', nameAr: 'رداء الحركة الرياضي', nameEn: 'Aero Sport Hoodie', colorHex: '#0ea5e9', costCoins: 0 },
  { id: 'astro-suit', nameAr: 'بدلة الأفق الفضائية', nameEn: 'Astro Horizon Suit', colorHex: '#6366f1', costCoins: 0 },
  { id: 'field-vest', nameAr: 'سترة الرحلات الميدانية', nameEn: 'Field Expedition Vest', colorHex: '#059669', costCoins: 0 },
];

export const SHOE_OPTIONS: readonly CosmeticOption<ShoeStyleId>[] = [
  { id: 'sneakers', nameAr: 'حذاء أكاديمي', nameEn: 'Campus Sneakers', colorHex: '#e2e8f0', costCoins: 0 },
  { id: 'hiking-boots', nameAr: 'حذاء جبال متين', nameEn: 'Alpine Boots', colorHex: '#b45309', costCoins: 45 },
  { id: 'aero-runners', nameAr: 'حذاء أفق رياضي', nameEn: 'Aero Runners', colorHex: '#0ea5e9', costCoins: 75 },
  { id: 'desert-boots', nameAr: 'حذاء الواحة التراثي', nameEn: 'Desert Trail Boots', colorHex: '#d97706', costCoins: 60 },
];

export const PARACHUTE_SKIN_OPTIONS: readonly CosmeticOption<ParachuteSkinId>[] = [
  { id: 'rtiqa-teal', nameAr: 'مظلة رتقاء السماوية', nameEn: 'Rtiqa Teal Canopy', colorHex: '#14b8a6', costCoins: 0 },
  { id: 'sunrise-gold', nameAr: 'مظلة شمس مأرب', nameEn: 'Sabaean Sunrise', colorHex: '#f59e0b', costCoins: 70 },
  { id: 'crimson-wing', nameAr: 'مظلة جناح الشفق', nameEn: 'Crimson Horizon', colorHex: '#ef4444', costCoins: 90 },
  { id: 'emerald-star', nameAr: 'مظلة الواحة الخضراء', nameEn: 'Emerald Oasis', colorHex: '#10b981', costCoins: 80 },
];

export const BUDDY_SKIN_OPTIONS: readonly CosmeticOption<BuddySkinId>[] = [
  { id: 'orb-classic', nameAr: 'رافق الكلاسيكي', nameEn: 'Classic Orb', colorHex: '#2dd4bf', costCoins: 0 },
  { id: 'aero-owl', nameAr: 'رافق البومة الحكيمة', nameEn: 'Aero Owl', colorHex: '#38bdf8', costCoins: 85 },
  { id: 'solar-hex', nameAr: 'رافق السداسي الشمسي', nameEn: 'Solar Hex', colorHex: '#f59e0b', costCoins: 95 },
  { id: 'crystal-core', nameAr: 'رافق البلورة المعرفية', nameEn: 'Crystal Core', colorHex: '#a78bfa', costCoins: 110 },
];

export interface HomeFurnitureDef {
  readonly id: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly descAr: string;
  readonly descEn: string;
  readonly costCoins: number;
  readonly colorHex: string;
}

export const HOME_FURNITURE_CATALOG: readonly HomeFurnitureDef[] = [
  {
    id: 'study-desk',
    nameAr: 'مكتب البحث العلمي',
    nameEn: 'Scholar Study Desk',
    descAr: 'طاولة دراسة مضاءة بمجهر ومراجع معرفية.',
    descEn: 'Lit research desk with books and digital slate.',
    costCoins: 0,
    colorHex: '#b45309',
  },
  {
    id: 'bookshelf',
    nameAr: 'مكتبة المخطوطات والعلوم',
    nameEn: 'Knowledge Bookshelf',
    descAr: 'أرفف خشبية مليئة بموسوعات الفيزياء والتاريخ.',
    descEn: 'Hardwood shelves filled with science & heritage volumes.',
    costCoins: 60,
    colorHex: '#78350f',
  },
  {
    id: 'telescope-stand',
    nameAr: 'مرصد النجوم المنزلي',
    nameEn: 'Home Star Telescope',
    descAr: 'تلسكوب فلكي يطل عبر نافذة الغرفة.',
    descEn: 'Brass sky telescope positioned for stargazing.',
    costCoins: 90,
    colorHex: '#f59e0b',
  },
  {
    id: 'trophy-cabinet',
    nameAr: 'خزانة الكؤوس والأوسمة',
    nameEn: 'Trophy Showcase',
    descAr: 'منصة زجاجية تعرض كؤوس البطولات والاكتشافات.',
    descEn: 'Illuminated display shelf showing your earned trophies.',
    costCoins: 50,
    colorHex: '#14b8a6',
  },
  {
    id: 'bot-dock',
    nameAr: 'منصة شحن «رافق»',
    nameEn: 'Buddy Docking Pad',
    descAr: 'قاعدة ذكية لاستراحة الرفيق «رافق» داخل الغرفة.',
    descEn: 'Diagnostic resting cradle for your Buddy drone.',
    costCoins: 80,
    colorHex: '#38bdf8',
  },
  {
    id: 'majlis-rug',
    nameAr: 'سجادة المجلس التراثية',
    nameEn: 'Heritage Woven Rug',
    descAr: 'سجادة يمنية تقليدية دافئة تزيّن أرضية المنزل.',
    descEn: 'Hand-patterned Yemeni woven centerpiece carpet.',
    costCoins: 45,
    colorHex: '#be123c',
  },
];

export const HOME_THEMES: readonly CosmeticOption<HomeThemeId>[] = [
  { id: 'oasis-study', nameAr: 'جناح الواحة الدافئ', nameEn: 'Oasis Study', colorHex: '#d97706', costCoins: 0 },
  { id: 'sky-observatory', nameAr: 'مرصد الأفق الأزرق', nameEn: 'Sky Observatory', colorHex: '#0284c7', costCoins: 0 },
  { id: 'heritage-majlis', nameAr: 'المجلس اليمني الأصيل', nameEn: 'Heritage Majlis', colorHex: '#9f1239', costCoins: 0 },
];

export interface TrophyDef {
  readonly id: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly descAr: string;
  readonly descEn: string;
  readonly colorHex: string;
}

export const TROPHY_CATALOG: readonly TrophyDef[] = [
  {
    id: 'trophy-first-duel',
    nameAr: 'كأس المناظرة الأولى',
    nameEn: 'First Duel Cup',
    descAr: 'يُمنح عند الفوز بأول مواجهة علمية.',
    descEn: 'Awarded for winning your first scientific duel.',
    colorHex: '#f59e0b',
  },
  {
    id: 'trophy-scholar-crown',
    nameAr: 'وسام الباحث المتألق',
    nameEn: 'Rising Scholar Crest',
    descAr: 'يُمنح عند تحقيق 5 انتصارات علمية أو بلوغ المستوى 3.',
    descEn: 'Earned at 5 duel victories or Explorer Level 3.',
    colorHex: '#38bdf8',
  },
  {
    id: 'trophy-champion-cup',
    nameAr: 'كأس أبطال رتقاء',
    nameEn: 'Rtiqa Champion Trophy',
    descAr: 'يُمنح عند تحقيق المركز الأول في منافسة.',
    descEn: 'Awarded for finishing 1st in an arena competition.',
    colorHex: '#fbbf24',
  },
  {
    id: 'trophy-relic-hunter',
    nameAr: 'ختم مستكشف الآثار',
    nameEn: 'Heritage Relic Seal',
    descAr: 'يُمنح عند اكتشاف 3 آثار معرفية مخفية في العالم.',
    descEn: 'Awarded for discovering 3 hidden knowledge relics.',
    colorHex: '#10b981',
  },
  {
    id: 'trophy-rescuer-star',
    nameAr: 'نجمة الإنقاذ والتعاون',
    nameEn: 'Guardian Star',
    descAr: 'يُمنح لإنقاذ زميل في الميدان أو إتمام مهمة عالمية.',
    descEn: 'Awarded for rescuing a teammate or completing a quest.',
    colorHex: '#a78bfa',
  },
  {
    id: 'trophy-foundations-reader',
    nameAr: 'وسام التأسيس والقراءة',
    nameEn: 'Foundations Literacy Crest',
    descAr: 'يُمنح عند إتقان مرحلة تعليمية في اللغات والمنطق.',
    descEn: 'Awarded for completing foundational language & literacy drills.',
    colorHex: '#38bdf8',
  },
  {
    id: 'trophy-crystal-geologist',
    nameAr: 'كأس مستكشف الكهف البلوري',
    nameEn: 'Crystal Cave Geologist Cup',
    descAr: 'يُمنح عند إتمام مهمات الجيولوجيا والاستكشاف الجبلي.',
    descEn: 'Awarded for mastering cave geology & frontier quests.',
    colorHex: '#2dd4bf',
  },
];

export const FAIRNESS_RULE_SUMMARY = {
  ar: 'مقتنيات منزلك الدائمة (الكؤوس، الأثاث، الأحذية، المظلات، مظهر رافق) تبقى محفوظة لك للأبد ولا تمنح أي أفضلية غير عادلة؛ أثناء المنافسات تُغنم الأدوات الميدانية المؤقتة فقط.',
  en: 'Permanent Home items (trophies, furniture, shoes, canopies, Buddy skins) stay yours forever with zero pay-to-win stats; only temporary in-match scavenged gear drops on defeat.',
};

export interface DistrictDef {
  id: string;
  nameAr: string;
  nameEn: string;
  x: number;
  z: number;
  radius: number;
}

export const DISTRICTS: readonly DistrictDef[] = [
  { id: 'academy', nameAr: 'الأكاديمية العلمية', nameEn: 'Science Academy', x: 0, z: -2, radius: 20 },
  { id: 'library', nameAr: 'المكتبة الكبرى', nameEn: 'Grand Library', x: -38, z: -26, radius: 19 },
  { id: 'labs', nameAr: 'مجمع الروبوتات', nameEn: 'Robotics Hub', x: 40, z: -24, radius: 20 },
  { id: 'energy', nameAr: 'ساحة الطاقة', nameEn: 'Energy Plaza', x: 42, z: 32, radius: 19 },
  { id: 'park', nameAr: 'الحديقة البيئية', nameEn: 'Eco Park', x: -36, z: 34, radius: 20 },
  { id: 'observatory', nameAr: 'المرصد الجبلي', nameEn: 'Observatory', x: 0, z: -56, radius: 18 },
  { id: 'home', nameAr: 'منزل المستكشف', nameEn: 'Explorer Home', x: -36, z: 54, radius: 16 },
  { id: 'market', nameAr: 'سوق العلم والمعرفة', nameEn: 'Science Market Hall', x: -14, z: 48, radius: 15 },
  { id: 'heritage', nameAr: 'أطلال سبأ الأثرية', nameEn: 'Sabaean Heritage Oasis', x: 64, z: 62, radius: 20 },
  { id: 'skyport', nameAr: 'ميناء السماء الجوي', nameEn: 'Rtiqa Sky-Port', x: 62, z: -58, radius: 18 },
  { id: 'harbor', nameAr: 'ميناء النهر والبحر', nameEn: 'River Harbor Port', x: -64, z: 14, radius: 18 },
  { id: 'hospital', nameAr: 'المستشفى العلمي', nameEn: 'Science Medical Clinic', x: -74, z: -26, radius: 18 },
  { id: 'farm', nameAr: 'وادي الرياضيات والمزرعة', nameEn: 'Math Valley & Bio-Farm', x: 92, z: -4, radius: 22 },
  { id: 'factory', nameAr: 'المصنع البيئي النظيف', nameEn: 'Harbor Eco-Factory', x: -94, z: 34, radius: 18 },
  { id: 'vault', nameAr: 'المختبر السري المخفي', nameEn: 'Hidden Quantum Vault', x: 84, z: -86, radius: 16 },
];

export const ACADEMY_BOTS: readonly { nameAr: string; nameEn: string; cityEn: string }[] = [
  { nameAr: 'أمين — صنعاء', nameEn: 'Ameen · Sana’a', cityEn: 'Sana’a' },
  { nameAr: 'ليلى — القاهرة', nameEn: 'Layla · Cairo', cityEn: 'Cairo' },
  { nameAr: 'عمر — الرياض', nameEn: 'Omar · Riyadh', cityEn: 'Riyadh' },
  { nameAr: 'نور — عمّان', nameEn: 'Noor · Amman', cityEn: 'Amman' },
  { nameAr: 'كينجي — طوكيو', nameEn: 'Kenji · Tokyo', cityEn: 'Tokyo' },
  { nameAr: 'مايا — لندن', nameEn: 'Maya · London', cityEn: 'London' },
  { nameAr: 'زين — نيروبي', nameEn: 'Zain · Nairobi', cityEn: 'Nairobi' },
  { nameAr: 'سارة — تورونتو', nameEn: 'Sara · Toronto', cityEn: 'Toronto' },
  { nameAr: 'لوكا — برلين', nameEn: 'Luka · Berlin', cityEn: 'Berlin' },
  { nameAr: 'جينا — سيول', nameEn: 'Jina · Seoul', cityEn: 'Seoul' },
  { nameAr: 'رامي — تونس', nameEn: 'Rami · Tunis', cityEn: 'Tunis' },
  { nameAr: 'إيلينا — ليما', nameEn: 'Elena · Lima', cityEn: 'Lima' },
  { nameAr: 'طارق — الدار البيضاء', nameEn: 'Tariq · Casablanca', cityEn: 'Casablanca' },
  { nameAr: 'هانا — سيدني', nameEn: 'Hana · Sydney', cityEn: 'Sydney' },
  { nameAr: 'فارس — مسقط', nameEn: 'Faris · Muscat', cityEn: 'Muscat' },
];

export const WORLD_HALF_SIZE = 128; // 256m x 256m expanded open world across 8 specialized scientific regions

export interface ConsumableDef {
  readonly id: 'shield-cell' | 'focus-pack';
  readonly nameAr: string;
  readonly nameEn: string;
  readonly descAr: string;
  readonly descEn: string;
  readonly shieldRestore: number;
  readonly focusRestore: number;
  readonly colorHex: string;
}

export const CONSUMABLE_DEFS: Record<'shield-cell' | 'focus-pack', ConsumableDef> = {
  'shield-cell': {
    id: 'shield-cell',
    nameAr: 'خلية درع معرفي',
    nameEn: 'Knowledge Shield Cell',
    descAr: 'تستعيد +45 من طاقة الدرع المعرفي فورًا.',
    descEn: 'Instantly restores +45 Knowledge Shield.',
    shieldRestore: 45,
    focusRestore: 0,
    colorHex: '#38bdf8',
  },
  'focus-pack': {
    id: 'focus-pack',
    nameAr: 'حقيبة استعادة التركيز',
    nameEn: 'Focus Recovery Pack',
    descAr: 'تستعيد +50 من طاقة التركيز و+15 درعًا.',
    descEn: 'Restores +50 Focus Energy and +15 Shield.',
    shieldRestore: 15,
    focusRestore: 50,
    colorHex: '#10b981',
  },
};

export interface MapDef {
  readonly id: MapId;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly descAr: string;
  readonly descEn: string;
  readonly biomeTagAr: string;
  readonly biomeTagEn: string;
  readonly accentHex: string;
}

export const MAP_DEFS: readonly MapDef[] = [
  {
    id: 'metropolis',
    nameAr: 'مدينة رتقاء العلمية',
    nameEn: 'Rtiqa Metropolis',
    descAr: 'الأكاديمية والمكتبة الكبرى ومجمع الروبوتات والنهر الرئيسي.',
    descEn: 'Science Academy, Grand Library, Robotics Hub, and central river.',
    biomeTagAr: 'حضرية + نهر',
    biomeTagEn: 'Urban + River',
    accentHex: '#0ea5e9',
  },
  {
    id: 'island',
    nameAr: 'أرخبيل الأفق',
    nameEn: 'Horizon Archipelago',
    descAr: 'أجواء ساحلية مشمسة، شواطئ رملية وممرات مائية وبحيرات صافية.',
    descEn: 'Coastal island sunlight, sandy beaches, turquoise water, and piers.',
    biomeTagAr: 'ساحلية + جزر',
    biomeTagEn: 'Coastal + Island',
    accentHex: '#14b8a6',
  },
];


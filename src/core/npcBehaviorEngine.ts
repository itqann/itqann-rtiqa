/**
 * Rtiqa World — Living World NPC Behavior & Role Reaction Engine
 *
 * Pure zero-cost domain module (no React / Three.js / paid AI calls).
 * Drives contextual behavior states, role-specific activities, weather/time
 * reactions, and crisp bilingual speech bubbles for citizens, students,
 * teachers, engineers, merchants, archaeologists, and harbor/sky-port staff.
 */

export type NpcActivityState =
  | 'mentoring'
  | 'studying'
  | 'inspecting_rig'
  | 'trading'
  | 'surveying'
  | 'weather_watch'
  | 'greeting'
  | 'resting';

export type LivingRoleKind =
  | 'mentor'
  | 'scholar'
  | 'student'
  | 'archaeologist'
  | 'attendant'
  | 'citizen';

export interface NpcRoleProfile {
  readonly role: LivingRoleKind;
  readonly activityLabelAr: string;
  readonly activityLabelEn: string;
  readonly icon: string;
  readonly accentHex: string;
  readonly quotesAr: readonly string[];
  readonly quotesEn: readonly string[];
  readonly helpTipAr: string;
  readonly helpTipEn: string;
}

export interface NpcBubbleDecision {
  readonly state: NpcActivityState;
  readonly textAr: string;
  readonly textEn: string;
  readonly icon: string;
  readonly colorHex: string;
  readonly shouldWave: boolean;
}

export const NPC_ROLE_PROFILES: Readonly<Record<LivingRoleKind, NpcRoleProfile>> = {
  mentor: {
    role: 'mentor',
    activityLabelAr: 'توجيه علمي مباشر',
    activityLabelEn: 'Live Mentoring',
    icon: '🎓',
    accentHex: '#38bdf8',
    quotesAr: [
      'جرّب تغيير الزاوية خطوة بخطوة وراقب الأثر بعينك!',
      'اسأل المعلم الذكي [B] عندما تتعثر — التلميح أفضل من الجواب الجاهز.',
      'الحروف والأرقام هي أساس الهندسة والبرمجة!',
    ],
    quotesEn: [
      'Adjust the angle step by step and observe the physics!',
      'Summon Rafeq Tutor [B] for hints—guided thinking beats spoilers.',
      'Letters and numbers are the bedrock of coding and engineering!',
    ],
    helpTipAr: 'افتح الأكاديمية أو اضغط [B] لتمرين تفاعلي مناسب لمستواك.',
    helpTipEn: 'Open the Academy or press [B] for an adaptive practice drill.',
  },
  scholar: {
    role: 'scholar',
    activityLabelAr: 'بحث ومعايرة أجهزة',
    activityLabelEn: 'Research & Calibration',
    icon: '🔬',
    accentHex: '#10b981',
    quotesAr: [
      'توازن الأجهزة في المباني يفعّل هالة العلم التطبيقي.',
      'الرنين المضاد [Q] يضاعف كفاءة أداتك العلمية!',
      'الملاحظة الدقيقة أهم من سرعة التخمين.',
    ],
    quotesEn: [
      'Calibrating building rigs activates your Applied Science Aura.',
      'Resonance switching [Q] unlocks strong tactical counters!',
      'Sharp observation beats hurried guessing.',
    ],
    helpTipAr: 'اضبط الأجهزة القريبة بالمؤشر لإطلاق طاقة متوازنة.',
    helpTipEn: 'Tune nearby 3D lab rigs to lock clean energy resonance.',
  },
  student: {
    role: 'student',
    activityLabelAr: 'مذاكرة واستكشاف',
    activityLabelEn: 'Studying & Exploring',
    icon: '📚',
    accentHex: '#f59e0b',
    quotesAr: [
      'أتعلّم اليوم حساب الكسور وتوجيه الشعاع البصري!',
      'هل جرّبت ركوب الحافلة المدرسية نحو الأكاديمية؟',
      'المراوغة [C] أنقذتني في مبارزة العلوم الأخيرة!',
    ],
    quotesEn: [
      'Practicing fractions and mirror reflection today!',
      'Have you hopped on the school bus toward the Academy?',
      'A crisp dodge [C] saved me in the last science duel!',
    ],
    helpTipAr: 'اقترب من الطلاب لتبادل لمحات سريعة تعزّز تركيزك.',
    helpTipEn: 'Greet students to share quick tips that restore Focus.',
  },
  archaeologist: {
    role: 'archaeologist',
    activityLabelAr: 'توثيق الآثار والمعارف',
    activityLabelEn: 'Heritage Surveying',
    icon: '🏺',
    accentHex: '#d97706',
    quotesAr: [
      'من مأرب إلى العالم: سدود الري علمٌ هندسي عريق.',
      'اكتشاف الأسرار والآثار يفتح خزائن المعرفة.',
      'كل نقش هنا يرتبط بمفهوم رياضي أو فلكي.',
    ],
    quotesEn: [
      'Ancient Sabaean dams show timeless hydro-engineering.',
      'Discovering hidden shrines unlocks deeper expeditions.',
      'Each inscription connects math, history, and astronomy.',
    ],
    helpTipAr: 'تفقّد المعالم الأثرية والآثار المتوهجة لجمع المعارف.',
    helpTipEn: 'Inspect ancient ruins and glowing relics for wisdom.',
  },
  attendant: {
    role: 'attendant',
    activityLabelAr: 'تشغيل المرافق والنقل',
    activityLabelEn: 'Transit & Operations',
    icon: '🚢',
    accentHex: '#0ea5e9',
    quotesAr: [
      'المطر يزيد توصيل التيار قرب النهر والميناء!',
      'اضغط [V] للقيادة و[H] لتنبيه المارّة بلطف.',
      'توربين المدّ والجزر يعمل بأفضل حال عند تردد 45 Hz.',
    ],
    quotesEn: [
      'Rain amplifies conductive arcs near the river and harbor!',
      'Press [V] to drive and [H] for a friendly horn chime.',
      'The harbor tidal turbine locks smoothly at 45 Hz.',
    ],
    helpTipAr: 'استخدم القطار الكهربائي والحافلة والقارب للتنقل السريع.',
    helpTipEn: 'Use the Sky-Train, School Bus, or Boat for swift travel.',
  },
  citizen: {
    role: 'citizen',
    activityLabelAr: 'حياة يومية متفاعلة',
    activityLabelEn: 'City Life',
    icon: '🌿',
    accentHex: '#2dd4bf',
    quotesAr: [
      'يوم رائع للاستكشاف والتعلم في مدينة رتقاء!',
      'لاحظ كيف تتحول المصابيح تلقائيًا عند الغروب.',
      'مرحباً بالمستكشف! أتمنى لك مغامرة آمنة وممتعة.',
    ],
    quotesEn: [
      'Wonderful day to learn and explore across Rtiqa!',
      'Notice the smart solar lamps lighting up at dusk.',
      'Welcome, explorer! Wishing you a safe discovery!',
    ],
    helpTipAr: 'اضغط [E] قرب السكان لسماع معلومة معرفية تعيد التركيز.',
    helpTipEn: 'Press [E] near citizens for a Focus-boosting study fact.',
  },
};

export function evaluateNpcBehavior(input: {
  role: LivingRoleKind;
  timeOfDay: number;
  weather: 'clear' | 'rain' | 'breeze' | 'fog';
  playerNear: boolean;
  hornActive?: boolean;
  seedIndex?: number;
}): NpcBubbleDecision {
  const profile = NPC_ROLE_PROFILES[input.role] ?? NPC_ROLE_PROFILES.citizen;
  const t = ((input.timeOfDay % 1) + 1) % 1;
  const idx = Math.abs(Math.floor(input.seedIndex ?? 0));

  if (input.hornActive) {
    return {
      state: 'greeting',
      textAr: 'أهلًا يا قائد المركبة! طريقًا آمنًا 👋',
      textEn: 'Safe travels, driver! 👋',
      icon: '👋',
      colorHex: '#fbbf24',
      shouldWave: true,
    };
  }

  if (input.playerNear) {
    const qIdx = (idx + Math.floor(t * 10)) % profile.quotesAr.length;
    return {
      state: 'greeting',
      textAr: profile.quotesAr[qIdx],
      textEn: profile.quotesEn[qIdx],
      icon: profile.icon,
      colorHex: profile.accentHex,
      shouldWave: true,
    };
  }

  if (input.weather === 'rain') {
    return {
      state: 'weather_watch',
      textAr: input.role === 'scholar' ? 'المطر ينشّط التجارب الكهربائية ⚡' : 'مطر منعش — احذر الانزلاق!',
      textEn: input.role === 'scholar' ? 'Rain boosts electric arcs ⚡' : 'Fresh rain — watch your step!',
      icon: '🌧',
      colorHex: '#38bdf8',
      shouldWave: false,
    };
  }

  if (input.weather === 'fog') {
    return {
      state: 'weather_watch',
      textAr: 'ضباب كثيف — استخدم الكشف القريب والتشفير',
      textEn: 'Heavy fog — rely on sensors & cipher logic',
      icon: '🌫',
      colorHex: '#94a3b8',
      shouldWave: false,
    };
  }

  if (t >= 0.22 && t < 0.45) {
    return {
      state: input.role === 'mentor' ? 'mentoring' : 'studying',
      textAr: input.role === 'mentor' ? 'بدأت الحصة التفاعلية!' : 'صباح التعلّم والاستكشاف!',
      textEn: input.role === 'mentor' ? 'Interactive lesson in session!' : 'Morning study & exploration!',
      icon: profile.icon,
      colorHex: profile.accentHex,
      shouldWave: false,
    };
  }

  if (t >= 0.78 || t < 0.18) {
    return {
      state: 'resting',
      textAr: 'رصد النجوم والسماء الليلية ✦',
      textEn: 'Evening stargazing ✦',
      icon: '✦',
      colorHex: '#a78bfa',
      shouldWave: false,
    };
  }

  return {
    state: input.role === 'scholar' ? 'inspecting_rig' : input.role === 'archaeologist' ? 'surveying' : 'studying',
    textAr: profile.activityLabelAr,
    textEn: profile.activityLabelEn,
    icon: profile.icon,
    colorHex: profile.accentHex,
    shouldWave: false,
  };
}

/**
 * Rtiqa World — Data-Driven Living World Journey & Chapter Engine
 *
 * Pure domain module (zero React / Three.js imports) connecting everyday life
 * inside the 3D world (Home -> Streets/Transit -> Academy & Labs -> Application
 * -> Scientific Clash -> Claimed Honors) into extensible multi-chapter adventures.
 * Designed so thousands of future cities, lessons, and storylines can register
 * declaratively via `registerJourneyChapter`.
 */

export type JourneyStageKind =
  | 'location'
  | 'home_prep'
  | 'learn_skill'
  | 'apply_experiment'
  | 'win_clash';

export type JourneyEventKind =
  | 'home_checked'
  | 'skill_learned'
  | 'experiment_applied'
  | 'clash_won';

export interface JourneyStageDef {
  readonly id: string;
  readonly kind: JourneyStageKind;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly hintAr: string;
  readonly hintEn: string;
  readonly waypointX: number;
  readonly waypointZ: number;
  readonly targetRadius?: number;
  readonly requiredEvent?: JourneyEventKind;
}

export interface JourneyChapterDef {
  readonly id: string;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly summaryAr: string;
  readonly summaryEn: string;
  readonly rewardXp: number;
  readonly rewardCoins: number;
  readonly rewardGems: number;
  readonly trophyId?: string;
  readonly stages: readonly JourneyStageDef[];
}

export interface JourneyProgressState {
  readonly activeChapterId: string;
  readonly completedStageIdsByChapter: Readonly<Record<string, readonly string[]>>;
  readonly claimedChapterIds: readonly string[];
}

export interface JourneyStageStatus {
  readonly chapter: JourneyChapterDef;
  readonly currentStage: JourneyStageDef | null;
  readonly currentIndex: number;
  readonly totalStages: number;
  readonly completedCount: number;
  readonly progressPct: number;
  readonly readyToClaim: boolean;
  readonly claimed: boolean;
}

const CHAPTER_REGISTRY = new Map<string, JourneyChapterDef>();

const CORE_CHAPTERS: readonly JourneyChapterDef[] = [
  {
    id: 'chapter-home-to-arena',
    titleAr: 'رحلة اليوم العلمي: من المنزل إلى الساحة',
    titleEn: 'A Scholar’s Day: Home to Arena',
    summaryAr:
      'ابدأ صباحك في منزلك، اعبر الحي والشارع إلى المدرسة، تعلّم مهارة حقيقية، جرّبها في المختبر ثلاثي الأبعاد، ثم خض مواجهة علمية واستلم وسامك.',
    summaryEn:
      'Start at Home, travel across town to the Science Academy, master a skill, calibrate a live 3D rig, win a scientific clash, and claim honors.',
    rewardXp: 120,
    rewardCoins: 90,
    rewardGems: 3,
    trophyId: 'home-scholar-day',
    stages: [
      {
        id: 'stage-home-prep',
        kind: 'home_prep',
        titleAr: 'تجهّز في منزلك',
        titleEn: 'Prepare at Explorer Home',
        hintAr: 'افتح خزانة منزلك (E) أو غادر باحة المنزل شمالًا نحو الشارع',
        hintEn: 'Check your Home showcase (E) or step out north onto the boulevard',
        waypointX: -36,
        waypointZ: 52,
        targetRadius: 11,
        requiredEvent: 'home_checked',
      },
      {
        id: 'stage-travel-academy',
        kind: 'location',
        titleAr: 'انتقل إلى مدرسة وأكاديمية رتقاء',
        titleEn: 'Travel to Rtiqa Science Academy',
        hintAr: 'اسلك الطريق أو الحافلة أو القطار عبر الجسر نحو مبنى الأكاديمية (0, -6)',
        hintEn: 'Walk, drive, or take the Sky-Train across the bridge to Academy Plaza (0, -6)',
        waypointX: 0,
        waypointZ: -4,
        targetRadius: 20,
      },
      {
        id: 'stage-learn-skill',
        kind: 'learn_skill',
        titleAr: 'تعلّم مهارة أو حرفًا أو قاعدة علمية',
        titleEn: 'Master a Lesson in Classroom or Lab',
        hintAr: 'اضغط (الأكاديمية / التأسيس / الشجرة) وأكمل درسًا أو عقدة معرفية بنجاح',
        hintEn: 'Open Academy (Foundations / Tree / Science) and pass a real interactive lesson',
        waypointX: 0,
        waypointZ: -6,
        targetRadius: 18,
        requiredEvent: 'skill_learned',
      },
      {
        id: 'stage-apply-experiment',
        kind: 'apply_experiment',
        titleAr: 'طبّق ما تعلمته في جهاز محاكاة حي',
        titleEn: 'Calibrate an In-World 3D Physics Rig',
        hintAr: 'اقترب من منضدة المرايا أو برج أوم أو الرافعة واضبط المعادلة حتى تتوهج بالأخضر',
        hintEn: 'Approach a live 3D Mirror Bench, Ohm Pylon, or Lever and calibrate it to green',
        waypointX: -7.5,
        waypointZ: 5.2,
        targetRadius: 14,
        requiredEvent: 'experiment_applied',
      },
      {
        id: 'stage-win-clash',
        kind: 'win_clash',
        titleAr: 'انتصر في مواجهة علمية بتطبيق معرفتك',
        titleEn: 'Win a Scientific Encounter',
        hintAr: 'فعّل «تدريب قتال ذكي» أو «منافسة علمية ⚡» أو واجه منافسًا (E) وانتصر بعلمك',
        hintEn: 'Trigger Smart Spar, Action Duel ⚡, or Science Clash (E) and win using counterplay',
        waypointX: 0,
        waypointZ: 4,
        targetRadius: 24,
        requiredEvent: 'clash_won',
      },
    ],
  },
  {
    id: 'chapter-souq-math-trade',
    titleAr: 'سوق العلم واقتصاد الموارد',
    titleEn: 'Science Market & Resource Economics',
    summaryAr:
      'زر قاعة سوق العلم المفتوحة، أتقن مهارات الحساب أو التبادل، ووظّفها في تجربة ومواجهة.',
    summaryEn:
      'Enter the open Science Market Hall, apply arithmetic & resource logic, and win an encounter.',
    rewardXp: 110,
    rewardCoins: 110,
    rewardGems: 2,
    stages: [
      {
        id: 'souq-visit-hall',
        kind: 'location',
        titleAr: 'ادخل قاعة سوق العلم',
        titleEn: 'Enter Science Market Hall',
        hintAr: 'توجه إلى قاعة سوق العلم جنوب الجسر الغربي (-14, 48)',
        hintEn: 'Walk into Science Market Hall south of the west bridge (-14, 48)',
        waypointX: -14,
        waypointZ: 48,
        targetRadius: 12,
      },
      {
        id: 'souq-learn-math',
        kind: 'learn_skill',
        titleAr: 'أكمل تدريب الحساب أو الهندسة',
        titleEn: 'Complete a Math or Engineering Lesson',
        hintAr: 'افتح الأكاديمية ← الحساب والهندسة وأكمل مرحلة بنجاح',
        hintEn: 'Open Academy -> Math / Engineering and complete a lesson',
        waypointX: -14,
        waypointZ: 42,
        targetRadius: 14,
        requiredEvent: 'skill_learned',
      },
      {
        id: 'souq-balance-rig',
        kind: 'apply_experiment',
        titleAr: 'عاير رافعة العزم والتوازن',
        titleEn: 'Calibrate Torque or Energy Rig',
        hintAr: 'عاير أي جهاز فيزيائي ثلاثي الأبعاد أو مختبر ديناميكي بنجاح',
        hintEn: 'Calibrate any live 3D simulation rig or Dynamic Control lab',
        waypointX: 16.5,
        waypointZ: 4.0,
        targetRadius: 14,
        requiredEvent: 'experiment_applied',
      },
      {
        id: 'souq-win-duel',
        kind: 'win_clash',
        titleAr: 'تغلّب في مواجهة علمية',
        titleEn: 'Win a Scientific Duel',
        hintAr: 'احسم مواجهة علمية لصالحك باستخدام الأدوات المتوازنة',
        hintEn: 'Win a live clash or Action Duel applying balanced strategy',
        waypointX: 0,
        waypointZ: 0,
        targetRadius: 24,
        requiredEvent: 'clash_won',
      },
    ],
  },
  {
    id: 'chapter-observatory-cosmos',
    titleAr: 'مرصد الجامعة والرحلة الفلكية',
    titleEn: 'University Observatory & Cosmos',
    summaryAr:
      'ادخل قبة المرصد والجامعة شمال المدينة، اضبط البصريات، واجمع بين المعرفة والبرمجة في الساحة.',
    summaryEn:
      'Enter the northern University Observatory dome, align optics, and win a cosmic science encounter.',
    rewardXp: 135,
    rewardCoins: 100,
    rewardGems: 4,
    stages: [
      {
        id: 'obs-enter-dome',
        kind: 'location',
        titleAr: 'ادخل قبة مرصد الجامعة',
        titleEn: 'Enter University Observatory',
        hintAr: 'اعبر شمال الأكاديمية إلى قبة المرصد الفلكي (0, -56)',
        hintEn: 'Head north past the Academy into the Observatory Hall (0, -56)',
        waypointX: 0,
        waypointZ: -56,
        targetRadius: 14,
      },
      {
        id: 'obs-optics-bench',
        kind: 'apply_experiment',
        titleAr: 'اضبط زاوية المرايا أو البصريات',
        titleEn: 'Align 3D Optics Bench',
        hintAr: 'عاير منضدة المرايا الضوئية ثلاثية الأبعاد بدقة',
        hintEn: 'Calibrate an in-world 3D Mirror Bench or Dynamic Control sensor',
        waypointX: -7.5,
        waypointZ: 5.2,
        targetRadius: 14,
        requiredEvent: 'experiment_applied',
      },
      {
        id: 'obs-learn-cosmos',
        kind: 'learn_skill',
        titleAr: 'أتقن درس الفلك أو البصريات أو البرمجة',
        titleEn: 'Master Astronomy, Optics, or Coding',
        hintAr: 'افتح الأكاديمية وأكمل عقدة أو درسًا في الفلك أو البصريات أو البرمجة',
        hintEn: 'Open Academy and pass an Astronomy, Optics, or Coding lesson',
        waypointX: 0,
        waypointZ: -50,
        targetRadius: 18,
        requiredEvent: 'skill_learned',
      },
      {
        id: 'obs-win-clash',
        kind: 'win_clash',
        titleAr: 'اختم المهمة بمواجهة معرفية',
        titleEn: 'Win the Observatory Clash',
        hintAr: 'انتصر في مواجهة علمية لتوثيق إنجاز المرصد',
        hintEn: 'Win a live clash to earn your Observatory distinction',
        waypointX: 0,
        waypointZ: 0,
        targetRadius: 24,
        requiredEvent: 'clash_won',
      },
    ],
  },
];

for (const ch of CORE_CHAPTERS) CHAPTER_REGISTRY.set(ch.id, ch);

export function registerJourneyChapter(chapter: JourneyChapterDef): void {
  CHAPTER_REGISTRY.set(chapter.id, chapter);
}

export function getAllJourneyChapters(): JourneyChapterDef[] {
  return Array.from(CHAPTER_REGISTRY.values());
}

export function getJourneyChapterById(id: string): JourneyChapterDef {
  return CHAPTER_REGISTRY.get(id) ?? CORE_CHAPTERS[0];
}

export function createInitialJourneyProgressState(
  activeChapterId = CORE_CHAPTERS[0].id,
): JourneyProgressState {
  const ch = getJourneyChapterById(activeChapterId);
  return {
    activeChapterId: ch.id,
    completedStageIdsByChapter: {},
    claimedChapterIds: [],
  };
}

export function getJourneyStageStatus(state: JourneyProgressState): JourneyStageStatus {
  const chapter = getJourneyChapterById(state.activeChapterId);
  const doneSet = new Set(state.completedStageIdsByChapter[chapter.id] ?? []);
  let currentStage: JourneyStageDef | null = null;
  let currentIndex = chapter.stages.length;
  for (let i = 0; i < chapter.stages.length; i++) {
    if (!doneSet.has(chapter.stages[i].id)) {
      currentStage = chapter.stages[i];
      currentIndex = i;
      break;
    }
  }
  const completedCount = chapter.stages.filter((s) => doneSet.has(s.id)).length;
  const totalStages = chapter.stages.length;
  const progressPct = totalStages > 0 ? Math.round((completedCount / totalStages) * 100) : 100;
  const claimed = state.claimedChapterIds.includes(chapter.id);
  const readyToClaim = completedCount >= totalStages && !claimed;

  return {
    chapter,
    currentStage,
    currentIndex: Math.min(currentIndex + 1, totalStages),
    totalStages,
    completedCount,
    progressPct,
    readyToClaim,
    claimed,
  };
}

function appendCompletedStage(
  state: JourneyProgressState,
  chapterId: string,
  stageId: string,
): JourneyProgressState {
  const existing = state.completedStageIdsByChapter[chapterId] ?? [];
  if (existing.includes(stageId)) return state;
  return {
    ...state,
    completedStageIdsByChapter: {
      ...state.completedStageIdsByChapter,
      [chapterId]: [...existing, stageId],
    },
  };
}

/**
 * Evaluates spatial arrival against the active stage (never skips prerequisite stages).
 * For example, walking past Academy early does not bypass Home prep first.
 */
export function evaluateLocationStepUpdates(
  state: JourneyProgressState,
  playerX: number,
  playerZ: number,
): { state: JourneyProgressState; newlyCompletedStage: JourneyStageDef | null } {
  const status = getJourneyStageStatus(state);
  const st = status.currentStage;
  if (!st) return { state, newlyCompletedStage: null };

  const rad = st.targetRadius ?? 14;
  const dist = Math.hypot(playerX - st.waypointX, playerZ - st.waypointZ);

  if (st.kind === 'location' && dist <= rad) {
    return {
      state: appendCompletedStage(state, status.chapter.id, st.id),
      newlyCompletedStage: st,
    };
  }

  // Starting or stepping into Home courtyard completes home_prep naturally when arriving/moving out
  if (st.kind === 'home_prep' && dist <= rad) {
    return {
      state: appendCompletedStage(state, status.chapter.id, st.id),
      newlyCompletedStage: st,
    };
  }

  return { state, newlyCompletedStage: null };
}

/**
 * Records a genuine gameplay milestone (`skill_learned`, `experiment_applied`, `clash_won`, `home_checked`).
 * Strictly verifies that the matching stage is the NEXT unlocked stage (or if only location
 * waypoint stages stand in front of an action the player performed right in-world, completes
 * that single active stage cleanly when already inside range — never jumping ahead across
 * unverified combat or learning steps).
 */
export function recordJourneyEvent(
  state: JourneyProgressState,
  eventKind: JourneyEventKind,
): { state: JourneyProgressState; newlyCompletedStage: JourneyStageDef | null } {
  const status = getJourneyStageStatus(state);
  const st = status.currentStage;
  if (!st) return { state, newlyCompletedStage: null };

  if (st.requiredEvent === eventKind) {
    return {
      state: appendCompletedStage(state, status.chapter.id, st.id),
      newlyCompletedStage: st,
    };
  }

  // Allow finishing Academy lesson while player opened Academy directly on Campus
  if (
    eventKind === 'skill_learned' &&
    st.id === 'stage-travel-academy'
  ) {
    const ch = status.chapter;
    const travelStage = ch.stages[1];
    const learnStage = ch.stages[2];
    if (travelStage && learnStage && learnStage.requiredEvent === 'skill_learned') {
      let next = appendCompletedStage(state, ch.id, travelStage.id);
      next = appendCompletedStage(next, ch.id, learnStage.id);
      return { state: next, newlyCompletedStage: learnStage };
    }
  }

  return { state, newlyCompletedStage: null };
}

export function selectActiveJourneyChapter(
  state: JourneyProgressState,
  chapterId: string,
): JourneyProgressState {
  const ch = getJourneyChapterById(chapterId);
  return {
    ...state,
    activeChapterId: ch.id,
  };
}

export function claimJourneyChapterReward(state: JourneyProgressState): {
  ok: boolean;
  reason?: 'incomplete' | 'already_claimed';
  state: JourneyProgressState;
  xpAwarded: number;
  coinsAwarded: number;
  gemsAwarded: number;
  chapter: JourneyChapterDef;
} {
  const status = getJourneyStageStatus(state);
  if (status.claimed) {
    return {
      ok: false,
      reason: 'already_claimed',
      state,
      xpAwarded: 0,
      coinsAwarded: 0,
      gemsAwarded: 0,
      chapter: status.chapter,
    };
  }
  if (!status.readyToClaim) {
    return {
      ok: false,
      reason: 'incomplete',
      state,
      xpAwarded: 0,
      coinsAwarded: 0,
      gemsAwarded: 0,
      chapter: status.chapter,
    };
  }

  const nextState: JourneyProgressState = {
    ...state,
    claimedChapterIds: [...state.claimedChapterIds, status.chapter.id],
  };
  return {
    ok: true,
    state: nextState,
    xpAwarded: status.chapter.rewardXp,
    coinsAwarded: status.chapter.rewardCoins,
    gemsAwarded: status.chapter.rewardGems,
    chapter: status.chapter,
  };
}

// =========================================================================
// 2) EXTENSIBLE ENTERABLE BUILDING STATIONS & CITIZEN MICRO-STUDY REGISTRY
// =========================================================================

import type { KnowledgeDomainId } from './knowledgeTreeEngine';
import type { ScientificDiscipline } from './scientificCombatEngine';

export interface BuildingStationConfig {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly interactRadius: number;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly discipline: ScientificDiscipline;
  readonly domain: KnowledgeDomainId;
  readonly academyTab: 'foundations' | 'tree' | 'clash';
}

const BUILDING_STATION_REGISTRY = new Map<string, BuildingStationConfig>();

const CORE_BUILDING_STATIONS: readonly BuildingStationConfig[] = [
  {
    id: 'academy-main',
    x: 0,
    z: -6,
    interactRadius: 7.8,
    labelAr: 'دخول درس الفصل التفاعلي بالأكاديمية (E)',
    labelEn: 'Join Interactive Academy Classroom (E)',
    discipline: 'language_logic',
    domain: 'languages',
    academyTab: 'foundations',
  },
  {
    id: 'market-souq',
    x: -14,
    z: 48,
    interactRadius: 5.8,
    labelAr: 'تعلّم الحساب والمقاييس في سوق العلم (E)',
    labelEn: 'Math & Trade Lab in Science Market (E)',
    discipline: 'math_geo',
    domain: 'math',
    academyTab: 'foundations',
  },
  {
    id: 'obs-base',
    x: 0,
    z: -56,
    interactRadius: 5.8,
    labelAr: 'منصة الفلك والبصريات بمرصد الجامعة (E)',
    labelEn: 'University Observatory Astronomy Console (E)',
    discipline: 'optics',
    domain: 'astronomy',
    academyTab: 'tree',
  },
  {
    id: 'lib-main',
    x: -40,
    z: -28,
    interactRadius: 6.6,
    labelAr: 'تصفح أرشيف اللغات والتاريخ بالمكتبة (E)',
    labelEn: 'Grand Library Languages & History Archive (E)',
    discipline: 'language_logic',
    domain: 'languages',
    academyTab: 'tree',
  },
  {
    id: 'lab-hangar',
    x: 32,
    z: -44,
    interactRadius: 6.4,
    labelAr: 'تشغيل مختبر الروبوتات والابتكار (E)',
    labelEn: 'Enter Robotics & Coding Hangar Lab (E)',
    discipline: 'mechanics',
    domain: 'coding',
    academyTab: 'tree',
  },
  {
    id: 'energy-core',
    x: 44,
    z: 36,
    interactRadius: 6.2,
    labelAr: 'معايرة محطة الطاقة والكهرباء (E)',
    labelEn: 'Energy Core & Circuits Station (E)',
    discipline: 'electricity',
    domain: 'engineering',
    academyTab: 'tree',
  },
  {
    id: 'heritage-pavilion',
    x: 62,
    z: 60,
    interactRadius: 5.8,
    labelAr: 'جناح الحضارات والتاريخ المعرفي (E)',
    labelEn: 'Sabaean Heritage & History Hall (E)',
    discipline: 'language_logic',
    domain: 'history',
    academyTab: 'tree',
  },
  {
    id: 'hospital-clinic',
    x: -74,
    z: -26,
    interactRadius: 6.4,
    labelAr: 'عيادة الأحياء والعلوم الطبية (E)',
    labelEn: 'Science Medical Clinic & Biology Terminal (E)',
    discipline: 'biology',
    domain: 'biology',
    academyTab: 'tree',
  },
  {
    id: 'farm-greenhouse',
    x: 92,
    z: -4,
    interactRadius: 6.8,
    labelAr: 'المزرعة الزجاجية وعلوم الطبيعة والرياضيات (E)',
    labelEn: 'Smart Bio-Farm & Ecology Console (E)',
    discipline: 'biology',
    domain: 'biology',
    academyTab: 'tree',
  },
  {
    id: 'harbor-factory',
    x: -94,
    z: 34,
    interactRadius: 6.8,
    labelAr: 'مختبر المصنع البيئي النظيف (E)',
    labelEn: 'Clean Eco-Factory & Chemistry Lab (E)',
    discipline: 'chemistry',
    domain: 'chemistry',
    academyTab: 'tree',
  },
  {
    id: 'secret-vault-lab',
    x: 84,
    z: -86,
    interactRadius: 6.2,
    labelAr: 'فتح المختبر السري المخفي وعلوم البرمجة (E)',
    labelEn: 'Hidden Quantum Vault Coding & AI Console (E)',
    discipline: 'mechanics',
    domain: 'coding',
    academyTab: 'tree',
  },
  {
    id: 'cave-geology',
    x: -24,
    z: -86,
    interactRadius: 6.4,
    labelAr: 'استكشاف الكهف البلوري ورنين الكوارتز (E)',
    labelEn: 'Crystal Cave Geology & Quartz Acoustics (E)',
    discipline: 'optics',
    domain: 'geography',
    academyTab: 'tree',
  },
];

export interface InstitutionActivityDef {
  readonly buildingId: string;
  readonly roleTitleAr: string;
  readonly roleTitleEn: string;
  readonly interactivePropsAr: readonly string[];
  readonly interactivePropsEn: readonly string[];
  readonly labTaskAr: string;
  readonly labTaskEn: string;
  readonly morningAr: string;
  readonly noonAr: string;
  readonly eveningAr: string;
  readonly morningEn: string;
  readonly noonEn: string;
  readonly eveningEn: string;
}

export const INSTITUTION_ACTIVITIES: readonly InstitutionActivityDef[] = [
  {
    buildingId: 'academy-main',
    roleTitleAr: 'مدرسة وأكاديمية رتقاء العلمية',
    roleTitleEn: 'Rtiqa Science Academy & Classroom',
    interactivePropsAr: ['سبورة المعادلات', 'مقاعد الطلبة', 'مجسم الكرة الهولوغرافي', 'طاولة التجارب'],
    interactivePropsEn: ['Formula Chalkboard', 'Student Desks', 'Holographic Globe', 'Lab Bench'],
    labTaskAr: 'درس تفاعلي في القراءة والحساب والمرايا الضوئية ثم تطبيق على منضدة الطابق الثاني.',
    labTaskEn: 'Interactive reading, arithmetic & optics lesson followed by a 2nd-floor lab test.',
    morningAr: 'طابور الصباح وحصة التأسيس والحروف',
    noonAr: 'مختبر التجارب العملية ومشاريع الفرق',
    eveningAr: 'نادي المراجعة والاستعداد للمنافسات',
    morningEn: 'Morning foundations & literacy class',
    noonEn: 'Hands-on lab experiments & team builds',
    eveningEn: 'Study club & arena prep',
  },
  {
    buildingId: 'lib-main',
    roleTitleAr: 'المكتبة الكبرى وبيت الحكمة',
    roleTitleEn: 'Grand Library & House of Wisdom',
    interactivePropsAr: ['أرشيف اللغات', 'مخطوطات الحضارة', 'منصة القراءة الصوتية'],
    interactivePropsEn: ['Languages Archive', 'Heritage Codices', 'Audio Reading Desk'],
    labTaskAr: 'تحليل المقاطع الصوتية وفك رموز المخطوطات التاريخية.',
    labTaskEn: 'Syllable decoding and historical manuscript analysis.',
    morningAr: 'قراءة هادئة واستكشاف الكتب',
    noonAr: 'ورشة الترجمة وبناء المفردات',
    eveningAr: 'مجلس القصص وتاريخ العلوم',
    morningEn: 'Quiet reading & catalog tour',
    noonEn: 'Translation & vocabulary workshop',
    eveningEn: 'Science history storytelling circle',
  },
  {
    buildingId: 'obs-base',
    roleTitleAr: 'مرصد الجامعة الفلكي',
    roleTitleEn: 'University Observatory',
    interactivePropsAr: ['التلسكوب القبي', 'محلل الطيف', 'خريطة النجوم'],
    interactivePropsEn: ['Dome Telescope', 'Spectral Analyzer', 'Star Atlas'],
    labTaskAr: 'ضبط زاوية المنظار وقراءة طيف الكواكب البعيدة.',
    labTaskEn: 'Calibrate telescope azimuth and inspect planetary spectra.',
    morningAr: 'رصد البقع الشمسية وحساب الظل',
    noonAr: 'صيانة العدسات وحساب الانكسار',
    eveningAr: 'جلسة رصد الكواكب والأبراج',
    morningEn: 'Solar shadow & azimuth study',
    noonEn: 'Lens calibration & refraction lab',
    eveningEn: 'Stargazing & constellation session',
  },
  {
    buildingId: 'lab-hangar',
    roleTitleAr: 'مختبر الروبوتات والابتكار الهندسي',
    roleTitleEn: 'Robotics & Engineering Lab',
    interactivePropsAr: ['ذراع الروبوت', 'منضدة الدوائر', 'طابعة النماذج'],
    interactivePropsEn: ['Robotic Arm', 'Circuit Bench', 'Prototype Printer'],
    labTaskAr: 'برمجة مسار المسبار واختبار تصميم الجسور والدوائر.',
    labTaskEn: 'Program rover pathing and stress-test bridges & circuits.',
    morningAr: 'برمجة المسارات والخوارزميات',
    noonAr: 'تجميع الروبوتات واختبار الدوائر',
    eveningAr: 'سباق الروبوتات الذكي',
    morningEn: 'Algorithm & pathing bootcamp',
    noonEn: 'Robot assembly & circuit testing',
    eveningEn: 'Smart rover showcase',
  },
  {
    buildingId: 'hospital-clinic',
    roleTitleAr: 'العيادة الطبية ومختبر الأحياء',
    roleTitleEn: 'Medical Clinic & Biology Lab',
    interactivePropsAr: ['شاشة المؤشرات الحيوية', 'مجهر الخلايا', 'خزانة الإسعاف'],
    interactivePropsEn: ['Vitals Monitor', 'Cell Microscope', 'First-Aid Cabinet'],
    labTaskAr: 'قراءة النبض والتنفس والتوازن الحيوي وحل حالات الطوارئ الآمنة.',
    labTaskEn: 'Monitor vitals balance and handle kid-safe emergency triage.',
    morningAr: 'فحص المؤشرات واللياقة الوقائية',
    noonAr: 'دراسة الخلايا والميكروسكوب',
    eveningAr: 'توعية السلامة والإسعاف الأولي',
    morningEn: 'Preventive wellness checks',
    noonEn: 'Cellular microscopy lab',
    eveningEn: 'First-aid & safety briefing',
  },
  {
    buildingId: 'farm-greenhouse',
    roleTitleAr: 'المزرعة الزجاجية الذكية',
    roleTitleEn: 'Smart Bio-Farm Greenhouse',
    interactivePropsAr: ['حساسات الرطوبة', 'نظام الري بالتنقيط', 'شتلات التجارب'],
    interactivePropsEn: ['Moisture Sensors', 'Drip Irrigation', 'Test Planters'],
    labTaskAr: 'موازنة الضوء والماء والتهوية لتحقيق أفضل نمو نباتي.',
    labTaskEn: 'Balance light, water & airflow for healthy photosynthesis.',
    morningAr: 'الري الذكي وقياس رطوبة التربة',
    noonAr: 'تحليل البناء الضوئي والحصاد',
    eveningAr: 'إغلاق القبة وحفظ الطاقة الحرارية',
    morningEn: 'Smart irrigation & soil checks',
    noonEn: 'Photosynthesis & harvest metrics',
    eveningEn: 'Thermal glass dome regulation',
  },
  {
    buildingId: 'harbor-factory',
    roleTitleAr: 'المصنع البيئي النظيف',
    roleTitleEn: 'Clean Eco-Factory',
    interactivePropsAr: ['عمود تنقية المياه', 'توربين الرياح', 'بوابة التصريف'],
    interactivePropsEn: ['Water Purifier Column', 'Wind Turbine', 'Spillway Gate'],
    labTaskAr: 'تنظيم معدل التدفق وتصفية مياه النهر باستخدام طاقة نظيفة.',
    labTaskEn: 'Regulate spillway flow rate and run clean water filtration.',
    morningAr: 'تشغيل التوربينات الهوائية',
    noonAr: 'معايرة مرشحات المياه النظيفة',
    eveningAr: 'مراجعة كفاءة الطاقة وإعادة التدوير',
    morningEn: 'Wind turbine startup checks',
    noonEn: 'Water filtration calibration',
    eveningEn: 'Clean energy efficiency audit',
  },
  {
    buildingId: 'market-souq',
    roleTitleAr: 'سوق العلم والميزان التجاري',
    roleTitleEn: 'Science Market & Trade Hall',
    interactivePropsAr: ['ميزان العزم', 'سجل الأسعار والموارد', 'منصة الحرف العلمية'],
    interactivePropsEn: ['Torque Scale', 'Resource Ledger', 'Craft Booth'],
    labTaskAr: 'تطبيق الحساب والنسب والميزان في تجارة موارد المعرفة.',
    labTaskEn: 'Apply arithmetic, ratios & balance scales to resource trade.',
    morningAr: 'افتتاح الميزان ومراجعة الحصص',
    noonAr: 'ذروة التبادل والحسابات السريعة',
    eveningAr: 'جرد الموارد وتقارير التوازن',
    morningEn: 'Market opening & unit checks',
    noonEn: 'Active trade & mental math',
    eveningEn: 'Inventory balancing & reports',
  },
  {
    buildingId: 'cave-geology',
    roleTitleAr: 'الكهف البلوري الجيولوجي',
    roleTitleEn: 'Northern Crystal Geology Cave',
    interactivePropsAr: ['رنان الكوارتز', 'عينات الأميثيست', 'جهاز قياس الصدى'],
    interactivePropsEn: ['Quartz Resonator', 'Amethyst Samples', 'Echo Sonar'],
    labTaskAr: 'فحص تردد البلورات وحساب عمق الصدى وكثافة الصخور.',
    labTaskEn: 'Measure crystal resonance, echo depth & mineral density.',
    morningAr: 'مسح الطبقات الجيولوجية',
    noonAr: 'تجارب انكسار الضوء عبر البلورات',
    eveningAr: 'رصد الصدى الصوتي الهادئ',
    morningEn: 'Geological strata mapping',
    noonEn: 'Crystal optical refraction tests',
    eveningEn: 'Acoustic echo monitoring',
  },
];

export function getInstitutionActivity(buildingId: string): InstitutionActivityDef | undefined {
  return INSTITUTION_ACTIVITIES.find((a) => a.buildingId === buildingId);
}

export function getDailyInstitutionSchedule(timeOfDay: number): {
  period: 'morning' | 'noon' | 'evening';
  items: { buildingId: string; titleAr: string; titleEn: string; activityAr: string; activityEn: string }[];
} {
  const t = ((timeOfDay % 1) + 1) % 1;
  const period: 'morning' | 'noon' | 'evening' =
    t >= 0.22 && t < 0.48 ? 'morning' : t >= 0.48 && t < 0.78 ? 'noon' : 'evening';
  return {
    period,
    items: INSTITUTION_ACTIVITIES.map((a) => ({
      buildingId: a.buildingId,
      titleAr: a.roleTitleAr,
      titleEn: a.roleTitleEn,
      activityAr: period === 'morning' ? a.morningAr : period === 'noon' ? a.noonAr : a.eveningAr,
      activityEn: period === 'morning' ? a.morningEn : period === 'noon' ? a.noonEn : a.eveningEn,
    })),
  };
}

export function registerBuildingStation(config: BuildingStationConfig): void {
  BUILDING_STATION_REGISTRY.set(config.id, config);
}

for (const cfg of CORE_BUILDING_STATIONS) {
  registerBuildingStation(cfg);
}

export function getAllBuildingStations(): readonly BuildingStationConfig[] {
  return Array.from(BUILDING_STATION_REGISTRY.values());
}

export function getBuildingStationById(id: string): BuildingStationConfig | undefined {
  return BUILDING_STATION_REGISTRY.get(id);
}

export function findNearestBuildingStation(x: number, z: number): BuildingStationConfig | null {
  let best: BuildingStationConfig | null = null;
  let bestDist = Infinity;
  for (const st of BUILDING_STATION_REGISTRY.values()) {
    const d = Math.hypot(st.x - x, st.z - z);
    if (d <= st.interactRadius && d < bestDist) {
      bestDist = d;
      best = st;
    }
  }
  return best;
}

export interface CitizenStudyTip {
  readonly ar: string;
  readonly en: string;
}

const CITIZEN_STUDY_TIPS: readonly CitizenStudyTip[] = [
  {
    ar: 'طالب بالأكاديمية: قانون أوم V = I × R يضبط شدة تيار الدرع دون إجهاد الطاقة!',
    en: 'Academy Student: Ohm’s Law (V = I × R) tunes circuit shield power safely!',
  },
  {
    ar: 'مقيمة بحي المستكشفين: زاوية الانعكاس تساوي زاوية السقوط تمامًا عند المرايا.',
    en: 'Neighborhood Scholar: Angle of reflection always equals angle of incidence on flat mirrors.',
  },
  {
    ar: 'زائر لسوق العلم: توازن الرافعة يتحقق عندما يتساوى العزم = القوة × الذراع.',
    en: 'Science Market Visitor: A lever balances when Torque (Force × Arm) matches both sides.',
  },
  {
    ar: 'باحث بالمرصد: تحليل الصوت والضوء عبر الموشور يكشف العناصر المكونة للنجوم.',
    en: 'Observatory Scholar: Splitting light through a prism reveals chemical spectra of stars.',
  },
  {
    ar: 'تلميذة في المكتبة: اصعد الطابق الثاني في الأكاديمية والمكتبة والمرصد لاكتشاف أبحاث عليا!',
    en: 'Library Learner: Climb the interior stairs in Academy, Library & Observatory for 2nd-floor discoveries!',
  },
  {
    ar: 'مرشد بالمزرعة الذكية: النبات الأخضر يحتاج CO₂ والماء والضوء لإنتاج الطاقة والأكسجين.',
    en: 'Eco-Farm Guide: Green plants combine CO₂, water, and sunlight to synthesize glucose & oxygen.',
  },
];

export function getCitizenStudyTip(index: number): CitizenStudyTip {
  const safe = Math.abs(Math.floor(index)) % CITIZEN_STUDY_TIPS.length;
  return CITIZEN_STUDY_TIPS[safe];
}


import { useEffect, useState } from 'react';
import { soundEngine } from '../core/audio';
import { onlineClient } from '../core/onlineClient';
import {
  advanceStoryChoice,
  computeLevel,
  getAvailableSkillPoints,
  PlayerProfile,
  purchaseRobotModule,
  purchaseVehicleSkin,
  rechargeProfileRobot,
  runProfileRobotChallenge,
  trainProfileRobot,
  unlockSkillNode,
} from '../core/profileStore';
import {
  getNpcScheduleActivity,
  getRankForLevel,
  getRobotPower,
  MYSTERY_ZONES,
  RANK_LADDER,
  ROBOT_MODULES,
  ROBOT_OPPONENTS,
  SKILL_TREE,
  SkillBranchId,
  STORY_ADVENTURES,
  VEHICLE_SKINS,
} from '../core/progressionSystems';
import { WORLD_NPCS } from '../world/cityLayout';
import { RobotArenaPanel } from './RobotArenaPanel';
import { InventionLabPanel } from './InventionLabPanel';
import { CityIncidentsPanel } from './CityIncidentsPanel';

type HubTab = 'skills' | 'stories' | 'lab' | 'robot' | 'events' | 'shop';

interface GlobalEventItem {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  goal: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  myContribution: number;
  contributorCount: number;
  completed: boolean;
}

const ROBOT_BONUS_QUIZZES = [
  {
    qAr: 'أي مصدر طاقة يُعد متجددًا ونظيفًا ولا ينفد مع الاستخدام؟',
    qEn: 'Which energy source is clean and renewable?',
    options: [
      { ar: 'الطاقة الشمسية', en: 'Solar Energy', ok: true },
      { ar: 'الفحم الحجري', en: 'Coal', ok: false },
      { ar: 'البنزين', en: 'Gasoline', ok: false },
    ],
  },
  {
    qAr: 'ما الكوكب الأقرب إلى الشمس في مجموعتنا الشمسية؟',
    qEn: 'Which planet is closest to the Sun?',
    options: [
      { ar: 'المريخ', en: 'Mars', ok: false },
      { ar: 'عطارد', en: 'Mercury', ok: true },
      { ar: 'زحل', en: 'Saturn', ok: false },
    ],
  },
  {
    qAr: 'أي عملية تعتمد عليها النباتات لإنتاج غذائها باستخدام الضوء؟',
    qEn: 'How do plants make food using sunlight?',
    options: [
      { ar: 'التبخّر', en: 'Evaporation', ok: false },
      { ar: 'التمثيل الضوئي', en: 'Photosynthesis', ok: true },
      { ar: 'التكثّف', en: 'Condensation', ok: false },
    ],
  },
  {
    qAr: 'ما وحدة قياس التيار الكهربائي في النظام الدولي؟',
    qEn: 'What is the SI unit of electric current?',
    options: [
      { ar: 'الأمبير', en: 'Ampere', ok: true },
      { ar: 'الباسكال', en: 'Pascal', ok: false },
      { ar: 'النيوتن', en: 'Newton', ok: false },
    ],
  },
];

interface ProgressionHubModalProps {
  profile: PlayerProfile;
  arabic: boolean;
  L: (ar: string, en: string) => string;
  timeOfDay: number;
  wsConnected: boolean;
  onUpdateProfile: (
    updater: (prev: PlayerProfile) => PlayerProfile,
    announcement?: { ar: string; en: string },
  ) => void;
  onApplyVehicleSkin: (colorHex: string) => void;
  onFastTravel: (x: number, z: number, label: string) => void;
  onSyncIncidentResolved?: (resolvedIds: string[]) => void;
  onOpenHome: () => void;
  onOpenGlobalHub: () => void;
  onClose: () => void;
}

export function ProgressionHubModal({
  profile,
  arabic,
  L,
  timeOfDay,
  wsConnected,
  onUpdateProfile,
  onApplyVehicleSkin,
  onFastTravel,
  onSyncIncidentResolved,
  onOpenHome,
  onOpenGlobalHub,
  onClose,
}: ProgressionHubModalProps) {
  const [tab, setTab] = useState<HubTab>('skills');
  const [feedback, setFeedback] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null);
  const [events, setEvents] = useState<GlobalEventItem[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [contributingId, setContributingId] = useState<string | null>(null);

  const [challengeOppId, setChallengeOppId] = useState<string | null>(null);
  const [quizIndex, setQuizIndex] = useState(0);

  const flash = (text: string, tone: 'ok' | 'warn' = 'ok') => {
    setFeedback({ text, tone });
    window.setTimeout(() => {
      setFeedback((cur) => (cur?.text === text ? null : cur));
    }, 3200);
  };

  const loadGlobalEvents = async () => {
    setEventsLoading(true);
    const list = await onlineClient.fetchGlobalEvents();
    setEvents(list);
    setEventsLoading(false);
  };

  useEffect(() => {
    if (tab === 'events') {
      void loadGlobalEvents();
    }
    const onWorldEventUpdate = (evt: Event) => {
      const detail = (
        evt as CustomEvent<{
          id: string;
          progress: number;
          goal: number;
          contributorCount: number;
          completed: boolean;
        }>
      ).detail;
      if (!detail?.id) return;
      setEvents((prev) =>
        prev.map((ev) =>
          ev.id === detail.id
            ? {
                ...ev,
                progress: detail.progress,
                goal: detail.goal,
                contributorCount: detail.contributorCount,
                completed: detail.completed,
              }
            : ev,
        ),
      );
    };
    window.addEventListener('rtiqa:world-event', onWorldEventUpdate);
    return () => window.removeEventListener('rtiqa:world-event', onWorldEventUpdate);
  }, [tab]);

  const lvlInfo = computeLevel(profile.practiceXp);
  const currentRank = getRankForLevel(profile.level);
  const spAvailable = getAvailableSkillPoints(profile);
  const robotPower = getRobotPower(profile.robotState);
  const npcSchedule = getNpcScheduleActivity(timeOfDay, arabic);

  const tabs: { id: HubTab; ar: string; en: string }[] = [
    { id: 'skills', ar: 'الرتب والمهارات', en: 'Ranks & Skills' },
    { id: 'stories', ar: 'المغامرات المتشعبة', en: 'Stories' },
    { id: 'lab', ar: 'المختبر والبعثات', en: 'Lab & Expeditions' },
    { id: 'robot', ar: 'الروبوت «رافق»', en: 'Robot Rafeq' },
    { id: 'events', ar: 'المدينة والأحداث', en: 'City & Events' },
    { id: 'shop', ar: 'المتجر والتخصيص', en: 'Fair Shop' },
  ];

  const branches: { id: SkillBranchId; ar: string; en: string; accent: string }[] = [
    { id: 'science', ar: 'مسار العلوم والتحليل', en: 'Science & Logic', accent: 'border-sky-400/45 text-sky-300' },
    { id: 'explorer', ar: 'مسار الاستكشاف والأسرار', en: 'Exploration & Secrets', accent: 'border-emerald-400/45 text-emerald-300' },
    { id: 'teamwork', ar: 'مسار القيادة والتعاون', en: 'Teamwork & Leadership', accent: 'border-amber-400/45 text-amber-300' },
  ];

  const handleUnlockSkill = (skillId: string) => {
    const check = unlockSkillNode(profile, skillId);
    if (!check.ok) {
      if (check.reason === 'missing_req') flash(L('يجب فتح المهارة السابقة أولًا.', 'Unlock previous tier first.'), 'warn');
      else if (check.reason === 'no_sp') flash(L('لا توجد نقاط مهارة كافية — ارفع مستواك بالمهام!', 'Not enough SP — level up to earn more!'), 'warn');
      return;
    }
    soundEngine.playQuestComplete();
    onUpdateProfile((prev) => unlockSkillNode(prev, skillId).profile);
    flash(L('تم تفعيل المهارة بنجاح!', 'Skill unlocked!'));
  };

  const handleStoryChoice = (storyId: string, choiceId: string) => {
    const res = advanceStoryChoice(profile, storyId, choiceId);
    if (!res.ok) return;
    soundEngine.playQuestComplete();
    const adv = STORY_ADVENTURES.find((a) => a.id === storyId);
    const ending = res.finishedEndingId && adv ? adv.endings[res.finishedEndingId] : null;
    onUpdateProfile(
      (prev) => advanceStoryChoice(prev, storyId, choiceId).profile,
      ending
        ? {
            ar: `أنهى مغامرة «${adv?.titleAr}» — ${ending.titleAr}!`,
            en: `Completed "${adv?.titleEn}" — ${ending.titleEn}!`,
          }
        : undefined,
    );
    flash(
      ending
        ? L(ending.titleAr, ending.titleEn)
        : L(res.outcomeAr ?? 'تم التقدم في القصة!', res.outcomeEn ?? 'Story advanced!'),
    );
  };

  const handleTrain = (focus: 'intelligence' | 'agility' | 'cooperation') => {
    const res = trainProfileRobot(profile, focus);
    if (!res.ok) {
      flash(L('طاقة رافق منخفضة — اضغط شحن الاستراحة الهادئة!', 'Rafeq needs rest — tap Gentle Recharge!'), 'warn');
      return;
    }
    soundEngine.playRelic();
    onUpdateProfile((prev) => trainProfileRobot(prev, focus).profile);
    flash(L(`+${res.xpGain} خبرة لرافق · +${res.statGain} للمهارة`, `+${res.xpGain} Rafeq XP · +${res.statGain} stat`));
  };

  const handleBuyModule = (moduleId: string) => {
    const res = purchaseRobotModule(profile, moduleId);
    if (!res.ok) {
      if (res.reason === 'low_level') flash(L('ارفع مستوى رافق أولًا لفتح هذه الوحدة.', 'Level up Rafeq first for this module.'), 'warn');
      else if (res.reason === 'insufficient_coins') flash(L('العملات غير كافية.', 'Not enough coins.'), 'warn');
      return;
    }
    soundEngine.playQuestComplete();
    onUpdateProfile((prev) => purchaseRobotModule(prev, moduleId).profile);
    flash(L('تم تجهيز الوحدة الجديدة على رافق!', 'Module equipped on Rafeq!'));
  };

  const handleAnswerRobotQuiz = (oppId: string, correct: boolean) => {
    const res = runProfileRobotChallenge(profile, oppId, correct);
    setChallengeOppId(null);
    setQuizIndex((q) => (q + 1) % ROBOT_BONUS_QUIZZES.length);
    if (!res.ok) return;
    onUpdateProfile((prev) => runProfileRobotChallenge(prev, oppId, correct).profile);
    if (res.won) {
      soundEngine.playQuestComplete();
      flash(
        L(
          `فاز رافق (${res.playerScore} مقابل ${res.opponentScore}) · +${res.xpWon} خبرة · +${res.coinsWon} عملة`,
          `Rafeq Won (${res.playerScore} vs ${res.opponentScore}) · +${res.xpWon} XP · +${res.coinsWon} Coins`,
        ),
      );
    } else {
      flash(
        L(
          `جولة تدريبية قريبة (${res.playerScore}/${res.opponentScore}) — درّب رافق أو أجب بدقة أعلى! +${res.xpWon} خبرة`,
          `Close sparring (${res.playerScore}/${res.opponentScore}) — train Rafeq or answer the science bonus! +${res.xpWon} XP`,
        ),
        'warn',
      );
    }
  };

  const handleContribute = async (eventId: string) => {
    setContributingId(eventId);
    const pts = profile.unlockedSkills.includes('team-bond') ? 3 : 2;
    const ok = await onlineClient.contributeGlobalEvent(eventId, pts);
    setContributingId(null);
    if (ok) {
      soundEngine.playQuestComplete();
      onUpdateProfile((prev) => ({
        ...prev,
        practiceXp: prev.practiceXp + 25,
        coins: prev.coins + 20,
      }));
      flash(L(`تمت إضافة +${pts} نقاط لجهد اللاعبين العالمي (+25 خبرة)!`, `Added +${pts} pts to the global goal (+25 XP)!`));
      await loadGlobalEvents();
    } else {
      flash(L('تعذرت المساهمة حاليًا — تأكد من الاتصال المباشر.', 'Unable to contribute right now — check live connection.'), 'warn');
    }
  };

  const handleBuyVehicleSkin = (skinId: string) => {
    const res = purchaseVehicleSkin(profile, skinId);
    if (!res.ok) {
      flash(L('العملات غير كافية.', 'Not enough coins.'), 'warn');
      return;
    }
    const def = VEHICLE_SKINS.find((v) => v.id === skinId);
    onUpdateProfile((prev) => purchaseVehicleSkin(prev, skinId).profile);
    if (def) onApplyVehicleSkin(def.colorHex);
    soundEngine.playRelic();
    flash(L(`تم تطبيق طلاء المركبات: ${def?.nameAr ?? ''}`, `Applied vehicle paint: ${def?.nameEn ?? ''}`));
  };

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060f14]/84 p-2 sm:p-4">
      <div
        dir={arabic ? 'rtl' : 'ltr'}
        className="flex max-h-[92vh] w-full max-w-[820px] flex-col rounded-xl border border-teal-400/35 bg-[#0d1d25] shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-700/70 px-4 py-2.5">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-50">
                {L('مغامرات رتقاء وتطوير القدرات', 'Rtiqa Adventures & Mastery')}
              </h2>
              <span
                className="rounded px-2 py-0.5 text-[10px] font-bold text-slate-950"
                style={{ backgroundColor: currentRank.color }}
              >
                {L(currentRank.ar, currentRank.en)}
              </span>
            </div>
            <div className="mt-0.5 text-[11px] font-mono-num text-slate-300">
              {L(
                `المستوى ${profile.level} · الخبرة ${lvlInfo.into}/${lvlInfo.next} · نقاط مهارة: ${spAvailable} · ${profile.coins} عملة · ${profile.gems} جواهر`,
                `Lv.${profile.level} · XP ${lvlInfo.into}/${lvlInfo.next} · SP: ${spAvailable} · ${profile.coins} Coins · ${profile.gems} Gems`,
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-100 hover:bg-slate-700"
          >
            {L('إغلاق', 'Close')}
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-slate-800 px-4 py-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-teal-500 text-slate-950'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {L(t.ar, t.en)}
            </button>
          ))}
        </div>

        {feedback && (
          <div
            className={`mx-4 mt-2 rounded-lg border px-3 py-1.5 text-xs font-bold ${
              feedback.tone === 'ok'
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                : 'border-amber-400/50 bg-amber-500/15 text-amber-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Scrollable Body */}
        <div className="rtiqa-scroll flex-1 overflow-y-auto p-4">
          {/* TAB 1: RANKS & SKILL TREE */}
          {tab === 'skills' && (
            <div className="space-y-4">
              {/* Rank Ladder Strip */}
              <div className="rounded-lg border border-slate-700/70 bg-slate-900/60 p-3">
                <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-200">
                  <span>{L('سلّم الرتب العلمية', 'Scholar Rank Ladder')}</span>
                  <span className="font-mono-num text-teal-300">
                    {L(`${profile.unlockedSkills.length}/${SKILL_TREE.length} مهارة مفعّلة`, `${profile.unlockedSkills.length}/${SKILL_TREE.length} unlocked`)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {RANK_LADDER.map((r) => {
                    const reached = profile.level >= r.levelMin;
                    return (
                      <div
                        key={r.id}
                        className={`rounded-md border px-2 py-1 text-[10px] font-bold ${
                          reached
                            ? 'border-teal-400/50 bg-teal-500/15 text-slate-100'
                            : 'border-slate-700/60 bg-slate-950/60 text-slate-500'
                        }`}
                      >
                        <span className="font-mono-num me-1" style={{ color: reached ? r.color : undefined }}>
                          Lv.{r.levelMin}
                        </span>
                        {L(r.ar, r.en)}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3 Branching Skill Columns */}
              <div className="grid gap-3 md:grid-cols-3">
                {branches.map((br) => (
                  <div key={br.id} className="space-y-2 rounded-lg border border-slate-700/70 bg-slate-900/55 p-3">
                    <div className={`border-b pb-1.5 text-xs font-extrabold ${br.accent}`}>
                      {L(br.ar, br.en)}
                    </div>
                    {SKILL_TREE.filter((s) => s.branch === br.id).map((node) => {
                      const unlocked = profile.unlockedSkills.includes(node.id);
                      const reqMet = !node.requires || profile.unlockedSkills.includes(node.requires);
                      const canAfford = spAvailable >= node.costSp;
                      return (
                        <div
                          key={node.id}
                          className={`rounded-lg border p-2.5 ${
                            unlocked
                              ? 'border-emerald-400/60 bg-emerald-950/40'
                              : reqMet
                                ? 'border-slate-600/80 bg-slate-800/65'
                                : 'border-slate-800 bg-slate-950/60 opacity-65'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-100">
                              {L(node.nameAr, node.nameEn)}
                            </span>
                            <span className="font-mono-num text-[10px] font-bold text-amber-300">
                              {unlocked ? '✓' : `${node.costSp} SP`}
                            </span>
                          </div>
                          <p className="mt-1 text-[10px] leading-relaxed text-slate-300">
                            {L(node.descAr, node.descEn)}
                          </p>
                          {!unlocked && (
                            <button
                              type="button"
                              disabled={!reqMet || !canAfford}
                              onClick={() => handleUnlockSkill(node.id)}
                              className="mt-2 w-full cursor-pointer rounded bg-teal-500 py-1 text-[10px] font-extrabold text-slate-950 hover:bg-teal-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                            >
                              {!reqMet
                                ? L('يتطلب المستوى السابق', 'Locked')
                                : !canAfford
                                  ? L('نقاط غير كافية', 'Need SP')
                                  : L('تفعيل المهارة', 'Unlock Skill')}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: MULTI-STAGE BRANCHING STORY ADVENTURES */}
          {tab === 'stories' && (
            <div className="space-y-3">
              {STORY_ADVENTURES.map((adv) => {
                const prog = profile.storyProgress[adv.id] ?? { stage: 0, choices: [] };
                const finished = Boolean(prog.endingId);
                const ending = prog.endingId ? adv.endings[prog.endingId] : undefined;
                const stage = adv.stages[prog.stage];
                return (
                  <div
                    key={adv.id}
                    className={`rounded-xl border p-3.5 ${
                      finished
                        ? 'border-amber-400/50 bg-amber-950/20'
                        : 'border-teal-400/35 bg-slate-900/65'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold text-slate-50">
                          {L(adv.titleAr, adv.titleEn)}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-300">
                          {L(adv.summaryAr, adv.summaryEn)}
                        </p>
                      </div>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-teal-300 font-mono-num">
                        {finished
                          ? L('مكتملة ✓', 'Complete ✓')
                          : L(`المرحلة ${prog.stage + 1}/${adv.stages.length}`, `Stage ${prog.stage + 1}/${adv.stages.length}`)}
                      </span>
                    </div>

                    {finished && ending ? (
                      <div className="mt-3 rounded-lg border border-amber-400/40 bg-slate-950/60 p-3">
                        <div className="text-xs font-extrabold text-amber-300">
                          {L(ending.titleAr, ending.titleEn)}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-200">{L(ending.descAr, ending.descEn)}</p>
                      </div>
                    ) : stage ? (
                      <div className="mt-3 space-y-2 rounded-lg border border-slate-700/70 bg-slate-950/55 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-sky-300">
                            {L(stage.locationLabelAr, stage.locationLabelEn)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onFastTravel(stage.targetX, stage.targetZ, L(stage.locationLabelAr, stage.locationLabelEn))}
                            className="cursor-pointer rounded border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500/30"
                          >
                            {L('انتقال سريع للموقع', 'Fast Travel')}
                          </button>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-100">
                          {L(stage.promptAr, stage.promptEn)}
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {stage.choices.map((ch) => (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => handleStoryChoice(adv.id, ch.id)}
                              className="cursor-pointer rounded-lg border border-teal-400/40 bg-slate-800/85 p-2.5 text-start transition hover:border-teal-300 hover:bg-teal-950/60"
                            >
                              <div className="text-xs font-bold text-slate-50">
                                {L(ch.labelAr, ch.labelEn)}
                              </div>
                              <div className="mt-1 text-[10px] font-mono-num text-amber-300">
                                {L(`+${ch.xpBonus} خبرة · +${ch.coinsBonus} عملة`, `+${ch.xpBonus} XP · +${ch.coinsBonus} Coins`)}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2.5: INVENTION LAB & GRAND EXPEDITIONS */}
          {tab === 'lab' && (
            <InventionLabPanel
              profile={profile}
              L={L}
              onUpdateProfile={onUpdateProfile}
              onFastTravel={onFastTravel}
              onFlash={flash}
            />
          )}

          {/* TAB 3: TRAINABLE EDUCATIONAL ROBOT «رافق» */}
          {tab === 'robot' && (
            <div className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                {/* Stats & Training */}
                <div className="rounded-xl border border-cyan-400/35 bg-slate-900/65 p-3.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-extrabold text-cyan-200">
                        {L(`الروبوت «${profile.robotState.name}»`, `Robot Rafeq`)}
                      </div>
                      <div className="text-[11px] font-mono-num text-slate-300">
                        {L(`المستوى ${profile.robotState.level} · انتصارات ${profile.robotState.wins} · القدرة ${robotPower.total}`, `Lv.${profile.robotState.level} · Wins ${profile.robotState.wins} · Power ${robotPower.total}`)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateProfile((prev) => rechargeProfileRobot(prev));
                        flash(L('استعاد رافق طاقته بالكامل بعد استراحة هادئة!', 'Rafeq recharged after a short rest!'));
                      }}
                      className="cursor-pointer rounded bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/35"
                    >
                      {L('استراحة وشحن', 'Recharge')}
                    </button>
                  </div>

                  {/* Energy bar */}
                  <div className="mt-3">
                    <div className="flex justify-between text-[10px] font-mono-num text-slate-300">
                      <span>{L('الطاقة التعليمية المتوازنة', 'Healthy Pacing Energy')}</span>
                      <span>{profile.robotState.energy}/100</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-cyan-400 transition-all"
                        style={{ width: `${profile.robotState.energy}%` }}
                      />
                    </div>
                  </div>

                  {/* Attribute grid */}
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center font-mono-num">
                    <div className="rounded-lg bg-slate-950/60 p-2">
                      <div className="text-[10px] text-sky-300">{L('الذكاء', 'Logic')}</div>
                      <div className="text-base font-extrabold text-slate-100">{robotPower.int}</div>
                    </div>
                    <div className="rounded-lg bg-slate-950/60 p-2">
                      <div className="text-[10px] text-emerald-300">{L('المرونة', 'Agility')}</div>
                      <div className="text-base font-extrabold text-slate-100">{robotPower.agi}</div>
                    </div>
                    <div className="rounded-lg bg-slate-950/60 p-2">
                      <div className="text-[10px] text-amber-300">{L('التعاون', 'Co-op')}</div>
                      <div className="text-base font-extrabold text-slate-100">{robotPower.coop}</div>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleTrain('intelligence')}
                      className="cursor-pointer rounded bg-sky-500/20 py-2 text-[10px] font-bold text-sky-200 hover:bg-sky-500/35"
                    >
                      {L('تدريب ذكاء', 'Train Logic')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTrain('agility')}
                      className="cursor-pointer rounded bg-emerald-500/20 py-2 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/35"
                    >
                      {L('تدريب مرونة', 'Train Agility')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTrain('cooperation')}
                      className="cursor-pointer rounded bg-amber-500/20 py-2 text-[10px] font-bold text-amber-200 hover:bg-amber-500/35"
                    >
                      {L('تدريب تعاون', 'Train Co-op')}
                    </button>
                  </div>
                </div>

                {/* Equippable Modules */}
                <div className="rounded-xl border border-slate-700/70 bg-slate-900/65 p-3.5">
                  <div className="mb-2 text-xs font-extrabold text-slate-100">
                    {L('وحدات التطوير والملحقات', 'Upgrade Modules')}
                  </div>
                  <div className="space-y-2">
                    {ROBOT_MODULES.map((m) => {
                      const owned = profile.robotState.unlockedModules.includes(m.id);
                      const active = profile.robotState.activeModule === m.id;
                      return (
                        <div
                          key={m.id}
                          className={`flex items-center justify-between gap-2 rounded-lg border p-2 ${
                            active ? 'border-cyan-400 bg-cyan-950/35' : 'border-slate-700/60 bg-slate-950/50'
                          }`}
                        >
                          <div>
                            <div className="text-[11px] font-bold text-slate-100">
                              {L(m.nameAr, m.nameEn)}
                            </div>
                            <div className="text-[9px] text-slate-400">
                              +{m.bonusInt} {L('ذكاء', 'INT')} · +{m.bonusAgi} {L('مرونة', 'AGI')} · +{m.bonusCoop} {L('تعاون', 'COOP')}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={active}
                            onClick={() => handleBuyModule(m.id)}
                            className="shrink-0 cursor-pointer rounded bg-teal-500 px-2.5 py-1 text-[10px] font-bold text-slate-950 hover:bg-teal-400 disabled:bg-slate-700 disabled:text-emerald-300"
                          >
                            {active
                              ? L('مجهّز', 'Equipped')
                              : owned
                                ? L('تجهيز', 'Equip')
                                : `${m.costCoins} ${L('عملة', 'C')}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Friendly Robot Competition Arena */}
              <div className="rounded-xl border border-amber-400/35 bg-slate-900/65 p-3.5">
                <div className="mb-2 text-xs font-extrabold text-amber-200">
                  {L('حلبة التحديات الودّية للروبوتات (معرفة + تدريب)', 'Friendly Robot Challenge Arena')}
                </div>
                {challengeOppId ? (
                  (() => {
                    const quiz = ROBOT_BONUS_QUIZZES[quizIndex % ROBOT_BONUS_QUIZZES.length];
                    return (
                      <div className="rounded-lg border border-sky-400/40 bg-slate-950/75 p-3">
                        <div className="text-xs font-bold text-sky-200">
                          {L('سؤال الدعم المعرفي (+18 نقطة لقدرة رافق!):', 'Knowledge Boost Question (+18 Power!):')}
                        </div>
                        <p className="mt-1 text-xs font-semibold text-slate-50">
                          {L(quiz.qAr, quiz.qEn)}
                        </p>
                        <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                          {quiz.options.map((opt) => (
                            <button
                              key={opt.en}
                              type="button"
                              onClick={() => handleAnswerRobotQuiz(challengeOppId, opt.ok)}
                              className="cursor-pointer rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-100 hover:border-teal-400 hover:bg-teal-950/60"
                            >
                              {L(opt.ar, opt.en)}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  <div className="grid gap-2 sm:grid-cols-3">
                    {ROBOT_OPPONENTS.map((opp) => (
                      <div key={opp.id} className="rounded-lg border border-slate-700/70 bg-slate-950/55 p-2.5">
                        <div className="text-xs font-bold text-slate-100">{L(opp.nameAr, opp.nameEn)}</div>
                        <div className="mt-0.5 text-[10px] font-mono-num text-slate-400">
                          {L(`الهدف ${opp.powerTarget} · +${opp.rewardXp} خبرة`, `Target ${opp.powerTarget} · +${opp.rewardXp} XP`)}
                        </div>
                        <button
                          type="button"
                          onClick={() => setChallengeOppId(opp.id)}
                          className="mt-2 w-full cursor-pointer rounded bg-amber-400 py-1.5 text-[10px] font-extrabold text-slate-950 hover:bg-amber-300"
                        >
                          {L('بدء المنافسة', 'Challenge')}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {/* Autonomous AI Policy Training, Novel Scenarios & Global Robot Arena */}
              <RobotArenaPanel
                profile={profile}
                L={L}
                onUpdateProfile={onUpdateProfile}
                onFlash={flash}
              />
            </div>
          )}

          {/* TAB 4: CITY INCIDENTS, MYSTERY ZONES, NPC SCHEDULES & LIVE GLOBAL EVENTS */}
          {tab === 'events' && (
            <div className="space-y-4">
              {/* Live City Co-op Incidents */}
              <CityIncidentsPanel
                L={L}
                onUpdateProfile={onUpdateProfile}
                onSyncResolvedIds={(ids) => onSyncIncidentResolved?.(ids)}
                onFastTravel={onFastTravel}
                onFlash={flash}
              />

              {/* Live Global Collaborative Events */}
              <div className="rounded-xl border border-emerald-400/35 bg-slate-900/65 p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <div className="text-xs font-extrabold text-emerald-200">
                    {L('الأحداث العالمية المشتركة (مباشر)', 'Live Global Co-op Events')}
                  </div>
                  <button
                    type="button"
                    onClick={onOpenGlobalHub}
                    className="cursor-pointer text-[10px] font-bold text-sky-300 hover:underline"
                  >
                    {L('فتح الغرف والأندية العالمية', 'Open Global Hub')}
                  </button>
                </div>
                {eventsLoading ? (
                  <div className="py-3 text-center text-xs text-slate-400">
                    {L('جاري تحديث الأحداث المباشرة...', 'Loading live global events...')}
                  </div>
                ) : events.length === 0 ? (
                  <div className="py-2 text-xs text-slate-400">
                    {wsConnected
                      ? L('لا توجد أحداث متاحة حاليًا.', 'No events loaded yet.')
                      : L(
                          'الأحداث الجماعية متاحة عند الاتصال بالخادم المباشر — يمكنك الاستمرار في اللعب والتدريب محليًا.',
                          'Global co-op events require a live server — local adventures & robot training remain ready offline.',
                        )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {events.map((ev) => {
                      const pct = Math.min(100, Math.round((ev.progress / Math.max(1, ev.goal)) * 100));
                      return (
                        <div key={ev.id} className="rounded-lg border border-slate-700/70 bg-slate-950/60 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold text-slate-100">{L(ev.titleAr, ev.titleEn)}</div>
                              <p className="text-[10px] text-slate-300">{L(ev.descAr, ev.descEn)}</p>
                            </div>
                            <button
                              type="button"
                              disabled={ev.completed || contributingId === ev.id}
                              onClick={() => void handleContribute(ev.id)}
                              className="cursor-pointer rounded bg-emerald-500 px-3 py-1.5 text-[10px] font-extrabold text-slate-950 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400"
                            >
                              {ev.completed
                                ? L('اكتمل الهدف ✓', 'Goal Reached ✓')
                                : contributingId === ev.id
                                  ? '...'
                                  : L('ساهم الآن (+25 خبرة)', 'Contribute (+25 XP)')}
                            </button>
                          </div>
                          <div className="mt-2 flex items-center gap-2 text-[10px] font-mono-num text-slate-300">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                              <div className="h-full bg-emerald-400 transition-all" style={{ width: `${pct}%` }} />
                            </div>
                            <span>{ev.progress}/{ev.goal}</span>
                            <span className="text-teal-300">
                              {L(`مساهمتك: ${ev.myContribution}`, `You: ${ev.myContribution}`)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Mystery Secret Zones */}
              <div className="rounded-xl border border-violet-400/35 bg-slate-900/65 p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-extrabold text-violet-200">
                    {L('المناطق الغامضة والكنوز المعرفية النادرة', 'Mystery Zones & Rare Knowledge')}
                  </span>
                  <span className="font-mono-num text-[10px] font-bold text-violet-300">
                    {profile.discoveredMysteries.length}/{MYSTERY_ZONES.length}
                  </span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {MYSTERY_ZONES.map((mz) => {
                    const found = profile.discoveredMysteries.includes(mz.id);
                    return (
                      <div
                        key={mz.id}
                        className={`rounded-lg border p-2.5 ${
                          found ? 'border-emerald-400/45 bg-emerald-950/25' : 'border-violet-400/30 bg-slate-950/55'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-100">
                            {L(mz.nameAr, mz.nameEn)}
                          </span>
                          <span className="text-[10px] font-bold" style={{ color: found ? '#34d399' : mz.colorHex }}>
                            {found ? L('مكتشفة ✓', 'Found ✓') : L('سرّ مخفي', 'Hidden')}
                          </span>
                        </div>
                        <p className="mt-1 text-[10px] text-slate-300">
                          {found ? L(mz.loreAr, mz.loreEn) : L(mz.hintAr, mz.hintEn)}
                        </p>
                        {!found && (
                          <button
                            type="button"
                            onClick={() => onFastTravel(mz.x, mz.z, L(mz.nameAr, mz.nameEn))}
                            className="mt-2 cursor-pointer rounded border border-violet-400/40 bg-violet-500/20 px-2.5 py-1 text-[10px] font-bold text-violet-200 hover:bg-violet-500/35"
                          >
                            {L('انتقال قريب للاستكشاف', 'Travel to Explore')}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic NPC Daily Schedule */}
              <div className="rounded-xl border border-slate-700/70 bg-slate-900/60 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-100">
                    {L('الجدول اليومي الذكي لسكان المدينة', 'Smart City NPC Schedule')}
                  </span>
                  <span className="rounded bg-teal-500/20 px-2 py-0.5 text-[10px] font-bold text-teal-200">
                    {npcSchedule.label}
                  </span>
                </div>
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {WORLD_NPCS.map((npc) => (
                    <div key={npc.id} className="flex items-center justify-between rounded bg-slate-950/60 px-2.5 py-1.5 text-[10px]">
                      <span className="font-bold text-slate-100">{L(npc.nameAr, npc.nameEn)}</span>
                      <span className="text-slate-400">{L(npc.questTitleAr, npc.questTitleEn)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: FAIR VIRTUAL ECONOMY & VEHICLE SKINS */}
          {tab === 'shop' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-teal-400/35 bg-teal-950/25 px-3 py-2 text-[11px] text-teal-200">
                {L(
                  'اقتصاد عادل 100%: جميع المقتنيات والألوان تُفتح بعملات اللعب المعرفية فقط — لا توجد صناديق حظ أو دفع للفوز.',
                  '100% Fair Economy: all paint skins and cosmetics unlock via earned coins only — zero loot boxes or pay-to-win.',
                )}
              </div>
              <div className="rounded-xl border border-slate-700/70 bg-slate-900/65 p-3.5">
                <div className="mb-2.5 text-xs font-extrabold text-slate-100">
                  {L('متجر طلاء المركبات الكهربائية والقوارب', 'Vehicle & Boat Paint Shop')}
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                  {VEHICLE_SKINS.map((sk) => {
                    const owned = profile.unlockedVehicleSkins.includes(sk.id);
                    const active = profile.activeVehicleSkin === sk.id;
                    return (
                      <div
                        key={sk.id}
                        className={`rounded-lg border p-3 ${
                          active ? 'border-teal-400 bg-teal-950/35' : 'border-slate-700/70 bg-slate-950/55'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-7 w-7 rounded-md border border-white/25 shadow"
                            style={{ backgroundColor: sk.colorHex }}
                          />
                          <div>
                            <div className="text-xs font-bold text-slate-100">{L(sk.nameAr, sk.nameEn)}</div>
                            <div className="text-[10px] font-mono-num text-amber-300">
                              {owned ? L('مملوك', 'Owned') : `${sk.costCoins} ${L('عملة', 'Coins')}`}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={active}
                          onClick={() => handleBuyVehicleSkin(sk.id)}
                          className="mt-2.5 w-full cursor-pointer rounded bg-teal-500 py-1.5 text-[10px] font-extrabold text-slate-950 hover:bg-teal-400 disabled:bg-slate-700 disabled:text-emerald-300"
                        >
                          {active
                            ? L('مطبّق الآن ✓', 'Active ✓')
                            : owned
                              ? L('تطبيق اللون', 'Apply')
                              : L('شراء وتطبيق', 'Buy & Apply')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-slate-900/65 p-3.5">
                <div>
                  <div className="text-xs font-extrabold text-amber-200">
                    {L('تخصيص منزلك والأثاث والمظلات والأحذية', 'Customize Home, Furniture & Cosmetics')}
                  </div>
                  <div className="text-[10px] text-slate-300">
                    {L('افتح غرفة الإنجازات لتغيير ديكور المنزل ومظهر الشخصية والروبوت المرافق.', 'Open your Home Showcase to place furniture, trophies, and personal cosmetics.')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenHome}
                  className="cursor-pointer rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
                >
                  {L('فتح منزلي ومتجره', 'Open My Home')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { soundEngine } from '../core/audio';
import { onlineClient } from '../core/onlineClient';
import {
  ArenaMatchResult,
  ArenaRobotSnapshot,
  AutonomousSimulationResult,
  NOVEL_SCENARIOS,
  POLICY_OPTIONS,
  ROBOT_BEHAVIORS,
  RobotBehaviorId,
  RobotPolicy,
} from '../core/advancedAiSystems';
import { getRobotPower } from '../core/progressionSystems';
import {
  PlayerProfile,
  recordNovelScenarioRun,
  setRobotBehaviorAndPolicy,
} from '../core/profileStore';

interface RobotArenaPanelProps {
  profile: PlayerProfile;
  L: (ar: string, en: string) => string;
  onUpdateProfile: (
    updater: (prev: PlayerProfile) => PlayerProfile,
    announcement?: { ar: string; en: string },
  ) => void;
  onFlash: (text: string, tone?: 'ok' | 'warn') => void;
}

export function RobotArenaPanel({ profile, L, onUpdateProfile, onFlash }: RobotArenaPanelProps) {
  const [arenaBots, setArenaBots] = useState<ArenaRobotSnapshot[]>([]);
  const [arenaLoading, setArenaLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [simResult, setSimResult] = useState<AutonomousSimulationResult | null>(null);
  const [arenaResult, setArenaResult] = useState<{
    opponentName: string;
    newRating: number;
    result: ArenaMatchResult;
  } | null>(null);

  const power = getRobotPower(profile.robotState);
  const training = profile.robotTraining;

  const loadArena = async () => {
    setArenaLoading(true);
    const list = await onlineClient.fetchArenaRobots();
    setArenaBots(list);
    setArenaLoading(false);
  };

  useEffect(() => {
    void loadArena();
  }, []);

  const handleSelectBehavior = (behavior: RobotBehaviorId) => {
    soundEngine.playRelic();
    onUpdateProfile((prev) => setRobotBehaviorAndPolicy(prev, behavior, prev.robotTraining.policy));
    const def = ROBOT_BEHAVIORS.find((b) => b.id === behavior);
    onFlash(L(`تعلّم رافق أسلوب «${def?.nameAr ?? ''}»`, `Rafeq adopted "${def?.nameEn ?? ''}"`));
  };

  const handlePolicyChange = <K extends keyof RobotPolicy>(key: K, value: RobotPolicy[K]) => {
    onUpdateProfile((prev) =>
      setRobotBehaviorAndPolicy(prev, prev.robotTraining.behavior, {
        ...prev.robotTraining.policy,
        [key]: value,
      }),
    );
  };

  const handleRunNovel = (scenarioId: string) => {
    const out = recordNovelScenarioRun(profile, scenarioId);
    setSimResult(out.sim);
    onUpdateProfile((prev) => recordNovelScenarioRun(prev, scenarioId).profile);
    if (out.sim.succeeded) {
      soundEngine.playQuestComplete();
      onFlash(
        L(
          `نجح رافق في التكيّف المستقل! +${out.sim.xpGain} خبرة · +${out.sim.coinsGain} عملة`,
          `Rafeq adapted independently! +${out.sim.xpGain} XP · +${out.sim.coinsGain} Coins`,
        ),
      );
    } else {
      onFlash(
        L(
          'تدرّب رافق واكتسب خبرة — عدّل السلوك أو القواعد لتحقيق نتيجة أعلى!',
          'Rafeq learned from the attempt — refine doctrine or policy rules!',
        ),
        'warn',
      );
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    const published = await onlineClient.publishRobotToArena({
      robotName: profile.robotState.name,
      level: profile.robotState.level,
      int: power.int,
      agi: power.agi,
      coop: power.coop,
      behavior: training.behavior,
      policy: training.policy,
    });
    setPublishing(false);
    if (published) {
      soundEngine.playQuestComplete();
      onUpdateProfile(
        (prev) => ({
          ...prev,
          robotTraining: { ...prev.robotTraining, publishedAt: Date.now() },
        }),
        {
          ar: `نشر روبوته «${published.robotName}» في الساحة العالمية!`,
          en: `Published robot "${published.robotName}" to the Global Arena!`,
        },
      );
      onFlash(L('تم نشر «رافق» في الساحة العالمية بنجاح!', 'Rafeq is now live in the Global Arena!'));
      await loadArena();
    } else {
      onFlash(L('تأكد من الاتصال المباشر لنشر الروبوت.', 'Check live connection to publish.'), 'warn');
    }
  };

  const handleChallengeBot = async (rivalId: string) => {
    const res = await onlineClient.challengeArenaRobot(rivalId, {
      int: power.int,
      agi: power.agi,
      coop: power.coop,
      behavior: training.behavior,
      policy: training.policy,
    });
    if (!res) {
      onFlash(L('تعذّر بدء المنافسة حاليًا — تأكد من الاتصال.', 'Unable to start match right now.'), 'warn');
      return;
    }
    setArenaResult(res);
    onUpdateProfile((prev) => ({
      ...prev,
      practiceXp: prev.practiceXp + res.result.xpWon,
      coins: prev.coins + res.result.coinsWon,
      robotTraining: {
        ...prev.robotTraining,
        arenaRating: res.newRating,
        arenaWins: res.result.won ? prev.robotTraining.arenaWins + 1 : prev.robotTraining.arenaWins,
      },
    }));
    if (res.result.won) {
      soundEngine.playQuestComplete();
      onFlash(
        L(
          `فاز رافق على ${res.opponentName}! تصنيفك: ${res.newRating} (+${res.result.xpWon} خبرة)`,
          `Rafeq defeated ${res.opponentName}! Rating: ${res.newRating} (+${res.result.xpWon} XP)`,
        ),
      );
    } else {
      onFlash(
        L(
          `مواجهة قوية ضد ${res.opponentName} — طوّر الاستراتيجية وجرّب مجددًا!`,
          `Close tactical bout vs ${res.opponentName} — tune policy & retry!`,
        ),
        'warn',
      );
    }
    await loadArena();
  };

  return (
    <div className="space-y-4">
      {/* 1. Doctrine & Tactical Policy Training */}
      <div className="rounded-xl border border-cyan-400/35 bg-slate-900/65 p-3.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold text-cyan-200">
              {L('تدريب السلوك واستراتيجيات القرار المستقل', 'Behavior Doctrine & Autonomous Policy')}
            </div>
            <div className="text-[10px] font-mono-num text-slate-300">
              {L(
                `الذاكرة الميدانية: ${training.memoryScore} · تصنيف الساحة: ${training.arenaRating} · انتصارات: ${training.arenaWins}`,
                `Field Memory: ${training.memoryScore} · Arena Rating: ${training.arenaRating} · Wins: ${training.arenaWins}`,
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={publishing}
            onClick={() => void handlePublish()}
            className="cursor-pointer rounded-lg bg-cyan-400 px-3 py-1.5 text-[10px] font-extrabold text-slate-950 hover:bg-cyan-300 disabled:bg-slate-700 disabled:text-slate-400"
          >
            {publishing
              ? '...'
              : training.publishedAt
                ? L('تحديث نسختك بالساحة العالمية', 'Update Arena Bot')
                : L('نشر رافق في الساحة العالمية', 'Publish to Global Arena')}
          </button>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-4">
          {ROBOT_BEHAVIORS.map((beh) => {
            const active = training.behavior === beh.id;
            return (
              <button
                key={beh.id}
                type="button"
                onClick={() => handleSelectBehavior(beh.id)}
                className={`cursor-pointer rounded-lg border p-2 text-start transition ${
                  active
                    ? 'border-cyan-300 bg-cyan-950/45'
                    : 'border-slate-700/70 bg-slate-950/55 hover:border-slate-500'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-100">
                  <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: beh.colorHex }} />
                  {L(beh.nameAr, beh.nameEn)}
                </div>
                <p className="mt-1 text-[9px] leading-relaxed text-slate-300">{L(beh.descAr, beh.descEn)}</p>
              </button>
            );
          })}
        </div>

        {/* 3 Programmable Decision Rules */}
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {(
            [
              {
                key: 'obstacle' as const,
                titleAr: 'عند مواجهة عائق مجهول',
                titleEn: 'Unknown Obstacle',
                opts: POLICY_OPTIONS.obstacle,
              },
              {
                key: 'lowEnergy' as const,
                titleAr: 'عند انخفاض الطاقة',
                titleEn: 'Low Energy Reserve',
                opts: POLICY_OPTIONS.lowEnergy,
              },
              {
                key: 'behindRival' as const,
                titleAr: 'عند تأخر الروبوت عن المنافس',
                titleEn: 'Behind Rival',
                opts: POLICY_OPTIONS.behindRival,
              },
            ] as const
          ).map((rule) => (
            <div key={rule.key} className="rounded-lg border border-slate-700/60 bg-slate-950/55 p-2">
              <div className="mb-1.5 text-[10px] font-bold text-teal-300">{L(rule.titleAr, rule.titleEn)}</div>
              <div className="space-y-1">
                {rule.opts.map((opt) => {
                  const sel = training.policy[rule.key] === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handlePolicyChange(rule.key, opt.id as never)}
                      className={`w-full cursor-pointer rounded px-2 py-1 text-start text-[10px] font-semibold transition ${
                        sel
                          ? 'bg-teal-500 text-slate-950'
                          : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {L(opt.ar, opt.en)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Novel Autonomous Field Scenarios (NO trivia!) */}
      <div className="rounded-xl border border-violet-400/35 bg-slate-900/65 p-3.5">
        <div className="mb-2 flex items-center justify-between">
          <div className="text-xs font-extrabold text-violet-200">
            {L('اختبار مواقف جديدة لم يتدرّب عليها رافق', 'Unseen Novel Field Tests (Autonomous AI)')}
          </div>
          <span className="font-mono-num text-[10px] font-bold text-violet-300">
            {profile.solvedScenarios.length}/{NOVEL_SCENARIOS.length}
          </span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {NOVEL_SCENARIOS.slice(0, 4).map((scn) => {
            const solved = profile.solvedScenarios.includes(scn.id);
            return (
              <div
                key={scn.id}
                className={`rounded-lg border p-2.5 ${
                  solved ? 'border-emerald-400/45 bg-emerald-950/20' : 'border-slate-700/70 bg-slate-950/55'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-100">{L(scn.titleAr, scn.titleEn)}</span>
                  <span className="font-mono-num text-[9px] text-amber-300">
                    {solved ? L('مجتاز ✓', 'Solved ✓') : L(`هدف ${scn.difficulty + 18}`, `Target ${scn.difficulty + 18}`)}
                  </span>
                </div>
                <p className="mt-1 text-[10px] text-slate-300">{L(scn.situationAr, scn.situationEn)}</p>
                <button
                  type="button"
                  onClick={() => handleRunNovel(scn.id)}
                  className="mt-2 w-full cursor-pointer rounded bg-violet-500/25 py-1 text-[10px] font-bold text-violet-100 hover:bg-violet-500/40"
                >
                  {L('تشغيل قرار رافق المستقل', 'Run Autonomous Decision')}
                </button>
              </div>
            );
          })}
        </div>

        {simResult && (
          <div className="mt-3 rounded-lg border border-violet-400/45 bg-slate-950/75 p-3">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className={simResult.succeeded ? 'text-emerald-300' : 'text-amber-300'}>
                {simResult.succeeded
                  ? L('نجح التكيّف المستقل!', 'Autonomous Adaptation Passed!')
                  : L('تجربة تعليمية قريبة من الهدف', 'Learning Run Complete')}
              </span>
              <span className="font-mono-num text-slate-200">
                {simResult.totalScore}/{simResult.targetScore}
              </span>
            </div>
            <div className="mt-2 space-y-1.5">
              {simResult.steps.map((st) => (
                <div key={st.phase} className="rounded bg-slate-900/90 px-2.5 py-1.5 text-[10px]">
                  <div className="flex items-center justify-between font-bold text-cyan-200">
                    <span>{L(st.actionAr, st.actionEn)}</span>
                    <span className="font-mono-num text-emerald-300">+{st.score}</span>
                  </div>
                  <div className="text-slate-300">{L(st.reasonAr, st.reasonEn)}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 3. Global User-Trained Robot Arena (Server-Backed, 0% Trivia) */}
      <div className="rounded-xl border border-amber-400/35 bg-slate-900/65 p-3.5">
        <div className="mb-2 text-xs font-extrabold text-amber-200">
          {L('الساحة العالمية لمنافسات الروبوتات (استراتيجية 3 جولات — دون أسئلة تقليدية)', 'Global Robot Strategy Arena (3 Rounds, No Trivia)')}
        </div>
        {arenaLoading ? (
          <div className="py-3 text-center text-xs text-slate-400">
            {L('جاري تحميل الروبوتات العالمية...', 'Loading global arena bots...')}
          </div>
        ) : arenaBots.length === 0 ? (
          <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 text-xs text-slate-300">
            {L(
              'الساحة العالمية غير متاحة في الوضع المحلي — تدريب «رافق» وتجارب المواقف الجديدة أعلاه تعمل بالكامل دون إنترنت.',
              'Global Arena requires a live server connection — local Rafeq doctrine training & novel tests above work offline.',
            )}
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {arenaBots.map((bot) => {
              const beh = ROBOT_BEHAVIORS.find((b) => b.id === bot.behavior) ?? ROBOT_BEHAVIORS[0];
              return (
                <div key={bot.id} className="rounded-lg border border-slate-700/70 bg-slate-950/60 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-100">
                        {bot.robotName} <span className="text-[10px] text-slate-400">({bot.countryCode})</span>
                      </div>
                      <div className="text-[9px] text-slate-400">{bot.ownerName}</div>
                    </div>
                    <span
                      className="rounded px-1.5 py-0.5 text-[9px] font-bold text-slate-950"
                      style={{ backgroundColor: beh.colorHex }}
                    >
                      {L(beh.nameAr, beh.nameEn)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono-num text-slate-300">
                    <span>
                      {L(`ذ:${bot.int} · م:${bot.agi} · ت:${bot.coop}`, `I:${bot.int} · A:${bot.agi} · C:${bot.coop}`)}
                    </span>
                    <span className="text-amber-300">{bot.rating}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleChallengeBot(bot.id)}
                    className="mt-2 w-full cursor-pointer rounded bg-amber-400 py-1 text-[10px] font-extrabold text-slate-950 hover:bg-amber-300"
                  >
                    {L('بدء مواجهة الاستراتيجية', 'Start Tactical Bout')}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {arenaResult && (
          <div className="mt-3 rounded-lg border border-amber-400/50 bg-slate-950/80 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
              <span className={arenaResult.result.won ? 'text-emerald-300' : 'text-amber-300'}>
                {arenaResult.result.won
                  ? L(`انتصر رافق ضد ${arenaResult.opponentName}!`, `Victory vs ${arenaResult.opponentName}!`)
                  : L(`جولة متقاربة ضد ${arenaResult.opponentName}`, `Close match vs ${arenaResult.opponentName}`)}
              </span>
              <span className="font-mono-num text-slate-200">
                {arenaResult.result.myRoundsWon}-{arenaResult.result.rivalRoundsWon} · {arenaResult.newRating}
              </span>
            </div>
            <div className="mt-2 space-y-1.5">
              {arenaResult.result.rounds.map((r) => (
                <div key={r.round} className="flex flex-wrap items-center justify-between gap-2 rounded bg-slate-900/90 px-2.5 py-1.5 text-[10px]">
                  <span className="font-bold text-slate-100">{L(r.titleAr, r.titleEn)}</span>
                  <span className="text-slate-300">
                    {L(r.myMoveAr, r.myMoveEn)} vs {L(r.rivalMoveAr, r.rivalMoveEn)}
                  </span>
                  <span
                    className={`font-mono-num font-bold ${
                      r.winner === 'me' ? 'text-emerald-300' : r.winner === 'rival' ? 'text-rose-300' : 'text-slate-300'
                    }`}
                  >
                    {r.myScore} : {r.rivalScore}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

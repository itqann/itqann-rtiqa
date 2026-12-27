import { useEffect, useMemo, useRef, useState } from 'react';
import {
  getAllGrandAdventures,
  getGrandAdventureStageIndex,
  GrandAdventureProgressState,
  solveGrandAdventureStage,
} from '../core/grandAdventuresEngine';
import { onlineClient } from '../core/onlineClient';
import { getAllWorldRegions, getWorldRegionById } from '../core/worldRegionsEngine';

interface GrandAdventuresModalProps {
  arabic: boolean;
  playerX: number;
  playerZ: number;
  canFastTravel: boolean;
  progress: GrandAdventureProgressState;
  calibratedRigIds?: readonly string[];
  rareTools?: readonly string[];
  seed: number;
  onProgressChange: (
    next: GrandAdventureProgressState,
    reward: { xpEarned: number; coinsEarned: number; gemsEarned: number; badgeId?: string; rareToolId?: string; message: string },
  ) => void;
  onFastTravelToStage: (x: number, z: number, label: string) => void;
  onClose: () => void;
}

export function GrandAdventuresModal({
  arabic,
  playerX,
  playerZ,
  canFastTravel,
  progress,
  calibratedRigIds = [],
  rareTools = [],
  seed,
  onProgressChange,
  onFastTravelToStage,
  onClose,
}: GrandAdventuresModalProps) {
  const L = (ar: string, en: string) => (arabic ? ar : en);
  const adventures = useMemo(() => getAllGrandAdventures(), []);
  const regions = useMemo(() => getAllWorldRegions(), []);
  const [selectedAdvId, setSelectedAdvId] = useState<string>(adventures[0]?.id ?? '');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [tab, setTab] = useState<'expeditions' | 'regions'>('expeditions');
  const [submitting, setSubmitting] = useState(false);

  const activeAdv = adventures.find((a) => a.id === selectedAdvId) ?? adventures[0];
  const stages = useMemo(() => (activeAdv ? activeAdv.buildStages(seed) : []), [activeAdv, seed]);
  const rawIdx = activeAdv ? getGrandAdventureStageIndex(activeAdv.id, progress, seed) : 0;
  const activeStageIdx = Math.min(rawIdx, Math.max(0, stages.length - 1));
  const activeStage = stages[activeStageIdx];
  const isAdvDone = activeAdv ? progress.completedAdventureIds.includes(activeAdv.id) : false;

  const signedChallengeRef = useRef<{
    key: string;
    challenge: NonNullable<Awaited<ReturnType<typeof onlineClient.requestLearningChallenge>>['challenge']>;
  } | null>(null);

  useEffect(() => {
    if (!activeAdv || isAdvDone || !onlineClient.getAccount()) {
      signedChallengeRef.current = null;
      return;
    }
    const chKey = `${activeAdv.id}:${activeStageIdx}:${seed}`;
    let cancelled = false;
    onlineClient
      .requestLearningChallenge({
        kind: 'grand_stage',
        targetId: activeAdv.id,
        stageIndex: activeStageIdx,
        seed,
      })
      .then((res) => {
        if (!cancelled && res.ok && res.challenge) {
          signedChallengeRef.current = { key: chKey, challenge: res.challenge };
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeAdv, activeStageIdx, isAdvDone, seed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleChooseAnswer = async (choiceId: string) => {
    if (!activeAdv || !activeStage || submitting) return;
    const res = solveGrandAdventureStage(activeAdv.id, activeStageIdx, choiceId, seed, progress, {
      calibratedRigIds,
      enforceRigCheck: Boolean(activeStage.requiredRigId),
    });
    if (!res.ok) {
      setFeedback({
        ok: false,
        text: L(res.secretAr, res.secretEn),
      });
      return;
    }

    if (!res.alreadyDone) {
      let verifiedXpGain = res.xpEarned;
      let verifiedCoinsGain = res.coinsEarned;
      let verifiedGemsGain = res.gemsEarned;
      let unlockedRareTool = res.rareToolId;
      let verifiedText = L(res.secretAr, res.secretEn);

      if (onlineClient.getAccount()) {
        setSubmitting(true);
        try {
          const chKey = `${activeAdv.id}:${activeStageIdx}:${seed}`;
          let ch = signedChallengeRef.current?.key === chKey ? signedChallengeRef.current.challenge : null;
          if (!ch) {
            const req = await onlineClient.requestLearningChallenge({
              kind: 'grand_stage',
              targetId: activeAdv.id,
              stageIndex: activeStageIdx,
              seed,
            });
            ch = req.ok && req.challenge ? req.challenge : null;
          }
          if (!ch) {
            setFeedback({
              ok: false,
              text: L('تعذر الحصول على تحدي التحقق من الخادم — حاول مجددًا.', 'Failed to request signed challenge from server — retry.'),
            });
            return;
          }
          const waitMs = Math.max(0, 560 - (Date.now() - ch.issuedAt));
          if (waitMs > 0) {
            await new Promise((resolve) => window.setTimeout(resolve, waitMs));
          }
          const vRes = await onlineClient.submitLearningVerification({
            challenge: ch,
            answer: choiceId,
            strictRig: true,
          });
          if (!vRes.ok || !vRes.verified || !vRes.rewards) {
            setFeedback({
              ok: false,
              text: L(
                vRes.feedbackAr || 'تعذر توثيق المرحلة من الخادم — تأكد من معايرة الجهاز المطلوب.',
                vRes.feedbackEn || 'Server verification rejected — ensure required 3D rig is calibrated.',
              ),
            });
            return;
          }
          verifiedXpGain = vRes.rewards.xp;
          verifiedCoinsGain = vRes.rewards.coins;
          verifiedGemsGain = vRes.rewards.gems;
          unlockedRareTool = vRes.rewards.rareToolId ?? unlockedRareTool;
          signedChallengeRef.current = null;
          verifiedText = `${verifiedText} ${L('(مُوثّق بالخادم ✓)', '(Server Verified ✓)')}`;
        } catch {
          setFeedback({
            ok: false,
            text: L('خطأ في الاتصال أثناء توثيق المرحلة من الخادم.', 'Network error while verifying expedition stage.'),
          });
          return;
        } finally {
          setSubmitting(false);
        }
      }

      setFeedback({ ok: true, text: verifiedText });
      onProgressChange(res.nextProgress, {
        xpEarned: verifiedXpGain,
        coinsEarned: verifiedCoinsGain,
        gemsEarned: verifiedGemsGain,
        badgeId: res.completedAdventure ? activeAdv.rareBadgeId : undefined,
        rareToolId: unlockedRareTool,
        message: L(
          res.completedAdventure
            ? `أتممت ${activeAdv.titleAr}! (+${verifiedXpGain} XP)`
            : `${activeStage.titleAr}: +${verifiedXpGain} XP`,
          res.completedAdventure
            ? `Completed ${activeAdv.titleEn}! (+${verifiedXpGain} XP)`
            : `${activeStage.titleEn}: +${verifiedXpGain} XP`,
        ),
      });
    } else {
      setFeedback({ ok: true, text: L(res.secretAr, res.secretEn) });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040c10]/85 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={L('الملاحم العلمية الكبرى ومناطق العالم', 'Grand Scientific Expeditions & World Regions')}
    >
      <div
        dir={arabic ? 'rtl' : 'ltr'}
        className="flex max-h-[90vh] w-full max-w-[820px] flex-col overflow-hidden rounded-xl border border-teal-400/35 bg-[#0b1920] text-slate-100 shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/70 bg-[#081318] px-4 py-3">
          <div>
            <h2 className="text-base font-extrabold text-amber-300 sm:text-lg">
              {L('الملاحم العلمية الكبرى والعالم المفتوح', 'Grand Expeditions & 8-Region Atlas')}
            </h2>
            <p className="text-[11px] text-slate-300">
              {L(
                `المكتمل: ${progress.completedAdventureIds.length}/${adventures.length} ملاحم · أسرار مكتشفة: ${progress.discoveredSecrets.length} · أدوات نادرة: ${rareTools.length} · المختبر الكمي: ${progress.unlockedHiddenLabs.includes('secret-vault-lab') ? 'مفتوح 🔓' : 'مقفل 🔒'}`,
                `Completed: ${progress.completedAdventureIds.length}/${adventures.length} Expeditions · Secrets: ${progress.discoveredSecrets.length} · Rare Tools: ${rareTools.length} · Quantum Vault: ${progress.unlockedHiddenLabs.includes('secret-vault-lab') ? 'Unlocked 🔓' : 'Locked 🔒'}`,
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('expeditions')}
              className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold ${
                tab === 'expeditions'
                  ? 'border-amber-300 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {L('الملاحم المترابطة', 'Linked Quests')}
            </button>
            <button
              type="button"
              onClick={() => setTab('regions')}
              className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold ${
                tab === 'regions'
                  ? 'border-teal-300 bg-teal-500/20 text-teal-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {L('مناطق العالم (8)', 'World Regions (8)')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-100 hover:bg-slate-700"
            >
              {L('إغلاق', 'Close')}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'expeditions' && activeAdv && (
            <div className="grid gap-4 md:grid-cols-[240px_1fr]">
              {/* Expedition Selector List */}
              <div className="flex flex-col gap-2">
                {adventures.map((adv) => {
                  const done = progress.completedAdventureIds.includes(adv.id);
                  const selected = adv.id === activeAdv.id;
                  return (
                    <button
                      key={adv.id}
                      type="button"
                      onClick={() => {
                        setSelectedAdvId(adv.id);
                        setFeedback(null);
                      }}
                      className={`cursor-pointer rounded-lg border p-3 text-start transition ${
                        selected
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-slate-700/70 bg-slate-900/75 hover:bg-slate-800/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase text-teal-300">
                          {adv.rarity === 'legendary'
                            ? L('أسطوري', 'LEGENDARY')
                            : L('ملحمي', 'EPIC')}
                        </span>
                        {done && (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                            {L('مكتمل ✓', 'Done ✓')}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs font-extrabold text-slate-100">
                        {L(adv.titleAr, adv.titleEn)}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-mono-num text-amber-300">
                        <span dir="ltr">+{adv.rewardXp} XP</span>
                        <span>·</span>
                        <span dir="ltr">+{adv.rewardCoins} 💰</span>
                        <span>·</span>
                        <span dir="ltr">+{adv.rewardGems} 💎</span>
                        {adv.rareToolId && (
                          <span className="font-sans text-teal-200">
                            · 🛠{' '}
                            {(() => {
                              const labels: Record<string, [string, string]> = {
                                'tool-quantum-prism': ['منشور النور الكمي', 'Quantum Prism'],
                                'tool-eco-hydro-kit': ['عدّة النهر الحيوي', 'Eco-Hydro Kit'],
                                'tool-sabaean-astrolabe': ['أسطرلاب سبأ', 'Sabaean Astrolabe'],
                                'tool-scholar-abacus': ['معداد العلماء', 'Scholar Abacus'],
                                'tool-servo-pulse-core': ['نواة الروبوت الدقيقة', 'Servo Pulse Core'],
                              };
                              const entry = labels[adv.rareToolId];
                              return entry ? L(entry[0], entry[1]) : adv.rareToolId;
                            })()}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Stage Reasoning & Waypoint Panel */}
              <div className="flex flex-col gap-3 rounded-xl border border-slate-700/70 bg-[#081318] p-4">
                <div>
                  <div className="text-xs font-bold text-teal-300">
                    {L(activeAdv.rareTitleAr, activeAdv.rareTitleEn)}
                  </div>
                  <h3 className="mt-0.5 text-base font-extrabold text-slate-50">
                    {L(activeAdv.titleAr, activeAdv.titleEn)}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    {L(activeAdv.summaryAr, activeAdv.summaryEn)}
                  </p>
                </div>

                {/* Stage Step Progress Strip */}
                <div className="grid grid-cols-3 gap-2">
                  {stages.map((st, idx) => {
                    const stDone = progress.completedStageKeys.includes(`${activeAdv.id}:${idx}`);
                    const isCurrent = idx === activeStageIdx && !isAdvDone;
                    return (
                      <div
                        key={st.stageIndex}
                        className={`rounded-lg border px-2.5 py-2 text-[10px] font-bold ${
                          stDone
                            ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                            : isCurrent
                              ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                              : 'border-slate-700/70 bg-slate-900/60 text-slate-400'
                        }`}
                      >
                        {stDone ? '✓ ' : isCurrent ? '▶ ' : '🔒 '}
                        {L(st.titleAr, st.titleEn)}
                      </div>
                    );
                  })}
                </div>

                {activeStage && !isAdvDone ? (
                  <div className="rounded-lg border border-teal-400/35 bg-[#0d1e26] p-3.5">
                    {(() => {
                      const reg = getWorldRegionById(activeStage.regionId);
                      const dist = Math.round(
                        Math.hypot(playerX - activeStage.waypointX, playerZ - activeStage.waypointZ),
                      );
                      const rigCalibrated = activeStage.requiredRigId
                        ? calibratedRigIds.includes(activeStage.requiredRigId)
                        : false;
                      return (
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sky-300">
                              {reg ? L(reg.nameAr, reg.nameEn) : ''} · 📍 {dist}m
                            </span>
                            {activeStage.requiredRigId && (
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  rigCalibrated
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-amber-500/20 text-amber-200'
                                }`}
                              >
                                {rigCalibrated
                                  ? L('الجهاز التفاعلي معاير ✓', '3D Workbench Calibrated ✓')
                                  : L('جهاز 3D متاح في الموقع', '3D Workbench at Waypoint')}
                              </span>
                            )}
                          </div>
                          {canFastTravel && (
                            <button
                              type="button"
                              onClick={() =>
                                onFastTravelToStage(
                                  activeStage.waypointX,
                                  activeStage.waypointZ,
                                  L(activeStage.titleAr, activeStage.titleEn),
                                )
                              }
                              className="cursor-pointer rounded border border-teal-300/60 bg-teal-500/20 px-2.5 py-1 text-[10px] font-extrabold text-teal-100 hover:bg-teal-500/35"
                            >
                              {L('انتقال سريع للموقع ⇄', 'Fast Travel to Waypoint ⇄')}
                            </button>
                          )}
                        </div>
                      );
                    })()}
                    <div className="text-xs font-bold text-amber-200">
                      {L(activeStage.clueAr, activeStage.clueEn)}
                    </div>
                    <p className="mt-2 rounded bg-slate-950/60 p-2.5 text-sm font-bold text-slate-50">
                      {L(activeStage.challengePromptAr, activeStage.challengePromptEn)}
                    </p>
                    <div className="mt-3 flex flex-col gap-2">
                      {activeStage.choices.map((ch) => (
                        <button
                          key={ch.id}
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleChooseAnswer(ch.id)}
                          className="cursor-pointer rounded-lg border border-slate-600/80 bg-slate-900 px-3 py-2 text-start text-xs font-bold text-slate-100 transition hover:border-amber-300 hover:bg-slate-800 disabled:opacity-60"
                        >
                          {L(ch.labelAr, ch.labelEn)}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-emerald-400/50 bg-emerald-500/15 p-4 text-center">
                    <div className="text-sm font-extrabold text-emerald-200">
                      {L('تم إكمال هذه الملحمة بنجاح!', 'Expedition Mastered!')}
                    </div>
                    <p className="mt-1 text-xs text-slate-200">
                      {L(
                        `نلت اللقب النادر: ${activeAdv.rareTitleAr}${activeAdv.rareToolId ? ` · الأداة النادرة: ${activeAdv.rareToolId}` : ''}`,
                        `Earned Rare Seal: ${activeAdv.rareTitleEn}${activeAdv.rareToolId ? ` · Rare Tool: ${activeAdv.rareToolId}` : ''}`,
                      )}
                    </p>
                  </div>
                )}

                {feedback && (
                  <div
                    className={`rounded-lg border px-3 py-2 text-xs font-bold ${
                      feedback.ok
                        ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                        : 'border-rose-400/60 bg-rose-500/15 text-rose-200'
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'regions' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {regions.map((r) => {
                const dist = Math.round(Math.hypot(playerX - r.centerX, playerZ - r.centerZ));
                return (
                  <div
                    key={r.id}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-slate-700/70 bg-[#081318] p-3.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold" style={{ color: r.accentHex }}>
                          {L(r.nameAr, r.nameEn)}
                        </span>
                        <span className="font-mono-num text-[10px] text-slate-400">📍 {dist}m</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                        {L(r.subtitleAr, r.subtitleEn)}
                      </p>
                      <div className="mt-1.5 text-[10px] text-teal-300">
                        🚆 {L(r.transportHubAr, r.transportHubEn)}
                      </div>
                    </div>
                    {canFastTravel && (
                      <button
                        type="button"
                        onClick={() => onFastTravelToStage(r.centerX, r.centerZ, L(r.nameAr, r.nameEn))}
                        className="cursor-pointer self-start rounded border border-teal-400/50 bg-teal-500/15 px-2.5 py-1 text-[10px] font-bold text-teal-200 hover:bg-teal-500/30"
                      >
                        {L('انتقال سريع ⇄', 'Fast Travel ⇄')}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

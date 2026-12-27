import { useEffect, useMemo, useRef, useState } from 'react';
import {
  computeDomainMastery,
  getKnowledgeDomains,
  getKnowledgeNodeById,
  getNodeAvailability,
  getNodesForDomain,
  getOverallKnowledgeTreeStats,
  KnowledgeDomainId,
  KnowledgeNodeDef,
} from '../core/knowledgeTreeEngine';
import { getAbilityTierUpgrade } from '../core/combatEnvironmentAndSynergy';
import { onlineClient } from '../core/onlineClient';
import { PlayerProfile } from '../core/profileStore';

interface KnowledgeTreePanelProps {
  profile: PlayerProfile;
  arabic: boolean;
  initialDomain?: KnowledgeDomainId;
  recommendedNodeId?: string | null;
  onCompleteNode: (nodeId: string, accuracy: number) => void;
  onCloseHintDomain?: () => void;
}

export function KnowledgeTreePanel({
  profile,
  arabic,
  initialDomain = 'physics',
  recommendedNodeId = null,
  onCompleteNode,
}: KnowledgeTreePanelProps) {
  const L = (ar: string, en: string) => (arabic ? ar : en);
  const domains = useMemo(() => getKnowledgeDomains(), []);
  const [selectedDomain, setSelectedDomain] = useState<KnowledgeDomainId>(initialDomain);

  const domainNodes = useMemo(() => getNodesForDomain(selectedDomain), [selectedDomain]);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(() => {
    if (recommendedNodeId && getKnowledgeNodeById(recommendedNodeId)?.domainId === initialDomain) {
      return recommendedNodeId;
    }
    return domainNodes[0]?.id ?? '';
  });
  const [chosenOpt, setChosenOpt] = useState<string | null>(null);
  const [showRafeqHint, setShowRafeqHint] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const signedNodeChallengeRef = useRef<{
    nodeId: string;
    challenge: NonNullable<Awaited<ReturnType<typeof onlineClient.requestLearningChallenge>>['challenge']>;
  } | null>(null);

  const activeDomain = domains.find((d) => d.id === selectedDomain) ?? domains[0];
  const domainMastery = computeDomainMastery(selectedDomain, profile.knowledgeNodes);
  const overall = getOverallKnowledgeTreeStats(profile.knowledgeNodes);
  const tierUpgrade = getAbilityTierUpgrade(activeDomain.combatDiscipline, profile.knowledgeNodes);

  const activeNode: KnowledgeNodeDef =
    domainNodes.find((n) => n.id === selectedNodeId) ?? domainNodes[0];
  const activeAvail = activeNode ? getNodeAvailability(activeNode.id, profile.knowledgeNodes) : 'locked';

  useEffect(() => {
    if (!activeNode || activeAvail === 'locked' || !onlineClient.getAccount()) {
      signedNodeChallengeRef.current = null;
      return;
    }
    let cancelled = false;
    onlineClient
      .requestLearningChallenge({
        kind: 'knowledge_node',
        targetId: activeNode.id,
      })
      .then((res) => {
        if (!cancelled && res.ok && res.challenge) {
          signedNodeChallengeRef.current = { nodeId: activeNode.id, challenge: res.challenge };
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeNode?.id, activeAvail]);

  const selectDomain = (domId: KnowledgeDomainId) => {
    const nextNodes = getNodesForDomain(domId);
    setSelectedDomain(domId);
    setSelectedNodeId(nextNodes[0]?.id ?? '');
    setChosenOpt(null);
    setShowRafeqHint(false);
    setFeedback(null);
  };

  const selectNode = (nodeId: string) => {
    setSelectedNodeId(nodeId);
    setChosenOpt(null);
    setShowRafeqHint(false);
    setFeedback(null);
  };

  const speakNodeCue = (node: KnowledgeNodeDef) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setFeedback({
        ok: false,
        msg: L('التشغيل الصوتي غير متوفر في هذا المتصفح.', 'Voice playback is unavailable in this browser.'),
      });
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const text = `${arabic ? node.titleAr : node.titleEn}. ${arabic ? node.audioCueAr : node.audioCueEn}`;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = arabic ? 'ar-SA' : 'en-US';
      utter.rate = profile.learnerTier === 'kids' ? 0.85 : 0.96;
      utter.onend = () => setSpeakingId(null);
      utter.onerror = () => setSpeakingId(null);
      setSpeakingId(node.id);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeakingId(null);
    }
  };

  const submitAnswer = async () => {
    if (!activeNode || !chosenOpt || verifying) return;
    if (activeAvail === 'locked') {
      setFeedback({
        ok: false,
        msg: L('أكمل الوحدة السابقة أولًا لفتح هذا المفهوم.', 'Complete the prerequisite unit first to unlock this node.'),
      });
      return;
    }
    const isCorrect = chosenOpt === activeNode.challenge.correctId;
    if (!isCorrect) {
      setShowRafeqHint(true);
      setFeedback({
        ok: false,
        msg: L(
          'إجابة غير دقيقة — اقرأ تلميح «رافق» الإرشادي وجرّب التفكير بالخطوات.',
          'Not quite right — review Rafeq’s guidance hint and try reasoning it out.',
        ),
      });
      return;
    }

    let serverVerified = false;
    if (onlineClient.getAccount()) {
      setVerifying(true);
      try {
        let ch =
          signedNodeChallengeRef.current?.nodeId === activeNode.id
            ? signedNodeChallengeRef.current.challenge
            : null;
        if (!ch) {
          const req = await onlineClient.requestLearningChallenge({
            kind: 'knowledge_node',
            targetId: activeNode.id,
          });
          ch = req.ok && req.challenge ? req.challenge : null;
        }
        if (!ch) {
          setFeedback({
            ok: false,
            msg: L('تعذر بدء تحدي التحقق من الخادم — حاول مجددًا.', 'Could not obtain a signed verification challenge — try again.'),
          });
          return;
        }
        const waitMs = Math.max(0, 560 - (Date.now() - ch.issuedAt));
        if (waitMs > 0) {
          await new Promise((resolve) => window.setTimeout(resolve, waitMs));
        }
        const vRes = await onlineClient.submitLearningVerification({
          challenge: ch,
          answer: chosenOpt,
        });
        signedNodeChallengeRef.current = null;
        if (!vRes.ok || !vRes.verified) {
          const errFallbackAr =
            vRes.error === 'learning_wrong_cooldown'
              ? 'تم إيقاف التحقق مؤقتًا بعد عدة محاولات خاطئة — انتظر قليلًا.'
              : vRes.error === 'submitted_too_fast'
                ? 'تم إرسال الإجابة بسرعة كبيرة — أعد المحاولة بتأنٍ.'
                : 'تعذر توثيق الإجابة من الخادم.';
          const errFallbackEn =
            vRes.error === 'learning_wrong_cooldown'
              ? 'Verification temporarily paused after repeated wrong attempts — please wait.'
              : vRes.error === 'submitted_too_fast'
                ? 'Submitted too quickly — please review carefully and retry.'
                : 'Server verification rejected this answer.';
          setFeedback({
            ok: false,
            msg: L(vRes.feedbackAr || errFallbackAr, vRes.feedbackEn || errFallbackEn),
          });
          return;
        }
        serverVerified = true;
      } catch {
        setFeedback({
          ok: false,
          msg: L('تعذر الاتصال بالخادم لتوثيق الإتقان — تحقق من الاتصال.', 'Network error while verifying mastery with server.'),
        });
        return;
      } finally {
        setVerifying(false);
      }
    }

    const accuracy = showRafeqHint ? 0.85 : 1.0;
    onCompleteNode(activeNode.id, accuracy);
    setFeedback({
      ok: true,
      msg: L(
        `أحسنت! أُتقنت وحدة «${activeNode.titleAr}»${serverVerified ? ' (مُوثّق بالخادم ✓)' : ''} وتقدّم مسار التخصص.`,
        `Great solve! "${activeNode.titleEn}" mastered${serverVerified ? ' (Server Verified ✓)' : ''} — specialization advanced.`,
      ),
    });
  };

  return (
    <div className="space-y-3.5" data-testid="knowledge-tree-panel">
      {/* Global Knowledge Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-400/30 bg-[#09171e] px-3.5 py-2.5 text-xs">
        <div>
          <span className="font-extrabold text-teal-200">
            {L('شجرة المعرفة العالمية المستقلة', 'Global Knowledge Tree')}
          </span>
          <span className="mx-2 text-slate-500">·</span>
          <span className="font-mono-num text-slate-200">
            {L(
              `وحدات متقنة ${overall.completedNodes}/${overall.totalNodes} · مجالات مكتملة ${overall.masteredDomains}/${overall.totalDomains}`,
              `Nodes ${overall.completedNodes}/${overall.totalNodes} · Mastered Domains ${overall.masteredDomains}/${overall.totalDomains}`,
            )}
          </span>
        </div>
        <div className="font-mono-num text-[11px] text-amber-300">
          {L(tierUpgrade.labelAr, tierUpgrade.labelEn)}
        </div>
      </div>

      {/* 10 Independent Domains Selector */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
        {domains.map((dom) => {
          const m = computeDomainMastery(dom.id, profile.knowledgeNodes);
          const isSelected = dom.id === selectedDomain;
          return (
            <button
              key={dom.id}
              type="button"
              data-domain-btn={dom.id}
              onClick={() => selectDomain(dom.id)}
              className={`flex cursor-pointer flex-col items-start rounded-lg border px-2.5 py-2 text-start transition ${
                isSelected
                  ? 'border-teal-300 bg-teal-500/20 text-slate-50'
                  : 'border-slate-700/70 bg-slate-900/70 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <div className="flex w-full items-center justify-between text-[11px] font-bold">
                <span>
                  {dom.icon} {L(dom.nameAr, dom.nameEn)}
                </span>
              </div>
              <div className="mt-1 flex w-full items-center justify-between font-mono-num text-[10px]">
                <span className={m.mastered ? 'text-emerald-300' : 'text-slate-400'}>
                  {m.completedNodes}/{m.totalNodes}
                </span>
                <span style={{ color: dom.colorHex }}>{m.percent}%</span>
              </div>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full transition-all"
                  style={{ width: `${m.percent}%`, backgroundColor: dom.colorHex }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Domain Progression Graph + Selected Unit Lab */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        {/* Prerequisite Tree Chain (Left 5 cols) */}
        <div className="space-y-2 rounded-xl border border-slate-700/70 bg-[#09151b] p-3 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold" style={{ color: activeDomain.colorHex }}>
              {activeDomain.icon} {L(activeDomain.nameAr, activeDomain.nameEn)}
            </h3>
            <span className="font-mono-num text-[11px] font-bold text-slate-200">
              {domainMastery.mastered
                ? L('متقن بالكامل ✓', 'Fully Mastered ✓')
                : L(
                    `${domainMastery.percent}% (قيد التدرّج)`,
                    `${domainMastery.percent}% (In Progress)`,
                  )}
            </span>
          </div>
          <p className="text-[11px] text-slate-300">
            {L(activeDomain.descriptionAr, activeDomain.descriptionEn)}
          </p>

          <div className="space-y-1.5 pt-1">
            {domainNodes.map((n) => {
              const avail = getNodeAvailability(n.id, profile.knowledgeNodes);
              const active = n.id === activeNode?.id;
              return (
                <button
                  key={n.id}
                  type="button"
                  data-node-btn={n.id}
                  onClick={() => selectNode(n.id)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-start text-xs transition ${
                    active
                      ? 'border-sky-300 bg-sky-500/20 text-slate-50'
                      : avail === 'completed'
                        ? 'border-emerald-500/45 bg-emerald-950/30 text-emerald-100 hover:bg-emerald-950/50'
                        : avail === 'available'
                          ? 'border-slate-700 bg-slate-900/80 text-slate-100 hover:bg-slate-800'
                          : 'border-slate-800 bg-slate-950/70 text-slate-400'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-600/70 bg-slate-950 text-xs font-bold">
                      {n.visualSymbol}
                    </span>
                    <div>
                      <div className="font-bold">
                        {L(`الوحدة ${n.unitNumber}: ${n.titleAr}`, `Unit ${n.unitNumber}: ${n.titleEn}`)}
                      </div>
                      <div className="text-[10px] text-amber-300/90">
                        {L(n.combatUnlockAr, n.combatUnlockEn)}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono-num text-[10px] font-bold">
                    {avail === 'completed'
                      ? L('متقن ✓', 'Done ✓')
                      : avail === 'available'
                        ? L('متاح', 'Open')
                        : L('مغلق 🔒', 'Locked 🔒')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Node Learning, Voice Cue & Practical Check (Right 7 cols) */}
        {activeNode && (
          <div className="flex flex-col justify-between space-y-3 rounded-xl border border-sky-400/30 bg-[#0d222e] p-4 lg:col-span-7">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg border border-sky-300/40 bg-slate-950 px-2.5 py-1 text-base font-extrabold text-sky-200">
                    {activeNode.visualSymbol}
                  </span>
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-50">
                      {L(activeNode.titleAr, activeNode.titleEn)}
                    </h4>
                    <div className="text-[11px] text-teal-300">
                      {L(activeNode.combatUnlockAr, activeNode.combatUnlockEn)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => speakNodeCue(activeNode)}
                  className="cursor-pointer rounded-lg border border-amber-300/50 bg-amber-500/20 px-3 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30"
                >
                  {speakingId === activeNode.id
                    ? L('🔊 جارٍ النطق...', '🔊 Speaking...')
                    : L('🔊 استمع بالصوت (للجميع)', '🔊 Audio Guide')}
                </button>
              </div>

              <div className="rounded-lg border border-slate-700/70 bg-slate-950/65 p-2.5 text-xs text-slate-200">
                <div>{L(activeNode.explainAr, activeNode.explainEn)}</div>
                <div className="mt-1.5 text-[11px] text-sky-300">
                  <strong>{L('التطبيق العملي: ', 'Hands-on Experiment: ')}</strong>
                  {L(activeNode.experimentAr, activeNode.experimentEn)}
                </div>
              </div>

              {activeAvail === 'locked' ? (
                <div className="rounded-lg border border-amber-400/40 bg-amber-950/35 p-3 text-xs font-semibold text-amber-200">
                  {L(
                    `هذه الوحدة مغلقة حاليًا — أتقن «${getKnowledgeNodeById(activeNode.prerequisites[0])?.titleAr ?? ''}» أولًا لفتحها.`,
                    `Locked — master "${getKnowledgeNodeById(activeNode.prerequisites[0])?.titleEn ?? ''}" first to unlock.`,
                  )}
                </div>
              ) : (
                <div className="space-y-2 rounded-lg border border-teal-400/30 bg-[#08171f] p-3">
                  <div className="text-xs font-extrabold text-slate-100">
                    {L(activeNode.challenge.promptAr, activeNode.challenge.promptEn)}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                    {activeNode.challenge.options.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-opt-btn={opt.id}
                        onClick={() => {
                          setChosenOpt(opt.id);
                          setFeedback(null);
                        }}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-start text-xs font-bold transition ${
                          chosenOpt === opt.id
                            ? 'border-teal-300 bg-teal-500/25 text-white'
                            : 'border-slate-700 bg-slate-900/80 text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <span className="rounded bg-slate-950 px-1.5 py-0.5 text-xs">
                          {opt.visualSymbol}
                        </span>
                        <span>{L(opt.ar, opt.en)}</span>
                      </button>
                    ))}
                  </div>

                  {showRafeqHint && (
                    <div className="rounded border border-sky-400/40 bg-sky-950/40 px-3 py-2 text-[11px] text-sky-100">
                      <strong>{L('توجيه «رافق» (دون إعطاء الحل): ', 'Rafeq Hint (No Auto-Solve): ')}</strong>
                      {L(activeNode.challenge.hintAr, activeNode.challenge.hintEn)}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowRafeqHint((h) => !h)}
                      className="cursor-pointer rounded border border-sky-400/45 px-3 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-950/60"
                    >
                      {L('اطلب تلميح «رافق»', 'Ask Rafeq Hint')}
                    </button>
                    <button
                      type="button"
                      disabled={!chosenOpt || verifying}
                      data-verify-node="true"
                      onClick={submitAnswer}
                      className="cursor-pointer rounded-lg bg-teal-500 px-4 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-teal-400 disabled:opacity-45"
                    >
                      {verifying
                        ? L('جارٍ التحقق...', 'Verifying...')
                        : activeAvail === 'completed'
                          ? L('مراجعة وتثبيت الفهم', 'Re-verify Mastery')
                          : L('تحقّق وافتح المفهوم', 'Verify & Unlock Node')}
                    </button>
                  </div>
                </div>
              )}

              {feedback && (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs font-bold ${
                    feedback.ok
                      ? 'border-emerald-400/50 bg-emerald-950/40 text-emerald-200'
                      : 'border-rose-400/50 bg-rose-950/40 text-rose-200'
                  }`}
                >
                  {feedback.msg}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

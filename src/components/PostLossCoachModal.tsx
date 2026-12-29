import { getKnowledgeDomain, getKnowledgeNodeById } from '../core/knowledgeTreeEngine';
import { getWeakestDomainSummary, LossDiagnosisReport } from '../core/dynamicAdventuresAndTutor';
import { PlayerProfile } from '../core/profileStore';
import { DISCIPLINE_META } from '../core/scientificCombatEngine';

interface PostLossCoachModalProps {
  report: LossDiagnosisReport;
  profile: PlayerProfile;
  arabic: boolean;
  onPracticeInTree: (domainId: LossDiagnosisReport['recommendedDomainId'], nodeId: string) => void;
  onRematch: () => void;
  onClose: () => void;
}

export function PostLossCoachModal({
  report,
  profile,
  arabic,
  onPracticeInTree,
  onRematch,
  onClose,
}: PostLossCoachModalProps) {
  const L = (ar: string, en: string) => (arabic ? ar : en);
  const weakSummary = getWeakestDomainSummary(profile.weaknessStats, profile.knowledgeNodes);
  const recDomain = getKnowledgeDomain(report.recommendedDomainId);
  const recNode = getKnowledgeNodeById(report.recommendedNodeId);
  const weakestDomMeta = getKnowledgeDomain(weakSummary.domainId);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060f14]/88 p-3 sm:p-5">
      <div
        dir={arabic ? 'rtl' : 'ltr'}
        data-testid="post-loss-coach-modal"
        className="w-full max-w-[560px] rounded-xl border border-amber-400/45 bg-[#0c1d25] p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-700/70 pb-3">
          <div>
            <div className="text-[11px] font-bold text-amber-300">
              {L('المعلم الذكي «رافق» — تشخيص الضعف', 'Smart Tutor Rafeq — Performance Coach')}
            </div>
            <h2 className="mt-0.5 text-base font-extrabold text-slate-50 sm:text-lg">
              {L(report.headlineAr, report.headlineEn)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded bg-slate-800 px-3 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            {L('إغلاق', 'Close')}
          </button>
        </div>

        <div className="mt-3.5 space-y-3 text-xs">
          {/* Match Strengths (Victory & Defeat) */}
          {(arabic ? report.strengthsAr : report.strengthsEn)?.length ? (
            <div className="rounded-lg border border-emerald-400/35 bg-emerald-950/30 p-3">
              <div className="mb-1.5 font-extrabold text-emerald-200">
                {L('نقاط القوة في أدائك', 'Key Strengths')}
              </div>
              <ul className="space-y-1 text-emerald-100">
                {(arabic ? report.strengthsAr : report.strengthsEn)!.map((s, i) => (
                  <li key={i}>✓ {s}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* Diagnostic Reasons */}
          <div className="rounded-lg border border-rose-400/35 bg-rose-950/30 p-3">
            <div className="mb-1.5 font-extrabold text-rose-200">
              {L('نقاط التحسين والملاحظات التكتيكية', 'Areas to Improve & Mistakes')}
            </div>
            <ul className="space-y-1 text-rose-100">
              {(arabic ? report.reasonsAr : report.reasonsEn).map((r, i) => (
                <li key={i}>• {r}</li>
              ))}
            </ul>
          </div>

          {/* Non-spoiling Guided Learning Recommendation */}
          <div className="rounded-lg border border-sky-400/35 bg-sky-950/35 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-extrabold text-sky-200">
                {L(
                  `المفهوم المقترح في شجرة «${recDomain.nameAr}»: ${recNode?.titleAr ?? ''}`,
                  `Recommended in ${recDomain.nameEn}: ${recNode?.titleEn ?? ''}`,
                )}
              </div>
              {report.strategicCounterDiscipline && (
                <span className="rounded border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200 whitespace-nowrap">
                  {L(
                    `التخصص المضاد: ${DISCIPLINE_META[report.strategicCounterDiscipline].shortIcon} ${DISCIPLINE_META[report.strategicCounterDiscipline].nameAr}`,
                    `Counter: ${DISCIPLINE_META[report.strategicCounterDiscipline].shortIcon} ${DISCIPLINE_META[report.strategicCounterDiscipline].nameEn}`,
                  )}
                </span>
              )}
            </div>
            <p className="mt-1 text-sky-100">{L(report.guidedHintAr, report.guidedHintEn)}</p>
            <div className="mt-2 font-mono-num text-[11px] text-amber-200">
              {L(
                `أكثر مجال يحتاج دعمًا لديك: ${weakestDomMeta.nameAr} (دقة ${weakSummary.accuracyPct}% · تعثرات ${weakSummary.losses})`,
                `Top focus area: ${weakestDomMeta.nameEn} (${weakSummary.accuracyPct}% accuracy · ${weakSummary.losses} losses)`,
              )}
            </div>
          </div>

          <div className="rounded-lg border border-teal-400/35 bg-teal-950/25 p-2.5 text-[11px] text-teal-100">
            {L(report.rematchTipAr, report.rematchTipEn)}
          </div>

          {(arabic ? report.antiLeechNoteAr : report.antiLeechNoteEn) && (
            <div className="rounded-lg border border-slate-600/50 bg-slate-900/55 p-2.5 text-[11px] text-slate-200">
              🛡️ {L(report.antiLeechNoteAr ?? '', report.antiLeechNoteEn ?? '')}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            data-coach-practice="true"
            onClick={() => onPracticeInTree(report.recommendedDomainId, report.recommendedNodeId)}
            className="flex-1 cursor-pointer rounded-lg bg-sky-400 px-3 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-sky-300"
          >
            {L('تدرّب في شجرة المعرفة الآن', 'Practice in Knowledge Tree')}
          </button>
          <button
            type="button"
            data-coach-rematch="true"
            onClick={onRematch}
            className="flex-1 cursor-pointer rounded-lg bg-amber-400 px-3 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
          >
            {L('إعادة المواجهة بتكتيك جديد', 'Rematch with New Tactics')}
          </button>
        </div>
      </div>
    </div>
  );
}

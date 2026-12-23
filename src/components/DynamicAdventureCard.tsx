import { useMemo, useState } from 'react';
import {
  DynamicAdventureMission,
  evaluateTeamContribution,
  generateDynamicAdventure,
} from '../core/dynamicAdventuresAndTutor';
import { getKnowledgeDomains, KnowledgeDomainId } from '../core/knowledgeTreeEngine';
import { WeatherKind } from '../core/catalog';

interface DynamicAdventureCardProps {
  arabic: boolean;
  weather: WeatherKind;
  onCompleteMission: (xpGain: number, coinsGain: number, summaryMsg: string) => void;
  onFastTravel?: (x: number, z: number) => void;
}

export function DynamicAdventureCard({
  arabic,
  weather,
  onCompleteMission,
  onFastTravel,
}: DynamicAdventureCardProps) {
  const L = (ar: string, en: string) => (arabic ? ar : en);
  const domains = useMemo(() => getKnowledgeDomains(), []);
  const [domainId, setDomainId] = useState<KnowledgeDomainId>('physics');
  const [seed, setSeed] = useState<number>(() => Math.floor(Date.now() % 10000));
  const [stageIdx, setStageIdx] = useState(0);
  const [pickedOpt, setPickedOpt] = useState<string | null>(null);
  const [teamActorMode, setTeamActorMode] = useState<'self' | 'teammate'>('self');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const mission: DynamicAdventureMission = useMemo(
    () => generateDynamicAdventure(seed, domainId, weather),
    [seed, domainId, weather],
  );
  const stage = mission.stages[Math.min(stageIdx, mission.stages.length - 1)];

  const rerollSeed = (nextDom = domainId) => {
    setDomainId(nextDom);
    setSeed((s) => (s * 7 + 193) % 9973);
    setStageIdx(0);
    setPickedOpt(null);
    setNotice(null);
  };

  const handleConfirmStage = () => {
    if (!pickedOpt || !stage) return;
    const isCorrect = pickedOpt === stage.correctOptionId;
    const contrib = evaluateTeamContribution({
      actorId: teamActorMode === 'self' ? 'local-player' : 'teammate-bot',
      localPlayerId: 'local-player',
      accuracy: isCorrect ? 0.92 : 0.45,
      xpAmount: Math.round(mission.xpReward / mission.stages.length),
    });

    if (!contrib.masteryGrantedToLocal) {
      setNotice({
        ok: false,
        text: L(contrib.messageAr, contrib.messageEn),
      });
      return;
    }

    if (stageIdx + 1 < mission.stages.length) {
      setStageIdx((i) => i + 1);
      setPickedOpt(null);
      setNotice({
        ok: true,
        text: L('أحسنت! انتقلت إلى المرحلة التالية من المهمة المتجددة.', 'Well reasoned! Advancing to the next dynamic stage.'),
      });
    } else {
      const doneMsg = L(
        `أنهيت «${mission.titleAr}» بنجاح مستقل (+${mission.xpReward} XP · +${mission.coinsReward} عملة)!`,
        `Completed "${mission.titleEn}" independently (+${mission.xpReward} XP · +${mission.coinsReward} Coins)!`,
      );
      onCompleteMission(mission.xpReward, mission.coinsReward, doneMsg);
      setNotice({ ok: true, text: doneMsg });
      setStageIdx(0);
      setPickedOpt(null);
      setSeed((s) => (s + 419) % 9973);
    }
  };

  return (
    <div className="space-y-3" data-testid="dynamic-adventure-card">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-[#12190c] p-3">
        <div>
          <h3 className="text-sm font-extrabold text-amber-200">
            {L(mission.titleAr, mission.titleEn)}
          </h3>
          <div className="mt-0.5 font-mono-num text-[11px] text-slate-300">
            {(() => {
              const weatherAr =
                mission.weatherTwist === 'rain'
                  ? 'مطر'
                  : mission.weatherTwist === 'fog'
                    ? 'ضباب'
                    : mission.weatherTwist === 'breeze'
                      ? 'نسيم'
                      : 'صحو';
              const weatherEn =
                mission.weatherTwist === 'rain'
                  ? 'Rain'
                  : mission.weatherTwist === 'fog'
                    ? 'Fog'
                    : mission.weatherTwist === 'breeze'
                      ? 'Breeze'
                      : 'Clear';
              return L(
                `بذرة متغيرة #${mission.seed} · الإحداثيات (${mission.targetX}, ${mission.targetZ}) · الطقس: ${weatherAr}`,
                `Seed #${mission.seed} · Coords (${mission.targetX}, ${mission.targetZ}) · Weather: ${weatherEn}`,
              );
            })()}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {onFastTravel && (
            <button
              type="button"
              onClick={() => onFastTravel(mission.targetX, mission.targetZ)}
              className="cursor-pointer rounded-lg border border-sky-400/45 bg-sky-500/20 px-3 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/35"
            >
              {L('توجّه للموقع', 'Travel to Site')}
            </button>
          )}
          <button
            type="button"
            data-reroll-adventure="true"
            onClick={() => rerollSeed(domainId)}
            className="cursor-pointer rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 hover:bg-amber-300"
          >
            {L('توليد أرقام ومغامرة جديدة ↻', 'New Seed & Variables ↻')}
          </button>
        </div>
      </div>

      {/* Domain & Independence Demonstration Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700/70 bg-slate-900/70 p-2.5 text-[11px]">
        <div className="flex flex-wrap gap-1">
          {domains.slice(0, 6).map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => rerollSeed(d.id)}
              className={`cursor-pointer rounded px-2 py-1 font-bold ${
                domainId === d.id
                  ? 'bg-teal-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {d.icon} {L(d.nameAr, d.nameEn)}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTeamActorMode('self')}
            className={`cursor-pointer rounded px-2 py-1 font-bold ${
              teamActorMode === 'self' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            {L('تطبيق فردي (مستقل)', 'Solo Solve')}
          </button>
          <button
            type="button"
            onClick={() => setTeamActorMode('teammate')}
            className={`cursor-pointer rounded px-2 py-1 font-bold ${
              teamActorMode === 'teammate' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            {L('اختبار حل الزميل (لا يمنح إتقانًا)', 'Simulate Teammate Solve')}
          </button>
        </div>
      </div>

      {/* Current Randomized Stage */}
      {stage && (
        <div className="space-y-2.5 rounded-xl border border-teal-400/30 bg-[#0d222e] p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-extrabold text-teal-300">
              {L(`المرحلة ${stageIdx + 1}/${mission.stages.length}: ${stage.titleAr}`, `Stage ${stageIdx + 1}/${mission.stages.length}: ${stage.titleEn}`)}
            </span>
            <span className="text-[11px] text-slate-400">
              {L(stage.variableHintAr, stage.variableHintEn)}
            </span>
          </div>
          <div className="text-sm font-bold text-slate-50">
            {L(stage.promptAr, stage.promptEn)}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {stage.options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setPickedOpt(opt.id);
                  setNotice(null);
                }}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-xs font-bold transition ${
                  pickedOpt === opt.id
                    ? 'border-amber-300 bg-amber-500/25 text-white'
                    : 'border-slate-700 bg-slate-900/80 text-slate-200 hover:bg-slate-800'
                }`}
              >
                {L(opt.ar, opt.en)}
              </button>
            ))}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={!pickedOpt}
              onClick={handleConfirmStage}
              className="cursor-pointer rounded-lg bg-teal-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-teal-400 disabled:opacity-45"
            >
              {L('تثبيت الحل والمواصلة', 'Verify & Advance')}
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div
          className={`rounded-lg border px-3 py-2 text-xs font-bold ${
            notice.ok
              ? 'border-emerald-400/50 bg-emerald-950/40 text-emerald-200'
              : 'border-amber-400/50 bg-amber-950/40 text-amber-200'
          }`}
        >
          {notice.text}
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { soundEngine } from '../core/audio';
import { onlineClient } from '../core/onlineClient';
import { PlayerProfile } from '../core/profileStore';

interface CityIncidentItem {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  districtAr: string;
  districtEn: string;
  x: number;
  z: number;
  colorHex: string;
  goal: number;
  progress: number;
  solutions: { id: string; ar: string; en: string; pts: number }[];
  myContribution: number;
  completed: boolean;
}

interface CityIncidentsPanelProps {
  L: (ar: string, en: string) => string;
  onUpdateProfile: (updater: (prev: PlayerProfile) => PlayerProfile) => void;
  onSyncResolvedIds: (resolvedIds: string[]) => void;
  onFastTravel: (x: number, z: number, label: string) => void;
  onFlash: (text: string, tone?: 'ok' | 'warn') => void;
}

export function CityIncidentsPanel({
  L,
  onUpdateProfile,
  onSyncResolvedIds,
  onFastTravel,
  onFlash,
}: CityIncidentsPanelProps) {
  const [incidents, setIncidents] = useState<CityIncidentItem[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    const list = await onlineClient.fetchCityIncidents();
    setIncidents(list);
    onSyncResolvedIds(list.filter((i) => i.completed).map((i) => i.id));
  };

  useEffect(() => {
    void load();
    const onIncidentUpdate = (evt: Event) => {
      const detail = (evt as CustomEvent<{ id: string; progress: number; goal: number; completed: boolean }>).detail;
      if (!detail?.id) return;
      setIncidents((prev) => {
        const next = prev.map((inc) =>
          inc.id === detail.id
            ? { ...inc, progress: detail.progress, goal: detail.goal, completed: detail.completed }
            : inc,
        );
        onSyncResolvedIds(next.filter((i) => i.completed).map((i) => i.id));
        return next;
      });
    };
    window.addEventListener('rtiqa:world-incident', onIncidentUpdate);
    return () => window.removeEventListener('rtiqa:world-incident', onIncidentUpdate);
  }, []);

  const handleSolve = async (inc: CityIncidentItem, solId: string, pts: number) => {
    setBusyId(inc.id);
    const ok = await onlineClient.contributeCityIncident(inc.id, solId);
    setBusyId(null);
    if (ok) {
      soundEngine.playQuestComplete();
      onUpdateProfile((prev) => ({
        ...prev,
        practiceXp: prev.practiceXp + pts * 12,
        coins: prev.coins + pts * 10,
      }));
      onFlash(
        L(
          `تم تطبيق الحل التعاوني (+${pts} للمدينة · +${pts * 12} خبرة)!`,
          `Co-op solution applied (+${pts} pts · +${pts * 12} XP)!`,
        ),
      );
      await load();
    } else {
      onFlash(L('تأكد من الاتصال المباشر للمساهمة.', 'Check live connection to contribute.'), 'warn');
    }
  };

  return (
    <div className="rounded-xl border border-amber-400/35 bg-slate-900/65 p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-extrabold text-amber-200">
          {L('أحداث ومشكلات المدينة التعاونية (مرتبطة بالخريطة 3D)', 'Live City Co-op Incidents (3D Beacons)')}
        </span>
      </div>
      {incidents.length === 0 ? (
        <div className="py-2 text-xs text-slate-400">
          {onlineClient.isConnected()
            ? L('لا توجد أحداث نشطة حاليًا.', 'No active city incidents right now.')
            : L(
                'أحداث المدينة التعاونية متاحة عند الاتصال بالخادم الحي — وضع اللعب المحلي متاح بالكامل.',
                'Co-op city incidents require a live server connection; local play stays active.',
              )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {incidents.map((inc) => {
            const pct = Math.min(100, Math.round((inc.progress / Math.max(1, inc.goal)) * 100));
            return (
              <div key={inc.id} className="rounded-lg border border-slate-700/70 bg-slate-950/60 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: inc.completed ? '#10b981' : inc.colorHex }}
                      />
                      <span className="text-xs font-bold text-slate-100">{L(inc.titleAr, inc.titleEn)}</span>
                      <span className="text-[10px] text-slate-400">· {L(inc.districtAr, inc.districtEn)}</span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-slate-300">{L(inc.descAr, inc.descEn)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onFastTravel(inc.x, inc.z, L(inc.titleAr, inc.titleEn))}
                    className="cursor-pointer rounded border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500/30"
                  >
                    {L('انتقال للموقع', 'Go to Beacon')}
                  </button>
                </div>

                <div className="mt-2 flex items-center gap-2 font-mono-num text-[10px] text-slate-300">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: inc.completed ? '#10b981' : inc.colorHex,
                      }}
                    />
                  </div>
                  <span>
                    {inc.progress}/{inc.goal}
                  </span>
                </div>

                {!inc.completed ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {inc.solutions.map((sol) => (
                      <button
                        key={sol.id}
                        type="button"
                        disabled={busyId === inc.id}
                        onClick={() => void handleSolve(inc, sol.id, sol.pts)}
                        className="cursor-pointer rounded bg-amber-400/20 px-2.5 py-1 text-[10px] font-bold text-amber-100 hover:bg-amber-400/35 disabled:opacity-50"
                      >
                        {L(`${sol.ar} (+${sol.pts})`, `${sol.en} (+${sol.pts})`)}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="mt-1.5 text-[10px] font-bold text-emerald-300">
                    {L('تم حل المشكلة بنجاح وتحولت المنارة للون الأخضر ✓', 'Incident resolved — 3D beacon turned green ✓')}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

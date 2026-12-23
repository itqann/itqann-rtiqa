import { useState } from 'react';
import {
  computeCustomToolGearCap,
  CUSTOM_TOOL_MODULES,
} from '../core/combatEnvironmentAndSynergy';
import { TOOL_CATALOG } from '../core/catalog';
import { PlayerProfile } from '../core/profileStore';

interface ToolWorkbenchPanelProps {
  profile: PlayerProfile;
  arabic: boolean;
  onCraftCustomTool: (baseItemId: string, modAId: string, modBId: string) => { ok: boolean; reason?: string };
  onSelectActiveTool: (toolId: string | null) => void;
}

const CRAFT_BASES = TOOL_CATALOG.filter((t) =>
  ['battery', 'wire', 'calculator', 'compass', 'camera', 'magnifier'].includes(t.id),
);

export function ToolWorkbenchPanel({
  profile,
  arabic,
  onCraftCustomTool,
  onSelectActiveTool,
}: ToolWorkbenchPanelProps) {
  const L = (ar: string, en: string) => (arabic ? ar : en);
  const [baseItemId, setBaseItemId] = useState(CRAFT_BASES[0]?.id ?? 'battery');
  const [modAId, setModAId] = useState(CUSTOM_TOOL_MODULES[0].id);
  const [modBId, setModBId] = useState(CUSTOM_TOOL_MODULES[1].id);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const previewCap = computeCustomToolGearCap(0.07, {
    id: 'preview',
    baseItemId,
    nameAr: '',
    nameEn: '',
    moduleIds: [modAId, modBId],
    disciplineFocus: 'electricity',
    createdAt: 0,
  });

  const handleCraft = () => {
    const res = onCraftCustomTool(baseItemId, modAId, modBId);
    if (!res.ok) {
      setStatusMsg({
        ok: false,
        text:
          res.reason === 'same_module'
            ? L('اختر وحدتين علميتين مختلفتين للدمج.', 'Choose two different science modules to assemble.')
            : res.reason === 'insufficient_coins'
              ? L('العملات غير كافية (تحتاج 35 عملة).', 'Insufficient coins (35 coins required).')
              : L('تعذر تركيب الأداة حاليًا.', 'Unable to craft this configuration.'),
      });
      return;
    }
    setStatusMsg({
      ok: true,
      text: L(
        'تم تركيب الأداة المخصصة وتجهيزها في المعركة! يظل تأثير العتاد مضبوطًا عند ≤ 20% لحماية تكافؤ الفرص.',
        'Custom tool assembled & equipped! Combined gear boost remains strictly capped at <= 20% for fair play.',
      ),
    });
  };

  return (
    <div className="space-y-3.5" data-testid="tool-workbench-panel">
      <div className="rounded-xl border border-teal-400/35 bg-[#091921] p-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-teal-200">
              {L('ورشة تصنيع الأدوات العلمية المخصصة', 'Custom Scientific Tool Workbench')}
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-300">
              {L(
                'ادمج أداة ميدانية مع وحدتين متوافقتين لتعديل الأسلوب — الحد الأقصى لتأثير العتاد محكوم بـ ≤ 20% كي يظل الفهم العلمي هو الفاصل.',
                'Combine a base instrument with two tactical modules — total gear bonus is capped at <= 20% so knowledge stays decisive.',
              )}
            </p>
          </div>
          <div className="rounded-lg border border-amber-400/45 bg-amber-500/15 px-3 py-1.5 font-mono-num text-[11px] font-bold text-amber-200">
            {L(
              `رصيدك: ${profile.coins} عملة · التكلفة: 35 · السقف العادل: ${Math.round(previewCap * 100)}% / 20%`,
              `Coins: ${profile.coins} · Cost: 35 · Fair Cap: ${Math.round(previewCap * 100)}% / 20%`,
            )}
          </div>
        </div>
      </div>

      {/* Step 1: Base Tool + Module Pair */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-3">
          <div className="mb-2 text-xs font-extrabold text-slate-100">
            {L('1. اختر الأداة الأساسية', '1. Select Base Instrument')}
          </div>
          <div className="space-y-1.5">
            {CRAFT_BASES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setBaseItemId(item.id)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-xs font-bold transition ${
                  baseItemId === item.id
                    ? 'border-teal-300 bg-teal-500/20 text-white'
                    : 'border-slate-700 bg-slate-950/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span>
                  {item.icon} {L(item.nameAr, item.nameEn)}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-3">
          <div className="mb-2 text-xs font-extrabold text-sky-200">
            {L('2. الوحدة العلمية الأولى', '2. Primary Module')}
          </div>
          <div className="space-y-1.5">
            {CUSTOM_TOOL_MODULES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setModAId(m.id)}
                className={`flex w-full cursor-pointer flex-col rounded-lg border px-2.5 py-1.5 text-start transition ${
                  modAId === m.id
                    ? 'border-sky-300 bg-sky-500/20 text-white'
                    : 'border-slate-700 bg-slate-950/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span className="text-xs font-bold">
                  {m.icon} {L(m.nameAr, m.nameEn)}
                </span>
                <span className="text-[10px] text-teal-300">{L(m.efficiencyNoteAr, m.efficiencyNoteEn)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-3">
          <div className="mb-2 text-xs font-extrabold text-amber-200">
            {L('3. الوحدة المكملة', '3. Secondary Module')}
          </div>
          <div className="space-y-1.5">
            {CUSTOM_TOOL_MODULES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setModBId(m.id)}
                className={`flex w-full cursor-pointer flex-col rounded-lg border px-2.5 py-1.5 text-start transition ${
                  modBId === m.id
                    ? 'border-amber-300 bg-amber-500/20 text-white'
                    : 'border-slate-700 bg-slate-950/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span className="text-xs font-bold">
                  {m.icon} {L(m.nameAr, m.nameEn)}
                </span>
                <span className="text-[10px] text-amber-300">{L(m.efficiencyNoteAr, m.efficiencyNoteEn)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          data-craft-tool="true"
          onClick={handleCraft}
          className="cursor-pointer rounded-lg bg-teal-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-teal-400"
        >
          {L('تركيب وتجهيز الأداة (35 عملة)', 'Assemble & Equip Tool (35 Coins)')}
        </button>
        {statusMsg && (
          <div
            className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
              statusMsg.ok
                ? 'border-emerald-400/50 bg-emerald-950/40 text-emerald-200'
                : 'border-rose-400/50 bg-rose-950/40 text-rose-200'
            }`}
          >
            {statusMsg.text}
          </div>
        )}
      </div>

      {/* Saved Custom Tools */}
      {profile.customTools.length > 0 && (
        <div className="rounded-xl border border-slate-700/70 bg-[#08151c] p-3">
          <div className="mb-2 text-xs font-extrabold text-slate-200">
            {L('أدواتك المركّبة (تعمل في القتال المباشر)', 'Your Assembled Tools (Active in Live Clashes)')}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {profile.customTools.map((ct) => {
              const isEquipped = profile.activeCustomToolId === ct.id;
              return (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => onSelectActiveTool(isEquipped ? null : ct.id)}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-start text-xs font-bold transition ${
                    isEquipped
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                      : 'border-slate-700 bg-slate-900/70 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <span>{L(ct.nameAr, ct.nameEn)}</span>
                  <span className="font-mono-num text-[10px]">
                    {isEquipped ? L('مجهّز ✓', 'Equipped ✓') : L('تجهيز', 'Equip')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

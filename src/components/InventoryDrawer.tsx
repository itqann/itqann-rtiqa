import {
  computeLoadoutStats,
  getCatalogItem,
  getItemUpgradeCost,
  RARITY_META,
} from '../core/catalog';
import { MatchSnapshot } from '../core/matchEngine';
import { evaluateFieldCraft, FIELD_CRAFT_SCHEMATICS } from '../core/engineeringLabEngine';

interface InventoryDrawerProps {
  snapshot: MatchSnapshot;
  arabic: boolean;
  onClose: () => void;
  onEquipBackpack: (itemId: string) => void;
  onUpgrade: (uid: string) => void;
  onCraft: (itemId: string) => void;
  onFieldCraft?: (schematicId: string) => void;
  onShare: () => void;
  onDrop: (uid: string) => void;
  onUseConsumable: (kind: 'shield-cell' | 'focus-pack') => void;
}

export function InventoryDrawer({
  snapshot,
  arabic,
  onClose,
  onEquipBackpack,
  onUpgrade,
  onCraft,
  onFieldCraft,
  onShare,
  onDrop,
  onUseConsumable,
}: InventoryDrawerProps) {
  const player = snapshot.player;
  const stats = computeLoadoutStats(player.backpack, player.tools);
  const bpDef = getCatalogItem(player.backpack.itemId);
  const nonBackpackTools = player.tools.filter((t) => getCatalogItem(t.itemId)?.kind !== 'backpack');
  const spareBackpacks = player.tools.filter((t) => getCatalogItem(t.itemId)?.kind === 'backpack');

  // Count duplicates for crafting
  const countById = new Map<string, number>();
  for (const t of player.tools) {
    countById.set(t.itemId, (countById.get(t.itemId) ?? 0) + 1);
  }

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060f14]/80 p-4">
      <div
        dir={arabic ? 'rtl' : 'ltr'}
        className="flex max-h-[88vh] w-full max-w-[780px] flex-col overflow-hidden rounded-xl border border-teal-400/30 bg-[#0e1f27] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-700/60 px-5 py-3.5">
          <div>
            <h2 className="text-lg font-bold text-slate-50">
              {arabic ? 'الحقيبة والمعدات والتطوير' : 'Backpack, Gear & Upgrades'}
            </h2>
            <div className="text-xs text-slate-300 font-mono-num">
              {arabic
                ? `العملات: ${snapshot.coinsInMatch} · السعة: ${nonBackpackTools.length}/${stats.bagCapacity}`
                : `Coins: ${snapshot.coinsInMatch} · Slots: ${nonBackpackTools.length}/${stats.bagCapacity}`}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700"
          >
            {arabic ? 'إغلاق' : 'Close'}
          </button>
        </div>

        <div className="rtiqa-scroll flex-1 space-y-5 overflow-y-auto p-5">
          {/* Active stats summary */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { label: arabic ? 'سرعة الحركة' : 'Speed', val: `+${stats.speed}%` },
              { label: arabic ? 'مدى الكشف' : 'Scan Range', val: `${stats.scanRange}m` },
              { label: arabic ? 'القوة المعرفية' : 'Knowledge', val: `${stats.knowledgePower}` },
              { label: arabic ? 'أقصى تركيز' : 'Max Focus', val: `${player.maxFocus}` },
            ].map((s) => (
              <div key={s.label} className="rounded-lg border border-slate-700/60 bg-slate-900/60 px-3 py-2 text-center">
                <div className="text-[11px] text-slate-400">{s.label}</div>
                <div className="text-base font-bold text-teal-300 font-mono-num">{s.val}</div>
              </div>
            ))}
          </div>

          {/* Consumable Knowledge Shield Cells & Focus Packs */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-lg border border-sky-400/35 bg-sky-500/10 p-3">
              <div>
                <div className="text-xs font-bold text-sky-200">
                  {arabic ? 'خلايا الدرع المعرفي' : 'Shield Cells'}{' '}
                  <span className="font-mono-num">×{player.shieldCells}</span>
                </div>
                <div className="text-[11px] text-slate-300">
                  {arabic ? '+45 درع معرفي فوري' : '+45 Knowledge Shield'}
                </div>
              </div>
              <button
                type="button"
                disabled={player.shieldCells <= 0 || player.shield >= player.maxShield}
                onClick={() => onUseConsumable('shield-cell')}
                className="cursor-pointer rounded bg-sky-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-300 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
              >
                {arabic ? 'استخدام' : 'Use'}
              </button>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-emerald-400/35 bg-emerald-500/10 p-3">
              <div>
                <div className="text-xs font-bold text-emerald-200">
                  {arabic ? 'حقائب استعادة التركيز' : 'Focus Packs'}{' '}
                  <span className="font-mono-num">×{player.focusPacks}</span>
                </div>
                <div className="text-[11px] text-slate-300">
                  {arabic ? '+50 تركيز و+15 درع' : '+50 Focus & +15 Shield'}
                </div>
              </div>
              <button
                type="button"
                disabled={
                  player.focusPacks <= 0 ||
                  (player.focus >= player.maxFocus && player.shield >= player.maxShield)
                }
                onClick={() => onUseConsumable('focus-pack')}
                className="cursor-pointer rounded bg-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-300 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
              >
                {arabic ? 'استخدام' : 'Use'}
              </button>
            </div>
          </div>

          {/* Equipped backpack */}
          {bpDef && (
            <section>
              <h3 className="mb-2 text-xs font-semibold text-slate-300">
                {arabic ? 'الحقيبة المجهزة على ظهرك' : 'Equipped Backpack'}
              </h3>
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5"
                style={{
                  borderColor: RARITY_META[bpDef.rarity].border,
                  backgroundColor: RARITY_META[bpDef.rarity].bg,
                }}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-50">
                      {arabic ? bpDef.nameAr : bpDef.nameEn}
                    </span>
                    <span className="text-xs font-mono-num" style={{ color: RARITY_META[bpDef.rarity].color }}>
                      {arabic ? RARITY_META[bpDef.rarity].labelAr : RARITY_META[bpDef.rarity].labelEn} · Lv.{player.backpack.level}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-300">
                    {arabic ? bpDef.descAr : bpDef.descEn}
                  </div>
                </div>
                {player.backpack.level < 5 && (
                  <button
                    type="button"
                    disabled={snapshot.coinsInMatch < getItemUpgradeCost(bpDef, player.backpack.level)}
                    onClick={() => onUpgrade(player.backpack.uid)}
                    className="cursor-pointer rounded bg-teal-500/90 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-teal-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400 font-mono-num"
                  >
                    {arabic
                      ? `ترقية (${getItemUpgradeCost(bpDef, player.backpack.level)})`
                      : `Upgrade (${getItemUpgradeCost(bpDef, player.backpack.level)})`}
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Spare backpacks in inventory */}
          {spareBackpacks.length > 0 && (
            <section>
              <h3 className="mb-2 text-xs font-semibold text-slate-300">
                {arabic ? 'حقائب أخرى مكتسبة' : 'Spare Backpacks'}
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {spareBackpacks.map((bp) => {
                  const d = getCatalogItem(bp.itemId);
                  if (!d) return null;
                  return (
                    <div
                      key={bp.uid}
                      className="flex items-center justify-between rounded-lg border border-slate-700/70 bg-slate-900/60 p-3"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-100">
                          {arabic ? d.nameAr : d.nameEn}
                        </div>
                        <div className="text-[11px]" style={{ color: RARITY_META[d.rarity].color }}>
                          {arabic ? RARITY_META[d.rarity].labelAr : RARITY_META[d.rarity].labelEn} · Lv.{bp.level}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEquipBackpack(bp.itemId)}
                        className="cursor-pointer rounded bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-teal-600"
                      >
                        {arabic ? 'تجهيز' : 'Equip'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Collected Tools & Crafting */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-300">
                {arabic ? 'الأدوات والمعدات العلمية' : 'Collected Educational Tools'}
              </h3>
              {snapshot.mode !== 'solo' && snapshot.mode !== 'explore' && (
                <button
                  type="button"
                  onClick={onShare}
                  className="cursor-pointer rounded border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
                >
                  {arabic ? 'مشاركة أداة مع زميل قريب' : 'Share Tool w/ Teammate'}
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {nonBackpackTools.map((t) => {
                const d = getCatalogItem(t.itemId);
                if (!d) return null;
                const cost = getItemUpgradeCost(d, t.level);
                const canCraft = Boolean(d.craftInto) && (countById.get(t.itemId) ?? 0) >= 2;
                const nextDef = d.craftInto ? getCatalogItem(d.craftInto) : undefined;
                return (
                  <div
                    key={t.uid}
                    className="flex flex-col justify-between gap-2 rounded-lg border p-3"
                    style={{
                      borderColor: RARITY_META[d.rarity].border,
                      backgroundColor: RARITY_META[d.rarity].bg,
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-50">
                          {d.icon} {arabic ? d.nameAr : d.nameEn}
                        </span>
                        <span className="text-[11px] font-mono-num" style={{ color: RARITY_META[d.rarity].color }}>
                          Lv.{t.level}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-300">
                        {arabic ? d.descAr : d.descEn}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {t.level < 5 && (
                        <button
                          type="button"
                          disabled={snapshot.coinsInMatch < cost}
                          onClick={() => onUpgrade(t.uid)}
                          className="cursor-pointer rounded bg-teal-600/90 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400 font-mono-num"
                        >
                          {arabic ? `ترقية (${cost})` : `Upgrade (${cost})`}
                        </button>
                      )}
                      {canCraft && nextDef && (
                        <button
                          type="button"
                          onClick={() => onCraft(t.itemId)}
                          className="cursor-pointer rounded bg-amber-500/90 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                        >
                          {arabic ? `دمج ← ${nextDef.nameAr}` : `Craft → ${nextDef.nameEn}`}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDrop(t.uid)}
                        className="cursor-pointer rounded border border-rose-400/35 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/30"
                      >
                        {arabic ? 'إسقاط' : 'Drop'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Engineering-Driven Field Crafting (Temporary In-Match, Anti-P2W) */}
          {onFieldCraft && (
            <section data-testid="field-crafting-section">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-amber-200">
                  {arabic ? 'التصنيع الميداني من الموارد (مؤقت وعادل)' : 'Engineering Field Crafting (Temporary & Fair)'}
                </h3>
                <span className="rounded border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-200 whitespace-nowrap" dir="ltr">
                  {arabic ? 'Cap <= 16% · No P2W' : 'Cap <= 16% · Fair'}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {FIELD_CRAFT_SCHEMATICS.map((sc) => {
                  const check = evaluateFieldCraft({
                    schematicId: sc.id,
                    coinsInMatch: snapshot.coinsInMatch,
                    toolCount: player.tools.length,
                  });
                  return (
                    <div
                      key={sc.id}
                      className="flex flex-col justify-between gap-2 rounded-lg border border-amber-400/30 bg-[#13252f] p-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-50">
                            {sc.icon} {arabic ? sc.nameAr : sc.nameEn}
                          </span>
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 font-mono-num whitespace-nowrap" dir="ltr">
                            +{Math.round(sc.bonusRatio * 100)}%
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                          {arabic ? sc.summaryAr : sc.summaryEn}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[10px] text-slate-400 font-mono-num">
                          {arabic
                            ? `أدوات ≥ ${sc.minToolCount} · ${sc.coinCost} عملة`
                            : `Tools ≥ ${sc.minToolCount} · ${sc.coinCost} coins`}
                        </span>
                        <button
                          type="button"
                          data-field-craft={sc.id}
                          disabled={!check.ok}
                          onClick={() => onFieldCraft(sc.id)}
                          className="cursor-pointer rounded bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                        >
                          {arabic ? 'تصنيع الآن' : 'Craft'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import {
  BUDDY_SKIN_OPTIONS,
  BuddySkinId,
  FAIRNESS_RULE_SUMMARY,
  HOME_FURNITURE_CATALOG,
  HOME_THEMES,
  HomeThemeId,
  PARACHUTE_SKIN_OPTIONS,
  ParachuteSkinId,
  SHOE_OPTIONS,
  SHOE_PALETTE,
  ShoeStyleId,
  TROPHY_CATALOG,
} from '../core/catalog';
import { PlayerProfile } from '../core/profileStore';
import { WORLD_NPCS, WORLD_RELICS } from '../world/cityLayout';

interface PlayerHomeModalProps {
  profile: PlayerProfile;
  arabic: boolean;
  onChangeTheme: (theme: HomeThemeId) => void;
  onBuyFurniture: (id: string) => void;
  onToggleFurniture: (id: string) => void;
  onSelectCosmetic: (category: 'shoe' | 'parachute' | 'buddy', id: string) => void;
  onSelectShoeColor: (color: string) => void;
  onVisitHomeInWorld: () => void;
  onClose: () => void;
}

type HomeTab = 'room' | 'trophies' | 'gear';

export function PlayerHomeModal({
  profile,
  arabic,
  onChangeTheme,
  onBuyFurniture,
  onToggleFurniture,
  onSelectCosmetic,
  onSelectShoeColor,
  onVisitHomeInWorld,
  onClose,
}: PlayerHomeModalProps) {
  const [tab, setTab] = useState<HomeTab>('room');
  const { homeState, appearance } = profile;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060f14]/84 p-3 sm:p-5">
      <div
        dir={arabic ? 'rtl' : 'ltr'}
        className="flex max-h-[90vh] w-full max-w-[740px] flex-col rounded-xl border border-teal-400/35 bg-[#0e1f27] shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/60 p-4 sm:px-6">
          <div>
            <h2 className="text-lg font-extrabold text-slate-50 sm:text-xl">
              {arabic ? 'منزل المستكشف وغرفة الإنجازات' : 'Explorer Home & Trophy Room'}
            </h2>
            <p className="mt-0.5 text-xs text-teal-300 font-mono-num">
              {arabic
                ? `${profile.coins} عملة متاحة · ${homeState.earnedTrophies.length}/${TROPHY_CATALOG.length} كؤوس · ${homeState.discoveredRelics.length}/${WORLD_RELICS.length} آثار`
                : `${profile.coins} Coins · ${homeState.earnedTrophies.length}/${TROPHY_CATALOG.length} Trophies · ${homeState.discoveredRelics.length}/${WORLD_RELICS.length} Relics`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onVisitHomeInWorld}
              className="cursor-pointer rounded-lg bg-teal-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-teal-400"
            >
              {arabic ? 'ادخل منزلك ثلاثي الأبعاد' : 'Enter Home in 3D'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700"
            >
              {arabic ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-2 border-b border-slate-800 px-4 pt-3 sm:px-6">
          <button
            type="button"
            onClick={() => setTab('room')}
            className={`cursor-pointer border-b-2 px-3 pb-2.5 text-xs font-bold transition ${
              tab === 'room'
                ? 'border-teal-400 text-teal-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {arabic ? 'الغرفة والأثاث' : 'Room & Furniture'}
          </button>
          <button
            type="button"
            onClick={() => setTab('trophies')}
            className={`cursor-pointer border-b-2 px-3 pb-2.5 text-xs font-bold transition ${
              tab === 'trophies'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {arabic ? 'الكؤوس والآثار والمهام' : 'Trophies, Relics & Quests'}
          </button>
          <button
            type="button"
            onClick={() => setTab('gear')}
            className={`cursor-pointer border-b-2 px-3 pb-2.5 text-xs font-bold transition ${
              tab === 'gear'
                ? 'border-sky-400 text-sky-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {arabic ? 'الأحذية والمظلات ورافق' : 'Shoes, Parachutes & Buddy'}
          </button>
        </div>

        {/* Body */}
        <div className="rtiqa-scroll flex-1 overflow-y-auto p-4 sm:p-6">
          {tab === 'room' && (
            <div className="space-y-5">
              <div>
                <div className="mb-2 text-xs font-bold text-slate-300">
                  {arabic ? 'طراز المنزل الداخلي' : 'Interior Theme'}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {HOME_THEMES.map((th) => {
                    const active = homeState.theme === th.id;
                    return (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => onChangeTheme(th.id)}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-start transition ${
                          active
                            ? 'border-teal-400 bg-teal-500/20 text-slate-50'
                            : 'border-slate-700/70 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <span
                          className="h-4 w-4 shrink-0 rounded-full border border-white/40"
                          style={{ backgroundColor: th.colorHex }}
                        />
                        <span className="text-xs font-bold">{arabic ? th.nameAr : th.nameEn}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-bold text-slate-300">
                  {arabic ? 'أثاث المنزل والتجهيزات (تظهر مباشرة داخل منزلك 3D)' : 'Furniture & Room Props (Rendered Live in 3D)'}
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {HOME_FURNITURE_CATALOG.map((item) => {
                    const owned = homeState.unlockedFurniture.includes(item.id);
                    const placed = homeState.placedFurniture.includes(item.id);
                    const canAfford = profile.coins >= item.costCoins;
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between gap-2 rounded-lg border border-slate-700/70 bg-slate-900/65 p-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-slate-100">
                              {arabic ? item.nameAr : item.nameEn}
                            </span>
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: item.colorHex }}
                            />
                          </div>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {arabic ? item.descAr : item.descEn}
                          </p>
                        </div>
                        {owned ? (
                          <button
                            type="button"
                            onClick={() => onToggleFurniture(item.id)}
                            className={`w-full cursor-pointer rounded py-1.5 text-xs font-bold transition ${
                              placed
                                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50 hover:bg-emerald-500/35'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            {placed
                              ? arabic
                                ? 'معروض في الغرفة ✓ (انقر للإخفاء)'
                                : 'Placed in Room ✓ (Click to Store)'
                              : arabic
                                ? 'مخزن — انقر لوضعه بالغرفة'
                                : 'Stored — Click to Place'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onBuyFurniture(item.id)}
                            className="w-full cursor-pointer rounded bg-amber-400 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-45 font-mono-num"
                          >
                            {arabic ? `اقتناء بـ ${item.costCoins} عملة` : `Unlock · ${item.costCoins} Coins`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'trophies' && (
            <div className="space-y-5">
              <div>
                <div className="mb-2 text-xs font-bold text-amber-300">
                  {arabic ? 'رف الكؤوس والأوسمة الذهبية' : 'Golden Trophies Showcase'}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {TROPHY_CATALOG.map((tr) => {
                    const earned = homeState.earnedTrophies.includes(tr.id);
                    return (
                      <div
                        key={tr.id}
                        className={`rounded-lg border p-3 ${
                          earned
                            ? 'border-amber-400/60 bg-amber-500/12'
                            : 'border-slate-800 bg-slate-900/50 opacity-65'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold text-slate-100">
                            {arabic ? tr.nameAr : tr.nameEn}
                          </span>
                          <span className={`text-xs font-bold ${earned ? 'text-amber-300' : 'text-slate-500'}`}>
                            {earned ? '★' : '○'}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {arabic ? tr.descAr : tr.descEn}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-700/70 bg-slate-900/55 p-3">
                  <div className="mb-2 text-xs font-bold text-teal-300">
                    {arabic
                      ? `الآثار المعرفية المخفية (${homeState.discoveredRelics.length}/${WORLD_RELICS.length})`
                      : `Hidden Knowledge Relics (${homeState.discoveredRelics.length}/${WORLD_RELICS.length})`}
                  </div>
                  <div className="space-y-1.5">
                    {WORLD_RELICS.map((r) => {
                      const found = homeState.discoveredRelics.includes(r.id);
                      return (
                        <div key={r.id} className="flex items-center justify-between text-[11px]">
                          <span className={found ? 'font-bold text-emerald-300' : 'text-slate-300'}>
                            {arabic ? r.nameAr : r.nameEn}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {found ? (arabic ? 'مكتشف ✓' : 'Found ✓') : arabic ? r.clueAr : r.clueEn}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-700/70 bg-slate-900/55 p-3">
                  <div className="mb-2 text-xs font-bold text-sky-300">
                    {arabic
                      ? `مهام علماء وسكان رتقاء (${homeState.completedQuests.length}/${WORLD_NPCS.length})`
                      : `Citizen Science Quests (${homeState.completedQuests.length}/${WORLD_NPCS.length})`}
                  </div>
                  <div className="space-y-1.5">
                    {WORLD_NPCS.map((n) => {
                      const done = homeState.completedQuests.includes(n.questId);
                      return (
                        <div key={n.questId} className="flex items-center justify-between text-[11px]">
                          <span className={done ? 'font-bold text-emerald-300' : 'text-slate-300'}>
                            {arabic ? n.questTitleAr : n.questTitleEn}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {done ? (arabic ? 'مكتمل ✓' : 'Done ✓') : arabic ? n.nameAr.split('—')[0] : n.nameEn.split('·')[0]}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'gear' && (
            <div className="space-y-5">
              {/* Shoes */}
              <div>
                <div className="mb-2 text-xs font-bold text-slate-300">
                  {arabic ? 'الأحذية ثلاثية الأبعاد ولونها' : '3D Shoes & Color'}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {SHOE_OPTIONS.map((opt) => {
                    const owned = homeState.unlockedShoes.includes(opt.id as ShoeStyleId);
                    const equipped = (appearance.shoeStyle ?? 'sneakers') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!owned && profile.coins < opt.costCoins}
                        onClick={() => onSelectCosmetic('shoe', opt.id)}
                        className={`cursor-pointer rounded-lg border p-2.5 text-start transition disabled:opacity-45 ${
                          equipped
                            ? 'border-teal-400 bg-teal-500/20 text-slate-50'
                            : 'border-slate-700 bg-slate-900/65 text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <div className="text-xs font-bold">{arabic ? opt.nameAr : opt.nameEn}</div>
                        <div className="mt-1 text-[10px] font-mono-num text-amber-300">
                          {equipped
                            ? arabic ? 'مُجهز ✓' : 'Equipped ✓'
                            : owned
                              ? arabic ? 'مملوك — تجهيز' : 'Owned — Equip'
                              : `${opt.costCoins} ${arabic ? 'عملة' : 'Coins'}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <span className="text-[11px] text-slate-400">{arabic ? 'لون الحذاء:' : 'Shoe tint:'}</span>
                  {SHOE_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onSelectShoeColor(c)}
                      className={`h-6 w-6 cursor-pointer rounded-full border-2 ${
                        (appearance.shoeColor ?? '#e2e8f0') === c ? 'border-teal-300 scale-110' : 'border-slate-600'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              {/* Parachutes */}
              <div>
                <div className="mb-2 text-xs font-bold text-slate-300">
                  {arabic ? 'مظلات الهبوط الجوي' : 'Skydive Parachute Canopies'}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {PARACHUTE_SKIN_OPTIONS.map((opt) => {
                    const owned = homeState.unlockedParachutes.includes(opt.id as ParachuteSkinId);
                    const equipped = (appearance.parachuteSkin ?? 'rtiqa-teal') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!owned && profile.coins < opt.costCoins}
                        onClick={() => onSelectCosmetic('parachute', opt.id)}
                        className={`cursor-pointer rounded-lg border p-2.5 text-start transition disabled:opacity-45 ${
                          equipped
                            ? 'border-sky-400 bg-sky-500/20 text-slate-50'
                            : 'border-slate-700 bg-slate-900/65 text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: opt.colorHex }} />
                          <span className="text-xs font-bold">{arabic ? opt.nameAr : opt.nameEn}</span>
                        </div>
                        <div className="mt-1 text-[10px] font-mono-num text-amber-300">
                          {equipped
                            ? arabic ? 'مُجهز ✓' : 'Equipped ✓'
                            : owned
                              ? arabic ? 'مملوك — تجهيز' : 'Owned — Equip'
                              : `${opt.costCoins} ${arabic ? 'عملة' : 'Coins'}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Buddy Drones */}
              <div>
                <div className="mb-2 text-xs font-bold text-slate-300">
                  {arabic ? 'تصميم الرفيق الذكي «رافق»' : 'Companion Drone «Buddy» Styles'}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {BUDDY_SKIN_OPTIONS.map((opt) => {
                    const owned = homeState.unlockedBuddies.includes(opt.id as BuddySkinId);
                    const equipped = (appearance.buddySkin ?? 'orb-classic') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!owned && profile.coins < opt.costCoins}
                        onClick={() => onSelectCosmetic('buddy', opt.id)}
                        className={`cursor-pointer rounded-lg border p-2.5 text-start transition disabled:opacity-45 ${
                          equipped
                            ? 'border-emerald-400 bg-emerald-500/20 text-slate-50'
                            : 'border-slate-700 bg-slate-900/65 text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: opt.colorHex }} />
                          <span className="text-xs font-bold">{arabic ? opt.nameAr : opt.nameEn}</span>
                        </div>
                        <div className="mt-1 text-[10px] font-mono-num text-amber-300">
                          {equipped
                            ? arabic ? 'مُجهز ✓' : 'Equipped ✓'
                            : owned
                              ? arabic ? 'مملوك — تجهيز' : 'Owned — Equip'
                              : `${opt.costCoins} ${arabic ? 'عملة' : 'Coins'}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Fair Loot Guarantee Banner */}
          <div className="mt-5 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5 text-[11px] leading-relaxed text-emerald-100">
            {arabic ? FAIRNESS_RULE_SUMMARY.ar : FAIRNESS_RULE_SUMMARY.en}
          </div>
        </div>
      </div>
    </div>
  );
}

import {
  BUDDY_SKIN_OPTIONS,
  ExplorerAppearance,
  EyewearId,
  HAIR_PALETTE,
  HeadwearId,
  JACKET_PALETTE,
  OUTFIT_OPTIONS,
  PARACHUTE_SKIN_OPTIONS,
  SHOE_OPTIONS,
  SHOE_PALETTE,
  SKIN_PALETTE,
} from '../core/catalog';
import { PlayerHomeState } from '../core/profileStore';

interface CharacterStudioModalProps {
  appearance: ExplorerAppearance;
  homeState?: PlayerHomeState;
  arabic: boolean;
  onChange: (next: ExplorerAppearance) => void;
  onClose: () => void;
}

export function CharacterStudioModal({
  appearance,
  homeState,
  arabic,
  onChange,
  onClose,
}: CharacterStudioModalProps) {
  const headwearOptions: { id: HeadwearId; ar: string; en: string }[] = [
    { id: 'none', ar: 'بدون', en: 'None' },
    { id: 'cap', ar: 'قبعة', en: 'Cap' },
    { id: 'beret', ar: 'بيريه', en: 'Beret' },
    { id: 'helmet', ar: 'خوذة', en: 'Helmet' },
    { id: 'visor', ar: 'خوذة فضاء', en: 'Visor' },
    { id: 'keffiyeh', ar: 'كوفية وعقال', en: 'Keffiyeh' },
    { id: 'hijab', ar: 'حجاب أنيق', en: 'Hijab' },
    { id: 'straw-hat', ar: 'قبعة رحالة', en: 'Sun Hat' },
  ];

  const eyewearOptions: { id: EyewearId; ar: string; en: string }[] = [
    { id: 'none', ar: 'بدون', en: 'None' },
    { id: 'glasses', ar: 'نظارة طبية', en: 'Glasses' },
    { id: 'goggles', ar: 'نظارة مختبر', en: 'Lab Goggles' },
    { id: 'tech-visor', ar: 'عدسة رقمية', en: 'Tech Visor' },
  ];

  const availableShoes = homeState
    ? SHOE_OPTIONS.filter((s) => homeState.unlockedShoes.includes(s.id))
    : SHOE_OPTIONS;
  const availableChutes = homeState
    ? PARACHUTE_SKIN_OPTIONS.filter((p) => homeState.unlockedParachutes.includes(p.id))
    : PARACHUTE_SKIN_OPTIONS;
  const availableBuddies = homeState
    ? BUDDY_SKIN_OPTIONS.filter((b) => homeState.unlockedBuddies.includes(b.id))
    : BUDDY_SKIN_OPTIONS;

  return (
    <div
      dir={arabic ? 'rtl' : 'ltr'}
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-end px-3 pt-16 pb-24 sm:px-4 sm:pt-20 sm:pb-28"
    >
      <div className="rtiqa-scroll pointer-events-auto max-h-full w-full max-w-[375px] overflow-y-auto rounded-xl border border-teal-400/35 bg-[#0e1f27]/97 p-4 shadow-2xl sm:p-5">
        <div className="flex items-center justify-between border-b border-slate-700/60 pb-3">
          <h2 className="text-lg font-bold text-slate-50">
            {arabic ? 'تخصيص الشخصية والمعدات' : 'Explorer Studio'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700"
          >
            {arabic ? 'تم' : 'Done'}
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <div className="mb-1.5 text-xs text-slate-300">{arabic ? 'لون البشرة' : 'Skin Tone'}</div>
            <div className="flex gap-2">
              {SKIN_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onChange({ ...appearance, skinColor: c })}
                  className={`h-8 w-8 cursor-pointer rounded-full border-2 ${
                    appearance.skinColor === c ? 'border-teal-300 scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs text-slate-300">{arabic ? 'لون الشعر' : 'Hair Color'}</div>
            <div className="flex gap-2">
              {HAIR_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onChange({ ...appearance, hairColor: c })}
                  className={`h-8 w-8 cursor-pointer rounded-full border-2 ${
                    appearance.hairColor === c ? 'border-teal-300 scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs text-slate-300">{arabic ? 'زي الشخصية والملابس' : 'Outfit Style'}</div>
            <div className="flex flex-wrap gap-1.5">
              {OUTFIT_OPTIONS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => onChange({ ...appearance, outfitStyle: o.id })}
                  className={`cursor-pointer rounded px-2.5 py-1.5 text-xs font-semibold ${
                    (appearance.outfitStyle ?? 'explorer-jacket') === o.id
                      ? 'bg-teal-500 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {arabic ? o.nameAr : o.nameEn}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs text-slate-300">{arabic ? 'لون السترة والزي' : 'Outfit Jacket'}</div>
            <div className="flex gap-2">
              {JACKET_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onChange({ ...appearance, jacketColor: c })}
                  className={`h-8 w-8 cursor-pointer rounded-full border-2 ${
                    appearance.jacketColor === c ? 'border-teal-300 scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs text-slate-300">{arabic ? 'الأحذية ولونها' : 'Shoes & Tint'}</div>
            <div className="flex flex-wrap gap-1.5">
              {availableShoes.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onChange({ ...appearance, shoeStyle: s.id })}
                  className={`cursor-pointer rounded px-2.5 py-1.5 text-xs font-semibold ${
                    (appearance.shoeStyle ?? 'sneakers') === s.id
                      ? 'bg-teal-500 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {arabic ? s.nameAr : s.nameEn}
                </button>
              ))}
            </div>
            <div className="mt-2 flex gap-1.5">
              {SHOE_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onChange({ ...appearance, shoeColor: c })}
                  className={`h-6 w-6 cursor-pointer rounded-full border-2 ${
                    (appearance.shoeColor ?? '#e2e8f0') === c ? 'border-teal-300 scale-110' : 'border-slate-600'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs text-slate-300">{arabic ? 'القبعة / الخوذة' : 'Headwear'}</div>
            <div className="flex flex-wrap gap-1.5">
              {headwearOptions.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => onChange({ ...appearance, headwear: o.id })}
                  className={`cursor-pointer rounded px-2.5 py-1.5 text-xs font-semibold ${
                    appearance.headwear === o.id
                      ? 'bg-teal-500 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {arabic ? o.ar : o.en}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs text-slate-300">{arabic ? 'النظارات' : 'Eyewear'}</div>
            <div className="flex flex-wrap gap-1.5">
              {eyewearOptions.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => onChange({ ...appearance, eyewear: o.id })}
                  className={`cursor-pointer rounded px-2.5 py-1.5 text-xs font-semibold ${
                    appearance.eyewear === o.id
                      ? 'bg-teal-500 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {arabic ? o.ar : o.en}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs text-slate-300">{arabic ? 'مظلة الهبوط' : 'Parachute Skin'}</div>
            <div className="flex flex-wrap gap-1.5">
              {availableChutes.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onChange({ ...appearance, parachuteSkin: c.id })}
                  className={`cursor-pointer rounded px-2.5 py-1.5 text-xs font-semibold ${
                    (appearance.parachuteSkin ?? 'rtiqa-teal') === c.id
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {arabic ? c.nameAr : c.nameEn}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs text-slate-300">{arabic ? 'الرفيق «رافق»' : 'Buddy Drone Style'}</div>
            <div className="flex flex-wrap gap-1.5">
              {availableBuddies.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onChange({ ...appearance, buddySkin: b.id })}
                  className={`cursor-pointer rounded px-2.5 py-1.5 text-xs font-semibold ${
                    (appearance.buddySkin ?? 'orb-classic') === b.id
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {arabic ? b.nameAr : b.nameEn}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

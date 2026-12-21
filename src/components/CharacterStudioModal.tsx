import {
  ExplorerAppearance,
  EyewearId,
  HAIR_PALETTE,
  HeadwearId,
  JACKET_PALETTE,
  SKIN_PALETTE,
} from '../core/catalog';

interface CharacterStudioModalProps {
  appearance: ExplorerAppearance;
  arabic: boolean;
  onChange: (next: ExplorerAppearance) => void;
  onClose: () => void;
}

export function CharacterStudioModal({
  appearance,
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
  ];

  const eyewearOptions: { id: EyewearId; ar: string; en: string }[] = [
    { id: 'none', ar: 'بدون', en: 'None' },
    { id: 'glasses', ar: 'نظارة طبية', en: 'Glasses' },
    { id: 'goggles', ar: 'نظارة مختبر', en: 'Lab Goggles' },
    { id: 'tech-visor', ar: 'عدسة رقمية', en: 'Tech Visor' },
  ];

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-end p-4">
      <div
        dir={arabic ? 'rtl' : 'ltr'}
        className="pointer-events-auto w-full max-w-[360px] rounded-xl border border-teal-400/30 bg-[#0e1f27]/95 p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-700/60 pb-3">
          <h2 className="text-lg font-bold text-slate-50">
            {arabic ? 'تخصيص الشخصية' : 'Explorer Studio'}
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
            <div className="mb-1.5 text-xs text-slate-300">{arabic ? 'سترة المستكشف' : 'Outfit Jacket'}</div>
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
        </div>
      </div>
    </div>
  );
}

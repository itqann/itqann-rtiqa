import { WeatherMode } from '../core/catalog';
import { DifficultyLevel } from '../core/challenges';
import { GraphicsQuality, TimeMode } from '../core/profileStore';

interface SettingsModalProps {
  difficulty?: DifficultyLevel;
  graphics: GraphicsQuality;
  timeMode: TimeMode;
  weatherMode: WeatherMode;
  audioMuted: boolean;
  touchScale: number;
  touchOpacity: number;
  touchHandedness?: 'right' | 'left';
  touchActionOffsetX?: number;
  touchActionOffsetY?: number;
  aimAssistStrength?: number;
  cameraSensitivity: number;
  arabic: boolean;
  onDifficultyChange?: (d: DifficultyLevel) => void;
  onGraphicsChange: (g: GraphicsQuality) => void;
  onTimeModeChange: (t: TimeMode) => void;
  onWeatherModeChange: (w: WeatherMode) => void;
  onToggleAudio: () => void;
  onTouchScaleChange: (s: number) => void;
  onTouchOpacityChange: (o: number) => void;
  onTouchHandednessChange?: (h: 'right' | 'left') => void;
  onTouchActionOffsetChange?: (x: number, y: number) => void;
  onAimAssistChange?: (a: number) => void;
  onOpenOnboarding?: () => void;
  onCameraSensitivityChange: (c: number) => void;
  onRequestFullscreen: () => void;
  onToggleLang: () => void;
  onClose: () => void;
}

export function SettingsModal({
  difficulty = 'scholar',
  graphics,
  timeMode,
  weatherMode,
  audioMuted,
  touchScale,
  touchOpacity,
  touchHandedness = 'right',
  touchActionOffsetX = 0,
  touchActionOffsetY = 0,
  aimAssistStrength = 0.55,
  cameraSensitivity,
  arabic,
  onDifficultyChange,
  onGraphicsChange,
  onTimeModeChange,
  onWeatherModeChange,
  onToggleAudio,
  onTouchScaleChange,
  onTouchOpacityChange,
  onTouchHandednessChange,
  onTouchActionOffsetChange,
  onAimAssistChange,
  onOpenOnboarding,
  onCameraSensitivityChange,
  onRequestFullscreen,
  onToggleLang,
  onClose,
}: SettingsModalProps) {
  const gfxOpts: { id: GraphicsQuality; ar: string; en: string; descAr: string; descEn: string }[] = [
    { id: 'low', ar: 'منخفض', en: 'Low', descAr: 'أقصى سلاسة', descEn: 'Max FPS' },
    { id: 'medium', ar: 'متوسط', en: 'Medium', descAr: 'متوازن', descEn: 'Balanced' },
    { id: 'high', ar: 'عالٍ', en: 'High', descAr: 'ظلال وماء', descEn: 'Shadows' },
    { id: 'ultra', ar: 'فائق', en: 'Ultra', descAr: 'أعلى دقة', descEn: 'Peak Res' },
  ];

  const timeOpts: { id: TimeMode; ar: string; en: string }[] = [
    { id: 'auto', ar: 'تلقائي', en: 'Auto' },
    { id: 'dawn', ar: 'الفجر', en: 'Dawn' },
    { id: 'noon', ar: 'النهار', en: 'Noon' },
    { id: 'sunset', ar: 'الغروب', en: 'Sunset' },
    { id: 'night', ar: 'الليل', en: 'Night' },
  ];

  const weatherOpts: { id: WeatherMode; ar: string; en: string }[] = [
    { id: 'auto', ar: 'تلقائي', en: 'Auto' },
    { id: 'clear', ar: 'صحو', en: 'Clear' },
    { id: 'breeze', ar: 'نسيم', en: 'Breeze' },
    { id: 'rain', ar: 'مطر', en: 'Rain' },
    { id: 'fog', ar: 'ضباب', en: 'Fog' },
  ];

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060f14]/82 p-3">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={arabic ? 'الإعدادات والأداء والتحكم' : 'Settings, Graphics & Touch'}
        dir={arabic ? 'rtl' : 'ltr'}
        className="rtiqa-scroll max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-xl border border-teal-400/30 bg-[#0e1f27] p-4 shadow-2xl sm:p-5"
      >
        <div className="flex items-center justify-between border-b border-slate-700/60 pb-3">
          <h2 className="text-base font-bold text-slate-50 sm:text-lg">
            {arabic ? 'الإعدادات والأداء والتحكم' : 'Settings, Graphics & Touch'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={arabic ? 'إغلاق الإعدادات' : 'Close Settings'}
            className="cursor-pointer rounded bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700"
          >
            {arabic ? 'إغلاق' : 'Close'}
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          {onDifficultyChange && (
            <div>
              <div className="mb-1.5 text-xs font-semibold text-slate-300">
                {arabic ? 'مستوى التحديات العلمية (حسب العمر والخبرة)' : 'Science Challenge Tier (Age & Skill)'}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'explorer' as const, ar: 'مستكشف', en: 'Explorer', descAr: 'أعمار 7–11', descEn: 'Ages 7–11' },
                  { id: 'scholar' as const, ar: 'باحث', en: 'Scholar', descAr: 'أعمار 12–16', descEn: 'Ages 12–16' },
                  { id: 'master' as const, ar: 'خبير', en: 'Master', descAr: 'متقدم 17+', descEn: 'Advanced 17+' },
                ].map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => onDifficultyChange(lvl.id)}
                    className={`cursor-pointer rounded py-2 text-center transition ${
                      difficulty === lvl.id
                        ? 'bg-emerald-400 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold">{arabic ? lvl.ar : lvl.en}</div>
                    <div className={`text-[9px] ${difficulty === lvl.id ? 'text-slate-900' : 'text-slate-400'}`}>
                      {arabic ? lvl.descAr : lvl.descEn}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-300">
              {arabic ? 'جودة الرسومات والأداء (4 مستويات)' : 'Graphics Quality (4 Tiers)'}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {gfxOpts.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onGraphicsChange(g.id)}
                  className={`cursor-pointer rounded py-2 text-center transition ${
                    graphics === g.id
                      ? 'bg-teal-500 text-slate-950 font-bold'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold">{arabic ? g.ar : g.en}</div>
                  <div className={`text-[9px] ${graphics === g.id ? 'text-slate-900' : 'text-slate-400'}`}>
                    {arabic ? g.descAr : g.descEn}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-300">
              {arabic ? 'تعاقب الليل والنهار' : 'Time of Day'}
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {timeOpts.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onTimeModeChange(t.id)}
                  className={`cursor-pointer rounded py-2 text-[11px] font-semibold ${
                    timeMode === t.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {arabic ? t.ar : t.en}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-300">
              {arabic ? 'الطقس الديناميكي' : 'Dynamic Weather'}
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {weatherOpts.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onWeatherModeChange(w.id)}
                  className={`cursor-pointer rounded py-2 text-[11px] font-semibold ${
                    weatherMode === w.id
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {arabic ? w.ar : w.en}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 rounded-lg border border-slate-700/60 bg-slate-900/50 p-3">
            <div className="text-xs font-semibold text-slate-200">
              {arabic ? 'عصا التحكم واللمس والكاميرا' : 'Joystick, Touch & Camera'}
            </div>
            <label className="flex items-center justify-between gap-3 text-[11px] text-slate-300">
              <span>{arabic ? 'حجم الأزرار والعصا' : 'Controls Scale'}</span>
              <input
                type="range"
                min={0.7}
                max={1.35}
                step={0.05}
                value={touchScale}
                onChange={(e) => onTouchScaleChange(Number(e.target.value))}
                className="flex-1 accent-teal-400"
              />
              <span className="w-10 text-end font-mono-num">{Math.round(touchScale * 100)}%</span>
            </label>
            <label className="flex items-center justify-between gap-3 text-[11px] text-slate-300">
              <span>{arabic ? 'شفافية اللمس' : 'Touch Opacity'}</span>
              <input
                type="range"
                min={0.4}
                max={1.0}
                step={0.05}
                value={touchOpacity}
                onChange={(e) => onTouchOpacityChange(Number(e.target.value))}
                className="flex-1 accent-teal-400"
              />
              <span className="w-10 text-end font-mono-num">{Math.round(touchOpacity * 100)}%</span>
            </label>
            <label className="flex items-center justify-between gap-3 text-[11px] text-slate-300">
              <span>{arabic ? 'حساسية الكاميرا' : 'Camera Sensitivity'}</span>
              <input
                type="range"
                min={0.5}
                max={1.8}
                step={0.05}
                value={cameraSensitivity}
                onChange={(e) => onCameraSensitivityChange(Number(e.target.value))}
                className="flex-1 accent-sky-400"
              />
              <span className="w-10 text-end font-mono-num">{Math.round(cameraSensitivity * 100)}%</span>
            </label>
            {onAimAssistChange && (
              <label className="flex items-center justify-between gap-3 text-[11px] text-slate-300">
                <span>{arabic ? 'مساعدة التصويب العادلة' : 'Fair Aim Assist'}</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={aimAssistStrength}
                  onChange={(e) => onAimAssistChange(Number(e.target.value))}
                  className="flex-1 accent-emerald-400"
                />
                <span className="w-10 text-end font-mono-num">{Math.round(aimAssistStrength * 100)}%</span>
              </label>
            )}
            {onTouchHandednessChange && (
              <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-300">
                <span>{arabic ? 'تبديل مواضع التحكم (لليمين/اليسار)' : 'Mobile Layout Handedness'}</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => onTouchHandednessChange('right')}
                    className={`cursor-pointer rounded px-2.5 py-1 text-[10px] font-bold ${
                      touchHandedness === 'right' ? 'bg-teal-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {arabic ? 'قياسي' : 'Right'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onTouchHandednessChange('left')}
                    className={`cursor-pointer rounded px-2.5 py-1 text-[10px] font-bold ${
                      touchHandedness === 'left' ? 'bg-teal-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {arabic ? 'أعسر' : 'Left'}
                  </button>
                </div>
              </div>
            )}
            {onTouchActionOffsetChange && (
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <label className="flex items-center gap-1.5 text-[10px] text-slate-300">
                  <span className="whitespace-nowrap">{arabic ? 'إزاحة X' : 'Offset X'}</span>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    step={4}
                    value={touchActionOffsetX}
                    onChange={(e) => onTouchActionOffsetChange(Number(e.target.value), touchActionOffsetY)}
                    className="w-full accent-amber-400"
                  />
                </label>
                <label className="flex items-center gap-1.5 text-[10px] text-slate-300">
                  <span className="whitespace-nowrap">{arabic ? 'إزاحة Y' : 'Offset Y'}</span>
                  <input
                    type="range"
                    min={-20}
                    max={40}
                    step={4}
                    value={touchActionOffsetY}
                    onChange={(e) => onTouchActionOffsetChange(touchActionOffsetX, Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onRequestFullscreen}
              className="cursor-pointer rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-2 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
            >
              {arabic ? 'ملء الشاشة أفقيًا' : 'Fullscreen'}
            </button>
            <button
              type="button"
              onClick={onToggleAudio}
              className={`cursor-pointer rounded-lg px-2.5 py-2 text-[11px] font-semibold ${
                audioMuted ? 'bg-rose-500/20 text-rose-200' : 'bg-teal-500/25 text-teal-200'
              }`}
            >
              {audioMuted ? (arabic ? 'الصوت: مكتوم' : 'SFX: Off') : arabic ? 'الصوت: مفعّل' : 'SFX: On'}
            </button>
            <button
              type="button"
              onClick={onToggleLang}
              className="cursor-pointer rounded-lg bg-slate-700 px-2.5 py-2 text-[11px] font-semibold text-slate-100 hover:bg-teal-600"
            >
              {arabic ? 'English' : 'العربية'}
            </button>
          </div>

          {onOpenOnboarding && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOnboarding();
              }}
              className="w-full cursor-pointer rounded-lg border border-teal-400/40 bg-teal-500/15 py-2 text-xs font-bold text-teal-200 hover:bg-teal-500/25"
            >
              🎓 {arabic ? 'إعادة جولة البداية السريعة' : 'Replay First-Time Guide'}
            </button>
          )}

          <div className="space-y-1 rounded-lg border border-slate-700/60 bg-slate-900/50 p-3 text-[11px] text-slate-300">
            <div className="font-semibold text-slate-100">
              {arabic ? 'مفاتيح التحكم' : 'Controls'}
            </div>
            <div>
              {arabic
                ? 'WASD / عصا التحكم: الحركة · سحب اليمين: الكاميرا · Shift: جري · Space: قفز / مظلة'
                : 'WASD / Joystick: Move · Drag right side: Camera · Shift: Sprint · Space: Jump / Chute'}
            </div>
            <div>
              {arabic
                ? '1-4: قدرات علمية · Q: تبديل التناغم (فيزياء/بصريات/طاقة) · R: نبضة الإلهام · T: معايرة مختبرية'
                : '1–4: Abilities · Q: Switch Resonance · R: Eureka Pulse · T: Lab Calibration'}
            </div>
            <div>
              {arabic
                ? 'E: التقاط / إنقاذ / استدعاء / مواجهة · G: حمل زميل · V: مركبة/قارب · F: إشارة · M: خريطة · I: حقيبة'
                : 'E: Loot / Revive / Recall / Duel · G: Carry · V: Vehicle/Boat · F: Ping · M: Map · I: Bag'}
            </div>
          </div>

          <div className="rounded-lg border border-amber-400/25 bg-amber-500/10 p-2.5 text-[10px] leading-relaxed text-amber-100/90">
            {arabic
              ? 'الشفافية التقنية: تعمل الغرف المباشرة والتصنيفات والبطولات عبر خادم Node.js + WebSocket حقيقي دون خدمات مدفوعة، وتدعم التثبيت كـ PWA أو APK عبر Capacitor. التخزين الدائم العالمي يتطلب ربط قاعدة بيانات خارجية (مثل خادم رتقاء أو Firebase).'
              : 'Transparency: Live rooms, rankings, and tournaments run on a real Node.js + WebSocket server with zero paid services, ready for PWA & Capacitor APK. Durable multi-region accounts require an external DB (Rtiqa backend or Firebase).'}
          </div>
        </div>
      </div>
    </div>
  );
}

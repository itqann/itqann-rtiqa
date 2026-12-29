import { WeatherMode } from '../core/catalog';
import { DifficultyLevel } from '../core/challenges';
import {
  AGE_SAFETY_BRACKETS,
  AgeSafetyBracket,
  CHALLENGE_LEVEL_META,
  getServerStatusDisplay,
  ServerConnectionState,
} from '../core/deviceAndHudConfig';
import { GraphicsQuality, TimeMode } from '../core/profileStore';

interface SettingsModalProps {
  difficulty?: DifficultyLevel;
  ageBracket?: AgeSafetyBracket;
  connectionState?: ServerConnectionState;
  isTouch?: boolean;
  graphics: GraphicsQuality;
  timeMode: TimeMode;
  weatherMode: WeatherMode;
  audioMuted: boolean;
  audioMaster?: number;
  audioSfx?: number;
  audioMusic?: number;
  audioTutorVoice?: number;
  touchScale: number;
  touchOpacity: number;
  touchHandedness?: 'right' | 'left';
  touchActionOffsetX?: number;
  touchActionOffsetY?: number;
  aimAssistStrength?: number;
  cameraSensitivity: number;
  arabic: boolean;
  onDifficultyChange?: (d: DifficultyLevel) => void;
  onAgeBracketChange?: (b: AgeSafetyBracket) => void;
  onRetryConnection?: () => void;
  onGraphicsChange: (g: GraphicsQuality) => void;
  onTimeModeChange: (t: TimeMode) => void;
  onWeatherModeChange: (w: WeatherMode) => void;
  onToggleAudio: () => void;
  onAudioMixChange?: (channel: 'master' | 'sfx' | 'music' | 'tutorVoice', value: number) => void;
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
  ageBracket = 'child',
  connectionState = 'offline_unreachable',
  isTouch = false,
  graphics,
  timeMode,
  weatherMode,
  audioMuted,
  audioMaster = 0.8,
  audioSfx = 0.85,
  audioMusic = 0.55,
  audioTutorVoice = 0.9,
  touchScale,
  touchOpacity,
  touchHandedness = 'right',
  touchActionOffsetX = 0,
  touchActionOffsetY = 0,
  aimAssistStrength = 0.55,
  cameraSensitivity,
  arabic,
  onDifficultyChange,
  onAgeBracketChange,
  onRetryConnection,
  onGraphicsChange,
  onTimeModeChange,
  onWeatherModeChange,
  onToggleAudio,
  onAudioMixChange,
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
    { id: 'auto', ar: 'تلقائي', en: 'Auto', descAr: 'تكيفي ذكي', descEn: 'Adaptive' },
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
          {/* Server Connection Status & Honest Retry Card */}
          {(() => {
            const status = getServerStatusDisplay(connectionState, arabic);
            return (
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
                  status.tone === 'ok'
                    ? 'border-emerald-400/40 bg-emerald-500/10'
                    : status.tone === 'checking'
                      ? 'border-sky-400/40 bg-sky-500/10'
                      : 'border-amber-400/40 bg-amber-500/10'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-slate-100">{status.label}</div>
                  <div className="mt-0.5 text-[10px] leading-relaxed text-slate-300">{status.detail}</div>
                </div>
                {status.canRetry && onRetryConnection && (
                  <button
                    type="button"
                    onClick={onRetryConnection}
                    className="min-h-[38px] cursor-pointer rounded-lg border border-amber-300/60 bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
                  >
                    {arabic ? 'إعادة المحاولة' : 'Retry'}
                  </button>
                )}
              </div>
            );
          })()}

          {onDifficultyChange && (
            <div>
              <div className="mb-1.5 text-xs font-semibold text-slate-300">
                {arabic
                  ? 'مستوى التحدي العلمي (متاح للجميع دون ربط بالعمر)'
                  : 'Educational Challenge Level (Open to All Ages)'}
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                {CHALLENGE_LEVEL_META.map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => onDifficultyChange(lvl.id)}
                    className={`min-h-[46px] cursor-pointer rounded-lg px-2 py-2 text-center transition ${
                      difficulty === lvl.id
                        ? 'bg-emerald-400 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold">{arabic ? lvl.titleAr : lvl.titleEn}</div>
                    <div className={`text-[10px] ${difficulty === lvl.id ? 'text-slate-900' : 'text-slate-400'}`}>
                      {arabic ? lvl.subtitleAr : lvl.subtitleEn}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {onAgeBracketChange && (
            <div>
              <div className="mb-1.5 text-xs font-semibold text-slate-300">
                {arabic
                  ? 'إعدادات الأمان والخصوصية (لا تقيّد مستواك العلمي)'
                  : 'Safety & Privacy Mode (Does Not Restrict Difficulty)'}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {AGE_SAFETY_BRACKETS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onAgeBracketChange(b.id)}
                    className={`min-h-[42px] cursor-pointer rounded-lg px-2 py-2 text-center text-xs font-bold transition ${
                      ageBracket === b.id
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {arabic ? b.badgeAr : b.badgeEn}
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

          {onAudioMixChange && (
            <div data-testid="audio-mixer-card" className="space-y-2 rounded-lg border border-teal-500/30 bg-slate-900/50 p-3">
              <div className="text-xs font-semibold text-teal-200">
                {arabic ? 'مستويات الصوت المستقلة والمحيط' : 'Independent Audio & Spatial Mixer'}
              </div>
              {([
                { key: 'master' as const, val: audioMaster, ar: 'الصوت الرئيسي', en: 'Master Volume', accent: 'accent-teal-400' },
                { key: 'music' as const, val: audioMusic, ar: 'البيئة والطبيعة والمدينة', en: 'Music & Ambience', accent: 'accent-emerald-400' },
                { key: 'sfx' as const, val: audioSfx, ar: 'المؤثرات والمركبات والقتال', en: 'SFX & Vehicles', accent: 'accent-amber-400' },
                { key: 'tutorVoice' as const, val: audioTutorVoice, ar: 'صوت المعلم الذكي «رافق»', en: 'Smart Tutor Voice', accent: 'accent-sky-400' },
              ]).map((ch) => (
                <label key={ch.key} className="flex items-center justify-between gap-3 text-[11px] text-slate-300">
                  <span className="min-w-[125px]">{arabic ? ch.ar : ch.en}</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={ch.val}
                    onChange={(e) => onAudioMixChange(ch.key, Number(e.target.value))}
                    className={`flex-1 ${ch.accent}`}
                  />
                  <span className="w-10 text-end font-mono-num">{Math.round(ch.val * 100)}%</span>
                </label>
              ))}
            </div>
          )}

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

          <div className="space-y-1.5 rounded-lg border border-slate-700/60 bg-slate-900/50 p-3 text-[11px] text-slate-300">
            <div className="font-semibold text-slate-100">
              {isTouch
                ? arabic ? 'إرشادات التحكم باللمس' : 'Touch Controls Guide'
                : arabic ? 'مفاتيح التحكم' : 'Controls'}
            </div>
            {isTouch ? (
              <>
                <div>
                  {arabic
                    ? 'عصا اليسار: الحركة والجري التلقائي · سحب الشاشة باليمين: توجيه الكاميرا بسلاسة'
                    : 'Left Thumb Stick: Move & Sprint · Right Screen Drag: Smooth Camera Orbit'}
                </div>
                <div>
                  {arabic
                    ? 'أزرار اليمين: قفز وجري وانحناء والتفاعل · الشريط السفلي: القدرات العلمية والمختبر والمعلم رافق'
                    : 'Right Thumb Buttons: Jump, Run, Crouch & Interact · Bottom Bar: Abilities, Lab & Rafeq Tutor'}
                </div>
              </>
            ) : (
              <>
                <div>
                  {arabic
                    ? 'WASD / عصا التحكم: الحركة · سحب الشاشة: الكاميرا · Shift: جري · Space: قفز / مظلة'
                    : 'WASD / Joystick: Move · Drag screen: Camera · Shift: Sprint · Space: Jump / Chute'}
                </div>
                <div>
                  {arabic
                    ? '1–4: قدرات علمية · Q: تبديل التناغم · R: نبضة الإلهام · T: معايرة مختبرية'
                    : '1–4: Abilities · Q: Switch Resonance · R: Eureka Pulse · T: Lab Calibration'}
                </div>
                <div>
                  {arabic
                    ? 'E: تفاعل/مواجهة · G: حمل زميل · V: مركبة/قطار · F: إشارة · M: خريطة · B: المعلم رافق'
                    : 'E: Interact/Duel · G: Carry · V: Vehicle/Train · F: Ping · M: Map · B: Rafeq Tutor'}
                </div>
              </>
            )}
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

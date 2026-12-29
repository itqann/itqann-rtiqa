import { AppLang, translateUI } from './i18n';
import { DifficultyLevel } from './challenges';

export type ViewportClass = 'phone-portrait' | 'phone-landscape' | 'tablet' | 'desktop';

export type ServerConnectionState =
  | 'checking'
  | 'online'
  | 'offline_standalone'
  | 'offline_unreachable';

export type AgeSafetyBracket = 'child' | 'teen' | 'adult';

export interface DeviceProfileInput {
  viewportWidth: number;
  viewportHeight: number;
  pointerCoarse: boolean;
  maxTouchPoints: number;
}

export interface TouchDockLayout {
  dockDir: 'ltr';
  joystickSide: 'left' | 'right';
  actionsSide: 'left' | 'right';
}

export interface AgeSafetyMeta {
  readonly id: AgeSafetyBracket;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly badgeAr: string;
  readonly badgeEn: string;
  readonly descAr: string;
  readonly descEn: string;
}

export const AGE_SAFETY_BRACKETS: readonly AgeSafetyMeta[] = [
  {
    id: 'child',
    labelAr: 'دون 13 سنة — حماية قصوى',
    labelEn: 'Under 13 — Strict Child Safety',
    badgeAr: 'أمان الأطفال',
    badgeEn: 'Child Safe',
    descAr: 'دردشة مقيدة بعبارات آمنة، دون بيانات شخصية، ومواءمة تربوية كاملة (يمكنك اختيار أي مستوى علمي).',
    descEn: 'Preset-only safe interaction, zero personal data, and full child protection across any challenge tier.',
  },
  {
    id: 'teen',
    labelAr: '13–17 سنة — وضع آمن متوازن',
    labelEn: '13–17 — Teen Safe Mode',
    badgeAr: 'وضع آمن',
    badgeEn: 'Teen Safe',
    descAr: 'حماية من المحتوى غير الملائم ودردشة مقننة مع وصول كامل للتحديات التنافسية.',
    descEn: 'Moderated social presets with full competitive arena access.',
  },
  {
    id: 'adult',
    labelAr: '18+ سنة — حساب مستكشف بالغ',
    labelEn: '18+ — Adult Explorer',
    badgeAr: 'مستكشف 18+',
    badgeEn: 'Adult 18+',
    descAr: 'إعدادات أمان البالغين مع احترام الخصوصية الكاملة وعدم فرض قيود تعليمية.',
    descEn: 'Standard explorer safety controls with zero educational restrictions.',
  },
] as const;

export interface ChallengeLevelMeta {
  readonly id: DifficultyLevel;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly subtitleAr: string;
  readonly subtitleEn: string;
  readonly descAr: string;
  readonly descEn: string;
}

/**
 * Pure skill/challenge classification — completely decoupled from player age.
 * Any explorer of any age may choose Foundation (From Zero), Applied, or Mastery.
 */
export const CHALLENGE_LEVEL_META: readonly ChallengeLevelMeta[] = [
  {
    id: 'explorer',
    titleAr: 'المستوى التأسيسي (من الصفر)',
    titleEn: 'Foundation (From Zero)',
    subtitleAr: 'لكل الأعمار · خطوة بخطوة',
    subtitleEn: 'All Ages · Step-by-Step',
    descAr: 'مناسب لمن يبدأ من الصفر أو يراجع الأساسيات بتلميحات واضحة.',
    descEn: 'Starts from fundamentals with clear hints — open to learners of any age.',
  },
  {
    id: 'scholar',
    titleAr: 'المستوى التطبيقي (متوسط)',
    titleEn: 'Applied (Intermediate)',
    subtitleAr: 'تطبيق وتجارب متوازنة',
    subtitleEn: 'Balanced Labs & Duels',
    descAr: 'تحديات تجمع بين الفهم والتحليل العلمي وسرعة البديهة.',
    descEn: 'Balanced scientific experiments, logic puzzles, and tactical duels.',
  },
  {
    id: 'master',
    titleAr: 'المستوى المتقدم (تنافسي)',
    titleEn: 'Mastery (Advanced)',
    subtitleAr: 'تحدٍ عالٍ ومواقف غير مألوفة',
    subtitleEn: 'High-Speed Arena & Novel Labs',
    descAr: 'مسائل مركّبة ومواقف جديدة بوتيرة سريعة دون تلميحات جاهزة.',
    descEn: 'Complex multi-step scenarios and rapid arena timing.',
  },
] as const;

export function classifyViewport(width: number, height: number): ViewportClass {
  const safeW = Math.max(1, Math.round(width || 0));
  const safeH = Math.max(1, Math.round(height || 0));
  if (safeH <= 540 && safeW > safeH && safeW <= 1050) {
    return 'phone-landscape';
  }
  if (safeW < 640) {
    return 'phone-portrait';
  }
  if (safeW < 1024) {
    return 'tablet';
  }
  return 'desktop';
}

export function isTouchPrimaryDevice(input?: Partial<DeviceProfileInput>): boolean {
  const w = input?.viewportWidth ?? 1280;
  const h = input?.viewportHeight ?? 800;
  const pointerCoarse = Boolean(input?.pointerCoarse);
  const maxTouchPoints = input?.maxTouchPoints ?? 0;
  const vp = classifyViewport(w, h);
  if (pointerCoarse) return true;
  if (maxTouchPoints > 0 && vp !== 'desktop') return true;
  return vp === 'phone-portrait' || vp === 'phone-landscape';
}

/**
 * Prevents CSS `dir="rtl"` from mirroring physical thumb controls.
 * Physical thumb dock MUST stay `dir="ltr"`, reversing only on explicit left-handed preference.
 */
export function resolveTouchDockOrder(handedness: 'right' | 'left'): TouchDockLayout {
  if (handedness === 'left') {
    return {
      dockDir: 'ltr',
      joystickSide: 'right',
      actionsSide: 'left',
    };
  }
  return {
    dockDir: 'ltr',
    joystickSide: 'left',
    actionsSide: 'right',
  };
}

/**
 * Strips PC keyboard bracket/paren hints such as `(Space)`, `[Tab]`, `[1]` on touch devices.
 */
export function formatActionLabel(
  langOrArabic: AppLang | boolean,
  isTouch: boolean,
  labelAr: string,
  labelEn: string,
  keyHint?: string,
): string {
  const base =
    typeof langOrArabic === 'boolean'
      ? langOrArabic
        ? labelAr
        : labelEn
      : langOrArabic === 'ar'
        ? labelAr
        : translateUI(langOrArabic, labelAr, labelEn);
  if (isTouch || !keyHint) return base;
  return `${base} ${keyHint}`;
}

/**
 * Removes PC keycap tokens (`[1-4]`, `[C]`, `[Tab]`, `(M)`, `(Space)`) and rewrites WASD cues
 * when displaying dynamic engine banners/callouts on touch viewports.
 */
export function stripKeyboardHintsForTouch(text: string, isTouch: boolean): string {
  if (!isTouch || !text) return text;
  return text
    .replace(/\s*بـ\s*\[?(?:Tab|WASD)\]?/gi, ' من الشريط')
    .replace(/\s*(?:with|via|press)\s+WASD\b/gi, ' with the thumbstick')
    .replace(/\s*press\s+\[(?:1-4|Tab|Q|T|B|R|C|X|E|V|H|O|G)\]\s*(?:to)?/gi, ' tap ')
    .replace(/\s*\[(1-4|1|2|3|4|Tab|Q|T|B|R|C|X|E|V|H|O|G)\]/gi, '')
    .replace(/\s*\((M|Space|V|F|H|O|G|E)\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([!.,،؟])/g, '$1')
    .trim();
}

export function isJsonHttpResponse(contentType: string | null | undefined, status: number): boolean {
  if (status < 200 || status >= 300) return false;
  if (!contentType) return false;
  const ct = contentType.toLowerCase();
  return ct.includes('application/json') || ct.includes('+json');
}

export function detectNativeStandaloneShell(
  locationLike?: { protocol?: string; hostname?: string; port?: string },
  configuredApiBase?: string,
): boolean {
  if (configuredApiBase && configuredApiBase.trim().length > 0) return false;
  if (!locationLike) return false;
  const proto = String(locationLike.protocol || '').toLowerCase();
  if (proto === 'capacitor:' || proto === 'file:') return true;
  const host = String(locationLike.hostname || '').toLowerCase();
  const port = String(locationLike.port || '');
  // Capacitor WebView uses https://localhost or http://localhost without a dev port
  if ((host === 'localhost' || host === '127.0.0.1') && port === '') {
    return true;
  }
  return false;
}

export function resolveServerConnectionState(input: {
  checking: boolean;
  wsConnected: boolean;
  apiReachable: boolean;
  standaloneNoBackend: boolean;
}): ServerConnectionState {
  if (input.wsConnected) return 'online';
  if (input.checking) return 'checking';
  if (input.standaloneNoBackend && !input.apiReachable) return 'offline_standalone';
  if (input.apiReachable) return 'checking';
  return 'offline_unreachable';
}

export function getServerStatusDisplay(
  state: ServerConnectionState,
  arabic: boolean,
): {
  label: string;
  shortLabel: string;
  detail: string;
  tone: 'ok' | 'checking' | 'offline';
  canRetry: boolean;
} {
  if (state === 'online') {
    return {
      label: arabic ? 'متصل بالخادم المباشر' : 'Live Server Connected',
      shortLabel: arabic ? 'متصل' : 'Online',
      detail: arabic
        ? 'المزامنة الحية والغرف العالمية والبطولات متاحة الآن.'
        : 'Live rooms, rankings, and co-op sync are active.',
      tone: 'ok',
      canRetry: false,
    };
  }
  if (state === 'checking') {
    return {
      label: arabic ? 'جارٍ التحقق من الخادم...' : 'Checking server...',
      shortLabel: arabic ? 'فحص...' : 'Checking...',
      detail: arabic
        ? 'يتم اختبار الاتصال بالخادم؛ اللعب الفردي والتدريب متاحان فورًا.'
        : 'Checking server availability; local play is ready.',
      tone: 'checking',
      canRetry: false,
    };
  }
  if (state === 'offline_standalone') {
    return {
      label: arabic ? 'وضع محلي — نسخة مستقلة دون خادم' : 'Offline Local Mode — Standalone App',
      shortLabel: arabic ? 'وضع محلي' : 'Local Mode',
      detail: arabic
        ? 'التدريب واللعب الفردي والأكاديمية والمنزل وتخصيص الشخصية تعمل بالكامل دون إنترنت. الغرف الجماعية تتطلب عنوان خادم.'
        : 'Solo play, free explore, academy, home & studio work fully offline. Live multiplayer requires a configured server URL.',
      tone: 'offline',
      canRetry: true,
    };
  }
  return {
    label: arabic ? 'وضع محلي — تعذّر الوصول للخادم' : 'Offline Mode — Server Unreachable',
    shortLabel: arabic ? 'غير متصل' : 'Offline',
    detail: arabic
      ? 'يمكنك اللعب محليًا وحفظ تقدمك الآن، وإعادة المحاولة عند توفر الاتصال بالخادم.'
      : 'Play and progress locally now; retry connecting when the server is reachable.',
    tone: 'offline',
    canRetry: true,
  };
}

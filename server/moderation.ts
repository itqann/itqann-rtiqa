import crypto from 'crypto';

/**
 * Rtiqa World — Arabic & English Child-Safe Content Moderation
 * Pure, dependency-free module usable on server and in unit tests.
 * - Normalizes Arabic diacritics, alef/taa-marbuta/yaa variants, repeated chars & leetspeak.
 * - Matches whole words/tokens so legitimate words like "skill" are NEVER falsely flagged.
 * - Redacts/blocks PII patterns (emails, phone numbers, URLs) to protect minors.
 */

export interface ModerationResult {
  allowed: boolean;
  reason?: 'blocked_word' | 'contains_pii' | 'contains_url' | 'too_short';
  matched?: string;
}

const ENGLISH_BLOCKED_TOKENS = new Set([
  'admin', 'administrator', 'moderator', 'staff',
  'hate', 'kill', 'killer', 'murder', 'weapon', 'gun', 'knife', 'bomb', 'shoot',
  'sex', 'sexy', 'porn', 'nude', 'nsfw', 'drugs', 'cocaine', 'weed',
  'spam', 'scam', 'phish', 'hack', 'cheat', 'idiot', 'stupid', 'trash', 'loser', 'bullies',
  'suicide', 'selfharm',
]);

const ARABIC_BLOCKED_TOKENS = new Set([
  'ادمن', 'مشرف', 'مراقب',
  'قتل', 'اقتل', 'سلاح', 'مسدس', 'بندقيه', 'قنبله', 'انتحار', 'مخدرات',
  'جنس', 'اباحي', 'عاري',
  'احتيال', 'نصاب', 'هاك', 'تهكير', 'غبي', 'احمق', 'حقير', 'كلب', 'حمار', 'ملعون', 'لعنه',
  'شتم', 'سب', 'كراهيه', 'عنف',
]);

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const URL_RE = /(?:https?:\/\/|www\.|discord\.gg\/|t\.me\/|wa\.me\/|bit\.ly\/)/i;
const PHONE_RE = /(?:\+?\d[\s\-().]*){8,}/;

export function normalizeForModeration(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKC')
    // Strip Arabic diacritics & tatweel
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    // Normalize Arabic letters
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ؤ/g, 'و')
    // Common leetspeak normalization
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    // Collapse 3+ repeated characters (e.g. "kiiiill" -> "kiill")
    .replace(/(.)\1{2,}/g, '$1$1');
}

function tokenize(normalized: string): string[] {
  return normalized
    .split(/[^\p{L}\p{N}]+/u)
    .map((t) => t.trim())
    .filter(Boolean);
}

export function checkTextSafety(raw: string, opts?: { allowShort?: boolean }): ModerationResult {
  const trimmed = String(raw ?? '').trim();
  if (!opts?.allowShort && trimmed.length < 2) {
    return { allowed: false, reason: 'too_short' };
  }
  if (EMAIL_RE.test(trimmed)) return { allowed: false, reason: 'contains_pii', matched: 'email' };
  if (URL_RE.test(trimmed)) return { allowed: false, reason: 'contains_url', matched: 'url' };
  if (PHONE_RE.test(trimmed)) return { allowed: false, reason: 'contains_pii', matched: 'phone' };

  const normalized = normalizeForModeration(trimmed);
  const tokens = tokenize(normalized);
  for (const tok of tokens) {
    // Also check collapsed double-letter variant for evasions like "kiill" -> "kil"
    const single = tok.replace(/(.)\1+/g, '$1');
    if (
      ENGLISH_BLOCKED_TOKENS.has(tok) ||
      ARABIC_BLOCKED_TOKENS.has(tok) ||
      (tok.length >= 4 && (ENGLISH_BLOCKED_TOKENS.has(single) || ARABIC_BLOCKED_TOKENS.has(single)))
    ) {
      return { allowed: false, reason: 'blocked_word', matched: tok };
    }
  }
  return { allowed: true };
}

export function sanitizeDisplayName(raw: unknown): string {
  const cleaned = String(raw ?? '')
    .replace(/[^\p{L}\p{N}\s\-_]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
  if (cleaned.length < 2) return `Explorer-${crypto.randomInt(100, 999)}`;
  const check = checkTextSafety(cleaned);
  if (!check.allowed) {
    return `Scholar-${crypto.randomInt(100, 999)}`;
  }
  return cleaned;
}

export function sanitizeClubDescription(raw: unknown): { ok: boolean; value: string; reason?: string } {
  const cleaned = String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
  if (!cleaned) {
    return { ok: true, value: 'نادي علمي وتعاوني في عالم رتقاء.' };
  }
  const check = checkTextSafety(cleaned, { allowShort: true });
  if (!check.allowed) {
    return { ok: false, value: '', reason: check.reason };
  }
  return { ok: true, value: cleaned };
}

export function sanitizeFeedAnnouncement(raw: unknown): { ok: boolean; value: string; reason?: string } {
  const cleaned = String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
  if (cleaned.length < 3) {
    return { ok: false, value: '', reason: 'too_short' };
  }
  const check = checkTextSafety(cleaned);
  if (!check.allowed) {
    return { ok: false, value: '', reason: check.reason };
  }
  return { ok: true, value: cleaned };
}

export function sanitizeReportReason(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
}

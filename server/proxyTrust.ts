import type { IncomingMessage } from 'http';

export function resolveTrustProxyHops(rawEnv: string | undefined, isProd: boolean): number {
  if (rawEnv !== undefined && rawEnv.trim() !== '') {
    const parsed = Number(rawEnv);
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.min(5, Math.floor(parsed)));
    }
  }
  return isProd ? 1 : 0;
}

/**
 * Extracts the trusted client IP from an HTTP/WS request.
 * Uses the rightmost N-hop boundary from X-Forwarded-For ONLY when trustProxyHops > 0,
 * so attacker-prepended leftmost X-Forwarded-For entries cannot spoof client identity.
 */
export function getTrustedClientIp(req: IncomingMessage, trustProxyHops: number): string {
  const socketIp = req.socket?.remoteAddress || 'unknown';
  if (trustProxyHops <= 0) return socketIp;
  const xff = req.headers['x-forwarded-for'];
  const raw = Array.isArray(xff) ? xff.join(',') : String(xff || '');
  if (!raw.trim()) return socketIp;
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return socketIp;
  const idx = Math.max(0, parts.length - trustProxyHops);
  return parts[idx] || socketIp;
}

export function getTrustedExpectedHost(req: IncomingMessage, trustProxyHops: number): string {
  if (trustProxyHops > 0) {
    const fwdHost = String(req.headers['x-forwarded-host'] || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (fwdHost) return fwdHost;
  }
  return String(req.headers.host || '').trim().toLowerCase();
}

export function isTrustedSecureRequest(
  req: IncomingMessage & { secure?: boolean },
  trustProxyHops: number,
): boolean {
  if (req.secure) return true;
  if (trustProxyHops <= 0) return false;
  const proto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return proto === 'https';
}

export function parseAllowedOrigins(rawEnv: string | undefined): Set<string> {
  const out = new Set<string>();
  if (!rawEnv) return out;
  for (const part of rawEnv.split(',')) {
    const trimmed = part.trim().toLowerCase();
    if (!trimmed) continue;
    try {
      const u = new URL(trimmed);
      out.add(u.origin.toLowerCase());
    } catch {
      // Ignore invalid origin entries
    }
  }
  return out;
}

export function isOriginMatchesRequest(
  origin: string,
  req: IncomingMessage,
  trustProxyHops: number,
  isProd: boolean,
  allowedOrigins: Set<string>,
): boolean {
  if (!origin) return true;
  try {
    const u = new URL(origin);
    const originLower = u.origin.toLowerCase();
    if (allowedOrigins.has(originLower)) return true;
    if (!isProd && (u.hostname === 'localhost' || u.hostname === '127.0.0.1')) return true;
    const expectedHost = getTrustedExpectedHost(req, trustProxyHops);
    if (!expectedHost) return true;
    return u.host.toLowerCase() === expectedHost;
  } catch {
    return false;
  }
}

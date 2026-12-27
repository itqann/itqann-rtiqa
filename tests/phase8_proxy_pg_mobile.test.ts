import assert from 'node:assert/strict';
import test from 'node:test';
import type { IncomingMessage } from 'node:http';
import {
  getTrustedClientIp,
  getTrustedExpectedHost,
  isOriginMatchesRequest,
  isTrustedSecureRequest,
  parseAllowedOrigins,
  resolveTrustProxyHops,
} from '../server/proxyTrust';
import { PostgresAdapter } from '../server/postgresAdapter';
import { createInitialStore } from '../server/persistence';

function mockReq(headers: Record<string, string>, remoteAddress = '10.0.0.99', secure = false): IncomingMessage & { secure?: boolean } {
  return {
    headers,
    socket: { remoteAddress } as IncomingMessage['socket'],
    secure,
  } as unknown as IncomingMessage & { secure?: boolean };
}

test('reverse proxy rightmost hop prevents leftmost X-Forwarded-For IP spoofing', () => {
  const spoofedReq = mockReq({ 'x-forwarded-for': '9.9.9.9, 198.51.100.42' }, '127.0.0.1');
  assert.equal(getTrustedClientIp(spoofedReq, 1), '198.51.100.42');
  assert.equal(getTrustedClientIp(spoofedReq, 2), '9.9.9.9');
  assert.equal(getTrustedClientIp(spoofedReq, 0), '127.0.0.1');

  assert.equal(resolveTrustProxyHops(undefined, true), 1);
  assert.equal(resolveTrustProxyHops(undefined, false), 0);
  assert.equal(resolveTrustProxyHops('0', true), 0);
  assert.equal(resolveTrustProxyHops('2', false), 2);
});

test('CSRF / WS origin validation rejects spoofed X-Forwarded-Host when unproxied and enforces allowlist', () => {
  const allowed = parseAllowedOrigins('https://localhost,capacitor://localhost');
  const reqUnproxied = mockReq({ host: 'rtiqa.world', 'x-forwarded-host': 'evil.example' }, '203.0.113.5');
  assert.equal(getTrustedExpectedHost(reqUnproxied, 0), 'rtiqa.world');
  assert.equal(isOriginMatchesRequest('https://evil.example', reqUnproxied, 0, true, allowed), false);
  assert.equal(isOriginMatchesRequest('https://rtiqa.world', reqUnproxied, 0, true, allowed), true);
  assert.equal(isOriginMatchesRequest('https://localhost', reqUnproxied, 0, true, allowed), true);
  assert.equal(isOriginMatchesRequest('capacitor://localhost', reqUnproxied, 0, true, allowed), true);

  // Trusted proxy mode honors x-forwarded-proto and x-forwarded-host
  const reqProxied = mockReq({ host: 'internal:3000', 'x-forwarded-host': 'play.rtiqa.world', 'x-forwarded-proto': 'https' });
  assert.equal(isTrustedSecureRequest(reqProxied, 0), false);
  assert.equal(isTrustedSecureRequest(reqProxied, 1), true);
  assert.equal(isOriginMatchesRequest('https://play.rtiqa.world', reqProxied, 1, true, allowed), true);
});

test('PostgresAdapter includes monotonic timestamp and GREATEST conflict guards', async () => {
  const queries: string[] = [];
  const fakePool = {
    query: async () => ({ rows: [] }),
    connect: async () => ({
      query: async (sql: string) => {
        queries.push(sql);
        return { rows: [] };
      },
      release: () => {},
    }),
    end: async () => {},
  };

  const adapter = new PostgresAdapter(fakePool);
  const store = createInitialStore();
  store.accounts['acc-1'] = {
    id: 'acc-1',
    tokenHash: 'h1',
    displayName: 'Noor',
    countryCode: 'JO',
    ageBracket: 'teen',
    safeMode: true,
    rating: 1100,
    seasonXp: 250,
    wins: 2,
    matches: 4,
    duelsWon: 3,
    rescues: 1,
    clubId: null,
    friends: [],
    registeredTournaments: [],
    completedDailyIds: [],
    profileState: {
      practiceXp: 100,
      coins: 200,
      gems: 15,
      appearance: {},
      homeState: {},
      updatedAt: 1000,
      educationState: {
        completedRigs: [],
        grandAdventureProgress: { completedStageKeys: [], completedAdventureIds: [], discoveredSecrets: [], unlockedHiddenLabs: [] },
        knowledgeNodeIds: [],
        rareTools: [],
        verifiedXp: 80,
        updatedAt: 1000,
      },
    },
    createdAt: 1000,
    lastSeenAt: 1000,
  };

  await adapter.upsertSnapshotInTransaction(store);
  const joined = queries.join('\n');
  assert.match(joined, /WHERE explorer_accounts\.last_seen_at <= EXCLUDED\.last_seen_at/);
  assert.match(joined, /WHERE explorer_profile_state\.updated_at <= EXCLUDED\.updated_at/);
  assert.match(joined, /WHERE explorer_education_progress\.updated_at <= EXCLUDED\.updated_at/);
  assert.match(joined, /GREATEST\(global_events\.progress, EXCLUDED\.progress\)/);
  assert.match(joined, /GREATEST\(city_incidents\.progress, EXCLUDED\.progress\)/);
  assert.match(joined, /GREATEST\(arena_robots\.rating, EXCLUDED\.rating\)/);
});

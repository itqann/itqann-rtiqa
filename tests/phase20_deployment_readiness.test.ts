import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { resolvePgSslConfig } from '../server/postgresAdapter';

test('Phase 20: resolvePgSslConfig handles Supabase TLS, local Docker Postgres, and explicit overrides', () => {
  assert.deepEqual(
    resolvePgSslConfig('postgresql://postgres:pw@db.example.supabase.co:5432/postgres', undefined),
    { rejectUnauthorized: true },
  );
  assert.deepEqual(
    resolvePgSslConfig('postgresql://postgres.ref:pw@aws-0-eu-central-1.pooler.supabase.com:5432/postgres', undefined),
    { rejectUnauthorized: true },
  );
  assert.deepEqual(
    resolvePgSslConfig('postgresql://u:p@custom.host:5432/db?sslmode=require', undefined),
    { rejectUnauthorized: true },
  );
  assert.equal(resolvePgSslConfig('postgresql://u:p@127.0.0.1:5432/db', undefined), false);
  assert.equal(resolvePgSslConfig('postgresql://u:p@postgres:5432/rtiqa_world', undefined), false);
  assert.equal(resolvePgSslConfig('postgresql://u:p@db.example.supabase.co:5432/postgres', 'disable'), false);
  assert.deepEqual(
    resolvePgSslConfig('postgresql://u:p@custom.host:5432/db', 'no-verify'),
    { rejectUnauthorized: false },
  );
});

test('Phase 20: Dockerfile includes src/world/cityLayout.ts and honors dynamic Cloud Run PORT in HEALTHCHECK', () => {
  const dockerfile = fs.readFileSync(path.resolve(process.cwd(), 'Dockerfile'), 'utf8');
  assert.match(dockerfile, /COPY --chown=node:node --from=builder \/app\/src\/world\/cityLayout\.ts \.\/src\/world\/cityLayout\.ts/);
  assert.match(dockerfile, /http:\/\/127\.0\.0\.1:\$\{PORT:-3000\}\/api\/v1\/ready/);
  assert.doesNotMatch(dockerfile, /CMD wget -qO- http:\/\/127\.0\.0\.1:3000\/api\/v1\/ready/);
});

test('Phase 20: vercel.json configures SPA fallback, immutable asset caching, PWA revalidation, and security headers', () => {
  const raw = fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8');
  const cfg = JSON.parse(raw) as {
    buildCommand?: string;
    outputDirectory?: string;
    rewrites?: Array<{ source: string; destination: string }>;
    headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
  };
  assert.equal(cfg.buildCommand, 'npm run build');
  assert.equal(cfg.outputDirectory, 'dist');
  assert.ok(cfg.rewrites?.some((r) => r.destination === '/index.html'));
  assert.ok(
    cfg.headers?.some(
      (h) =>
        h.source === '/assets/(.*)' &&
        h.headers.some((kv) => kv.key === 'Cache-Control' && kv.value.includes('immutable')),
    ),
  );
  assert.ok(
    cfg.headers?.some(
      (h) =>
        h.source.includes('sw\\.js') &&
        h.headers.some((kv) => kv.key === 'Cache-Control' && kv.value.includes('no-cache')),
    ),
  );
});

test('Phase 20: onlineClient reconnects on network recovery and respects standalone offline mode', () => {
  const client = fs.readFileSync(path.resolve(process.cwd(), 'src/core/onlineClient.ts'), 'utf8');
  assert.match(client, /window\.addEventListener\('online'/);
  assert.match(client, /if \(this\.standaloneNoBackend \|\| this\.isConnected\(\)\) return;/);
  assert.match(client, /this\.wsReconnectAttempt >= 5/);
});

test('Phase 20: .env.example documents deployment vars without leaking secrets or client-side Gemini keys', () => {
  const envEx = fs.readFileSync(path.resolve(process.cwd(), '.env.example'), 'utf8');
  assert.match(envEx, /VITE_RTIQA_API_URL=/);
  assert.match(envEx, /RTIQA_PG_SSL=/);
  assert.match(envEx, /RTIQA_ALLOWED_ORIGINS=/);
  assert.doesNotMatch(envEx, /VITE_GEMINI_API_KEY/);
  assert.doesNotMatch(envEx, /AIza[0-9A-Za-z_-]{10,}/);
});

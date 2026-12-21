/**
 * Rtiqa World — Project Structure, Unity Migration Package & Security Baseline Validator
 * Replaces the legacy Unity/Python validator while preserving /unity_migration/ integrity.
 */
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const errors = [];

function checkExists(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) {
    errors.push(`Missing required file: ${relPath}`);
    return false;
  }
  return true;
}

function checkValidJson(relPath) {
  if (!checkExists(relPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8'));
  } catch (err) {
    errors.push(`Invalid JSON in ${relPath}: ${err.message}`);
    return null;
  }
}

// 1. Core Web, Server, Database & PWA files
for (const req of [
  'package.json',
  'bun.lock',
  'tsconfig.json',
  'tsconfig.server.json',
  'vite.config.ts',
  'capacitor.config.ts',
  'index.html',
  'server.ts',
  'server/persistence.ts',
  'server/matchRoomEngine.ts',
  'server/schema.sql',
  'tests/multiplayer_stress_test.mjs',
  'public/icon.svg',
  'public/pwa-192x192.png',
  'public/pwa-512x512.png',
  'public/pwa-maskable-512x512.png',
  'public/apple-touch-icon.png',
  'docs/BACKEND_AND_DATABASE_AUDIT.md',
  'docs/ANDROID_CAPACITOR_BUILD.md',
]) {
  checkExists(req);
}

// 2. Verify package.json and lockfile alignment
const pkg = checkValidJson('package.json');
if (pkg) {
  if (pkg.type !== 'module') errors.push('package.json must have "type": "module"');
  for (const script of ['build', 'start', 'lint', 'lint:server', 'build:server', 'validate:structure', 'test:multiplayer']) {
    if (!pkg.scripts?.[script]) errors.push(`package.json missing script: ${script}`);
  }
}

// 3. Verify preserved Unity migration package (no UnityEngine deps inside pure core stubs)
checkExists('unity_migration/MIGRATION_PLAN.md');
checkExists('unity_migration/ASSET_CHECKLIST.csv');
checkValidJson('unity_migration/data/rtiqa_reference_catalog.json');
checkValidJson('unity_migration/data/rtiqa_city_layout.json');

const stubsDir = path.join(ROOT, 'unity_migration/unity_core_stubs');
if (fs.existsSync(stubsDir)) {
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.cs')) {
        const content = fs.readFileSync(full, 'utf8');
        if (/using\s+UnityEngine\b/.test(content)) {
          errors.push(`Forbidden UnityEngine dependency in pure domain stub: ${path.relative(ROOT, full)}`);
        }
      }
    }
  };
  walk(stubsDir);
} else {
  errors.push('Missing unity_migration/unity_core_stubs directory');
}

// 4. Verify PostgreSQL schema defines key tables and idempotency constraint
if (fs.existsSync(path.join(ROOT, 'server/schema.sql'))) {
  const sql = fs.readFileSync(path.join(ROOT, 'server/schema.sql'), 'utf8');
  for (const token of ['explorer_accounts', 'explorer_sessions', 'match_records', 'idempotency_key', 'safety_reports']) {
    if (!sql.includes(token)) errors.push(`server/schema.sql missing expected identifier: ${token}`);
  }
}

// 5. Verify .env.example exists and contains no hardcoded secrets
if (checkExists('.env.example')) {
  const envEx = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8');
  if (/sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z\-_]{20,}|postgres:\/\/[^:\s]+:[^@\s]+@/i.test(envEx)) {
    errors.push('.env.example appears to contain a real secret or credential');
  }
}

// 6. Verify .github/workflows/quality-security.yml uses current stack and not legacy dotnet
if (checkExists('.github/workflows/quality-security.yml')) {
  const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/quality-security.yml'), 'utf8');
  if (wf.includes('Domain.Tests.csproj')) {
    errors.push('Workflow still references removed tests/Domain/Domain.Tests.csproj');
  }
  if (!wf.includes('javascript-typescript')) {
    errors.push('Workflow CodeQL matrix must include javascript-typescript');
  }
}

if (errors.length > 0) {
  console.error('STRUCTURE_VALIDATION_FAILED:');
  for (const e of errors) console.error(` - ${e}`);
  process.exit(1);
}

console.log('STRUCTURE_VALIDATION_OK');

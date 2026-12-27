import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInitialStore, PersistenceManager } from '../server/persistence';

test('backendMode reflects ONLY actual connected storage (never claims postgres without verified connection)', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p3-mode-'));
  const prevDb = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgres://invalid:invalid@127.0.0.1:59999/nonexistent';
  try {
    const pm = new PersistenceManager(tmpDir);
    assert.equal(pm.backendMode, 'local-atomic-json');
    assert.equal(pm.storageHealthy, true);
  } finally {
    if (prevDb === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDb;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('corrupt primary recovers cleanly from atomic backup and quarantines corrupt file', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p3-recover-'));
  try {
    const goodStore = createInitialStore();
    goodStore.accounts['EX-KEEP1'] = {
      id: 'EX-KEEP1', tokenHash: '', displayName: 'SavedExplorer', countryCode: 'SA',
      ageBracket: 'child', safeMode: true, rating: 1200, seasonXp: 350, wins: 2, matches: 3,
      duelsWon: 5, rescues: 1, clubId: null, friends: [], registeredTournaments: [],
      completedDailyIds: [], createdAt: Date.now(), lastSeenAt: Date.now(),
    };
    fs.writeFileSync(path.join(tmpDir, 'rtiqa-store.json'), '{CORRUPT_JSON', 'utf8');
    fs.writeFileSync(path.join(tmpDir, 'rtiqa-store.backup.json'), JSON.stringify(goodStore), 'utf8');

    const pm = new PersistenceManager(tmpDir);
    assert.equal(pm.storageHealthy, true);
    assert.equal(pm.recoveredFromBackup, true);
    assert.equal(pm.store.accounts['EX-KEEP1']?.displayName, 'SavedExplorer');
    assert.ok(pm.corruptedQuarantinePath && fs.existsSync(pm.corruptedQuarantinePath));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('corrupt primary AND backup marks storage unhealthy and refuses to silently overwrite existing files', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p3-quarantine-'));
  try {
    const primaryPath = path.join(tmpDir, 'rtiqa-store.json');
    fs.writeFileSync(primaryPath, '{BROKEN_PRIMARY', 'utf8');
    fs.writeFileSync(path.join(tmpDir, 'rtiqa-store.backup.json'), '{BROKEN_BACKUP', 'utf8');

    const pm = new PersistenceManager(tmpDir);
    assert.equal(pm.storageHealthy, false);
    const errorsBefore = pm.saveErrors;
    pm.flushNow();
    assert.equal(pm.saveErrors, errorsBefore + 1);
    assert.equal(fs.readFileSync(primaryPath, 'utf8'), '{BROKEN_PRIMARY', 'Must not overwrite corrupt file silently');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('tryEnablePostgres returns false gracefully for invalid URL and schema.sql covers all active entities', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p3-pg-'));
  try {
    const pm = new PersistenceManager(tmpDir);
    const connected = await pm.tryEnablePostgres('not-a-postgres-url');
    assert.equal(connected, false);
    assert.equal(pm.backendMode, 'local-atomic-json');

    const sql = fs.readFileSync(path.resolve(process.cwd(), 'server/schema.sql'), 'utf8');
    for (const table of [
      'explorer_accounts',
      'explorer_sessions',
      'explorer_profile_state',
      'friend_requests',
      'blocked_users',
      'processed_sync_keys',
      'safety_reports',
      'explorer_education_progress',
      'learning_verification_logs',
      'global_events',
      'city_incidents',
      'arena_robots',
      'anti_cheat_events',
      'world_feed',
    ]) {
      assert.ok(sql.includes(table), `schema.sql missing table ${table}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

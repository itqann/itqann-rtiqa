import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  checkTextSafety,
  sanitizeClubDescription,
  sanitizeDisplayName,
  sanitizeFeedAnnouncement,
} from '../server/moderation';
import { PersistenceManager } from '../server/persistence';

test('Moderation allows legitimate words like "skill" while blocking unsafe EN/AR terms and PII', () => {
  assert.equal(checkTextSafety('SkilledExplorer').allowed, true);
  assert.equal(checkTextSafety('Skilled Scientist').allowed, true);
  assert.equal(sanitizeDisplayName('SkilledExplorer'), 'SkilledExplorer');

  // Blocked English word-boundary + leetspeak + repeat evasion
  assert.equal(checkTextSafety('kill player').allowed, false);
  assert.equal(checkTextSafety('k1ll').allowed, false);
  assert.equal(checkTextSafety('admin').allowed, false);

  // Blocked Arabic normalized / diacritics
  assert.equal(checkTextSafety('اقتل').allowed, false);
  assert.equal(checkTextSafety('أَحْمَق').allowed, false);
  assert.equal(checkTextSafety('نادي البصريات والعلوم').allowed, true);

  // PII / external URL protection for minors
  assert.equal(checkTextSafety('contact me test@example.com').allowed, false);
  assert.equal(checkTextSafety('call 0551234567').allowed, false);
  assert.equal(checkTextSafety('join https://discord.gg/abc').allowed, false);

  assert.equal(sanitizeClubDescription('مختبر الفيزياء والطاقة المتجددة').ok, true);
  assert.equal(sanitizeClubDescription('visit www.spam.example').ok, false);
  assert.equal(sanitizeFeedAnnouncement('اكتشفنا الطاقة الشمسية!').ok, true);
  assert.equal(sanitizeFeedAnnouncement('https://bad.example').ok, false);
});

test('Session lifecycle enforces expiry, revocation, and O(1) lookup', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-p1-sess-'));
  try {
    const pm = new PersistenceManager(tmpDir);
    pm.store.accounts['EX-AAA111'] = {
      id: 'EX-AAA111',
      tokenHash: '',
      displayName: 'TestChild',
      countryCode: 'SA',
      ageBracket: 'child',
      safeMode: true,
      rating: 1000,
      seasonXp: 0,
      wins: 0,
      matches: 0,
      duelsWon: 0,
      rescues: 0,
      clubId: null,
      friends: [],
      registeredTournaments: [],
      completedDailyIds: [],
      createdAt: Date.now(),
      lastSeenAt: Date.now(),
    };

    const s1 = pm.createSession('EX-AAA111', 'device-1');
    const s2 = pm.createSession('EX-AAA111', 'device-2');
    assert.equal(pm.findAccountByToken(s1.token)?.id, 'EX-AAA111');
    assert.equal(pm.findAccountByToken(s2.token)?.id, 'EX-AAA111');

    // Revoke single session
    assert.equal(pm.revokeSession(s1.token), true);
    assert.equal(pm.findAccountByToken(s1.token), null);
    assert.equal(pm.findAccountByToken(s2.token)?.id, 'EX-AAA111');

    // Expire session
    pm.store.sessions[s2.session.tokenHash].expiresAt = Date.now() - 1000;
    assert.equal(pm.findAccountByToken(s2.token), null);

    // Revoke all sessions
    const s3 = pm.createSession('EX-AAA111', 'device-3');
    assert.equal(pm.revokeAllSessionsForAccount('EX-AAA111'), 1);
    assert.equal(pm.findAccountByToken(s3.token), null);

    // Invalid / short token rejected
    assert.equal(pm.findAccountByToken('short'), null);
    assert.equal(pm.findAccountByToken('a'.repeat(48)), null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { soundEngine } from '../src/core/audio.ts';
import { createDefaultProfile, parseProfilePayload } from '../src/core/profileStore.ts';

test('Phase 17: soundEngine exposes independent clamped audio mix channels and respects mute', () => {
  const initial = soundEngine.getMix();
  assert.equal(initial.master, 0.8);
  assert.equal(initial.sfx, 0.85);
  assert.equal(initial.music, 0.55);
  assert.equal(initial.tutorVoice, 0.9);

  soundEngine.setMix({ master: 1.5, sfx: -0.4, music: 0.25, tutorVoice: Number.NaN });
  const clamped = soundEngine.getMix();
  assert.equal(clamped.master, 1);
  assert.equal(clamped.sfx, 0);
  assert.equal(clamped.music, 0.25);
  assert.equal(clamped.tutorVoice, 0.8);

  soundEngine.setMix({ master: 0.5, tutorVoice: 0.6 });
  soundEngine.setMuted(false);
  assert.ok(Math.abs(soundEngine.getTutorVoiceVolume() - 0.3) < 1e-6);

  soundEngine.setMuted(true);
  assert.equal(soundEngine.getTutorVoiceVolume(), 0);

  // Restore defaults cleanly
  soundEngine.setMuted(false);
  soundEngine.setMix({ master: 0.8, sfx: 0.85, music: 0.55, tutorVoice: 0.9 });
});

test('Phase 17: profileStore persists and sanitizes backward-compatible audio mix levels', () => {
  const fresh = createDefaultProfile();
  assert.equal(fresh.audioMaster, 0.8);
  assert.equal(fresh.audioSfx, 0.85);
  assert.equal(fresh.audioMusic, 0.55);
  assert.equal(fresh.audioTutorVoice, 0.9);

  // Legacy v2 profile without audio fields falls back safely
  const legacy = parseProfilePayload(JSON.stringify({ version: 2, practiceXp: 120 }));
  assert.equal(legacy.audioMaster, 0.8);
  assert.equal(legacy.audioSfx, 0.85);
  assert.equal(legacy.audioMusic, 0.55);
  assert.equal(legacy.audioTutorVoice, 0.9);

  // Out-of-range values are clamped cleanly
  const clamped = parseProfilePayload(
    JSON.stringify({
      version: 3,
      audioMaster: 2.2,
      audioSfx: -1,
      audioMusic: 0.4,
      audioTutorVoice: 0.72,
    }),
  );
  assert.equal(clamped.audioMaster, 1);
  assert.equal(clamped.audioSfx, 0);
  assert.equal(clamped.audioMusic, 0.4);
  assert.equal(clamped.audioTutorVoice, 0.72);
});

test('Phase 17: bundled 3D model directory documents commercial-safe CC0-1.0 licensing', () => {
  const modelsDir = path.resolve(process.cwd(), 'public/assets/models');
  const readmePath = path.join(modelsDir, 'README_LICENSES.txt');
  assert.ok(fs.existsSync(readmePath), 'README_LICENSES.txt must exist');
  const readme = fs.readFileSync(readmePath, 'utf8');
  assert.match(readme, /CC0-1\.0/);
  assert.match(readme, /Phase 17/i);
  assert.match(readme, /Zero CC-BY-NC/i);
});

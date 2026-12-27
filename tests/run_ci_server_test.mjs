/**
 * Rtiqa World — Self-contained CI runner for authoritative server tests
 * Starts the production server on an isolated port & temp data directory,
 * waits for /api/v1/health, runs tests/multiplayer_stress_test.mjs,
 * and cleans up cleanly even on failure.
 */
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const PORT = Number(process.env.RTIQA_CI_PORT || 3100);
const BASE_HTTP = `http://127.0.0.1:${PORT}`;
const BASE_WS = `ws://127.0.0.1:${PORT}/ws`;
const tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtiqa-ci-data-'));

async function waitForHealth(timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE_HTTP}/api/v1/health`);
      if (res.ok) {
        const json = await res.json();
        if (json.ok && json.serverAuthoritative) return json;
      }
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Server did not become healthy at ${BASE_HTTP}/api/v1/health within ${timeoutMs}ms`);
}

function runCommand(cmd, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: 'inherit', env });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}`));
    });
  });
}

async function main() {
  const distIndex = path.resolve(process.cwd(), 'dist/index.html');
  if (!fs.existsSync(distIndex)) {
    throw new Error('Missing dist/index.html — run "npm run build" before "npm run test:multiplayer".');
  }

  const tsxBin = path.resolve(process.cwd(), 'node_modules/.bin/tsx');
  const serverCmd = fs.existsSync(tsxBin) ? tsxBin : 'npx';
  const serverArgs = fs.existsSync(tsxBin) ? ['server.ts'] : ['tsx', 'server.ts'];

  const server = spawn(serverCmd, serverArgs, {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(PORT),
      RTIQA_DATA_DIR: tempDataDir,
    },
  });

  server.stdout.on('data', (chunk) => process.stdout.write(`[server] ${chunk}`));
  server.stderr.on('data', (chunk) => process.stderr.write(`[server:err] ${chunk}`));

  let serverExitedEarly = false;
  server.on('exit', (code) => {
    if (code !== null && code !== 0) serverExitedEarly = true;
  });

  try {
    await waitForHealth();
    if (serverExitedEarly) throw new Error('Server exited unexpectedly before tests started');

    // Verify production SPA index serves cleanly
    const htmlRes = await fetch(`${BASE_HTTP}/`);
    if (!htmlRes.ok) throw new Error(`GET / returned HTTP ${htmlRes.status}`);
    const html = await htmlRes.text();
    if (!html.includes('<div id="root">')) throw new Error('Production HTML missing #root mount');

    await runCommand(process.execPath, ['tests/multiplayer_stress_test.mjs'], {
      ...process.env,
      RTIQA_TEST_HTTP: BASE_HTTP,
      RTIQA_TEST_WS: BASE_WS,
    });
    await runCommand(process.execPath, ['tests/verify_two_player_combat.mjs'], {
      ...process.env,
      RTIQA_TEST_HTTP: BASE_HTTP,
      RTIQA_TEST_WS: BASE_WS,
    });
  } finally {
    server.kill('SIGTERM');
    await new Promise((res) => {
      const t = setTimeout(() => {
        server.kill('SIGKILL');
        res();
      }, 3000);
      server.once('exit', () => {
        clearTimeout(t);
        res();
      });
    });
    fs.rmSync(tempDataDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('CI_SERVER_TEST_FAILED:', err.message);
  process.exit(1);
});

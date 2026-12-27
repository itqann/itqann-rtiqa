/**
 * Rtiqa World — Android Capacitor APK Readiness Preflight Check
 * Verifies required files, Capacitor config, web bundle, PWA icons, and local SDK toolchain.
 */
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

function checkBin(cmd) {
  try {
    execSync(`command -v ${cmd}`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

const checks = [];
const record = (name, ok, detail) => checks.push({ name, ok, detail });

record('capacitor.config.ts', fs.existsSync('capacitor.config.ts'), 'App ID com.rtiqa.world');
record('dist/index.html', fs.existsSync('dist/index.html'), 'Run "npm run build" before cap sync');
record('public/pwa-192x192.png', fs.existsSync('public/pwa-192x192.png'), 'Launcher icon asset');
record('public/pwa-512x512.png', fs.existsSync('public/pwa-512x512.png'), 'High-res store/PWA icon asset');
record('public/pwa-maskable-512x512.png', fs.existsSync('public/pwa-maskable-512x512.png'), 'Adaptive maskable icon');
record('public/assets/models', fs.existsSync('public/assets/models'), 'Bundled CC0 GLB assets');

const capSrc = fs.existsSync('capacitor.config.ts') ? fs.readFileSync('capacitor.config.ts', 'utf8') : '';
record('https scheme / no cleartext', /androidScheme:\s*'https'/.test(capSrc) && /cleartext:\s*false/.test(capSrc), 'Enforces HTTPS transport');

const hasAndroidDir = fs.existsSync('android');
const hasJava = checkBin('java');
const hasSdk = Boolean(process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT) || checkBin('adb');
const hasCapAndroid = fs.existsSync(path.join('node_modules', '@capacitor', 'android'));
const hasNetSec = fs.existsSync('android/app/src/main/res/xml/network_security_config.xml');
const manifestSrc = fs.existsSync('android/app/src/main/AndroidManifest.xml')
  ? fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8')
  : '';
const manifestHardened =
  /android:allowBackup="false"/.test(manifestSrc) &&
  /android:usesCleartextTraffic="false"/.test(manifestSrc) &&
  /android:hardwareAccelerated="true"/.test(manifestSrc);
const brandedIconsReady =
  fs.existsSync('android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png') &&
  fs.existsSync('android/app/src/main/res/drawable-port-xhdpi/splash.png') &&
  fs.existsSync('android/app/src/main/res/values/ic_launcher_background.xml') &&
  /#0B161C/i.test(fs.readFileSync('android/app/src/main/res/values/ic_launcher_background.xml', 'utf8'));
const hasApkWorkflow = fs.existsSync('.github/workflows/android-apk.yml');

let coreFailed = false;
for (const c of checks) {
  console.log(`${c.ok ? 'PASS' : 'FAIL'} | ${c.name} (${c.detail})`);
  if (!c.ok) coreFailed = true;
}
console.log(`${hasCapAndroid ? 'PASS' : 'INFO'} | @capacitor/android installed: ${hasCapAndroid ? 'yes' : 'no (run bun add @capacitor/android)'}`);
console.log(`${hasAndroidDir ? 'PASS' : 'INFO'} | android/ native project generated: ${hasAndroidDir ? 'yes' : 'no (run npx cap add android)'}`);
console.log(`${hasNetSec ? 'PASS' : 'INFO'} | HTTPS-only network_security_config.xml: ${hasNetSec ? 'yes' : 'no'}`);
console.log(`${manifestHardened ? 'PASS' : 'INFO'} | AndroidManifest hardened (no backup, no cleartext, HW accel): ${manifestHardened ? 'yes' : 'no'}`);
console.log(`${brandedIconsReady ? 'PASS' : 'INFO'} | Branded Rtiqa launcher icons & splash assets: ${brandedIconsReady ? 'yes' : 'no'}`);
console.log(`${hasApkWorkflow ? 'PASS' : 'INFO'} | GitHub Actions debug APK workflow: ${hasApkWorkflow ? 'yes (.github/workflows/android-apk.yml)' : 'no'}`);
console.log(`INFO | Java JDK available: ${hasJava ? 'yes' : 'no'}`);
console.log(`INFO | Android SDK / adb available: ${hasSdk ? 'yes' : 'no'}`);

if (coreFailed) {
  console.error('ANDROID_READINESS_FAILED');
  process.exit(1);
}
if (!hasCapAndroid || !hasAndroidDir || !hasNetSec || !manifestHardened) {
  console.log('ANDROID_WEB_BUNDLE_READY | NATIVE_ANDROID_PROJECT_INCOMPLETE');
} else if (!hasJava || !hasSdk) {
  console.log('ANDROID_PROJECT_READY | LOCAL_APK_BUILD_BLOCKED_NO_JDK_OR_SDK (use .github/workflows/android-apk.yml or a host with JDK 17+/21 & Android SDK to build app-debug.apk)');
} else {
  console.log('ANDROID_NATIVE_BUILD_READY (all Capacitor, Java JDK, and Android SDK prerequisites detected)');
}

# دليل تجهيز تطبيق Android APK مستقل لنسخة Rtiqa World (Three.js + WebGL) باستخدام Capacitor

> هذا الدليل مستقل تمامًا عن مستودع Unity الأصلي وعن خطة الانتقال المستقبلية المحفوظة في `/unity_migration/`.

## 1. المتطلبات (على جهاز التطوير)
- Node.js 20+
- Android Studio + Android SDK (API 34+) + Java 17/21
- حساب توقيع Keystore خاص بك (لا ترفع ملفات التوقيع أبدًا إلى Git)

## 2. خطوات بناء APK محليًا
1. تثبيت الاعتماديات وبناء نسخة الويب:
   ```bash
   npm install
   npm run build
   ```
2. إضافة منصة Android لأول مرة ومزامنة المشروع:
   ```bash
   npm install @capacitor/android
   npx cap add android
   npm run cap:sync
   ```
3. ضبط الشاشة الأفقية (`landscape`) في `android/app/src/main/AndroidManifest.xml`:
   - أضف `android:screenOrientation="sensorLandscape"` داخل `<activity>` الرئيسية.
   - أضف `<uses-permission android:name="android.permission.INTERNET" />` للعب الجماعي.
4. ربط خادم اللعب الجماعي المباشر (اختياري عند نشر `server.ts` على استضافة HTTPS):
   - في `capacitor.config.ts` فعّل `server.url` برابط خادمك المعتمد، ثم نفّذ `npm run cap:sync`.
   - عند ترك `server.url` معطلًا تعمل اللعبة كحزمة أوفلاين كاملة على الجهاز مع جميع أنظمة المغامرات والذكاء الاصطناعي.
5. فتح المشروع في Android Studio لبناء APK / AAB موقّع:
   ```bash
   npm run cap:open
   ```
   ثم من القائمة: **Build → Build Bundle(s) / APK(s) → Build APK(s)** (أو **Generate Signed Bundle / APK** للإطلاق على Google Play).

## 3. نصائح الأداء لأجهزة Android الضعيفة والمتوسطة
- ضبط `graphics: 'low'` تلقائيًا عند اكتشاف WebView ضعيف أو `deviceMemory <= 3`.
- تفعيل `hardwareAccelerated="true"` داخل `<application>` في AndroidManifest.
- التحقق من استقرار الذاكرة ودعم multi-touch على أجهزة فعلية قبل النشر العام.

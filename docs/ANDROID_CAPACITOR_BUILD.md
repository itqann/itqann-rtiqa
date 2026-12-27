# دليل تجهيز تطبيق Android APK مستقل لنسخة Rtiqa World (Three.js + WebGL) باستخدام Capacitor

> هذا الدليل مستقل تمامًا عن مستودع Unity الأصلي وعن خطة الانتقال المستقبلية المحفوظة في `/unity_migration/`.

## 1. المتطلبات (على جهاز التطوير)
- Node.js 20+
- Android Studio + Android SDK (API 34+) + Java 17/21
- حساب توقيع Keystore خاص بك (لا ترفع ملفات التوقيع أبدًا إلى Git)

## 2. خطوات بناء APK محليًا
1. تثبيت الاعتماديات وبناء نسخة الويب وفحص الجاهزية:
   ```bash
   npm install
   npm run build
   npm run cap:check
   ```
2. تم تجهيز `@capacitor/cli`/`@capacitor/core`/`@capacitor/android` بإصدار `8.7.2` المتوافق مع **Node.js 22** وإنشاء مشروع `android/` الأصلي مع إعدادات HTTPS الصارمة (`network_security_config.xml`) ومنع النسخ الاحتياطي غير المقصود (`allowBackup="false"`) وتسريع العتاد (`hardwareAccelerated="true"`). لمزامنة التعديلات بعد أي بناء:
   ```bash
   npm run cap:sync
   npm run cap:check
   ```
   > **ملاحظة مهمة:** يوجد مسار بناء مجاني عبر GitHub Actions (`.github/workflows/android-apk.yml` — يُشغَّل يدويًا فقط عبر `workflow_dispatch`) لإنتاج `app-debug.apk` تجريبي دون مفاتيح توقيع الإنتاج. نتيجة `ANDROID_PROJECT_READY | LOCAL_APK_BUILD_BLOCKED_NO_JDK_OR_SDK` تعني أن مشروع Android الأصلي جاهز لكن بيئة الحاوية الحالية لا تحتوي على JDK 17+/21 أو Android SDK.
3. ضبط الشاشة الأفقية (`landscape`) في `android/app/src/main/AndroidManifest.xml`:
   - أضف `android:screenOrientation="sensorLandscape"` (أو اتركه متكيفًا مع `orientation: "any"`) داخل `<activity>` الرئيسية.
   - أضف `<uses-permission android:name="android.permission.INTERNET" />` للعب الجماعي.
4. ربط خادم اللعب الجماعي المباشر (اختياري عند نشر `server.ts` على استضافة HTTPS):
   - في `capacitor.config.ts` فعّل `server.url` برابط خادمك المعتمد، ثم نفّذ `npm run cap:sync`.
   - يدعم الخادم المصادقة المزدوجة عبر `HttpOnly Cookie` للويب و`Authorization: Bearer` لتطبيقات Android الأصلية.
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

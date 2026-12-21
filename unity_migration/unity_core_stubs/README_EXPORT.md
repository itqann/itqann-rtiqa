# تعليمات التصدير والاستيراد المستقل لمجلد `unity_migration`

تم تجهيز هذا المجلد بصورة **مستقلة تمامًا** حتى تتمكن من نقله إلى فرع جديد في مستودع Unity الأصلي (`itqann/itqann-rtiqa`) دون الكتابة فوق أي ملفات حالية ودون تعديل `main`.

## 1. محتويات الحزمة
- `../MIGRATION_PLAN.md`: خطة النقل الهندسية الكاملة لجميع أنظمة المعاينة المرجعية.
- `../ASSET_CHECKLIST.csv`: قائمة الأصول ثلاثية الأبعاد، ميزانيات المضلعات، الخامات، التحريك، وحالة الترخيص.
- `../data/rtiqa_reference_catalog.json`: الكتالوج المصدّر آليًا من `src/core/catalog.ts` و`src/core/challenges.ts`.
- `../data/rtiqa_city_layout.json`: مخطط المدينة والنهر والجسور والمباني الـ 16 ومحطات الاستدعاء ومسارات المركبات.
- `Rtiqa.World.Core.asmdef`: ملف تعريف التجميعة المستقلة عن Unity (`noEngineReferences: true`).
- `CatalogModels.cs` و`MatchContracts.cs`: نماذج وعقود C# مرجعية خالية من `UnityEngine` والشبكات.

## 2. خطوات النسخ الآمنة إلى مشروع Unity 6.3 LTS
1. أنشئ فرعًا جديدًا في مستودع Unity الأصلي (لا تعمل على `main` مباشرة):
   ```bash
   git checkout -b feat/unity-migration-reference
   ```
2. انسخ ملفات `unity_core_stubs/` إلى داخل `Assets/RtiqaWorld/Core/` (بعد مراجعتها ودمجها مع ملفات النطاق الموجودة لديك دون حذفها).
3. انسخ `data/*.json` إلى `Assets/Resources/RtiqaWorld/ReferenceData/` أو حوّلها عبر أداة `Editor` إلى `ScriptableObject` لإنتاج النسخ المعتمدة.
4. احتفظ بـ `MIGRATION_PLAN.md` و`ASSET_CHECKLIST.csv` داخل `docs/migration/` للرجوع إليها أثناء المراحل `M0–M6`.

## 3. حزم التصدير اليدوية للمعاينة المرجعية (إن رغبت بالأرشفة)
لتصدير المعاينة الحالية مع ملفات النقل دون تضمين مجلدات البناء الثقيلة:
```bash
zip -r rtiqa_world_reference_export.zip src docs unity_migration index.html package.json tsconfig.json vite.config.ts metadata.json
```

## 4. فحوصات لم تُنفَّذ في بيئة الويب الحالية
- ترجمة ملفات C# باستخدام **.NET SDK** (`dotnet test`).
- استيراد المشروع والتحقق من **Unity 6.3 LTS Editor** و**PlayMode Tests**.
- بناء **Android IL2CPP ARM64** والتحقق من الأداء الفعلي على جهاز متوسط.
- ربط مصادقة الخادم الفعلية (`/api/v1/auth/me`) ومزامنة البطولات واللعب الجماعي الموثوق.

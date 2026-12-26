/**
 * Rtiqa World — Grand Linked Scientific Adventures & Discovery Engine
 *
 * Pure domain module (zero React / Three.js imports).
 * Powers multi-stage, multi-region expeditions connecting real scientific reasoning,
 * 2nd-floor interiors, live 3D apparatus calibration (`requiredRigId`), hidden labs,
 * and rare expedition tools with dynamic seeded values (anti-memorization).
 */

export interface GrandStageChoice {
  readonly id: string;
  readonly labelAr: string;
  readonly labelEn: string;
}

export interface GeneratedGrandStage {
  readonly stageIndex: number;
  readonly regionId: string;
  readonly buildingId?: string;
  readonly requiredRigId?: string;
  readonly waypointX: number;
  readonly waypointZ: number;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly clueAr: string;
  readonly clueEn: string;
  readonly challengePromptAr: string;
  readonly challengePromptEn: string;
  readonly choices: readonly GrandStageChoice[];
  readonly correctChoiceId: string;
  readonly rewardSecretAr: string;
  readonly rewardSecretEn: string;
}

export interface GrandAdventureDef {
  readonly id: string;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly summaryAr: string;
  readonly summaryEn: string;
  readonly rarity: 'rare' | 'epic' | 'legendary';
  readonly rewardXp: number;
  readonly rewardCoins: number;
  readonly rewardGems: number;
  readonly rareBadgeId: string;
  readonly rareTitleAr: string;
  readonly rareTitleEn: string;
  readonly rareToolId?: string;
  readonly buildStages: (seed: number) => readonly GeneratedGrandStage[];
}

export interface GrandAdventureProgressState {
  readonly completedStageKeys: readonly string[]; // `${advId}:${stageIndex}`
  readonly completedAdventureIds: readonly string[];
  readonly discoveredSecrets: readonly string[];
  readonly unlockedHiddenLabs: readonly string[];
}

const GRAND_ADVENTURE_REGISTRY = new Map<string, GrandAdventureDef>();

function makeSeedRng(seed: number): () => number {
  let s = (Math.floor(seed) ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x9e3779b9) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    z = (z ^ (z >>> 16)) >>> 0;
    return z / 4294967296;
  };
}

function rotateChoices(list: GrandStageChoice[], rng: () => number): GrandStageChoice[] {
  const shift = Math.floor(rng() * list.length);
  if (shift === 0) return list;
  return [...list.slice(shift), ...list.slice(0, shift)];
}

const CORE_GRAND_ADVENTURES: readonly GrandAdventureDef[] = [
  {
    id: 'grand-optics-secret-vault',
    titleAr: 'ملحمة النور والمختبر السري المخفي',
    titleEn: 'Grand Light Odyssey & Hidden Quantum Vault',
    summaryAr:
      'تتبّع إشارة ضوئية من مرصد الجامعة إلى الطابق الثاني بالأكاديمية وصولًا إلى المختبر السري المخفي في جبال الشمال.',
    summaryEn:
      'Trace an encoded light beam from the Observatory upper gallery to the Academy 2nd floor and unlock the Hidden Quantum Vault.',
    rarity: 'legendary',
    rewardXp: 240,
    rewardCoins: 180,
    rewardGems: 8,
    rareBadgeId: 'badge-quantum-luminary',
    rareTitleAr: 'وسام حارس النور الكمي',
    rareTitleEn: 'Quantum Light Warden Seal',
    rareToolId: 'tool-quantum-prism',
    buildStages: (seed) => {
      const rng = makeSeedRng(seed + 101);
      const incAngle = 22 + Math.floor(rng() * 35); // 22..56 deg
      const freq = 3 + Math.floor(rng() * 6); // 3..8 THz
      const waveLen = 4 + Math.floor(rng() * 5); // 4..8 nm
      const speedVal = freq * waveLen;
      const vaultCode = incAngle + speedVal;

      return [
        {
          stageIndex: 0,
          regionId: 'region-astronomy-cosmos',
          buildingId: 'obs-base',
          requiredRigId: 'rig-obs-telescope',
          waypointX: 0,
          waypointZ: -56,
          titleAr: '1. مرصد الجامعة: زاوية انعكاس المنظار',
          titleEn: '1. University Observatory: Mirror Reflection Lock',
          clueAr: 'ادخل مرصد الجامعة وعاير التلسكوب (rig-obs-telescope) ثم فك زاوية الانعكاس.',
          clueEn: 'Enter the Observatory, calibrate the 3D telescope rig, and solve the relay angle.',
          challengePromptAr: `يسقط شعاع الليزر على مرآة مستوية بزاوية سقوط ${incAngle}° بالنسبة للعمود المقام. ما زاوية الانعكاس المطلوبة؟`,
          challengePromptEn: `A laser hits a flat mirror at an incidence angle of ${incAngle}° from the normal. What reflection angle aligns the relay?`,
          choices: (() => {
            const wrongComp = 90 - incAngle === incAngle ? incAngle - 15 : 90 - incAngle;
            const wrongDouble = incAngle * 2 === wrongComp ? incAngle + 15 : incAngle * 2;
            return rotateChoices(
              [
                { id: 'ans', labelAr: `${incAngle}° (تساوي زاوية السقوط)`, labelEn: `${incAngle}° (equals incidence)` },
                { id: 'w1', labelAr: `${wrongComp}°`, labelEn: `${wrongComp}°` },
                { id: 'w2', labelAr: `${wrongDouble}°`, labelEn: `${wrongDouble}°` },
              ],
              rng,
            );
          })(),
          correctChoiceId: 'ans',
          rewardSecretAr: 'كُشفت إحداثيات محطة الضبط في الطابق العلوي للأكاديمية!',
          rewardSecretEn: 'Revealed upper-floor relay frequency inside the Science Academy!',
        },
        {
          stageIndex: 1,
          regionId: 'region-science-physics',
          buildingId: 'academy-main',
          requiredRigId: 'rig-academy-ph',
          waypointX: 0,
          waypointZ: -6,
          titleAr: '2. الطابق الثاني بالأكاديمية: موجة الإرسال',
          titleEn: '2. Academy 2nd Floor: Carrier Wave Velocity',
          clueAr: 'عاير منضدة الأكاديمية ثم اصعد الطابق العلوي واستخرج سرعة الموجة الضوئية.',
          clueEn: 'Calibrate the Academy bench, ascend to the 2nd floor, and compute wave speed.',
          challengePromptAr: `تردد الموجة المرصودة ${freq} والطول الموجي ${waveLen}. احسب سرعة الموجة (v = f × λ).`,
          challengePromptEn: `Measured frequency is ${freq} and wavelength is ${waveLen}. Compute wave speed (v = f × λ).`,
          choices: rotateChoices(
            [
              { id: 'ans', labelAr: `${speedVal}`, labelEn: `${speedVal}` },
              { id: 'w1', labelAr: `${freq + waveLen}`, labelEn: `${freq + waveLen}` },
              { id: 'w2', labelAr: `${speedVal + 6}`, labelEn: `${speedVal + 6}` },
            ],
            rng,
          ),
          correctChoiceId: 'ans',
          rewardSecretAr: `تم تحديد موقع المختبر السري المخفي شمال شرق العالم (84, -86) بالرمز ${vaultCode}!`,
          rewardSecretEn: `Located Hidden Quantum Vault at (84, -86) with passcode ${vaultCode}!`,
        },
        {
          stageIndex: 2,
          regionId: 'region-astronomy-cosmos',
          buildingId: 'secret-vault-lab',
          requiredRigId: 'rig-vault-quantum',
          waypointX: 84,
          waypointZ: -86,
          titleAr: '3. المختبر السري المخفي: شيفرة الصمام الكمي',
          titleEn: '3. Hidden Quantum Vault: Final Resonance Key',
          clueAr: 'ادخل المختبر السري (84, -86)، عاير رنّان الحقل الكمي، وأدخل مفتاح التزامن النهائي.',
          clueEn: 'Enter the Hidden Quantum Vault (84, -86), lock the resonator rig, and enter the sync key.',
          challengePromptAr: `يحتاج الصمام الكمي إلى جمع زاوية الانعكاس (${incAngle}) مع سرعة الموجة (${speedVal}). ما الرمز الصحيح؟`,
          challengePromptEn: `The Quantum Valve requires summing reflection angle (${incAngle}) and wave speed (${speedVal}). Enter the final key:`,
          choices: rotateChoices(
            [
              { id: 'ans', labelAr: `${vaultCode}`, labelEn: `${vaultCode}` },
              { id: 'w1', labelAr: `${vaultCode - 10}`, labelEn: `${vaultCode - 10}` },
              { id: 'w2', labelAr: `${Math.abs(speedVal - incAngle)}`, labelEn: `${Math.abs(speedVal - incAngle)}` },
            ],
            rng,
          ),
          correctChoiceId: 'ans',
          rewardSecretAr: 'فُتح المختبر السري بالكامل وأُضيف وسام وأداة المنشور الكمي النادرة!',
          rewardSecretEn: 'Unlocked the Hidden Quantum Vault and claimed the rare Quantum Prism tool!',
        },
      ];
    },
  },
  {
    id: 'grand-bio-river-farm',
    titleAr: 'لغز النهر النظيف والمزرعة الحيوية',
    titleEn: 'Bio-River, Clean Factory & Smart Farm Chain',
    summaryAr:
      'ابدأ من المصنع النظيف بالميناء الغربي، نظّم نمو النباتات بالمزرعة الزجاجية، واختم التشخيص بالعيادة الطبية.',
    summaryEn:
      'Purify river chemistry at the Harbor Factory, balance crops in the Smart Greenhouse, and verify cellular health in the Medical Clinic.',
    rarity: 'epic',
    rewardXp: 195,
    rewardCoins: 150,
    rewardGems: 5,
    rareBadgeId: 'badge-eco-guardian',
    rareTitleAr: 'حارس التوازن الحيوي',
    rareTitleEn: 'Bio-Harmony Guardian',
    rareToolId: 'tool-eco-hydro-kit',
    buildStages: (seed) => {
      const rng = makeSeedRng(seed + 202);
      const volumeLiters = 4 + Math.floor(rng() * 5); // 4..8
      const soluteGrams = volumeLiters * (3 + Math.floor(rng() * 4)); // clean integer concentration
      const conc = soluteGrams / volumeLiters;
      const co2Units = 6;
      const glucoseFactor = 2 + Math.floor(rng() * 3); // 2..4

      return [
        {
          stageIndex: 0,
          regionId: 'region-bio-island',
          buildingId: 'harbor-factory',
          requiredRigId: 'rig-factory-turbine',
          waypointX: -94,
          waypointZ: 34,
          titleAr: '1. المصنع البيئي بالميناء: تركيز محلول التنقية',
          titleEn: '1. Harbor Clean Factory: Filtration Concentration',
          clueAr: 'ادخل المصنع البيئي، شغّل التوربين النظيف ثم اضبط تركيز مرشح المياه النقي.',
          clueEn: 'Enter Harbor Eco-Factory, synchronize the clean turbine rig, and calibrate purifier concentration.',
          challengePromptAr: `لتحضير محلول تنقية، نذيب ${soluteGrams} جم من الملح المعدني في ${volumeLiters} لتر ماء. ما التركيز (جم/لتر)؟`,
          challengePromptEn: `Dissolving ${soluteGrams}g of mineral filter into ${volumeLiters}L water yields what concentration (g/L)?`,
          choices: rotateChoices(
            [
              { id: 'ans', labelAr: `${conc} جم/لتر`, labelEn: `${conc} g/L` },
              { id: 'w1', labelAr: `${conc + 2} جم/لتر`, labelEn: `${conc + 2} g/L` },
              { id: 'w2', labelAr: `${soluteGrams + volumeLiters} جم/لتر`, labelEn: `${soluteGrams + volumeLiters} g/L` },
            ],
            rng,
          ),
          correctChoiceId: 'ans',
          rewardSecretAr: 'تمت تنقية مجرى النهر وتوجيه المياه النقية نحو المزرعة الزجاجية شرقًا!',
          rewardSecretEn: 'Purified harbor stream routed cleanly toward the eastern Bio-Farm!',
        },
        {
          stageIndex: 1,
          regionId: 'region-math-valley',
          buildingId: 'farm-greenhouse',
          requiredRigId: 'rig-farm-irrigation',
          waypointX: 92,
          waypointZ: -4,
          titleAr: '2. المزرعة الزجاجية الذكية: معادلة البناء الضوئي',
          titleEn: '2. Smart Bio-Farm: Photosynthesis Ratio',
          clueAr: 'اضبط صمام الري في المزرعة الزجاجية ثم احسب معادلة البناء الضوئي.',
          clueEn: 'Calibrate the Smart Greenhouse drip valve and balance plant photosynthesis.',
          challengePromptAr: `تحتاج الخلية النباتية ${co2Units} جزيئات CO₂ لإنتاج جزيء جلوكوز واحد. لإنتاج ${glucoseFactor} جزيئات جلوكوز، كم جزيء CO₂ نحتاج؟`,
          challengePromptEn: `A plant needs ${co2Units} CO₂ molecules per glucose molecule. How many CO₂ molecules make ${glucoseFactor} glucose units?`,
          choices: (() => {
            const ansVal = co2Units * glucoseFactor;
            const wrongSum = co2Units + glucoseFactor;
            const wrongAlt = glucoseFactor * 4 === wrongSum ? glucoseFactor * 5 : glucoseFactor * 4;
            return rotateChoices(
              [
                { id: 'ans', labelAr: `${ansVal} جزيئًا`, labelEn: `${ansVal} molecules` },
                { id: 'w1', labelAr: `${wrongSum} جزيئًا`, labelEn: `${wrongSum} molecules` },
                { id: 'w2', labelAr: `${wrongAlt} جزيئًا`, labelEn: `${wrongAlt} molecules` },
              ],
              rng,
            );
          })(),
          correctChoiceId: 'ans',
          rewardSecretAr: 'أينعت محاصيل المزرعة وأُرسلت عيناتها لفحصها بالعيادة الطبية!',
          rewardSecretEn: 'Smart Farm crops flourished! Sample transferred to Medical Clinic.',
        },
        {
          stageIndex: 2,
          regionId: 'region-science-physics',
          buildingId: 'hospital-clinic',
          requiredRigId: 'rig-hospital-vitals',
          waypointX: -74,
          waypointZ: -26,
          titleAr: '3. المستشفى والعيادة العلمية: تشخيص المؤشر الحيوي',
          titleEn: '3. Medical Clinic: Cellular Energy Check',
          clueAr: 'ادخل العيادة الطبية، عاير جهاز الأكسجة الحيوي، ثم أجب عن مصدر طاقة الخلية.',
          clueEn: 'Visit the Medical Clinic, lock the bio-vitals rig, and verify cellular energy.',
          challengePromptAr: 'أي عُضيّة داخل الخلية الحيوية مسؤولة عن تحويل الغذاء والأكسجين إلى طاقة (ATP)؟',
          challengePromptEn: 'Which cellular organelle converts nutrients & oxygen into cellular energy (ATP)?',
          choices: rotateChoices(
            [
              { id: 'ans', labelAr: 'الميتوكوندريا (مصنع الطاقة بالخلية)', labelEn: 'Mitochondria (cellular powerhouse)' },
              { id: 'w1', labelAr: 'الجدار الصخري الخارجي', labelEn: 'External sandstone wall' },
              { id: 'w2', labelAr: 'بوابة الميناء البحري', labelEn: 'Harbor sluice gate' },
            ],
            rng,
          ),
          correctChoiceId: 'ans',
          rewardSecretAr: 'نجح الفحص الحيوي! نلت شارة حارس التوازن الحيوي وأداة الزراعة الذكية.',
          rewardSecretEn: 'Bio-scan verified! Unlocked Bio-Harmony Guardian Badge & Hydro Kit.',
        },
      ];
    },
  },
  {
    id: 'grand-marib-math-heritage',
    titleAr: 'شيفرة مأرب وهندسة الحضارات',
    titleEn: 'Ma’rib Cipher & Math Valley Aqueduct',
    summaryAr:
      'ادخل الطابق الثاني بالمكتبة الكبرى، حلّ نسب القناطر الهندسية بوادي الرياضيات، وفك نقش مأرب التراثي.',
    summaryEn:
      'Explore the Grand Library 2nd floor, balance aqueduct arches in Math Valley, and decode the Sabaean Oasis tablet.',
    rarity: 'epic',
    rewardXp: 210,
    rewardCoins: 165,
    rewardGems: 6,
    rareBadgeId: 'badge-heritage-architect',
    rareTitleAr: 'مهندس الحضارات والحساب',
    rareTitleEn: 'Civilizations & Geometry Architect',
    rareToolId: 'tool-sabaean-astrolabe',
    buildStages: (seed) => {
      const rng = makeSeedRng(seed + 303);
      const baseW = 6 + Math.floor(rng() * 5); // 6..10
      const heightH = 4 + Math.floor(rng() * 5); // 4..8
      const triArea = (baseW * heightH) / 2;
      const archRatio = 2 + Math.floor(rng() * 3); // 2..4
      const spanM = archRatio * 5;

      return [
        {
          stageIndex: 0,
          regionId: 'region-languages-culture',
          buildingId: 'lib-main',
          requiredRigId: 'rig-library-cipher',
          waypointX: -40,
          waypointZ: -28,
          titleAr: '1. الطابق الثاني بالمكتبة: تحليل الجذر اللغوي',
          titleEn: '1. Grand Library 2nd Floor: Linguistic Root Decode',
          clueAr: 'عاير أسطرلاب المكتبة الكبرى ثم اصعد لتحليل المخطوطة التاريخية.',
          clueEn: 'Align the Grand Library Astrolabe rig and ascend to decode the heritage scroll.',
          challengePromptAr: 'في العربية، أي وزن أو جذر يجمع معاني الحكمة والقياس المنظم للأشياء؟',
          challengePromptEn: 'Which classical discipline measures shapes, angles, and aqueduct symmetry systematically?',
          choices: rotateChoices(
            [
              { id: 'ans', labelAr: 'الهندسة والمنطق (قواعد القياس والنسب)', labelEn: 'Geometry & Logic (proportions & angles)' },
              { id: 'w1', labelAr: 'الصدفة العشوائية', labelEn: 'Random guesswork' },
              { id: 'w2', labelAr: 'تكرار الكلمات بلا معنى', labelEn: 'Unstructured repetition' },
            ],
            rng,
          ),
          correctChoiceId: 'ans',
          rewardSecretAr: 'حصلت على خريطة القناة الهندسية في وادي الرياضيات!',
          rewardSecretEn: 'Unlocked the Geometric Aqueduct blueprint in Math Valley!',
        },
        {
          stageIndex: 1,
          regionId: 'region-math-valley',
          waypointX: 84,
          waypointZ: 14,
          titleAr: '2. وادي الرياضيات: مساحة الدعامة المثلثية',
          titleEn: '2. Math Valley Aqueduct: Triangular Truss Area',
          clueAr: 'توجّه إلى قناطر وادي الرياضيات (84, 14) واحسب مساحة دعامة القوس.',
          clueEn: 'Head to the Math Valley Aqueduct (84, 14) and calculate the triangular arch truss area.',
          challengePromptAr: `دعامة مثلثية لقناة المياه قاعدتها ${baseW} م وارتفاعها ${heightH} م. ما مساحتها (½ × القاعدة × الارتفاع)؟`,
          challengePromptEn: `An aqueduct triangular support has base ${baseW}m and height ${heightH}m. What is its area (½ × base × height)?`,
          choices: rotateChoices(
            [
              { id: 'ans', labelAr: `${triArea} م²`, labelEn: `${triArea} m²` },
              { id: 'w1', labelAr: `${baseW * heightH} م²`, labelEn: `${baseW * heightH} m²` },
              { id: 'w2', labelAr: `${baseW + heightH} م²`, labelEn: `${baseW + heightH} m²` },
            ],
            rng,
          ),
          correctChoiceId: 'ans',
          rewardSecretAr: `توازن تدفق القناطر! المفتاح التراثي يربط النسبة 1:${archRatio} إلى واحة سبأ.`,
          rewardSecretEn: `Aqueduct balanced! Carry ratio 1:${archRatio} forward to Sabaean Oasis.`,
        },
        {
          stageIndex: 2,
          regionId: 'region-heritage-civilizations',
          buildingId: 'heritage-pavilion',
          requiredRigId: 'rig-heritage-sundial',
          waypointX: 62,
          waypointZ: 60,
          titleAr: '3. واحة سبأ: تناسب بوابة السد التاريخي',
          titleEn: '3. Sabaean Oasis: Heritage Gate Proportion',
          clueAr: 'عاير المزولة الشمسية داخل جناح الحضارات ثم أكمل تناسب بوابة السد.',
          clueEn: 'Align the Solar Sundial inside Heritage Pavilion and complete the sluice ratio.',
          challengePromptAr: `إذا احتوى السد ${archRatio} وحدات بوابة عرض كل منها 5 أمتار، فكم العرض الإجمالي (${archRatio} × 5)؟`,
          challengePromptEn: `If a sluice spans ${archRatio} modules of 5 meters each, what total span (${archRatio} × 5) unlocks the tablet?`,
          choices: rotateChoices(
            [
              { id: 'ans', labelAr: `${spanM} م`, labelEn: `${spanM} m` },
              { id: 'w1', labelAr: `${spanM + 5} م`, labelEn: `${spanM + 5} m` },
              { id: 'w2', labelAr: `${archRatio + 5} م`, labelEn: `${archRatio + 5} m` },
            ],
            rng,
          ),
          correctChoiceId: 'ans',
          rewardSecretAr: 'فُكّت شيفرة مأرب الكبرى وحصلت على لقب مهندس الحضارات وأسطرلاب سبأ!',
          rewardSecretEn: 'Decoded the Ma’rib tablet and earned Heritage Architect + Sabaean Astrolabe!',
        },
      ];
    },
  },
  {
    id: 'grand-foundations-to-mastery',
    titleAr: 'مسار التأسيس: من المدرسة إلى سوق العلم والطاقة',
    titleEn: 'Foundations Trail: School, Market & Energy Core',
    summaryAr:
      'ابدأ بتفكيك التراكيب في المدرسة، زن الأثقال والأسعار في سوق العلم، ثم شغّل محوّل الطاقة الرئيسي.',
    summaryEn:
      'Master linguistic foundations inside the Academy, balance trade weights in the Science Market, and power the Energy Core.',
    rarity: 'rare',
    rewardXp: 175,
    rewardCoins: 140,
    rewardGems: 5,
    rareBadgeId: 'badge-foundations-scholar',
    rareTitleAr: 'رائد التأسيس والمنطق التطبيقي',
    rareTitleEn: 'Applied Foundations Scholar',
    rareToolId: 'tool-scholar-abacus',
    buildStages: (seed) => {
      const rng = makeSeedRng(seed + 404);
      const unitPrice = 4 + Math.floor(rng() * 5); // 4..8
      const qty = 3 + Math.floor(rng() * 4); // 3..6
      const totalCost = unitPrice * qty;
      const volts = 24;
      const amps = 2 + Math.floor(rng() * 3); // 2, 3, 4
      const ohms = volts / amps;

      return [
        {
          stageIndex: 0,
          regionId: 'region-science-physics',
          buildingId: 'academy-main',
          waypointX: 0,
          waypointZ: -6,
          titleAr: '1. مدرسة وأكاديمية رتقاء: تصنيف الكلمة والتركيب',
          titleEn: '1. Rtiqa School: Structured Word & Logic Assembly',
          clueAr: 'ادخل مبنى المدرسة والأكاديمية واستعد لتأسيس القراءة والمنطق.',
          clueEn: 'Enter the School & Academy hall to bridge language structure with science.',
          challengePromptAr: 'أي جملة تصف علاقة السبب والنتيجة بدقة علمية صحيحة؟',
          challengePromptEn: 'Which statement cleanly expresses scientific cause and effect?',
          choices: rotateChoices(
            [
              { id: 'ans', labelAr: 'كلما زادت المقاومة عند ثبات الجهد، قلّ شدة التيار', labelEn: 'At constant voltage, higher resistance lowers current' },
              { id: 'w1', labelAr: 'الألوان تتغير وحدها دون مصدر ضوئي', labelEn: 'Colors appear without any light source' },
              { id: 'w2', labelAr: 'الكسور أكبر دائمًا من الأعداد الصحيحة', labelEn: 'Fractions are always larger than integers' },
            ],
            rng,
          ),
          correctChoiceId: 'ans',
          rewardSecretAr: 'تم استلام تصريح التاجرة لبنى للدخول إلى موازين سوق العلم!',
          rewardSecretEn: 'Unlocked Merchant Lubna’s trade scale clearance in Science Market!',
        },
        {
          stageIndex: 1,
          regionId: 'region-foundations-village',
          buildingId: 'market-souq',
          requiredRigId: 'rig-market-scale',
          waypointX: -14,
          waypointZ: 48,
          titleAr: '2. سوق العلم والمعرفة: اقتصاد الموارد والحساب',
          titleEn: '2. Science Market Hall: Arithmetic Trade Balance',
          clueAr: 'ادخل سوق العلم (-14, 48)، عاير ميزان السوق، واحسب تكلفة الموارد.',
          clueEn: 'Enter Science Market (-14, 48), calibrate the balance scale, and compute resource cost.',
          challengePromptAr: `تشتري ${qty} حقائب تجارب بسعر ${unitPrice} عملات للحقيبة. ما المبلغ الكلي المطلوب في الميزان؟`,
          challengePromptEn: `Buying ${qty} experiment kits at ${unitPrice} coins each — what exact total balances the ledger?`,
          choices: rotateChoices(
            [
              { id: 'ans', labelAr: `${totalCost} عملة`, labelEn: `${totalCost} coins` },
              { id: 'w1', labelAr: `${unitPrice + qty} عملة`, labelEn: `${unitPrice + qty} coins` },
              { id: 'w2', labelAr: `${totalCost + 4} عملة`, labelEn: `${totalCost + 4} coins` },
            ],
            rng,
          ),
          correctChoiceId: 'ans',
          rewardSecretAr: 'توازنت أرصدة السوق وحُوّلت الدفعة لشراء ملفات محطة الطاقة!',
          rewardSecretEn: 'Market ledger balanced! Coils dispatched to the Energy Core Station.',
        },
        {
          stageIndex: 2,
          regionId: 'region-science-physics',
          buildingId: 'energy-core',
          requiredRigId: 'rig-energy-pylon',
          waypointX: 44,
          waypointZ: 36,
          titleAr: '3. محطة الطاقة: قانون أوم وتغذية الشبكة',
          titleEn: '3. Energy Station: Grid Resistance Lock',
          clueAr: 'ادخل محطة الطاقة (44, 36)، عاير المحوّل الرئيسي، واحسب المقاومة المطلوبة.',
          clueEn: 'Enter Energy Core (44, 36), tune the transformer rig, and verify grid resistance.',
          challengePromptAr: `لتمرير تيار آمن قدره ${amps} أمبير على جهد ${volts} فولت، كم مقاومة أوم نضع في الدائرة (R = V / I)؟`,
          challengePromptEn: `For safe ${amps}A current across a ${volts}V bus, what resistance (R = V / I) locks the grid?`,
          choices: rotateChoices(
            [
              { id: 'ans', labelAr: `${ohms} Ω`, labelEn: `${ohms} Ω` },
              { id: 'w1', labelAr: `${volts * amps} Ω`, labelEn: `${volts * amps} Ω` },
              { id: 'w2', labelAr: `${ohms + 3} Ω`, labelEn: `${ohms + 3} Ω` },
            ],
            rng,
          ),
          correctChoiceId: 'ans',
          rewardSecretAr: 'أُضيئت شبكة الحي بالكامل ونلت وسام رائد التأسيس!',
          rewardSecretEn: 'District grid stabilized! Claimed Applied Foundations Scholar Seal.',
        },
      ];
    },
  },
  {
    id: 'grand-energy-robotics-circuit',
    titleAr: 'دائرة الروبوتات والذكاء الميداني',
    titleEn: 'Robotics Hangar & Autonomous Circuit Expedition',
    summaryAr:
      'برمج ذراع الروبوت في حظيرة الابتكار، اربطها ببيانات الاستشعار، واختبر الدقة التكتيكية.',
    summaryEn:
      'Program the Robotics Hangar servo rig, decode binary logic states, and activate autonomous guidance.',
    rarity: 'epic',
    rewardXp: 215,
    rewardCoins: 170,
    rewardGems: 7,
    rareBadgeId: 'badge-robotics-commander',
    rareTitleAr: 'مهندس الروبوتات المستقلة',
    rareTitleEn: 'Autonomous Robotics Commander',
    rareToolId: 'tool-servo-pulse-core',
    buildStages: (seed) => {
      const rng = makeSeedRng(seed + 505);
      const stepDeg = 15 + Math.floor(rng() * 4) * 5; // 15, 20, 25, 30
      const pulses = 3 + Math.floor(rng() * 3); // 3..5
      const totalDeg = stepDeg * pulses;
      const bitA = rng() > 0.5 ? 1 : 0;
      const bitB = 1;
      const andOut = bitA && bitB ? 1 : 0;

      return [
        {
          stageIndex: 0,
          regionId: 'region-tech-city',
          buildingId: 'lab-hangar',
          requiredRigId: 'rig-lab-servo',
          waypointX: 32,
          waypointZ: -44,
          titleAr: '1. مختبر الروبوتات: معايرة نبضات الذراع',
          titleEn: '1. Robotics Hangar: Servo Pulse Kinematics',
          clueAr: 'ادخل مختبر الروبوتات (32, -44) وعاير ذراع السيرفو الحية ثم احسب الدوران.',
          clueEn: 'Enter Robotics Hangar (32, -44), calibrate the 3D servo arm, and compute net angle.',
          challengePromptAr: `يتحرك المحرك ${stepDeg}° في كل نبضة برمجية. بعد ${pulses} نبضات متتالية، ما زاوية الذراع؟`,
          challengePromptEn: `A stepper rotates ${stepDeg}° per command pulse. After ${pulses} pulses, what angle does the arm reach?`,
          choices: rotateChoices(
            [
              { id: 'ans', labelAr: `${totalDeg}°`, labelEn: `${totalDeg}°` },
              { id: 'w1', labelAr: `${stepDeg + pulses}°`, labelEn: `${stepDeg + pulses}°` },
              { id: 'w2', labelAr: `${totalDeg + 15}°`, labelEn: `${totalDeg + 15}°` },
            ],
            rng,
          ),
          correctChoiceId: 'ans',
          rewardSecretAr: 'تزامنت ذراع التجميع! انتقل لبوابة المنطق الرقمي في الطابق العلوي.',
          rewardSecretEn: 'Assembly arm synced! Proceed to upper logic gate terminal.',
        },
        {
          stageIndex: 1,
          regionId: 'region-tech-city',
          buildingId: 'lab-hangar',
          waypointX: 32,
          waypointZ: -44,
          titleAr: '2. بوابة المنطق الرقمي (AND Gate)',
          titleEn: '2. Upper Deck: Digital Logic Gate (AND)',
          clueAr: 'تحقق من إشارة الأمان الثنائية قبل تشغيل وحدة التحكم المستقلة.',
          clueEn: 'Verify dual-sensor binary AND safety signal before activating autonomous navigation.',
          challengePromptAr: `في بوابة الضرب المنطقية (AND)، إذا كان المستشعر الأول = ${bitA} والثاني = ${bitB}، فما الخرج النهائي؟`,
          challengePromptEn: `In an AND logic gate, with Sensor A = ${bitA} and Sensor B = ${bitB}, what is the digital output?`,
          choices: rotateChoices(
            [
              { id: 'ans', labelAr: `${andOut}`, labelEn: `${andOut}` },
              { id: 'w1', labelAr: `${andOut === 1 ? 0 : 1}`, labelEn: `${andOut === 1 ? 0 : 1}` },
              { id: 'w2', labelAr: '2', labelEn: '2' },
            ],
            rng,
          ),
          correctChoiceId: 'ans',
          rewardSecretAr: 'فُعّل نظام الملاحة الذكية وحصلت على نواة السيرفو النادرة!',
          rewardSecretEn: 'Autonomous guidance online! Unlocked Rare Servo Pulse Core!',
        },
      ];
    },
  },
];

export function registerGrandAdventure(def: GrandAdventureDef): void {
  GRAND_ADVENTURE_REGISTRY.set(def.id, def);
}

for (const adv of CORE_GRAND_ADVENTURES) {
  registerGrandAdventure(adv);
}

export function getAllGrandAdventures(): readonly GrandAdventureDef[] {
  return Array.from(GRAND_ADVENTURE_REGISTRY.values());
}

export function getGrandAdventureById(id: string): GrandAdventureDef | undefined {
  return GRAND_ADVENTURE_REGISTRY.get(id);
}

export function createInitialGrandAdventureProgress(): GrandAdventureProgressState {
  return {
    completedStageKeys: [],
    completedAdventureIds: [],
    discoveredSecrets: [],
    unlockedHiddenLabs: [],
  };
}

export function getGrandAdventureStageIndex(
  advId: string,
  progress: GrandAdventureProgressState,
  seed: number,
): number {
  const def = getGrandAdventureById(advId);
  if (!def) return 0;
  const stages = def.buildStages(seed);
  for (let i = 0; i < stages.length; i++) {
    if (!progress.completedStageKeys.includes(`${advId}:${i}`)) {
      return i;
    }
  }
  return stages.length;
}

export function solveGrandAdventureStage(
  advId: string,
  stageIndex: number,
  chosenId: string,
  seed: number,
  progress: GrandAdventureProgressState,
  options?: {
    calibratedRigIds?: readonly string[];
    enforceRigCheck?: boolean;
  },
): {
  ok: boolean;
  alreadyDone?: boolean;
  missingRigId?: string;
  completedAdventure: boolean;
  nextProgress: GrandAdventureProgressState;
  secretAr: string;
  secretEn: string;
  xpEarned: number;
  coinsEarned: number;
  gemsEarned: number;
  rareToolId?: string;
} {
  const def = getGrandAdventureById(advId);
  if (!def) {
    return {
      ok: false,
      completedAdventure: false,
      nextProgress: progress,
      secretAr: 'المغامرة غير موجودة.',
      secretEn: 'Expedition not found.',
      xpEarned: 0,
      coinsEarned: 0,
      gemsEarned: 0,
    };
  }
  const stages = def.buildStages(seed);
  const stage = stages[stageIndex];
  if (!stage) {
    return {
      ok: false,
      completedAdventure: false,
      nextProgress: progress,
      secretAr: 'مرحلة غير صالحة.',
      secretEn: 'Invalid stage.',
      xpEarned: 0,
      coinsEarned: 0,
      gemsEarned: 0,
    };
  }

  const key = `${advId}:${stageIndex}`;
  if (progress.completedStageKeys.includes(key)) {
    return {
      ok: true,
      alreadyDone: true,
      completedAdventure: progress.completedAdventureIds.includes(advId),
      nextProgress: progress,
      secretAr: stage.rewardSecretAr,
      secretEn: stage.rewardSecretEn,
      xpEarned: 0,
      coinsEarned: 0,
      gemsEarned: 0,
    };
  }

  if (
    options?.enforceRigCheck &&
    stage.requiredRigId &&
    !(options.calibratedRigIds ?? []).includes(stage.requiredRigId)
  ) {
    return {
      ok: false,
      missingRigId: stage.requiredRigId,
      completedAdventure: false,
      nextProgress: progress,
      secretAr: `يتطلب أولًا معايرة الجهاز التفاعلي (${stage.requiredRigId}) داخل المبنى!`,
      secretEn: `First calibrate the live 3D workbench (${stage.requiredRigId}) inside the building!`,
      xpEarned: 0,
      coinsEarned: 0,
      gemsEarned: 0,
    };
  }

  if (chosenId !== stage.correctChoiceId) {
    return {
      ok: false,
      completedAdventure: false,
      nextProgress: progress,
      secretAr: 'تحقق من المعادلة أو المفهوم العلمي وحاول مجددًا — المعرفة الدقيقة هي مفتاح التقدم!',
      secretEn: 'Recheck the scientific formula or concept and retry — precision unlocks progress!',
      xpEarned: 0,
      coinsEarned: 0,
      gemsEarned: 0,
    };
  }

  const completedStageKeys = [...progress.completedStageKeys, key];
  const allDone = stages.every((_, idx) => completedStageKeys.includes(`${advId}:${idx}`));
  const completedAdventureIds =
    allDone && !progress.completedAdventureIds.includes(advId)
      ? [...progress.completedAdventureIds, advId]
      : progress.completedAdventureIds;
  const discoveredSecrets = progress.discoveredSecrets.includes(key)
    ? progress.discoveredSecrets
    : [...progress.discoveredSecrets, key];
  const unlockedHiddenLabs =
    stage.buildingId === 'secret-vault-lab' && !progress.unlockedHiddenLabs.includes('secret-vault-lab')
      ? [...progress.unlockedHiddenLabs, 'secret-vault-lab']
      : progress.unlockedHiddenLabs;

  return {
    ok: true,
    completedAdventure: allDone,
    nextProgress: {
      completedStageKeys,
      completedAdventureIds,
      discoveredSecrets,
      unlockedHiddenLabs,
    },
    secretAr: stage.rewardSecretAr,
    secretEn: stage.rewardSecretEn,
    xpEarned: allDone ? def.rewardXp : 45,
    coinsEarned: allDone ? def.rewardCoins : 35,
    gemsEarned: allDone ? def.rewardGems : 0,
    rareToolId: allDone ? def.rareToolId : undefined,
  };
}

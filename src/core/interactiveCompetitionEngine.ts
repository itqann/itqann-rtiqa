/**
 * Rtiqa World — Multi-Tier Action-Learning Competition Engine
 * Pure domain module (zero React / Three.js imports).
 *
 * Connects Arabic/English letters, reading, arithmetic, fractions, geometry,
 * optics, circuits, safe chemistry, coding, and heritage directly into tactile
 * scientific combat rounds (shield charge, resonance blast, barrier tuning,
 * circuit calibration, word-blade forging) across all 5 learner tiers.
 *
 * Designed as an extensible template registry so thousands of future lessons,
 * competitions, languages, and regions can be plugged in cleanly.
 */

import { ScientificDiscipline } from './scientificCombatEngine';
import { LearnerTier } from './smartLearningEngine';

export type CompetitionMechanic =
  | 'word_forge'
  | 'fraction_balance'
  | 'prism_angle'
  | 'ohm_circuit'
  | 'vector_shield'
  | 'ph_neutralizer'
  | 'code_route'
  | 'color_resonance'
  | 'equation_strike'
  | 'heritage_cipher';

export interface CompetitionOption {
  readonly id: string;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly badge?: string;
}

export interface CompetitionRound {
  readonly id: string;
  readonly templateId: string;
  readonly mechanic: CompetitionMechanic;
  readonly tier: LearnerTier;
  readonly discipline: ScientificDiscipline;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly promptAr: string;
  readonly promptEn: string;
  readonly combatContextAr: string;
  readonly combatContextEn: string;
  readonly hintAr: string;
  readonly hintEn: string;
  readonly speakText?: string;
  readonly speakLang?: 'ar-SA' | 'en-US';
  readonly options: readonly CompetitionOption[];
  readonly correctOptionId: string;
  readonly explanationAr: string;
  readonly explanationEn: string;
  readonly timeLimitSec: number;
  readonly baseShieldGain: number;
  readonly baseXpReward: number;
  readonly baseCoinReward: number;
  readonly baseDamageMultiplier: number;
}

export interface CompetitionTemplate {
  readonly id: string;
  readonly mechanic: CompetitionMechanic;
  readonly supportedTiers: readonly LearnerTier[];
  readonly discipline: ScientificDiscipline;
  readonly buildRound: (tier: LearnerTier, seed: number) => CompetitionRound;
}

export interface CompetitionScoreResult {
  readonly correct: boolean;
  readonly speedBonusRatio: number;
  readonly comboMultiplier: number;
  readonly shieldDelta: number;
  readonly damageMultiplier: number;
  readonly xpAwarded: number;
  readonly coinsAwarded: number;
  readonly masteryCredit: number; // Strictly 0 on wrong answer — no fake mastery
  readonly feedbackAr: string;
  readonly feedbackEn: string;
}

const TEMPLATE_REGISTRY = new Map<string, CompetitionTemplate>();

function pickFrom<T>(arr: readonly T[], seed: number): T {
  const idx = Math.abs(Math.floor(seed)) % arr.length;
  return arr[idx];
}

function deterministicShuffle<T>(items: readonly T[], seed: number): T[] {
  const arr = [...items];
  let s = Math.abs(Math.floor(seed * 2654435761)) || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

const CORE_TEMPLATES: readonly CompetitionTemplate[] = [
  // 1) Word / Letter Forge (Kids, Beginner)
  {
    id: 'tpl-word-forge',
    mechanic: 'word_forge',
    supportedTiers: ['kids', 'beginner'],
    discipline: 'language_logic',
    buildRound(tier, seed) {
      const bank = [
        {
          wordAr: 'نُور',
          missing: 'ن',
          opts: ['ن', 'ب', 'ت', 'ر'],
          speak: 'نور',
          speakLang: 'ar-SA' as const,
          clueAr: 'يكشف الأهداف بالضوء — اختر الحرف الأول لكلمة «_ُور»',
          clueEn: 'Reveals rivals with light — pick the first letter of "_oor" (Light)',
          expAr: '«نور» تبدأ بحرف النون (ن)، وهو يغذي طاقة البصريات!',
          expEn: '"Noor" (light) starts with Nun (ن), charging your optics sensor!',
        },
        {
          wordAr: 'قَمَر',
          missing: 'ق',
          opts: ['ق', 'ف', 'ك', 'م'],
          speak: 'قمر',
          speakLang: 'ar-SA' as const,
          clueAr: 'يضيء ليل رتقاء — اختر الحرف الأول لكلمة «_َمَر»',
          clueEn: 'Shines above Rtiqa — pick the first letter of "_amar" (Moon)',
          expAr: '«قمر» تبدأ بحرف القاف (ق)، ممتاز في تمييز الأصوات!',
          expEn: '"Qamar" (moon) begins with Qaf (ق). Great phonetic aim!',
        },
        {
          wordAr: 'ATOM',
          missing: 'A',
          opts: ['A', 'E', 'O', 'M'],
          speak: 'Atom',
          speakLang: 'en-US' as const,
          clueAr: 'وحدة بناء المادة — اختر الحرف الأول لكلمة «_TOM»',
          clueEn: 'Building block of matter — pick the opening letter of "_TOM"',
          expAr: 'كلمة ATOM تبدأ بحرف A وتفتح طاقة الكيمياء!',
          expEn: 'ATOM starts with A, unlocking safe chemistry charge!',
        },
        {
          wordAr: 'PRISM',
          missing: 'P',
          opts: ['P', 'B', 'D', 'T'],
          speak: 'Prism',
          speakLang: 'en-US' as const,
          clueAr: 'يحلل الضوء الأبيض لألوانه — اختر أول حرف في «_RISM»',
          clueEn: 'Splits white light into a rainbow — pick the first letter of "_RISM"',
          expAr: 'PRISM يبدأ بحرف P ويشحن درع البصريات!',
          expEn: 'PRISM starts with P, charging your optical lens!',
        },
      ];
      const item = pickFrom(bank, seed);
      const shuffled = deterministicShuffle(item.opts, seed + 3);
      return {
        id: `word-forge-${tier}-${seed}`,
        templateId: 'tpl-word-forge',
        mechanic: 'word_forge',
        tier,
        discipline: 'language_logic',
        titleAr: 'سيف الحروف والطاقة',
        titleEn: 'Letter-Blade Forge',
        promptAr: item.clueAr,
        promptEn: item.clueEn,
        combatContextAr: 'إكمال الكلمة يشحن موجة البصيرة ويكشف خصمك!',
        combatContextEn: 'Completing the word fires a Cipher Insight pulse!',
        hintAr: 'استمع إلى النطق جيدًا وركّز على أول صوت تسمعه.',
        hintEn: 'Listen closely to the first phonetic sound you hear.',
        speakText: item.speak,
        speakLang: item.speakLang,
        options: shuffled.map((ch) => ({ id: ch, labelAr: ch, labelEn: ch })),
        correctOptionId: item.missing,
        explanationAr: item.expAr,
        explanationEn: item.expEn,
        timeLimitSec: tier === 'kids' ? 28 : 22,
        baseShieldGain: 18,
        baseXpReward: tier === 'kids' ? 32 : 38,
        baseCoinReward: 16,
        baseDamageMultiplier: 1.25,
      };
    },
  },

  // 2) Color Mixing Resonance (Kids, Beginner)
  {
    id: 'tpl-color-resonance',
    mechanic: 'color_resonance',
    supportedTiers: ['kids', 'beginner'],
    discipline: 'optics',
    buildRound(tier, seed) {
      const bank = [
        {
          mixAr: 'الأزرق + الأصفر',
          mixEn: 'Blue + Yellow',
          ansId: 'green',
          opts: [
            { id: 'green', labelAr: 'أخضر (درع حيوي)', labelEn: 'Green (Bio Shield)', badge: '🟢' },
            { id: 'purple', labelAr: 'بنفسجي (مغناطيس)', labelEn: 'Purple (Magnet)', badge: '🟣' },
            { id: 'orange', labelAr: 'برتقالي (زخم)', labelEn: 'Orange (Kinetic)', badge: '🟠' },
            { id: 'red', labelAr: 'أحمر', labelEn: 'Red', badge: '🔴' },
          ],
          expAr: 'مزج الأزرق والأصفر ينتج اللون الأخضر لتفعيل طاقة الأحياء!',
          expEn: 'Blue + Yellow mixes into Green, powering ecological focus!',
        },
        {
          mixAr: 'الأحمر + الأزرق',
          mixEn: 'Red + Blue',
          ansId: 'purple',
          opts: [
            { id: 'purple', labelAr: 'بنفسجي (مغناطيس)', labelEn: 'Purple (Magnet)', badge: '🟣' },
            { id: 'green', labelAr: 'أخضر (حيوي)', labelEn: 'Green (Bio)', badge: '🟢' },
            { id: 'yellow', labelAr: 'أصفر (طاقة)', labelEn: 'Yellow (Energy)', badge: '🟡' },
            { id: 'white', labelAr: 'أبيض', labelEn: 'White', badge: '⚪' },
          ],
          expAr: 'الأحمر + الأزرق ينتج البنفسجي ويقوّي المجال المغناطيسي!',
          expEn: 'Red + Blue produces Purple, boosting magnetic polarity!',
        },
      ];
      const item = pickFrom(bank, seed);
      return {
        id: `color-res-${tier}-${seed}`,
        templateId: 'tpl-color-resonance',
        mechanic: 'color_resonance',
        tier,
        discipline: 'optics',
        titleAr: 'رنين الألوان الضوئية',
        titleEn: 'Chromatic Shield Mix',
        promptAr: `امزج ${item.mixAr} لتفعيل تردد الدرع الصحيح!`,
        promptEn: `Mix ${item.mixEn} to lock the correct shield frequency!`,
        combatContextAr: 'اللون المطابق يفعّل درعًا فوريًا يمتص الضربة القادمة.',
        combatContextEn: 'Matching the color resonates your active shield barrier.',
        hintAr: 'تذكّر عجلة الألوان الأساسية (أحمر، أزرق، أصفر).',
        hintEn: 'Recall the primary pigment wheel (Red, Blue, Yellow).',
        options: deterministicShuffle(item.opts, seed + 5),
        correctOptionId: item.ansId,
        explanationAr: item.expAr,
        explanationEn: item.expEn,
        timeLimitSec: 25,
        baseShieldGain: 22,
        baseXpReward: 34,
        baseCoinReward: 15,
        baseDamageMultiplier: 1.2,
      };
    },
  },

  // 3) Fraction Energy Balancing (Beginner, School)
  {
    id: 'tpl-fraction-balance',
    mechanic: 'fraction_balance',
    supportedTiers: ['kids', 'beginner', 'school'],
    discipline: 'math_geo',
    buildRound(tier, seed) {
      const bank =
        tier === 'kids'
          ? [
              {
                promptAr: 'لديك 4 بطاريات وأضفت 3 أخرى. كم تصبح طاقتك؟',
                promptEn: 'You have 4 energy cells and pick up 3 more. Total power?',
                correct: '7',
                opts: ['6', '7', '8', '5'],
                expAr: '4 + 3 = 7 بطاريات جاهزة للانطلاق!',
                expEn: '4 + 3 = 7 full energy cells ready!',
              },
              {
                promptAr: 'درعك قوته 10 وانخفض 4 وحدات. كم بقي؟',
                promptEn: 'Your shield holds 10 units and absorbs 4. How much remains?',
                correct: '6',
                opts: ['5', '6', '7', '4'],
                expAr: '10 - 4 = 6 وحدات متبقية في الدرع.',
                expEn: '10 - 4 = 6 shield units remaining.',
              },
            ]
          : [
              {
                promptAr: 'لموازنة قبة الدفاع، ما ناتج: 1/2 + 1/4 ؟',
                promptEn: 'To stabilize the Vector Dome, compute: 1/2 + 1/4',
                correct: '3/4',
                opts: ['2/6', '3/4', '1/3', '2/4'],
                expAr: 'نوحّد المقامات: 2/4 + 1/4 = 3/4 من سعة القبة!',
                expEn: 'Common denominator: 2/4 + 1/4 = 3/4 dome capacity!',
              },
              {
                promptAr: 'وزّعنا 3/5 من الطاقة للدرع و1/5 للسرعة. كم المجموع؟',
                promptEn: '3/5 power to shield + 1/5 to dash. Total energy fraction?',
                correct: '4/5',
                opts: ['4/5', '4/10', '2/5', '1'],
                expAr: 'لأن المقام متساوٍ (5)، نجمع البسطين: 3 + 1 = 4 فتصبح 4/5.',
                expEn: 'Same denominator (5), add numerators: 3 + 1 = 4 => 4/5.',
              },
            ];
      const item = pickFrom(bank, seed);
      return {
        id: `frac-bal-${tier}-${seed}`,
        templateId: 'tpl-fraction-balance',
        mechanic: 'fraction_balance',
        tier,
        discipline: 'math_geo',
        titleAr: tier === 'kids' ? 'موازنة بطاريات الدرع' : 'موازنة الكسور الهندسية',
        titleEn: tier === 'kids' ? 'Energy Cell Balance' : 'Fraction Energy Balance',
        promptAr: item.promptAr,
        promptEn: item.promptEn,
        combatContextAr: 'التوازن الدقيق يرفع درع القبة الهندسية ويقلل استهلاك التركيز.',
        combatContextEn: 'Balanced ratios harden your geometric Vector Dome.',
        hintAr: tier === 'kids' ? 'عدّ على أصابعك أو خط الأعداد خطوة خطوة.' : 'اجعل المقامين متساويين قبل جمع البسطين.',
        hintEn: tier === 'kids' ? 'Count step by step along the number line.' : 'Find a common denominator before adding numerators.',
        options: deterministicShuffle(item.opts, seed + 2).map((v) => ({ id: v, labelAr: v, labelEn: v })),
        correctOptionId: item.correct,
        explanationAr: item.expAr,
        explanationEn: item.expEn,
        timeLimitSec: tier === 'kids' ? 26 : 20,
        baseShieldGain: 24,
        baseXpReward: tier === 'kids' ? 34 : 44,
        baseCoinReward: 20,
        baseDamageMultiplier: 1.32,
      };
    },
  },

  // 4) Mirror Refraction / Prism Angle (School, University, Advanced)
  {
    id: 'tpl-prism-angle',
    mechanic: 'prism_angle',
    supportedTiers: ['beginner', 'school', 'university', 'advanced'],
    discipline: 'optics',
    buildRound(tier, seed) {
      const incident = tier === 'university' || tier === 'advanced' ? 42 : 35 + (seed % 3) * 10;
      const correct = String(incident);
      const opts = [correct, String(incident + 15), String(90 - incident), String(Math.max(10, incident - 10))];
      const unique = Array.from(new Set(opts));
      while (unique.length < 4) unique.push(String(incident + 20 + unique.length * 5));
      return {
        id: `prism-angle-${tier}-${seed}`,
        templateId: 'tpl-prism-angle',
        mechanic: 'prism_angle',
        tier,
        discipline: 'optics',
        titleAr: 'ضبط زاوية الموشور العاكس',
        titleEn: 'Prism Reflection Lock',
        promptAr: `شعاع ساقط يصنع زاوية ${incident}° مع العمود المقام. ما زاوية الانعكاس لإصابة الهدف؟`,
        promptEn: `Incoming beam hits at ${incident}° from the normal. Pick the reflection angle to strike!`,
        combatContextAr: 'إصابة الزاوية الدقيقة تُضاعف اختراق شعاع البصريات وتكسر الدروع العاكسة.',
        combatContextEn: 'Exact reflection locks your beam cleanly around rival barriers.',
        hintAr: 'تذكّر قانون الانعكاس: زاوية السقوط = زاوية الانعكاس.',
        hintEn: 'Law of Reflection: angle of incidence equals angle of reflection.',
        options: deterministicShuffle(unique, seed + 7).map((v) => ({
          id: v,
          labelAr: `${v}°`,
          labelEn: `${v}°`,
        })),
        correctOptionId: correct,
        explanationAr: `حسب قانون الانعكاس الضوئي، زاوية الانعكاس تساوي زاوية السقوط (${incident}°).`,
        explanationEn: `By the Law of Reflection, reflection equals incidence (${incident}°).`,
        timeLimitSec: tier === 'advanced' ? 14 : 19,
        baseShieldGain: 16,
        baseXpReward: tier === 'advanced' ? 68 : 48,
        baseCoinReward: 24,
        baseDamageMultiplier: 1.48,
      };
    },
  },

  // 5) Ohm Circuit Tuner (School, University, Advanced)
  {
    id: 'tpl-ohm-circuit',
    mechanic: 'ohm_circuit',
    supportedTiers: ['school', 'university', 'advanced'],
    discipline: 'electricity',
    buildRound(tier, seed) {
      const voltage = tier === 'advanced' ? 24 : 12;
      const resistance = seed % 2 === 0 ? 4 : 6;
      const current = voltage / resistance;
      const correct = `${current}A`;
      const opts = [`${current}A`, `${current + 2}A`, `${Math.max(1, current - 1)}A`, `${voltage * resistance}A`];
      return {
        id: `ohm-circuit-${tier}-${seed}`,
        templateId: 'tpl-ohm-circuit',
        mechanic: 'ohm_circuit',
        tier,
        discipline: 'electricity',
        titleAr: 'موالفة دائرة أوم الدفاعية',
        titleEn: 'Ohm Circuit Shield Tuner',
        promptAr: `بطارية ${voltage}V ومقاومة ${resistance}Ω. ما شدة التيار (I = V / R) لتشغيل الدرع؟`,
        promptEn: `Battery ${voltage}V across ${resistance}Ω resistor. Current (I = V / R) to power the shield?`,
        combatContextAr: 'التيار المضبوط يمنحك درعًا كهربائيًا مستقرًا دون تسرب طاقة!',
        combatContextEn: 'Exact current charges your Electric Barrier with zero overload loss.',
        hintAr: 'اقسم فرق الجهد (V) على المقاومة (R).',
        hintEn: 'Divide voltage (V) by resistance (R).',
        options: deterministicShuffle(opts, seed + 11).map((v) => ({ id: v, labelAr: v, labelEn: v })),
        correctOptionId: correct,
        explanationAr: `I = V / R = ${voltage} / ${resistance} = ${current}A.`,
        explanationEn: `I = V / R = ${voltage} / ${resistance} = ${current}A.`,
        timeLimitSec: tier === 'advanced' ? 14 : 18,
        baseShieldGain: 28,
        baseXpReward: tier === 'advanced' ? 72 : 52,
        baseCoinReward: 26,
        baseDamageMultiplier: 1.42,
      };
    },
  },

  // 6) Safe Chemistry pH Neutralizer (School, University, Advanced)
  {
    id: 'tpl-ph-neutralizer',
    mechanic: 'ph_neutralizer',
    supportedTiers: ['school', 'university', 'advanced'],
    discipline: 'chemistry',
    buildRound(tier, seed) {
      const bank = [
        {
          promptAr: 'وسط حمضي بدرجة pH = 4 — أي نوع محلول نضيف للوصول إلى التعادل الآمن (pH = 7)؟',
          promptEn: 'Sample is acidic at pH = 4. Which addition moves it safely toward neutral (pH = 7)?',
          correct: 'base',
          opts: [
            { id: 'base', labelAr: 'قاعدي لطيف (pH > 7)', labelEn: 'Mild Base (pH > 7)' },
            { id: 'acid', labelAr: 'حمضي أقوى (pH < 4)', labelEn: 'Stronger Acid (pH < 4)' },
            { id: 'salt', labelAr: 'زيت غير قطبي', labelEn: 'Non-polar oil' },
            { id: 'none', labelAr: 'تركه دون موازنة', labelEn: 'Leave unbalanced' },
          ],
          expAr: 'معادلة الوسط الحمضي الآمن تتم بإضافة قاعدة لطيفة تقربه من pH = 7.',
          expEn: 'Neutralizing an acidic medium requires a mild base toward pH = 7.',
        },
        {
          promptAr: 'وسط قاعدي بدرجة pH = 10 — ما الخطوة العلمية للوصول للتعادل؟',
          promptEn: 'Medium reads pH = 10 (basic). How do you safely neutralize it?',
          correct: 'mild-acid',
          opts: [
            { id: 'mild-acid', labelAr: 'حمض مخفف (pH < 7)', labelEn: 'Dilute Acid (pH < 7)' },
            { id: 'strong-base', labelAr: 'قاعدة أقوى (pH = 13)', labelEn: 'Stronger Base (pH = 13)' },
            { id: 'heat', labelAr: 'تسخين عشوائي', labelEn: 'Random heating' },
            { id: 'sand', labelAr: 'إضافة رمل جاف', labelEn: 'Dry sand' },
          ],
          expAr: 'لخفض درجة pH من 10 نحو 7 نضيف محلولًا حمضيًا مخففًا وآمنًا.',
          expEn: 'Lowering pH from 10 toward 7 uses a safe dilute acid.',
        },
      ];
      const item = pickFrom(bank, seed);
      return {
        id: `ph-neut-${tier}-${seed}`,
        templateId: 'tpl-ph-neutralizer',
        mechanic: 'ph_neutralizer',
        tier,
        discipline: 'chemistry',
        titleAr: 'موازن التفاعل الآمن (pH)',
        titleEn: 'Safe pH Neutralizer',
        promptAr: item.promptAr,
        promptEn: item.promptEn,
        combatContextAr: 'الوصول إلى التعادل يفعّل سحابة الدرع الكيميائي الآمن ويصد الاندفاع!',
        combatContextEn: 'Achieving neutrality deploys a safe buffering cloud.',
        hintAr: 'مقياس pH: أقل من 7 حمضي، 7 متعادل، أعلى من 7 قاعدي.',
        hintEn: 'pH scale: <7 acidic, 7 neutral, >7 basic.',
        options: deterministicShuffle(item.opts, seed + 13),
        correctOptionId: item.correct,
        explanationAr: item.expAr,
        explanationEn: item.expEn,
        timeLimitSec: 18,
        baseShieldGain: 26,
        baseXpReward: 54,
        baseCoinReward: 24,
        baseDamageMultiplier: 1.38,
      };
    },
  },

  // 7) Code-Drone Route Strike (All Tiers!)
  {
    id: 'tpl-code-route',
    mechanic: 'code_route',
    supportedTiers: ['kids', 'beginner', 'school', 'university', 'advanced'],
    discipline: 'mechanics',
    buildRound(tier, seed) {
      const bank =
        tier === 'kids' || tier === 'beginner'
          ? {
              promptAr: 'روبوت «رافق» يريد التحرك خطوتين للأمام ثم يمينًا. ما الكود الصحيح؟',
              promptEn: 'Rafeq wants to step forward twice, then turn right. Pick the code!',
              correct: 'fwd-fwd-r',
              opts: [
                { id: 'fwd-fwd-r', labelAr: 'تقدّم → تقدّم → يمين', labelEn: 'FWD → FWD → RIGHT' },
                { id: 'r-fwd-fwd', labelAr: 'يمين → تقدّم → تقدّم', labelEn: 'RIGHT → FWD → FWD' },
                { id: 'fwd-l-fwd', labelAr: 'تقدّم → يسار → تقدّم', labelEn: 'FWD → LEFT → FWD' },
                { id: 'back-fwd', labelAr: 'رجوع → تقدّم', labelEn: 'BACK → FWD' },
              ],
              expAr: 'تسلسل الأوامر الدقيق: تقدّم، تقدّم، ثم التفاف يمينًا!',
              expEn: 'Exact sequence execution: FWD, FWD, then RIGHT!',
            }
          : tier === 'university' || tier === 'advanced'
            ? {
                promptAr: 'لتقليل زمن البحث في قائمة مرتّبة من 1024 عنصرًا قتاليًا، أي خوارزمية أسرع؟',
                promptEn: 'Fastest search over 1,024 sorted target nodes?',
                correct: 'binary',
                opts: [
                  { id: 'binary', labelAr: 'بحث ثنائي O(log n) (~10 خطوات)', labelEn: 'Binary Search O(log n) (~10)' },
                  { id: 'linear', labelAr: 'بحث خطي O(n) (~1024 خطوة)', labelEn: 'Linear Search O(n) (~1024)' },
                  { id: 'quad', labelAr: 'مقارنة مزدوجة O(n²)', labelEn: 'Nested Loop O(n²)' },
                  { id: 'rand', labelAr: 'تخمين عشوائي', labelEn: 'Random guess' },
                ],
                expAr: 'البحث الثنائي ينصّف المساحة في كل خطوة: log₂(1024) = 10 خطوات فقط!',
                expEn: 'Binary search halves the range every step: log₂(1024) = 10 comparisons!',
              }
            : {
                promptAr: 'إذا كان عدّاد الحلقة: for (i = 0; i < 4; i++) يطلق شرارة، كم شرارة ستخرج؟',
                promptEn: 'Loop `for (i = 0; i < 4; i++)` fires a pulse. How many pulses total?',
                correct: '4',
                opts: [
                  { id: '4', labelAr: '4 نبضات (i = 0,1,2,3)', labelEn: '4 pulses (i = 0,1,2,3)' },
                  { id: '3', labelAr: '3 نبضات', labelEn: '3 pulses' },
                  { id: '5', labelAr: '5 نبضات', labelEn: '5 pulses' },
                  { id: '1', labelAr: 'نبضة واحدة', labelEn: '1 pulse' },
                ],
                expAr: 'تبدأ من 0 وتقف قبل 4، فتعمل لأربع قيم: 0 و1 و2 و3.',
                expEn: 'Starting at 0 and stopping before 4 executes 4 times: 0, 1, 2, 3.',
              };
      return {
        id: `code-route-${tier}-${seed}`,
        templateId: 'tpl-code-route',
        mechanic: 'code_route',
        tier,
        discipline: 'mechanics',
        titleAr: 'برمجة مسار الدرون الذكي',
        titleEn: 'Code-Drone Strike Route',
        promptAr: bank.promptAr,
        promptEn: bank.promptEn,
        combatContextAr: 'البرمجة الدقيقة توجّه موجة الدرون نحو الهدف فورًا!',
        combatContextEn: 'Clean logic dispatches your kinetic companion drone cleanly.',
        hintAr: 'تتبّع كل خطوة بالترتيب كما ينفذها الحاسوب حرفيًا.',
        hintEn: 'Trace each instruction strictly in execution order.',
        options: deterministicShuffle(bank.opts, seed + 17),
        correctOptionId: bank.correct,
        explanationAr: bank.expAr,
        explanationEn: bank.expEn,
        timeLimitSec: tier === 'advanced' ? 15 : 22,
        baseShieldGain: 20,
        baseXpReward: tier === 'advanced' ? 75 : 46,
        baseCoinReward: 24,
        baseDamageMultiplier: 1.4,
      };
    },
  },
];

for (const tpl of CORE_TEMPLATES) {
  TEMPLATE_REGISTRY.set(tpl.id, tpl);
}

/**
 * Extensible plugin hook for future global curricula, languages & competition modes.
 */
export function registerCompetitionTemplate(template: CompetitionTemplate): void {
  TEMPLATE_REGISTRY.set(template.id, template);
}

export function getRegisteredCompetitionTemplates(): CompetitionTemplate[] {
  return Array.from(TEMPLATE_REGISTRY.values());
}

export function generateCompetitionPlaylist(
  tier: LearnerTier,
  count = 4,
  seed = 1,
): CompetitionRound[] {
  const eligible = Array.from(TEMPLATE_REGISTRY.values()).filter((t) =>
    t.supportedTiers.includes(tier),
  );
  const pool = eligible.length > 0 ? eligible : Array.from(TEMPLATE_REGISTRY.values());
  const rounds: CompetitionRound[] = [];
  for (let i = 0; i < count; i++) {
    const tpl = pool[(Math.abs(Math.floor(seed)) + i) % pool.length];
    rounds.push(tpl.buildRound(tier, seed + i * 7));
  }
  return rounds;
}

/**
 * Evaluates a player's live competition answer.
 * Strictly zero mastery credit on wrong answers or guesses — no unearned rewards.
 */
export function evaluateCompetitionAnswer(
  round: CompetitionRound,
  selectedOptionId: string,
  elapsedSec: number,
  currentStreak: number,
): CompetitionScoreResult {
  const correct = selectedOptionId === round.correctOptionId;
  if (!correct) {
    return {
      correct: false,
      speedBonusRatio: 0,
      comboMultiplier: 1,
      shieldDelta: 0,
      damageMultiplier: 1,
      xpAwarded: 0,
      coinsAwarded: 0,
      masteryCredit: 0,
      feedbackAr: `محاولة غير دقيقة — ${round.explanationAr}`,
      feedbackEn: `Not quite — ${round.explanationEn}`,
    };
  }

  const clampedElapsed = Math.max(0, Math.min(round.timeLimitSec, elapsedSec));
  const speedRatio = Math.max(0, 1 - clampedElapsed / Math.max(1, round.timeLimitSec));
  const speedBonusRatio = Number((speedRatio * 0.45).toFixed(2));
  const nextStreak = Math.max(0, currentStreak) + 1;
  const comboMultiplier = Number(Math.min(2.2, 1 + (nextStreak - 1) * 0.25).toFixed(2));

  const shieldDelta = Math.round(round.baseShieldGain * (1 + speedBonusRatio * 0.5));
  const damageMultiplier = Number((round.baseDamageMultiplier * (1 + (comboMultiplier - 1) * 0.25)).toFixed(2));
  const xpAwarded = Math.round(round.baseXpReward * (1 + speedBonusRatio) * comboMultiplier);
  const coinsAwarded = Math.round(round.baseCoinReward * (1 + speedBonusRatio * 0.6));

  return {
    correct: true,
    speedBonusRatio,
    comboMultiplier,
    shieldDelta,
    damageMultiplier,
    xpAwarded,
    coinsAwarded,
    masteryCredit: 1,
    feedbackAr: `ضربة علمية موفّقة! (×${comboMultiplier}) ${round.explanationAr}`,
    feedbackEn: `Precision strike! (×${comboMultiplier}) ${round.explanationEn}`,
  };
}

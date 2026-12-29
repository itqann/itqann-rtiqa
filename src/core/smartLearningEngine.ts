/**
 * Rtiqa World — Adaptive Multi-Age Smart Learning Engine
 * 8-Stage pedagogical cycle across 8 scientific disciplines & 5 learner tiers.
 * Pure domain module (zero React / Three.js imports).
 */

import {
  ALL_DISCIPLINES,
  computeMasteryLevel,
  DisciplineMasteryMap,
  ScientificDiscipline,
} from './scientificCombatEngine';

export type LearnerTier = 'kids' | 'beginner' | 'school' | 'university' | 'advanced';

export interface LearnerTierMeta {
  readonly id: LearnerTier;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly skillBadgeAr: string;
  readonly skillBadgeEn: string;
  readonly ageRange: string;
  readonly audioFirst: boolean;
}

export const LEARNER_TIERS: readonly LearnerTierMeta[] = [
  { id: 'kids', labelAr: 'من الصفر', labelEn: 'Foundation', skillBadgeAr: 'تأسيسي 1', skillBadgeEn: 'Level 1', ageRange: '0->1', audioFirst: true },
  { id: 'beginner', labelAr: 'مبتدئ', labelEn: 'Core', skillBadgeAr: 'أساسي 2', skillBadgeEn: 'Level 2', ageRange: '2', audioFirst: true },
  { id: 'school', labelAr: 'تطبيقي', labelEn: 'Applied', skillBadgeAr: 'متوسط 3', skillBadgeEn: 'Level 3', ageRange: '3', audioFirst: false },
  { id: 'university', labelAr: 'تحليلي', labelEn: 'Analytical', skillBadgeAr: 'تخصصي 4', skillBadgeEn: 'Level 4', ageRange: '4', audioFirst: false },
  { id: 'advanced', labelAr: 'متقدم', labelEn: 'Mastery', skillBadgeAr: 'احترافي 5', skillBadgeEn: 'Level 5', ageRange: '5', audioFirst: false },
] as const;

export type LearningStageId =
  | 'discover'
  | 'explain'
  | 'experiment'
  | 'apply'
  | 'correct'
  | 'compete'
  | 'master'
  | 'transfer';

export const LEARNING_STAGES: readonly {
  id: LearningStageId;
  labelAr: string;
  labelEn: string;
}[] = [
  { id: 'discover', labelAr: 'اكتشف', labelEn: 'Discover' },
  { id: 'explain', labelAr: 'اشرح', labelEn: 'Explain' },
  { id: 'experiment', labelAr: 'جرّب', labelEn: 'Experiment' },
  { id: 'apply', labelAr: 'طبّق', labelEn: 'Apply' },
  { id: 'correct', labelAr: 'صحّح', labelEn: 'Correct' },
  { id: 'compete', labelAr: 'نافِس', labelEn: 'Compete' },
  { id: 'master', labelAr: 'أَتقِن', labelEn: 'Master' },
  { id: 'transfer', labelAr: 'مواقف جديدة', labelEn: 'Transfer' },
] as const;

export interface SimSliderDef {
  readonly id: string;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly defaultValue: number;
  readonly unit: string;
}

export interface DisciplineLessonDef {
  readonly discipline: ScientificDiscipline;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly discoverAr: string;
  readonly discoverEn: string;
  readonly explainAr: string;
  readonly explainEn: string;
  readonly voiceScriptAr: string;
  readonly voiceScriptEn: string;
  readonly formulaLabel: string;
  readonly goalLabelAr: string;
  readonly goalLabelEn: string;
  readonly hintAr: string; // Guides learner WITHOUT giving the final number!
  readonly hintEn: string;
  readonly correctionAr: string;
  readonly correctionEn: string;
  readonly transferPromptAr: string;
  readonly transferPromptEn: string;
  readonly sliders: readonly SimSliderDef[];
  readonly evaluate: (vals: Record<string, number>, tier: LearnerTier) => {
    accuracy: number; // 0..1
    readoutAr: string;
    readoutEn: string;
    targetTextAr: string;
    targetTextEn: string;
    passed: boolean;
  };
}

export const DISCIPLINE_LESSONS: readonly DisciplineLessonDef[] = [
  {
    discipline: 'electricity',
    titleAr: 'قانون أوم والدوائر الذكية',
    titleEn: "Ohm's Law & Smart Circuits",
    discoverAr: 'تخيل أن التيار الكهربائي مثل ماء يجري داخل أنبوب، والجهد هو قوة الدفع، والمقاومة هي ضيق الأنبوب.',
    discoverEn: 'Picture electric current like water in a pipe: voltage pushes, resistance narrows.',
    explainAr: 'التيار (I) يساوي الجهد (V) مقسومًا على المقاومة (R). إذا زادت المقاومة قلّ التيار.',
    explainEn: 'Current (I) equals Voltage (V) divided by Resistance (R). Higher resistance lowers current.',
    voiceScriptAr: 'مرحبًا أيها المستكشف! في دائرة الكهرباء، عندما ترفع الجهد يزيد التيار، وعندما ترفع المقاومة ينخفض التيار. اضبط المؤشرين لتحصل على التيار المطلوب.',
    voiceScriptEn: 'Welcome explorer! In a circuit, raising voltage increases current, while raising resistance lowers it. Tune both sliders to hit the target current.',
    formulaLabel: 'I = V ÷ R',
    goalLabelAr: 'اضبط الجهد والمقاومة لتوليد التيار المستهدف بدقة',
    goalLabelEn: 'Adjust voltage and resistance to match target current',
    hintAr: 'تلميح رافق: إذا كان التيار الناتج أعلى من المطلوب، جرّب رفع المقاومة أو خفض الجهد تدريجيًا.',
    hintEn: 'Rafeq hint: If current is too high, try raising resistance or lowering voltage gradually.',
    correctionAr: 'التيار يتناسب طرديًا مع الجهد وعكسيًا مع المقاومة — تحقّق من ناتج القسمة قبل التشغيل.',
    correctionEn: 'Current scales directly with voltage and inversely with resistance — check the ratio.',
    transferPromptAr: 'موقف جديد: لو انخفضت بطارية المنارة إلى النصف، كيف تحافظ على نفس إضاءة المصباح؟',
    transferPromptEn: 'New situation: If the lighthouse voltage halves, how do you keep the same current?',
    sliders: [
      { id: 'voltage', labelAr: 'الجهد الكهربائي', labelEn: 'Voltage', min: 2, max: 24, step: 1, defaultValue: 6, unit: 'V' },
      { id: 'resistance', labelAr: 'المقاومة', labelEn: 'Resistance', min: 1, max: 12, step: 1, defaultValue: 6, unit: 'Ω' },
    ],
    evaluate: (v, tier) => {
      const target = tier === 'kids' ? 2 : tier === 'beginner' ? 3 : tier === 'school' ? 4 : 6;
      const current = v.voltage / Math.max(1, v.resistance);
      const err = Math.abs(current - target);
      const accuracy = Math.max(0, Math.min(1, 1 - err / target));
      return {
        accuracy,
        readoutAr: `التيار الناتج: ${current.toFixed(2)} أمبير`,
        readoutEn: `Current output: ${current.toFixed(2)} A`,
        targetTextAr: `الهدف: ${target}.0 أمبير`,
        targetTextEn: `Target: ${target}.0 A`,
        passed: err <= 0.15,
      };
    },
  },
  {
    discipline: 'optics',
    titleAr: 'الانعكاس وتوجيه الضوء',
    titleEn: 'Reflection & Light Guidance',
    discoverAr: 'عندما يسقط شعاع ضوء على مرآة مصقولة، فإنه يرتد بنفس الزاوية تمامًا!',
    discoverEn: 'When light strikes a smooth mirror, it reflects at the exact same angle!',
    explainAr: 'قانون الانعكاس: زاوية السقوط تساوي زاوية الانعكاس بالنسبة للعمود المقام.',
    explainEn: 'Law of reflection: angle of incidence equals angle of reflection from the normal.',
    voiceScriptAr: 'الضوء يسير في خطوط مستقيمة وينعكس على المرآة بنفس الزاوية التي سقط بها. طابق زاوية المرآة مع زاوية الشعاع الساقط.',
    voiceScriptEn: 'Light travels straight and reflects at the same angle it hits the mirror. Match the mirror angle to hit the sensor.',
    formulaLabel: 'θi = θr',
    goalLabelAr: 'طابق زاوية الانعكاس لإصابة مستقبِل الطاقة الشمسية',
    goalLabelEn: 'Match reflection angle to lock onto the solar sensor',
    hintAr: 'تلميح رافق: راقب الفرق بين الزاويتين؛ الانحراف الصفر يعني أن الشعاع يلامس الهدف.',
    hintEn: 'Rafeq hint: Watch the difference between the two angles; zero gap hits the target.',
    correctionAr: 'كل درجة انحراف إضافية تُبعد الشعاع عن المستقبِل على المسافات الطويلة.',
    correctionEn: 'Every extra degree of error deflects the beam further away over distance.',
    transferPromptAr: 'موقف جديد: كيف تستخدم مرآتين لتوجيه الضوء حول ركن مبنى مظلم؟',
    transferPromptEn: 'New situation: How would two mirrors route sunlight around a shaded corner?',
    sliders: [
      { id: 'angle', labelAr: 'زاوية المرآة', labelEn: 'Mirror Angle', min: 10, max: 80, step: 5, defaultValue: 20, unit: '°' },
      { id: 'aperture', labelAr: 'تركيز العدسة', labelEn: 'Lens Focus', min: 1, max: 10, step: 1, defaultValue: 3, unit: 'x' },
    ],
    evaluate: (v, tier) => {
      const targetAngle = tier === 'kids' ? 45 : tier === 'beginner' ? 35 : tier === 'school' ? 50 : 65;
      const targetFocus = tier === 'kids' ? 5 : 7;
      const aErr = Math.abs(v.angle - targetAngle) / 45;
      const fErr = Math.abs(v.aperture - targetFocus) / 10;
      const accuracy = Math.max(0, Math.min(1, 1 - (aErr * 0.75 + fErr * 0.25)));
      return {
        accuracy,
        readoutAr: `الزاوية ${v.angle}° · التركيز ${v.aperture}x`,
        readoutEn: `Angle ${v.angle}° · Focus ${v.aperture}x`,
        targetTextAr: `المستهدف: ${targetAngle}° وتركيز ${targetFocus}x`,
        targetTextEn: `Target: ${targetAngle}° & focus ${targetFocus}x`,
        passed: v.angle === targetAngle && Math.abs(v.aperture - targetFocus) <= 1,
      };
    },
  },
  {
    discipline: 'magnetism',
    titleAr: 'التجاذب والتنافر المغناطيسي',
    titleEn: 'Magnetic Polarity & Flux',
    discoverAr: 'الأقطاب المتشابهة تتنافر، والأقطاب المختلفة تتجاذب بقوة لا تُرى بالعين!',
    discoverEn: 'Like poles repel, and opposite poles attract across invisible field lines!',
    explainAr: 'استخدم التنافر لتكوين درع عاكس يصدّ القطع المعدنية، واضبط شدة المجال بعناية.',
    explainEn: 'Use repulsion to deflect incoming metallic drones safely by tuning field strength.',
    voiceScriptAr: 'في المغناطيسية، القطب الشمالي يتنافر مع الشمالي ويتجاذب مع الجنوبي. اضبط اتجاه القطب وشدة المجال لحماية المحطة.',
    voiceScriptEn: 'In magnetism, north repels north and attracts south. Tune polarity and field strength to shield the station.',
    formulaLabel: 'N ↔ N (تنافر) | N ↔ S (تجاذب)',
    goalLabelAr: 'اضبط القطب والشدة لتفعيل تنافر متوازن آمن',
    goalLabelEn: 'Align polarity and flux strength for safe balanced repulsion',
    hintAr: 'تلميح رافق: القطب المقابل (1) للتجاذب و(-1) للتنافر؛ اختر التنافر واضبط الشدة المطلوبة.',
    hintEn: 'Rafeq hint: Polarity +1 attracts and -1 repels; pick repulsion and tune the flux level.',
    correctionAr: 'اختيار القطب الخاطئ يجذب الجسم نحوك بدل دفعه بعيدًا.',
    correctionEn: 'Wrong polarity pulls the object closer instead of safely deflecting it.',
    transferPromptAr: 'موقف جديد: كيف تطفو قطارات الماجليف السريعة فوق المسار دون لمسه؟',
    transferPromptEn: 'New situation: How do Maglev trains levitate smoothly above their tracks?',
    sliders: [
      { id: 'polarity', labelAr: 'القطب (-1 تنافر / +1 تجاذب)', labelEn: 'Polarity (-1 Repel / +1 Attract)', min: -1, max: 1, step: 2, defaultValue: 1, unit: '' },
      { id: 'flux', labelAr: 'شدة المجال', labelEn: 'Field Strength', min: 1, max: 10, step: 1, defaultValue: 2, unit: 'T' },
    ],
    evaluate: (v, tier) => {
      const targetFlux = tier === 'kids' ? 5 : tier === 'beginner' ? 6 : 8;
      const polScore = v.polarity === -1 ? 0.6 : 0;
      const fluxScore = Math.max(0, 0.4 * (1 - Math.abs(v.flux - targetFlux) / 6));
      const accuracy = Math.max(0, Math.min(1, polScore + fluxScore));
      return {
        accuracy,
        readoutAr: `الوضع: ${v.polarity === -1 ? 'تنافر (درع)' : 'تجاذب'} · الشدة ${v.flux}T`,
        readoutEn: `Mode: ${v.polarity === -1 ? 'Repel (Shield)' : 'Attract'} · Flux ${v.flux}T`,
        targetTextAr: `الهدف: تنافر متوازن بشدة ${targetFlux}T`,
        targetTextEn: `Target: Repulsion at ${targetFlux}T`,
        passed: v.polarity === -1 && Math.abs(v.flux - targetFlux) <= 1,
      };
    },
  },
  {
    discipline: 'mechanics',
    titleAr: 'الروافع وتوازن العزم',
    titleEn: 'Levers & Torque Balance',
    discoverAr: 'يمكنك رفع صخرة ثقيلة بعصا طويلة إذا وضعت نقطة الارتكاز بالقرب منها!',
    discoverEn: 'You can lift a heavy rock using a long lever if the fulcrum sits closer to the load!',
    explainAr: 'العزم = الكتلة × المسافة عن نقطة الارتكاز. يتوازن الجسر عندما يتساوى العزمان.',
    explainEn: 'Torque = Mass × Distance from fulcrum. A beam balances when both torques match.',
    voiceScriptAr: 'لتحقيق التوازن على الجسر، اضرب الكتلة في المسافة. إذا كانت الكتلة صغيرة يمكنك إبعادها قليلًا لتعادل كتلة أكبر.',
    voiceScriptEn: 'To balance the beam, multiply mass by distance. A smaller mass further out can balance a larger load.',
    formulaLabel: 'τ = m × d',
    goalLabelAr: 'وازن عزم العارضة مع الحمل المقابل',
    goalLabelEn: 'Match the opposing torque load on the bridge beam',
    hintAr: 'تلميح رافق: جرّب تعديل المسافة عندما لا تكفي الكتلة وحدها للوصول إلى المطلوب.',
    hintEn: 'Rafeq hint: Adjust lever distance when mass alone cannot reach the target product.',
    correctionAr: 'العزم لا يعتمد على الوزن وحده، بل على موقع الوزن من نقطة الارتكاز أيضًا.',
    correctionEn: 'Torque depends on both weight and distance from the fulcrum.',
    transferPromptAr: 'موقف جديد: لماذا يوضع مقبض الباب بعيدًا عن المفصلات؟',
    transferPromptEn: 'New situation: Why is a door handle mounted far from the hinges?',
    sliders: [
      { id: 'mass', labelAr: 'الكتلة', labelEn: 'Mass', min: 1, max: 12, step: 1, defaultValue: 4, unit: 'kg' },
      { id: 'dist', labelAr: 'المسافة', labelEn: 'Distance', min: 1, max: 6, step: 1, defaultValue: 2, unit: 'm' },
    ],
    evaluate: (v, tier) => {
      const target = tier === 'kids' ? 12 : tier === 'beginner' ? 18 : tier === 'school' ? 24 : 36;
      const tau = v.mass * v.dist;
      const accuracy = Math.max(0, Math.min(1, 1 - Math.abs(tau - target) / target));
      return {
        accuracy,
        readoutAr: `عزمك: ${tau} نيوتن·متر`,
        readoutEn: `Your torque: ${tau} N·m`,
        targetTextAr: `المطلوب: ${target} نيوتن·متر`,
        targetTextEn: `Target: ${target} N·m`,
        passed: tau === target,
      };
    },
  },
  {
    discipline: 'math_geo',
    titleAr: 'المثلث القائم والمساحة الهندسية',
    titleEn: 'Geometry & Coordinate Ratios',
    discoverAr: 'كل مبنى وجسر وخريطة في رتقاء يُبنى باستخدام الإحداثيات والأبعاد المتناسقة.',
    discoverEn: 'Every bridge, building, and map in Rtiqa stands on balanced coordinates and ratios.',
    explainAr: 'مساحة المستطيل = الطول × العرض، ويُضبط التوازن البنائي بتطابق الأبعاد المطلوبة.',
    explainEn: 'Area = Length × Width. Structural barriers lock cleanly at the target area.',
    voiceScriptAr: 'استخدم الطول والعرض لبناء حاجز هندسي يطابق المساحة المطلوبة بدقة.',
    voiceScriptEn: 'Use length and width to shape a geometric barrier matching the exact target area.',
    formulaLabel: 'A = L × W',
    goalLabelAr: 'اضبط الطول والعرض لبناء حاجز بالمساحة المحددة',
    goalLabelEn: 'Tune length and width to match the exact barrier area',
    hintAr: 'تلميح رافق: ابحث عن ضلعين حاصل ضربهما يطابق رقم المساحة المطلوبة.',
    hintEn: 'Rafeq hint: Find two side lengths whose product equals the target area.',
    correctionAr: 'مضاعفة الضلعين معًا ترفع المساحة أربع مرات — انتبه قبل البناء.',
    correctionEn: 'Doubling both sides quadruples the area — check carefully before locking.',
    transferPromptAr: 'موقف جديد: كيف تقيس المسافة المستقيمة بين مدرستك والميناء على خريطة شبكية؟',
    transferPromptEn: 'New situation: How do you measure straight-line distance on a grid map?',
    sliders: [
      { id: 'length', labelAr: 'الطول', labelEn: 'Length', min: 2, max: 12, step: 1, defaultValue: 3, unit: 'm' },
      { id: 'width', labelAr: 'العرض', labelEn: 'Width', min: 2, max: 10, step: 1, defaultValue: 2, unit: 'm' },
    ],
    evaluate: (v, tier) => {
      const target = tier === 'kids' ? 12 : tier === 'beginner' ? 20 : tier === 'school' ? 36 : 48;
      const area = v.length * v.width;
      const accuracy = Math.max(0, Math.min(1, 1 - Math.abs(area - target) / target));
      return {
        accuracy,
        readoutAr: `المساحة: ${area} م²`,
        readoutEn: `Area: ${area} m²`,
        targetTextAr: `الهدف: ${target} م²`,
        targetTextEn: `Target: ${target} m²`,
        passed: area === target,
      };
    },
  },
  {
    discipline: 'chemistry',
    titleAr: 'درجة الحموضة والتوازن الكيميائي الآمن',
    titleEn: 'Safe pH & Chemical Balance',
    discoverAr: 'الليمون حمضي والصابون قاعدي، والماء النقي يقف متعادلًا في المنتصف عند 7.',
    discoverEn: 'Lemon is acidic, soap is basic, and pure water sits neutral in the middle at pH 7.',
    explainAr: 'كل قطرة قاعدة ترفع قيمة الحموضة (pH)، وكل قطرة حمض مخفف تخفضها نحو التعادل.',
    explainEn: 'Base drops raise pH toward alkaline; mild acid drops lower pH toward neutral.',
    voiceScriptAr: 'لتحلية وتنقية الماء في الميناء، اضبط قطرات الحمض والقاعدة للوصول إلى التوازن الكيميائي المطلوب.',
    voiceScriptEn: 'To purify harbor water, balance acid and base drops until pH reaches the target level.',
    formulaLabel: 'pH = 7 + 0.5 × (Base − Acid)',
    goalLabelAr: 'وازن قطرات الحمض والقاعدة لتحقيق درجة الحموضة المطلوبة',
    goalLabelEn: 'Balance acid and base drops to achieve the target pH',
    hintAr: 'تلميح رافق: إذا كانت القراءة أقل من 7 فالمحلول حمضي وتحتاج زيادة القاعدة.',
    hintEn: 'Rafeq hint: Below pH 7 means acidic — add base drops to lift it.',
    correctionAr: 'القفز المفاجئ في عدد القطرات يتجاوز نقطة التعادل الآمنة.',
    correctionEn: 'Adding too many drops at once overshoots the safe neutral point.',
    transferPromptAr: 'موقف جديد: كيف نعالج تربة زراعية شديدة الحموضة بأمان؟',
    transferPromptEn: 'New situation: How can farmers safely restore overly acidic soil?',
    sliders: [
      { id: 'base', labelAr: 'قطرات قاعدة آمنة', labelEn: 'Safe Base Drops', min: 0, max: 10, step: 1, defaultValue: 2, unit: '' },
      { id: 'acid', labelAr: 'قطرات حمض مخفف', labelEn: 'Mild Acid Drops', min: 0, max: 10, step: 1, defaultValue: 6, unit: '' },
    ],
    evaluate: (v, tier) => {
      const target = tier === 'kids' ? 7.0 : tier === 'beginner' ? 7.5 : 6.5;
      const ph = Math.max(2, Math.min(12, 7 + 0.5 * (v.base - v.acid)));
      const err = Math.abs(ph - target);
      const accuracy = Math.max(0, Math.min(1, 1 - err / 4));
      return {
        accuracy,
        readoutAr: `درجة الحموضة: pH ${ph.toFixed(1)}`,
        readoutEn: `pH readout: ${ph.toFixed(1)}`,
        targetTextAr: `الهدف: pH ${target.toFixed(1)}`,
        targetTextEn: `Target: pH ${target.toFixed(1)}`,
        passed: err <= 0.1,
      };
    },
  },
  {
    discipline: 'biology',
    titleAr: 'التوازن البيئي وتدفق الطاقة الحيوية',
    titleEn: 'Ecosystem Balance & Energy Flow',
    discoverAr: 'النباتات تصنع الغذاء من الشمس، وتدعم الحيوانات والأكسجين في دائرة حياة مترابطة.',
    discoverEn: 'Plants capture sunlight into food, sustaining animals and oxygen in a living cycle.',
    explainAr: 'التوازن الصحي يحتاج وفرة في المنتجين (النباتات) بنسبة أكبر من المستهلكين.',
    explainEn: 'Healthy ecosystems sustain more producers (plants) than consumers.',
    voiceScriptAr: 'لتحافظ على واحة رتقاء خضراء ومزدهرة، اجعل نسبة النباتات أعلى من المستهلكين بتوازن مدروس.',
    voiceScriptEn: 'To keep Rtiqa Oasis thriving, maintain more plants than consumers in a healthy ratio.',
    formulaLabel: 'نسبة التوازن = النباتات ÷ المستهلكين',
    goalLabelAr: 'اضبط عدد النباتات والمستهلكين لتحقيق التوازن الحيوي',
    goalLabelEn: 'Balance producers and consumers for a sustainable oasis',
    hintAr: 'تلميح رافق: القليل من المستهلكين أو قلة النباتات يختل معها توازن النظام البيئي.',
    hintEn: 'Rafeq hint: Too few plants or too many consumers tips the oasis out of balance.',
    correctionAr: 'كلما ارتفع عدد المستهلكين دون نباتات كافية انخفض الأكسجين والغذاء.',
    correctionEn: 'Too many consumers without enough plants depletes food and oxygen.',
    transferPromptAr: 'موقف جديد: ماذا يحدث لغابة إذا اختفت النباتات المنتجة فجأة؟',
    transferPromptEn: 'New situation: What happens to a forest if producer plants disappear?',
    sliders: [
      { id: 'plants', labelAr: 'النباتات المنتجة', labelEn: 'Producer Plants', min: 2, max: 20, step: 2, defaultValue: 4, unit: '' },
      { id: 'consumers', labelAr: 'الكائنات المستهلكة', labelEn: 'Consumers', min: 1, max: 10, step: 1, defaultValue: 5, unit: '' },
    ],
    evaluate: (v) => {
      const ratio = v.plants / Math.max(1, v.consumers);
      const targetRatio = 3.0; // Classic healthy pyramid ratio
      const err = Math.abs(ratio - targetRatio);
      const accuracy = Math.max(0, Math.min(1, 1 - err / 3));
      return {
        accuracy,
        readoutAr: `نسبة التوازن: ${ratio.toFixed(1)} : 1`,
        readoutEn: `Balance ratio: ${ratio.toFixed(1)} : 1`,
        targetTextAr: 'النسبة المثالية: 3.0 : 1',
        targetTextEn: 'Ideal ratio: 3.0 : 1',
        passed: err <= 0.4,
      };
    },
  },
  {
    discipline: 'language_logic',
    titleAr: 'الحروف والرموز والجغرافيا والتاريخ',
    titleEn: 'Language, Logic & Heritage Atlas',
    discoverAr: 'اللغة والخرائط والأنماط الرقمية هي مفاتيح التواصل وفهم الحضارات حول العالم.',
    discoverEn: 'Language, maps, and number patterns unlock communication and world heritage.',
    explainAr: 'استخدم التسلسل المنطقي وخطوط العرض لفك الشيفرة التاريخية وتحديد الموقع الصحيح.',
    explainEn: 'Combine logical sequences with latitude coordinates to decode heritage clues.',
    voiceScriptAr: 'استخدم التسلسل والاتجاه الجغرافي لفك الرمز والوصول إلى موقع الكنز التاريخي بدقة.',
    voiceScriptEn: 'Use sequence steps and compass bearing to unlock the historic site.',
    formulaLabel: 'خطوة التسلسل + إزاحة البوصلة',
    goalLabelAr: 'اضبط مفتاح التسلسل الرقمي وزاوية الاتجاه للوصول للموقع',
    goalLabelEn: 'Tune sequence key and compass heading to decode the site',
    hintAr: 'تلميح رافق: الشمال الشرقي يبدأ حول 45°، وتابع الفرق بين الأرقام في النمط.',
    hintEn: 'Rafeq hint: Northeast sits near 45°; check the step difference carefully.',
    correctionAr: 'الانحراف في البوصلة أو خطوة النمط يقود إلى منطقة أثرية مختلفة.',
    correctionEn: 'A wrong heading or pattern step points to the wrong landmark.',
    transferPromptAr: 'موقف جديد: كيف ساعد الفلكيون القدماء المسافرين على معرفة الاتجاه ليلًا؟',
    transferPromptEn: 'New situation: How did ancient astronomers guide travelers at night?',
    sliders: [
      { id: 'seqKey', labelAr: 'مفتاح التسلسل (خطوة)', labelEn: 'Pattern Step Key', min: 1, max: 10, step: 1, defaultValue: 1, unit: '' },
      { id: 'bearing', labelAr: 'زاوية البوصلة', labelEn: 'Compass Bearing', min: 0, max: 180, step: 15, defaultValue: 0, unit: '°' },
    ],
    evaluate: (v, tier) => {
      const targetKey = tier === 'kids' ? 3 : tier === 'beginner' ? 5 : 7;
      const targetBearing = tier === 'kids' ? 45 : 60;
      const kErr = Math.abs(v.seqKey - targetKey) / 8;
      const bErr = Math.abs(v.bearing - targetBearing) / 90;
      const accuracy = Math.max(0, Math.min(1, 1 - (kErr * 0.5 + bErr * 0.5)));
      return {
        accuracy,
        readoutAr: `المفتاح ${v.seqKey} · البوصلة ${v.bearing}°`,
        readoutEn: `Key ${v.seqKey} · Bearing ${v.bearing}°`,
        targetTextAr: `الموقع المستهدف: مفتاح ${targetKey} واتجاه ${targetBearing}°`,
        targetTextEn: `Target: key ${targetKey} & bearing ${targetBearing}°`,
        passed: v.seqKey === targetKey && v.bearing === targetBearing,
      };
    },
  },
];

export function getLessonForDiscipline(discipline: ScientificDiscipline): DisciplineLessonDef {
  return DISCIPLINE_LESSONS.find((l) => l.discipline === discipline) ?? DISCIPLINE_LESSONS[0];
}

export function getAdaptiveHint(
  discipline: ScientificDiscipline,
  accuracy: number,
  arabic: boolean,
): string {
  const lesson = getLessonForDiscipline(discipline);
  if (accuracy >= 0.9) {
    return arabic
      ? 'إتقان ممتاز! انتقل الآن إلى المواجهة العلمية أو تحدي المواقف الجديدة.'
      : 'Great mastery! Move on to a live clash or a new-situation transfer test.';
  }
  if (accuracy < 0.45) {
    return arabic
      ? `${lesson.hintAr} (${lesson.correctionAr})`
      : `${lesson.hintEn} (${lesson.correctionEn})`;
  }
  return arabic ? lesson.hintAr : lesson.hintEn;
}

export function recordLearningStage(
  current: DisciplineMasteryMap,
  discipline: ScientificDiscipline,
  stage: LearningStageId,
  accuracy: number,
): { map: DisciplineMasteryMap; xpGain: number } {
  const prev = current[discipline] ?? {
    masteryXp: 0,
    level: 1,
    stagesCompleted: [],
    correctStreak: 0,
    assistedUses: 0,
  };
  const alreadyDone = prev.stagesCompleted.includes(stage);
  const xpGain = stage === 'master' || stage === 'transfer' ? 32 : alreadyDone ? 10 : accuracy >= 0.6 ? 24 : 10;
  const nextXp = prev.masteryXp + xpGain;
  const nextStages = alreadyDone ? prev.stagesCompleted : [...prev.stagesCompleted, stage];
  return {
    xpGain,
    map: {
      ...current,
      [discipline]: {
        ...prev,
        masteryXp: nextXp,
        level: computeMasteryLevel(nextXp),
        stagesCompleted: nextStages,
        correctStreak: accuracy >= 0.75 ? prev.correctStreak + 1 : 0,
      },
    },
  };
}

export function getOverallMasterySummary(map: DisciplineMasteryMap): {
  totalXp: number;
  avgLevel: number;
  masteredCount: number;
  totalDisciplines: number;
} {
  let totalXp = 0;
  let sumLevels = 0;
  let masteredCount = 0;
  for (const d of ALL_DISCIPLINES) {
    const e = map[d];
    if (!e) continue;
    totalXp += e.masteryXp;
    sumLevels += e.level;
    if (e.stagesCompleted.length >= 4 || e.masteryXp >= 80) masteredCount += 1;
  }
  return {
    totalXp,
    avgLevel: Math.round((sumLevels / ALL_DISCIPLINES.length) * 10) / 10,
    masteredCount,
    totalDisciplines: ALL_DISCIPLINES.length,
  };
}

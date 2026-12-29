/**
 * Rtiqa World — Zero-to-Pro Foundational & Adaptive Curriculum Engine
 * Covers:
 * - Arabic & English letters, reading, writing stroke practice & pronunciation
 * - Numbers, visual counting & mental arithmetic
 * - Coding algorithms (step-by-step rover logic) & World Geography/History
 * Pure domain module (zero React / Three.js imports), infinitely extensible via registries.
 */

import { LearnerTier } from './smartLearningEngine';

export type FoundationTrackId = 'arabic_literacy' | 'english_phonics' | 'numbers_counting' | 'coding_atlas';

export interface LetterEntry {
  readonly glyph: string;
  readonly nameAr: string;
  readonly soundAr: string;
  readonly sampleWordAr: string;
  readonly sampleWordEn: string;
  readonly syllables: readonly string[];
  readonly strokeHintAr: string;
  readonly strokeHintEn: string;
}

export const ARABIC_LETTERS: readonly LetterEntry[] = [
  { glyph: 'أ', nameAr: 'ألف', soundAr: 'أَ — أَرْض', sampleWordAr: 'أَرْض', sampleWordEn: 'Earth', syllables: ['أَ', 'رْ', 'ض'], strokeHintAr: 'خط عمودي مستقيم من الأعلى إلى الأسفل وفوقه همزة', strokeHintEn: 'Draw a straight vertical stroke top-to-bottom with a hamza above.' },
  { glyph: 'ب', nameAr: 'باء', soundAr: 'بَ — بَيْت', sampleWordAr: 'بَيْت', sampleWordEn: 'Home', syllables: ['بَ', 'يْ', 'ت'], strokeHintAr: 'طبق أفقي واسع مع نقطة واحدة أسفله', strokeHintEn: 'Wide flat bowl curve with one dot below.' },
  { glyph: 'ت', nameAr: 'تاء', soundAr: 'تَ — تَاج', sampleWordAr: 'تَاج', sampleWordEn: 'Crown', syllables: ['تَ', 'ا', 'ج'], strokeHintAr: 'طبق أفقي مع نقطتين في الأعلى', strokeHintEn: 'Wide bowl curve with two dots inside on top.' },
  { glyph: 'ث', nameAr: 'ثاء', soundAr: 'ثَ — ثَمَرَة', sampleWordAr: 'ثَمَرَة', sampleWordEn: 'Fruit', syllables: ['ثَ', 'مَ', 'رَ', 'ة'], strokeHintAr: 'طبق أفقي مع ثلاث نقاط مثلثة في الأعلى', strokeHintEn: 'Wide bowl curve with three dots arranged as a triangle.' },
  { glyph: 'ج', nameAr: 'جيم', soundAr: 'جَ — جَبَل', sampleWordAr: 'جَبَل', sampleWordEn: 'Mountain', syllables: ['جَ', 'بَ', 'ل'], strokeHintAr: 'رأس متموج مع بطن نصف دائري واسع ونقطة وسطه', strokeHintEn: 'Waved brow flowing into a deep round belly with a center dot.' },
  { glyph: 'ح', nameAr: 'حاء', soundAr: 'حَ — حَدِيقَة', sampleWordAr: 'حَدِيقَة', sampleWordEn: 'Garden', syllables: ['حَ', 'دِ', 'ي', 'قَ', 'ة'], strokeHintAr: 'رأس متموج مع بطن نصف دائري دون نقاط', strokeHintEn: 'Waved brow flowing into a deep round belly without dots.' },
  { glyph: 'خ', nameAr: 'خاء', soundAr: 'خَ — خَرِيطَة', sampleWordAr: 'خَرِيطَة', sampleWordEn: 'Map', syllables: ['خَ', 'رِ', 'ي', 'طَ', 'ة'], strokeHintAr: 'رأس متموج مع بطن نصف دائري ونقطة واحدة أعلاه', strokeHintEn: 'Waved brow and deep belly with a single dot on top.' },
  { glyph: 'د', nameAr: 'دال', soundAr: 'دَ — دَرْب', sampleWordAr: 'دَرْب', sampleWordEn: 'Path', syllables: ['دَ', 'رْ', 'ب'], strokeHintAr: 'زاوية مائلة مفتوحة لليسار تستقر على السطر', strokeHintEn: 'Curved right angle opening to the left sitting on baseline.' },
  { glyph: 'ذ', nameAr: 'ذال', soundAr: 'ذَ — ذَرَّة', sampleWordAr: 'ذَرَّة', sampleWordEn: 'Atom', syllables: ['ذَ', 'رْ', 'رَ', 'ة'], strokeHintAr: 'زاوية مفتوحة لليسار مع نقطة واحدة فوقها', strokeHintEn: 'Angle opening left with one dot above.' },
  { glyph: 'ر', nameAr: 'راء', soundAr: 'رَ — رِيَاح', sampleWordAr: 'رِيَاح', sampleWordEn: 'Wind', syllables: ['رِ', 'يَ', 'ا', 'ح'], strokeHintAr: 'قوس انسيابي شبيه بقطعة الهلال يهبط تحت السطر', strokeHintEn: 'Smooth crescent arc gliding below baseline.' },
  { glyph: 'ز', nameAr: 'زاي', soundAr: 'زَ — زَهْرَة', sampleWordAr: 'زَهْرَة', sampleWordEn: 'Flower', syllables: ['زَ', 'هْ', 'رَ', 'ة'], strokeHintAr: 'قوس هلالي تحت السطر مع نقطة واحدة فوقه', strokeHintEn: 'Crescent arc descending with one dot above.' },
  { glyph: 'س', nameAr: 'سين', soundAr: 'سَ — سَمَاء', sampleWordAr: 'سَمَاء', sampleWordEn: 'Sky', syllables: ['سَ', 'مَ', 'اء'], strokeHintAr: 'ثلاث أسنان صغيرة ثم قوس ينزل تحت السطر', strokeHintEn: 'Three small teeth followed by a descending tail curve.' },
  { glyph: 'ش', nameAr: 'شين', soundAr: 'شَ — شَمْس', sampleWordAr: 'شَمْس', sampleWordEn: 'Sun', syllables: ['شَ', 'مْ', 'س'], strokeHintAr: 'ثلاث أسنان مع ثلاث نقاط فوقها', strokeHintEn: 'Three teeth with three dots arranged above.' },
  { glyph: 'ص', nameAr: 'صاد', soundAr: 'صَ — صَخْر', sampleWordAr: 'صَخْر', sampleWordEn: 'Rock', syllables: ['صَ', 'خْ', 'ر'], strokeHintAr: 'بيضاوي أملس مرتفع قليلًا ثم سنّ وقوس عميق', strokeHintEn: 'Smooth oval loop followed by a tooth and deep bowl.' },
  { glyph: 'ض', nameAr: 'ضاد', soundAr: 'ضَ — ضَوْء', sampleWordAr: 'ضَوْء', sampleWordEn: 'Light', syllables: ['ضَ', 'وْ', 'ء'], strokeHintAr: 'بيضاوي أملس مع سن وقوس ونقطة علوية', strokeHintEn: 'Smooth oval loop, tooth, deep bowl and dot above.' },
  { glyph: 'ط', nameAr: 'طاء', soundAr: 'طَ — طَاقَة', sampleWordAr: 'طَاقَة', sampleWordEn: 'Energy', syllables: ['طَ', 'ا', 'قَ', 'ة'], strokeHintAr: 'بيضاوي مستقر على السطر مع عصا عمودية مرتفعة', strokeHintEn: 'Oval loop base with a tall vertical upward spine.' },
  { glyph: 'ظ', nameAr: 'ظاء', soundAr: 'ظَ — ظِلّ', sampleWordAr: 'ظِلّ', sampleWordEn: 'Shadow', syllables: ['ظِ', 'لْ', 'ل'], strokeHintAr: 'شكل الطاء مع نقطة علوية ترافقه', strokeHintEn: 'Tall spine oval loop with a dot placed on top right.' },
  { glyph: 'ع', nameAr: 'عين', soundAr: 'عَ — عِلْم', sampleWordAr: 'عِلْم', sampleWordEn: 'Science', syllables: ['عِ', 'لْ', 'م'], strokeHintAr: 'قوس صغير علوي يتبعه قوس واسع لأسفل السطر', strokeHintEn: 'Small upper C-curve flowing into a wide lower sweep.' },
  { glyph: 'غ', nameAr: 'غين', soundAr: 'غَ — غَيْم', sampleWordAr: 'غَيْم', sampleWordEn: 'Cloud', syllables: ['غَ', 'يْ', 'م'], strokeHintAr: 'شكل العين مع نقطة واحدة فوق الرأس العلوي', strokeHintEn: 'Upper C-curve with a dot above the head.' },
  { glyph: 'ف', nameAr: 'فاء', soundAr: 'فَ — فَلَك', sampleWordAr: 'فَلَك', sampleWordEn: 'Astronomy', syllables: ['فَ', 'لَ', 'ك'], strokeHintAr: 'دائرة صغيرة برقبة قصيرة على طبق مستوٍ ونقطة فوقها', strokeHintEn: 'Small head loop with short neck on a flat base and dot above.' },
  { glyph: 'ق', nameAr: 'قاف', soundAr: 'قَ — قَلَم', sampleWordAr: 'قَلَم', sampleWordEn: 'Pen', syllables: ['قَ', 'لَ', 'م'], strokeHintAr: 'دائرة صغيرة مع قوس عميق ونقطتين بالأعلى', strokeHintEn: 'Small head loop dropping into a deep bowl with two dots.' },
  { glyph: 'ك', nameAr: 'كاف', soundAr: 'كَ — كَوْكَب', sampleWordAr: 'كَوْكَب', sampleWordEn: 'Planet', syllables: ['كَ', 'وْ', 'كَ', 'ب'], strokeHintAr: 'خط عمودي طويل مع قاعدة أفقية وهمزة مصغرة وسطه', strokeHintEn: 'Tall vertical spine with right base and inner mini-hamza.' },
  { glyph: 'ل', nameAr: 'لام', soundAr: 'لَ — لَيْزَر', sampleWordAr: 'لَيْزَر', sampleWordEn: 'Laser', syllables: ['لَ', 'يْ', 'زَ', 'ر'], strokeHintAr: 'عصا طويلة تنحدر بنصف دائرة أنيقة تحت السطر', strokeHintEn: 'Long slender spine swooping into an elegant hook.' },
  { glyph: 'م', nameAr: 'ميم', soundAr: 'مَ — مِغْنَاطِيس', sampleWordAr: 'مِغْنَاطِيس', sampleWordEn: 'Magnet', syllables: ['مِ', 'غْ', 'نَ', 'ا', 'طِ', 'ي', 'س'], strokeHintAr: 'دائرة مائلة صغيرة مع خط هابط مستقيم', strokeHintEn: 'Small closed ring head flowing into a straight down stem.' },
  { glyph: 'ن', nameAr: 'نون', soundAr: 'نَ — نُور', sampleWordAr: 'نُور', sampleWordEn: 'Light', syllables: ['نُ', 'و', 'ر'], strokeHintAr: 'قوس يشبه الصحن العميق ونقطة في وسطه', strokeHintEn: 'Deep crescent bowl with a single center dot.' },
  { glyph: 'هـ', nameAr: 'هاء', soundAr: 'هَ — هَنْدَسَة', sampleWordAr: 'هَنْدَسَة', sampleWordEn: 'Engineering', syllables: ['هَ', 'نْ', 'دَ', 'سَ', 'ة'], strokeHintAr: 'قوس دائري خارجي يحتضن دائرة صغيرة داخله', strokeHintEn: 'Outer sweeping arc embracing an inner loop.' },
  { glyph: 'و', nameAr: 'واو', soundAr: 'وَ — وَاحَة', sampleWordAr: 'وَاحَة', sampleWordEn: 'Oasis', syllables: ['وَ', 'ا', 'حَ', 'ة'], strokeHintAr: 'رأس دائري يستقر على قوس هلالي تحت السطر', strokeHintEn: 'Circular head curving smoothly down like a crescent.' },
  { glyph: 'ي', nameAr: 'ياء', soundAr: 'يَ — يَنْبُوع', sampleWordAr: 'يَنْبُوع', sampleWordEn: 'Spring', syllables: ['يَ', 'نْ', 'بُ', 'و', 'ع'], strokeHintAr: 'قوس يشبه عنق البجعة مع صحن أفقي ونقطتين تحته', strokeHintEn: 'Graceful swan-neck curve with two dots resting below.' },
];

export const ENGLISH_LETTERS: readonly LetterEntry[] = [
  { glyph: 'A', nameAr: 'حرف A', soundAr: 'أَ — Atom (ذرة)', sampleWordAr: 'ذَرَّة', sampleWordEn: 'ATOM', syllables: ['A', 'T', 'O', 'M'], strokeHintAr: 'ضلعان مائلان يلتقيان بالأعلى وخط أفقي بالوسط', strokeHintEn: 'Two slanted legs meeting at peak with a horizontal crossbar.' },
  { glyph: 'B', nameAr: 'حرف B', soundAr: 'بْ — Bridge (جسر)', sampleWordAr: 'جِسْر', sampleWordEn: 'BRIDGE', syllables: ['B', 'R', 'I', 'D', 'G', 'E'], strokeHintAr: 'خط عمودي ثم نصفا دائرة نحو اليمين', strokeHintEn: 'Vertical stem with two rounded loops to the right.' },
  { glyph: 'C', nameAr: 'حرف C', soundAr: 'كْ — Circuit (دائرة)', sampleWordAr: 'دَائِرَة', sampleWordEn: 'CIRCUIT', syllables: ['C', 'I', 'R', 'C', 'U', 'I', 'T'], strokeHintAr: 'قوس نصف دائري مفتوح نحو اليمين', strokeHintEn: 'Smooth open curve starting top and sweeping down.' },
  { glyph: 'D', nameAr: 'حرف D', soundAr: 'دْ — Drone (مسيّرة)', sampleWordAr: 'مُسَيَّرَة', sampleWordEn: 'DRONE', syllables: ['D', 'R', 'O', 'N', 'E'], strokeHintAr: 'خط عمودي وقوس عريض مقفل يمينًا', strokeHintEn: 'Straight vertical spine with a large semicircular arc.' },
  { glyph: 'E', nameAr: 'حرف E', soundAr: 'إي — Energy (طاقة)', sampleWordAr: 'طَاقَة', sampleWordEn: 'ENERGY', syllables: ['E', 'N', 'E', 'R', 'G', 'Y'], strokeHintAr: 'خط عمودي وثلاثة خطوط أفقية قصيرة', strokeHintEn: 'Vertical spine with top, middle, and bottom bars.' },
  { glyph: 'F', nameAr: 'حرف F', soundAr: 'فْ — Force (قوة)', sampleWordAr: 'قُوَّة', sampleWordEn: 'FORCE', syllables: ['F', 'O', 'R', 'C', 'E'], strokeHintAr: 'خط عمودي مع خطين أفقيين بالأعلى والوسط', strokeHintEn: 'Vertical stem with top bar and middle crossbar.' },
  { glyph: 'G', nameAr: 'حرف G', soundAr: 'جْ — Gravity (جاذبية)', sampleWordAr: 'جَاذِبِيَّة', sampleWordEn: 'GRAVITY', syllables: ['G', 'R', 'A', 'V', 'I', 'T', 'Y'], strokeHintAr: 'قوس C مع عارضة أفقية داخلية', strokeHintEn: 'C-curve ending with an inward horizontal step.' },
  { glyph: 'H', nameAr: 'حرف H', soundAr: 'هْ — Hydrogen (هيدروجين)', sampleWordAr: 'هِيدْرُوجِين', sampleWordEn: 'HYDROGEN', syllables: ['H', 'Y', 'D', 'R', 'O', 'G', 'E', 'N'], strokeHintAr: 'عمودان متوازيان يربطهما جسر أفقي', strokeHintEn: 'Two vertical parallel bars bridged by a crossbar.' },
  { glyph: 'I', nameAr: 'حرف I', soundAr: 'آي — Ion (أيون)', sampleWordAr: 'أَيُون', sampleWordEn: 'ION', syllables: ['I', 'O', 'N'], strokeHintAr: 'خط عمودي مستقيم في الوسط', strokeHintEn: 'Clean straight vertical pillar.' },
  { glyph: 'J', nameAr: 'حرف J', soundAr: 'جْ — Jet (نفاث)', sampleWordAr: 'نَفَّاث', sampleWordEn: 'JET', syllables: ['J', 'E', 'T'], strokeHintAr: 'خط عمودي ينحني للأعلى يسارًا مثل الصنارة', strokeHintEn: 'Vertical stroke curving into a bottom-left hook.' },
  { glyph: 'K', nameAr: 'حرف K', soundAr: 'كْ — Kinetic (حركي)', sampleWordAr: 'حَرَكِي', sampleWordEn: 'KINETIC', syllables: ['K', 'I', 'N', 'E', 'T', 'I', 'C'], strokeHintAr: 'عمود مستقيم مع ذراعين مائلين من الوسط', strokeHintEn: 'Vertical spine with diagonal upward and downward arms.' },
  { glyph: 'L', nameAr: 'حرف L', soundAr: 'لْ — Light (ضوء)', sampleWordAr: 'ضَوْء', sampleWordEn: 'LIGHT', syllables: ['L', 'I', 'G', 'H', 'T'], strokeHintAr: 'خط عمودي للأسفل ثم امتداد أفقي يمينًا', strokeHintEn: 'Straight down stroke then flat right base.' },
  { glyph: 'M', nameAr: 'حرف M', soundAr: 'مْ — Magnet (مغناطيس)', sampleWordAr: 'مِغْنَاطِيس', sampleWordEn: 'MAGNET', syllables: ['M', 'A', 'G', 'N', 'E', 'T'], strokeHintAr: 'قمتان متجاورتان مثل الجبلين', strokeHintEn: 'Two vertical stems connected by a central V.' },
  { glyph: 'N', nameAr: 'حرف N', soundAr: 'نْ — Neutron (نيوترون)', sampleWordAr: 'نِيُوتْرُون', sampleWordEn: 'NEUTRON', syllables: ['N', 'E', 'U', 'T', 'R', 'O', 'N'], strokeHintAr: 'عمودان مستقيمان يربطهما خط قطري مائل', strokeHintEn: 'Two vertical pillars connected by a diagonal stroke.' },
  { glyph: 'O', nameAr: 'حرف O', soundAr: 'أو — Optics (بصريات)', sampleWordAr: 'بَصَرِيَّات', sampleWordEn: 'OPTICS', syllables: ['O', 'P', 'T', 'I', 'C', 'S'], strokeHintAr: 'دائرة هندسية كاملة مقفلة بسلاسة', strokeHintEn: 'Complete smooth closed circular loop.' },
  { glyph: 'P', nameAr: 'حرف P', soundAr: 'بْ — Prism (منشور)', sampleWordAr: 'مَنْشُور', sampleWordEn: 'PRISM', syllables: ['P', 'R', 'I', 'S', 'M'], strokeHintAr: 'عمود رأسي مع نصف دائرة علوي يمينًا', strokeHintEn: 'Vertical line with top rounded upper loop.' },
  { glyph: 'Q', nameAr: 'حرف Q', soundAr: 'كْيُو — Quantum (كمومي)', sampleWordAr: 'كَمُومِي', sampleWordEn: 'QUANTUM', syllables: ['Q', 'U', 'A', 'N', 'T', 'U', 'M'], strokeHintAr: 'دائرة O مع ساق مائلة صغيرة في أسفل اليمين', strokeHintEn: 'Circle with a short diagonal tail at bottom-right.' },
  { glyph: 'R', nameAr: 'حرف R', soundAr: 'رْ — Rover (مسبار)', sampleWordAr: 'مِسْبَار', sampleWordEn: 'ROVER', syllables: ['R', 'O', 'V', 'E', 'R'], strokeHintAr: 'حرف P مضافًا إليه ساق مائلة للأسفل', strokeHintEn: 'Vertical stem, top rounded bowl, and diagonal leg.' },
  { glyph: 'S', nameAr: 'حرف S', soundAr: 'سْ — Solar (شمسي)', sampleWordAr: 'شَمْسِي', sampleWordEn: 'SOLAR', syllables: ['S', 'O', 'L', 'A', 'R'], strokeHintAr: 'منحنى متعرج انسيابي يشبه الموجة', strokeHintEn: 'Smooth serpentine curve sweeping top-left to bottom-right.' },
  { glyph: 'T', nameAr: 'حرف T', soundAr: 'تْ — Telescope (تلسكوب)', sampleWordAr: 'مِرْقَب', sampleWordEn: 'TELESCOPE', syllables: ['T', 'E', 'L', 'E', 'S', 'C', 'O', 'P', 'E'], strokeHintAr: 'سقف أفقي يرتكز على عمود رأسي بالوسط', strokeHintEn: 'Horizontal roof bar resting on a central vertical stem.' },
  { glyph: 'U', nameAr: 'حرف U', soundAr: 'يُو — Universe (كون)', sampleWordAr: 'كَوْن', sampleWordEn: 'UNIVERSE', syllables: ['U', 'N', 'I', 'V', 'E', 'R', 'S', 'E'], strokeHintAr: 'حذوة انسيابية تنحدر ثم ترتفع للأعلى', strokeHintEn: 'Smooth horseshoe curve dipping and rising up.' },
  { glyph: 'V', nameAr: 'حرف V', soundAr: 'فْ — Vector (متجه)', sampleWordAr: 'مُتَّجَه', sampleWordEn: 'VECTOR', syllables: ['V', 'E', 'C', 'T', 'O', 'R'], strokeHintAr: 'ضلعان مائلان يلتقيان في نقطة حادة بالأسفل', strokeHintEn: 'Two slanted lines meeting at a sharp bottom vertex.' },
  { glyph: 'W', nameAr: 'حرف W', soundAr: 'و — Wave (موجة)', sampleWordAr: 'مَوْجَة', sampleWordEn: 'WAVE', syllables: ['W', 'A', 'V', 'E'], strokeHintAr: 'شكل حرف V مزدوج يعكس تموج الموجات', strokeHintEn: 'Double V shape symbolizing wave oscillations.' },
  { glyph: 'X', nameAr: 'حرف X', soundAr: 'إِكْس — X-ray (أشعة سينية)', sampleWordAr: 'أَشِعَّة سِينِيَّة', sampleWordEn: 'X-RAY', syllables: ['X', 'R', 'A', 'Y'], strokeHintAr: 'خطان قطريان يتقاطعان بالمركز', strokeHintEn: 'Two crossing diagonal lines meeting at center.' },
  { glyph: 'Y', nameAr: 'حرف Y', soundAr: 'واي — Yield (إنتاجية)', sampleWordAr: 'مَحْصُول', sampleWordEn: 'YIELD', syllables: ['Y', 'I', 'E', 'L', 'D'], strokeHintAr: 'شكل حرف V يرتكز على ساق رأسية بالأسفل', strokeHintEn: 'Upper V fork resting on a central bottom stem.' },
  { glyph: 'Z', nameAr: 'حرف Z', soundAr: 'زِد — Zenith (سمت الرأس)', sampleWordAr: 'سَمْت الرَّأْس', sampleWordEn: 'ZENITH', syllables: ['Z', 'E', 'N', 'I', 'T', 'H'], strokeHintAr: 'خط علوي أفقي وخط مائل ثم قاعدة أفقية', strokeHintEn: 'Top horizontal bar, diagonal drop, and bottom horizontal bar.' },
];

export interface ArithmeticChallenge {
  readonly id: string;
  readonly promptAr: string;
  readonly promptEn: string;
  readonly leftValue: number;
  readonly rightValue: number;
  readonly operator: '+' | '-' | '×' | '÷';
  readonly expected: number;
  readonly visualIcon: string;
  readonly hintAr: string;
  readonly hintEn: string;
}

export function generateArithmeticChallenge(tier: LearnerTier, seed = 0): ArithmeticChallenge {
  const s = Math.abs(Math.floor(seed));
  if (tier === 'kids') {
    const a = 2 + (s % 5);
    const b = 1 + ((s + 2) % 4);
    return {
      id: `arith-kids-${s}`,
      promptAr: `عدّ المكعبات الضوئية في المجموعتين واجمعهما (${a} + ${b})`,
      promptEn: `Count both light-cube groups and add them (${a} + ${b})`,
      leftValue: a,
      rightValue: b,
      operator: '+',
      expected: a + b,
      visualIcon: '🟦',
      hintAr: 'ابدأ بعدّ المجموعة الأولى ثم أكمل العد تصاعديًا بالمجموعة الثانية.',
      hintEn: 'Count the first group, then continue counting up through the second.',
    };
  }
  if (tier === 'beginner') {
    const a = 12 + (s % 9);
    const b = 4 + (s % 6);
    const isSub = s % 2 === 1;
    return {
      id: `arith-beg-${s}`,
      promptAr: isSub
        ? `كان لديك ${a} بلورة واستخدمت ${b} منها. كم تبقى؟`
        : `جمعت ${a} وحدة طاقة ثم ${b} وحدة إضافية. ما المجموع؟`,
      promptEn: isSub
        ? `You had ${a} crystals and used ${b}. How many remain?`
        : `You gathered ${a} energy cells plus ${b} more. What is the total?`,
      leftValue: a,
      rightValue: b,
      operator: isSub ? '-' : '+',
      expected: isSub ? a - b : a + b,
      visualIcon: '◈',
      hintAr: isSub ? 'اطرح العدد الأصغر من الأكبر خطوة بخطوة.' : 'اجمع الآحاد أولًا ثم العشرات.',
      hintEn: isSub ? 'Subtract the used amount step by step.' : 'Add ones first, then tens.',
    };
  }
  if (tier === 'school') {
    const a = 4 + (s % 7);
    const b = 3 + ((s + 1) % 6);
    return {
      id: `arith-sch-${s}`,
      promptAr: `مختبر فيه ${a} صفوف، في كل صف ${b} ألواح شمسية. ما إجمالي الألواح؟`,
      promptEn: `A lab holds ${a} rows of ${b} solar panels each. How many panels in total?`,
      leftValue: a,
      rightValue: b,
      operator: '×',
      expected: a * b,
      visualIcon: '⚡',
      hintAr: 'الضرب هو جمع متكرر لنفس المجموعة.',
      hintEn: 'Multiplication is repeated addition of equal rows.',
    };
  }
  const divisor = 3 + (s % 5);
  const quotient = 6 + (s % 8);
  const dividend = divisor * quotient;
  return {
    id: `arith-adv-${s}`,
    promptAr: `وزّع ${dividend} واط بالتساوي على ${divisor} محطات مختبر. كم نصيب المحطة الواحدة؟`,
    promptEn: `Distribute ${dividend} W evenly across ${divisor} lab stations. Watts per station?`,
    leftValue: dividend,
    rightValue: divisor,
    operator: '÷',
    expected: quotient,
    visualIcon: '⚙',
    hintAr: 'فكّر: ما الرقم الذي إذا ضربته في عدد المحطات أعطى إجمالي الواط؟',
    hintEn: 'Ask: what number times the station count equals the total watts?',
  };
}

// ---------------------------------------------------------------------------
// Fractions & Balances Curriculum
// ---------------------------------------------------------------------------

export interface FractionChallenge {
  readonly id: string;
  readonly promptAr: string;
  readonly promptEn: string;
  readonly numerator: number;
  readonly denominator: number;
  readonly visualTotalParts: number;
  readonly visualActiveParts: number;
  readonly options: readonly string[];
  readonly expected: string;
  readonly hintAr: string;
  readonly hintEn: string;
}

export function generateFractionChallenge(tier: LearnerTier, seed = 0): FractionChallenge {
  const s = Math.abs(Math.floor(seed));
  if (tier === 'kids' || tier === 'beginner') {
    const denoms = [2, 3, 4, 6];
    const denom = denoms[s % denoms.length];
    const numer = 1 + (s % (denom - 1 || 1));
    const expected = `${numer}/${denom}`;
    const options = [
      expected,
      `${Math.max(1, numer - 1)}/${denom}`,
      `${Math.min(denom, numer + 1)}/${denom}`,
    ].filter((v, i, arr) => arr.indexOf(v) === i);
    while (options.length < 3) {
      options.push(`${(numer + options.length) % denom + 1}/${denom}`);
    }
    return {
      id: `frac-basic-${s}`,
      promptAr: `ما الكسر الذي يمثل الأجزاء المضيئة من قرص الطاقة (${numer} من أصل ${denom})؟`,
      promptEn: `Which fraction represents the lit sectors of the energy cell (${numer} of ${denom})?`,
      numerator: numer,
      denominator: denom,
      visualTotalParts: denom,
      visualActiveParts: numer,
      options,
      expected,
      hintAr: 'البسط في الأعلى يمثل الأجزاء المضيئة، والمقام في الأسفل يمثل كل الأجزاء.',
      hintEn: 'Numerator on top is the active parts; denominator on bottom is the total.',
    };
  }
  const denom = [4, 6, 8, 10][s % 4];
  const n1 = 1 + (s % 3);
  const n2 = 1 + ((s + 1) % 3);
  const sumN = n1 + n2;
  const expected = `${sumN}/${denom}`;
  const options = [
    expected,
    `${Math.max(1, sumN - 1)}/${denom}`,
    `${sumN}/${denom * 2}`,
  ];
  return {
    id: `frac-adv-${s}`,
    promptAr: `احسب مجموع شحنتي الطاقة المتوافقتين: (${n1}/${denom}) + (${n2}/${denom})`,
    promptEn: `Compute the sum of matching energy cells: (${n1}/${denom}) + (${n2}/${denom})`,
    numerator: sumN,
    denominator: denom,
    visualTotalParts: denom,
    visualActiveParts: sumN,
    options,
    expected,
    hintAr: 'عند جمع كسور متساوية المقامات، نجمع البسطين ونبقي المقام كما هو.',
    hintEn: 'When denominators match, add numerators and keep the common denominator.',
  };
}

// ---------------------------------------------------------------------------
// Linear Equations & Equilibrium
// ---------------------------------------------------------------------------

export interface EquationChallenge {
  readonly id: string;
  readonly promptAr: string;
  readonly promptEn: string;
  readonly equationDisplay: string;
  readonly expectedX: number;
  readonly hintAr: string;
  readonly hintEn: string;
  readonly visualIcon: string;
}

export function generateEquationChallenge(tier: LearnerTier, seed = 0): EquationChallenge {
  const s = Math.abs(Math.floor(seed));
  if (tier === 'kids' || tier === 'beginner') {
    const x = 3 + (s % 8);
    const b = 2 + ((s + 3) % 7);
    const total = x + b;
    return {
      id: `eq-basic-${s}`,
      promptAr: `أوجد قيمة المتغير x لموازنة محطة الطاقة`,
      promptEn: `Find variable x to balance the power station`,
      equationDisplay: `x + ${b} = ${total}`,
      expectedX: x,
      hintAr: `اطرح ${b} من الطرفين: ${total} - ${b} = x`,
      hintEn: `Subtract ${b} from both sides: ${total} - ${b} = x`,
      visualIcon: '⚖',
    };
  }
  const a = 2 + (s % 3);
  const x = 2 + (s % 7);
  const b = 3 + ((s + 2) % 6);
  const c = a * x + b;
  return {
    id: `eq-adv-${s}`,
    promptAr: `حل معادلة موازنة المقاومة الكهربائية`,
    promptEn: `Solve linear circuit equilibrium equation`,
    equationDisplay: `${a}x + ${b} = ${c}`,
    expectedX: x,
    hintAr: `أولًا اطرح ${b} لتحصل على ${a}x = ${c - b}، ثم اقسم على ${a}.`,
    hintEn: `First subtract ${b} to get ${a}x = ${c - b}, then divide by ${a}.`,
    visualIcon: '⚡',
  };
}

// ---------------------------------------------------------------------------
// Shapes, Geometry & Color Mixing
// ---------------------------------------------------------------------------

export interface ShapeEntry {
  readonly id: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly symbol: string;
  readonly sides: number;
  readonly corners: number;
  readonly dimension: '2D' | '3D';
  readonly descAr: string;
  readonly descEn: string;
  readonly combatEffectAr: string;
  readonly combatEffectEn: string;
}

export const GEOMETRY_SHAPES: readonly ShapeEntry[] = [
  { id: 'circle', nameAr: 'دائرة', nameEn: 'Circle', symbol: '○', sides: 0, corners: 0, dimension: '2D', descAr: 'منحنى دائري مقفل متساوي البعد عن المركز (محيط = 2πr)', descEn: 'Closed plane curve equidistant from center (circumference = 2πr)', combatEffectAr: 'درع دفاعي كروي متكامل يصد الإشعاع من كل الزوايا', combatEffectEn: 'Harmonic omnidirectional dome deflecting attacks equally from all sides' },
  { id: 'triangle', nameAr: 'مثلث', nameEn: 'Triangle', symbol: '△', sides: 3, corners: 3, dimension: '2D', descAr: 'أقوى شكل هندسي في تحمل الضغط، مجموع زواياه 180°', descEn: 'Most rigid structural polygon, interior angles sum to 180°', combatEffectAr: 'تثليث إحداثيات العدو وتوجيه ضربة بصرية دقيقة', combatEffectEn: 'Target triangulation increasing beam penetration accuracy' },
  { id: 'square', nameAr: 'مربع', nameEn: 'Square', symbol: '□', sides: 4, corners: 4, dimension: '2D', descAr: 'أربعة أضلاع متساوية وأربع زوايا قائمة 90°', descEn: 'Four equal sides and four 90° right angles', combatEffectAr: 'حاجز مكعب صد مصمت يمنع تقدم المنافسين', combatEffectEn: 'Solid boundary wall blocking projectile passage' },
  { id: 'rectangle', nameAr: 'مستطيل', nameEn: 'Rectangle', symbol: '▭', sides: 4, corners: 4, dimension: '2D', descAr: 'كل ضلعين متقابلين متساويان ومتوازيان (المساحة = الطول × العرض)', descEn: 'Opposite sides equal and parallel (Area = length × width)', combatEffectAr: 'حزام وقاية طولي لحماية رفاق الفريق المتقدمين', combatEffectEn: 'Linear defensive curtain shielding advancing squad members' },
  { id: 'hexagon', nameAr: 'سداسي', nameEn: 'Hexagon', symbol: '⬡', sides: 6, corners: 6, dimension: '2D', descAr: 'الخلية الهندسية المثالية للطبيعة بأقل محيط وأقصى سعة', descEn: 'Nature honeycomb architecture maximizing area with minimal perimeter', combatEffectAr: 'درع نانوي شبكي يوزع الضرر بالتساوي ويمتص الصدمات', combatEffectEn: 'Honeycomb nanoshield distributing impact force evenly' },
  { id: 'cube', nameAr: 'مكعب', nameEn: 'Cube', symbol: '🧊', sides: 6, corners: 8, dimension: '3D', descAr: 'مجسم ثلاثي الأبعاد يتكون من 6 أوجه مربعة متطابقة (الحجم = s³)', descEn: '3D solid with 6 congruent square faces (Volume = s³)', combatEffectAr: 'نشر حواجز صد ثلاثية الأبعاد في ساحة المعركة', combatEffectEn: 'Deploys 3D structural cover blocks in combat zones' },
  { id: 'pyramid', nameAr: 'هرم', nameEn: 'Pyramid', symbol: '▲', sides: 5, corners: 5, dimension: '3D', descAr: 'قاعدة هندسية مع أوجه مثلثة ترتكز على قمة واحدة حادة', descEn: 'Geometric base with converging triangular faces meeting at apex', combatEffectAr: 'تركيز طاقة الإلهام نحو نقطة بؤرية تضاعف المدى', combatEffectEn: 'Focal energy convergence boosting pulse reach by 25%' },
  { id: 'cylinder', nameAr: 'أسطوانة', nameEn: 'Cylinder', symbol: '⌭', sides: 3, corners: 0, dimension: '3D', descAr: 'قاعدتان دائريتان متوازيتان وسطح منحنٍ (سعة الخزانات الهندسية)', descEn: 'Two parallel circular bases with curved wall (industrial tank storage)', combatEffectAr: 'مكثف طاقة دائري سريع التفريغ لإعادة شحن دروع الفريق', combatEffectEn: 'High-capacitance cylinder rapidly recharging team shields' },
];

export interface ColorMixingEntry {
  readonly id: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly colorHex: string;
  readonly isPrimary: boolean;
  readonly mixRecipeAr?: string;
  readonly mixRecipeEn?: string;
  readonly combatResonance: string;
}

export const COLORS_CURRICULUM: readonly ColorMixingEntry[] = [
  { id: 'red', nameAr: 'أحمر', nameEn: 'Red', colorHex: '#ef4444', isPrimary: true, combatResonance: 'الطاقة الحرارية والاندفاع' },
  { id: 'blue', nameAr: 'أزرق', nameEn: 'Blue', colorHex: '#3b82f6', isPrimary: true, combatResonance: 'الفيزياء والموجات والبصريات' },
  { id: 'yellow', nameAr: 'أصفر', nameEn: 'Yellow', colorHex: '#eab308', isPrimary: true, combatResonance: 'الكهرباء والتيار والضوء' },
  { id: 'green', nameAr: 'أخضر', nameEn: 'Green', colorHex: '#10b981', isPrimary: false, mixRecipeAr: 'أصفر + أزرق', mixRecipeEn: 'Yellow + Blue', combatResonance: 'الكيمياء الحيوية والشفاء' },
  { id: 'purple', nameAr: 'بنفسجي', nameEn: 'Purple', colorHex: '#a855f7', isPrimary: false, mixRecipeAr: 'أحمر + أزرق', mixRecipeEn: 'Red + Blue', combatResonance: 'المجال الكهرومغناطيسي المكثف' },
  { id: 'orange', nameAr: 'برتقالي', nameEn: 'Orange', colorHex: '#f97316', isPrimary: false, mixRecipeAr: 'أحمر + أصفر', mixRecipeEn: 'Red + Yellow', combatResonance: 'نبضة الإلهام وتسارع الحركة' },
  { id: 'teal', nameAr: 'تركواز رتقاء', nameEn: 'Rtiqa Teal', colorHex: '#0d9488', isPrimary: false, mixRecipeAr: 'أزرق + أخضر', mixRecipeEn: 'Blue + Green', combatResonance: 'توازن المعرفة والانسجام الشامل' },
  { id: 'gold', nameAr: 'ذهبي', nameEn: 'Golden Amber', colorHex: '#fbbf24', isPrimary: false, mixRecipeAr: 'أصفر + برتقالي', mixRecipeEn: 'Yellow + Orange', combatResonance: 'درع التتويج وإتقان العلوم' },
];

// ---------------------------------------------------------------------------
// Guided Writing / Stroke Complexity Verification (No Pre-Solved Cheats)
// ---------------------------------------------------------------------------

export function evaluateWritingStrokeQuality(points: readonly { x: number; y: number }[]): {
  score: number; // 0..1
  passed: boolean;
  feedbackAr: string;
  feedbackEn: string;
} {
  if (points.length < 6) {
    return {
      score: 0.15,
      passed: false,
      feedbackAr: 'حرّك القلم على لوح الكتابة لرسم شكل الحرف كاملًا.',
      feedbackEn: 'Trace the full letter shape smoothly on the writing pad.',
    };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let pathLen = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) {
      pathLen += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
    }
  }
  const span = Math.max(maxX - minX, maxY - minY);
  const score = Math.max(0.2, Math.min(1, pathLen / 110 * 0.55 + span / 75 * 0.45));
  const passed = span >= 26 && pathLen >= 42;
  return {
    score,
    passed,
    feedbackAr: passed
      ? 'رسم متقن للحرف! انتقل إلى نطقه وتكوين الكلمة.'
      : 'حاول توسيع حركة الحرف قليلًا ليكتمل شكله بوضوح.',
    feedbackEn: passed
      ? 'Clean letter trace! Now pronounce and assemble the word.'
      : 'Trace a bit wider so the full letter shape forms clearly.',
  };
}

// ---------------------------------------------------------------------------
// World Heritage, Geography & Coding Algorithm Simulation
// ---------------------------------------------------------------------------

export interface CodingGridPuzzle {
  readonly id: string;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly gridSize: number;
  readonly startX: number;
  readonly startY: number;
  readonly startDir: 0 | 1 | 2 | 3; // 0: right, 1: down, 2: left, 3: up
  readonly goalX: number;
  readonly goalY: number;
  readonly obstacles: readonly [number, number][];
  readonly maxCommands: number;
}

export const CODING_PUZZLES: readonly CodingGridPuzzle[] = [
  {
    id: 'code-campus-rover',
    titleAr: 'برمجة روبوت التوصيل إلى المكتبة',
    titleEn: 'Program Delivery Rover to Library',
    gridSize: 5,
    startX: 0,
    startY: 2,
    startDir: 0,
    goalX: 3,
    goalY: 1,
    obstacles: [[1, 1], [2, 2], [2, 3]],
    maxCommands: 8,
  },
  {
    id: 'code-solar-drone',
    titleAr: 'توجيه مسيّرة الطاقة نحو المحطة الشمالية',
    titleEn: 'Route Solar Drone to North Beacon',
    gridSize: 5,
    startX: 1,
    startY: 4,
    startDir: 3,
    goalX: 4,
    goalY: 0,
    obstacles: [[1, 2], [2, 2], [3, 1]],
    maxCommands: 9,
  },
];

export function simulateRoverCommands(
  puzzle: CodingGridPuzzle,
  commands: readonly ('F' | 'L' | 'R')[],
): {
  reachedGoal: boolean;
  crashed: boolean;
  trail: readonly [number, number][];
  finalDir: number;
} {
  let x = puzzle.startX;
  let y = puzzle.startY;
  let dir = puzzle.startDir;
  const dirs: readonly [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const obs = new Set(puzzle.obstacles.map(([ox, oy]) => `${ox},${oy}`));
  const trail: [number, number][] = [[x, y]];
  let crashed = false;

  for (const cmd of commands.slice(0, puzzle.maxCommands)) {
    if (cmd === 'L') {
      dir = ((dir + 3) % 4) as 0 | 1 | 2 | 3;
    } else if (cmd === 'R') {
      dir = ((dir + 1) % 4) as 0 | 1 | 2 | 3;
    } else {
      const [dx, dy] = dirs[dir];
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= puzzle.gridSize || ny < 0 || ny >= puzzle.gridSize || obs.has(`${nx},${ny}`)) {
        crashed = true;
        break;
      }
      x = nx;
      y = ny;
      trail.push([x, y]);
      if (x === puzzle.goalX && y === puzzle.goalY) break;
    }
  }

  return {
    reachedGoal: !crashed && x === puzzle.goalX && y === puzzle.goalY,
    crashed,
    trail,
    finalDir: dir,
  };
}

export interface WorldAtlasLandmark {
  readonly id: string;
  readonly scientistAr: string;
  readonly scientistEn: string;
  readonly regionAr: string;
  readonly regionEn: string;
  readonly discoveryAr: string;
  readonly discoveryEn: string;
  readonly clueAr: string;
  readonly clueEn: string;
  readonly expectedLatBand: 'north' | 'equator' | 'south';
}

export const WORLD_ATLAS_MILESTONES: readonly WorldAtlasLandmark[] = [
  {
    id: 'atlas-haytham',
    scientistAr: 'الحسن بن الهيثم',
    scientistEn: 'Ibn al-Haytham',
    regionAr: 'البصرة والقاهرة',
    regionEn: 'Basra & Cairo',
    discoveryAr: 'أسس علم البصريات التجريبي وأثبت أن الضوء ينعكس من الأجسام إلى العين.',
    discoveryEn: 'Founded experimental optics and proved light reflects from objects into the eye.',
    clueAr: 'استخدم مبدأ الانعكاس (θi = θr) في ساحة المواجهة لكشف الخصوم.',
    clueEn: 'Apply reflection law in live encounters to reveal concealed rivals.',
    expectedLatBand: 'north',
  },
  {
    id: 'atlas-khwarizmi',
    scientistAr: 'محمد بن موسى الخوارزمي',
    scientistEn: 'Al-Khwarizmi',
    regionAr: 'بغداد وبيت الحكمة',
    regionEn: 'Baghdad · House of Wisdom',
    discoveryAr: 'وضع أصول الجبر والخوارزميات التي تقوم عليها البرمجة والحسابات الحديثة.',
    discoveryEn: 'Pioneered algebra and systematic algorithms powering modern software.',
    clueAr: 'الخطوات المنطقية المتسلسلة تحل أعقد المتاهات دون عشوائية.',
    clueEn: 'Ordered logical steps solve complex grids without guesswork.',
    expectedLatBand: 'north',
  },
  {
    id: 'atlas-faraday',
    scientistAr: 'مايكل فاراداي',
    scientistEn: 'Michael Faraday',
    regionAr: 'لندن — أوروبا',
    regionEn: 'London · Europe',
    discoveryAr: 'اكتشف الحث الكهرومغناطيسي الذي يربط الحركة والمغناطيس لتوليد الكهرباء.',
    discoveryEn: 'Discovered electromagnetic induction linking motion, magnetism, and electricity.',
    clueAr: 'اجمع بين قدرة الكهرباء والمغناطيسية لتفعيل كومبو الحث الكهرومغناطيسي!',
    clueEn: 'Combine Electricity + Magnetism in combat to trigger Induction combo!',
    expectedLatBand: 'north',
  },
];

export function registerArabicLetter(entry: LetterEntry): void {
  (ARABIC_LETTERS as LetterEntry[]).push(entry);
}
export function registerEnglishLetter(entry: LetterEntry): void {
  (ENGLISH_LETTERS as LetterEntry[]).push(entry);
}

export interface ArabicHarakaDef {
  readonly id: 'fatha' | 'damma' | 'kasra' | 'sukun';
  readonly mark: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly descAr: string;
  readonly descEn: string;
}

export const ARABIC_HARAKAT: readonly ArabicHarakaDef[] = [
  { id: 'fatha', mark: 'َ', nameAr: 'فتحة', nameEn: 'Fatha (a)', descAr: 'صوت قصير مفتوح للأعلى', descEn: 'Short open vowel sound (/a/)' },
  { id: 'damma', mark: 'ُ', nameAr: 'ضمة', nameEn: 'Damma (u)', descAr: 'صوت قصير مضموم الشفتين', descEn: 'Short rounded vowel sound (/u/)' },
  { id: 'kasra', mark: 'ِ', nameAr: 'كسرة', nameEn: 'Kasra (i)', descAr: 'صوت قصير مكسور للأسفل', descEn: 'Short crisp lower vowel (/i/)' },
  { id: 'sukun', mark: 'ْ', nameAr: 'سكون', nameEn: 'Sukun (stop)', descAr: 'نطق الحرف ساكنًا بلا حركة', descEn: 'Unvoweled consonant stop' },
];

export function formatLetterWithHaraka(glyph: string, harakaId: ArabicHarakaDef['id']): string {
  const def = ARABIC_HARAKAT.find((h) => h.id === harakaId) ?? ARABIC_HARAKAT[0];
  const cleanGlyph = glyph.replace(/ـ$/g, '');
  return `${cleanGlyph}${def.mark}`;
}

export interface LetterRecognitionQuiz {
  readonly targetGlyph: string;
  readonly promptAr: string;
  readonly promptEn: string;
  readonly speechText: string;
  readonly choices: readonly LetterEntry[];
}

export function generateLetterRecognitionQuiz(langMode: 'ar' | 'en', seed = 0): LetterRecognitionQuiz {
  const pool = langMode === 'ar' ? ARABIC_LETTERS : ENGLISH_LETTERS;
  const s = Math.abs(Math.floor(seed));
  const targetIdx = (s * 7 + 3) % pool.length;
  const target = pool[targetIdx];
  const picked: LetterEntry[] = [target];
  let step = 1;
  while (picked.length < 4 && step < pool.length) {
    const cand = pool[(targetIdx + step * 5) % pool.length];
    if (!picked.some((p) => p.glyph === cand.glyph)) picked.push(cand);
    step += 1;
  }
  const shift = s % picked.length;
  const choices = [...picked.slice(shift), ...picked.slice(0, shift)];
  return {
    targetGlyph: target.glyph,
    promptAr: `استمع أو اقرأ الوصف واختر الحرف المطابق لـ «${target.nameAr}» (${target.sampleWordAr}):`,
    promptEn: `Listen or match the prompt to select "${target.glyph}" (${target.sampleWordEn}):`,
    speechText: langMode === 'ar' ? target.soundAr : `${target.glyph}, ${target.sampleWordEn}`,
    choices,
  };
}

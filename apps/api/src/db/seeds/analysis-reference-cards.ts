import { eq, isNull } from 'drizzle-orm';
import type { CardStepKind, SchoolTypeOrAll, TimeType } from '@oriachad/shared';
import type { Database } from '../client';
import {
  audiences,
  diagnoses,
  generalObjectives,
  humanTools,
  officialTexts,
  referenceCardAudiences,
  referenceCardDiagnoses,
  referenceCardHumanTools,
  referenceCardObjectives,
  referenceCardOfficialTexts,
  referenceCards,
  referenceCardSteps,
  tcCategories,
} from '../schema/index';

interface SeedStepDef {
  position: number;
  titleAr: string;
  kind: CardStepKind;
  target: string | null;
  dependsOnPositions: number[];
}

interface SeedCardDef {
  code: string;
  titleAr: string;
  category: string;
  audience: SchoolTypeOrAll;
  timeType: TimeType;
  isPermanent: boolean;
  materielToots: string;
  feedback: string;
  runMonth: number;
  runWeek: number;
  changelogNoteAr: string;
  steps: SeedStepDef[];
}

export const ANALYSIS_REFERENCE_CARDS: readonly SeedCardDef[] = [
  // ── TERM_ANALYSIS (T1, T2, T3) ────────────────────────────────────────────
  {
    code: 'TERM-ANALYSIS-T1',
    titleAr: 'تحليل نتائج الفصل الأول واستخلاص مؤشرات التحصيل',
    category: 'TCE',
    audience: 'ALL',
    timeType: 'TEMPORARY',
    isPermanent: false,
    materielToots:
      'الحاسوب، منظومة أوريٌاشاد، كشوف نقاط الفصل الأول، قوائم التلاميذ والأقسام، محاضر مجالس الأقسام.',
    feedback:
      'تُستثمر نتائج تحليل الفصل الأول في تشخيص التعثرات المبكرة، تشكيل أفواج الدعم التربوي، وبرمجة المقابلات الإرشادية مع التلاميذ والأساتذة.',
    runMonth: 12,
    runWeek: 1,
    changelogNoteAr: 'الإصدار المرجعي الأول لبطاقة تحليل نتائج الفصل الأول',
    steps: [
      {
        position: 1,
        titleAr: 'التأكد من استيراد قوائم التلاميذ وتوزيعهم على الأقسام',
        kind: 'CHECK',
        target: 'students.imported',
        dependsOnPositions: [],
      },
      {
        position: 2,
        titleAr: 'التحقق من اكتمال إدخال علامات الفصل الأول لجميع الأقسام',
        kind: 'CHECK',
        target: 'grades.complete?term=T1',
        dependsOnPositions: [1],
      },
      {
        position: 3,
        titleAr: 'إجراء التحليل الفصلي لنتائج الفصل الأول وحفظ المخرجات',
        kind: 'OPEN_ANALYSIS',
        target: 'TERM_ANALYSIS?term=T1',
        dependsOnPositions: [2],
      },
      {
        position: 4,
        titleAr: 'تشكيل أو تحيين أفواج الدعم التربوي انطلاقاً من نتائج الفصل الأول',
        kind: 'SCREEN_LINK',
        target: '/casework/groups',
        dependsOnPositions: [3],
      },
      {
        position: 5,
        titleAr: 'برمجة مقابلات إرشادية للتلاميذ ذوي التراجع أو التعثر',
        kind: 'SCREEN_LINK',
        target: '/casework/interviews',
        dependsOnPositions: [3],
      },
      {
        position: 6,
        titleAr: 'إعداد التقرير التحليلي لنتائج الفصل الأول وتقاسمه مع الفريق التربوي',
        kind: 'MANUAL',
        target: 'إعداد التقرير التركيبي للفصل الأول وتقديمه لإدارة المؤسسة',
        dependsOnPositions: [3, 4, 5],
      },
    ],
  },
  {
    code: 'TERM-ANALYSIS-T2',
    titleAr: 'تحليل نتائج الفصل الثاني ومقارنة تطور التحصيل',
    category: 'TCE',
    audience: 'ALL',
    timeType: 'TEMPORARY',
    isPermanent: false,
    materielToots:
      'الحاسوب، منظومة أوريٌاشاد، كشوف نقاط الفصل الثاني، مخرجات تحليل الفصل الأول للمقارنة.',
    feedback:
      'تُستثمر نتائج تحليل الفصل الثاني في قياس أثر خطط الدعم المطبقة، رصد التلاميذ المتراجعين، وتوجيه المرافقة التربوية قبل نهاية السنة.',
    runMonth: 3,
    runWeek: 2,
    changelogNoteAr: 'الإصدار المرجعي الأول لبطاقة تحليل نتائج الفصل الثاني',
    steps: [
      {
        position: 1,
        titleAr: 'التحقق من اكتمال إدخال علامات الفصل الثاني لجميع الأقسام',
        kind: 'CHECK',
        target: 'grades.complete?term=T2',
        dependsOnPositions: [],
      },
      {
        position: 2,
        titleAr: 'إجراء التحليل الفصلي لنتائج الفصل الثاني ومقارنتها بالفصل الأول',
        kind: 'OPEN_ANALYSIS',
        target: 'TERM_ANALYSIS?term=T2',
        dependsOnPositions: [1],
      },
      {
        position: 3,
        titleAr: 'متابعة الحالات الفردية المرصودة وتقييم أثر خطط الدعم',
        kind: 'SCREEN_LINK',
        target: '/casework/follow-ups',
        dependsOnPositions: [2],
      },
      {
        position: 4,
        titleAr: 'إجراء مقابلات توجيهية وعلاجية للتلاميذ المتعثرين',
        kind: 'SCREEN_LINK',
        target: '/casework/interviews',
        dependsOnPositions: [2],
      },
      {
        position: 5,
        titleAr: 'إعداد التقرير التركيبي لنتائج الفصل الثاني واقتراح التدابير البيداغوجية',
        kind: 'MANUAL',
        target: 'توثيق التقرير الفصلي الثاني وتقاسم التوصيات مع الفريق التربوي',
        dependsOnPositions: [2, 3, 4],
      },
    ],
  },
  {
    code: 'TERM-ANALYSIS-T3',
    titleAr: 'تحليل نتائج الفصل الثالث والحصيلة السنوية للتحصيل',
    category: 'TCE',
    audience: 'ALL',
    timeType: 'TEMPORARY',
    isPermanent: false,
    materielToots:
      'الحاسوب، منظومة أوريٌاشاد، كشوف نقاط الفصل الثالث والمعدلات السنوية، تقارير الفصول السابقة.',
    feedback:
      'تُستثمر نتائج تحليل الفصل الثالث في إعداد الحصيلة السنوية للتحصيل الدراسي، تقييم فعالية برامج الدعم، والتحضير لمجالس نهاية السنة.',
    runMonth: 6,
    runWeek: 1,
    changelogNoteAr: 'الإصدار المرجعي الأول لبطاقة تحليل نتائج الفصل الثالث',
    steps: [
      {
        position: 1,
        titleAr: 'التحقق من اكتمال إدخال علامات الفصل الثالث لجميع الأقسام',
        kind: 'CHECK',
        target: 'grades.complete?term=T3',
        dependsOnPositions: [],
      },
      {
        position: 2,
        titleAr: 'إجراء تحليل نتائج الفصل الثالث والحصيلة السنوية للتلاميذ',
        kind: 'OPEN_ANALYSIS',
        target: 'TERM_ANALYSIS?term=T3',
        dependsOnPositions: [1],
      },
      {
        position: 3,
        titleAr: 'إغلاق ملفات المتابعة الفردية وتقييم حصيلة الدعم السنوي',
        kind: 'SCREEN_LINK',
        target: '/casework/follow-ups',
        dependsOnPositions: [2],
      },
      {
        position: 4,
        titleAr: 'تحرير التقرير السنوي الشامل لنتائج التلاميذ ومؤشرات النجاح والرسوب',
        kind: 'MANUAL',
        target: 'إعداد الحصيلة السنوية للنتائج المدرسية وإيداعها لدى الإدارة',
        dependsOnPositions: [2, 3],
      },
    ],
  },

  // ── STREAM_FIT (T1, T2) ───────────────────────────────────────────────────
  {
    code: 'STREAM-FIT-T1',
    titleAr: 'دراسة التوجيه المسبق وملاءمة الشعب (الفصل الأول)',
    category: 'TC0',
    audience: 'ALL',
    timeType: 'TEMPORARY',
    isPermanent: false,
    materielToots:
      'الحاسوب، منظومة أوريٌاشاد، بطاقات الرغبات الأولية، كشوف نقاط الفصل الأول، دليل الشعب والمسارات.',
    feedback:
      'تُستثمر مخرجات المحطة الأولى للتوجيه المسبق في قياس التوافق المبكر بين رغبات التلاميذ ومعدلاتهم، وتوجيه المقابلات الإرشادية والحصص الإعلامية.',
    runMonth: 12,
    runWeek: 3,
    changelogNoteAr: 'الإصدار المرجعي الأول لبطاقة التوجيه المسبق - الفصل الأول',
    steps: [
      {
        position: 1,
        titleAr: 'التأكد من استيراد قوائم تلاميذ مستويات التوجيه',
        kind: 'CHECK',
        target: 'students.imported',
        dependsOnPositions: [],
      },
      {
        position: 2,
        titleAr: 'التحقق من اكتمال إدخال علامات الفصل الأول',
        kind: 'CHECK',
        target: 'grades.complete?term=T1',
        dependsOnPositions: [1],
      },
      {
        position: 3,
        titleAr: 'جمع وإدخال بطاقات الرغبات الأولية للتلاميذ',
        kind: 'SCREEN_LINK',
        target: '/orientation/desires',
        dependsOnPositions: [1],
      },
      {
        position: 4,
        titleAr: 'إجراء تحليل ملاءمة الشعب والمسارات للمحطة الأولى واعتماد المسودة',
        kind: 'OPEN_ANALYSIS',
        target: 'STREAM_FIT?term=T1',
        dependsOnPositions: [2, 3],
      },
      {
        position: 5,
        titleAr: 'برمجة مقابلات إرشادية للتلاميذ ذوي التوافق الضعيف مع رغباتهم',
        kind: 'SCREEN_LINK',
        target: '/casework/interviews',
        dependsOnPositions: [4],
      },
      {
        position: 6,
        titleAr: 'تنظيم حصص إعلامية حول الشعب والمسارات وشروط القبول',
        kind: 'MANUAL',
        target: 'تقديم حصص إعلامية وتوجيهية حول ملمح الشعب وآفاقها الدراسية والمهنية',
        dependsOnPositions: [4],
      },
    ],
  },
  {
    code: 'STREAM-FIT-T2',
    titleAr: 'دراسة التوجيه المسبق وملاءمة الشعب (الفصل الثاني)',
    category: 'TC0',
    audience: 'ALL',
    timeType: 'TEMPORARY',
    isPermanent: false,
    materielToots:
      'الحاسوب، منظومة أوريٌاشاد، بطاقات الرغبات النهائية، كشوف نقاط الفصلين الأول والثاني، محاضر المحطة الأولى.',
    feedback:
      'تُستثمر مخرجات المحطة الثانية للتوجيه المسبق في تثبيت مقترحات التوجيه النهائية، مقارنة تطور التلاميذ بين المحطتين، وتحضير محاضر مجالس القبول والتوجيه.',
    runMonth: 3,
    runWeek: 4,
    changelogNoteAr: 'الإصدار المرجعي الأول لبطاقة التوجيه المسبق - الفصل الثاني',
    steps: [
      {
        position: 1,
        titleAr: 'التحقق من اكتمال إدخال علامات الفصل الثاني',
        kind: 'CHECK',
        target: 'grades.complete?term=T2',
        dependsOnPositions: [],
      },
      {
        position: 2,
        titleAr: 'تحيين ومراجعة رغبات التلاميذ النهائية',
        kind: 'SCREEN_LINK',
        target: '/orientation/desires',
        dependsOnPositions: [1],
      },
      {
        position: 3,
        titleAr: 'إجراء تحليل ملاءمة الشعب للمحطة الثانية ومقارنتها بالمحطة الأولى',
        kind: 'OPEN_ANALYSIS',
        target: 'STREAM_FIT?term=T2',
        dependsOnPositions: [1, 2],
      },
      {
        position: 4,
        titleAr: 'تشكيل أفواج المرافقة التوجيهية للحالات غير المستقرة',
        kind: 'SCREEN_LINK',
        target: '/casework/groups',
        dependsOnPositions: [3],
      },
      {
        position: 5,
        titleAr: 'إعداد محاضر التوجيه المسبق وعرضها على مجالس الأقسام والقبول',
        kind: 'MANUAL',
        target: 'استخراج محاضر التوجيه المسبق وتقديمها للإدارة والأولياء',
        dependsOnPositions: [3, 4],
      },
    ],
  },

  // ── PROGRESSIVE_ORIENTATION ───────────────────────────────────────────────
  {
    code: 'PROGRESSIVE-T1',
    titleAr: 'التوجيه التدريجي — الفصل الأول',
    category: 'TC0',
    audience: 'ALL',
    timeType: 'TEMPORARY',
    isPermanent: false,
    materielToots:
      'الحاسوب، منظومة أوريٌاشاد، نتائج التوجيه المسبق للفصل الأول، سجل تغييرات الرغبات.',
    feedback:
      'تُستثمر مخرجات التوجيه التدريجي للفصل الأول في متابعة التلاميذ ذوي المؤشرات الأولية وبرمجة المقابلات والمتابعات.',
    runMonth: 12,
    runWeek: 4,
    changelogNoteAr: 'الإصدار المرجعي الأول لبطاقة التوجيه التدريجي - الفصل الأول',
    steps: [
      {
        position: 1,
        titleAr: 'توليد التوجيه التدريجي واعتماده',
        kind: 'OPEN_ANALYSIS',
        target: 'PROGRESSIVE_ORIENTATION?term=T1',
        dependsOnPositions: [],
      },
      {
        position: 2,
        titleAr: 'معالجة قائمة المتابعة (مقابلات، أفواج، متابعات)',
        kind: 'SCREEN_LINK',
        target: '/orientation/progressive',
        dependsOnPositions: [1],
      },
      {
        position: 3,
        titleAr: 'طباعة بطاقات مسار التوجيه ومحضر التوجيه التدريجي',
        kind: 'MANUAL',
        target: 'طباعة بطاقات مسار التوجيه ومحضر التوجيه التدريجي للفصل الأول',
        dependsOnPositions: [1],
      },
    ],
  },
  {
    code: 'PROGRESSIVE-T2',
    titleAr: 'التوجيه التدريجي — الفصل الثاني',
    category: 'TC0',
    audience: 'ALL',
    timeType: 'TEMPORARY',
    isPermanent: false,
    materielToots:
      'الحاسوب، منظومة أوريٌاشاد، محطتا التوجيه المسبق ف1 وف2، سجل تغييرات الرغبات.',
    feedback:
      'تُستثمر مخرجات التوجيه التدريجي للفصل الثاني في مقارنة تطور التلاميذ بين المحطتين وتوثيق التدخلات قبل مجلس القبول والتوجيه.',
    runMonth: 4,
    runWeek: 1,
    changelogNoteAr: 'الإصدار المرجعي الأول لبطاقة التوجيه التدريجي - الفصل الثاني',
    steps: [
      {
        position: 1,
        titleAr: 'توليد التوجيه التدريجي واعتماده',
        kind: 'OPEN_ANALYSIS',
        target: 'PROGRESSIVE_ORIENTATION?term=T2',
        dependsOnPositions: [],
      },
      {
        position: 2,
        titleAr: 'معالجة قائمة المتابعة (مقابلات، أفواج، متابعات)',
        kind: 'SCREEN_LINK',
        target: '/orientation/progressive',
        dependsOnPositions: [1],
      },
      {
        position: 3,
        titleAr: 'طباعة بطاقات مسار التوجيه ومحضر التوجيه التدريجي',
        kind: 'MANUAL',
        target: 'طباعة بطاقات مسار التوجيه ومحضر التوجيه التدريجي للفصل الثاني',
        dependsOnPositions: [1],
      },
    ],
  },

  // ── GUIDANCE_PATHWAY ──────────────────────────────────────────────────────
  {
    code: 'GUIDANCE-PATHWAY',
    titleAr: 'تحليل مسار التوجيه المدرسي والمهني للتلاميذ',
    category: 'TC0',
    audience: 'ALL',
    timeType: 'TEMPORARY',
    isPermanent: false,
    materielToots:
      'الحاسوب، منظومة أوريٌاشاد، استبيانات الميول والاهتمامات، بطاقات الرغبات، دليل التكوين والتعليم المهنيين.',
    feedback:
      'يساعد تحليل مسار التوجيه في مرافقة التلاميذ على بناء مشروعهم الدراسي والمهني بما يتوافق مع قدراتهم وميولهم والفرص المتاحة.',
    runMonth: 11,
    runWeek: 2,
    changelogNoteAr: 'الإصدار المرجعي الأول لبطاقة تحليل مسار التوجيه',
    steps: [
      {
        position: 1,
        titleAr: 'التأكد من استيراد قوائم التلاميذ وبياناتهم المدرسية',
        kind: 'CHECK',
        target: 'students.imported',
        dependsOnPositions: [],
      },
      {
        position: 2,
        titleAr: 'مراجعة الميول والرغبات المسجلة للتلاميذ',
        kind: 'SCREEN_LINK',
        target: '/orientation/desires',
        dependsOnPositions: [1],
      },
      {
        position: 3,
        titleAr: 'إجراء تحليل مسار التوجيه واستكشاف البدائل الدراسية والمهنية',
        kind: 'OPEN_ANALYSIS',
        target: 'GUIDANCE_PATHWAY',
        dependsOnPositions: [1, 2],
      },
      {
        position: 4,
        titleAr: 'عقد مقابلات فردية لتوضيح المسارات التوجيهية الملائمة',
        kind: 'SCREEN_LINK',
        target: '/casework/interviews',
        dependsOnPositions: [3],
      },
      {
        position: 5,
        titleAr: 'توثيق توصيات مسار التوجيه وإدراجها في ملفات التلاميذ',
        kind: 'MANUAL',
        target: 'تدوين خلاصة التوجيه ومشاركتها مع الأولياء والفريق التربوي',
        dependsOnPositions: [3, 4],
      },
    ],
  },

  // ── EDUCATIONAL_ORGANIZATION ──────────────────────────────────────────────
  {
    code: 'EDUCATIONAL-ORG',
    titleAr: 'دراسة التنظيم التربوي وتقدير الخريطة التربوية',
    category: 'TCT',
    audience: 'ALL',
    timeType: 'TEMPORARY',
    isPermanent: false,
    materielToots:
      'الحاسوب، منظومة أوريٌاشاد، إحصائيات التلاميذ حسب المستويات والشعب، نتائج نهاية السنة، معايير الخريطة التربوية.',
    feedback:
      'تُستثمر مخرجات دراسة التنظيم التربوي في تقدير تعداد الأفواج التربوية المطلوبة للسنة الدراسية القادمة وتوزيع التلاميذ على الشعب والمسارات.',
    runMonth: 6,
    runWeek: 3,
    changelogNoteAr: 'الإصدار المرجعي الأول لبطاقة التنظيم التربوي',
    steps: [
      {
        position: 1,
        titleAr: 'التحقق من اكتمال قوائم التلاميذ وتعدادهم حسب المستويات والأفواج',
        kind: 'CHECK',
        target: 'students.imported',
        dependsOnPositions: [],
      },
      {
        position: 2,
        titleAr: 'التحقق من توفر نتائج نهاية السنة لجميع الأقسام',
        kind: 'CHECK',
        target: 'grades.complete?term=T3',
        dependsOnPositions: [1],
      },
      {
        position: 3,
        titleAr: 'إجراء دراسة التنظيم التربوي وتقدير عدد الأقسام والشعب للسنة القادمة',
        kind: 'OPEN_ANALYSIS',
        target: 'EDUCATIONAL_ORGANIZATION',
        dependsOnPositions: [1, 2],
      },
      {
        position: 4,
        titleAr: 'مراجعة مقترحات التنظيم التربوي مع إدارة المؤسسة ومصالح التوجيه',
        kind: 'MANUAL',
        target: 'تسليم مشروع التنظيم التربوي والخريطة المدرسية للإدارة',
        dependsOnPositions: [3],
      },
    ],
  },

  // ── CLASS_COUNCIL (T1, T2, T3) ────────────────────────────────────────────
  {
    code: 'CLASS-COUNCIL-T1',
    titleAr: 'تحضير ومتابعة مجالس الأقسام (الفصل الأول)',
    category: 'TCE',
    audience: 'ALL',
    timeType: 'TEMPORARY',
    isPermanent: false,
    materielToots:
      'الحاسوب، منظومة أوريٌاشاد، كشوف نقاط الفصل الأول، تقارير المتابعة الفردية، سجل الملاحظات البيداغوجية.',
    feedback:
      'تُسهم مخرجات مجالس الأقسام للفصل الأول في تنسيق التدخلات البيداغوجية والإرشادية وتوجيه التلاميذ ذوي الصعوبات منذ بداية المسار السنوي.',
    runMonth: 12,
    runWeek: 2,
    changelogNoteAr: 'الإصدار المرجعي الأول لبطاقة مجالس الأقسام - الفصل الأول',
    steps: [
      {
        position: 1,
        titleAr: 'التأكد من اكتمال علامات الفصل الأول قبل انعقاد المجالس',
        kind: 'CHECK',
        target: 'grades.complete?term=T1',
        dependsOnPositions: [],
      },
      {
        position: 2,
        titleAr: 'استخراج المؤشرات الإحصائية لنتائج الفصل الأول لعرضها في المجلس',
        kind: 'OPEN_ANALYSIS',
        target: 'TERM_ANALYSIS?term=T1',
        dependsOnPositions: [1],
      },
      {
        position: 3,
        titleAr: 'تحضير ملفات وقرارات مجالس الأقسام للفصل الأول',
        kind: 'OPEN_ANALYSIS',
        target: 'CLASS_COUNCIL?term=T1',
        dependsOnPositions: [2],
      },
      {
        position: 4,
        titleAr: 'تنفيذ توصيات مجالس الأقسام عبر مقابلات المتابعة',
        kind: 'SCREEN_LINK',
        target: '/casework/interviews',
        dependsOnPositions: [3],
      },
      {
        position: 5,
        titleAr: 'تدوين محضر توصيات مجالس الأقسام للفصل الأول ومتابعة تنفيذها',
        kind: 'MANUAL',
        target: 'أرشفة محاضر المجالس وتبليغ التوصيات للأولياء والفريق التربوي',
        dependsOnPositions: [3, 4],
      },
    ],
  },
  {
    code: 'CLASS-COUNCIL-T2',
    titleAr: 'تحضير ومتابعة مجالس الأقسام (الفصل الثاني)',
    category: 'TCE',
    audience: 'ALL',
    timeType: 'TEMPORARY',
    isPermanent: false,
    materielToots:
      'الحاسوب، منظومة أوريٌاشاد، كشوف نقاط الفصل الثاني، محاضر الفصل الأول، بطاقات التوجيه المسبق.',
    feedback:
      'تُستثمر مداولات مجالس الأقسام للفصل الثاني في تقويم مدى تحسن التلاميذ، تعديل خطط المرافقة، وإبداء الرأي الأولي في التوجيه.',
    runMonth: 3,
    runWeek: 3,
    changelogNoteAr: 'الإصدار المرجعي الأول لبطاقة مجالس الأقسام - الفصل الثاني',
    steps: [
      {
        position: 1,
        titleAr: 'التأكد من اكتمال علامات الفصل الثاني قبل انعقاد المجالس',
        kind: 'CHECK',
        target: 'grades.complete?term=T2',
        dependsOnPositions: [],
      },
      {
        position: 2,
        titleAr: 'استخراج المؤشرات المقارنة لنتائج الفصل الثاني',
        kind: 'OPEN_ANALYSIS',
        target: 'TERM_ANALYSIS?term=T2',
        dependsOnPositions: [1],
      },
      {
        position: 3,
        titleAr: 'تحضير ملفات مجالس الأقسام للفصل الثاني ومقترحات التوجيه',
        kind: 'OPEN_ANALYSIS',
        target: 'CLASS_COUNCIL?term=T2',
        dependsOnPositions: [2],
      },
      {
        position: 4,
        titleAr: 'متابعة تنفيذ قرارات المجالس للحالات الخاصة',
        kind: 'SCREEN_LINK',
        target: '/casework/follow-ups',
        dependsOnPositions: [3],
      },
      {
        position: 5,
        titleAr: 'توثيق محاضر مجالس الأقسام للفصل الثاني وإشعار الأولياء',
        kind: 'MANUAL',
        target: 'إيداع تقارير المجالس ومتابعة التوصيات البيداغوجية',
        dependsOnPositions: [3, 4],
      },
    ],
  },
  {
    code: 'CLASS-COUNCIL-T3',
    titleAr: 'تحضير ومتابعة مجالس الأقسام والقبول والتوجيه (الفصل الثالث)',
    category: 'TCE',
    audience: 'ALL',
    timeType: 'TEMPORARY',
    isPermanent: false,
    materielToots:
      'الحاسوب، منظومة أوريٌاشاد، كشوف نقاط الفصل الثالث والمعدلات السنوية، محاضر التوجيه المسبق، قرارات الانتقال.',
    feedback:
      'تُختتم أعمال السنة الدراسية بتثبيت قرارات الانتقال، الإعادة، والتوجيه النهائي للتلاميذ وفق المعايير التنظيمية المعتمدة.',
    runMonth: 6,
    runWeek: 2,
    changelogNoteAr: 'الإصدار المرجعي الأول لبطاقة مجالس الأقسام - الفصل الثالث',
    steps: [
      {
        position: 1,
        titleAr: 'التأكد من اكتمال علامات الفصل الثالث والمعدلات السنوية',
        kind: 'CHECK',
        target: 'grades.complete?term=T3',
        dependsOnPositions: [],
      },
      {
        position: 2,
        titleAr: 'استخراج الحصيلة الإحصائية السنوية للعرض في مجالس نهاية السنة',
        kind: 'OPEN_ANALYSIS',
        target: 'TERM_ANALYSIS?term=T3',
        dependsOnPositions: [1],
      },
      {
        position: 3,
        titleAr: 'تحضير قرارات مجالس الأقسام للانتقال والتوجيه وإعادة السنة',
        kind: 'OPEN_ANALYSIS',
        target: 'CLASS_COUNCIL?term=T3',
        dependsOnPositions: [2],
      },
      {
        position: 4,
        titleAr: 'إعداد التقارير النهائية لمجالس الأقسام والقبول والتوجيه',
        kind: 'MANUAL',
        target: 'توثيق المحاضر النهائية وتسليمها لإدارة المؤسسة',
        dependsOnPositions: [3],
      },
    ],
  },
];

/**
 * Idempotent seed for reference cards covering every analysis (and each term/station
 * where an analysis is term-scoped), with full metadata, ordered steps, and lookup relations.
 */
export async function seedAnalysisReferenceCards(db: Database): Promise<void> {
  const [categories, audRows, objRows, toolRows, textRows, diagRows] = await Promise.all([
    db.select({ id: tcCategories.id, code: tcCategories.code }).from(tcCategories),
    db.select({ id: audiences.id }).from(audiences).limit(4),
    db.select({ id: generalObjectives.id }).from(generalObjectives).limit(3),
    db.select({ id: humanTools.id }).from(humanTools).limit(3),
    db.select({ id: officialTexts.id }).from(officialTexts).limit(2),
    db.select({ id: diagnoses.id }).from(diagnoses).where(isNull(diagnoses.archivedAt)).limit(3),
  ]);

  const categoryIdByCode = new Map(categories.map((c) => [c.code, c.id]));
  const fallbackCategoryId = categories[0]?.id ?? null;

  for (const def of ANALYSIS_REFERENCE_CARDS) {
    const existing = await db
      .select({ id: referenceCards.id })
      .from(referenceCards)
      .where(eq(referenceCards.code, def.code))
      .limit(1);

    if (existing.length > 0) continue;

    const [card] = await db
      .insert(referenceCards)
      .values({
        code: def.code,
        titleAr: def.titleAr,
        category: def.category,
        categoryId: categoryIdByCode.get(def.category) ?? fallbackCategoryId,
        audience: def.audience,
        timeType: def.timeType,
        isPermanent: def.isPermanent,
        materielToots: def.materielToots,
        feedback: def.feedback,
        image: null,
        runMonth: def.runMonth,
        runWeek: def.runWeek,
        version: 1,
        publishedVersion: 1,
        changelog: [
          {
            version: 1,
            noteAr: def.changelogNoteAr,
            at: '2026-09-01T08:00:00.000Z',
          },
        ],
      })
      .returning();

    if (!card) continue;

    await db.insert(referenceCardSteps).values(
      def.steps.map((s) => ({
        referenceCardId: card.id,
        position: s.position,
        titleAr: s.titleAr,
        kind: s.kind,
        target: s.target,
        dependsOnPositions: s.dependsOnPositions,
      })),
    );

    if (audRows.length > 0) {
      await db
        .insert(referenceCardAudiences)
        .values(audRows.map((a) => ({ referenceCardId: card.id, audienceId: a.id })))
        .onConflictDoNothing();
    }
    if (objRows.length > 0) {
      await db
        .insert(referenceCardObjectives)
        .values(objRows.map((o) => ({ referenceCardId: card.id, objectiveId: o.id })))
        .onConflictDoNothing();
    }
    if (toolRows.length > 0) {
      await db
        .insert(referenceCardHumanTools)
        .values(toolRows.map((t) => ({ referenceCardId: card.id, humanToolId: t.id })))
        .onConflictDoNothing();
    }
    if (textRows.length > 0) {
      await db
        .insert(referenceCardOfficialTexts)
        .values(textRows.map((t) => ({ referenceCardId: card.id, officialTextId: t.id })))
        .onConflictDoNothing();
    }
    if (diagRows.length > 0) {
      await db
        .insert(referenceCardDiagnoses)
        .values(diagRows.map((d) => ({ referenceCardId: card.id, diagnosisId: d.id })))
        .onConflictDoNothing();
    }
  }
}

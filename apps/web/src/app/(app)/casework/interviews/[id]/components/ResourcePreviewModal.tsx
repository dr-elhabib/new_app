'use client';

import {
  FileText,
  Globe,
  ExternalLink,
  GraduationCap,
  AlertCircle,
  ClipboardList,
  Compass,
  Check,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import type { InterviewView } from '@oriachad/shared';
import { formatClassCodeAr } from '@oriachad/shared';

export interface PreviewResourceItem {
  id: number;
  nameAr: string;
  url?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  category?: 'student' | 'counselor' | 'procedure' | 'direction';
  index?: number;
  badge?: string | null;
  badgeSub?: string | null;
  description?: string | null;
  goal?: string | null;
  method?: string | null;
  tool?: string | null;
  axesTitle?: string | null;
  axes?: string[] | null;
  tip?: string | null;
  party?: string | null;
  timing?: string | null;
  registry?: string | null;
  steps?: string[] | null;
  notice?: string | null;
  sec1Title?: string | null;
  sec1Desc?: string | null;
  sec2Title?: string | null;
  sec2Desc?: string | null;
}

interface ResourcePreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resource: PreviewResourceItem | null;
  interview: InterviewView;
}

const isPdfResource = (fileType?: string | null, url?: string | null) => {
  if (fileType?.toUpperCase() === 'PDF') return true;
  if (url && url.toLowerCase().endsWith('.pdf')) return true;
  return false;
};

const cleanDisplayUrl = (url?: string | null): string => {
  if (!url) return 'orichad.app/resources';
  try {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      const parsed = new URL(url);
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        return `orichad.app${parsed.pathname}`;
      }
      return `${parsed.hostname}${parsed.pathname}`;
    }
  } catch {
    // fallback
  }
  return `orichad.app${url.startsWith('/') ? url : `/${url}`}`;
};

/**
 * Direction Guidance Dynamic Content Generator
 */
interface DirectionDetails {
  badge: string;
  badgeSub: string;
  description: string;
  goal: string;
  method: string;
  tool: string;
  axesTitle: string;
  axes: string[];
  tip: string;
}

const getDirectionDetails = (name: string): DirectionDetails => {
  const n = name.trim();

  if (n.includes('بصر') || n.includes('سمع')) {
    return {
      badge: 'توجيه حسي وطبي',
      badgeSub: 'فحص طبي حسي لضمان سلامة الاستيعاب والتركيز',
      description:
        'إجراء كشف وقائي متخصص للتأكد من سلامة حاستي السمع والبصر وتفادي الإجهاد الحسي أثناء متابعة الدروس.',
      goal: 'سلامة الحواس والاستيعاب',
      method: 'فحص طبي مدرسي / عيادي',
      tool: 'تقرير وحدة الكشف والمتابعة (UAM)',
      axesTitle: 'خطوات ومحاور الفحص الحسي:',
      axes: [
        'فحص حدة البصر ومراجعة القدرة على قراءة السبورة والكتب بوضوح دون إجهاد.',
        'قياس التمييز السمعي والتأكد من وضوح التقاط توجيهات الأستاذ في بيئة القسم.',
        'تزويد التلميذ بتوصيات الجلوس في المقاعد الأمامية أو وصفة طبية ملائمة عند الحاجة.',
      ],
      tip: 'نصيحة إرشادية: العديد من حالات تدني التحصيل وتشتت الانتباه تنجم عن قصور بصري أو سمعي بسيط يمكن استدراكه مبكراً.',
    };
  }

  if (n.includes('أرطفونيا') || n.includes('نطق') || n.includes('كلام')) {
    return {
      badge: 'توجيه أرطفوني ولغوي',
      badgeSub: 'تقويم متخصص لاضطرابات النطق والتواصل الشفوي',
      description:
        'تشخيص دقيق لمخارج الحروف والسيولة اللفظية والتأتأة لتجاوز معوقات التعبير الشفوي وبناء الثقة بالنفس.',
      goal: 'تصحيح النطق والتواصل',
      method: 'جلسة تقييم أرطفونية فردية',
      tool: 'بطارية تقييم النطق واللغة',
      axesTitle: 'محاور التقييم الأرطفوني الميداني:',
      axes: [
        'فحص التناسق بين حركة أعضاء النطق (اللسان، الشفاه، الحنك) وإيقاع التنفس.',
        'تقييم مهارات الإدراك السمعي اللغوي والتمييز الصوتي بين مخارج الحروف المتقاربة.',
        'تحديد برنامج حصص إعادة التأهيل اللغوي ومواكبة الأستاذ لأسلوب الحوار الصفي.',
      ],
      tip: 'نصيحة إرشادية: تشجيع التلميذ ومساعدته على التعبير بهدوء داخل القسم دون ضغط زمني يعزز نجاح التأهيل الأرطفوني.',
    };
  }

  if (n.includes('عصبي') || n.includes('حركي')) {
    return {
      badge: 'توجيه نمائي ونفسي حركي',
      badgeSub: 'تقييم التوافق العصبي الحركي وإدراك الفضاء والجانبية',
      description:
        'تقييم قدرات التناسق الحركي الدقيق ومسك القلم وتنظيم الخط والجانبية وإدراك الفضاء والزمان داخل القسم.',
      goal: 'التناسق الحركي والبصري',
      method: 'تقييم نفسي حركي تخصصي',
      tool: 'روائز التوافق الحركي والجانبية',
      axesTitle: 'محاور التقييم النفسي الحركي:',
      axes: [
        'اختبار التحكم الحركي الدقيق في الكتابة ومسك القلم وسرعة الإنجاز.',
        'فحص الجانبية المهيمنة (اليمين/اليسار) والتوجه المكاني والزماني على الصفحة.',
        'وضع تمارين تدريبية لتقوية التناسق العضلي وتخفيف الإجهاد اليدوي أثناء الكتابة.',
      ],
      tip: 'نصيحة إرشادية: تدريب التلميذ على الجلسة السليمة والوضعية الصحيحة للورقة يساعد كثيراً على تحسين الخط وتقليل التعب.',
    };
  }

  if (n.includes('طب الأعصاب') || n.includes('الطب النفسي') || n.includes('أعصاب')) {
    return {
      badge: 'توجيه طبي تخصصي',
      badgeSub: 'استشارة طبية نمائية لاستبعاد الاضطرابات العصبية والنفسية',
      description:
        'كشف طبي نمائي متخصص لدراسة العوامل العصبية والنفسية المؤثرة في الانتباه والاستيعاب والسلوك المدرسي.',
      goal: 'التشخيص الطبي النمائي',
      method: 'استشارة طبية متخصصة',
      tool: 'ملف المتابعة الطبية العيادية',
      axesTitle: 'محاور الاستشارة الطبية المتخصصة:',
      axes: [
        'استقصاء التاريخ النمائي والطبي المفصل للتلميذ وملاحظة مؤشرات التفاعل.',
        'إجراء الفحوصات العصبية السريرية اللازمة واختبارات تخطيط النشاط عند الحاجة.',
        'تنسيق بروتوكول علاجي داعم بين الطبيب المعالج ومستشار التوجيه وإدارة المؤسسة.',
      ],
      tip: 'نصيحة إرشادية: التكامل بين المتابعة الطبية والتأطير التربوي بالمؤسسة هو الضمان الأساسي لاستقرار التلميذ دراسياً.',
    };
  }

  if (n.includes('متابعة نفسية') || n.includes('نفسية عيادية') || n.includes('عيادي')) {
    return {
      badge: 'توجيه نفسي عيادي',
      badgeSub: 'جلسات دعم نفسي عيادي للتكفل بالقلق والصدمات',
      description:
        'توفير فضاء آمن للإنصات العلاجي والدعم النفسي لمساعدة التلميذ على تفريغ الضغوط واستعادة توازنه الانفعالي.',
      goal: 'التوازن النفسي والانفعالي',
      method: 'جلسات إنصات ودعم فردية',
      tool: 'سجل المتابعة النفسية السرية',
      axesTitle: 'محاور المتابعة النفسية العيادية:',
      axes: [
        'استكشاف الأسباب العميقة للقلق أو الخوف المدرسي أو الانطواء وتقدير الذات.',
        'اكتساب استراتيجيات التكيف الإيجابي والتعبير السليم عن المشاعر والضغوط.',
        'تعزيز الدافعية الذاتية والمرونة النفسية بالتنسيق المستمر مع المستشار والأسرة.',
      ],
      tip: 'نصيحة إرشادية: الحفاظ على السرية المهنية وبناء رابط الثقة مع التلميذ شرطان أساسيان لتحقيق التحسن النفسي الملموس.',
    };
  }

  if (n.includes('مساعدة اجتماعية') || n.includes('حماية') || n.includes('اجتماعي')) {
    return {
      badge: 'توجيه اجتماعي ورعائي',
      badgeSub: 'التدخل الاجتماعي لدعم الظروف الأسرية والمعيشية',
      description:
        'تقييم الجوانب الاجتماعية والأسرية التي قد تؤثر في استقرار التلميذ وتفعيل آليات التضامن والرعاية المدرسية.',
      goal: 'الحماية والدعم الاجتماعي',
      method: 'تحقيق ودراسة حالة اجتماعية',
      tool: 'استمارة البحث الاجتماعي',
      axesTitle: 'محاور التدخل الاجتماعي والرعائي:',
      axes: [
        'دراسة الظروف الاجتماعية والاقتصادية للأسرة واحتياجات التلميذ الأساسية.',
        'تسهيل استفادة التلميذ من المنح المدرسية، الإطعام، والمستلزمات الدراسية.',
        'التنسيق مع خلايا الرعاية وهيئات حماية الطفولة لتأمين بيئة محفزة وآمنة.',
      ],
      tip: 'نصيحة إرشادية: الاستقرار الأسري والاجتماعي يوفر الأرضية الصلبة التي يحتاجها التلميذ للتركيز في تحصيله الدراسي.',
    };
  }

  if (n.includes('صحي') || n.includes('جسدي') || n.includes('طبي')) {
    return {
      badge: 'توجيه صحي ووقائي',
      badgeSub: 'تقييم المؤشرات الصحية والنمو الجسدي العام',
      description:
        'فحص طبي شامل للتأكد من سلامة الحالة الصحية العامة والنمو البدني ومستويات النشاط والحيوية لدى التلميذ.',
      goal: 'السلامة الصحية والنشاط البدني',
      method: 'فحص سريري لدى طبيب المدرسة',
      tool: 'الدفتر الصحي المدرسي',
      axesTitle: 'محاور الفحص الصحي العام:',
      axes: [
        'تقييم المؤشرات الحيوية والتغذية السليمة وملاحظة مؤشرات الإرهاق المزمن.',
        'الكشف عن الأمراض المزمنة المحتملة (الحساسية، الربو، فقر الدم) وضبط خطة الرعاية.',
        'توجيه الأسرة نحو العادات الصحية والغذائية الداعمة لنشاط التلميذ الذهني.',
      ],
      tip: 'نصيحة إرشادية: صحة الجسد والتغذية المتوازنة ركيزتان أساسيتان للحفاظ على التركيز الذهني طوال اليوم الدراسي.',
    };
  }

  if (n.includes('وقت') || n.includes('25 دقيقة') || n.includes('تقسيم')) {
    return {
      badge: 'توجيه منهجي وبيداغوجي',
      badgeSub: 'إدارة الوقت وتقنية فترات التركيز المتقطعة',
      description:
        'تدريب التلميذ على تقسيم جلسات المراجعة إلى فترات مركزة (25 دقيقة) تليها استراحة قصيرة لتفادي التشتت والإرهاق.',
      goal: 'إدارة الوقت والتركيز',
      method: 'تدريب منهجي وتطبيق عملي',
      tool: 'جدول المراجعة الأسبوعي',
      axesTitle: 'خطوات تطبيق تقنية إدارة الوقت:',
      axes: [
        'تحديد مهمة دراسية واحدة محددة قبل بدء المؤقت الزمني لكل فترة.',
        'الالتزام بالتركيز الكامل مدة 25 دقيقة دون أي مشتتات هاتفية أو جانبية.',
        'أخذ استراحة قصيرة (5 دقائق) لتجديد النشاط الذهني قبل الانتقال للفترة التالية.',
      ],
      tip: 'نصيحة إرشادية: الفترات المركزة القصيرة ترفع الاستيعاب بنسبة كبيرة مقارنة بالساعات الطويلة المتواصلة غير الفعالة.',
    };
  }

  if (n.includes('معامل') || n.includes('منهجية') || n.includes('مواد')) {
    return {
      badge: 'توجيه بيداغوجي استراتيجي',
      badgeSub: 'استراتيجية استثمار المعاملات لرفع المعدل العام',
      description:
        'توجيه مجهود التلميذ بذكاء نحو المواد ذات المعامل المرتفع في شعبته وإتقان منهجية حل التمارين والاختبارات.',
      goal: 'رفع التحصيل والمعدل العام',
      method: 'تحليل الأداء وجلسة توجيه',
      tool: 'شبكة تحليل نتائج القسم',
      axesTitle: 'محاور الخطة المنهجية:',
      axes: [
        'إعطاء أولوية زمنية للمواد ذات المعامل الأكبر في جدول المراجعة المنزلي.',
        'التدريب على منهجية الإجابة الدقيقة وسلالم التنقيط المعتمدة في الامتحانات الرسمية.',
        'معالجة الثغرات المفاهيمية فوراً بالرجوع للأستاذ وحصص الدعم المقررة.',
      ],
      tip: 'نصيحة إرشادية: تحسين نقطة أو نقطتين في المواد ذات المعامل المرتفع يحدث فرقاً حاسماً في المعدل الفصلي العام.',
    };
  }

  // Generic Default Guidance Direction
  return {
    badge: 'توجيه منهجي وبيداغوجي',
    badgeSub: 'معتمد لتعديل عادات العمل والدافعية',
    description:
      'إرشادات بيداغوجية موجهة لبناء عادات مراجعة سليمة وتفادي الإرهاق الذهني ومرافقة التلميذ في تطوير سلوكه الدراسي.',
    goal: 'تحسين المنهجية والدافعية',
    method: 'حوار تفاعلي ومتابعة دورية',
    tool: 'شبكة الملاحظة والمتابعة',
    axesTitle: 'محاور الحوار والتطبيق مع التلميذ:',
    axes: [
      'توضيح الفائدة العملية المباشرة لهذا التوجيه ومناقشة الصعوبات المتوقعة.',
      'الاتفاق مع التلميذ على خطوات تدريجية يمكن تطبيقها يومياً ابتداءً من اليوم.',
      'تضمين هذا التوجيه في بطاقة تنظيم الوقت الأسبوعية للتلميذ ومتابعته في المقابلات القادمة.',
    ],
    tip: 'نصيحة إرشادية: تشجيع التلميذ ومكافأة التزامه يعزز ترسيخ هذه العادات الإيجابية على المدى الطويل.',
  };
};

/**
 * Required Procedure Dynamic Content Generator
 */
interface ProcedureDetails {
  badge: string;
  party: string;
  timing: string;
  registry: string;
  description: string;
  steps: string[];
  notice: string;
}

const getProcedureDetails = (
  name: string,
  _index?: number,
  _diagId?: number,
): ProcedureDetails => {
  const n = name.trim();

  if (n.includes('تقرير المتابعة') || n.includes('نفسية وتربوية')) {
    return {
      badge: 'إجراء توثيقي وتحليلي',
      party: 'مستشار التوجيه والإرشاد',
      timing: 'خلال هذا الأسبوع',
      registry: 'ملف المتابعة الإرشادية',
      description:
        'توثيق شامل لملاحظات المقابلة، مؤشرات السلوك والتفاعل الصفي، ونتائج التقويم المرحلي للحالة التشخيصية.',
      steps: [
        'تفريغ نتائج الملاحظات الميدانية ومحاور الحوار في شبكة التقييم المعتمدة.',
        'تضمين ملاحظات الأساتذة وتقييم الأداء الدراسي لتكوين رؤية تشخيصية متكاملة.',
        'إيداع التقرير في ملف التلميذ ليكون مرجعاً معتمداً في جلسات المتابعة القادمة.',
      ],
      notice:
        'يعد هذا التقرير الوثيقة المرجعية الرسمية لتتبع الأثر التدخلي واتخاذ القرارات التربوية الصائبة لمصلحة التلميذ.',
    };
  }

  if (n.includes('إشعار ولي الأمر') || n.includes('استدعاء') || n.includes('الولي')) {
    return {
      badge: 'إجراء أسري وتواصلي',
      party: 'ولي الأمر وإدارة المؤسسة',
      timing: 'خلال 48 ساعة',
      registry: 'سجل المراسلات الرسمية',
      description:
        'إعلام الولي بالحالة التشخيصية وتحديد موعد لقاء للتشاور وبناء اتفاق تعاون مشترك لمصلحة التلميذ.',
      steps: [
        'صياغة الإشعار أو الاستدعاء الرسمي وتحديد جدول أعمال اللقاء المقترح ومحاوره.',
        'تسليم الإشعار للولي عبر القنوات الإدارية الرسمية وتأكيد الاستلام.',
        'عقد جلسة الحوار مع الولي واستعراض خطة المرافقة التربوية والدعم الأسري المنزلي.',
      ],
      notice:
        'انخراط الأسرة الإيجابي يضاعف من فرص استجابة التلميذ وتجاوزه للصعوبات المرصودة بنجاح وسرعة.',
    };
  }

  if (n.includes('تنسيق مع الأساتذة') || n.includes('جلسة تنسيق') || n.includes('الفريق التربوي')) {
    return {
      badge: 'إجراء تشاوري وتنسيقي',
      party: 'الأساتذة ومستشار التوجيه',
      timing: 'أقرب موعد تنسيقي',
      registry: 'محضر جلسة التنسيق البيداغوجي',
      description:
        'لقاء تشاوري مع أساتذة المواد لتبادل الملاحظات وضبط التكييفات البيداغوجية الملائمة لحالة التلميذ داخل القسم.',
      steps: [
        'عرض الوضعية التشخيصية للتلميذ والصعوبات النوعية التي تم رصدها بموضوعية.',
        'الاتفاق على أساليب التحفيز والتكييف الصفي ومراعاة الفروق الفردية في الحصص.',
        'تحديد آلية لتبادل التغذية الراجعة الأسبوعية بين الأساتذة ومستشار التوجيه.',
      ],
      notice:
        'توحيد الرؤية بين مستشار التوجيه وأساتذة التلميذ يضمن تدخلاً متناغماً ومؤثراً داخل حجرة الدراسة.',
    };
  }

  if (n.includes('مخطط دعم') || n.includes('حصة دعم') || n.includes('دعم فردي')) {
    return {
      badge: 'إجراء بيداغوجي علاجي',
      party: 'أساتذة المواد الأساسية والمستشار',
      timing: 'خلال الأسبوعين القادمين',
      registry: 'مشروع الدعم الفردي (PPA)',
      description:
        'تسطير خطة علاجية فردية مركزة على الكفاءات الأساسية والمفاهيم التي يعاني التلميذ من تعثر تراكمي فيها.',
      steps: [
        'تحديد المواد المستهدفة ونقاط الضعف المنهجية التي تحتاج تدخلاً استدراكياً عاجلاً.',
        'برمجة جلسات استدراكية وتمارين تطبيقية متدرجة مع المتابعة الفردية الدقيقة.',
        'تقييم الأثر الميداني للخطة في نتائج الفروض والاختبارات الدورية اللاحقة.',
      ],
      notice:
        'مخطط الدعم الفردي يركز على سد الفجوات التراكمية تدريجياً لاستعادة الثقة والتحصيل الإيجابي.',
    };
  }

  if (n.includes('مقابلة فردية') || n.includes('جلسة إرشاد')) {
    return {
      badge: 'إجراء إرشادي وتوجيهي',
      party: 'مستشار التوجيه والتلميذ',
      timing: 'جلسة مبرمجة',
      registry: 'سجل المقابلات الفردية',
      description:
        'جلسة استماع وتوجيه مباشرة لتعميق فهم دوافع التلميذ وصياغة أهداف قابلة للتحقيق ترفع من روحه المعنوية.',
      steps: [
        'بناء علاقة ثقة وتشجيع التلميذ على التعبير الحر عن صعوباته ومشاعره دون تردد.',
        'استكشاف نقاط القوة والاهتمامات الشخصية واستثمارها في تحسين الدافعية للتعلم.',
        'الاتفاق على ميثاق عمل أسبوعي والتزامات واضحة للطرفين مع تحديد موعد التقييم.',
      ],
      notice:
        'المقابلة الفردية توفر للتلميذ الدعم النفسي والدافعي الأساسي لتحمل مسؤولية مساره الدراسي.',
    };
  }

  if (n.includes('أستاذ رئيسي') || n.includes('واجبات')) {
    return {
      badge: 'إجراء متابعة ميداني',
      party: 'الأستاذ الرئيسي والمستشار',
      timing: 'بشكل يومي ومستمر',
      registry: 'كراس المتابعة اليومي',
      description:
        'متابعة يومية لإنجاز الواجبات المدرسية والمواظبة والانضباط الصفي بالتعاون المباشر مع الأستاذ الرئيسي.',
      steps: [
        'تزويد التلميذ بكراس خاص بمتابعة الواجبات وتوقيعات الأساتذة في كل حصة.',
        'تفقد منتظم لإنجاز المهام من طرف الأستاذ الرئيسي وتثمين المجهود المنجز.',
        'تشجيع التلميذ على الانضباط وإشعار المستشار بأي تراجع أو تعثر في حينه.',
      ],
      notice:
        'المتابعة اليومية القريبة تشكل سياج حماية يمنع تراكم الواجبات ويعيد للتلميذ إيقاع العمل المنتظم.',
    };
  }

  // Generic Default Procedure
  return {
    badge: 'إجراء تدخلي منسق',
    party: 'مستشار التوجيه والفريق التربوي',
    timing: 'خلال هذا الأسبوع',
    registry: 'ملف المتابعة',
    description:
      'إجراء عملي منسق ومجدول يهدف لمعالجة المعوقات المرصودة وتأطير التلميذ ميدانياً لضمان استمرارية التحصيل.',
    steps: [
      'تحديد الموعد والأطراف المشاركة وتوثيقه في ملف المقابلة الإرشادية.',
      'متابعة مدى استجابة التلميذ وتطبيق التوصيات الميدانية المتفق عليها.',
      'تقييم الأثر المباشر في جلسة المتابعة الدورية القادمة وتعديل الخطة عند الحاجة.',
    ],
    notice:
      'يرتبط هذا الإجراء مباشرة بملف متابعة التلميذ لضمان استمرارية الأثر التربوي وتحقيق الأهداف المحددة.',
  };
};

/**
 * PDF Document Dynamic Content Generator
 */
interface PdfDetails {
  subtitle: string;
  sec1Title: string;
  sec1Desc: string;
  sec2Title: string;
  sec2Desc: string;
  notice: string;
}

const getPdfDetails = (name: string): PdfDetails => {
  const n = name.trim();

  if (n.includes('تنظيم الوقت') || n.includes('إدارة الوقت') || n.includes('مراجعة')) {
    return {
      subtitle: 'جدول أسبوعي قابل للطباعة لتنظيم ساعات المراجعة المنزلية وتوزيع المهام',
      sec1Title: '1. جدول توزيع ساعات المذاكرة الأسبوعية',
      sec1Desc: 'توزيع حصص المواد العلمية والأدبية بحسب المعاملات وفترات الاستيعاب الذهني القصوى.',
      sec2Title: '2. فترات الراحة والأنشطة الإثرائية',
      sec2Desc: 'برمجة فترات راحة منتظمة وتقنيات تجديد الطاقة والنوم الكافي لتفادي الإرهاق.',
      notice: 'يمكن طباعة هذه البطاقة وتسليمها للتلميذ لتعليقها في ركن المذاكرة بالمنزل.',
    };
  }

  if (n.includes('استرخاء') || n.includes('تنفس')) {
    return {
      subtitle: 'دليل مصور لتمارين التنفس الموجه والاسترخاء لتخفيف التوتر وقلق الامتحان',
      sec1Title: '1. بروتوكول تمرين التنفس البطني العميق (4-7-8)',
      sec1Desc: 'خطوات عملية للتحكم في نبضات القلب وتهدئة الجهاز العصبي عند الشعور بالقلق والضغط.',
      sec2Title: '2. إرشادات الاسترخاء العضلي التدريجي',
      sec2Desc: 'تمارين لتخفيف الشد العضلي في الكتفين والرقبة واليدين قبل وخلال أداء الاختبارات.',
      notice: 'يستحسن تدريب التلميذ على تطبيق هذه التمارين عملياً داخل المقابلة الإرشادية أولاً.',
    };
  }

  if (n.includes('قراءة') || n.includes('استراتيجيات القراءة')) {
    return {
      subtitle: 'بطاقة إجرائية لتقنيات القراءة الفعالة والتلخيص الذهني وتثبيت المفاهيم',
      sec1Title: '1. مراحل ما قبل وأثناء القراءة التحليلية (SQ3R)',
      sec1Desc: 'استكشاف العناوين الرئيسية، طرح التساؤلات، وتحديد المفاتيح المعجمية للنص بدقة.',
      sec2Title: '2. تقنيات التلخيص واستخراج الأفكار الأساسية',
      sec2Desc: 'استخدام الخرائط الذهنية والمخططات الهيكلية لتثبيت المعلومات المعقدة وتبسيطها.',
      notice: 'وثيقة تدريبية مفيدة لمرافقة التلميذ في تحسين الاستيعاب القرائي في المواد النصية.',
    };
  }

  if (n.includes('سلوك') || n.includes('متابعة ذاتية')) {
    return {
      subtitle: 'شبكة المتابعة الذاتية اليومية للسلوك الصفي والتعزيز الإيجابي',
      sec1Title: '1. المؤشرات السلوكية المستهدفة بالتحسين',
      sec1Desc: 'تحديد 3 سلوكيات إيجابية واضحة يلتزم التلميذ بتطبيقها يومياً داخل القسم وخارجه.',
      sec2Title: '2. شبكة التقييم والتعزيز الذاتي اليومي',
      sec2Desc: 'جدول أسبوعي لتقييم الذات بمشاركة الأساتذة والولي مع نظام مكافآت معنوي محفز.',
      notice: 'تسلم هذه الورقة للتلميذ لمتابعته ذاتياً وتناقش نتائجه في المقابلة الإرشادية القادمة.',
    };
  }

  if (n.includes('دليل المقابلة') || n.includes('دليل المستشار') || n.includes('تشخيصية')) {
    return {
      subtitle: 'مرجع منهجي للمستشار يتضمن محاور الحوار التشخيصي ومؤشرات القياس',
      sec1Title: '1. محاور الحوار والأسئلة التشخيصية الاستكشافية',
      sec1Desc: 'شبكة أسئلة مفتوحة موجهة لاستكشاف المعوقات والتمثلات النفسية والدافعية للتلميذ.',
      sec2Title: '2. صياغة خطة العمل ومؤشرات الإنجاز المرحلية',
      sec2Desc: 'تحديد مخرجات المقابلة، الأهداف المرحلية، والمواعيد التقييمية القادمة ومتابعتها.',
      notice: 'مرجع منهجي خاص بمستشار التوجيه يحفظ ضمن وثائق العمل الإرشادي المعتمد.',
    };
  }

  if (n.includes('شبكة ملاحظة') || n.includes('ملاحظة داخل القسم')) {
    return {
      subtitle: 'أداة ملاحظة صفية معيارية لرصد مؤشرات الانتباه والمشاركة داخل القسم',
      sec1Title: '1. بنود رصد الانتباه والمشاركة الصفية',
      sec1Desc: 'معايير لتقييم وتيرة الانتباه، الاستجابة لتعليمات الأستاذ، والتفاعل مع الزملاء.',
      sec2Title: '2. مقياس التكرار والشدة والملاحظات الظرفية',
      sec2Desc: 'تسجيل المواقف التي يظهر فيها التشتت أو السلوك غير المرغوب وتوثيقها بموضوعية.',
      notice: 'تستعمل هذه الشبكة بالتعاون مع أساتذة القسم لتحديد بيئة ظهور الصعوبات بدقة.',
    };
  }

  if (n.includes('صعوبات التعلم') || n.includes('استبيان')) {
    return {
      subtitle: 'استبيان تشخيصي مسحي لتحديد مؤشرات صعوبات التعلم الأكاديمية والنمائية',
      sec1Title: '1. مؤشرات صعوبات القراءة والكتابة والحساب',
      sec1Desc: 'فحص علامات الخلط البصري أو السمعي، بطء القراءة، والتعثر في فهم المنطوق الرياضي.',
      sec2Title: '2. تحليل وتيرة الفهم والذاكرة العاملة',
      sec2Desc: 'رصد قدرة التلميذ على الاحتفاظ بالتعليمات المركبة وإعادة إنتاجها كتابياً دون نسيان.',
      notice: 'أداة مسحية أولية تفيد في توجيه التلميذ نحو التكفل الأرطفوني أو الطبي الملائم.',
    };
  }

  // Generic Default PDF Document
  return {
    subtitle: 'وثيقة مرجعية قابلة للمعاينة والطباعة والاعتماد في المتابعة الإرشادية',
    sec1Title: '1. المحور التشخيصي والتقويمي',
    sec1Desc: 'استعراض المؤشرات والملاحظات التشخيصية المعتمدة للحالة والبيانات الأساسية.',
    sec2Title: '2. خطة العمل والتطبيقات العملية',
    sec2Desc: 'الخطوات الإجرائية الموصى بها لضمان تقدم التلميذ وتحقيق الأهداف التربوية.',
    notice: 'يمكن طباعة هذه البطاقة وتسليمها للتلميذ أو إيداعها في ملف المتابعة الإرشادية.',
  };
};

/**
 * Interactive Web Tool Dynamic Content Generator
 */
interface WebToolDetails {
  subtitle: string;
  field: string;
  fieldVal: string;
  status: string;
  saving: string;
}

const getWebToolDetails = (name: string): WebToolDetails => {
  const n = name.trim();

  if (n.includes('تعلمية') || n.includes('ديداكتيك') || n.includes('مادة')) {
    return {
      subtitle: 'منصة بيداغوجية تفاعلية لتحليل المكتسبات المعرفية واستيعاب المفاهيم الأساسية للمادة',
      field: 'المحتوى البيداغوجي',
      fieldVal: 'استيعاب المفاهيم الأساسية',
      status: 'جاهزة للتشغيل',
      saving: 'تلقائي بالملف',
    };
  }

  if (n.includes('تحليل') || n.includes('نتائج') || n.includes('معدل')) {
    return {
      subtitle: 'عرض تحليلي تفاعلي لمعدلات القسم ومقارنة أداء التلميذ في المواد الأساسية',
      field: 'المجال التحليلي',
      fieldVal: 'مقارنة أداء المواد الأساسية',
      status: 'محدث بالبيانات',
      saving: 'ربط فوري بالمنظومة',
    };
  }

  if (n.includes('أسلوب') || n.includes('تعلم') || n.includes('استبيان')) {
    return {
      subtitle: 'استبيان تفاعلي سريع يساعد التلميذ على اكتشاف نمط تعلمه المفضل (بصري، سمعي، حركي)',
      field: 'نوع الاستبيان',
      fieldVal: 'أنماط التعلم الحركي/البصري',
      status: 'جاهز للتطبيق',
      saving: 'حفظ النمط بالملف',
    };
  }

  if (n.includes('ميول') || n.includes('توجيه') || n.includes('مهني')) {
    return {
      subtitle: 'روائز تفاعلية لاستكشاف الميول الدراسية والمهنية للتلميذ وتحديد الشعب الأنسب',
      field: 'المجال التوجيهي',
      fieldVal: 'المسارات والآفاق الدراسية',
      status: 'نشط وتفاعلي',
      saving: 'حفظ بالبطاقة الفردية',
    };
  }

  return {
    subtitle: 'رابط ومورد تفاعلي معتمد في الجلسة الإرشادية ومربوط بمنظومة أورتاشاد',
    field: 'حالة الأداة',
    fieldVal: 'جاهزة للتشغيل',
    status: 'نشط وتفاعلي',
    saving: 'تلقائي بالملف',
  };
};

export function ResourcePreviewModal({
  open,
  onOpenChange,
  resource,
  interview,
}: ResourcePreviewModalProps) {
  if (!resource) return null;

  const isPdf = isPdfResource(resource.fileType, resource.url);
  const classCodeFormatted =
    (interview.student?.classCode
      ? formatClassCodeAr(interview.student.classCode)
      : null) || '2AS-LP1';

  const handleOpenUrl = () => {
    if (resource.url) {
      window.open(resource.url, '_blank', 'noopener,noreferrer');
    }
  };

  // Specific content calculations based on resource category and name (prioritize DB fields)
  const rawDirDetails =
    resource.category === 'direction'
      ? getDirectionDetails(resource.nameAr)
      : null;
  const dirDetails = rawDirDetails
    ? {
        badge: resource.badge || rawDirDetails.badge,
        badgeSub: resource.badgeSub || rawDirDetails.badgeSub,
        description: resource.description || rawDirDetails.description,
        goal: resource.goal || rawDirDetails.goal,
        method: resource.method || rawDirDetails.method,
        tool: resource.tool || rawDirDetails.tool,
        axesTitle: resource.axesTitle || rawDirDetails.axesTitle,
        axes:
          resource.axes && resource.axes.length > 0
            ? resource.axes
            : rawDirDetails.axes,
        tip: resource.tip || rawDirDetails.tip,
      }
    : null;

  const rawProcDetails =
    resource.category === 'procedure'
      ? getProcedureDetails(
          resource.nameAr,
          resource.index,
          interview.diagnosisSnapshot?.id,
        )
      : null;
  const procDetails = rawProcDetails
    ? {
        badge: resource.badge || rawProcDetails.badge,
        description: resource.description || rawProcDetails.description,
        party: resource.party || rawProcDetails.party,
        timing: resource.timing || rawProcDetails.timing,
        registry: resource.registry || rawProcDetails.registry,
        steps:
          resource.steps && resource.steps.length > 0
            ? resource.steps
            : rawProcDetails.steps,
        notice: resource.notice || rawProcDetails.notice,
      }
    : null;

  const rawPdfDetails = isPdf ? getPdfDetails(resource.nameAr) : null;
  const pdfDetails = rawPdfDetails
    ? {
        subtitle: resource.description || rawPdfDetails.subtitle,
        sec1Title: resource.sec1Title || rawPdfDetails.sec1Title,
        sec1Desc: resource.sec1Desc || rawPdfDetails.sec1Desc,
        sec2Title: resource.sec2Title || rawPdfDetails.sec2Title,
        sec2Desc: resource.sec2Desc || rawPdfDetails.sec2Desc,
        notice: resource.notice || rawPdfDetails.notice,
      }
    : null;

  const rawWebDetails =
    !isPdf && resource.category !== 'procedure' && resource.category !== 'direction'
      ? getWebToolDetails(resource.nameAr)
      : null;
  const webDetails = rawWebDetails
    ? {
        ...rawWebDetails,
        subtitle: resource.description || rawWebDetails.subtitle,
      }
    : null;

  // Header display subtitle
  const headerSubtitle =
    resource.category === 'procedure'
      ? procDetails?.description || 'بروتوكول التدخل والمتابعة الميدانية'
      : resource.category === 'direction'
      ? dirDetails?.description || 'إرشادات بيداغوجية ونفسية موجهة للتلميذ'
      : isPdf
      ? pdfDetails?.subtitle || 'وثيقة مرجعية قابلة للمعاينة والطباعة'
      : cleanDisplayUrl(resource.url);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-6 rounded-3xl text-start" dir="rtl">
        {/* Header */}
        <div className="flex items-start gap-3 pb-4">
          <div
            className={`size-10 rounded-2xl flex items-center justify-center shrink-0 border ${
              resource.category === 'procedure'
                ? 'bg-amber-50 border-amber-200 text-amber-600'
                : resource.category === 'direction'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                : isPdf
                ? 'bg-rose-50 border-rose-100 text-rose-500'
                : 'bg-blue-50 border-blue-100 text-blue-500'
            }`}
          >
            {resource.category === 'procedure' ? (
              <ClipboardList className="size-5" />
            ) : resource.category === 'direction' ? (
              <Compass className="size-5" />
            ) : isPdf ? (
              <FileText className="size-5" />
            ) : (
              <Globe className="size-5" />
            )}
          </div>

          <div className="space-y-1 min-w-0 flex-1 pe-6">
            <div className="flex items-center gap-2 flex-wrap">
              <DialogTitle className="text-sm md:text-base font-bold text-slate-900 truncate">
                {resource.nameAr}
              </DialogTitle>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                  resource.category === 'procedure'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : resource.category === 'direction'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : isPdf
                    ? 'bg-rose-50 text-rose-700 border-rose-200 font-mono'
                    : 'bg-blue-50 text-blue-700 border-blue-200'
                }`}
              >
                {resource.category === 'procedure'
                  ? 'إجراء تنفيذي مطلوب'
                  : resource.category === 'direction'
                  ? 'توجيه إرشادي معتمد'
                  : isPdf
                  ? resource.url?.includes('counselor')
                    ? 'PDF • 860 KB'
                    : 'PDF • 420 KB'
                  : resource.fileType || 'صفحة تفاعلية'}
              </span>
            </div>

            <p
              className="text-xs text-slate-400 font-mono block truncate"
              dir={resource.url && !resource.category ? 'ltr' : 'rtl'}
            >
              {headerSubtitle}
            </p>
          </div>
        </div>

        {/* Modal Body: Switch by Category */}
        {resource.category === 'procedure' && procDetails ? (
          /* PROCEDURE DETAIL VIEW */
          <div className="rounded-2xl border border-amber-200/90 bg-white p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between pb-3 border-b border-amber-100">
              <div className="flex items-center gap-2">
                <div className="size-7 rounded-full bg-amber-500 text-white flex items-center justify-center shrink-0 font-bold text-xs">
                  {resource.index || 1}
                </div>
                <div>
                  <h6 className="text-[11px] font-bold text-slate-800">
                    {procDetails.badge}
                  </h6>
                  <p className="text-[9px] text-slate-400">
                    مرتبط بالحالة التشخيصية #{interview.diagnosisSnapshot?.id ?? '—'}
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                متابعة دورية
              </span>
            </div>

            <div className="py-1 space-y-1">
              <h4 className="text-sm font-bold text-slate-900">
                {resource.nameAr}
              </h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                {procDetails.description}
              </p>
            </div>

            {/* 3 Stats Badges in a Row */}
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="bg-amber-50/70 border border-amber-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  الأطراف المعنية
                </span>
                <span className="text-xs font-bold text-amber-900 block truncate">
                  {procDetails.party}
                </span>
              </div>
              <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  التوقيت المقترح
                </span>
                <span className="text-xs font-bold text-blue-800 block truncate">
                  {procDetails.timing}
                </span>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  سجل التوثيق
                </span>
                <span className="text-xs font-bold text-slate-700 block truncate">
                  {procDetails.registry}
                </span>
              </div>
            </div>

            {/* Implementation Steps Box */}
            <div className="border border-slate-100 rounded-xl p-3.5 bg-slate-50/60 space-y-2">
              <span className="text-[11px] font-bold text-slate-800 block">
                خطوات ومراحل تنفيذ الإجراء:
              </span>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {procDetails.steps.map((st, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="size-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{st}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Notice Callout */}
            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-[11px] font-medium text-amber-800">
              <AlertCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{procDetails.notice}</span>
            </div>
          </div>
        ) : resource.category === 'direction' && dirDetails ? (
          /* GUIDANCE DIRECTION DETAIL VIEW */
          <div className="rounded-2xl border border-emerald-200/90 bg-white p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between pb-3 border-b border-emerald-100">
              <div className="flex items-center gap-2">
                <div className="size-7 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Check className="size-4 stroke-[2.5]" />
                </div>
                <div>
                  <h6 className="text-[11px] font-bold text-slate-800">
                    {dirDetails.badge}
                  </h6>
                  <p className="text-[9px] text-slate-400">
                    {dirDetails.badgeSub}
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                توجيه نشط
              </span>
            </div>

            <div className="py-1 space-y-1">
              <h4 className="text-sm font-bold text-slate-900">
                {resource.nameAr}
              </h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                {dirDetails.description}
              </p>
            </div>

            {/* 3 Stats Badges in a Row */}
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  الهدف الأساسي
                </span>
                <span className="text-xs font-bold text-emerald-900 block truncate">
                  {dirDetails.goal}
                </span>
              </div>
              <div className="bg-purple-50/70 border border-purple-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  أسلوب التقديم / الفحص
                </span>
                <span className="text-xs font-bold text-purple-800 block truncate">
                  {dirDetails.method}
                </span>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  أداة المتابعة / التوثيق
                </span>
                <span className="text-xs font-bold text-slate-700 block truncate">
                  {dirDetails.tool}
                </span>
              </div>
            </div>

            {/* Dialogue & Application Box */}
            <div className="border border-slate-100 rounded-xl p-3.5 bg-slate-50/60 space-y-2">
              <span className="text-[11px] font-bold text-slate-800 block">
                {dirDetails.axesTitle}
              </span>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {dirDetails.axes.map((ax, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{ax}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Notice Callout */}
            <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-[11px] font-medium text-emerald-800">
              <Sparkles className="size-4 text-emerald-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{dirDetails.tip}</span>
            </div>
          </div>
        ) : isPdf && pdfDetails ? (
          /* PDF DOCUMENT VIEW */
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-4 shadow-2xs">
            {/* Top document bar */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="size-7 rounded-full bg-[#1E435A] text-white flex items-center justify-center shrink-0">
                  <GraduationCap className="size-4" />
                </div>
                <div>
                  <h6 className="text-[11px] font-bold text-slate-800">
                    أورتاشاد – مستند إرشادي رسمي
                  </h6>
                  <p className="text-[9px] text-slate-400">
                    الموسم الدراسي 2026/2027 • المقابلة{' '}
                    {interview.formattedNumber || '003'}
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                صفحة 1 من 2
              </span>
            </div>

            {/* Document Title & Subtitle */}
            <div className="text-center py-2 space-y-1">
              <h4 className="text-sm font-bold text-slate-900">
                {resource.nameAr}
              </h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                {pdfDetails.subtitle}
              </p>
            </div>

            {/* Document Section Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-1">
              <div className="border border-slate-100 rounded-xl p-3.5 bg-slate-50/50 space-y-2">
                <span className="text-[11px] font-bold text-slate-800 block">
                  {pdfDetails.sec1Title}
                </span>
                <p className="text-[10px] text-slate-600 leading-relaxed">
                  {pdfDetails.sec1Desc}
                </p>
                <div className="space-y-1.5 pt-1">
                  <div className="h-1.5 bg-slate-200 rounded w-4/5" />
                  <div className="h-1.5 bg-slate-200 rounded w-1/2" />
                </div>
              </div>
              <div className="border border-slate-100 rounded-xl p-3.5 bg-slate-50/50 space-y-2">
                <span className="text-[11px] font-bold text-slate-800 block">
                  {pdfDetails.sec2Title}
                </span>
                <p className="text-[10px] text-slate-600 leading-relaxed">
                  {pdfDetails.sec2Desc}
                </p>
                <div className="space-y-1.5 pt-1">
                  <div className="h-1.5 bg-slate-200 rounded w-5/6" />
                  <div className="h-1.5 bg-slate-200 rounded w-2/3" />
                </div>
              </div>
            </div>

            {/* Notice Callout */}
            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-[11px] font-medium text-amber-800">
              <AlertCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{pdfDetails.notice}</span>
            </div>
          </div>
        ) : (
          /* INTERACTIVE WEB TOOL VIEW */
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-4 shadow-2xs">
            {/* Top Browser Bar */}
            <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-xl">
              <div className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-slate-300" />
                <span className="size-2 rounded-full bg-slate-300" />
                <span className="size-2 rounded-full bg-slate-300" />
              </div>
              <span
                className="text-xs font-mono text-slate-600 bg-white border border-slate-200 px-4 py-1 rounded-lg max-w-[280px] truncate"
                dir="ltr"
              >
                {cleanDisplayUrl(resource.url)}
              </span>
              <span className="text-[10px] font-bold text-blue-600">
                مباشر
              </span>
            </div>

            {/* Tool Title & Subtitle */}
            <div className="text-center py-2 space-y-1">
              <h4 className="text-sm font-bold text-slate-900">
                {resource.nameAr}
              </h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                {webDetails?.subtitle || 'مورد تفاعلي معتمد في الجلسة الإرشادية'}
              </p>
            </div>

            {/* 3 Stats Badges in a Row */}
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  القسم المستهدف
                </span>
                <span className="text-xs font-bold text-blue-900 block font-mono">
                  {classCodeFormatted}
                </span>
              </div>
              <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block truncate">
                  {webDetails?.field || 'حالة الأداة'}
                </span>
                <span className="text-xs font-bold text-emerald-700 block truncate">
                  {webDetails?.fieldVal || 'جاهزة للتشغيل'}
                </span>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-center space-y-1">
                <span className="text-[10px] text-slate-500 block">
                  حفظ النتائج
                </span>
                <span className="text-xs font-bold text-slate-700 block truncate">
                  {webDetails?.saving || 'تلقائي بالملف'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-2">
          <span className="text-[11px] font-medium text-slate-400">
            {resource.category === 'procedure'
              ? 'إجراء تنفيذي معتمد ضمن البروتوكول الإرشادي'
              : resource.category === 'direction'
              ? 'توجيه بيداغوجي ونفسي معتمد في منصة أورتاشاد'
              : isPdf
              ? 'وثيقة PDF جاهزة للمعاينة والطباعة والتحميل'
              : 'صفحة داخلية تفاعلية مرتبطة بمنصة أورتاشاد'}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              إغلاق
            </button>
            {resource.category !== 'procedure' && resource.category !== 'direction' && (
              <button
                type="button"
                onClick={handleOpenUrl}
                className="px-4 py-2 rounded-xl bg-[#1E435A] hover:bg-[#163345] text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <ExternalLink className="size-3.5" />
                <span>{isPdf ? 'فتح / تحميل الملف' : 'الانتقال إلى الصفحة'}</span>
              </button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export type AuditTone = 'emerald' | 'rose' | 'amber' | 'blue' | 'slate';

export interface ActionPresentation {
  labelAr: string;
  tone: AuditTone;
}

const ACTION_LABELS: Record<string, ActionPresentation> = {
  // Auth & Security
  AUTH_LOGIN_FAILED: { labelAr: 'فشل تسجيل الدخول', tone: 'rose' },
  AUTH_REFRESH_REUSE_DETECTED: { labelAr: 'اشتباه إعادة استخدام رمز الجلسة', tone: 'rose' },
  AUTH_TOKENS_REVOKED: { labelAr: 'إلغاء جميع جلسات المستخدم', tone: 'amber' },
  PASSWORD_RESET_REQUESTED: { labelAr: 'طلب إعادة تعيين كلمة المرور', tone: 'amber' },
  PASSWORD_RESET_CODE_INVALID: { labelAr: 'إدخال رمز تحقق غير صالح', tone: 'rose' },
  PASSWORD_RESET_COMPLETED: { labelAr: 'إتمام إعادة تعيين كلمة المرور', tone: 'emerald' },
  SIGNUP_REGISTERED: { labelAr: 'تسجيل حساب جديد', tone: 'blue' },
  ATTESTATION_ATTACHED: { labelAr: 'إرفاق شهادة العمل', tone: 'blue' },
  ATTESTATION_ACCESSED: { labelAr: 'معاينة شهادة عمل مستشار', tone: 'amber' },

  // Members & Subscriptions
  MEMBER_ACTIVATED: { labelAr: 'تفعيل حساب مستشار', tone: 'emerald' },
  MEMBER_REJECTED: { labelAr: 'رفض طلب تسجيل', tone: 'rose' },
  MEMBER_SUSPENDED: { labelAr: 'تعليق حساب مستشار', tone: 'rose' },
  MEMBER_REINSTATED: { labelAr: 'إعادة تفعيل حساب مستشار', tone: 'emerald' },
  MEMBER_PAST_YEAR_EDIT_ENABLED: { labelAr: 'منح صلاحية تعديل السنوات السابقة', tone: 'amber' },
  MEMBER_PAST_YEAR_EDIT_DISABLED: { labelAr: 'سحب صلاحية تعديل السنوات السابقة', tone: 'slate' },
  SUBSCRIPTION_GRANTED: { labelAr: 'منح اشتراك للمستشار', tone: 'emerald' },

  // School Years & Grades
  SCHOOL_YEAR_CREATED: { labelAr: 'إنشاء سنة دراسية', tone: 'emerald' },
  SCHOOL_YEAR_UPDATED: { labelAr: 'تحديث سنة دراسية', tone: 'blue' },
  SCHOOL_YEAR_PUBLISHED: { labelAr: 'نشر سنة دراسية', tone: 'emerald' },
  TERM_LOCKED: { labelAr: 'قفل فصل دراسي', tone: 'emerald' },
  TERM_UNLOCKED: { labelAr: 'فتح قفل فصل دراسي', tone: 'amber' },

  // Students, Classes, Interviews & Retention
  STUDENT_REMOVED: { labelAr: 'شطب تلميذ', tone: 'amber' },
  STUDENT_RESTORED: { labelAr: 'استرجاع تلميذ', tone: 'emerald' },
  CLASS_ARCHIVED: { labelAr: 'أرشفة قسم', tone: 'amber' },
  INTERVIEW_REOPENED: { labelAr: 'إعادة فتح مقابلة', tone: 'amber' },
  INTERVIEW_CANCELLED: { labelAr: 'إلغاء مقابلة', tone: 'rose' },
  SENSITIVE_DATA_PURGED: { labelAr: 'تطهير البيانات الحساسة المنتهية', tone: 'amber' },
  ALIAS_PROMOTED: { labelAr: 'ترقية تسمية مادة', tone: 'blue' },

  // Diagnoses & Diagnosis Resources
  DIAGNOSIS_CREATED: { labelAr: 'إنشاء تشخيص', tone: 'emerald' },
  DIAGNOSIS_UPDATED: { labelAr: 'تحديث تشخيص', tone: 'blue' },
  DIAGNOSIS_ARCHIVED: { labelAr: 'أرشفة تشخيص', tone: 'rose' },
  DIAGNOSIS_SUPPORT_ACCEPTED: { labelAr: 'قبول مورد دعم مقترح', tone: 'emerald' },
  DIAGNOSIS_SUPPORT_DECLINED: { labelAr: 'رفض مورد دعم مقترح', tone: 'rose' },
  DIAGNOSIS_RESOURCES_UPDATED: { labelAr: 'تحديث موارد تشخيص', tone: 'blue' },
  SUPPORT_STUDENT_CREATED: { labelAr: 'إضافة دعم للتلميذ', tone: 'emerald' },
  SUPPORT_STUDENT_PUBLISHED: { labelAr: 'نشر دعم للتلميذ', tone: 'emerald' },
  SUPPORT_STUDENT_UNPUBLISHED: { labelAr: 'إلغاء نشر دعم للتلميذ', tone: 'amber' },
  SUPPORT_STUDENT_UPDATED: { labelAr: 'تحديث دعم للتلميذ', tone: 'blue' },
  SUPPORT_STUDENT_ARCHIVED: { labelAr: 'أرشفة دعم للتلميذ', tone: 'rose' },
  SUPPORT_COUNSELOR_CREATED: { labelAr: 'إضافة دعم للمستشار', tone: 'emerald' },
  SUPPORT_COUNSELOR_PUBLISHED: { labelAr: 'نشر دعم للمستشار', tone: 'emerald' },
  SUPPORT_COUNSELOR_UNPUBLISHED: { labelAr: 'إلغاء نشر دعم للمستشار', tone: 'amber' },
  SUPPORT_COUNSELOR_UPDATED: { labelAr: 'تحديث دعم للمستشار', tone: 'blue' },
  SUPPORT_COUNSELOR_ARCHIVED: { labelAr: 'أرشفة دعم للمستشار', tone: 'rose' },
  REQUIRED_PROCEDURE_CREATED: { labelAr: 'إضافة إجراء مطلوب', tone: 'emerald' },
  REQUIRED_PROCEDURE_UPDATED: { labelAr: 'تحديث إجراء مطلوب', tone: 'blue' },
  REQUIRED_PROCEDURE_ARCHIVED: { labelAr: 'أرشفة إجراء مطلوب', tone: 'rose' },
  DIRECTION_SHED_CREATED: { labelAr: 'إضافة محور توجيه', tone: 'emerald' },
  DIRECTION_SHED_UPDATED: { labelAr: 'تحديث محور توجيه', tone: 'blue' },
  DIRECTION_SHED_ARCHIVED: { labelAr: 'أرشفة محور توجيه', tone: 'rose' },

  // Reference Cards & Lookups
  REFERENCE_CARD_CREATED: { labelAr: 'إنشاء بطاقة مرجعية', tone: 'emerald' },
  REFERENCE_CARD_UPDATED: { labelAr: 'تحديث بطاقة مرجعية', tone: 'blue' },
  REFERENCE_CARD_LINKS_UPDATED: { labelAr: 'تحديث روابط بطاقة مرجعية', tone: 'blue' },
  REFERENCE_CARD_PUBLISHED: { labelAr: 'نشر بطاقة مرجعية', tone: 'emerald' },
  REFERENCE_CARD_ARCHIVED: { labelAr: 'أرشفة بطاقة مرجعية', tone: 'rose' },
  TC_CATEGORY_CREATED: { labelAr: 'إضافة تصنيف بطاقة', tone: 'emerald' },
  TC_CATEGORY_UPDATED: { labelAr: 'تحديث تصنيف بطاقة', tone: 'blue' },
  TC_CATEGORY_ARCHIVED: { labelAr: 'أرشفة تصنيف بطاقة', tone: 'rose' },
  AUDIENCE_CREATED: { labelAr: 'إضافة فئة مستهدفة', tone: 'emerald' },
  AUDIENCE_UPDATED: { labelAr: 'تحديث فئة مستهدفة', tone: 'blue' },
  AUDIENCE_ARCHIVED: { labelAr: 'أرشفة فئة مستهدفة', tone: 'rose' },
  GENERAL_OBJECTIVE_CREATED: { labelAr: 'إضافة هدف عام', tone: 'emerald' },
  GENERAL_OBJECTIVE_UPDATED: { labelAr: 'تحديث هدف عام', tone: 'blue' },
  GENERAL_OBJECTIVE_ARCHIVED: { labelAr: 'أرشفة هدف عام', tone: 'rose' },
  SUB_OBJECTIVE_CREATED: { labelAr: 'إضافة هدف فرعي', tone: 'emerald' },
  SUB_OBJECTIVE_UPDATED: { labelAr: 'تحديث هدف فرعي', tone: 'blue' },
  SUB_OBJECTIVE_ARCHIVED: { labelAr: 'أرشفة هدف فرعي', tone: 'rose' },
  HUMAN_TOOL_CREATED: { labelAr: 'إضافة وسيلة بشرية', tone: 'emerald' },
  HUMAN_TOOL_UPDATED: { labelAr: 'تحديث وسيلة بشرية', tone: 'blue' },
  HUMAN_TOOL_ARCHIVED: { labelAr: 'أرشفة وسيلة بشرية', tone: 'rose' },
  OFFICIAL_TEXT_CATEGORY_CREATED: { labelAr: 'إضافة تصنيف نص رسمي', tone: 'emerald' },
  OFFICIAL_TEXT_CATEGORY_UPDATED: { labelAr: 'تحديث تصنيف نص رسمي', tone: 'blue' },
  OFFICIAL_TEXT_CATEGORY_ARCHIVED: { labelAr: 'أرشفة تصنيف نص رسمي', tone: 'rose' },
  OFFICIAL_TEXT_CREATED: { labelAr: 'إضافة نص رسمي', tone: 'emerald' },
  OFFICIAL_TEXT_UPDATED: { labelAr: 'تحديث نص رسمي', tone: 'blue' },
  OFFICIAL_TEXT_ARCHIVED: { labelAr: 'أرشفة نص رسمي', tone: 'rose' },

  // Analysis Rules & Help
  ANALYSIS_RULE_CREATED: { labelAr: 'إنشاء قاعدة تحليل', tone: 'emerald' },
  ANALYSIS_RULE_UPDATED: { labelAr: 'تحديث قاعدة تحليل', tone: 'blue' },
  ANALYSIS_RULE_ARCHIVED: { labelAr: 'أرشفة قاعدة تحليل', tone: 'rose' },
  HELP_ARTICLE_CREATED: { labelAr: 'إنشاء مقال مساعدة', tone: 'emerald' },
  HELP_ARTICLE_UPDATED: { labelAr: 'تحديث مقال مساعدة', tone: 'blue' },
  HELP_ARTICLE_DELETED: { labelAr: 'حذف مقال مساعدة', tone: 'rose' },
};

const TARGET_TYPE_LABELS: Record<string, string> = {
  user: 'مستخدم',
  adviser: 'مستشار',
  student: 'تلميذ',
  class: 'قسم',
  interview: 'مقابلة',
  file: 'ملف',
  diagnosis: 'تشخيص',
  help_article: 'مقال مساعدة',
  reference_card: 'بطاقة مرجعية',
  support_student: 'دعم التلميذ',
  support_counselor: 'دعم المستشار',
  required_procedure: 'إجراء مطلوب',
  direction_shed: 'محور توجيه',
  tc_category: 'تصنيف بطاقة',
  audience: 'فئة مستهدفة',
  general_objective: 'هدف عام',
  sub_objective: 'هدف فرعي',
  human_tool: 'وسيلة بشرية',
  official_text_category: 'تصنيف نص رسمي',
  official_text: 'نص رسمي',
  school_year: 'سنة دراسية',
  term_lock: 'قفل فصل',
  subject_alias: 'تسمية مادة',
  analysis_rule: 'قاعدة تحليل',
  subscription: 'اشتراك',
};

export const TONE_BADGE_CLASSES: Record<AuditTone, string> = {
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rose: 'bg-rose-50 text-rose-800 border-rose-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  blue: 'bg-blue-50 text-blue-800 border-blue-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

export function describeAuditAction(action: string): ActionPresentation {
  const known = ACTION_LABELS[action];
  if (known) return known;

  if (action.endsWith('_CREATED') || action.endsWith('_PUBLISHED')) {
    return { labelAr: action, tone: 'emerald' };
  }
  if (action.endsWith('_ARCHIVED') || action.endsWith('_DELETED') || action.includes('FAILED')) {
    return { labelAr: action, tone: 'rose' };
  }
  if (action.endsWith('_UPDATED') || action.endsWith('_UNPUBLISHED')) {
    return { labelAr: action, tone: 'blue' };
  }
  return { labelAr: action, tone: 'slate' };
}

export function describeTargetType(targetType: string): string {
  return TARGET_TYPE_LABELS[targetType] ?? targetType;
}

export function parseAuditMeta(meta: string | null): Record<string, unknown> | null {
  if (!meta) return null;
  try {
    const parsed: unknown = JSON.parse(meta);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export function formatAuditTimestamp(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString('ar-DZ'),
    time: d.toLocaleTimeString('ar-DZ', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  };
}

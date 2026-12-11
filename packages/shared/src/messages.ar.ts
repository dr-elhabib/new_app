import { ErrorCode } from './errors';

/**
 * Arabic messages for each error code. The web app looks a code up here to show
 * the user a clear sentence. Keep these short and field-agnostic; screens add
 * the field name when they show the message.
 */
export const errorMessagesAr: Record<ErrorCode, string> = {
  [ErrorCode.UNKNOWN]: 'حدث خطأ غير متوقع. حاول مرة أخرى.',
  [ErrorCode.VALIDATION]: 'تحقق من البيانات المدخلة.',
  [ErrorCode.NOT_FOUND]: 'العنصر المطلوب غير موجود.',
  [ErrorCode.CONFLICT]: 'العملية تتعارض مع بيانات موجودة.',

  [ErrorCode.UNAUTHENTICATED]: 'يجب تسجيل الدخول للمتابعة.',
  [ErrorCode.INVALID_CREDENTIALS]: 'البريد الإلكتروني أو كلمة السر غير صحيحة.',
  [ErrorCode.SESSION_EXPIRED]: 'انتهت الجلسة. يرجى تسجيل الدخول من جديد.',
  [ErrorCode.FORBIDDEN]: 'لا تملك صلاحية القيام بهذه العملية.',
  [ErrorCode.ACCOUNT_NOT_ACTIVE]: 'حسابك قيد المراجعة ولم يُفعّل بعد.',
  [ErrorCode.EMAIL_TAKEN]: 'البريد الإلكتروني مستخدم بالفعل.',
  [ErrorCode.RATE_LIMITED]: 'عدد المحاولات كبير. انتظر قليلًا ثم أعد المحاولة.',
  [ErrorCode.SUBSCRIPTION_EXPIRED]: 'انتهى اشتراكك. التطبيق متاح للقراءة فقط حتى التجديد.',
  [ErrorCode.CODE_INVALID]: 'الرمز غير صحيح.',
  [ErrorCode.CODE_EXPIRED]: 'انتهت صلاحية الرمز. اطلب رمزًا جديدًا.',
  [ErrorCode.CODE_TOO_MANY_ATTEMPTS]: 'تجاوزت عدد المحاولات المسموح بها. اطلب رمزًا جديدًا.',

  [ErrorCode.NO_SCHOOL_YEAR]: 'لم تُنشر أي سنة دراسية بعد. تواصل مع الإدارة.',
  [ErrorCode.YEAR_READ_ONLY]: 'هذه سنة دراسية سابقة، وهي متاحة للقراءة فقط.',

  [ErrorCode.UPLOAD_TOO_LARGE]: 'حجم الملف أكبر من المسموح به.',
  [ErrorCode.UPLOAD_TYPE_NOT_ALLOWED]: 'نوع الملف غير مسموح به.',

  [ErrorCode.IMPORT_HEADER_MISMATCH]:
    'أعمدة الملف لا تطابق تصدير منصة الرقمنة. تأكد من الملف الصحيح.',
  [ErrorCode.IMPORT_HAS_ERRORS]: 'الملف يحتوي على أخطاء. صحّحها أو تجاوز الصفوف قبل الحفظ.',
  [ErrorCode.FILE_SCHOOL_TYPE_MISMATCH]: 'نوع الملف لا يطابق الطور التعليمي للمؤسسة.',

  [ErrorCode.STUDENT_ALREADY_ACTIVE]: 'التلميذ في حالة نشطة بالفعل.',
  [ErrorCode.CLASS_HAS_STUDENTS]: 'لا يمكن أرشفة قسم يضم تلاميذ نشطين.',
  [ErrorCode.TERM_LOCKED]: 'الفصل مُقفل. لا يمكن تعديل نتائجه.',
  [ErrorCode.COUNCIL_CLOSED]: 'المجلس مُغلق ومحمي. أعد فتحه مع ذكر السبب للتعديل.',
  [ErrorCode.RUN_IN_PROGRESS]: 'هناك تحليل قيد التنفيذ. انتظر انتهاءه.',
  [ErrorCode.READINESS_FAILED]: 'بعض الشروط غير مكتملة. راجع قائمة التحقق قبل التشغيل.',
  [ErrorCode.STEP_CYCLE]: 'يوجد تعارض دائري بين خطوات البطاقة.',
  [ErrorCode.STEP_UNKNOWN_DEPENDENCY]: 'إحدى خطوات البطاقة تعتمد على خطوة غير موجودة.',
  [ErrorCode.CARD_TASK_STARTED]: 'لا يمكن إعادة تعيين البطاقة لأن هناك مهمة بدأت بالفعل.',
  [ErrorCode.CARD_NOT_REFERENCE]: 'هذا الإجراء متاح فقط للبطاقات المرجعية.',
  [ErrorCode.STEP_BLOCKED]: 'لا يمكن إنجاز هذه الخطوة بعد: أنجز الخطوات التي تعتمد عليها أولًا.',
  [ErrorCode.DIAGNOSIS_IN_USE]: 'هذا التشخيص مرتبط بشروط تحليل نشطة: أرشف الشروط أو غيّرها أولًا.',
  [ErrorCode.STEPS_PENDING]: 'لا يمكن إنهاء المهمة: بعض الخطوات لم تُنجز بعد.',
  [ErrorCode.REVIEW_CARD_NO_ELIGIBLE_SUBJECTS]: 'لا توجد علامات مرجعية مؤهلة لحساب بطاقة المراجعة.',
  [ErrorCode.REVIEW_CARD_MISSING_EXAM_DATE]: 'لم يتم تحديد تاريخ بداية الامتحانات لهذا الفصل.',
  [ErrorCode.REVIEW_CARD_INSUFFICIENT_DAYS]: 'المدة المتبقية على الامتحان أقل من الحد الأدنى المسموح به.',
  [ErrorCode.REVIEW_CARD_LOCKED]: 'لا يمكن تعديل أو إعادة توليد بطاقة مراجعة معتمدة أو مسلمة.',
  [ErrorCode.RENDER_FAILED]: 'تعذر تجهيز التقرير.',
};

export function errorMessageAr(code: ErrorCode): string {
  return errorMessagesAr[code] ?? errorMessagesAr[ErrorCode.UNKNOWN];
}

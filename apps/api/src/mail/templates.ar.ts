import type { MailMessage } from './mail.service';

export const RESET_CODE_TTL_MINUTES = 10;

export function passwordResetMail(to: string, code: string): MailMessage {
  return {
    to,
    subject: 'رمز إعادة تعيين كلمة السر',
    text: [
      'السلام عليكم،',
      '',
      `رمز إعادة تعيين كلمة السر الخاص بك هو: ${code}`,
      `هذا الرمز صالح لمدة ${RESET_CODE_TTL_MINUTES} دقائق فقط.`,
      'إذا لم تطلب إعادة تعيين كلمة السر، تجاهل هذه الرسالة.',
      '',
      'Oriachad 2',
    ].join('\n'),
  };
}

export function signupReceivedMail(to: string, fullName: string): MailMessage {
  return {
    to,
    subject: 'تم استلام طلب التسجيل',
    text: [
      `السلام عليكم ${fullName}،`,
      '',
      'تم استلام طلب التسجيل الخاص بك بنجاح.',
      'طلبك قيد المراجعة حالياً من قبل الإدارة وسيتم إشعارك فور تفعيل الحساب.',
      '',
      'Oriachad 2',
    ].join('\n'),
  };
}

export function accountActivatedMail(to: string): MailMessage {
  return {
    to,
    subject: 'تم تفعيل حسابك',
    text: [
      'السلام عليكم،',
      '',
      'يسرّنا إعلامك بأنه تم تفعيل حسابك بنجاح في منصة Oriachad 2.',
      'يمكنك الآن تسجيل الدخول والبدء في استخدام كافة ميزات التطبيق.',
      '',
      'Oriachad 2',
    ].join('\n'),
  };
}

export function accountRejectedMail(to: string, reason: string): MailMessage {
  return {
    to,
    subject: 'تعذّر قبول طلب التسجيل',
    text: [
      'السلام عليكم،',
      '',
      'نأسف لإعلامك بأنه تعذّر قبول طلب التسجيل الخاص بك للسبب التالي:',
      reason,
      '',
      'يمكنك تسجيل الدخول لتحديث شهادة العمل وإعادة تقديم الطلب.',
      '',
      'Oriachad 2',
    ].join('\n'),
  };
}

export function subscriptionExpiringMail(to: string, endsOn: string): MailMessage {
  return {
    to,
    subject: 'تذكير بانتهاء الاشتراك',
    text: [
      'السلام عليكم،',
      '',
      `نود تذكيركم بأن اشتراككم في منصة Oriachad 2 ينتهي بتاريخ: ${endsOn}.`,
      'يرجى تجديد الاشتراك لتفادي تحول الحساب إلى وضع القراءة فقط.',
      '',
      'Oriachad 2',
    ].join('\n'),
  };
}

export function helpdeskUnreadReplyAr(to: string, link: string): MailMessage {
  return {
    to,
    subject: 'ردّ جديد من فريق الدعم',
    text: [
      'السلام عليكم،',
      '',
      'لديك ردّ جديد من فريق الدعم لم تتم قراءته بعد.',
      `يمكنك الاطلاع عليه عبر الرابط: ${link}`,
      '',
      'Oriachad 2',
    ].join('\n'),
  };
}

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

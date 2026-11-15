import type { Database } from '../client';
import {
  diagnosisDirectionSheds,
  diagnosisRequiredProcedures,
  diagnosisSupportCounselors,
  diagnosisSupportStudents,
  directionSheds,
  requiredProcedures,
  supportCounselors,
  supportStudents,
} from '../schema/index';
import { diagnoses } from '../schema/index';
import { eq } from 'drizzle-orm';

const SUPPORT_STUDENTS = [
  { nameAr: 'بطاقة التنظيم الذاتي للتلميذ' },
  { nameAr: 'دليل التلميذ لإدارة الوقت والمراجعة' },
  { nameAr: 'تمارين الاسترخاء والتنفس الموجه' },
  { nameAr: 'بطاقة استراتيجيات القراءة الفعالة' },
  { nameAr: 'ورقة المتابعة الذاتية للسلوك' },
];

const SUPPORT_COUNSELORS = [
  { nameAr: 'دليل المقابلة التشخيصية الأولية' },
  { nameAr: 'شبكة ملاحظة السلوك داخل القسم' },
  { nameAr: 'استبيان تقييم صعوبات التعلم' },
  { nameAr: 'بروتوكول التدخل المبكر' },
  { nameAr: 'دليل التواصل مع الأسرة' },
];

const REQUIRED_PROCEDURES = [
  { nameAr: 'إشعار ولي الأمر بتقرير أولي' },
  { nameAr: 'تقرير المتابعة النفسية والتربوية' },
  { nameAr: 'جلسة تنسيق مع الأساتذة المعنيين' },
  { nameAr: 'إعداد مخطط دعم فردي بالتنسيق مع الفريق التربوي' },
  { nameAr: 'مقابلة فردية مع المستشار' },
  { nameAr: 'استدعاء الولي الحاضن أو التنسيق مع المساعد الاجتماعي' },
];

const DIRECTION_SHEDS = [
  { nameAr: 'فحص الأرطفونيا (تقويم النطق)' },
  { nameAr: 'فحص حدة البصر والسمع' },
  { nameAr: 'تقييم عصبي ونفسي حركي' },
  { nameAr: 'فحص طب الأعصاب للأطفال أو الطب النفسي للأطفال' },
  { nameAr: 'متابعة نفسية عيادية متخصصة' },
  { nameAr: 'مكتب المساعدة الاجتماعية أو هيئات الحماية المعنية' },
];

export async function seedDiagnosisResources(db: Database): Promise<void> {
  const existingSS = await db.select({ id: supportStudents.id }).from(supportStudents).limit(1);
  if (existingSS.length > 0) return;

  const ssIds = await db.insert(supportStudents).values(SUPPORT_STUDENTS).returning();
  const scIds = await db.insert(supportCounselors).values(SUPPORT_COUNSELORS).returning();
  const rpIds = await db.insert(requiredProcedures).values(REQUIRED_PROCEDURES).returning();
  const dsIds = await db.insert(directionSheds).values(DIRECTION_SHEDS).returning();

  // Link first 2 of each to the first diagnosis (عسر القراءة) if it exists
  const [firstDiag] = await db.select({ id: diagnoses.id }).from(diagnoses).limit(1);
  if (firstDiag) {
    await db.insert(diagnosisSupportStudents).values(
      ssIds.slice(0, 2).map((s) => ({ diagnosisId: firstDiag.id, supportStudentId: s.id })),
    );
    await db.insert(diagnosisSupportCounselors).values(
      scIds.slice(0, 2).map((s) => ({ diagnosisId: firstDiag.id, supportCounselorId: s.id })),
    );
    await db.insert(diagnosisRequiredProcedures).values(
      rpIds.slice(0, 3).map((s) => ({ diagnosisId: firstDiag.id, requiredProcedureId: s.id })),
    );
    await db.insert(diagnosisDirectionSheds).values(
      dsIds.slice(0, 2).map((s) => ({ diagnosisId: firstDiag.id, directionShedId: s.id })),
    );
  }
}

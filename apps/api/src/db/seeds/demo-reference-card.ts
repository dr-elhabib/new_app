import { eq, isNull } from 'drizzle-orm';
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

const DEMO_CODE = 'PAST-SCHOOLING-DEMO';

/**
 * Idempotent seed for one complete demo reference card about «الماضي الدراسي»
 * with all metadata fields, 7 ordered steps, and lookup relations.
 */
export async function seedDemoReferenceCard(db: Database): Promise<void> {
  const existing = await db
    .select({ id: referenceCards.id })
    .from(referenceCards)
    .where(eq(referenceCards.code, DEMO_CODE))
    .limit(1);

  if (existing.length > 0) return;

  const [cat] = await db.select({ id: tcCategories.id }).from(tcCategories).limit(1);

  const [card] = await db
    .insert(referenceCards)
    .values({
      code: DEMO_CODE,
      titleAr: 'دراسة وتحليل الماضي الدراسي للتلاميذ',
      category: 'TCG',
      categoryId: cat?.id ?? null,
      audience: 'ALL',
      timeType: 'TEMPORARY',
      isPermanent: false,
      materielToots:
        'الحاسوب، منظومة أوريٌاشاد، كشوف نقاط السنة الماضية، قوائم التلاميذ، محاضر مجالس الأقسام.',
      feedback:
        'تُستثمر نتائج تحليل الماضي الدراسي في تشخيص حالات التعثر المبكر، بناء أفواج الدعم التربوي، وبرمجة المقابلات الإرشادية الفردية والجماعية مع التلاميذ والأساتذة.',
      image: null,
      runMonth: 9,
      runWeek: 3,
      version: 1,
      publishedVersion: 1,
      changelog: [
        {
          version: 1,
          noteAr: 'الإصدار المرجعي الأول لبطاقة دراسة وتحليل الماضي الدراسي',
          at: '2026-09-01T08:00:00.000Z',
        },
      ],
    })
    .returning();

  if (!card) return;

  await db.insert(referenceCardSteps).values([
    {
      referenceCardId: card.id,
      position: 1,
      titleAr: 'التأكد من استيراد قوائم التلاميذ للسنة الدراسية الجديدة',
      kind: 'CHECK',
      target: 'students.imported',
      dependsOnPositions: [],
    },
    {
      referenceCardId: card.id,
      position: 2,
      titleAr: 'استيراد نقاط للسنة الماضية',
      kind: 'CHECK',
      target: 'grades.previousYearImported',
      dependsOnPositions: [1],
    },
    {
      referenceCardId: card.id,
      position: 3,
      titleAr: 'إجراء تحليل الماضي الدراسي واستخراج مؤشرات التعثر والتفوق',
      kind: 'OPEN_ANALYSIS',
      target: 'PAST_SCHOOLING',
      dependsOnPositions: [2],
    },
    {
      referenceCardId: card.id,
      position: 4,
      titleAr: 'تشكيل أفواج الدعم والمتابعة انطلاقاً من نتائج التحليل',
      kind: 'SCREEN_LINK',
      target: '/casework/groups',
      dependsOnPositions: [3],
    },
    {
      referenceCardId: card.id,
      position: 5,
      titleAr: 'برمجة وتوثيق المقابلات الإرشادية للحالات المرصودة',
      kind: 'SCREEN_LINK',
      target: '/casework/interviews',
      dependsOnPositions: [3],
    },
    {
      referenceCardId: card.id,
      position: 6,
      titleAr: 'إعداد التقرير التركيبي للماضي الدراسي وتقاسم النتائج مع الفريق التربوي',
      kind: 'MANUAL',
      target: 'إعداد التقرير التركيبي للماضي الدراسي وتسليمه لإدارة المؤسسة',
      dependsOnPositions: [3, 4, 5],
    },
  ]);

  const [audRows, objRows, toolRows, textRows, diagRows] = await Promise.all([
    db.select({ id: audiences.id }).from(audiences).limit(4),
    db.select({ id: generalObjectives.id }).from(generalObjectives).limit(3),
    db.select({ id: humanTools.id }).from(humanTools).limit(3),
    db.select({ id: officialTexts.id }).from(officialTexts).limit(2),
    db.select({ id: diagnoses.id }).from(diagnoses).where(isNull(diagnoses.archivedAt)).limit(3),
  ]);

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

import type { Database } from '../client';
import { sql } from 'drizzle-orm';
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
import {
  OLD_DIAGNOSIS_DIRECTION_SHEDS,
  OLD_DIAGNOSIS_REQUIRED_PROCEDURES,
  OLD_DIAGNOSIS_SUPPORT_COUNSELORS,
  OLD_DIAGNOSIS_SUPPORT_STUDENTS,
  OLD_DIRECTION_SHEDS,
  OLD_REQUIRED_PROCEDURES,
  OLD_SUPPORT_COUNSELORS,
  OLD_SUPPORT_STUDENTS,
} from './data/diagnosis-resources.data';

function chunk<T>(items: readonly T[], size = 100): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size) as T[]);
  }
  return chunks;
}

export async function seedDiagnosisResources(db: Database): Promise<void> {
  // 1. direction_sheds (1169)
  for (const batch of chunk(OLD_DIRECTION_SHEDS, 100)) {
    await db
      .insert(directionSheds)
      .values(
        batch.map((ds) => ({
          id: ds.id,
          nameAr: ds.nameAr,
        })),
      )
      .onConflictDoNothing({ target: directionSheds.id });
  }

  // 2. required_procedures (1171)
  for (const batch of chunk(OLD_REQUIRED_PROCEDURES, 100)) {
    await db
      .insert(requiredProcedures)
      .values(
        batch.map((rp) => ({
          id: rp.id,
          nameAr: rp.nameAr,
        })),
      )
      .onConflictDoNothing({ target: requiredProcedures.id });
  }

  // 3. support_students (8)
  for (const batch of chunk(OLD_SUPPORT_STUDENTS, 100)) {
    await db
      .insert(supportStudents)
      .values(
        batch.map((ss) => ({
          id: ss.id,
          nameAr: ss.nameAr,
          url: ss.url,
          fileName: ss.fileName,
          fileType: ss.fileType,
          isPublished: ss.isPublished,
        })),
      )
      .onConflictDoNothing({ target: supportStudents.id });
  }

  // 4. support_counselors (8)
  for (const batch of chunk(OLD_SUPPORT_COUNSELORS, 100)) {
    await db
      .insert(supportCounselors)
      .values(
        batch.map((sc) => ({
          id: sc.id,
          nameAr: sc.nameAr,
          url: sc.url,
          fileName: sc.fileName,
          fileType: sc.fileType,
          isPublished: sc.isPublished,
        })),
      )
      .onConflictDoNothing({ target: supportCounselors.id });
  }

  // 5. Join tables
  for (const batch of chunk(OLD_DIAGNOSIS_DIRECTION_SHEDS, 100)) {
    await db
      .insert(diagnosisDirectionSheds)
      .values(
        batch.map((j) => ({
          diagnosisId: j.diagnosisId,
          directionShedId: j.directionShedId,
        })),
      )
      .onConflictDoNothing();
  }

  for (const batch of chunk(OLD_DIAGNOSIS_REQUIRED_PROCEDURES, 100)) {
    await db
      .insert(diagnosisRequiredProcedures)
      .values(
        batch.map((j) => ({
          diagnosisId: j.diagnosisId,
          requiredProcedureId: j.requiredProcedureId,
        })),
      )
      .onConflictDoNothing();
  }

  for (const batch of chunk(OLD_DIAGNOSIS_SUPPORT_STUDENTS, 100)) {
    await db
      .insert(diagnosisSupportStudents)
      .values(
        batch.map((j) => ({
          diagnosisId: j.diagnosisId,
          supportStudentId: j.supportStudentId,
        })),
      )
      .onConflictDoNothing();
  }

  for (const batch of chunk(OLD_DIAGNOSIS_SUPPORT_COUNSELORS, 100)) {
    await db
      .insert(diagnosisSupportCounselors)
      .values(
        batch.map((j) => ({
          diagnosisId: j.diagnosisId,
          supportCounselorId: j.supportCounselorId,
        })),
      )
      .onConflictDoNothing();
  }

  // Reset sequences
  const tables = ['direction_sheds', 'required_procedures', 'support_students', 'support_counselors'];
  for (const tbl of tables) {
    await db.execute(
      sql.raw(
        `SELECT setval(pg_get_serial_sequence('${tbl}', 'id'), (SELECT COALESCE(MAX(id), 1) FROM "${tbl}"))`,
      ),
    );
  }
}

import { sql } from 'drizzle-orm';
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
import { DIAGNOSIS_ID_MAP } from './diagnoses';
import { chunk, dedupByKey } from './seed-utils';

function dedupPairs<T>(
  rows: readonly T[],
  keyFn: (row: T) => string,
): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const row of rows) {
    const key = keyFn(row);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(row);
    }
  }
  return out;
}

export async function seedDiagnosisResources(db: Database): Promise<void> {
  const { items: dirSheds, idMap: dirMap } = dedupByKey(OLD_DIRECTION_SHEDS, (d) => d.nameAr);
  const { items: reqProcs, idMap: procMap } = dedupByKey(OLD_REQUIRED_PROCEDURES, (p) => p.nameAr);
  const { items: stuSupports, idMap: stuMap } = dedupByKey(OLD_SUPPORT_STUDENTS, (s) => s.nameAr);
  const { items: couSupports, idMap: couMap } = dedupByKey(OLD_SUPPORT_COUNSELORS, (c) => c.nameAr);

  for (const batch of chunk(dirSheds, 100)) {
    await db
      .insert(directionSheds)
      .values(batch.map((ds) => ({ id: ds.id, nameAr: ds.nameAr })))
      .onConflictDoNothing({ target: directionSheds.id });
  }

  for (const batch of chunk(reqProcs, 100)) {
    await db
      .insert(requiredProcedures)
      .values(batch.map((rp) => ({ id: rp.id, nameAr: rp.nameAr })))
      .onConflictDoNothing({ target: requiredProcedures.id });
  }

  for (const batch of chunk(stuSupports, 100)) {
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

  for (const batch of chunk(couSupports, 100)) {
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

  const mapDiag = (id: number) => DIAGNOSIS_ID_MAP.get(id) ?? id;

  const dirJoins = dedupPairs(
    OLD_DIAGNOSIS_DIRECTION_SHEDS.map((j) => ({
      diagnosisId: mapDiag(j.diagnosisId),
      directionShedId: dirMap.get(j.directionShedId) ?? j.directionShedId,
    })),
    (j) => `${j.diagnosisId}:${j.directionShedId}`,
  );
  for (const batch of chunk(dirJoins, 100)) {
    await db.insert(diagnosisDirectionSheds).values(batch).onConflictDoNothing();
  }

  const procJoins = dedupPairs(
    OLD_DIAGNOSIS_REQUIRED_PROCEDURES.map((j) => ({
      diagnosisId: mapDiag(j.diagnosisId),
      requiredProcedureId: procMap.get(j.requiredProcedureId) ?? j.requiredProcedureId,
    })),
    (j) => `${j.diagnosisId}:${j.requiredProcedureId}`,
  );
  for (const batch of chunk(procJoins, 100)) {
    await db.insert(diagnosisRequiredProcedures).values(batch).onConflictDoNothing();
  }

  const stuJoins = dedupPairs(
    OLD_DIAGNOSIS_SUPPORT_STUDENTS.map((j) => ({
      diagnosisId: mapDiag(j.diagnosisId),
      supportStudentId: stuMap.get(j.supportStudentId) ?? j.supportStudentId,
    })),
    (j) => `${j.diagnosisId}:${j.supportStudentId}`,
  );
  for (const batch of chunk(stuJoins, 100)) {
    await db.insert(diagnosisSupportStudents).values(batch).onConflictDoNothing();
  }

  const couJoins = dedupPairs(
    OLD_DIAGNOSIS_SUPPORT_COUNSELORS.map((j) => ({
      diagnosisId: mapDiag(j.diagnosisId),
      supportCounselorId: couMap.get(j.supportCounselorId) ?? j.supportCounselorId,
    })),
    (j) => `${j.diagnosisId}:${j.supportCounselorId}`,
  );
  for (const batch of chunk(couJoins, 100)) {
    await db.insert(diagnosisSupportCounselors).values(batch).onConflictDoNothing();
  }

  const tables = ['direction_sheds', 'required_procedures', 'support_students', 'support_counselors'];
  for (const tbl of tables) {
    await db.execute(
      sql.raw(
        `SELECT setval(pg_get_serial_sequence('${tbl}', 'id'), (SELECT COALESCE(MAX(id), 1) FROM "${tbl}"))`,
      ),
    );
  }
}

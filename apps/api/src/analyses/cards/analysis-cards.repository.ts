import { Inject, Injectable } from '@nestjs/common';
import { type CardComputeInput, type CardSnapshotResponse } from '@oriachad/shared';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import type { OwnerScope } from '../../access/scope';
import type { Database, Executor } from '../../db/client';
import { DB } from '../../db/db.module';
import {
  analysisCardSnapshots,
  classes,
  enrollments,
  followUps,
  grades,
  guidanceGroupMembers,
  interviewAttendance,
  interviews,
  levels,
  organizationSnapshots,
  orientationDraftHistory,
  progressiveOrientationHistory,
  streams,
  students,
  subjects,
  termAnalysisSnapshots,
} from '../../db/schema/index';

@Injectable()
export class AnalysisCardsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async saveSnapshot(
    executor: Executor = this.db,
    scope: OwnerScope,
    computedAt: Date,
    payload: NonNullable<CardSnapshotResponse['dataset']>,
  ): Promise<void> {
    await executor
      .insert(analysisCardSnapshots)
      .values({ adviserId: scope.adviserId, schoolYearId: scope.yearId, computedAt, payload })
      .onConflictDoUpdate({
        target: [analysisCardSnapshots.adviserId, analysisCardSnapshots.schoolYearId],
        set: { payload, computedAt },
      });
  }

  async findSnapshot(executor: Executor = this.db, scope: OwnerScope) {
    const [row] = await executor
      .select({
        computedAt: analysisCardSnapshots.computedAt,
        payload: analysisCardSnapshots.payload,
      })
      .from(analysisCardSnapshots)
      .where(
        and(
          eq(analysisCardSnapshots.adviserId, scope.adviserId),
          eq(analysisCardSnapshots.schoolYearId, scope.yearId),
        ),
      );
    return row ?? null;
  }

  listClassesForYear(executor: Executor = this.db, scope: OwnerScope) {
    return executor
      .select({
        id: classes.id,
        code: classes.code,
        levelId: classes.levelId,
        levelCode: levels.code,
        levelNameAr: levels.nameAr,
        schoolType: levels.schoolType,
        streamId: classes.streamId,
        streamNameAr: streams.nameAr,
      })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.streamId))
      .where(and(eq(classes.adviserId, scope.adviserId), eq(classes.schoolYearId, scope.yearId)));
  }

  listActiveStudentsForYear(executor: Executor = this.db, scope: OwnerScope) {
    return executor
      .select({ id: students.id, nameAr: students.fullName, classId: enrollments.classId })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.adviserId, scope.adviserId),
          eq(students.status, 'ACTIVE'),
        ),
      );
  }

  listGradesForYears(
    executor: Executor = this.db,
    adviserId: number,
    studentIds: number[],
    yearIds: number[],
  ) {
    if (studentIds.length === 0 || yearIds.length === 0) return Promise.resolve([]);
    return executor
      .select({
        studentId: grades.studentId,
        schoolYearId: grades.schoolYearId,
        term: grades.term,
        subject: grades.subjectCode,
        mark: grades.mark,
        isAbsent: grades.isAbsent,
      })
      .from(grades)
      .where(
        and(
          eq(grades.adviserId, adviserId),
          inArray(grades.studentId, studentIds),
          inArray(grades.schoolYearId, yearIds),
        ),
      );
  }

  listReferenceMetadata(executor: Executor = this.db) {
    return Promise.all([
      executor.select({ code: subjects.code, nameAr: subjects.nameAr }).from(subjects),
      executor.select({ id: levels.id, code: levels.code, nameAr: levels.nameAr }).from(levels),
      executor.select({ id: streams.id, code: streams.code, nameAr: streams.nameAr }).from(streams),
    ]);
  }

  async listCaseworkForYear(executor: Executor = this.db, scope: OwnerScope) {
    const [interviewRows, followUpRows] = await Promise.all([
      executor
        .select({
          id: interviews.id,
          status: interviews.status,
          studentId: interviews.studentId,
          groupId: interviews.groupId,
        })
        .from(interviews)
        .where(
          and(
            eq(interviews.adviserId, scope.adviserId),
            eq(interviews.schoolYearId, scope.yearId),
            isNull(interviews.archivedAt),
          ),
        ),
      executor
        .select({
          id: followUps.id,
          status: followUps.status,
          studentId: followUps.studentId,
          groupId: followUps.groupId,
        })
        .from(followUps)
        .where(
          and(
            eq(followUps.adviserId, scope.adviserId),
            eq(followUps.schoolYearId, scope.yearId),
            isNull(followUps.archivedAt),
          ),
        ),
    ]);

    const interviewIds = interviewRows.map((r) => r.id);
    const groupIds = [
      ...new Set(
        [...interviewRows, ...followUpRows]
          .map((r) => r.groupId)
          .filter((id): id is number => id !== null),
      ),
    ];

    const [attendanceRows, groupMemberRows] = await Promise.all([
      interviewIds.length > 0
        ? executor
            .select({
              interviewId: interviewAttendance.interviewId,
              studentId: interviewAttendance.studentId,
            })
            .from(interviewAttendance)
            .where(inArray(interviewAttendance.interviewId, interviewIds))
        : Promise.resolve([]),
      groupIds.length > 0
        ? executor
            .select({
              groupId: guidanceGroupMembers.groupId,
              studentId: guidanceGroupMembers.studentId,
            })
            .from(guidanceGroupMembers)
            .where(inArray(guidanceGroupMembers.groupId, groupIds))
        : Promise.resolve([]),
    ]);

    return { interviewRows, followUpRows, attendanceRows, groupMemberRows };
  }

  /**
   * The latest finalized pre-orientation of the adviser's year, by station (ORIENTATION card part).
   * Read from the append-only history, so a reopened draft keeps feeding its last finalized copy.
   */
  async listOrientationResults(
    executor: Executor,
    scope: OwnerScope,
  ): Promise<NonNullable<CardComputeInput['orientation']>> {
    const rows = await executor
      .select({ station: orientationDraftHistory.station, result: orientationDraftHistory.result })
      .from(orientationDraftHistory)
      .where(
        and(
          eq(orientationDraftHistory.adviserId, scope.adviserId),
          eq(orientationDraftHistory.schoolYearId, scope.yearId),
        ),
      )
      .orderBy(desc(orientationDraftHistory.finalizedAt), desc(orientationDraftHistory.id));
    const out: NonNullable<CardComputeInput['orientation']> = {};
    for (const r of rows) out[r.station] ??= r.result;
    return out;
  }

  /**
   * The latest finalized progressive orientation of the adviser's year, by station (PROGRESSIVE card part).
   */
  async listProgressiveResults(
    executor: Executor,
    scope: OwnerScope,
  ): Promise<NonNullable<CardComputeInput['progressive']>> {
    const rows = await executor
      .select({
        station: progressiveOrientationHistory.station,
        result: progressiveOrientationHistory.result,
        handled: progressiveOrientationHistory.handled,
        finalizedAt: progressiveOrientationHistory.finalizedAt,
      })
      .from(progressiveOrientationHistory)
      .where(
        and(
          eq(progressiveOrientationHistory.adviserId, scope.adviserId),
          eq(progressiveOrientationHistory.schoolYearId, scope.yearId),
        ),
      )
      .orderBy(
        desc(progressiveOrientationHistory.finalizedAt),
        desc(progressiveOrientationHistory.id),
      );
    const out: NonNullable<CardComputeInput['progressive']> = {};
    for (const r of rows) {
      out[r.station] ??= {
        result: r.result,
        handled: r.handled,
        finalizedAt: r.finalizedAt.toISOString(),
      };
    }
    return out;
  }

  /** The saved term analyses of the adviser's year, by term (TERM_RESULTS card part). */
  async listTermResults(executor: Executor, scope: OwnerScope): Promise<NonNullable<CardComputeInput['termResults']>> {
    const rows = await executor
      .select({ term: termAnalysisSnapshots.term, payload: termAnalysisSnapshots.payload })
      .from(termAnalysisSnapshots)
      .where(
        and(
          eq(termAnalysisSnapshots.adviserId, scope.adviserId),
          eq(termAnalysisSnapshots.schoolYearId, scope.yearId),
        ),
      );
    return Object.fromEntries(rows.map((r) => [r.term, r.payload.result]));
  }

  /** The saved educational organization snapshots of the adviser's year, by station. */
  async listOrganizationResults(
    executor: Executor,
    scope: OwnerScope,
  ): Promise<NonNullable<CardComputeInput['organization']>> {
    const rows = await executor
      .select({ station: organizationSnapshots.station, payload: organizationSnapshots.payload })
      .from(organizationSnapshots)
      .where(
        and(
          eq(organizationSnapshots.adviserId, scope.adviserId),
          eq(organizationSnapshots.schoolYearId, scope.yearId),
        ),
      );
    return Object.fromEntries(rows.map((r) => [r.station, r.payload.result]));
  }
}

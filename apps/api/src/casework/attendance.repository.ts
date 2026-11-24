import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { classes, enrollments, interviewAttendance, students } from '../db/schema/index';

export interface AttendanceRecord {
  studentId: number;
  present: boolean;
  fullName?: string;
  classCode?: string;
}

@Injectable()
export class AttendanceRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async createMany(
    executor: Executor = this.db,
    interviewId: number,
    studentIds: number[],
  ): Promise<void> {
    if (studentIds.length === 0) return;
    await executor.insert(interviewAttendance).values(
      studentIds.map((sid) => ({
        interviewId,
        studentId: sid,
        present: true,
      })),
    );
  }

  async replace(
    executor: Executor = this.db,
    interviewId: number,
    studentIds: number[],
  ): Promise<void> {
    await executor
      .delete(interviewAttendance)
      .where(eq(interviewAttendance.interviewId, interviewId));

    if (studentIds.length > 0) {
      await executor.insert(interviewAttendance).values(
        studentIds.map((sid) => ({
          interviewId,
          studentId: sid,
          present: true,
        })),
      );
    }
  }

  async recordConduct(
    executor: Executor = this.db,
    interviewId: number,
    attendees: Array<{ studentId: number; present: boolean }>,
  ): Promise<void> {
    await executor
      .delete(interviewAttendance)
      .where(eq(interviewAttendance.interviewId, interviewId));

    if (attendees.length > 0) {
      await executor.insert(interviewAttendance).values(
        attendees.map((a) => ({
          interviewId,
          studentId: a.studentId,
          present: a.present,
        })),
      );
    }
  }

  async findForInterviews(
    executor: Executor = this.db,
    interviewIds: number[],
    schoolYearId: number,
  ): Promise<Map<number, AttendanceRecord[]>> {
    const map = new Map<number, AttendanceRecord[]>();
    if (interviewIds.length === 0) return map;

    const rows = await executor
      .select({
        interviewId: interviewAttendance.interviewId,
        studentId: interviewAttendance.studentId,
        present: interviewAttendance.present,
        fullName: students.fullName,
        classCode: classes.code,
      })
      .from(interviewAttendance)
      .innerJoin(students, eq(students.id, interviewAttendance.studentId))
      .leftJoin(
        enrollments,
        and(
          eq(enrollments.studentId, students.id),
          eq(enrollments.schoolYearId, schoolYearId),
        ),
      )
      .leftJoin(classes, eq(classes.id, enrollments.classId))
      .where(inArray(interviewAttendance.interviewId, interviewIds));

    for (const r of rows) {
      const list = map.get(r.interviewId) ?? [];
      list.push({
        studentId: r.studentId,
        present: r.present,
        fullName: r.fullName,
        classCode: r.classCode ?? undefined,
      });
      map.set(r.interviewId, list);
    }
    return map;
  }

  async findForInterview(
    executor: Executor = this.db,
    interviewId: number,
    schoolYearId: number,
  ): Promise<AttendanceRecord[]> {
    const map = await this.findForInterviews(executor, [interviewId], schoolYearId);
    return map.get(interviewId) ?? [];
  }
}

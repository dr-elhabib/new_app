import { Injectable } from '@nestjs/common';
import type { HandledActionLink, HandledState } from '@oriachad/shared';
import { and, desc, eq, gte, inArray, isNull } from 'drizzle-orm';
import type { OwnerScope } from '../../access/scope';
import type { Executor } from '../../db/client';
import { followUps, interviewAttendance, interviews } from '../../db/schema/index';

@Injectable()
export class ProgressiveHandledService {
  async compute(
    executor: Executor,
    scope: OwnerScope,
    params: { since: Date; pairs: Array<{ studentId: number; diagnosisId: number }> },
  ): Promise<Record<string, HandledState>> {
    const out: Record<string, HandledState> = {};
    if (params.pairs.length === 0) return out;

    const studentIds = [...new Set(params.pairs.map((p) => p.studentId))];

    const [indivRows, groupRows, followUpRows] = await Promise.all([
      executor
        .select({
          studentId: interviews.studentId,
          status: interviews.status,
          diagnosisSnapshot: interviews.diagnosisSnapshot,
        })
        .from(interviews)
        .where(
          and(
            eq(interviews.adviserId, scope.adviserId),
            eq(interviews.schoolYearId, scope.yearId),
            eq(interviews.kind, 'INDIVIDUAL'),
            inArray(interviews.studentId, studentIds),
            gte(interviews.createdAt, params.since),
            isNull(interviews.archivedAt),
          ),
        ),
      executor
        .select({
          studentId: interviewAttendance.studentId,
          present: interviewAttendance.present,
          status: interviews.status,
          diagnosisSnapshot: interviews.diagnosisSnapshot,
        })
        .from(interviewAttendance)
        .innerJoin(interviews, eq(interviews.id, interviewAttendance.interviewId))
        .where(
          and(
            eq(interviews.adviserId, scope.adviserId),
            eq(interviews.schoolYearId, scope.yearId),
            eq(interviews.kind, 'GROUP'),
            inArray(interviewAttendance.studentId, studentIds),
            gte(interviews.createdAt, params.since),
            isNull(interviews.archivedAt),
          ),
        ),
      executor
        .select({
          studentId: followUps.studentId,
          diagnosisId: followUps.diagnosisId,
          status: followUps.status,
        })
        .from(followUps)
        .where(
          and(
            eq(followUps.adviserId, scope.adviserId),
            eq(followUps.schoolYearId, scope.yearId),
            eq(followUps.kind, 'INDIVIDUAL'),
            inArray(followUps.studentId, studentIds),
            gte(followUps.createdAt, params.since),
            isNull(followUps.archivedAt),
          ),
        ),
    ]);

    const rank = (s: HandledState): number =>
      s === 'HANDLED' ? 2 : s === 'SCHEDULED' ? 1 : 0;

    const setBest = (key: string, next: HandledState) => {
      const prev = out[key] ?? 'NOT_HANDLED';
      if (rank(next) > rank(prev)) out[key] = next;
    };

    for (const p of params.pairs) {
      out[`${p.studentId}:${p.diagnosisId}`] = 'NOT_HANDLED';
    }

    for (const r of indivRows) {
      if (!r.studentId || !r.diagnosisSnapshot) continue;
      const key = `${r.studentId}:${r.diagnosisSnapshot.id}`;
      if (!(key in out)) continue;
      if (r.status === 'DONE') setBest(key, 'HANDLED');
      else if (r.status === 'SCHEDULED' || r.status === 'IN_PROGRESS') setBest(key, 'SCHEDULED');
    }

    for (const r of groupRows) {
      if (!r.diagnosisSnapshot) continue;
      const key = `${r.studentId}:${r.diagnosisSnapshot.id}`;
      if (!(key in out)) continue;
      if (r.status === 'DONE' && r.present) setBest(key, 'HANDLED');
      else if (r.status === 'SCHEDULED' || r.status === 'IN_PROGRESS') setBest(key, 'SCHEDULED');
    }

    for (const r of followUpRows) {
      if (!r.studentId || !r.diagnosisId) continue;
      const key = `${r.studentId}:${r.diagnosisId}`;
      if (!(key in out)) continue;
      if (r.status === 'OPEN') setBest(key, 'SCHEDULED');
    }

    return out;
  }

  async computeLinks(
    executor: Executor,
    scope: OwnerScope,
    pairs: Array<{ studentId: number; diagnosisId: number }>,
  ): Promise<Record<string, HandledActionLink>> {
    const out: Record<string, HandledActionLink> = {};
    if (pairs.length === 0) return out;
    const studentIds = [...new Set(pairs.map((p) => p.studentId))];
    const allowedKeys = new Set(pairs.map((p) => `${p.studentId}:${p.diagnosisId}`));

    const [indivRows, followUpRows] = await Promise.all([
      executor
        .select({
          id: interviews.id,
          studentId: interviews.studentId,
          diagnosisSnapshot: interviews.diagnosisSnapshot,
        })
        .from(interviews)
        .where(
          and(
            eq(interviews.adviserId, scope.adviserId),
            eq(interviews.schoolYearId, scope.yearId),
            eq(interviews.kind, 'INDIVIDUAL'),
            inArray(interviews.studentId, studentIds),
            isNull(interviews.archivedAt),
          ),
        )
        .orderBy(desc(interviews.createdAt), desc(interviews.id)),
      executor
        .select({
          id: followUps.id,
          studentId: followUps.studentId,
          diagnosisId: followUps.diagnosisId,
        })
        .from(followUps)
        .where(
          and(
            eq(followUps.adviserId, scope.adviserId),
            eq(followUps.schoolYearId, scope.yearId),
            eq(followUps.kind, 'INDIVIDUAL'),
            inArray(followUps.studentId, studentIds),
            isNull(followUps.archivedAt),
          ),
        )
        .orderBy(desc(followUps.createdAt), desc(followUps.id)),
    ]);

    for (const r of indivRows) {
      if (!r.studentId || !r.diagnosisSnapshot) continue;
      const key = `${r.studentId}:${r.diagnosisSnapshot.id}`;
      if (!allowedKeys.has(key)) continue;
      if (out[key]?.interviewId === undefined) {
        out[key] = { ...out[key], interviewId: r.id };
      }
    }
    for (const r of followUpRows) {
      if (!r.studentId || !r.diagnosisId) continue;
      const key = `${r.studentId}:${r.diagnosisId}`;
      if (!allowedKeys.has(key)) continue;
      if (out[key]?.followUpId === undefined) {
        out[key] = { ...out[key], followUpId: r.id };
      }
    }
    return out;
  }
}

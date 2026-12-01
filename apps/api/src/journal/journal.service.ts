import { Injectable, type OnModuleInit } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  type JournalCreateInput,
  type JournalEntryView,
  type JournalReport,
  type JournalReportKind,
  type JournalUpdateInput,
  todayInAlgiers,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { AppEvents } from '../common/events.service';
import { JournalRepository, toJournalEntryView } from './journal.repository';

interface SourceEvent {
  adviserId: number;
  schoolYearId: number;
}

/** Fields an adviser may change on a derived (task / interview) entry. */
const AUTO_EDITABLE = new Set(['notes', 'durationMinutes', 'audience']);

const TERM_LABELS: ReadonlySet<string> = new Set(['T1', 'T2', 'T3']);

@Injectable()
export class JournalService implements OnModuleInit {
  constructor(
    private readonly repo: JournalRepository,
    private readonly events: AppEvents,
  ) {}

  onModuleInit(): void {
    this.events.on('task.done', (e: SourceEvent & { programItemId: number }) => this.onTaskDone(e));
    this.events.on('task.reopened', (e: { programItemId: number }) =>
      this.repo.deleteDerived(this.repo.executor, 'TASK', e.programItemId),
    );
    this.events.on('task.step.done', (e: SourceEvent & { stepId: number }) =>
      this.onTaskStepDone(e),
    );
    this.events.on('task.step.undone', (e: { stepId: number }) =>
      this.repo.deleteDerived(this.repo.executor, 'TASK_STEP', e.stepId),
    );
    this.events.on('followup.created', (e: SourceEvent & { followUpId: number }) =>
      this.onFollowUpCreated(e),
    );
    this.events.on('followup.deleted', (e: { followUpId: number }) =>
      this.repo.deleteDerived(this.repo.executor, 'FOLLOW_UP', e.followUpId),
    );
    this.events.on('interview.done', (e: SourceEvent & { interviewId: number }) =>
      this.onInterviewDone(e),
    );
  }

  list(
    scope: OwnerScope,
    q: {
      from?: string;
      to?: string;
      type?: string;
      q?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ): Promise<{ items: JournalEntryView[]; total: number } | JournalEntryView[]> {
    return this.repo.listViews(this.repo.executor, scope, q);
  }

  async create(scope: OwnerScope, input: JournalCreateInput): Promise<JournalEntryView> {
    const row = await this.repo.insert(this.repo.executor, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      ...input,
      audience: input.audience ?? null,
      notes: input.notes ?? null,
    });
    return toJournalEntryView(row);
  }

  async update(scope: OwnerScope, id: number, input: JournalUpdateInput): Promise<JournalEntryView> {
    const entry = await this.findOwned(scope, id);
    if (entry.sourceKind) {
      const locked = Object.keys(input).find((k) => !AUTO_EDITABLE.has(k));
      if (locked) throw new AppError(ErrorCode.VALIDATION, { field: locked });
    }
    const row = await this.repo.update(this.repo.executor, id, {
      ...input,
      updatedAt: new Date(),
    });
    return toJournalEntryView(row);
  }

  async remove(scope: OwnerScope, id: number): Promise<void> {
    const entry = await this.findOwned(scope, id);
    // Derived entries follow their task or interview; reopen the task instead.
    if (entry.sourceKind) throw new AppError(ErrorCode.CONFLICT);
    await this.repo.deleteById(this.repo.executor, id);
  }

  async report(scope: OwnerScope, kind: JournalReportKind, period?: string): Promise<JournalReport> {
    const range = await this.resolvePeriod(scope, kind, period);
    return this.repo.buildReport(this.repo.executor, scope, kind, range);
  }

  async resolvePeriod(
    scope: OwnerScope,
    kind: JournalReportKind,
    period?: string,
  ): Promise<JournalReport['period']> {
    if (kind === 'daily') {
      const day = period ?? todayInAlgiers();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new AppError(ErrorCode.VALIDATION, { field: 'period' });
      return { label: day, from: day, to: day };
    }
    if (kind === 'monthly') {
      const month = period ?? todayInAlgiers().slice(0, 7);
      const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
      if (!m) throw new AppError(ErrorCode.VALIDATION, { field: 'period' });
      const last = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
      return { label: month, from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` };
    }
    if (kind === 'term') {
      const label = period ?? 'T1';
      // `terms.term` is a Postgres enum: anything else would surface as a 500.
      if (!TERM_LABELS.has(label)) throw new AppError(ErrorCode.NOT_FOUND, { field: 'period' });
      const term = await this.repo.findTermDates(this.repo.executor, scope.yearId, label);
      if (!term) throw new AppError(ErrorCode.NOT_FOUND, { field: 'period' });
      return { label, from: term.startsOn, to: term.endsOn };
    }
    const year = await this.repo.findYearInfo(this.repo.executor, scope.yearId);
    if (!year) throw new AppError(ErrorCode.NOT_FOUND);
    return { label: year.label, from: year.startsOn, to: year.endsOn };
  }

  private async onTaskDone(e: SourceEvent & { programItemId: number }): Promise<void> {
    const item = await this.repo.findProgramItemById(this.repo.executor, e.programItemId);
    if (!item || !item.doneAt) return;
    const beneficiaries = await this.repo.countActiveStudentsInClasses(
      this.repo.executor,
      item.classIds,
      item.schoolYearId,
    );
    await this.repo.insertDerivedIgnoreConflicts(this.repo.executor, {
      adviserId: item.adviserId,
      schoolYearId: item.schoolYearId,
      date: todayInAlgiers(item.doneAt),
      activityType: 'TASK',
      titleAr: item.titleAr,
      beneficiaries,
      notes: item.feedback,
      sourceKind: 'TASK',
      sourceId: item.id,
    });
  }

  private async onTaskStepDone(e: SourceEvent & { stepId: number }): Promise<void> {
    const found = await this.repo.findTaskStepById(this.repo.executor, e.stepId);
    if (!found) return;
    const { step, item } = found;
    if (!step.doneOn) return;
    const beneficiaries = await this.repo.countActiveStudentsInClasses(
      this.repo.executor,
      item.classIds,
      item.schoolYearId,
    );
    await this.repo.insertDerivedIgnoreConflicts(this.repo.executor, {
      adviserId: item.adviserId,
      schoolYearId: item.schoolYearId,
      date: step.doneOn,
      activityType: 'TASK',
      titleAr: `${item.titleAr} — ${step.titleAr}`.slice(0, 255),
      beneficiaries,
      notes: step.note,
      sourceKind: 'TASK_STEP',
      sourceId: step.id,
    });
  }

  private async onInterviewDone(e: SourceEvent & { interviewId: number }): Promise<void> {
    const iv = await this.repo.findInterviewById(this.repo.executor, e.interviewId);
    if (!iv) return;
    const isGroup = iv.kind === 'GROUP';
    let beneficiaries = 1;
    let titleAr = `مقابلة رقم ${iv.number}`;
    if (isGroup) {
      beneficiaries = await this.repo.countPresentAttendance(this.repo.executor, iv.id);
      if (iv.groupId) {
        const nameAr = await this.repo.findGroupName(this.repo.executor, iv.groupId);
        if (nameAr) titleAr = `حصة إرشاد جماعي: ${nameAr}`;
      }
    }
    await this.repo.insertDerivedIgnoreConflicts(this.repo.executor, {
      adviserId: iv.adviserId,
      schoolYearId: iv.schoolYearId,
      date: todayInAlgiers(iv.conductedAt ?? new Date()),
      activityType: isGroup ? 'GROUP_SESSION' : 'INTERVIEW',
      titleAr,
      beneficiaries,
      sourceKind: 'INTERVIEW',
      sourceId: iv.id,
    });
  }

  private async onFollowUpCreated(e: SourceEvent & { followUpId: number }): Promise<void> {
    const found = await this.repo.findFollowUpById(this.repo.executor, e.followUpId);
    if (!found) return;
    const { fu, studentName, groupName } = found;
    const isGroup = fu.kind === 'GROUP';
    const beneficiaries =
      isGroup && fu.groupId
        ? await this.repo.countGroupMembers(this.repo.executor, fu.groupId)
        : 1;
    const targetName = isGroup ? groupName : studentName;
    const titleAr = (targetName ? `${fu.titleAr} — ${targetName}` : fu.titleAr).slice(0, 255);
    await this.repo.insertDerivedIgnoreConflicts(this.repo.executor, {
      adviserId: fu.adviserId,
      schoolYearId: fu.schoolYearId,
      date: fu.openedOn,
      activityType: 'FOLLOW_UP',
      titleAr,
      beneficiaries,
      notes: fu.description,
      sourceKind: 'FOLLOW_UP',
      sourceId: fu.id,
    });
  }

  private async findOwned(scope: OwnerScope, id: number) {
    const row = await this.repo.findOwnedById(this.repo.executor, scope, id);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
    return row;
  }
}

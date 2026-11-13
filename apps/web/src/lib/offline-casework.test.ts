import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { type InterviewDraft, OfflineCasework } from './offline-casework';

const draft = (n: number, userId = 7): InterviewDraft => ({
  clientSubmissionId: `00000000-0000-4000-8000-00000000000${n}`,
  userId,
  studentId: 100 + n,
  savedAt: `2026-01-1${n}T09:00:00.000Z`,
  outcome: 'CONTINUE',
  notes: `ملاحظة ${n}`,
});

describe('OfflineCasework', () => {
  let store: OfflineCasework;

  beforeEach(async () => {
    store = new OfflineCasework(7);
    await store.wipe();
  });

  it('saved draft is listed as unsent', async () => {
    await store.saveDraft(draft(1));
    expect((await store.listUnsent()).map((d) => d.clientSubmissionId)).toEqual([draft(1).clientSubmissionId]);
  });

  it('markSent hides it', async () => {
    await store.saveDraft(draft(1));
    await store.markSent(draft(1).clientSubmissionId, 55);
    expect(await store.listUnsent()).toEqual([]);
  });

  it('wipe empties the store', async () => {
    await store.saveDraft(draft(1));
    await store.saveDraft(draft(2, 8));
    await store.wipe();
    expect(await store.listUnsent()).toEqual([]);
    expect(await new OfflineCasework(8).listUnsent()).toEqual([]);
  });

  it('syncAll sends each draft once and keeps failures', async () => {
    await store.saveDraft(draft(1));
    await store.saveDraft(draft(2));
    const sent: string[] = [];
    const result = await store.syncAll(async (d) => {
      sent.push(d.clientSubmissionId);
      if (d.studentId === 102) throw new Error('offline');
      return { id: 900 };
    });
    expect(result).toEqual({ sent: 1, failed: 1 });
    expect((await store.listUnsent()).map((d) => d.studentId)).toEqual([102]);

    // A second sync only retries the failed one.
    const again = await store.syncAll(async () => ({ id: 901 }));
    expect(again).toEqual({ sent: 1, failed: 0 });
    expect(sent).toHaveLength(2);
  });

  it('drafts of another user are not listed', async () => {
    await store.saveDraft(draft(1, 8));
    await store.saveDraft(draft(2));
    expect((await store.listUnsent()).map((d) => d.userId)).toEqual([7]);
  });

  it('countAllUnsent counts unsent drafts of every account, so sign-out can warn', async () => {
    await store.saveDraft(draft(1));
    await store.saveDraft(draft(2, 8));
    await store.saveDraft(draft(3));
    await store.markSent(draft(3).clientSubmissionId, 55);
    expect(await OfflineCasework.countAllUnsent()).toBe(2);
    await store.wipe();
    expect(await OfflineCasework.countAllUnsent()).toBe(0);
  });
});

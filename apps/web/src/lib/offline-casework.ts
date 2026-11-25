import type { InterviewConductInput } from '@oriachad/shared';

/** An interview note written without a network, sent later through POST /api/interviews/submit. */
export type InterviewDraft = Partial<InterviewConductInput> & {
  /** crypto.randomUUID(); the server treats a repeat as the same submission. */
  clientSubmissionId: string;
  /** Conduct this existing interview; absent = create a new one for `studentId`. */
  interviewId?: number;
  studentId?: number | null;
  savedAt: string;
  /** Owner of the draft: drafts of any other account are never listed or sent. */
  userId: number;
  /** Set once the server accepted it. */
  sentInterviewId?: number;
};

const DB_NAME = 'oriachad-casework';
const STORE = 'drafts';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: 'clientSubmissionId' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

const all = () => run<InterviewDraft[]>('readonly', (s) => s.getAll() as IDBRequest<InterviewDraft[]>);

/** Offline interview drafts of one signed-in adviser, kept in IndexedDB on this device. */
export class OfflineCasework {
  constructor(private readonly userId: number) {}

  /** Unsent drafts of every account on this device: what a sign-out would destroy. */
  static async countAllUnsent(): Promise<number> {
    return (await all()).filter((d) => d.sentInterviewId === undefined).length;
  }

  async saveDraft(d: InterviewDraft): Promise<void> {
    await run('readwrite', (s) => s.put(d));
  }

  async listUnsent(): Promise<InterviewDraft[]> {
    return (await all())
      .filter((d) => d.userId === this.userId && d.sentInterviewId === undefined)
      .sort((a, b) => a.savedAt.localeCompare(b.savedAt));
  }

  async markSent(clientSubmissionId: string, interviewId: number): Promise<void> {
    const d = (await all()).find((x) => x.clientSubmissionId === clientSubmissionId);
    if (d) await this.saveDraft({ ...d, sentInterviewId: interviewId });
  }

  /** Removes every draft on the device (sign-out). */
  async wipe(): Promise<void> {
    await run('readwrite', (s) => s.clear());
  }

  /** Removes drafts left by another account (sign-in of a different user). */
  async forgetOthers(): Promise<void> {
    for (const d of await all()) {
      if (d.userId !== this.userId) {
        await run('readwrite', (s) => s.delete(d.clientSubmissionId));
      }
    }
  }

  /** Sends each unsent draft once; a failed one stays unsent for the next try. */
  async syncAll(send: (d: InterviewDraft) => Promise<{ id: number }>): Promise<{ sent: number; failed: number }> {
    let sent = 0;
    let failed = 0;
    for (const d of await this.listUnsent()) {
      try {
        const { id } = await send(d);
        await this.markSent(d.clientSubmissionId, id);
        sent++;
      } catch {
        failed++;
      }
    }
    return { sent, failed };
  }
}

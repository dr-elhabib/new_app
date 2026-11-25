'use client';

import { useCallback, useEffect, useState } from 'react';
import type { TaskView } from '@oriachad/shared';
import { tasksService } from '@/services/tasks.service';

export interface TaskMessage {
  type: 'ok' | 'err';
  text: string;
}

export function useTaskDetail(taskId: number) {
  const [task, setTask] = useState<TaskView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<TaskMessage | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTask(await tasksService.get(taskId));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل المهمة.');
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    tasksService
      .get(taskId)
      .then((next) => {
        if (!cancelled) setTask(next);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'تعذّر تحميل المهمة.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  /** Run one task mutation, keep the returned task, and report failures in the banner. */
  const runAction = useCallback(
    async (op: (id: number) => Promise<TaskView>, successText?: string) => {
      try {
        setTask(await op(taskId));
        if (successText) setMsg({ type: 'ok', text: successText });
        return true;
      } catch (e: unknown) {
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'تعذّر تنفيذ العملية.' });
        return false;
      }
    },
    [taskId],
  );

  return {
    task,
    setTask,
    loading,
    error,
    msg,
    setMsg,
    clearMsg: () => setMsg(null),
    reload,
    runAction,
  };
}

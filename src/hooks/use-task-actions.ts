import { uuid } from 'expo';
import { useEffect, useRef, useState } from 'react';

import { announce, announceResult } from '@/components/announce';
import { useTranslation } from '@/i18n';
import { useDoneBy } from '@/i18n/use-done-by';
import {
  completeTask,
  undoCompletion,
  type Completion,
  type CompletionAttempt,
  type Task,
  type TaskFailure,
} from '@/lib/tasks';
import { countRemaining } from '@/lib/today';

import { useTasks } from './use-tasks';

/** "Gerektiğinde" görevin dolu dairesi bu kadar görünür; bu sırada ikinci kayıt açılamaz. */
const FILLED_MS = 1_000;

type RowFailure = 'offline' | 'unexpected' | 'undoExpired';

export type RowState =
  | { status: 'busy' }
  /** Az önce tamamlanan "Gerektiğinde" görev */
  | { status: 'filled' }
  /** `attempt` tamamlama isteğidir; yeniden denemede aynısı gider. */
  | { status: 'failed'; failure: RowFailure; attempt?: CompletionAttempt };

/**
 * "Bugün"ün tamamlama ve geri alma istekleri. Her satırın durumu ayrıdır: tamamlamada görevin,
 * geri almada tamamlamanın kimliğiyle saklanır.
 */
export function useTaskActions(homeId: string | undefined) {
  const { t } = useTranslation();
  const doneBy = useDoneBy();
  const tasks = useTasks();
  const [states, setStates] = useState<Record<string, RowState | undefined>>({});
  // Durum bir sonraki çizimde değişir; hızlı ikinci dokunuşu bu engeller.
  const running = useRef(new Set<string>());
  const latestList = useRef(tasks.list);
  useEffect(() => {
    latestList.current = tasks.list;
  });

  const setState = (id: string, state?: RowState) =>
    setStates((current) => ({ ...current, [id]: state }));

  /** Listeyi ya da mesajı günceller; satırda gösterilecek hata varsa onu döndürür. */
  const settle = (home: string, taskId: string, failure: TaskFailure): RowFailure | null => {
    switch (failure) {
      case 'taskDeleted':
        tasks.apply(home, { removedId: taskId, notice: { place: 'today', kind: 'taskDeleted' } });
        return null;
      case 'memberLeft':
        tasks.apply(home, { notice: { place: 'today', kind: 'memberLeft' } });
        tasks.refreshAll();
        return null;
      case 'periodChanged':
        tasks.refreshQuietly.current();
        return null;
      case 'undoExpired':
        tasks.refreshQuietly.current();
        return 'undoExpired';
      case 'homeChanged':
        tasks.refreshAll();
        return 'unexpected';
      default:
        return failure;
    }
  };

  const showFailure = (id: string, failure: RowFailure | null, attempt?: CompletionAttempt) => {
    setState(id, failure ? { status: 'failed', failure, attempt } : undefined);
    if (failure) announce(t(`error.${failure}`));
  };

  const complete = async (task: Task, together: boolean) => {
    if (!homeId || running.current.has(task.id)) return;
    running.current.add(task.id);
    // Yanıtı kaybolan istek kaydedilmiş olabilir; aynı seçimle yeniden dokununca da kimliği korunur.
    const last = states[task.id];
    const lost = last?.status === 'failed' ? last.attempt : undefined;
    const attempt =
      lost?.dueOn === task.due_on && lost.together === together
        ? lost
        : { dueOn: task.due_on, together, requestId: uuid.v4() };
    setState(task.id, { status: 'busy' });

    const result = await completeTask(task.id, attempt);
    if (result.ok) {
      const { last_completion: completion, status } = result.task;
      const others = latestList.current?.tasks.filter(({ id }) => id !== task.id) ?? [];
      tasks.apply(homeId, { task: result.task });
      if (completion) announceResult(doneBy(completion));
      if (status === 'done' && countRemaining(others) === 0) {
        announceResult(t('today.allDone.title'));
      }
      if (task.repeat === 'as_needed') {
        setState(task.id, { status: 'filled' });
        await new Promise((resolve) => setTimeout(resolve, FILLED_MS));
      }
      setState(task.id);
    } else {
      showFailure(task.id, settle(homeId, task.id, result.failure), attempt);
    }
    running.current.delete(task.id);
  };

  const undo = async (task: Task, { id }: Completion) => {
    if (!homeId || running.current.has(id)) return;
    running.current.add(id);
    setState(id, { status: 'busy' });
    const result = await undoCompletion(id);
    if (result.ok) {
      tasks.apply(homeId, { task: result.task });
      announceResult(t('task.undone'));
      setState(id);
    } else {
      showFailure(id, settle(homeId, task.id, result.failure));
    }
    running.current.delete(id);
  };

  return {
    complete: (task: Task, together: boolean) => void complete(task, together),
    undo: (task: Task, completion: Completion) => void undo(task, completion),
    undoState: (completion: Completion) => states[completion.id],
    /** Görev bu arada tamamlandıysa ya da günü değiştiyse eski hata geçersizdir. */
    completeState: (task: Task) => {
      const state = states[task.id];
      const outdated =
        state?.status === 'failed' &&
        (task.status === 'done' || state.attempt?.dueOn !== task.due_on);
      return outdated ? undefined : state;
    },
  };
}

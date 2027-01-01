import { uuid } from 'expo';
import { useEffect, useRef, useState } from 'react';

import { announce, announceResult } from '@/components/announce';
import { useTranslation } from '@/i18n';
import { useDoneBy } from '@/i18n/use-done-by';
import {
  completeTask,
  thankCompletion,
  undoCompletion,
  type Completion,
  type CompletionAttempt,
  type Task,
  type TaskFailure,
  type TaskList,
} from '@/lib/tasks';
import { countRemaining } from '@/lib/today';

import { useTasks } from './use-tasks';

/** "Gerektiğinde" görevin dolu dairesi bu kadar görünür; bu sırada ikinci kayıt açılamaz. */
const FILLED_MS = 1_000;

/** Dokunulduğu andaki liste; isteğin sonradan kaydedilip kaydedilmediği buna bakarak anlaşılır. */
type Attempt = CompletionAttempt & { today: string; known: string[] };

const completionsOf = ({ completed_today: today, last_completion: last }: Task) =>
  last ? [...today, last] : today;

/** Görevde, dokunuştan sonra oluşmuş ve bu isteğe uyan bir kayıt var mı? */
const isRecorded = (task: Task, { known, today, together }: Attempt) =>
  completionsOf(task).some(
    (item) =>
      !known.includes(item.id) &&
      item.completed_on >= today &&
      item.together === together &&
      item.people.some(({ is_me }) => is_me),
  );

/**
 * Yanıtı kaybolan isteğin sonucu artık belli mi: kaydı listede, işin günü değişmiş ya da görev yok.
 * Kimliği yeniden kullanılmaz; sunucu o kimliğe yeni kayıt açmazdı (H11.6).
 */
function isOver(attempt: Attempt, taskId: string, list: TaskList) {
  const task = list.tasks.find(({ id }) => id === taskId);
  return (
    !task ||
    attempt.today !== list.today ||
    attempt.dueOn !== task.due_on ||
    isRecorded(task, attempt)
  );
}

type RowFailure = 'offline' | 'unexpected' | 'undoExpired' | 'thanksExpired';

/** Hatanın metni */
export const failureText = (failure: RowFailure) =>
  failure === 'thanksExpired' ? ('thanks.expired' as const) : (`error.${failure}` as const);

/** Teşekkürün durumu, aynı kaydın geri alma durumundan ayrıdır. */
const THANKS = 'thanks-';
const thanksKey = ({ id }: Completion) => `${THANKS}${id}`;

export type RowState =
  | { status: 'busy' }
  /** Az önce tamamlanan "Gerektiğinde" görev */
  | { status: 'filled' }
  /** `attempt` tamamlama isteğidir; yeniden denemede aynısı gider. */
  | { status: 'failed'; failure: RowFailure; attempt?: Attempt };

/**
 * "Bugün"ün tamamlama, geri alma ve teşekkür istekleri. Her satırın durumu ayrıdır: tamamlamada
 * görevin, öbürlerinde tamamlamanın kimliğiyle saklanır.
 */
export function useTaskActions(homeId: string | undefined) {
  const { t } = useTranslation();
  const doneBy = useDoneBy();
  const tasks = useTasks();
  const [states, setStates] = useState<Record<string, RowState | undefined>>({});
  const [checkedList, setCheckedList] = useState(tasks.list);
  if (tasks.list && tasks.list !== checkedList) {
    const { list } = tasks;
    setCheckedList(list);
    setStates((current) =>
      Object.fromEntries(
        Object.entries(current).filter(
          ([id, state]) =>
            state?.status !== 'failed' ||
            // Oyun kapandıysa teşekkürün hatası, yeniden açılınca geri gelmez.
            (id.startsWith(THANKS) ? list.game_enabled : !state.attempt || !isOver(state.attempt, id, list)),
        ),
      ),
    );
  }
  const [arrangement, setArrangement] = useState(tasks.arrangement);
  if (tasks.arrangement !== arrangement) {
    setArrangement(tasks.arrangement);
    // Teşekkür süresinin dolduğu bir kez yazar; liste yeniden dizilince kalkar.
    setStates((current) =>
      Object.fromEntries(
        Object.entries(current).filter(
          ([, state]) => state?.status !== 'failed' || state.failure !== 'thanksExpired',
        ),
      ),
    );
  }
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
      case 'outdated':
        tasks.refreshQuietly.current();
        return null;
      case 'undoExpired':
        tasks.refreshQuietly.current();
        return 'undoExpired';
      case 'thanksExpired':
        tasks.refreshQuietly.current();
        return 'thanksExpired';
      case 'homeChanged':
        tasks.refreshAll();
        return 'unexpected';
      default:
        return failure;
    }
  };

  const showFailure = (id: string, failure: RowFailure | null, attempt?: Attempt) => {
    setState(id, failure ? { status: 'failed', failure, attempt } : undefined);
    if (failure) announce(t(failureText(failure)));
  };

  const complete = async (task: Task, together: boolean) => {
    if (!homeId || !tasks.list || running.current.has(task.id)) return;
    tasks.touch();
    running.current.add(task.id);
    // Yanıtı kaybolan istek kaydedilmiş olabilir; aynı seçimle yeniden dokununca da kimliği korunur.
    const last = states[task.id];
    const lost = last?.status === 'failed' ? last.attempt : undefined;
    const retried = lost?.together === together ? lost : undefined;
    const fresh = (): Attempt => ({
      dueOn: task.due_on,
      together,
      requestId: uuid.v4(),
      today: tasks.list!.today,
      known: completionsOf(task).map(({ id }) => id),
    });
    let attempt = retried ?? fresh();
    setState(task.id, { status: 'busy' });

    let result = await completeTask(task.id, attempt);
    if (result.ok && retried && result.task.status !== 'done' && !isRecorded(result.task, retried)) {
      // İlk istek kaydedilmiş, kaydı biz görmeden geri alınmış: bu dokunuş yeni bir tamamlamadır.
      attempt = fresh();
      result = await completeTask(task.id, attempt);
    }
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
      const failure = settle(homeId, task.id, result.failure);
      // Kayıt, canlı haberle yanıttan önce listeye gelmiş olabilir.
      const list = latestList.current;
      showFailure(task.id, list && isOver(attempt, task.id, list) ? null : failure, attempt);
    }
    running.current.delete(task.id);
  };

  const undo = async (task: Task, { id }: Completion) => {
    if (!homeId || running.current.has(id)) return;
    tasks.touch();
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

  const thank = async (task: Task, completion: Completion) => {
    const key = thanksKey(completion);
    if (!homeId || running.current.has(key)) return;
    tasks.touch();
    running.current.add(key);
    setState(key, { status: 'busy' });
    const result = await thankCompletion(completion.id);
    if (result.ok) {
      tasks.apply(homeId, { task: result.task });
      announceResult(t('thanks.sent'));
      setState(key);
    } else {
      showFailure(key, settle(homeId, task.id, result.failure));
    }
    running.current.delete(key);
  };

  return {
    complete: (task: Task, together: boolean) => void complete(task, together),
    undo: (task: Task, completion: Completion) => void undo(task, completion),
    undoState: (completion: Completion) => states[completion.id],
    thank: (task: Task, completion: Completion) => void thank(task, completion),
    thanksState: (completion: Completion) => states[thanksKey(completion)],
    completeState: (task: Task) => states[task.id],
  };
}

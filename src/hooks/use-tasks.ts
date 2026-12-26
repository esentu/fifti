import { useFocusEffect } from 'expo-router';
import { createContext, use, useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import type { RequestFailure } from '@/lib/call-function';
import { getTasks, type Task, type TaskList } from '@/lib/tasks';

import type { useHomeState } from './use-home';

/** Görevlerin göründüğü sekmeler */
export type TaskPlace = 'today' | 'tasks';

/** Görev formunun sonucu; formun açıldığı sekmede bir kez görünür. */
export type TaskNotice =
  | { place: TaskPlace; kind: 'added' | 'saved'; task: Task }
  | { place: TaskPlace; kind: 'deleted' }
  | { place: TaskPlace; kind: 'taskDeleted' };

type Stored = {
  homeId: string;
  list: TaskList | null;
  error: RequestFailure | null;
  notice: TaskNotice | null;
};

type Tasks = ReturnType<typeof useTasksState>;

export const TasksContext = createContext<Tasks | null>(null);

export function useTasks(): Tasks {
  const tasks = use(TasksContext);
  if (!tasks) throw new Error('useTasks, evi olan kişinin ekranlarında kullanılmalı.');
  return tasks;
}

/** Sekme açılınca liste yenilenir, sekmeden çıkınca formun sonucu kalkar. */
export function useTaskTab(place: TaskPlace): Tasks {
  const tasks = useTasks();
  const { refreshQuietly, clearNotice } = tasks;
  useFocusEffect(
    useCallback(() => {
      refreshQuietly.current();
      return () => clearNotice.current(place);
    }, [refreshQuietly, clearNotice, place]),
  );
  return tasks;
}

/**
 * Evin görev listesi. Evi olan kişinin düzeninde bir kez kurulur; "Bugün", "Görevler" ve görev formu
 * aynı listeyi kullanır. Liste ait olduğu evle saklanır: ev değişince eskisi hiç görünmez.
 */
export function useTasksState(home: ReturnType<typeof useHomeState>) {
  const homeId = home.household?.id;
  const [stored, setStored] = useState<Stored | null>(null);
  const [pulling, setPulling] = useState(false);
  const currentHome = useRef(homeId);
  // Yeni okuma ya da kaydedilen değişiklik, daha önce başlamış okumanın geç yanıtını geçersiz kılar.
  const latestRead = useRef(0);

  const update = (forHome: string, change: (current: Stored) => Partial<Stored>) => {
    if (forHome !== currentHome.current) return;
    setStored((previous) => {
      const current =
        previous?.homeId === forHome
          ? previous
          : { homeId: forHome, list: null, error: null, notice: null };
      return { ...current, ...change(current) };
    });
  };

  const read = async (reason: 'pull' | 'quiet') => {
    if (!homeId) return;
    const run = ++latestRead.current;
    if (reason === 'pull') {
      setPulling(true);
      update(homeId, () => ({ error: null, notice: null }));
    }
    const result = await getTasks();
    if (run !== latestRead.current) return;
    setPulling(false);

    if (result.ok && result.household_id === homeId) {
      const { ok: _ok, ...list } = result;
      update(homeId, () => ({ list, error: null }));
      return;
    }
    // Kişi bu evden ayrılmış ya da başka bir eve geçmiş olabilir.
    if (result.ok || result.failure === 'homeChanged') home.refreshQuietly.current();
    const error = !result.ok && result.failure === 'offline' ? 'offline' : 'unexpected';
    update(homeId, () => ({ error }));
  };

  // Dinleyiciler bir kez kurulur ama hep son çizimdeki işlevi çağırır.
  const refreshQuietly = useRef(() => {});
  const clearNotice = useRef((_place: TaskPlace) => {});
  useEffect(() => {
    currentHome.current = homeId;
    refreshQuietly.current = () => void read('quiet');
    clearNotice.current = (place) => {
      if (!homeId) return;
      update(homeId, ({ notice }) => ({ notice: notice?.place === place ? null : notice }));
    };
  });

  useEffect(() => refreshQuietly.current(), [homeId]);

  useEffect(() => {
    let wasInBackground = false;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') wasInBackground = true;
      if (state !== 'active' || !wasInBackground) return;
      wasInBackground = false;
      refreshQuietly.current();
    });
    return () => subscription.remove();
  }, []);

  /** Sunucunun döndürdüğü değişikliği hemen gösterir, sonra listeyi yeniden okur. */
  const apply = (
    forHome: string,
    { task, removedId, notice }: { task?: Task; removedId?: string; notice?: TaskNotice },
  ) => {
    update(forHome, ({ list, notice: current }) => {
      if (!list) return { notice: notice ?? current };
      let tasks = list.tasks.filter(({ id }) => id !== removedId);
      if (task) {
        const known = tasks.some(({ id }) => id === task.id);
        tasks = known ? tasks.map((old) => (old.id === task.id ? task : old)) : [...tasks, task];
      }
      return { list: { ...list, tasks }, notice: notice ?? current };
    });
    refreshQuietly.current();
  };

  const current = stored?.homeId === homeId ? stored : null;
  return {
    list: current?.list ?? null,
    error: current?.error ?? null,
    notice: current?.notice ?? null,
    pulling,
    refresh: () => void read('pull'),
    refreshQuietly,
    clearNotice,
    apply,
    /** Üyeler ya da görevler ekrandakinden farklı çıktı. */
    refreshAll: () => {
      home.refreshQuietly.current();
      refreshQuietly.current();
    },
  };
}

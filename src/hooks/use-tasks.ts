import { useFocusEffect } from 'expo-router';
import { createContext, use, useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import type { RequestFailure } from '@/lib/call-function';
import { onLiveChange } from '@/lib/live-updates';
import { getTasks, type Task, type TaskList } from '@/lib/tasks';

import type { useHomeState } from './use-home';

/** Görevlerin göründüğü sekmeler */
export type TaskPlace = 'today' | 'tasks';

/** Görev formunun ya da tamamlamanın sonucu; ait olduğu sekmede, sekmeden çıkılana kadar görünür. */
export type TaskNotice =
  | { place: TaskPlace; kind: 'added' | 'saved'; task: Task }
  | { place: TaskPlace; kind: 'deleted' }
  | { place: TaskPlace; kind: 'taskDeleted' }
  | { place: TaskPlace; kind: 'memberLeft' };

/** Gün bittiği hâlde yeni günün listesi gelmediyse bu aralıkla yeniden istenir. */
const NEW_DAY_RETRY_MS = 60_000;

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

/** Sekme açılınca liste yenilenir ve baştan dizilir, sekmeden çıkınca formun sonucu kalkar. */
export function useTaskTab(place: TaskPlace): Tasks {
  const tasks = useTasks();
  const { refreshQuietly, clearNotice, rearrange } = tasks;
  useFocusEffect(
    useCallback(() => {
      rearrange();
      refreshQuietly.current();
      return () => clearNotice.current(place);
    }, [refreshQuietly, clearNotice, rearrange, place]),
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
  /** Artınca "Bugün" satırları baştan dizer; öbür yenilemelerde satırlar yerinden oynamaz. */
  const [arrangement, setArrangement] = useState(0);
  const rearrange = useCallback(() => setArrangement((count) => count + 1), []);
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
      if (reason === 'pull') rearrange();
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
      rearrange();
      refreshQuietly.current();
    });
    return () => subscription.remove();
  }, [rearrange]);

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

  const { refreshQuietly: refreshHome } = home;
  useEffect(
    () =>
      onLiveChange((change) => {
        if (change === 'all') refreshHome.current();
        refreshQuietly.current();
      }),
    [refreshHome],
  );

  const current = stored?.homeId === homeId ? stored : null;
  const list = current?.list ?? null;

  // Gün evin saatiyle değişir; yeni günün listesi sunucudan okunur (H11.9).
  useEffect(() => {
    if (!list) return;
    const left = Date.parse(list.day_ends_at) - Date.now();
    let timer: ReturnType<typeof setTimeout>;
    // Okuma başarılı olunca liste değişir ve sayaç baştan kurulur; başarısızsa yeniden denenir.
    // Telefonun saati ileriyse sunucunun günü henüz bitmemiştir, hemen sorulmaz.
    const readAfter = (ms: number) => {
      timer = setTimeout(() => {
        refreshQuietly.current();
        readAfter(NEW_DAY_RETRY_MS);
      }, ms);
    };
    readAfter(left > 0 ? left : NEW_DAY_RETRY_MS);
    return () => clearTimeout(timer);
  }, [list]);

  return {
    list,
    error: current?.error ?? null,
    notice: current?.notice ?? null,
    pulling,
    refresh: () => void read('pull'),
    refreshQuietly,
    clearNotice,
    arrangement,
    rearrange,
    apply,
    /** Üyeler ya da görevler ekrandakinden farklı çıktı. */
    refreshAll: () => {
      home.refreshQuietly.current();
      refreshQuietly.current();
    },
  };
}

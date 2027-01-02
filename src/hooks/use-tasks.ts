import { useFocusEffect, useIsFocused } from 'expo-router';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import type { RequestFailure } from '@/lib/call-function';
import { onLiveChange } from '@/lib/live-updates';
import { getTasks, type Task, type TaskList } from '@/lib/tasks';

import { useAppReturn } from './use-app-return';
import type { useHomeState } from './use-home';
import { useNewDay } from './use-new-day';
import { useSwapResults, type SwapOutcome } from './use-swap-results';

/** Görevlerin göründüğü sekmeler */
export type TaskPlace = 'today' | 'tasks';

/** Mesajın yeri: sekme ya da görev formundaki "Takas" kartı */
export type NoticeSpot = TaskPlace | 'form';

/** Bir formun ya da işlemin sonucu; ait olduğu ekranda, ekrandan çıkılana kadar görünür. */
export type TaskNotice =
  | { place: TaskPlace; kind: 'added' | 'saved'; task: Task }
  | { place: TaskPlace; kind: 'deleted' }
  | { place: TaskPlace; kind: 'taskDeleted' }
  | { place: TaskPlace; kind: 'memberLeft' }
  /** "Evin haftası" ya da ödül formu açıkken oyunlaştırma kapatıldı */
  | { place: 'today'; kind: 'gameOff' }
  /** Takas isteği gönderildi ya da açılan iş bu sırada takasa uygun olmaktan çıktı */
  | { place: NoticeSpot; kind: 'swapSent'; taskId: string }
  | { place: NoticeSpot; kind: 'swapChanged' }
  /** Gönderilen isteğin "Bugün" kapalıyken gelen sonucu */
  | { place: 'today'; kind: 'swapResult'; outcome: SwapOutcome };

/** "İstek gönderildi", istek yanıt beklediği sürece doğrudur; kapanınca sonuçla çelişmesin diye kalkar. */
const heldNotice = (notice: TaskNotice | null, { swaps }: TaskList) =>
  notice?.kind === 'swapSent' &&
  swaps &&
  !swaps.outgoing.some(({ give }) => give.task_id === notice.taskId)
    ? null
    : notice;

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
  const { refreshQuietly, clearNotice, openTab, showPlace } = tasks;
  const focused = useIsFocused();
  // Uygulamanın ilk ekranında `useFocusEffect` geç çalışabilir; ilk liste onu beklemez.
  useLayoutEffect(() => {
    if (!focused) return;
    const leave = showPlace(place);
    const clear = () => clearNotice.current(place);
    return () => {
      leave();
      clear();
    };
  }, [focused, showPlace, clearNotice, place]);
  useFocusEffect(
    useCallback(() => {
      openTab(place);
      refreshQuietly.current();
    }, [refreshQuietly, openTab, place]),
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
  const results = useSwapResults();
  const { clearSeen, collect, reopen } = results;
  const rearrange = useCallback(() => {
    setArrangement((count) => count + 1);
    clearSeen();
  }, [clearSeen]);
  /** Uygulama öne geldi, kişi ekrana henüz dokunmadı: ilk güncel liste de baştan dizilir (H28.1). */
  const untouched = useRef(false);
  /**
   * Oyunlaştırma sekme açılırken ya da bu telefondan açıldı ama listesi henüz gelmedi. Kişi ekrana
   * dokunmadıysa puanlar o listeyle gelir; eşin açtığı oyun satırları kaydırmaz (H32.8).
   */
  const awaitsGame = useRef(false);
  const shownGame = useRef(false);
  /** Sekme açıldığından beri ekrana dokunuldu. */
  const touched = useRef(false);
  /** Sekme açıldı, kişi dokunmadı ve ilk liste henüz gelmedi: takas isteği o listeyle gelir. */
  const opening = useRef(true);
  /** Aynısı ev bilgisi için: eşin ayrıldığı o yanıttan öğrenilirse davet kartı hemen gelir. */
  const awaitsHome = useRef(true);
  const touch = useCallback(() => {
    touched.current = true;
    untouched.current = false;
    awaitsGame.current = false;
    opening.current = false;
    awaitsHome.current = false;
  }, []);
  const openPlace = useRef<TaskPlace | null>(null);
  const shownList = useRef<TaskList | null>(null);
  /** Takas sonuçlarını "Bugün" açıksa gösterir; `first`: kişi dokunmadı, üstteki kutuya yazılabilir. */
  const showResults = useRef((_list: TaskList, _first: boolean) => {});
  const openTab = useCallback(
    (place: TaskPlace) => {
      rearrange();
      touched.current = false;
      awaitsGame.current = true;
      opening.current = true;
      awaitsHome.current = true;
      if (place !== 'today') return;
      reopen();
      if (shownList.current) showResults.current(shownList.current, true);
    },
    [rearrange, reopen],
  );
  const showPlace = useCallback((place: TaskPlace) => {
    openPlace.current = place;
    return () => {
      // Yeni sekme eskisi kapanmadan açılmış olabilir.
      if (openPlace.current === place) openPlace.current = null;
    };
  }, []);
  const currentHome = useRef(homeId);
  // Yeni okuma ya da kaydedilen değişiklik, daha önce başlamış okumanın geç yanıtını geçersiz kılar.
  const latestRead = useRef(0);
  /** Liste her okunurken çağrılır; evin haftası da onunla birlikte yenilenir. */
  const readListeners = useRef(new Set<() => void>());
  const onRead = useCallback((listener: () => void) => {
    const listening = readListeners.current;
    listening.add(listener);
    return () => void listening.delete(listener);
  }, []);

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
    readListeners.current.forEach((listener) => listener());
    if (reason === 'pull') {
      setPulling(true);
      update(homeId, () => ({ error: null, notice: null }));
    }
    const result = await getTasks();
    if (run !== latestRead.current) return;
    setPulling(false);

    if (result.ok && result.household_id === homeId) {
      const { ok: _ok, ...list } = result;
      const before = shownList.current;
      update(homeId, ({ notice }) => ({ list, error: null, notice: heldNotice(notice, list) }));
      const first = untouched.current || opening.current;
      const gameCame = awaitsGame.current && list.game_enabled && !shownGame.current;
      const swapCame =
        first &&
        !!list.swaps?.incoming.some(
          ({ id }) => !before?.swaps?.incoming.some((known) => known.id === id),
        );
      const newDay = !!before && before.today !== list.today;
      if (reason === 'pull' || untouched.current || gameCame || swapCame || newDay) rearrange();
      showResults.current(list, first);
      untouched.current = false;
      opening.current = false;
      awaitsGame.current = false;
      shownGame.current = list.game_enabled;
      return;
    }
    // Kişi bu evden ayrılmış ya da başka bir eve geçmiş olabilir.
    if (result.ok || result.failure === 'homeChanged') home.refreshQuietly.current();
    const error = !result.ok && result.failure === 'offline' ? 'offline' : 'unexpected';
    update(homeId, () => ({ error }));
  };

  // Dinleyiciler bir kez kurulur ama hep son çizimdeki işlevi çağırır.
  const refreshQuietly = useRef(() => {});
  const clearNotice = useRef((_place: NoticeSpot) => {});
  useEffect(() => {
    currentHome.current = homeId;
    refreshQuietly.current = () => void read('quiet');
    clearNotice.current = (place) => {
      if (!homeId) return;
      update(homeId, ({ notice }) => ({ notice: notice?.place === place ? null : notice }));
    };
  });

  useEffect(() => refreshQuietly.current(), [homeId]);

  const refreshOnReturn = useRef(() => {
    rearrange();
    reopen();
    untouched.current = true;
    awaitsHome.current = true;
    refreshQuietly.current();
  });
  useAppReturn(refreshOnReturn);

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

  /** Takas isteklerinin yanıtı listenin tamamıdır. */
  const replace = (forHome: string, list: TaskList, notice?: TaskNotice) => {
    if (list.household_id === forHome) {
      update(forHome, (current) => ({
        list,
        error: null,
        notice: heldNotice(notice ?? current.notice, list),
      }));
    }
    refreshQuietly.current();
  };

  const { household } = home;
  const lastHome = useRef(household);
  useEffect(() => {
    const before = lastHome.current;
    if (before === household) return;
    lastHome.current = household;
    const partnerLeft =
      before?.id === household?.id && before?.members.length === 2 && household?.members.length === 1;
    if (partnerLeft && awaitsHome.current) rearrange();
    awaitsHome.current = false;
  }, [household, rearrange]);

  const { refreshQuietly: refreshHome } = home;
  useEffect(
    () =>
      onLiveChange((change, gameSaved) => {
        if (change === 'expenses') return;
        // Kişi ayarı kaydedip "Bugün"e yanıttan önce dönmüş olabilir.
        if (gameSaved && !touched.current) awaitsGame.current = true;
        if (change === 'all') refreshHome.current();
        refreshQuietly.current();
      }),
    [refreshHome],
  );

  const current = stored?.homeId === homeId ? stored : null;
  const list = current?.list ?? null;

  // Sekmenin açılışı `useEffect`te çalışır ve bunları okur; o yüzden önce yazılır.
  useLayoutEffect(() => {
    shownList.current = list;
    showResults.current = (fresh, first) => {
      if (openPlace.current !== 'today') return;
      // Son okuma başarılıysa listenin eski hatası kalkmıştır.
      const taken =
        heldNotice(current?.notice ?? null, fresh)?.place === 'today' ||
        !!home.message?.retry ||
        (fresh === list && !!current?.error);
      const outcome = collect(fresh, !first ? 'bar' : taken ? 'wait' : 'box');
      if (!outcome) return;
      update(fresh.household_id, () => ({ notice: { place: 'today', kind: 'swapResult', outcome } }));
    };
  });

  useNewDay(list, refreshQuietly);

  return {
    list,
    error: current?.error ?? null,
    notice: current?.notice ?? null,
    pulling,
    refresh: () => void read('pull'),
    refreshQuietly,
    clearNotice,
    arrangement,
    /** Satırları ve kartları baştan dizer. */
    rearrange,
    openTab,
    showPlace,
    onRead,
    /** Kişi "Bugün"e dokundu ya da kaydırdı; satırlar artık parmağın altından kaymaz. */
    touch,
    apply,
    replace,
    /** Haber çubuğunda gösterilecek takas sonuçları */
    swapResults: results,
    /** Oyunlaştırmanın kapandığı başka bir yanıttan öğrenildi; puanlar listeyi beklemeden kalkar. */
    turnGameOff: (forHome: string) => {
      shownGame.current = false;
      update(forHome, ({ list }) => ({ list: list && { ...list, game_enabled: false } }));
    },
    /** Üyeler ya da görevler ekrandakinden farklı çıktı. */
    refreshAll: () => {
      home.refreshQuietly.current();
      refreshQuietly.current();
    },
  };
}

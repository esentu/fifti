import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { createContext, use, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { RequestFailure } from '@/lib/call-function';
import { getHomeWeek, type HomeWeek, type OpenWeek } from '@/lib/week';

import type { useHomeState } from './use-home';
import { useNewDay } from './use-new-day';
import { useTasks, type useTasksState } from './use-tasks';

/** Ödül formunun sonucu; "Evin haftası"ndan çıkılana ya da ödül değişene kadar görünür. */
export type WeekNotice = { kind: 'saved' | 'removed' | 'locked' };

type Stored = {
  homeId: string;
  /** Oyunlaştırma kapalıyken null */
  week: OpenWeek | null;
  /** null: bilinmiyor; hafta okunamadı */
  hasReward: boolean | null;
  error: RequestFailure | null;
  notice: WeekNotice | null;
};

/** Ödül kartında görünen; değişince formun sonucu artık doğru olmayabilir. */
const rewardState = (week: OpenWeek | null) =>
  week && JSON.stringify([week.reward, week.reward_locked, week.opened_rewards]);

/** Form, kilidi haftadan önce öğrenebilir; "artık değişmez" bilgisi kilit açılınca kalkar. */
const noticeHolds = (notice: WeekNotice | null, before: OpenWeek | null, now: OpenWeek | null) =>
  notice?.kind === 'locked'
    ? !before?.reward_locked || !!now?.reward_locked
    : rewardState(before) === rewardState(now);

type Week = ReturnType<typeof useWeekState>;

export const WeekContext = createContext<Week | null>(null);

export function useWeek(): Week {
  const week = use(WeekContext);
  if (!week) throw new Error('useWeek, evi olan kişinin ekranlarında kullanılmalı.');
  return week;
}

/** "Evin haftası" açılınca bilgi yenilenir, ekrandan çıkınca formun sonucu kalkar. */
export function useWeekScreen(): Week {
  const week = useWeek();
  const { refreshOnOpen, clearNotice } = week;
  useFocusEffect(
    useCallback(() => {
      refreshOnOpen.current();
      return () => clearNotice.current();
    }, [refreshOnOpen, clearNotice]),
  );
  return week;
}

/**
 * Oyunlaştırma bu sırada kapatıldıysa "Evin haftası" ve ödül formu kapanır, "Bugün" nedenini yazar.
 * Üstünde başka ekran varsa ona dönülünce kapanır.
 */
export function useCloseWhenGameOff(homeId: string) {
  const router = useRouter();
  const focused = useIsFocused();
  const { list, apply } = useTasks();
  const off = list?.household_id === homeId && !list.game_enabled;
  const closing = useRef(false);
  useEffect(() => {
    if (!focused || !off || closing.current) return;
    closing.current = true;
    apply(homeId, { notice: { place: 'today', kind: 'gameOff' } });
    router.dismissTo('/today');
  });
}

/**
 * Evin haftası: hedef, ödül ve ev sağlığı. Evi olan kişinin düzeninde bir kez kurulur; "Bugün"deki
 * şerit, "Evin haftası" ve ödül formu aynı bilgiyi kullanır. Görev listesi her okunduğunda o da okunur;
 * birinin hatası öbürünü etkilemez. Oyunlaştırmanın açık olup olmadığını görev listesi söyler.
 */
export function useWeekState(
  home: ReturnType<typeof useHomeState>,
  { onRead, turnGameOff }: Pick<ReturnType<typeof useTasksState>, 'onRead' | 'turnGameOff'>,
) {
  const homeId = home.household?.id;
  const [stored, setStored] = useState<Stored | null>(null);
  const [pulling, setPulling] = useState(false);
  const currentHome = useRef(homeId);
  // Yeni okuma ya da kaydedilen değişiklik, daha önce başlamış okumanın geç yanıtını geçersiz kılar.
  const latestRead = useRef(0);

  const update = (forHome: string, change: (current: Stored) => Partial<Stored>) => {
    if (forHome !== currentHome.current) return;
    setStored((previous) => {
      const current: Stored =
        previous?.homeId === forHome
          ? previous
          : { homeId: forHome, week: null, hasReward: null, error: null, notice: null };
      return { ...current, ...change(current) };
    });
  };

  const show = (forHome: string, fresh: HomeWeek) => {
    const next = fresh.game_enabled ? fresh : null;
    update(forHome, ({ week, notice }) => ({
      week: next,
      hasReward: fresh.has_reward,
      error: null,
      notice: noticeHolds(notice, week, next) ? notice : null,
    }));
    if (!fresh.game_enabled) turnGameOff(forHome);
  };

  const read = async (reason: 'pull' | 'open' | 'quiet') => {
    if (!homeId) return;
    const run = ++latestRead.current;
    if (reason === 'pull') {
      setPulling(true);
      update(homeId, () => ({ error: null, notice: null }));
    }
    // Şerit gösterilemiyorken açılan ekran hatayla değil, yeniden deneyerek başlar.
    if (reason === 'open') update(homeId, ({ week, error }) => ({ error: week && error }));
    const result = await getHomeWeek();
    if (run !== latestRead.current) return;
    setPulling(false);

    if (result.ok && result.week.household_id === homeId) return show(homeId, result.week);
    // Kişi bu evden ayrılmış ya da başka bir eve geçmiş olabilir.
    if (result.ok || result.failure === 'homeChanged') home.refreshQuietly.current();
    const error = !result.ok && result.failure === 'offline' ? 'offline' : 'unexpected';
    update(homeId, () => ({ error, hasReward: null }));
  };

  // Dinleyiciler bir kez kurulur ama hep son çizimdeki işlevi çağırır.
  const refreshQuietly = useRef(() => {});
  const refreshOnOpen = useRef(() => {});
  const clearNotice = useRef(() => {});
  // `useLayoutEffect`: görev listesinin ilk okuması `useEffect`te başlar, o da kaçmaz.
  useLayoutEffect(() => {
    currentHome.current = homeId;
    refreshQuietly.current = () => void read('quiet');
    refreshOnOpen.current = () => void read('open');
    clearNotice.current = () => {
      if (homeId) update(homeId, () => ({ notice: null }));
    };
  });
  useLayoutEffect(() => onRead(() => refreshQuietly.current()), [onRead]);

  const current = stored?.homeId === homeId ? stored : null;
  const week = current?.week ?? null;
  // Yeni hafta da böyle gelir.
  useNewDay(week, refreshQuietly);

  return {
    week,
    /**
     * Evde bekleyen ya da açılmış ödül var mı; oyunlaştırma kapalıyken de bilinir (H32.5). Son okuma
     * başarısızsa ya da henüz bitmediyse null.
     */
    hasReward: current?.hasReward ?? null,
    error: current?.error ?? null,
    notice: current?.notice ?? null,
    pulling,
    refresh: () => void read('pull'),
    refreshQuietly,
    refreshOnOpen,
    clearNotice,
    /** Sunucunun döndürdüğü haftayı hemen gösterir, sonra yeniden okur. */
    apply: (forHome: string, fresh: HomeWeek, notice?: WeekNotice) => {
      show(forHome, fresh);
      if (notice) update(forHome, () => ({ notice }));
      refreshQuietly.current();
    },
    tell: (forHome: string, notice: WeekNotice) => {
      update(forHome, () => ({ notice }));
      refreshQuietly.current();
    },
  };
}

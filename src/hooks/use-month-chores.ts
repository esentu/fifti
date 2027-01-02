import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { RequestFailure } from '@/lib/call-function';
import { onLiveChange } from '@/lib/live-updates';
import type { LocalDate } from '@/lib/local-date';
import { getMonthChores, withMonth, withoutRaces, type MonthChores } from '@/lib/month-chores';

import { useAppReturn } from './use-app-return';
import type { useExpenses } from './use-expenses';
import type { useHome } from './use-home';
import { useNewDay } from './use-new-day';

type Stored = {
  homeId: string;
  /** Son yanıt; günün bitişi buradan okunur. */
  latest: MonthChores | null;
  /** Açılmış aylar; dönülünce hemen görünür, arkada yenilenir. */
  months: Record<LocalDate, MonthChores>;
  /** Yalnızca okunamadığı ayda görünür. */
  error: { month: LocalDate | undefined; kind: RequestFailure } | null;
};

/**
 * "Ayın özeti"ndeki biten işler. Bakılan ayı giderlerle paylaşır (H21.2), ama ayrı okunur: biri
 * okunamazsa öbürü görünür (H24.3). Bilgi ait olduğu evle saklanır ve ekran kapanınca bırakılır.
 */
export function useMonthChores(
  home: ReturnType<typeof useHome>,
  { month, viewed, learnToday }: ReturnType<typeof useExpenses>,
) {
  const homeId = home.household?.id;
  const [stored, setStored] = useState<Stored | null>(null);
  const [pulling, setPulling] = useState(false);
  const currentHome = useRef(homeId);
  // Yeni okuma, daha önce başlamış okumanın geç yanıtını geçersiz kılar (H24.5).
  const latestRead = useRef(0);
  const current = stored?.homeId === homeId ? stored : null;
  /** Son çizimdeki aylar */
  const shownMonths = useRef<Stored['months']>({});

  const update = (forHome: string, change: (current: Stored) => Partial<Stored>) => {
    if (forHome !== currentHome.current) return;
    setStored((previous) => {
      const current: Stored =
        previous?.homeId === forHome
          ? previous
          : { homeId: forHome, latest: null, months: {}, error: null };
      return { ...current, ...change(current) };
    });
  };

  const read = async (reason: 'pull' | 'quiet') => {
    if (!homeId) return;
    const run = ++latestRead.current;
    if (reason === 'pull') setPulling(true);
    update(homeId, ({ error }) => ({
      error: reason === 'pull' || error?.month !== month ? null : error,
    }));
    const result = await getMonthChores(viewed);
    if (run !== latestRead.current) return;
    setPulling(false);

    if (result.ok && result.household_id === homeId) {
      const { ok: _ok, ...fresh } = result;
      update(homeId, ({ months }) => ({
        latest: fresh,
        months: withMonth(months, fresh),
        error: null,
      }));
      learnToday(fresh.today);
      // Eski ay, kişi o zaman evde olmadığı için de ortak gelir; ayarın kapandığı haberi kaçtıysa
      // sonraki ayın eldeki kişi sayıları eskidir. Dönülmeden o ay da okunur (H25.5).
      const race = Object.values(shownMonths.current).find(
        (held) => held.view === 'race' && held.month > fresh.month,
      );
      if (fresh.view === 'race' || !race) return;
      const check = await getMonthChores(race.month);
      if (run !== latestRead.current || !check.ok || check.household_id !== homeId) return;
      const { ok: _checked, ...checked } = check;
      update(homeId, ({ months }) => ({ months: withMonth(months, checked) }));
      return;
    }
    // Kişi bu evden ayrılmış ya da başka bir eve geçmiş olabilir.
    if (result.ok || result.failure === 'homeChanged') home.refreshQuietly.current();
    const kind = !result.ok && result.failure === 'offline' ? 'offline' : 'unexpected';
    update(homeId, () => ({ error: { month, kind } }));
  };

  // Dinleyiciler bir kez kurulur ama hep son çizimdeki işlevi çağırır.
  const refreshQuietly = useRef(() => {});
  /** Ayar ya da üyeler değişmiş olabilir: öbür ayların kişi sayıları bırakılır (H25.5). */
  const refreshAll = useRef(() => {});
  useLayoutEffect(() => {
    currentHome.current = homeId;
    shownMonths.current = current?.months ?? {};
    refreshQuietly.current = () => void read('quiet');
    refreshAll.current = () => {
      if (homeId) update(homeId, ({ months }) => ({ months: withoutRaces(months, month) }));
      void read('quiet');
    };
  });

  // Ekran açılınca ve bakılan ay değişince
  useFocusEffect(
    useCallback(() => {
      if (homeId) refreshQuietly.current();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [homeId, month]),
  );
  useAppReturn(refreshAll);
  useEffect(
    () =>
      onLiveChange((change) => {
        if (change === 'all') refreshAll.current();
        if (change === 'tasks') refreshQuietly.current();
      }),
    [],
  );

  useNewDay(current?.latest ?? null, refreshQuietly);
  const error = current?.error;

  return {
    /** Bakılan ayın biten işleri; henüz gelmediyse null. */
    chores: (month && current?.months[month]) || null,
    error: error && error.month === month ? error.kind : null,
    pulling,
    refresh: () => void read('pull'),
  };
}

import { useFocusEffect } from 'expo-router';
import { createContext, use, useCallback, useEffect, useRef, useState } from 'react';

import type { RequestFailure } from '@/lib/call-function';
import { getExpenses, patchMonth, type Expense, type ExpenseMonth } from '@/lib/expenses';
import { addMonths, monthOf, type LocalDate } from '@/lib/local-date';

import type { useHomeState } from './use-home';

/** Gider formunun sonucu; "Giderler"den çıkılana ya da ay değişene kadar görünür. */
export type ExpenseNotice =
  | { kind: 'added'; day: LocalDate }
  | { kind: 'saved' }
  /** Gider başka aya geçti; kişi baktığı ayda kalır (H17.2). */
  | { kind: 'moved'; month: LocalDate }
  | { kind: 'deleted' }
  /** Diğer kişi bu sırada silmiş (E16) */
  | { kind: 'expenseDeleted' };

type Stored = {
  homeId: string;
  /** Bakılan geçmiş ay; null: içinde bulunulan ay, ay değişince kendiliğinden ilerler (H16.8). */
  viewed: LocalDate | null;
  /** Son yanıt; bugün ve ay sınırları hep buradan okunur. */
  latest: ExpenseMonth | null;
  /** Açılmış aylar; dönülünce hemen görünür, arkada yenilenir. */
  months: Record<LocalDate, ExpenseMonth>;
  error: RequestFailure | null;
  notice: ExpenseNotice | null;
};

type Expenses = ReturnType<typeof useExpensesState>;

export const ExpensesContext = createContext<Expenses | null>(null);

export function useExpenses(): Expenses {
  const expenses = use(ExpensesContext);
  if (!expenses) throw new Error('useExpenses, evi olan kişinin ekranlarında kullanılmalı.');
  return expenses;
}

/** Sekme açılınca bakılan ay yenilenir, sekmeden çıkınca formun sonucu kalkar. */
export function useExpensesTab(homeId: string | undefined): Expenses {
  const expenses = useExpenses();
  const { refreshQuietly, clearNotice } = expenses;
  useFocusEffect(
    useCallback(() => {
      // Sekme açıkken ev değişirse yeni evin giderleri okunur.
      if (homeId) refreshQuietly.current();
      return () => clearNotice.current();
    }, [homeId, refreshQuietly, clearNotice]),
  );
  return expenses;
}

/** Sunucunun izin verdiği en eski ay, içinde bulunulan aydan bu kadar geridedir (H15.7). */
const MONTHS_BACK = 12;

/**
 * Evin giderleri. Evi olan kişinin düzeninde bir kez kurulur; "Giderler" ile gider formu aynı bilgiyi
 * kullanır. İlk okuma sekme açılınca yapılır. Bilgi ait olduğu evle saklanır: ev değişince eskisi hiç
 * görünmez. `knownToday`: görev listesinden bilinen gün; giderler gelmeden ay adı yazılabilsin diye.
 */
export function useExpensesState(
  home: ReturnType<typeof useHomeState>,
  knownToday: LocalDate | undefined,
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
          : { homeId: forHome, viewed: null, latest: null, months: {}, error: null, notice: null };
      return { ...current, ...change(current) };
    });
  };

  const current = stored?.homeId === homeId ? stored : null;
  const latest = current?.latest ?? null;
  const viewed = current?.viewed ?? null;
  // Gün, görev listesinden daha önce öğrenilmiş olabilir.
  const today =
    latest && knownToday
      ? latest.today > knownToday
        ? latest.today
        : knownToday
      : (latest?.today ?? knownToday);
  const currentMonth = latest?.current_month ?? (knownToday && monthOf(knownToday));
  const firstMonth = latest?.first_month ?? (currentMonth && addMonths(currentMonth, -MONTHS_BACK));
  const month = viewed ?? currentMonth;

  const read = async (reason: 'pull' | 'quiet', of: LocalDate | null) => {
    if (!homeId) return;
    const run = ++latestRead.current;
    if (reason === 'pull') {
      setPulling(true);
      update(homeId, () => ({ error: null, notice: null }));
    }
    const result = await getExpenses(of);
    if (run !== latestRead.current) return;
    setPulling(false);

    if (result.ok && result.household_id === homeId) {
      const { ok: _ok, ...list } = result;
      update(homeId, ({ months }) => ({
        latest: list,
        months: { ...months, [list.month]: list },
        error: null,
      }));
      return;
    }
    // Kişi bu evden ayrılmış ya da başka bir eve geçmiş olabilir.
    if (result.ok || result.failure === 'homeChanged') home.refreshQuietly.current();
    const error = !result.ok && result.failure === 'offline' ? 'offline' : 'unexpected';
    update(homeId, () => ({ error }));
  };

  // Formun isteği sürerken ekran yeniden çizilir; hep son çizimdeki işlevler çağrılır.
  const readLatest = useRef(read);
  const refreshQuietly = useRef(async () => {});
  const clearNotice = useRef(() => {});
  useEffect(() => {
    currentHome.current = homeId;
    readLatest.current = read;
    refreshQuietly.current = () => read('quiet', viewed);
    clearNotice.current = () => {
      if (homeId) update(homeId, () => ({ notice: null }));
    };
  });

  /** İçinde bulunulan ay null ile saklanır. */
  const asViewed = (target: LocalDate) => (target === currentMonth ? null : target);

  const showMonth = (target: LocalDate) => {
    if (!homeId) return;
    const next = asViewed(target);
    update(homeId, () => ({ viewed: next, error: null, notice: null }));
    void read('quiet', next);
  };

  /** Sunucunun döndürdüğü değişikliği hemen gösterir, sonra ayı yeniden okur. */
  const apply = (
    forHome: string,
    {
      expense,
      removedId,
      notice,
      opens,
    }: {
      expense?: Expense;
      removedId?: string;
      notice?: ExpenseNotice;
      /** Bu ay açılır; verilmezse kişi baktığı ayda kalır. */
      opens?: LocalDate;
    },
  ) => {
    update(forHome, ({ months, notice: shown, viewed: before }) => ({
      months: Object.fromEntries(
        Object.entries(months).map(([key, list]) => [key, patchMonth(list, { expense, removedId })]),
      ),
      notice: notice ?? shown,
      viewed: opens ? asViewed(opens) : before,
    }));
    if (opens) void readLatest.current('quiet', asViewed(opens));
    else void refreshQuietly.current();
  };

  const list = (month && current?.months[month]) || null;

  return {
    /** Bakılan ay; gün hiç öğrenilmediyse yoktur. */
    month,
    /** Bakılan ayın giderleri; henüz gelmediyse null. */
    list,
    today,
    currentMonth,
    firstMonth,
    /** Giderler bir kez olsun geldi mi; seçilebilen en eski gün ve boş durum bundan bilinir. */
    latest,
    /** Yalnızca bakılan ayda arar: eşin başka aya aldığı giderin eski kopyası öbür aylarda kalabilir. */
    findExpense: (id: string) => list?.expenses.find((expense) => expense.id === id),
    error: current?.error ?? null,
    notice: current?.notice ?? null,
    pulling,
    refresh: () => void read('pull', viewed),
    refreshQuietly,
    clearNotice,
    showMonth,
    apply,
    /** Üyeler ya da giderler ekrandakinden farklı çıktı. */
    refreshAll: () => {
      home.refreshQuietly.current();
      void refreshQuietly.current();
    },
  };
}

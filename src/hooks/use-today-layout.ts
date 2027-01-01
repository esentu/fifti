import { useState } from 'react';

import { useTranslation } from '@/i18n';
import type { TaskList } from '@/lib/tasks';
import { arrange, countRemaining, keepInPlace, type TodayLayout } from '@/lib/today';

type Placed = {
  list: TaskList;
  arrangement: number;
  layout: TodayLayout;
  /** Liste dizilirken bekleyen iş yoktu; durum kartı görünebilir. */
  settled: boolean;
  /** Oyunlaştırma: açılınca liste yeniden dizilince, kapanınca hemen değişir (H32.8). */
  game: boolean;
  /**
   * Liste dizilirken var olan tamamlamalar. Teşekkürün yeri yalnızca bunlarda açılır; ekran açıkken
   * gelen tamamlama satırı büyütmez (H28.1).
   */
  known: ReadonlySet<string>;
};

const completionIds = ({ tasks }: TaskList) =>
  new Set(tasks.flatMap(({ completed_today: today }) => today.map(({ id }) => id)));

/**
 * "Bugün"deki satırların yeri. Liste yalnızca `arrangement` artınca, gün ya da ev değişince baştan
 * dizilir; arada gelen değişiklikler satırları parmağın altından kaydırmaz.
 */
export function useTodayLayout(list: TaskList | null, arrangement: number) {
  const { language } = useTranslation();
  const [placed, setPlaced] = useState<Placed | null>(null);
  if (!list) return null;
  if (placed?.list === list && placed.arrangement === arrangement) return placed;

  const sameList =
    placed?.arrangement === arrangement &&
    placed.list.household_id === list.household_id &&
    placed.list.today === list.today;
  const finished = countRemaining(list.tasks) === 0;
  const next: Placed = sameList
    ? {
        ...placed,
        list,
        layout: keepInPlace(placed.layout, list),
        settled: placed.settled && finished,
        game: placed.game && list.game_enabled,
      }
    : {
        list,
        arrangement,
        layout: arrange(list, language),
        settled: finished,
        game: list.game_enabled,
        known: completionIds(list),
      };
  // Bir önceki yerleşimden türediği için çizim sırasında saklanır.
  setPlaced(next);
  return next;
}

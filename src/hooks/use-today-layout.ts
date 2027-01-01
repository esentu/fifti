import { useState } from 'react';

import { useTranslation } from '@/i18n';
import type { Swap } from '@/lib/swaps';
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
  /**
   * Takas kartları. Yeni istek ancak liste yeniden dizilince kart olur; kapananın kartı da o zamana
   * kadar yerinde kalır. Açık isteğin son bilinen hâli saklanır.
   */
  incoming: Swap[];
  outgoing: Swap[];
  /** Liste dizilirken takas edilmiş olan işler; sonradan edilenin işareti satırı uzatamaz. */
  swapped: ReadonlySet<string>;
  /** Liste dizilirken evde tek kişi vardı; davet kartı görünebilir. */
  alone: boolean;
  /** İşlerin üstünde başka kart vardı; hafta şeridi en alttadır. */
  stripLast: boolean;
};

const latestOf = (cards: Swap[], open: Swap[] = []) =>
  cards.map((card) => open.find(({ id }) => id === card.id) ?? card);

const completionIds = ({ tasks }: TaskList) =>
  new Set(tasks.flatMap(({ completed_today: today }) => today.map(({ id }) => id)));

/**
 * "Bugün"deki satırların yeri. Liste yalnızca `arrangement` artınca, gün ya da ev değişince baştan
 * dizilir; arada gelen değişiklikler satırları parmağın altından kaydırmaz.
 */
export function useTodayLayout(list: TaskList | null, arrangement: number, alone: boolean) {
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
        incoming: latestOf(placed.incoming, list.swaps?.incoming),
        outgoing: latestOf(placed.outgoing, list.swaps?.outgoing),
      }
    : {
        list,
        arrangement,
        layout: arrange(list, language),
        settled: finished,
        game: list.game_enabled,
        known: completionIds(list),
        incoming: list.swaps?.incoming ?? [],
        outgoing: list.swaps?.outgoing ?? [],
        swapped: new Set(list.tasks.filter(({ turn }) => turn?.swapped).map(({ id }) => id)),
        alone,
        stripLast: alone || list.tasks.length === 0 || !!list.swaps?.incoming.length,
      };
  // Bir önceki yerleşimden türediği için çizim sırasında saklanır.
  setPlaced(next);
  return next;
}

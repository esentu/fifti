import type { Completion, CompletionGame } from '@/lib/tasks';
import { formatCount } from '@/lib/money';

import { useTranslation } from './index';
import { useDoneBy } from './use-done-by';

/** Oyunlaştırma açıkken görünen puan yazıları */
export function usePoints() {
  const { t, language } = useTranslation();
  const doneBy = useDoneBy();
  /** "1 puan", "1.250 puan"; "1 point", "2 points" */
  const count = (points: number) =>
    t(points === 1 ? 'points.count.one' : 'points.count.other', {
      count: formatCount(points, language),
    });
  /** "Sen yaptın, 10 puan". Puansız işte yalnızca kimin yaptığı; sınırın dolduğu ayrıca yazar. */
  const label = (done: string, points: number) =>
    points > 0 ? t('task.points.label', { done, points: count(points) }) : done;
  return {
    count,
    label,
    /** Teşekkür alan kişi "Sen yaptın" yerine bunu görür (H28.4). */
    doneBy: (completion: Completion, game: CompletionGame | null) =>
      game?.thanks === 'received' ? t('thanks.received') : doneBy(completion),
  };
}

import { DIFFICULTY_POINTS, type Difficulty } from '@/lib/tasks';
import type { LocalDate } from '@/lib/local-date';

import { useTranslation } from './index';
import { useFormatDay } from './use-format-day';
import { usePoints } from './use-points';

/** Takas edilecek işin gün ve zorluk yazıları */
export function useSwapTexts() {
  const { t, language } = useTranslation();
  const formatDay = useFormatDay();
  const points = usePoints();
  return {
    /** Tek başına duran gün: "Bugün", "31 Aralık Perşembe" */
    day: (day: LocalDate, today: LocalDate) => {
      const text = formatDay(day, today);
      return text.charAt(0).toLocaleUpperCase(language) + text.slice(1);
    },
    /** "Zor", oyunlaştırma açıkken "Zor, 20 puan" */
    difficulty: (difficulty: Difficulty, game: boolean) => {
      const label = t(`task.difficulty.${difficulty}`);
      if (!game) return label;
      return t('swap.difficulty', {
        difficulty: label,
        points: points.count(DIFFICULTY_POINTS[difficulty]),
      });
    },
    /** Cümle içindeki hâli: "zor, 20 puan" */
    spoken: (text: string) => text.toLocaleLowerCase(language),
  };
}

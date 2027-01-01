import { formatCount } from '@/lib/money';
import type { OpenWeek } from '@/lib/week';

import { useTranslation } from './index';
import { usePoints } from './use-points';

/** Sayı ile birimi ayrı satırlara düşmez; sığmıyorsa yazı küçülür. */
const unbroken = (text: string) => text.replace(/ /g, '\u00a0');

/** Haftanın hedefi ve ev sağlığı; `spoken` ekran okuyucunun okuduğu hâldir, "/" okunmaz. */
export function useWeekTexts() {
  const { t, language } = useTranslation();
  const points = usePoints();
  const number = (value: number) => formatCount(value, language);
  return {
    /** "35 / 52 puan"; hedef yoksa "15 puan" */
    progress: ({ points: earned, goal }: Pick<OpenWeek, 'points' | 'goal'>) =>
      unbroken(
        goal === null
          ? points.count(earned)
          : t('week.progress', { points: number(earned), goal: number(goal) }),
      ),
    spokenProgress: ({ points: earned, goal }: Pick<OpenWeek, 'points' | 'goal'>) =>
      goal === null
        ? points.count(earned)
        : t('week.progressLabel', { points: number(earned), goal: number(goal) }),
    /** Bugün dahil kalan gün */
    daysLeft: (days: number) =>
      days === 1 ? t('week.lastDay') : t('week.daysLeft', { count: number(days) }),
    health: (value: number) => unbroken(t('health.value', { value })),
    spokenHealth: (value: number) => t('health.valueLabel', { value }),
    waiting: (count: number) =>
      count === 0
        ? t('health.none')
        : t(count === 1 ? 'health.waiting.one' : 'health.waiting.other', { count: number(count) }),
  };
}

/** Parçaları tek cümle gibi okutur: aradaki nokta virgülden önce kalmaz. */
export const spokenParts = (parts: (string | null | false | undefined)[]) =>
  parts
    .filter((part) => !!part)
    .map((part) => String(part).replace(/\.$/, ''))
    .join(', ');

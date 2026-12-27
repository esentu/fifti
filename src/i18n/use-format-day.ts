import { formatLocalDate, nextDay, type LocalDate } from '@/lib/local-date';

import { useTranslation } from './index';

/** Gideri anlatan mesajda ve formda: gün bu yıldan değilse yılı da yazar. */
export function useFormatPastDay() {
  const { language } = useTranslation();
  return (date: LocalDate, today: LocalDate) =>
    formatLocalDate(date, language, { withYear: date.slice(0, 4) !== today.slice(0, 4) });
}

/** Saatsiz tarihi yazar. `today` verilirse yakın günler "bugün" ve "yarın" olur. */
export function useFormatDay() {
  const { t, language } = useTranslation();
  return (date: LocalDate, today?: LocalDate) => {
    if (date === today) return t('date.today');
    if (today && date === nextDay(today)) return t('date.tomorrow');
    return formatLocalDate(date, language);
  };
}

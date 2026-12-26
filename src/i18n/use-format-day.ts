import { formatLocalDate, nextDay, type LocalDate } from '@/lib/local-date';

import { useTranslation } from './index';

/** Saatsiz tarihi yazar. `today` verilirse yakın günler "bugün" ve "yarın" olur. */
export function useFormatDay() {
  const { t, language } = useTranslation();
  return (date: LocalDate, today?: LocalDate) => {
    if (date === today) return t('date.today');
    if (today && date === nextDay(today)) return t('date.tomorrow');
    return formatLocalDate(date, language);
  };
}

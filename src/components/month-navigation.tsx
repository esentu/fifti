import { View } from 'react-native';

import type { useExpenses } from '@/hooks/use-expenses';
import { useTranslation } from '@/i18n';
import { addMonths, type LocalDate } from '@/lib/local-date';

import { Button } from './button';
import { MonthSwitcher } from './month-switcher';

type MonthNavigationProps = {
  expenses: Pick<ReturnType<typeof useExpenses>, 'month' | 'currentMonth' | 'firstMonth'>;
  onShow: (month: LocalDate) => void;
};

/** "Giderler" ve "Ayın özeti"nin ay satırı; geçmiş ayda altında "Bu aya dön". Gün bilinmeden çizilmez. */
export function MonthNavigation({ expenses, onShow }: MonthNavigationProps) {
  const { t } = useTranslation();
  const { month, currentMonth, firstMonth } = expenses;
  if (!month || !currentMonth || !firstMonth) return null;
  return (
    <View>
      <MonthSwitcher
        month={month}
        onPrevious={month > firstMonth ? () => onShow(addMonths(month, -1)) : undefined}
        onNext={month < currentMonth ? () => onShow(addMonths(month, 1)) : undefined}
      />
      {month !== currentMonth && (
        <Button
          kind="text"
          label={t('expenses.backToThisMonth')}
          onPress={() => onShow(currentMonth)}
        />
      )}
    </View>
  );
}

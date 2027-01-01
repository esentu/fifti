import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { categoryLabels, categoryTotals, type ExpenseMonth } from '@/lib/expenses';
import { formatAmount } from '@/lib/money';
import { spacing } from '@/theme';

import { AppText } from './app-text';
import { ShareBar } from './share-bar';
import { SummaryCard } from './summary-card';
import { TotalText } from './total-text';
import { ValueLine } from './value-line';

type MoneyCardProps = {
  list: ExpenseMonth;
  /** Ev arkadaşı evinde bölüşme olmadığı yazar (H20.2). */
  roommates: boolean;
};

/** Ayın toplamı ve kategorileri (H22). Ödeyen hiç görünmez. */
export function MoneyCard({ list, roommates }: MoneyCardProps) {
  const { t, language } = useTranslation();
  const empty = list.expenses.length === 0;
  const total = empty ? t('expenses.emptyMonth.title') : formatAmount(list.total, language);
  return (
    <SummaryCard>
      <View accessible accessibilityLabel={`${t('expenses.total')}, ${total}`} style={styles.texts}>
        <AppText variant="caption" color="textMuted">
          {t('expenses.total')}
        </AppText>
        {empty ? <AppText>{total}</AppText> : <TotalText>{total}</TotalText>}
      </View>
      {categoryTotals(list.expenses).map(({ category, total: spent }) => (
        <View key={category} style={styles.texts}>
          <ValueLine
            name={t(categoryLabels[category])}
            nameColor="text"
            value={formatAmount(spent, language)}
          />
          <ShareBar share={spent / list.total} minWidth={spacing.sm} />
        </View>
      ))}
      {roommates && (
        <AppText variant="caption" color="textMuted">
          {t('expenses.notSplit')}
        </AppText>
      )}
    </SummaryCard>
  );
}

const styles = StyleSheet.create({ texts: { gap: spacing.xs } });

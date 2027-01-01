import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/i18n';
import type { ExpenseMonth } from '@/lib/expenses';
import { formatAmount, type Kurus } from '@/lib/money';
import { radius, size, spacing, useColors } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { ShareBar } from './share-bar';
import { TotalText } from './total-text';
import { ValueLine } from './value-line';

type ExpenseSummaryProps = {
  list: ExpenseMonth;
  /** Bütçe formunu açar. Geçmiş ayda verilmez: orada yalnızca toplam vardır (H18.5). */
  onBudget?: () => void;
  /** Ev arkadaşı evinde bölüşme olmadığı yazar (H20.2). */
  roommates: boolean;
};

/** Ayın toplamı (H16.5), içinde bulunulan ayda bütçe ve kalan (H18.3) */
export function ExpenseSummary({ list, onBudget, roommates }: ExpenseSummaryProps) {
  const { t, language } = useTranslation();
  const colors = useColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
      <AppText variant="caption" color="textMuted">
        {t('expenses.total')}
      </AppText>
      <TotalText>{formatAmount(list.total, language)}</TotalText>
      {onBudget && list.budget !== null && <Budget budget={list.budget} total={list.total} />}
      {onBudget && (
        <View style={styles.button}>
          <Button
            kind="text"
            alignLeft
            label={t(list.budget === null ? 'budget.set' : 'budget.change')}
            onPress={onBudget}
          />
        </View>
      )}
      {roommates && (
        <AppText variant="caption" color="textMuted">
          {t('expenses.notSplit')}
        </AppText>
      )}
    </View>
  );
}

/** Bitince ve aşılınca hiçbir renk değişmez, uyarı çıkmaz (H18.6). */
function Budget({ budget, total }: { budget: Kurus; total: Kurus }) {
  const { t, language } = useTranslation();
  const left = budget - total;
  return (
    <>
      <View style={styles.bar}>
        <ShareBar share={Math.min(1, total / budget)} />
      </View>
      {left > 0 ? (
        <ValueLine name={t('budget.left')} value={formatAmount(left, language)} />
      ) : (
        <AppText>
          {left === 0
            ? t('budget.usedUp')
            : t('budget.over', { amount: formatAmount(-left, language) })}
        </AppText>
      )}
      <ValueLine name={t('budget.amount')} value={formatAmount(budget, language)} />
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    gap: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: size.outline,
  },
  bar: { marginVertical: spacing.sm },
  button: { alignItems: 'flex-start' },
});

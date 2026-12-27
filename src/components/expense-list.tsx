import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';

import { useFormatDay } from '@/i18n/use-format-day';
import { groupByDay, type Expense } from '@/lib/expenses';
import { radius, size, spacing, useColors } from '@/theme';

import { AppText } from './app-text';
import { ExpenseRow } from './expense-row';

type ExpenseListProps = { expenses: Expense[]; onOpen: (expense: Expense) => void };

/** Ayın giderleri, gün gün. Günün toplamı bilerek yazmaz. */
export function ExpenseList({ expenses, onOpen }: ExpenseListProps) {
  const colors = useColors();
  const formatDay = useFormatDay();
  const divider = <View style={[styles.divider, { backgroundColor: colors.divider }]} />;
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
      {groupByDay(expenses).map(({ day, expenses: ofDay }, index) => (
        <View key={day}>
          {index > 0 && divider}
          <AppText
            variant="captionStrong"
            color="textMuted"
            accessibilityRole="header"
            style={styles.day}>
            {formatDay(day)}
          </AppText>
          {ofDay.map((expense, row) => (
            <Fragment key={expense.id}>
              {row > 0 && divider}
              <ExpenseRow expense={expense} onPress={() => onOpen(expense)} />
            </Fragment>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: size.outline, overflow: 'hidden' },
  day: { paddingTop: spacing.md, paddingHorizontal: spacing.md },
  divider: { height: size.outline },
});

import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { useTranslation } from '@/i18n';
import type { ExpenseMonth } from '@/lib/expenses';
import { formatAmount, type Kurus } from '@/lib/money';
import { radius, size, spacing, typography, useColors } from '@/theme';
import { shownWidth, wordsFit } from '@/theme/fit-words';

import { AppText } from './app-text';
import { Button } from './button';
import { useContentWidth } from './use-content-width';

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
  const cardWidth = useCardWidth();
  const total = formatAmount(list.total, language);
  // Normal boyda da sığmayan toplam küçük başlıkla yazılır; rakamın ortasından bölünmez.
  const fits = wordsFit([{ text: total, fontSize: typography.title.fontSize }], cardWidth, 1);
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
      <AppText variant="caption" color="textMuted">
        {t('expenses.total')}
      </AppText>
      <AppText variant={fits ? 'title' : 'heading'} besideWidth={fits ? 2 * CARD_INSET : 0}>
        {total}
      </AppText>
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
  const colors = useColors();
  const left = budget - total;
  return (
    <>
      {/* Süs: aynı bilgi altında yazar. */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.bar, { backgroundColor: colors.divider }]}>
        <View
          style={[
            styles.used,
            { backgroundColor: colors.primary, width: `${Math.min(1, total / budget) * 100}%` },
          ]}
        />
      </View>
      {left > 0 ? (
        <AmountLine name={t('budget.left')} amount={formatAmount(left, language)} />
      ) : (
        <AppText>
          {left === 0
            ? t('budget.usedUp')
            : t('budget.over', { amount: formatAmount(-left, language) })}
        </AppText>
      )}
      <AmountLine name={t('budget.amount')} amount={formatAmount(budget, language)} />
    </>
  );
}

/** Solda ad, sağda tutar; yan yana sığmazlarsa alt alta. Ekran okuyucu ikisini birlikte okur. */
function AmountLine({ name, amount }: { name: string; amount: string }) {
  const { fontScale } = useWindowDimensions();
  const cardWidth = useCardWidth();
  const besideName = shownWidth(amount, typography.label.fontSize, fontScale) + spacing.md;
  const stacked = !wordsFit(
    [{ text: name, fontSize: typography.body.fontSize }],
    cardWidth - besideName,
    fontScale,
  );
  return (
    <View accessible accessibilityLabel={`${name}, ${amount}`} style={!stacked && styles.line}>
      <AppText color="textMuted">{name}</AppText>
      <AppText variant="label">{amount}</AppText>
    </View>
  );
}

const CARD_INSET = spacing.md + size.outline;
const useCardWidth = () => useContentWidth() - 2 * CARD_INSET;

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    gap: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: size.outline,
  },
  bar: {
    height: spacing.sm,
    marginVertical: spacing.sm,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  used: { height: '100%', borderRadius: radius.pill },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  button: { alignItems: 'flex-start' },
});

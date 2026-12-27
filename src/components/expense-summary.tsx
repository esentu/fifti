import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/i18n';
import type { ExpenseMonth } from '@/lib/expenses';
import { formatAmount } from '@/lib/money';
import { radius, size, spacing, typography, useColors } from '@/theme';
import { wordsFit } from '@/theme/fit-words';

import { AppText } from './app-text';
import { useContentWidth } from './use-content-width';

/** Ayın toplamı (H16.5). Bütçe, kalan ve ev arkadaşı cümlesi #69 ile bu karta gelir. */
export function ExpenseSummary({ list }: { list: ExpenseMonth }) {
  const { t, language } = useTranslation();
  const colors = useColors();
  const cardWidth = useContentWidth() - 2 * CARD_INSET;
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
    </View>
  );
}

const CARD_INSET = spacing.md + size.outline;

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    gap: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: size.outline,
  },
});

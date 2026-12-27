import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { useFormatDay } from '@/i18n/use-format-day';
import { usePaidBy } from '@/i18n/use-paid-by';
import { categoryLabels, type Expense } from '@/lib/expenses';
import { formatAmount } from '@/lib/money';
import { size, spacing, typography } from '@/theme';
import { shownWidth, wordsFit } from '@/theme/fit-words';

import { AppText, useDetailScale } from './app-text';
import { ARROW_SPACE, arrowSpace, RowSign } from './row-sign';
import { useContentWidth } from './use-content-width';

type ExpenseRowProps = { expense: Expense; onPress: () => void };

/** "Giderler" satırı; dokununca gider düzenlenir. Ödeyen vurgusuzdur (H16.6). */
export function ExpenseRow({ expense, onPress }: ExpenseRowProps) {
  const { t, language } = useTranslation();
  const { fontScale } = useWindowDimensions();
  const rowWidth = useContentWidth() - 2 * (spacing.md + size.outline);
  const formatDay = useFormatDay();
  const category = t(categoryLabels[expense.category]);
  const paidBy = usePaidBy()(expense.payer);
  const amount = formatAmount(expense.amount, language);
  const { note } = expense;

  // Soldaki en uzun kelime tutarın yanına sığmıyorsa tutar alta iner; her satır kendine göre.
  const besideAmount =
    shownWidth(amount, typography.label.fontSize, fontScale) + spacing.md + arrowSpace(fontScale);
  const stacked = !wordsFit(
    [
      { text: category, fontSize: typography.label.fontSize },
      { text: paidBy, fontSize: typography.caption.fontSize },
      { text: note ?? '', fontSize: typography.caption.fontSize },
    ],
    rowWidth - besideAmount,
    fontScale,
  );
  const beside = stacked ? ARROW_SPACE : besideAmount;
  const detailScale = useDetailScale()(category, beside);
  const amountText = (
    <AppText variant="label" besideWidth={ARROW_SPACE}>
      {amount}
    </AppText>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[category, amount, formatDay(expense.spent_on), paidBy, note]
        .filter(Boolean)
        .join(', ')}
      accessibilityHint={t('expense.edit')}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.texts}>
        <AppText variant="label" besideWidth={beside}>
          {category}
        </AppText>
        {note && (
          <AppText variant="caption" besideWidth={beside} maxFontSizeMultiplier={detailScale}>
            {note}
          </AppText>
        )}
        <AppText
          variant="caption"
          color="textMuted"
          besideWidth={beside}
          maxFontSizeMultiplier={detailScale}>
          {paidBy}
        </AppText>
        {stacked && amountText}
      </View>
      {!stacked && amountText}
      <RowSign sign="›" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: size.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  pressed: { opacity: 0.6 },
  texts: { flex: 1, gap: spacing.xs },
});

import { Pressable, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { formatMonth, type LocalDate } from '@/lib/local-date';
import { size, spacing } from '@/theme';

import { AppText } from './app-text';

type MonthSwitcherProps = {
  month: LocalDate;
  /** Gidilecek ay yoksa verilmez; düğme yerinde kalır ve kapanır. */
  onPrevious?: () => void;
  onNext?: () => void;
};

/** Ay satırı: "‹ Aralık 2026 ›". Ay değişince yeni ayı kullanan ekran duyurur. */
export function MonthSwitcher({ month, onPrevious, onNext }: MonthSwitcherProps) {
  const { t, language } = useTranslation();
  return (
    <View style={styles.row}>
      <Arrow sign="‹" label={t('expenses.previousMonth')} onPress={onPrevious} />
      <AppText variant="heading" besideWidth={ARROWS_SPACE} style={styles.month}>
        {formatMonth(month, language)}
      </AppText>
      <Arrow sign="›" label={t('expenses.nextMonth')} onPress={onNext} />
    </View>
  );
}

type ArrowProps = { sign: '‹' | '›'; label: string; onPress?: () => void };

function Arrow({ sign, label, onPress }: ArrowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}>
      <AppText
        variant="heading"
        color={onPress ? 'link' : 'textMuted'}
        maxFontSizeMultiplier={MAX_ARROW_SCALE}>
        {sign}
      </AppText>
    </Pressable>
  );
}

/** İşaret, 44 puntoluk düğmenin içinde kalır. */
const MAX_ARROW_SCALE = 1.5;
/** Ay adı kartta değil, doğrudan ekrandadır; kartın iç boşluğu iki düğmenin yerinden düşülür. */
const ARROWS_SPACE = 2 * (size.touchTarget + spacing.sm) - 2 * (spacing.md + size.outline);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  arrow: {
    width: size.touchTarget,
    height: size.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  month: { flex: 1, textAlign: 'center' },
});

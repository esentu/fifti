import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTranslation } from '@/i18n';
import { size, spacing } from '@/theme';

import { AppText } from './app-text';
import { OptionGrid } from './option-grid';

const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);
const MAX_COLUMNS = 7;

type MonthDayFieldProps = { value: number; onChange: (day: number) => void; disabled?: boolean };

/** Ayın günü; kısa aylarda ne olacağını 29, 30 ve 31'de söyler (H9.4). */
export function MonthDayField({ value, onChange, disabled }: MonthDayFieldProps) {
  const { t } = useTranslation();
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const content = Math.min(
    width - insets.left - insets.right - 2 * spacing.lg,
    size.contentMaxWidth,
  );
  // Kutu, yazıyla birlikte büyüyen en küçük dokunma alanından dar olmaz.
  const smallest = size.touchTarget * Math.max(1, fontScale);
  const fitting = Math.floor((content + spacing.sm) / (smallest + spacing.sm));

  return (
    <View style={styles.field}>
      <OptionGrid
        label={t('field.monthDay.label')}
        options={DAYS.map((day) => ({
          value: day,
          label: String(day),
          spokenLabel: t('field.monthDay.dayLabel', { day }),
        }))}
        value={value}
        onChange={onChange}
        columns={Math.max(1, Math.min(MAX_COLUMNS, fitting))}
        disabled={disabled}
      />
      {value > 28 && (
        <AppText variant="caption" color="textMuted" accessibilityLiveRegion="polite">
          {t('field.monthDay.shortMonths')}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ field: { gap: spacing.sm } });

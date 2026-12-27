import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { spacing } from '@/theme';

import { AppText } from './app-text';
import { OptionGrid } from './option-grid';
import { useDayColumns } from './use-day-columns';

const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

type MonthDayFieldProps = { value: number; onChange: (day: number) => void; disabled?: boolean };

/** Ayın günü; kısa aylarda ne olacağını 29, 30 ve 31'de söyler (H9.4). */
export function MonthDayField({ value, onChange, disabled }: MonthDayFieldProps) {
  const { t } = useTranslation();
  const columns = useDayColumns();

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
        columns={columns}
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

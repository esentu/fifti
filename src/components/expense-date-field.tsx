import {
  useImperativeHandle,
  useRef,
  useState,
  type ComponentRef,
  type Ref,
} from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { useFormatDay, useFormatPastDay } from '@/i18n/use-format-day';
import {
  addMonths,
  daysOfMonth,
  formatMonth,
  monthDayOf,
  monthOf,
  previousDay,
  type LocalDate,
} from '@/lib/local-date';
import { spacing } from '@/theme';

import { announce } from './announce';
import { AppText } from './app-text';
import { MonthSwitcher } from './month-switcher';
import { OptionGrid } from './option-grid';
import { useRevealField } from './screen';
import { useDayColumns } from './use-day-columns';

type ExpenseDateFieldProps = {
  value: LocalDate;
  onChange: (date: LocalDate) => void;
  today: LocalDate;
  /** Seçilebilen en eski gün */
  earliest: LocalDate;
  error?: string;
  announceError?: boolean;
  disabled?: boolean;
  ref?: Ref<{ focus(): void }>;
};

/** Rakamlar bundan fazla büyümez; en büyük yazıda günler tek sütuna inmez. */
const MAX_DAY_SCALE = 2;

/** Giderin günü: bugün, dün ya da ay ay gezilen başka bir gün (docs/design/gider-formu.md, "Tarih") */
export function ExpenseDateField({
  value,
  onChange,
  today,
  earliest,
  error,
  announceError,
  disabled,
  ref,
}: ExpenseDateFieldProps) {
  const { t, language } = useTranslation();
  const formatDay = useFormatDay();
  const formatPastDay = useFormatPastDay();
  const columns = useDayColumns(MAX_DAY_SCALE);
  const reveal = useRevealField();
  const container = useRef<ComponentRef<typeof View>>(null);
  // Hata bölümün altındadır; sığmıyorsa altı görünür.
  useImperativeHandle(ref, () => ({
    focus: () => reveal(container.current, { showsEnd: true }),
  }));

  const yesterday = previousDay(today);
  const [picking, setPicking] = useState(false);
  /** Gezilen ay; null: seçili günün ayı */
  const [browsed, setBrowsed] = useState<LocalDate | null>(null);
  // Form gece yarısı açık kalırsa seçilen gün değişmez, kutusu değişir.
  const open = picking || (value !== today && value !== yesterday);
  const selected = open ? 'other' : value === today ? 'today' : 'yesterday';

  const firstMonth = monthOf(earliest);
  const lastMonth = monthOf(today);
  const wanted = browsed ?? monthOf(value);
  const month = wanted < firstMonth ? firstMonth : wanted > lastMonth ? lastMonth : wanted;

  const pick = (date: LocalDate) => {
    if (date === value) return;
    onChange(date);
    announce(formatPastDay(date, today));
  };
  const browse = (target: LocalDate) => {
    setBrowsed(target);
    announce(formatMonth(target, language));
  };

  return (
    <View ref={container} collapsable={false} style={styles.field}>
      <OptionGrid
        label={t('field.expenseDate.label')}
        options={[
          { value: 'today', label: t('date.todayOption') },
          { value: 'yesterday', label: t('date.yesterdayOption') },
          { value: 'other', label: t('date.otherOption') },
        ]}
        value={selected}
        onChange={(option) => {
          setPicking(option === 'other');
          setBrowsed(null);
          if (option !== 'other') pick(option === 'today' ? today : yesterday);
        }}
        columns={3}
        largeTextColumns="fit"
        disabled={disabled}
      />
      <AppText variant="caption" accessibilityLiveRegion="polite">
        {formatPastDay(value, today)}
      </AppText>
      {open && (
        <>
          <MonthSwitcher
            month={month}
            onPrevious={
              month > firstMonth && !disabled ? () => browse(addMonths(month, -1)) : undefined
            }
            onNext={month < lastMonth && !disabled ? () => browse(addMonths(month, 1)) : undefined}
          />
          <OptionGrid
            label={formatMonth(month, language)}
            hidesLabel
            options={daysOfMonth(month, earliest, today).map((day) => ({
              value: day,
              label: String(monthDayOf(day)),
              spokenLabel: formatDay(day),
            }))}
            value={value}
            onChange={(day) => {
              setPicking(true);
              // Gezilen ay, seçilen günün ayı olarak kalır.
              setBrowsed(null);
              pick(day);
            }}
            columns={columns}
            maxScale={MAX_DAY_SCALE}
            disabled={disabled}
          />
          <AppText variant="caption" color="textMuted">
            {t('field.expenseDate.hint')}
          </AppText>
        </>
      )}
      {error && (
        <AppText
          variant="caption"
          color="danger"
          accessibilityLiveRegion={announceError ? 'polite' : 'none'}>
          {error}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ field: { gap: spacing.sm } });

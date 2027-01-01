import type { Ref } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { LARGE_TEXT, radius, size, spacing, typography, useColors } from '@/theme';
import { largestScale, wordsFit } from '@/theme/fit-words';

import { AppText } from './app-text';
import { useContentWidth } from './use-content-width';
import { useGroupFocus } from './use-group-focus';

type OptionGridProps<Value extends string | number> = {
  label: string;
  /** Etiket yazmaz, yalnızca ekran okuyucu okur. */
  hidesLabel?: boolean;
  /** `detail` adın altında yazar; verilirse `spokenLabel` ikisini birlikte okutur. */
  options: { value: Value; label: string; detail?: string; spokenLabel?: string }[];
  value: Value | null;
  onChange: (value: Value) => void;
  columns: number;
  /**
   * Telefonun yazısı çok büyükken. `fit`: sabit sınır yoktur, bir kelime kutusuna sığmayınca bütün
   * grup tek sütuna iner.
   */
  largeTextColumns?: number | 'fit';
  /** Kutudaki yazının büyüme sınırı */
  maxScale?: number;
  error?: string;
  announceError?: boolean;
  disabled?: boolean;
  /** Öneriler: seçim değil, metni alana yazan düğmeler */
  buttons?: boolean;
  ref?: Ref<{ focus(): void }>;
};

/** Kısa seçenekler için yan yana kutular; tek seçim. */
export function OptionGrid<Value extends string | number>({
  label,
  hidesLabel,
  options,
  value,
  onChange,
  columns,
  largeTextColumns = columns,
  maxScale = Infinity,
  error,
  announceError,
  disabled,
  buttons,
  ref,
}: OptionGridProps<Value>) {
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  const contentWidth = useContentWidth();
  const { group, first } = useGroupFocus(ref);
  const widthIn = (count: number) =>
    (contentWidth - (count - 1) * spacing.sm) / count - 2 * size.outline;
  const labels = options.map((option) => ({
    text: option.label,
    fontSize: typography.label.fontSize,
  }));
  // `fit`: yazı büyütülmemişse sütunlar en dar telefonda da korunur.
  const largeText =
    largeTextColumns === 'fit'
      ? fontScale > 1 && !wordsFit(labels, widthIn(columns), fontScale)
      : fontScale > LARGE_TEXT;
  const perRow = !largeText ? columns : largeTextColumns === 'fit' ? 1 : largeTextColumns;
  const cellWidth = Math.min(
    widthIn(perRow),
    // Tek sütunda yazının iki yanında kart kadar boşluk kalır.
    contentWidth - 2 * (spacing.md + size.outline),
  );
  // Bütün kutularda yazı aynı boydadır.
  const textScale = Math.min(
    maxScale,
    largestScale(labels.map(({ text }) => text).join(' '), typography.label.fontSize, cellWidth),
  );
  const rows = Array.from({ length: Math.ceil(options.length / perRow) }, (_, row) =>
    options.slice(row * perRow, (row + 1) * perRow),
  );

  return (
    <View
      ref={group}
      collapsable={false}
      accessibilityRole={buttons ? undefined : 'radiogroup'}
      accessibilityLabel={buttons ? undefined : label}
      style={styles.group}>
      {!hidesLabel && <AppText variant="label">{label}</AppText>}
      {rows.map((row) => (
        <View key={row[0].value} style={styles.row}>
          {row.map((option) => {
            const checked = option.value === value;
            return (
              <Pressable
                key={option.value}
                ref={option === options[0] ? first : undefined}
                accessibilityRole={buttons ? 'button' : 'radio'}
                accessibilityLabel={option.spokenLabel ?? option.label}
                accessibilityState={{
                  ...(buttons ? { selected: checked } : { checked }),
                  disabled: !!disabled,
                }}
                disabled={disabled}
                onPress={() => onChange(option.value)}
                style={[
                  styles.cell,
                  {
                    backgroundColor: checked ? colors.primary : colors.surface,
                    borderColor: checked ? colors.primary : colors.outline,
                  },
                ]}>
                <AppText
                  variant={checked ? 'label' : 'body'}
                  color={checked ? 'onPrimary' : 'text'}
                  maxFontSizeMultiplier={textScale}
                  style={styles.text}>
                  {option.label}
                </AppText>
                {option.detail && (
                  <AppText
                    variant="caption"
                    color={checked ? 'onPrimary' : 'text'}
                    maxFontSizeMultiplier={textScale}
                    style={styles.text}>
                    {option.detail}
                  </AppText>
                )}
              </Pressable>
            );
          })}
          {/* Eksik son satırda kutular büyümez, sola yaslı kalır. */}
          {Array.from({ length: perRow - row.length }, (_, index) => (
            <View key={`empty-${index}`} style={styles.empty} />
          ))}
        </View>
      ))}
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

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  cell: {
    flex: 1,
    minHeight: size.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: size.outline,
  },
  empty: { flex: 1 },
  text: { textAlign: 'center' },
});

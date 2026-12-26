import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { radius, size, spacing, useColors } from '@/theme';

import { AppText } from './app-text';

type OptionGridProps<Value extends string | number> = {
  label: string;
  options: { value: Value; label: string; spokenLabel?: string }[];
  value: Value;
  onChange: (value: Value) => void;
  columns: number;
  /** Telefonun yazısı çok büyükken */
  largeTextColumns?: number;
  disabled?: boolean;
};

const LARGE_TEXT = 1.3;

/** Kısa seçenekler için yan yana kutular; tek seçim. */
export function OptionGrid<Value extends string | number>({
  label,
  options,
  value,
  onChange,
  columns,
  largeTextColumns = columns,
  disabled,
}: OptionGridProps<Value>) {
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  const perRow = fontScale > LARGE_TEXT ? largeTextColumns : columns;
  const rows = Array.from({ length: Math.ceil(options.length / perRow) }, (_, row) =>
    options.slice(row * perRow, (row + 1) * perRow),
  );

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.group}>
      <AppText variant="label">{label}</AppText>
      {rows.map((row) => (
        <View key={row[0].value} style={styles.row}>
          {row.map((option) => {
            const checked = option.value === value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityLabel={option.spokenLabel ?? option.label}
                accessibilityState={{ checked, disabled: !!disabled }}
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
                  style={styles.text}>
                  {option.label}
                </AppText>
              </Pressable>
            );
          })}
          {/* Eksik son satırda kutular büyümez, sola yaslı kalır. */}
          {Array.from({ length: perRow - row.length }, (_, index) => (
            <View key={`empty-${index}`} style={styles.empty} />
          ))}
        </View>
      ))}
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

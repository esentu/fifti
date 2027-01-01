import type { Ref } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { radius, size, spacing, useColors } from '@/theme';

import { AppText } from './app-text';
import { useGroupFocus } from './use-group-focus';

type ChoiceListProps<Value extends string> = {
  label: string;
  /** `hint` seçeneğin altında yazar. `language` verilirse ekran okuyucu etiketi o dilde okur. */
  options: { value: Value; label: string; hint?: string; language?: string }[];
  value: Value | null;
  onChange: (value: Value) => void;
  error?: string;
  announceError?: boolean;
  disabled?: boolean;
  /** Seçim kaydedilirken verilir: seçili satırda dönen gösterge durur, ekran okuyucu bunu okur. */
  savingLabel?: string;
  ref?: Ref<{ focus(): void }>;
};

/** Tek seçimli liste */
export function ChoiceList<Value extends string>({
  label,
  options,
  value,
  onChange,
  error,
  announceError,
  disabled,
  savingLabel,
  ref,
}: ChoiceListProps<Value>) {
  const colors = useColors();
  const { group, first } = useGroupFocus(ref);

  return (
    <View
      ref={group}
      collapsable={false}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={styles.list}>
      <AppText variant="label">{label}</AppText>
      {options.map((option, index) => {
        const checked = option.value === value;
        const saving = checked && !!savingLabel;
        const borderWidth = checked || error ? size.outlineStrong : size.outline;
        const borderColor = error ? colors.danger : checked ? colors.link : colors.outline;
        return (
          <Pressable
            key={option.value}
            ref={index === 0 ? first : undefined}
            accessibilityRole="radio"
            accessibilityLabel={saving ? savingLabel : option.label}
            accessibilityHint={option.hint}
            accessibilityLanguage={option.language}
            accessibilityState={{ checked, disabled: !!disabled, ...(saving && { busy: true }) }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            style={[
              styles.row,
              {
                backgroundColor: colors.surface,
                borderColor,
                borderWidth,
                // Kenarlık kalınlaşınca içerik kaymaz.
                paddingHorizontal: spacing.md - borderWidth,
                paddingVertical: spacing.sm - borderWidth,
              },
            ]}>
            {saving ? (
              <ActivityIndicator color={colors.link} style={styles.spinner} />
            ) : (
              <View
                style={[styles.circle, { borderColor: checked ? colors.link : colors.outline }]}>
                {checked && <View style={[styles.dot, { backgroundColor: colors.link }]} />}
              </View>
            )}
            <View style={styles.texts}>
              <AppText besideWidth={CIRCLE_SPACE}>{option.label}</AppText>
              {option.hint && (
                <AppText variant="caption" color="textMuted" besideWidth={CIRCLE_SPACE}>
                  {option.hint}
                </AppText>
              )}
            </View>
          </Pressable>
        );
      })}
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

const CIRCLE = 22;
const DOT = 12;
const CIRCLE_SPACE = CIRCLE + spacing.md;

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: {
    minHeight: size.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
  },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    borderWidth: size.outlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinner: { width: CIRCLE, height: CIRCLE },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  texts: { flex: 1 },
});

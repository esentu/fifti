import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { size, spacing, useColors, type ThemeColors } from '@/theme';

import { AppText } from './app-text';

type ButtonProps = {
  label: string;
  /** Aynı yazılı düğmeler yan yanaysa ekran okuyucunun okuyacağı metin */
  spokenLabel?: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'text' | 'danger';
  /** Verilirse yazının yerinde gösterge döner, basış çalışmaz ve ekran okuyucu bu metni okur. */
  busyLabel?: string;
  disabled?: boolean;
  /** Yazı satıra sığmayınca ortalanmaz, sola yaslanır. */
  alignLeft?: boolean;
};

const labelColors = {
  primary: 'onPrimary',
  secondary: 'text',
  text: 'link',
  danger: 'danger',
} as const satisfies Record<string, keyof ThemeColors>;

export function Button({
  label,
  spokenLabel = label,
  onPress,
  kind = 'primary',
  busyLabel,
  disabled,
  alignLeft,
}: ButtonProps) {
  const colors = useColors();
  const busy = busyLabel !== undefined;
  const filled = kind === 'primary' || kind === 'secondary';
  const labelColor = disabled ? 'textMuted' : labelColors[kind];

  const surface = (pressed: boolean) => {
    if (!filled) return { opacity: pressed ? 0.6 : 1 };
    if (disabled) return { backgroundColor: colors.background, borderColor: colors.outline };
    if (kind === 'secondary') {
      return {
        backgroundColor: pressed ? colors.background : colors.surface,
        borderColor: colors.outline,
      };
    }
    const backgroundColor = pressed ? colors.primaryPressed : colors.primary;
    return { backgroundColor, borderColor: backgroundColor };
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={busyLabel ?? spokenLabel}
      accessibilityState={{ busy, disabled: busy || !!disabled }}
      disabled={busy || disabled}
      onPress={() => {
        onPress();
      }}
      style={({ pressed }) => [styles.base, filled && styles.filled, surface(pressed)]}>
      {/* Yazı yerinde kalır ki düğmenin ölçüsü değişmesin. */}
      <AppText
        variant="label"
        color={labelColor}
        besideWidth={filled ? FILLED_PADDING : 0}
        style={[!alignLeft && styles.centered, busy && styles.hidden]}>
        {label}
      </AppText>
      {busy && (
        <View style={styles.indicator}>
          <ActivityIndicator color={colors[labelColor]} />
        </View>
      )}
    </Pressable>
  );
}

/** Zeminli düğmenin iç boşluğu kartınkinden bu kadar fazladır. */
const FILLED_PADDING = 2 * (spacing.lg - spacing.md);

const styles = StyleSheet.create({
  base: {
    minHeight: size.touchTarget,
    minWidth: size.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filled: {
    minHeight: size.control,
    alignSelf: 'stretch',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    // Normal yazıda tam yuvarlaktır. Büyük yazıda üç satıra inen metin köşelerden taşmasın diye artmaz.
    borderRadius: size.control / 2,
    borderWidth: size.outline,
  },
  centered: { textAlign: 'center' },
  hidden: { opacity: 0 },
  indicator: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});

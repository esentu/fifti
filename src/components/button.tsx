import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { LARGE_TEXT, size, spacing, useColors, type ThemeColors } from '@/theme';

import { AppText } from './app-text';
import { CARD_INSET } from './use-content-width';

type ButtonProps = {
  label: string;
  /** Aynı yazılı düğmeler yan yanaysa ekran okuyucunun okuyacağı metin */
  spokenLabel?: string;
  /** Ekran okuyucunun etiketten sonra okuyacağı metin; ör. düğmenin neden kapalı olduğu */
  hint?: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'text' | 'danger';
  /** Verilirse yazının yerinde gösterge döner, basış çalışmaz ve ekran okuyucu bu metni okur. */
  busyLabel?: string;
  disabled?: boolean;
  /**
   * Yazının hemen altında, aynı dokunma alanında duran kısa bilgi. Sağa, büyük yazıda sola yaslıdır;
   * gösterge yalnızca yazının yerine gelir. Ekran okuyucu bunu okumaz.
   */
  detail?: string;
  /** Yazı satıra sığmayınca ortalanmaz, sola yaslanır. */
  alignLeft?: boolean;
  /** Zeminli düğme bir kartın içindedir; yazıya kalan yer o kadar dardır, uzun kelime bölünmez. */
  inCard?: boolean;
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
  hint,
  onPress,
  kind = 'primary',
  busyLabel,
  disabled,
  detail,
  alignLeft,
  inCard,
}: ButtonProps) {
  const colors = useColors();
  const largeText = useWindowDimensions().fontScale > LARGE_TEXT;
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

  const content = (
    <>
      {/* Yazı yerinde kalır ki düğmenin ölçüsü değişmesin. */}
      <AppText
        variant="label"
        color={labelColor}
        besideWidth={filled ? FILLED_PADDING + (inCard ? 2 * CARD_INSET : 0) : 0}
        style={[!alignLeft && styles.centered, busy && styles.hidden]}>
        {label}
      </AppText>
      {busy && (
        <View style={styles.indicator}>
          <ActivityIndicator color={colors[labelColor]} />
        </View>
      )}
    </>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={busyLabel ?? spokenLabel}
      accessibilityHint={hint}
      accessibilityState={{ busy, disabled: busy || !!disabled }}
      disabled={busy || disabled}
      onPress={() => {
        onPress();
      }}
      style={({ pressed }) => [
        styles.base,
        filled && styles.filled,
        detail !== undefined && (largeText ? styles.detailLeft : styles.detailRight),
        surface(pressed),
      ]}>
      {detail === undefined ? (
        content
      ) : (
        <>
          <View>{content}</View>
          <AppText variant="caption" color="textMuted">
            {detail}
          </AppText>
        </>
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
  detailRight: { alignItems: 'flex-end' },
  detailLeft: { alignItems: 'flex-start' },
  centered: { textAlign: 'center' },
  hidden: { opacity: 0 },
  indicator: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});

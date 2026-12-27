import { useRef, useState, type ComponentProps, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';

import { radius, size, spacing, typography, useColors } from '@/theme';

import { AppText } from './app-text';
import { useFollowField } from './screen';

export type TextFieldProps = Omit<
  ComponentProps<typeof TextInput>,
  'style' | 'editable' | 'placeholder' | 'accessibilityLabel' | 'accessibilityHint'
> & {
  label: string;
  hint?: string;
  /** Yardım kişinin her an bilmesi gereken bir şeyi söylüyorsa hata onun yerine geçmez, üstünde yazar. */
  keepsHint?: boolean;
  error?: string;
  /** Birden çok alan hatalıysa yalnızca ilkinin hatası duyurulur. */
  announceError?: boolean;
  disabled?: boolean;
  /** Alanın sağ içinde duran düğme */
  accessory?: ReactNode;
  /** Davet kodu: büyük, aralıklı ve ortalı yazı */
  code?: boolean;
  /** Tutar: büyük yazı */
  large?: boolean;
};

export function TextField({
  label,
  hint,
  keepsHint,
  error,
  announceError,
  disabled,
  accessory,
  code,
  large,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps) {
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  const { follow, unfollow } = useFollowField();
  const container = useRef<ComponentRef<typeof View>>(null);
  const [focused, setFocused] = useState(false);

  const shownHint = error && !keepsHint ? undefined : hint;
  const strong = focused || !!error;
  const borderWidth = strong ? size.outlineStrong : size.outline;
  const borderColor = error ? colors.danger : focused ? colors.link : colors.outline;

  return (
    <View
      ref={container}
      collapsable={false}
      style={styles.field}
      // Hata metni yardım metninden uzunsa alan büyür; yine klavyenin üstünde kalsın.
      onLayout={() => {
        if (focused) follow(container.current);
      }}>
      {/* Etiket ve yardım metni alanın kendisiyle okunur, ayrıca durak olmaz. */}
      <AppText variant="label" accessibilityElementsHidden importantForAccessibility="no">
        {label}
      </AppText>
      <View
        style={[
          styles.box,
          code && styles.codeBox,
          {
            backgroundColor: colors.surface,
            borderColor,
            borderWidth,
            // Kenarlık kalınlaşınca içerik kaymaz.
            paddingHorizontal: spacing.md - borderWidth,
            paddingVertical: size.outlineStrong - borderWidth,
          },
        ]}>
        <TextInput
          {...inputProps}
          // Yazı boyu değişince alan yeniden ölçülür (app-text.tsx gibi).
          maxFontSizeMultiplier={fontScale}
          accessibilityLabel={label}
          accessibilityHint={[error, shownHint].filter(Boolean).join(' ') || undefined}
          accessibilityState={{ disabled: !!disabled }}
          editable={!disabled}
          onFocus={(event) => {
            setFocused(true);
            follow(container.current);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            unfollow(container.current);
            onBlur?.(event);
          }}
          selectionColor={colors.link}
          style={[styles.input, large && styles.largeInput, code && styles.codeInput, { color: colors.text }]}
        />
        {accessory}
      </View>
      {error && (
        <AppText
          variant="caption"
          color="danger"
          accessibilityLiveRegion={announceError ? 'polite' : 'none'}>
          {error}
        </AppText>
      )}
      {shownHint && (
        <AppText
          variant="caption"
          color="textMuted"
          accessibilityElementsHidden
          importantForAccessibility="no">
          {shownHint}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  box: {
    minHeight: size.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
  },
  codeBox: { minHeight: size.codeField },
  input: {
    flex: 1,
    minHeight: size.touchTarget,
    paddingVertical: spacing.sm,
    paddingHorizontal: 0,
    // lineHeight verilmez; iOS tek satırlık alanda yazıyı aşağı kaydırır.
    fontSize: typography.body.fontSize,
    fontWeight: typography.body.fontWeight,
  },
  largeInput: {
    fontSize: typography.heading.fontSize,
    fontWeight: typography.heading.fontWeight,
  },
  codeInput: {
    fontSize: typography.heading.fontSize,
    fontWeight: typography.heading.fontWeight,
    letterSpacing: 4,
    textAlign: 'center',
  },
});

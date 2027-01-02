import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { LARGE_TEXT, radius, size, spacing, useColors } from '@/theme';

import { announceResult } from './announce';
import { AppText } from './app-text';
import { Button } from './button';

type NewsBarProps = {
  message: string;
  action: { label: string; onPress: () => void };
  /** Çubuk ekrandayken çağrılır; aynı yazıyla gelen yeni sonuçlar için yinelenir. */
  onShown?: () => void;
  onHeight: (height: number) => void;
};

/**
 * "Bugün" açıkken gelen takas haberi (docs/design/gorev-takasi.md, "Haber çubuğu"). İçeriğin üstünde
 * sabit durur, hiçbir şeyi itmez. Yalnızca düğmesi çalışır.
 */
export function NewsBar({ message, action, onShown, onHeight }: NewsBarProps) {
  const colors = useColors();
  const visible = useIsFocused();
  const stacked = useWindowDimensions().fontScale > LARGE_TEXT;
  const shown = useRef(false);
  useEffect(() => {
    if (!visible || shown.current) return;
    shown.current = true;
    announceResult(message);
  }, [visible, message]);
  useEffect(() => {
    if (visible) onShown?.();
  }, [visible, onShown]);

  return (
    <View
      testID="news-bar"
      // Çubuğa dokunmak alttaki satıra geçmez.
      onStartShouldSetResponder={() => true}
      onLayout={({ nativeEvent }) => onHeight(nativeEvent.layout.height)}
      style={[
        styles.bar,
        !stacked && styles.sideBySide,
        { backgroundColor: colors.surface, borderColor: colors.outline },
      ]}>
      <AppText style={!stacked && styles.text}>{message}</AppText>
      <Button kind="text" label={action.label} onPress={action.onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    width: '100%',
    maxWidth: size.contentMaxWidth,
    minHeight: size.control,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: size.outline,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  sideBySide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: spacing.md,
  },
  text: { flex: 1 },
});

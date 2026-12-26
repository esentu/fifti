import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { brand, radius, spacing, useColors } from '@/theme';

import { announce } from './announce';
import { AppText } from './app-text';
import { Button } from './button';

type MessageBoxProps = {
  message: string;
  tone?: 'error' | 'info';
  action?: { label: string; onPress: () => void };
};

export function MessageBox({ message, tone = 'error', action }: MessageBoxProps) {
  const colors = useColors();
  const visible = useIsFocused();
  const announced = useRef<string | null>(null);
  useEffect(() => {
    // Kapalı sekmedeki mesaj, sekme açılınca bir kez okunur.
    if (!visible || announced.current === message) return;
    announced.current = message;
    announce(message);
  }, [message, visible]);

  const toneColors =
    tone === 'error'
      ? { backgroundColor: colors.dangerSurface, borderLeftColor: colors.danger }
      : { backgroundColor: colors.highlightSurface, borderLeftColor: brand.yellow };

  return (
    <View style={[styles.box, toneColors]}>
      <AppText accessibilityLiveRegion="polite">{message}</AppText>
      {action && (
        <View style={styles.action}>
          <Button kind="text" label={action.label} onPress={action.onPress} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderLeftWidth: spacing.xs,
  },
  action: { alignItems: 'flex-start' },
});

import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, type ComponentRef } from 'react';
import { AccessibilityInfo, StyleSheet, type Text } from 'react-native';

import { AppText } from './app-text';

/** Ekran geçişi bitmeden verilen odağı sistem kendi seçtiği öğeye geri alır. */
const TRANSITION_MS = 500;

type ScreenTitleProps = {
  children: string;
  centered?: boolean;
  /** Ekran açılınca odak bir alana gidiyorsa kapatılır. */
  takesFocus?: boolean;
};

/** Ekran başlığı. Ekran açılınca ve sekmeye dönülünce ekran okuyucu odağı buraya gelir. */
export function ScreenTitle({ children, centered, takesFocus = true }: ScreenTitleProps) {
  const ref = useRef<ComponentRef<typeof Text>>(null);

  useFocusEffect(
    useCallback(() => {
      if (!takesFocus) return;
      const timer = setTimeout(() => {
        if (ref.current) AccessibilityInfo.sendAccessibilityEvent(ref.current, 'focus');
      }, TRANSITION_MS);
      return () => clearTimeout(timer);
    }, [takesFocus]),
  );

  return (
    <AppText
      ref={ref}
      variant="title"
      accessibilityRole="header"
      style={centered && styles.centered}>
      {children}
    </AppText>
  );
}

const styles = StyleSheet.create({ centered: { textAlign: 'center' } });

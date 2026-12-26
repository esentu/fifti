import { useEffect, useRef, type ComponentRef } from 'react';
import { AccessibilityInfo, type Text } from 'react-native';

import { AppText } from './app-text';

/** Ekran geçişi bitmeden verilen odağı sistem kendi seçtiği öğeye geri alır. */
const TRANSITION_MS = 500;

/** Ekran başlığı. Ekran açılınca ekran okuyucu odağı buraya gelir. */
export function ScreenTitle({ children }: { children: string }) {
  const ref = useRef<ComponentRef<typeof Text>>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (ref.current) AccessibilityInfo.sendAccessibilityEvent(ref.current, 'focus');
    }, TRANSITION_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AppText ref={ref} variant="title" accessibilityRole="header">
      {children}
    </AppText>
  );
}

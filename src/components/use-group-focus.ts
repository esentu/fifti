import { useImperativeHandle, useRef, type ComponentRef, type Ref } from 'react';
import { AccessibilityInfo, type View } from 'react-native';

import { useRevealField } from './screen';

/**
 * Seçenek grubunun hatası: grup görünür yere kayar, ekran okuyucu odağı ilk seçeneğe gelir. Sığmayan
 * grubun sonu görünür; hata orada yazar.
 */
export function useGroupFocus(ref?: Ref<{ focus(): void }>) {
  const reveal = useRevealField();
  const group = useRef<ComponentRef<typeof View>>(null);
  const first = useRef<ComponentRef<typeof View>>(null);
  useImperativeHandle(ref, () => ({
    focus: () => {
      reveal(group.current, { showsEnd: true });
      if (first.current) AccessibilityInfo.sendAccessibilityEvent(first.current, 'focus');
    },
  }));
  return { group, first };
}

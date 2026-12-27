import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';

import { useRevealField } from './screen';

type NoticePlaceProps = {
  /** Değişince yeniden kaydırılır. */
  notice: object;
  /** Mesaj kutusu */
  children: ReactNode;
};

/**
 * Sekmede bir formun ya da işlemin sonucunun durduğu yer. Liste aşağı kaydırılmışsa ekran sonuca
 * kayar; sekme kapalıyken gelen sonuca sekme açılınca kayılır.
 */
export function NoticePlace({ notice, children }: NoticePlaceProps) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const reveal = useRevealField();
  useFocusEffect(
    useCallback(() => {
      if (notice) reveal(box.current);
    }, [notice, reveal]),
  );
  return (
    <View ref={box} collapsable={false}>
      {children}
    </View>
  );
}

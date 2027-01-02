import { useFocusEffect } from 'expo-router';
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import { useWindowDimensions, View } from 'react-native';

import { LARGE_TEXT } from '@/theme';

import { useIsAbove, useRevealField } from './screen';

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

type NoticeSpaceProps = {
  /** İçindeki, kalkınca yeri tutulacak mesajdır. */
  held: boolean;
  /** Artınca liste baştan dizilir, tutulan yer kalkar. */
  arrangement: number;
  children: ReactNode;
};

/**
 * Ekran açıkken kalkan mesajın yerini, satırlar kaymasın diye liste yeniden dizilene kadar tutar.
 * Çok büyük yazıda bu yer ekranı boş bırakabilir; orada yalnızca mesaj yukarıda, ekranın dışında
 * kaldıysa tutulur (#142).
 */
export function NoticeSpace({ held, arrangement, children }: NoticeSpaceProps) {
  const [place, setPlace] = useState({ arrangement, height: 0 });
  if (place.arrangement !== arrangement) {
    setPlace({ arrangement, height: held ? place.height : 0 });
  }
  const bottom = useRef(0);
  const isAbove = useIsAbove();
  const largeText = useWindowDimensions().fontScale > LARGE_TEXT;
  useLayoutEffect(() => {
    if (held || !largeText || isAbove(bottom.current)) return;
    setPlace((current) => (current.height > 0 ? { ...current, height: 0 } : current));
  }, [held, largeText, isAbove]);

  if (!children && place.height === 0) return null;
  return (
    <View
      testID="notice-place"
      onLayout={({ nativeEvent: { layout } }) => {
        if (!held) return;
        bottom.current = layout.y + layout.height;
        setPlace({ arrangement, height: layout.height });
      }}
      style={!held && { minHeight: place.height }}>
      {children}
    </View>
  );
}

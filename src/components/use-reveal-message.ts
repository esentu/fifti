import { useEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';

import { useRevealField } from './screen';

/**
 * Mesaj çıkınca verilen `ref`'li bölümü görünür yere kaydırır. `layout`, mesaj görünürken bölümü
 * yerinden oynatan hâldir; değişince yeniden kaydırılır.
 */
export function useRevealMessage(message: object | string | null, layout?: unknown) {
  const reveal = useRevealField();
  const container = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (message) reveal(container.current);
  }, [message, layout, reveal]);
  return container;
}

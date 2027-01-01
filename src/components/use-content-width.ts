import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { size, spacing } from '@/theme';

/** Ekranın iki yanındaki boşluktan sonra içeriğe kalan genişlik (screen.tsx) */
export function useContentWidth() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return Math.min(width - insets.left - insets.right - 2 * spacing.lg, size.contentMaxWidth);
}

/** Kartın bir yanındaki iç boşluk ve kenarlık */
export const CARD_INSET = spacing.md + size.outline;

/** Kartın içinde içeriğe kalan genişlik */
export const useCardWidth = () => useContentWidth() - 2 * CARD_INSET;

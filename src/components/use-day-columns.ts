import { useWindowDimensions } from 'react-native';

import { size, spacing } from '@/theme';

import { useContentWidth } from './use-content-width';

const MAX_COLUMNS = 7;

/**
 * Ayın günlerinin sütun sayısı. Kutu, yazıyla birlikte büyüyen en küçük dokunma alanından dar olmaz;
 * `maxScale` rakamların büyüme sınırıdır.
 */
export function useDayColumns(maxScale = Infinity) {
  const { fontScale } = useWindowDimensions();
  const smallest = size.touchTarget * Math.min(maxScale, Math.max(1, fontScale));
  const fitting = Math.floor((useContentWidth() + spacing.sm) / (smallest + spacing.sm));
  return Math.max(1, Math.min(MAX_COLUMNS, fitting));
}

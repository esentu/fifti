import type { ComponentProps } from 'react';
import { Text, useWindowDimensions } from 'react-native';

import { size, spacing, typography, useColors, type ThemeColors } from '@/theme';
import { largestScale } from '@/theme/fit-words';

type AppTextProps = ComponentProps<typeof Text> & {
  variant?: keyof typeof typography;
  color?: keyof ThemeColors;
  /** Başlığın satırında yanındaki öğelerin kapladığı yer */
  besideWidth?: number;
};

/** Başlığın iki yanındaki toplam boşluk; kart başlığında kartın içi de sayılır. */
const HEADING_MARGINS: Partial<Record<keyof typeof typography, number>> = {
  title: 2 * spacing.lg,
  heading: 2 * (spacing.lg + spacing.md + size.outline),
};

export function AppText({
  variant = 'body',
  color = 'text',
  style,
  maxFontSizeMultiplier,
  besideWidth = 0,
  ...props
}: AppTextProps) {
  const colors = useColors();
  const { width, fontScale } = useWindowDimensions();

  // Başlık, en uzun kelimesi satıra sığana kadar büyür; kelime ortasından bölünmez.
  const margins = HEADING_MARGINS[variant];
  const fits =
    margins !== undefined && typeof props.children === 'string'
      ? largestScale(
          props.children,
          typography[variant].fontSize,
          Math.min(width, size.contentMaxWidth) - margins - besideWidth,
        )
      : Infinity;

  return (
    <Text
      {...props}
      // Telefonun yazı boyu tek başına değişince yazı yeniden ölçülmez; değişen sınır bunu sağlar.
      maxFontSizeMultiplier={Math.min(maxFontSizeMultiplier ?? Infinity, fits, fontScale)}
      style={[typography[variant], { color: colors[color] }, style]}
    />
  );
}

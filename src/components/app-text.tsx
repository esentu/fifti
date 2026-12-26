import type { ComponentProps } from 'react';
import { Text, useWindowDimensions } from 'react-native';

import { size, spacing, typography, useColors, type ThemeColors } from '@/theme';
import { largestScale } from '@/theme/fit-words';

type AppTextProps = ComponentProps<typeof Text> & {
  variant?: keyof typeof typography;
  color?: keyof ThemeColors;
  /**
   * Aynı satırda yanındaki öğelerin kapladığı yer. Karttaki görev adı gibi başlık olmayan yazıda da
   * verilir; o zaman yazı, başlık gibi en uzun kelimesi sığana kadar büyür.
   */
  besideWidth?: number;
};

/** Yazının iki yanındaki toplam boşluk: ekran başlığında ve kartın içinde */
const TITLE_MARGINS = 2 * spacing.lg;
const CARD_MARGINS = 2 * (spacing.lg + spacing.md + size.outline);

export function AppText({
  variant = 'body',
  color = 'text',
  style,
  maxFontSizeMultiplier,
  besideWidth,
  ...props
}: AppTextProps) {
  const colors = useColors();
  const { width, fontScale } = useWindowDimensions();

  // Başlık, en uzun kelimesi satıra sığana kadar büyür; kelime ortasından bölünmez.
  const fitted = variant === 'title' || variant === 'heading' || besideWidth !== undefined;
  const margins = (variant === 'title' ? TITLE_MARGINS : CARD_MARGINS) + (besideWidth ?? 0);
  const fits =
    fitted && typeof props.children === 'string'
      ? largestScale(
          props.children,
          typography[variant].fontSize,
          Math.min(width, size.contentMaxWidth) - margins,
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

import type { ComponentProps } from 'react';
import { Text, useWindowDimensions } from 'react-native';

import { size, spacing, typography, useColors, type ThemeColors } from '@/theme';
import { largestScale } from '@/theme/fit-words';

type AppTextProps = ComponentProps<typeof Text> & {
  variant?: keyof typeof typography;
  color?: keyof ThemeColors;
  /** Yazının satırında başka öğelerin ve ek iç boşluğun kapladığı yer */
  besideWidth?: number;
};

/** Yazının iki yanındaki toplam boşluk: ekran başlığında ve kartın içinde. Öbür yazılar kartta sayılır. */
const TITLE_MARGINS = 2 * spacing.lg;
const CARD_MARGINS = 2 * (spacing.lg + spacing.md + size.outline);

/**
 * Yazının en uzun kelimesinin satıra sığdığı en büyük yazı büyütmesi. `besideWidth`, `AppText`e
 * verilenle aynıdır.
 */
export function useFittingScale() {
  const { width } = useWindowDimensions();
  return (text: string, variant: keyof typeof typography, besideWidth = 0) => {
    const margins = (variant === 'title' ? TITLE_MARGINS : CARD_MARGINS) + besideWidth;
    return largestScale(
      text,
      typography[variant].fontSize,
      Math.min(width, size.contentMaxWidth) - margins,
    );
  };
}

/**
 * Satırdaki yardımcı yazıların (`caption`) büyüme sınırı: uzun kelimesi yüzünden az büyüyen adın
 * (`label`) boyunu geçmezler.
 */
export function useDetailScale() {
  const fittingScale = useFittingScale();
  return (title: string, besideWidth: number) =>
    (fittingScale(title, 'label', besideWidth) * typography.label.fontSize) /
    typography.caption.fontSize;
}

/** Yazı, en uzun kelimesi satıra sığana kadar büyür; kelime ortasından bölünmez. */
export function AppText({
  variant = 'body',
  color = 'text',
  style,
  maxFontSizeMultiplier,
  besideWidth,
  ...props
}: AppTextProps) {
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  const fittingScale = useFittingScale();
  const fits =
    typeof props.children === 'string'
      ? fittingScale(props.children, variant, besideWidth)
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

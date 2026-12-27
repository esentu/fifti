import { spacing, typography } from '@/theme';

import { AppText } from './app-text';

/** İşaret bundan fazla büyümez; büyük yazıda yer başlığa kalır. */
const MAX_SCALE = 1.5;

/** "›" işaretinin telefonun yazı boyundaki yeri, solundaki boşlukla */
export const arrowSpace = (fontScale: number) =>
  spacing.md + 0.5 * typography.heading.fontSize * Math.min(MAX_SCALE, fontScale);

/** "›" işaretinin en geniş hâli ve başlıkla arasındaki boşluk; `AppText`e `besideWidth` olarak verilir. */
export const ARROW_SPACE = arrowSpace(MAX_SCALE);

/** Satırın ya da kartın sağındaki işaret; ekran okuyucuda satırın kendisi okunur. */
export function RowSign({ sign }: { sign: '›' | '⋯' }) {
  return (
    <AppText variant="heading" color="textMuted" maxFontSizeMultiplier={MAX_SCALE}>
      {sign}
    </AppText>
  );
}

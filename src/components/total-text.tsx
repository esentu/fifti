import { typography } from '@/theme';
import { wordsFit } from '@/theme/fit-words';

import { AppText } from './app-text';
import { CARD_INSET, useCardWidth } from './use-content-width';

/** Karttaki büyük toplam. Normal boyda da sığmıyorsa küçük başlıkla yazılır; sayı bölünmez. */
export function TotalText({ children }: { children: string }) {
  const cardWidth = useCardWidth();
  const fits = wordsFit([{ text: children, fontSize: typography.title.fontSize }], cardWidth, 1);
  return (
    <AppText variant={fits ? 'title' : 'heading'} besideWidth={fits ? 2 * CARD_INSET : 0}>
      {children}
    </AppText>
  );
}

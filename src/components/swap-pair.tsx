import { useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { useSwapTexts } from '@/i18n/use-swap-texts';
import type { LocalDate } from '@/lib/local-date';
import type { Difficulty } from '@/lib/tasks';
import { LARGE_TEXT, radius, size, spacing, typography, useColors } from '@/theme';
import { wordsFit } from '@/theme/fit-words';

import { AppText } from './app-text';
import { useCardWidth } from './use-content-width';

type Side = { title: string; day: LocalDate; difficulty: Difficulty };

export type SwapPairProps = {
  /** Takastan sonra kişinin yapacağı iş */
  mine: Side;
  /** Takastan sonra diğer kişinin yapacağı iş */
  theirs: Side;
  partner: string;
  today: LocalDate;
  /** Oyunlaştırma açık; zorluğun yanında puanı da yazar. */
  game: boolean;
  /** İkilinin genişliği; verilmezse karttaki yeridir. */
  width?: number;
};

/** Takas ikilisi: takastan sonra kimin hangi işi yapacağı. Kişinin kendisi soldadır, sığmazsa üstte. */
export function SwapPair({ mine, theirs, partner, today, game, width }: SwapPairProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const texts = useSwapTexts();
  const { fontScale } = useWindowDimensions();
  const cardWidth = useCardWidth();
  const space = width ?? cardWidth;
  const half = (space - spacing.sm) / 2 - BOX_INSETS;
  const boxes = [
    { heading: t('swap.you'), side: mine },
    { heading: t('swap.other', { name: partner }), side: theirs },
  ].map(({ heading, side }) => ({
    heading,
    title: side.title,
    details: [texts.day(side.day, today), texts.difficulty(side.difficulty, game)],
  }));
  const fits = boxes.every(
    ({ heading, title, details }) =>
      wordsFit([{ text: title, fontSize: typography.label.fontSize }], half, fontScale) &&
      wordsFit(
        [heading, ...details].map((text) => ({ text, fontSize: typography.caption.fontSize })),
        half,
        fontScale,
      ),
  );
  const stacked = fontScale > LARGE_TEXT || !fits;
  const besideWidth = stacked ? BOX_INSETS : cardWidth - half;

  return (
    <View testID="swap-pair" style={[styles.pair, !stacked && styles.sideBySide]}>
      {boxes.map(({ heading, title, details }, index) => (
        <View
          key={index}
          accessible
          accessibilityLabel={`${heading}: ${[title, ...details.map(texts.spoken)].join(', ')}`}
          style={[
            styles.box,
            !stacked && styles.half,
            { backgroundColor: colors.background, borderColor: colors.divider },
          ]}>
          <AppText variant="caption" color="textMuted" besideWidth={besideWidth}>
            {heading}
          </AppText>
          <AppText variant="label" besideWidth={besideWidth}>
            {title}
          </AppText>
          {details.map((text) => (
            <AppText key={text} variant="caption" besideWidth={besideWidth}>
              {text}
            </AppText>
          ))}
        </View>
      ))}
    </View>
  );
}

/**
 * Ekrandaki kartın ikilisi. İşlerden birinin adı değişince yeni ad, ikiliyi uzatmıyorsa yerinde
 * görünür; uzatıyorsa kart yeniden kurulana kadar eskisi durur. Yeni ad önce gizli ölçülür.
 */
export function SteadySwapPair(props: SwapPairProps) {
  const [titles, setTitles] = useState({ mine: props.mine.title, theirs: props.theirs.title });
  const height = useRef(0);
  const wanted = { mine: props.mine.title, theirs: props.theirs.title };
  const same = wanted.mine === titles.mine && wanted.theirs === titles.theirs;
  return (
    <View>
      <View
        testID="swap-pair-place"
        onLayout={({ nativeEvent }) => {
          height.current = Math.max(height.current, nativeEvent.layout.height);
        }}>
        <SwapPair
          {...props}
          mine={{ ...props.mine, title: titles.mine }}
          theirs={{ ...props.theirs, title: titles.theirs }}
        />
      </View>
      {!same && (
        <View
          key={`${wanted.mine}\n${wanted.theirs}`}
          testID="swap-pair-trial"
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          onLayout={({ nativeEvent }) => {
            if (nativeEvent.layout.height <= height.current) setTitles(wanted);
          }}
          style={styles.trial}>
          <SwapPair {...props} />
        </View>
      )}
    </View>
  );
}

const BOX_PADDING = spacing.sm + spacing.xs;
/** Kutunun iki yanındaki iç boşluk ve kenarlık */
const BOX_INSETS = 2 * (BOX_PADDING + size.outline);

const styles = StyleSheet.create({
  pair: { gap: spacing.sm },
  sideBySide: { flexDirection: 'row' },
  box: {
    padding: BOX_PADDING,
    gap: spacing.xs,
    borderRadius: radius.md,
    borderWidth: size.outline,
  },
  half: { flex: 1 },
  trial: { position: 'absolute', top: 0, left: 0, right: 0, opacity: 0 },
});

import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { spacing, typography, type ThemeColors } from '@/theme';
import { shownWidth, wordsFit } from '@/theme/fit-words';

import { AppText } from './app-text';
import { useCardWidth } from './use-content-width';

type ValueLineProps = {
  name: string;
  value: string;
  nameVariant?: 'body' | 'caption';
  nameColor?: keyof ThemeColors;
};

/**
 * Kartta solda ad, sağda tutar ya da sayı; yan yana sığmazlarsa alt alta. Ekran okuyucu ikisini
 * birlikte okur.
 */
export function ValueLine({
  name,
  value,
  nameVariant = 'body',
  nameColor = 'textMuted',
}: ValueLineProps) {
  const { fontScale } = useWindowDimensions();
  const cardWidth = useCardWidth();
  const besideName = oneLineWidth(value, typography.label.fontSize, fontScale) + spacing.md;
  const stacked = !wordsFit(
    [{ text: name, fontSize: typography[nameVariant].fontSize }],
    cardWidth - besideName,
    fontScale,
  );
  return (
    <View accessible accessibilityLabel={`${name}, ${value}`} style={!stacked && styles.line}>
      <AppText variant={nameVariant} color={nameColor} style={!stacked && styles.name}>
        {name}
      </AppText>
      <AppText variant="label">{value}</AppText>
    </View>
  );
}

/** Yazının tek satırda kapladığı yaklaşık yer; boşluktan bölünmediği varsayılır. */
export const oneLineWidth = (text: string, fontSize: number, fontScale: number) =>
  shownWidth(text.replace(/ /g, '\u00a0'), fontSize, fontScale);

const styles = StyleSheet.create({
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  name: { flexShrink: 1 },
});

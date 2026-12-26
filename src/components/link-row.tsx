import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';

type LinkRowProps = { text: string; label: string; onPress: () => void };

/** Soru ve yanındaki metin düğmesi; sığmazsa düğme alt satıra geçer. */
export function LinkRow({ text, label, onPress }: LinkRowProps) {
  return (
    <View style={styles.row}>
      <AppText color="textMuted">{text}</AppText>
      <Button kind="text" label={label} onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: spacing.sm,
  },
});

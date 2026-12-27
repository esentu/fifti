import { StyleSheet, View } from 'react-native';

import { size, spacing } from '@/theme';

import { Button } from './button';
import { ScreenTitle } from './screen-title';

type TabHeaderProps = {
  title: string;
  action?: { label: string; onPress: () => void } | false;
};

/** Ana ekranın başlığı ve sağındaki ekleme düğmesi */
export function TabHeader({ title, action }: TabHeaderProps) {
  return (
    <View style={styles.header}>
      <ScreenTitle>{title}</ScreenTitle>
      {action && <Button kind="text" label={action.label} onPress={action.onPress} />}
    </View>
  );
}

const styles = StyleSheet.create({
  // Yan yana sığmazsa düğme alt satıra iner.
  header: {
    // Düğme belirince başlık yerinden oynamaz.
    minHeight: size.touchTarget,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.md,
  },
});

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { size, spacing } from '@/theme';

/** İki öğe yan yana sığmazsa ikincisi alt satıra iner. */
export function TopBar({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.bar}>
      <View>{left}</View>
      <View>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: size.touchTarget,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.md,
  },
});

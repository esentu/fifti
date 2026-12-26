import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { size, spacing } from '@/theme';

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
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
});

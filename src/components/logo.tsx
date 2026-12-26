import { StyleSheet, View } from 'react-native';

import { brand } from '@/theme';

/** Süstür, ekran okuyucudan gizlenir. */
export function Logo({ size }: { size: number }) {
  const gap = size * 0.04;
  const half = { width: (size - gap) / 2, height: size };
  const round = size / 2;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.row, { gap }]}>
      <View
        style={[half, styles.left, { borderTopLeftRadius: round, borderBottomLeftRadius: round }]}
      />
      <View
        style={[
          half,
          styles.right,
          { borderTopRightRadius: round, borderBottomRightRadius: round },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  left: { backgroundColor: brand.coral },
  right: { backgroundColor: brand.blue },
});

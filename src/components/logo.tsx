import { StyleSheet, View } from 'react-native';

import { HalfCircle } from './half-circle';

type LogoProps = {
  size: number;
  /** Ev rozetinde ikinci üye beklenirken sağ yarım boştur. */
  waiting?: boolean;
};

/** Logo ve ev rozeti. Süstür, ekran okuyucudan gizlenir. */
export function Logo({ size, waiting }: LogoProps) {
  const gap = size * 0.04;
  const half = { size, width: (size - gap) / 2 };

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.row, { gap }]}>
      <HalfCircle side="left" {...half} />
      <HalfCircle side="right" {...half} empty={waiting} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row' } });

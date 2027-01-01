import { StyleSheet, View } from 'react-native';

import { radius, spacing, useColors } from '@/theme';

type ShareBarProps = {
  /** 0 ile 1 arası */
  share: number;
  /** Küçük pay da görünsün diye dolu kısmın en küçük genişliği */
  minWidth?: number;
};

/** Payı gösteren çubuk. Süstür: aynı bilgi yanında yazar. */
export function ShareBar({ share, minWidth }: ShareBarProps) {
  const colors = useColors();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.bar, { backgroundColor: colors.divider }]}>
      <View
        style={[styles.filled, { backgroundColor: colors.primary, width: `${share * 100}%`, minWidth }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: spacing.sm, borderRadius: radius.pill, overflow: 'hidden' },
  filled: { height: '100%', borderRadius: radius.pill },
});

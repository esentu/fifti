import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { radius, size, spacing, useColors } from '@/theme';

import { AppText } from './app-text';

export function Card({ title, children }: { title: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.outline,
  },
});

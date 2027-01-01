import type { ComponentRef, ReactNode, Ref } from 'react';
import { StyleSheet, View, type Text } from 'react-native';

import { radius, size, spacing, useColors } from '@/theme';

import { AppText } from './app-text';

type CardProps = {
  title: string;
  /** Ekran okuyucu odağı başlığa verilecekse */
  titleRef?: Ref<ComponentRef<typeof Text>>;
  children: ReactNode;
};

export function Card({ title, titleRef, children }: CardProps) {
  const colors = useColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
      <AppText ref={titleRef} variant="heading" accessibilityRole="header">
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

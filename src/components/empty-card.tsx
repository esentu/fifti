import { StyleSheet, View } from 'react-native';

import { radius, size, spacing, useColors } from '@/theme';

import { AppText } from './app-text';
import { Logo } from './logo';

/** Ekranda gösterilecek bir şey yokken duran kart */
export function EmptyCard({ title, body }: { title: string; body: string }) {
  const colors = useColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
      <Logo size={56} />
      <View style={styles.texts}>
        <AppText variant="heading" accessibilityRole="header" style={styles.centered}>
          {title}
        </AppText>
        <AppText color="textMuted" style={styles.centered}>
          {body}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: size.outline,
  },
  texts: { gap: spacing.sm },
  centered: { textAlign: 'center' },
});

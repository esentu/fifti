import { StyleSheet, View } from 'react-native';

import { radius, size, spacing, useColors } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { Logo } from './logo';

type EmptyCardProps = {
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
};

/** Ekranda gösterilecek bir şey yokken duran kart */
export function EmptyCard({ title, body, action }: EmptyCardProps) {
  const colors = useColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
      <Logo size={56} />
      <View style={styles.texts}>
        <AppText
          variant="heading"
          accessibilityRole="header"
          besideWidth={EXTRA_PADDING}
          style={styles.centered}>
          {title}
        </AppText>
        {body && (
          <AppText color="textMuted" besideWidth={EXTRA_PADDING} style={styles.centered}>
            {body}
          </AppText>
        )}
      </View>
      {action && <Button label={action.label} onPress={action.onPress} />}
    </View>
  );
}

/** İç boşluğu öbür kartlarınkinden bu kadar fazladır. */
const EXTRA_PADDING = 2 * (spacing.lg - spacing.md);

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

import { Pressable, StyleSheet, View } from 'react-native';

import { radius, size, spacing, useColors } from '@/theme';

import { AppText } from './app-text';
import { ARROW_SPACE, RowSign } from './row-sign';

/** `body` yoksa kart tek satırlıktır. */
type LinkCardProps = { title: string; body?: string; onPress: () => void };

/** Tamamı dokunulan, başka ekrana götüren kart */
export function LinkCard({ title, body, onPress }: LinkCardProps) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={body}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: pressed ? colors.background : colors.surface,
          borderColor: colors.outline,
        },
      ]}>
      <View style={styles.texts}>
        <AppText variant={body ? 'heading' : 'label'} besideWidth={ARROW_SPACE}>
          {title}
        </AppText>
        {body && (
          <AppText color="textMuted" besideWidth={ARROW_SPACE}>
            {body}
          </AppText>
        )}
      </View>
      <RowSign sign="›" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: size.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.outline,
  },
  texts: { flex: 1, gap: spacing.xs },
});

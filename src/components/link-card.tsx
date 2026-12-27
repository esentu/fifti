import { Pressable, StyleSheet, View } from 'react-native';

import { radius, size, spacing, typography, useColors } from '@/theme';

import { AppText } from './app-text';

/** "›" bundan fazla büyümez; büyük yazıda yer başlığa kalır. */
const ARROW_SCALE = 1.5;
/** İşaretin en geniş hâli ve aradaki boşluk */
const ARROW_SPACE = spacing.md + 0.5 * typography.heading.fontSize * ARROW_SCALE;

type LinkCardProps = { title: string; body: string; onPress: () => void };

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
        <AppText variant="heading" besideWidth={ARROW_SPACE}>
          {title}
        </AppText>
        <AppText color="textMuted">{body}</AppText>
      </View>
      <AppText variant="heading" color="textMuted" maxFontSizeMultiplier={ARROW_SCALE}>
        ›
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.outline,
  },
  texts: { flex: 1, gap: spacing.xs },
});

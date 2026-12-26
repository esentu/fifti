import { Pressable, StyleSheet } from 'react-native';

import { useTranslation } from '@/i18n';
import { size, spacing } from '@/theme';

import { AppText } from './app-text';

export function BackButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.back')}
      onPress={onPress}
      style={styles.button}>
      <AppText variant="label" color="link">
        ‹
      </AppText>
      <AppText variant="label" color="link">
        {t('common.back')}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: size.touchTarget,
    minWidth: size.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});

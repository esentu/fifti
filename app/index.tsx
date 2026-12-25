import { StyleSheet, Text, View } from 'react-native';

import { useTranslation } from '@/i18n';

export default function StartScreen() {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>
        {t('start.title')}
      </Text>
      <Text style={styles.subtitle}>{t('start.subtitle')}</Text>
    </View>
  );
}

// Renk ve yazı tokenları #8 ile src/theme/ içinden gelecek.
const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
  },
  subtitle: {
    marginTop: 8,
    fontSize: 16,
    textAlign: 'center',
  },
});

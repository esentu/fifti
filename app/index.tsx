import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Logo } from '@/components/logo';
import { MessageBox } from '@/components/message-box';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { useTranslation } from '@/i18n';
import { useSession } from '@/session/session-provider';
import { spacing, useColors } from '@/theme';

/** Açılış: oturum ve ev bilgisi gelene kadar görünür (docs/design/acilis.md). */
export default function OpeningScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const { state, retry, signOut } = useSession();

  const error = state.status === 'opening' ? state.error : null;
  const retrying = state.status === 'opening' && state.retrying;

  return (
    <Screen centered>
      <View style={styles.brand}>
        <Logo size={72} />
        <ScreenTitle>{t('start.title')}</ScreenTitle>
      </View>
      {error || retrying ? (
        <>
          {error && <MessageBox message={t(`error.${error}`)} />}
          <Button
            label={t('common.retry')}
            busyLabel={retrying ? t('common.loading') : undefined}
            onPress={retry}
          />
          <Button kind="text" label={t('common.signOut')} onPress={signOut} />
        </>
      ) : (
        <ActivityIndicator color={colors.link} accessibilityLabel={t('common.loading')} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', gap: spacing.md },
});

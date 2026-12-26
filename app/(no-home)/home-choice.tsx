import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { LinkCard } from '@/components/link-card';
import { Logo } from '@/components/logo';
import { MessageBox } from '@/components/message-box';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { TopBar } from '@/components/top-bar';
import { useTranslation } from '@/i18n';
import { useHousehold } from '@/session/use-household';
import { spacing } from '@/theme';

/** Ev seçimi (docs/design/ev-secimi.md) */
export default function HomeChoiceScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { homeExit, startHomeRequest, signOut } = useHousehold();

  const open = (path: '/home-create' | '/home-join' | '/no-home-settings') => {
    // Geri dönünce "Ev silindi" ya da "Evden ayrıldın" yeniden görünmez.
    if (homeExit) startHomeRequest()(null);
    router.navigate(path);
  };

  return (
    <Screen>
      <TopBar
        left={
          <Button
            kind="text"
            label={t('settings.title')}
            onPress={() => open('/no-home-settings')}
          />
        }
        right={<Button kind="text" label={t('common.signOut')} onPress={signOut} />}
      />
      {homeExit && (
        <MessageBox
          tone="info"
          message={t(homeExit === 'left' ? 'homeLeave.done' : 'homeDelete.done')}
        />
      )}
      <View style={styles.heading}>
        <Logo size={32} />
        <ScreenTitle>{t('homeChoice.title')}</ScreenTitle>
        <AppText color="textMuted">{t('homeChoice.subtitle')}</AppText>
      </View>
      <View style={styles.cards}>
        <LinkCard
          title={t('homeChoice.createTitle')}
          body={t('homeChoice.createBody')}
          onPress={() => open('/home-create')}
        />
        <LinkCard
          title={t('homeChoice.joinTitle')}
          body={t('homeChoice.joinBody')}
          onPress={() => open('/home-join')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.sm },
  cards: { gap: spacing.md },
});

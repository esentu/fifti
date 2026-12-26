import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Logo } from '@/components/logo';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { TopBar } from '@/components/top-bar';
import { useTranslation } from '@/i18n';
import { useSession } from '@/session/session-provider';

/** Geçici: "Ev kur" ve "Kodla katıl" kartları #8 ile gelir (docs/design/ev-secimi.md). */
export default function HomeChoiceScreen() {
  const { t } = useTranslation();
  const { signOut } = useSession();

  return (
    <Screen>
      <TopBar
        left={<Logo size={32} />}
        right={<Button kind="text" label={t('common.signOut')} onPress={signOut} />}
      />
      <View>
        <ScreenTitle>{t('homeChoice.title')}</ScreenTitle>
        <AppText color="textMuted">{t('homeChoice.subtitle')}</AppText>
      </View>
    </Screen>
  );
}

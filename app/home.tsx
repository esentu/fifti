import { Button } from '@/components/button';
import { Logo } from '@/components/logo';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { TopBar } from '@/components/top-bar';
import { useTranslation } from '@/i18n';
import { useSession } from '@/session/session-provider';

/** Geçici: ev ekranı #8 ile gelir (docs/design/ev-ekrani.md). O zamana kadar yalnızca çıkış yapılır. */
export default function HomeScreen() {
  const { t } = useTranslation();
  const { signOut } = useSession();

  return (
    <Screen>
      <TopBar
        left={<Logo size={32} />}
        right={<Button kind="text" label={t('common.signOut')} onPress={signOut} />}
      />
      <ScreenTitle>{t('start.title')}</ScreenTitle>
    </Screen>
  );
}

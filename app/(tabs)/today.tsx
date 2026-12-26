import { useRouter } from 'expo-router';

import { EmptyCard } from '@/components/empty-card';
import { HomeRefreshControl, HomeTopMessage } from '@/components/home-refresh';
import { LinkCard } from '@/components/link-card';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { useHome } from '@/hooks/use-home';
import { useTranslation } from '@/i18n';

/** Bugün (docs/design/bugun.md) */
export default function TodayScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const home = useHome();

  return (
    <Screen refreshControl={<HomeRefreshControl home={home} />}>
      <ScreenTitle>{t('tab.today')}</ScreenTitle>
      {/* Kod yenileme ve silmenin sonucu yalnızca "Ev"de görünür. */}
      {home.message?.retry && <HomeTopMessage home={home} />}
      {home.household?.members.length === 1 && (
        <LinkCard
          title={t('today.invite.title')}
          body={t('today.invite.body')}
          onPress={() => router.navigate('/home')}
        />
      )}
      <EmptyCard title={t('today.empty.title')} body={t('today.empty.body')} />
    </Screen>
  );
}

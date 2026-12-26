import { useRouter } from 'expo-router';

import { EmptyCard } from '@/components/empty-card';
import { LinkCard } from '@/components/link-card';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { useTranslation } from '@/i18n';
import { useHousehold } from '@/session/use-household';

/** Bugün (docs/design/bugun.md) */
export default function TodayScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { household } = useHousehold();

  return (
    <Screen>
      <ScreenTitle>{t('tab.today')}</ScreenTitle>
      {household?.members.length === 1 && (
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

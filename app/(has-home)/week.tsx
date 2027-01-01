import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BackButton } from '@/components/back-button';
import { HomeRefreshControl } from '@/components/home-refresh';
import { LinkCard } from '@/components/link-card';
import { MessageBox } from '@/components/message-box';
import { NoticePlace } from '@/components/notice-place';
import { RewardCard } from '@/components/reward-card';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { PendingCard } from '@/components/summary-card';
import { TopBar } from '@/components/top-bar';
import { GoalCard, HealthCard } from '@/components/week-cards';
import { useExpenses } from '@/hooks/use-expenses';
import { useFormExit } from '@/hooks/use-form-exit';
import { useHome } from '@/hooks/use-home';
import { useTasks } from '@/hooks/use-tasks';
import { useCloseWhenGameOff, useWeekScreen } from '@/hooks/use-week';
import { useTranslation } from '@/i18n';
import { spacing } from '@/theme';

/** Evin haftası (docs/design/evin-haftasi.md) */
export default function WeekScreen() {
  const { household } = useHome();
  const { list } = useTasks();
  const [homeId] = useState(() => (list?.game_enabled ? household?.id : undefined));
  if (!homeId) return <Redirect href="/today" />;
  return <HomeWeekScreen homeId={homeId} />;
}

function HomeWeekScreen({ homeId }: { homeId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { household } = useHome();
  const { viewed, currentMonth, showMonth } = useExpenses();
  const { week, error, notice, pulling, refresh } = useWeekScreen();
  const { close } = useFormExit(homeId, '/today');
  useCloseWhenGameOff(homeId);
  const alone = household?.members.length === 1;

  const openSummary = () => {
    // Özet, "Giderler"de bakılan ayla değil içinde bulunulan ayla açılır.
    if (viewed && currentMonth) showMonth(currentMonth);
    router.navigate({ pathname: '/month-summary', params: { from: 'week' } });
  };

  return (
    <Screen refreshControl={<HomeRefreshControl home={{ pulling, refresh }} />}>
      <TopBar left={<BackButton onPress={close} />} />
      <ScreenTitle>{t('week.title')}</ScreenTitle>
      {notice && week ? (
        <NoticePlace notice={notice}>
          <MessageBox tone="info" message={t(`reward.${notice.kind}`)} />
        </NoticePlace>
      ) : (
        error && (
          <MessageBox
            message={t(week ? 'week.notUpdated' : `error.${error}`)}
            action={{ label: t('common.retry'), onPress: refresh }}
          />
        )
      )}
      {week ? (
        <View style={styles.cards}>
          <GoalCard week={week} alone={alone} />
          <RewardCard
            homeId={homeId}
            week={week}
            alone={alone}
            onEdit={() => router.navigate('/reward-form')}
          />
          <HealthCard health={week.health} />
          <LinkCard title={t('summary.title')} onPress={openSummary} />
        </View>
      ) : (
        !error && (
          <View style={styles.cards}>
            {(['week.goal.title', 'reward.title', 'health.title'] as const).map((title, index) => (
              <PendingCard
                key={title}
                title={t(title)}
                error={null}
                onRetry={refresh}
                quiet={index > 0}
              />
            ))}
          </View>
        )
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ cards: { gap: spacing.md } });

import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useHomeTab } from '@/hooks/use-home';
import { useTaskTab, type TaskNotice, type TaskPlace } from '@/hooks/use-tasks';
import { useTranslation } from '@/i18n';
import { useFormatDay } from '@/i18n/use-format-day';
import type { LocalDate } from '@/lib/local-date';
import { upcomingDay, type TaskList } from '@/lib/tasks';
import { size, spacing, useColors } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { EmptyCard } from './empty-card';
import { HomeRefreshControl } from './home-refresh';
import { MessageBox } from './message-box';
import { Screen } from './screen';
import { ScreenTitle } from './screen-title';

type TaskTabProps = {
  place: TaskPlace;
  title: string;
  /** Başlığın altında sunucunun verdiği gün yazar. */
  showsDate?: boolean;
  /** Görev varken günün altında duran kısa bilgi */
  summary?: ReactNode;
  /** Mesajın altında, liste gelmeden de görünen kart */
  card?: ReactNode;
  /** Evde hiç görev yokken */
  emptyBody: string;
  /** Yalnızca görev varken çizilir. */
  children: (list: TaskList) => ReactNode;
};

/** "Bugün" ile "Görevler"in ortak çerçevesi: başlık, ekleme düğmesi, mesaj, yükleniyor ve boş hâl */
export function TaskTab({
  place,
  title,
  showsDate,
  summary,
  card,
  emptyBody,
  children,
}: TaskTabProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const router = useRouter();
  const formatDay = useFormatDay();
  const home = useHomeTab();
  const tasks = useTaskTab(place);
  const { list } = tasks;

  const addTask = () => router.navigate({ pathname: '/task-form', params: { from: place } });
  const refresh = () => {
    home.refresh();
    tasks.refresh();
  };
  const hasTasks = !!list && list.tasks.length > 0;
  // Kod yenileme ve silmenin sonucu yalnızca "Ev"de görünür.
  const refreshError =
    tasks.error ? (`error.${tasks.error}` as const) : home.message?.retry && home.message.key;

  return (
    <Screen
      refreshControl={
        <HomeRefreshControl home={{ pulling: home.pulling || tasks.pulling, refresh }} />
      }>
      <View>
        <View style={styles.header}>
          <ScreenTitle>{title}</ScreenTitle>
          {/* Liste gelmeden bugünün günü bilinmez; boş hâlde düğme kartın içindedir. */}
          {hasTasks && <Button kind="text" label={t('task.add')} onPress={addTask} />}
        </View>
        {showsDate && list && <AppText color="textMuted">{formatDay(list.today)}</AppText>}
        {hasTasks && summary}
      </View>
      {tasks.notice?.place === place && list ? (
        <NoticeBox notice={tasks.notice} today={list.today} />
      ) : (
        refreshError && (
          <MessageBox
            message={t(refreshError)}
            action={{ label: t('common.retry'), onPress: refresh }}
          />
        )
      )}
      {card}
      {hasTasks && children(list)}
      {list && !hasTasks && (
        <EmptyCard
          title={t('today.empty.title')}
          body={emptyBody}
          action={{ label: t('today.empty.add'), onPress: addTask }}
        />
      )}
      {!list && !tasks.error && (
        <ActivityIndicator color={colors.link} accessibilityLabel={t('common.loading')} />
      )}
    </Screen>
  );
}

/** Formun ya da tamamlamanın sonucu */
function NoticeBox({ notice, today }: { notice: TaskNotice; today: LocalDate }) {
  const { t } = useTranslation();
  const formatDay = useFormatDay();
  if (notice.kind === 'taskDeleted') return <MessageBox message={t('error.taskDeleted')} />;
  if (notice.kind === 'memberLeft') return <MessageBox message={t('error.memberLeft')} />;
  if (notice.kind === 'deleted') return <MessageBox tone="info" message={t('taskDelete.done')} />;

  const added = notice.kind === 'added';
  const day = upcomingDay(notice.task);
  const message = day
    ? t(added ? 'task.added' : 'task.saved', { date: formatDay(day, today) })
    : t(added ? 'task.addedAsNeeded' : 'task.savedAsNeeded');
  return <MessageBox tone="info" message={message} />;
}

const styles = StyleSheet.create({
  // Yan yana sığmazsa düğme alt satıra iner.
  header: {
    // Düğme belirince başlık yerinden oynamaz.
    minHeight: size.touchTarget,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.md,
  },
});

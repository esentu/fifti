import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useHomeTab } from '@/hooks/use-home';
import { useTaskTab, type TaskNotice, type TaskPlace } from '@/hooks/use-tasks';
import { useTranslation } from '@/i18n';
import { useFormatDay } from '@/i18n/use-format-day';
import type { LocalDate } from '@/lib/local-date';
import { upcomingDay, type TaskList } from '@/lib/tasks';
import { useColors } from '@/theme';

import { AppText } from './app-text';
import { EmptyCard } from './empty-card';
import { HomeRefreshControl } from './home-refresh';
import { MessageBox } from './message-box';
import { NoticePlace } from './notice-place';
import { Screen } from './screen';
import { TabHeader } from './tab-header';

type TaskTabProps = {
  place: TaskPlace;
  title: string;
  /** Başlığın altında sunucunun verdiği gün yazar. */
  showsDate?: boolean;
  /** Görev varken günün altında duran kısa bilgi */
  summary?: ReactNode;
  /** Mesajın altında, liste gelmeden de görünen kart */
  card?: ReactNode;
  /** Liste geldikten sonra en altta duran kart */
  end?: ReactNode;
  /** Ekranın dibinde sabit duran çubuk ve içeriğin dibinde ona ayrılan boşluk */
  overlay?: ReactNode;
  overlaySpace?: number;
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
  end,
  overlay,
  overlaySpace,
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

  const notice = tasks.notice?.place === place && list ? tasks.notice : null;
  const { arrangement } = tasks;
  /** Ekran açıkken kalkan mesajın yeri; satırlar kaymasın diye liste yeniden dizilene kadar durur. */
  const [noticePlace, setNoticePlace] = useState({ arrangement, height: 0 });
  if (noticePlace.arrangement !== arrangement) {
    setNoticePlace({ arrangement, height: notice ? noticePlace.height : 0 });
  }

  return (
    <Screen
      onTouch={tasks.touch}
      overlay={overlay}
      overlaySpace={overlaySpace}
      refreshControl={
        <HomeRefreshControl home={{ pulling: home.pulling || tasks.pulling, refresh }} />
      }>
      <View>
        {/* Liste gelmeden bugünün günü bilinmez; boş hâlde düğme kartın içindedir. */}
        <TabHeader title={title} action={hasTasks && { label: t('task.add'), onPress: addTask }} />
        {showsDate && list && <AppText color="textMuted">{formatDay(list.today)}</AppText>}
        {hasTasks && summary}
      </View>
      {(notice || refreshError || noticePlace.height > 0) && (
        <View
          testID="notice-place"
          onLayout={({ nativeEvent }) => {
            if (notice) setNoticePlace({ arrangement, height: nativeEvent.layout.height });
          }}
          style={!notice && { minHeight: noticePlace.height }}>
          {notice && list ? (
            <NoticePlace notice={notice}>
              <NoticeBox notice={notice} today={list.today} />
            </NoticePlace>
          ) : (
            refreshError && (
              <MessageBox
                message={t(refreshError)}
                action={{ label: t('common.retry'), onPress: refresh }}
              />
            )
          )}
        </View>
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
      {list && end}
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
  if (notice.kind === 'gameOff') return <MessageBox tone="info" message={t('week.gameOff')} />;
  if (notice.kind === 'deleted') return <MessageBox tone="info" message={t('taskDelete.done')} />;

  if (notice.kind === 'swapSent' || notice.kind === 'swapChanged') {
    const sent = notice.kind === 'swapSent';
    return (
      <MessageBox
        tone={sent ? 'info' : 'error'}
        message={t(sent ? 'swap.sent' : 'error.swapChanged')}
      />
    );
  }
  if (notice.kind === 'swapResult') {
    return <MessageBox tone="info" message={t(`swap.${notice.outcome}`)} />;
  }

  const added = notice.kind === 'added';
  const day = upcomingDay(notice.task);
  const message = day
    ? t(added ? 'task.added' : 'task.saved', { date: formatDay(day, today) })
    : t(added ? 'task.addedAsNeeded' : 'task.savedAsNeeded');
  return <MessageBox tone="info" message={message} />;
}

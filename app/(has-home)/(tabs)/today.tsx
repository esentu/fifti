import { useRouter } from 'expo-router';
import { Fragment, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, StyleSheet, View, type Text } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { EmptyCard } from '@/components/empty-card';
import { LinkCard } from '@/components/link-card';
import { NewsBar } from '@/components/news-bar';
import { useScrollToStart } from '@/components/screen';
import { PendingSwapCard, SwapRequestCard } from '@/components/swap-card';
import { TaskSheet } from '@/components/task-sheet';
import { TaskTab } from '@/components/task-tab';
import { TodayRow, type TodayRowRef } from '@/components/today-row';
import { WeekStrip } from '@/components/week-strip';
import { useHome } from '@/hooks/use-home';
import { useSwapActions } from '@/hooks/use-swap-actions';
import { useSwapReason } from '@/hooks/use-swap-reason';
import { useTaskActions } from '@/hooks/use-task-actions';
import { useTasks } from '@/hooks/use-tasks';
import { useTodayLayout } from '@/hooks/use-today-layout';
import { useWeek } from '@/hooks/use-week';
import { useTranslation } from '@/i18n';
import { useFormatDay } from '@/i18n/use-format-day';
import { incomingStatus, outgoingStatus } from '@/lib/swaps';
import { sortTasks, turnAssignee, type TaskList } from '@/lib/tasks';
import { countRemaining, SECTIONS } from '@/lib/today';
import { size, spacing, useColors } from '@/theme';

/** Panel kapanırken verilen ekran okuyucu odağını sistem geri alır. */
const SHEET_CLOSING_MS = 500;

/** Bugün (docs/design/bugun.md) */
export default function TodayScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const router = useRouter();
  const { household } = useHome();
  const { list, arrangement, rearrange, swapResults } = useTasks();
  const members = household?.members ?? [];
  const alone = members.length === 1;
  const placed = useTodayLayout(list, arrangement, alone);
  const week = useWeek();
  const actions = useTaskActions(household?.id);
  const swapActions = useSwapActions(household?.id);
  const swapReason = useSwapReason();
  const [openTask, setOpenTask] = useState<string | null>(null);
  const openedFrom = useRef<TodayRowRef | null>(null);

  const partnerName = members.find(({ is_me }) => !is_me)?.display_name;
  // Eş evden ayrılsa da ekrandaki kartta adı durur.
  const [partner, setPartner] = useState(partnerName);
  if (partnerName && partnerName !== partner) setPartner(partnerName);
  const firstRequest = useRef<ComponentRef<typeof Text>>(null);

  const byId = new Map(list?.tasks.map((task) => [task.id, task]));
  // Panel açıkken görev silinir ya da diğer kişi tamamlarsa panel kapanır.
  const chosen = openTask ? byId.get(openTask) : undefined;
  const choosable = chosen && chosen.status !== 'done' && chosen.status !== 'upcoming';
  // Görev sonradan yeniden yapılacak olsa da panel kendiliğinden açılmaz.
  if (openTask && !choosable) setOpenTask(null);

  const remaining = countRemaining(list?.tasks ?? []);
  const allDone = remaining === 0 && !!list?.tasks.some(({ status }) => status === 'done');
  // Son iş bitince kart satırları kaydırmasın diye, liste yeniden dizilene kadar yalnızca yazı değişir.
  const showsCard = remaining === 0 && (!allDone || !!placed?.settled);
  const summary =
    remaining > 0 ? t('today.remaining', { count: remaining }) : t('today.allDone.title');

  const strip = placed?.game && (
    <WeekStrip week={week.week} error={week.error} onPress={() => router.navigate('/week')} />
  );
  // İşlerin üstünde en çok bir kart olur. Şeridin yeri listeyle birlikte belirlenir: takas isteği
  // gelince ya da kapanınca satırlar kaymaz.
  const stripLast = !!placed?.stripLast || list?.tasks.length === 0;
  // Ekran açıkken ayrılan eşin yerine davet kartı, liste yeniden dizilince gelir.
  const invites = alone && (!placed || placed.alone);

  const requests = placed?.incoming ?? [];
  const swapCard = {
    partner: partner ?? '',
    today: list?.today ?? '',
    game: !!placed?.game,
  };

  const arrived = list?.swaps?.incoming.some(({ id }) => !requests.some((card) => card.id === id));
  const [result] = swapResults.queue.filter(({ homeId }) => homeId === household?.id);
  const resultIds = swapResults.queue
    .filter(({ outcome }) => outcome === result?.outcome)
    .map(({ id }) => id);
  /** Listenin dibinde çubuğa ayrılan yer; çubuk kalksa da liste yeniden dizilene kadar kalır. */
  const [barPlace, setBarPlace] = useState({ arrangement, height: 0 });
  const barHeight = barPlace.arrangement === arrangement ? barPlace.height : 0;
  const bar = {
    onHeight: (height: number) =>
      setBarPlace({ arrangement, height: Math.max(barHeight, height + spacing.sm) }),
  };
  const showRequest = () => {
    rearrange();
    setTimeout(() => {
      const title = firstRequest.current;
      if (title) AccessibilityInfo.sendAccessibilityEvent(title, 'focus');
    }, SHEET_CLOSING_MS);
  };

  const closeSheet = () => {
    setOpenTask(null);
    setTimeout(() => {
      const row = openedFrom.current?.current;
      if (row) AccessibilityInfo.sendAccessibilityEvent(row, 'focus');
    }, SHEET_CLOSING_MS);
  };

  return (
    <>
      <TaskTab
        place="today"
        title={t('tab.today')}
        showsDate
        summary={!showsCard && <AppText variant="captionStrong">{summary}</AppText>}
        emptyBody={t('today.empty.body')}
        card={
          invites ? (
            <LinkCard
              title={t('today.invite.title')}
              body={t('today.invite.body')}
              onPress={() => router.navigate('/home')}
            />
          ) : (
            requests.map((swap, index) => {
              const state = swapActions.stateOf(swap.id);
              return (
                <SwapRequestCard
                  key={`${arrangement}-${swap.id}`}
                  {...swapCard}
                  swap={swap}
                  state={state}
                  status={incomingStatus(list?.swaps, swap.id, state)}
                  titleRef={index === 0 ? firstRequest : undefined}
                  onAnswer={(answer) => swapActions.answer(swap.id, answer)}
                />
              );
            })
          )
        }
        end={
          <>
            {placed?.outgoing.map((swap) => {
              const state = swapActions.stateOf(swap.id);
              return (
                <PendingSwapCard
                  key={`${arrangement}-${swap.id}`}
                  {...swapCard}
                  swap={swap}
                  state={state}
                  status={outgoingStatus(list?.swaps, swap.id, state, alone)}
                  onWithdraw={() => swapActions.answer(swap.id, 'withdraw')}
                />
              );
            })}
            {stripLast && strip}
          </>
        }
        overlaySpace={barHeight}
        overlay={
          arrived ? (
            <ArrivedBar key={`${arrangement}-arrived`} {...bar} onShow={showRequest} />
          ) : (
            result && (
              <NewsBar
                key={`${arrangement}-${result.outcome}`}
                {...bar}
                message={t(`swap.${result.outcome}`)}
                action={{ label: t('swap.ok'), onPress: () => swapResults.remove(resultIds) }}
                onShown={() => swapResults.markSeen(resultIds)}
              />
            )
          )
        }>
        {(current) => (
          <>
            {!stripLast && strip}
            {showsCard &&
              (allDone ? (
                <EmptyCard title={t('today.allDone.title')} body={t('today.allDone.body')} />
              ) : (
                <NothingCard list={current} />
              ))}
            {SECTIONS.map((section) => {
              const tasks = (placed?.layout[section] ?? []).flatMap((id) => byId.get(id) ?? []);
              if (tasks.length === 0) return null;
              return (
                <Card key={section} title={t(`today.section.${section}`)}>
                  <View>
                    {tasks.map((task, index) => (
                      <Fragment key={task.id}>
                        {index > 0 && (
                          <View style={[styles.divider, { backgroundColor: colors.divider }]} />
                        )}
                        <TodayRow
                          task={task}
                          members={members}
                          actions={actions}
                          game={placed?.game ? placed : null}
                          swapKnown={placed?.swapped.has(task.id)}
                          onOpen={(row) => {
                            openedFrom.current = row;
                            setOpenTask(task.id);
                          }}
                        />
                      </Fragment>
                    ))}
                  </View>
                </Card>
              );
            })}
          </>
        )}
      </TaskTab>
      {choosable && (
        <TaskSheet
          task={chosen}
          alone={alone}
          onComplete={(together) => {
            closeSheet();
            actions.complete(chosen, together);
          }}
          swap={
            turnAssignee(chosen)?.is_me === false
              ? undefined
              : {
                  reason: swapReason(chosen),
                  onPress: () => {
                    setOpenTask(null);
                    router.navigate({ pathname: '/swap', params: { from: 'today', id: chosen.id } });
                  },
                }
          }
          onEdit={() => {
            setOpenTask(null);
            router.navigate({ pathname: '/task-form', params: { from: 'today', id: chosen.id } });
          }}
          onClose={closeSheet}
        />
      )}
    </>
  );
}

/** Ekran açıkken gelen takas isteği. "Göster" kartı getirir ve ekranı başa kaydırır. */
function ArrivedBar({
  onShow,
  onHeight,
}: {
  onShow: () => void;
  onHeight: (height: number) => void;
}) {
  const { t } = useTranslation();
  const scrollToStart = useScrollToStart();
  return (
    <NewsBar
      message={t('swap.arrived')}
      action={{
        label: t('swap.show'),
        onPress: () => {
          onShow();
          scrollToStart();
        },
      }}
      onHeight={onHeight}
    />
  );
}

/** Görev var ama bugüne iş düşmüyor; sıradakini söyler (H11.8). */
function NothingCard({ list: { tasks, today } }: { list: TaskList }) {
  const { t, language } = useTranslation();
  const formatDay = useFormatDay();
  // Bekleyen iş yokken sıralamanın başındaki, günü en yakın görevdir.
  const [next] = sortTasks(tasks, language);
  return (
    <EmptyCard
      title={t('today.nothing.title')}
      body={
        next.next_on
          ? t('today.nothing.next', { task: next.title, date: formatDay(next.next_on, today) })
          : undefined
      }
    />
  );
}

const styles = StyleSheet.create({ divider: { height: size.outline } });

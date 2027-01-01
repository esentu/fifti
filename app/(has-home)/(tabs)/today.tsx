import { useRouter } from 'expo-router';
import { Fragment, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { EmptyCard } from '@/components/empty-card';
import { LinkCard } from '@/components/link-card';
import { TaskSheet } from '@/components/task-sheet';
import { TaskTab } from '@/components/task-tab';
import { TodayRow, type TodayRowRef } from '@/components/today-row';
import { WeekStrip } from '@/components/week-strip';
import { useHome } from '@/hooks/use-home';
import { useTaskActions } from '@/hooks/use-task-actions';
import { useTasks } from '@/hooks/use-tasks';
import { useTodayLayout } from '@/hooks/use-today-layout';
import { useWeek } from '@/hooks/use-week';
import { useTranslation } from '@/i18n';
import { useFormatDay } from '@/i18n/use-format-day';
import { sortTasks, type TaskList } from '@/lib/tasks';
import { countRemaining, SECTIONS } from '@/lib/today';
import { size, useColors } from '@/theme';

/** Panel kapanırken verilen ekran okuyucu odağını sistem geri alır. */
const SHEET_CLOSING_MS = 500;

/** Bugün (docs/design/bugun.md) */
export default function TodayScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const router = useRouter();
  const { household } = useHome();
  const { list, arrangement } = useTasks();
  const placed = useTodayLayout(list, arrangement);
  const week = useWeek();
  const actions = useTaskActions(household?.id);
  const [openTask, setOpenTask] = useState<string | null>(null);
  const openedFrom = useRef<TodayRowRef | null>(null);

  const members = household?.members ?? [];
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
  // İşlerin üstünde en çok bir kart olur; davet kartı varken şerit en alttadır.
  const stripLast = members.length === 1 || list?.tasks.length === 0;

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
          members.length === 1 && (
            <LinkCard
              title={t('today.invite.title')}
              body={t('today.invite.body')}
              onPress={() => router.navigate('/home')}
            />
          )
        }
        end={stripLast && strip}>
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
          alone={members.length === 1}
          onComplete={(together) => {
            closeSheet();
            actions.complete(chosen, together);
          }}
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

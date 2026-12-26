import { useRouter } from 'expo-router';

import { EmptyCard } from '@/components/empty-card';
import { LinkCard } from '@/components/link-card';
import { TaskTab } from '@/components/task-tab';
import { useHome } from '@/hooks/use-home';
import { useTranslation } from '@/i18n';
import { useFormatDay } from '@/i18n/use-format-day';
import { sortTasks, type TaskList } from '@/lib/tasks';

/** Bugün (docs/design/bugun.md) */
export default function TodayScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { household } = useHome();

  return (
    <TaskTab
      place="today"
      title={t('tab.today')}
      showsDate
      emptyBody={t('today.empty.body')}
      card={
        household?.members.length === 1 && (
          <LinkCard
            title={t('today.invite.title')}
            body={t('today.invite.body')}
            onPress={() => router.navigate('/home')}
          />
        )
      }>
      {(list) => <TodaySummary list={list} />}
    </TaskTab>
  );
}

/**
 * Bugünün işleri burada listelenip tamamlanana kadar (#32) kaç iş kaldığını söyler ve "Görevler"e
 * götürür.
 */
function TodaySummary({ list: { tasks, today } }: { list: TaskList }) {
  const { t, language } = useTranslation();
  const router = useRouter();
  const formatDay = useFormatDay();
  const remaining = tasks.filter(({ status }) => status === 'overdue' || status === 'due').length;

  if (remaining > 0) {
    return (
      <LinkCard
        title={t('tab.tasks')}
        body={t('today.remaining', { count: remaining })}
        onPress={() => router.navigate('/tasks')}
      />
    );
  }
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

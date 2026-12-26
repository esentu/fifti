import { useRouter } from 'expo-router';
import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';

import { TaskRow } from '@/components/task-row';
import { TaskTab } from '@/components/task-tab';
import { useHome } from '@/hooks/use-home';
import { useTranslation } from '@/i18n';
import { sortTasks } from '@/lib/tasks';
import { radius, size, useColors } from '@/theme';

/** Görevler (docs/design/gorevler.md) */
export default function TasksScreen() {
  const { t, language } = useTranslation();
  const colors = useColors();
  const router = useRouter();
  const members = useHome().household?.members ?? [];

  return (
    <TaskTab place="tasks" title={t('tab.tasks')} emptyBody={t('tasks.empty.body')}>
      {({ tasks, today }) => (
        <View
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
          {sortTasks(tasks, language).map((task, index) => (
            <Fragment key={task.id}>
              {index > 0 && <View style={[styles.divider, { backgroundColor: colors.divider }]} />}
              <TaskRow
                task={task}
                today={today}
                members={members}
                onPress={() =>
                  router.navigate({
                    pathname: '/task-form',
                    params: { from: 'tasks', id: task.id },
                  })
                }
              />
            </Fragment>
          ))}
        </View>
      )}
    </TaskTab>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: size.outline, overflow: 'hidden' },
  divider: { height: size.outline },
});

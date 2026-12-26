import { useRef, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import type { useTaskActions } from '@/hooks/use-task-actions';
import { useTranslation } from '@/i18n';
import { useDoneBy } from '@/i18n/use-done-by';
import { useFormatDay } from '@/i18n/use-format-day';
import type { Household } from '@/lib/household';
import type { Task } from '@/lib/tasks';
import { size, spacing, useColors } from '@/theme';

import { AppText } from './app-text';
import { AssigneeLine, useAssigneeName } from './assignee-line';
import { CheckCircle } from './check-circle';
import { CompletionLine, UndoButton } from './completion-line';
import { RowError } from './row-error';

type TodayRowProps = {
  task: Task;
  members: Household['members'];
  actions: ReturnType<typeof useTaskActions>;
  /** Paneli açar; `row`, panel kapanınca ekran okuyucu odağının döneceği yerdir. */
  onOpen: (row: ComponentRef<typeof View> | null) => void;
};

/** "Bugün" satırı: daire tamamlar, orta kısım ve "⋯" paneli açar (docs/design/bugun.md). */
export function TodayRow({ task, members, actions, onOpen }: TodayRowProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const formatDay = useFormatDay();
  const doneBy = useDoneBy();
  const middle = useRef<ComponentRef<typeof View>>(null);
  const assignee = useAssigneeName()(task.assignee);

  const done = task.status === 'done';
  const completion = done ? (task.completed_today.at(-1) ?? task.last_completion) : null;
  const state = actions.completeState(task);
  const busy = state?.status === 'busy' && !done;
  const locked = done || busy || state?.status === 'filled';
  const together = members.length > 1 && !task.assignee;
  const dueOn =
    task.status === 'overdue' &&
    task.due_on &&
    t('today.dueOn', { date: formatDay(task.due_on) });
  const open = () => onOpen(middle.current);

  return (
    <View style={styles.row}>
      <View style={styles.main}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={t('task.completeLabel', { task: task.title })}
          accessibilityHint={
            locked ? undefined : t(together ? 'task.choose.together' : 'task.choose.me')
          }
          accessibilityState={{
            checked: done || state?.status === 'filled',
            busy,
            disabled: locked,
          }}
          disabled={locked}
          onPress={() => actions.complete(task, together)}
          style={({ pressed }) => [styles.circle, pressed && styles.pressed]}>
          {busy ? (
            <ActivityIndicator color={colors.link} />
          ) : (
            <CheckCircle checked={done || state?.status === 'filled'} />
          )}
        </Pressable>
        {completion ? (
          <View accessible style={styles.middle}>
            <AppText variant="label" color="textMuted">
              {task.title}
            </AppText>
            <AppText variant="caption" color="textMuted">
              {doneBy(completion)}
            </AppText>
          </View>
        ) : (
          <Pressable
            ref={middle}
            accessibilityRole="button"
            accessibilityLabel={[task.title, assignee, dueOn].filter(Boolean).join(', ')}
            accessibilityState={{ disabled: locked }}
            disabled={locked}
            onPress={open}
            style={({ pressed }) => [styles.middle, pressed && styles.pressed]}>
            <AppText variant="label">{task.title}</AppText>
            <AssigneeLine assignee={task.assignee} members={members} />
            {dueOn && <AppText variant="caption">{dueOn}</AppText>}
          </Pressable>
        )}
        {completion ? (
          <UndoButton
            title={task.title}
            completion={completion}
            state={actions.undoState(completion)}
            onUndo={() => actions.undo(task, completion)}
          />
        ) : (
          // Ortadaki düğmeyle aynı paneli açar; ekran okuyucuya ikinci kez okunmaz.
          <Pressable
            testID="row-more"
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            disabled={locked}
            onPress={open}
            style={({ pressed }) => [styles.more, (pressed || locked) && styles.pressed]}>
            <AppText variant="heading" color="textMuted">
              ⋯
            </AppText>
          </Pressable>
        )}
      </View>
      <View style={styles.below}>
        {completion ? (
          <RowError
            state={actions.undoState(completion)}
            onRetry={() => actions.undo(task, completion)}
          />
        ) : (
          <RowError
            state={state}
            onRetry={() => {
              if (state?.status !== 'failed' || !state.attempt) return;
              actions.complete(task, state.attempt.together);
            }}
          />
        )}
        {task.repeat === 'as_needed' &&
          task.completed_today.map((item) => (
            <CompletionLine
              key={item.id}
              title={task.title}
              completion={item}
              state={actions.undoState(item)}
              onUndo={() => actions.undo(task, item)}
            />
          ))}
      </View>
    </View>
  );
}

/** Daire, dokunma alanının içinde bu kadar içeridedir; satır kart başlığıyla hizalanır. */
const CIRCLE_INSET = (size.touchTarget - size.check) / 2;

const styles = StyleSheet.create({
  row: { paddingVertical: spacing.sm },
  main: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  circle: {
    width: size.touchTarget,
    height: size.touchTarget,
    marginLeft: -CIRCLE_INSET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  middle: { flex: 1, minHeight: size.touchTarget, justifyContent: 'center', gap: spacing.xs },
  more: {
    minWidth: size.touchTarget,
    minHeight: size.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  below: { paddingLeft: size.touchTarget - CIRCLE_INSET + spacing.sm },
  pressed: { opacity: 0.6 },
});

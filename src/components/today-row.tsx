import { useRef, useState, type ComponentRef, type RefObject } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { useTaskActions } from '@/hooks/use-task-actions';
import { useTranslation } from '@/i18n';
import { useDoneBy } from '@/i18n/use-done-by';
import { useFormatDay } from '@/i18n/use-format-day';
import type { Household } from '@/lib/household';
import type { Task } from '@/lib/tasks';
import { LARGE_TEXT, size, spacing, typography, useColors } from '@/theme';
import { textWidth } from '@/theme/fit-words';

import { AppText, useDetailScale } from './app-text';
import { AssigneeLine, useAssigneeName } from './assignee-line';
import { CheckCircle } from './check-circle';
import { CompletionLine, UndoButton } from './completion-line';
import { RowError } from './row-error';
import { RowSign } from './row-sign';

type TodayRowProps = {
  task: Task;
  members: Household['members'];
  actions: ReturnType<typeof useTaskActions>;
  /** Paneli açar; `row`, panel kapanınca ekran okuyucu odağının döneceği yerdir. */
  onOpen: (row: TodayRowRef) => void;
};

export type TodayRowRef = RefObject<ComponentRef<typeof View> | null>;

/** "Bugün" satırı: daire tamamlar, orta kısım ve "⋯" paneli açar (docs/design/bugun.md). */
export function TodayRow({ task, members, actions, onOpen }: TodayRowProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const formatDay = useFormatDay();
  const doneBy = useDoneBy();
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale > LARGE_TEXT;
  const middle = useRef<ComponentRef<typeof View>>(null);
  const assignee = useAssigneeName()(task.assignee);
  // Tamamlanınca satır kısalmaz; alttaki satırlar parmağın altından kaymaz.
  const [pendingHeight, setPendingHeight] = useState(0);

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
  const open = () => onOpen(middle);
  // Dairenin ve sağdaki düğmenin yeri. İş tamamlanınca da aynıdır, başlığın boyu değişmez.
  const undoWidth = largeText ? 0 : textWidth(t('task.undo'), typography.label.fontSize) * fontScale;
  const besideTitle = CIRCLE_SPACE + spacing.sm + Math.max(size.touchTarget, undoWidth);
  const detailScale = useDetailScale()(task.title, besideTitle);
  const undo = completion && (
    <UndoButton
      title={task.title}
      completion={completion}
      state={actions.undoState(completion)}
      onUndo={() => actions.undo(task, completion)}
    />
  );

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
          <View ref={middle} accessible style={[styles.middle, { minHeight: Math.max(size.touchTarget, pendingHeight) }]}>
            <AppText variant="label" color="textMuted" besideWidth={besideTitle}>
              {task.title}
            </AppText>
            <AppText
              variant="caption"
              color="textMuted"
              besideWidth={besideTitle}
              maxFontSizeMultiplier={detailScale}>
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
            onLayout={({ nativeEvent }) => setPendingHeight(nativeEvent.layout.height)}
            style={({ pressed }) => [styles.middle, pressed && styles.pressed]}>
            <AppText variant="label" besideWidth={besideTitle}>
              {task.title}
            </AppText>
            <AssigneeLine
              assignee={task.assignee}
              members={members}
              besideWidth={besideTitle}
              maxScale={detailScale}
            />
            {dueOn && (
              <AppText
                variant="caption"
                besideWidth={besideTitle}
                maxFontSizeMultiplier={detailScale}>
                {dueOn}
              </AppText>
            )}
          </Pressable>
        )}
        {completion ? (
          !largeText && undo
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
            <RowSign sign="⋯" />
            {/* "Geri al" gelince başlığın yeri daralmaz, satır sayısı değişmez. */}
            {!largeText && (
              <AppText variant="label" style={styles.reserved}>
                {t('task.undo')}
              </AppText>
            )}
          </Pressable>
        )}
      </View>
      <View style={styles.below}>
        {largeText && completion && <View style={styles.undoBelow}>{undo}</View>}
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
const CIRCLE_SPACE = size.touchTarget - CIRCLE_INSET + spacing.sm;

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
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  undoBelow: { alignItems: 'flex-start' },
  reserved: { height: 0, opacity: 0 },
  below: { paddingLeft: CIRCLE_SPACE },
  pressed: { opacity: 0.6 },
});

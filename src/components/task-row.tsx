import { Pressable, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { useFormatDay } from '@/i18n/use-format-day';
import { WEEKDAYS } from '@/i18n/weekdays';
import type { Household } from '@/lib/household';
import type { LocalDate } from '@/lib/local-date';
import { turnAssignee, upcomingDay, type Task } from '@/lib/tasks';
import { size, spacing } from '@/theme';

import { AppText, useDetailScale } from './app-text';
import { AssigneeLine, useAssigneeName } from './assignee-line';
import { ARROW_SPACE, RowSign } from './row-sign';

type TaskRowProps = {
  task: Task;
  today: LocalDate;
  members: Household['members'];
  onPress: () => void;
};

/** "Görevler" satırı; dokununca görev düzenlenir. */
export function TaskRow({ task, today, members, onPress }: TaskRowProps) {
  const { t } = useTranslation();
  const detailScale = useDetailScale()(task.title, ARROW_SPACE);
  const repeat = useRepeatText()(task);
  const formatDay = useFormatDay();
  const swapped = !!task.turn?.swapped;
  const assignee = useAssigneeName()(turnAssignee(task), swapped);
  const day = upcomingDay(task);
  const dayText =
    day &&
    t(task.status === 'overdue' ? 'task.overdue' : 'task.next', { date: formatDay(day, today) });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[task.title, repeat, assignee, dayText].filter(Boolean).join(', ')}
      accessibilityHint={t('task.edit')}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.texts}>
        <AppText variant="label" besideWidth={ARROW_SPACE}>
          {task.title}
        </AppText>
        <AppText
          variant="caption"
          color="textMuted"
          besideWidth={ARROW_SPACE}
          maxFontSizeMultiplier={detailScale}>
          {repeat}
        </AppText>
        <AssigneeLine
          assignee={turnAssignee(task)}
          swapped={swapped}
          members={members}
          besideWidth={ARROW_SPACE}
          maxScale={detailScale}
        />
        {dayText && (
          <AppText
            variant="caption"
            besideWidth={ARROW_SPACE}
            maxFontSizeMultiplier={detailScale}>
            {dayText}
          </AppText>
        )}
      </View>
      <RowSign sign="›" />
    </Pressable>
  );
}

function useRepeatText() {
  const { t } = useTranslation();
  return ({ repeat, weekday, month_day: monthDay }: Task) => {
    if (repeat === 'weekly' && weekday) {
      return t('task.repeat.weeklyOn', { day: t(`weekday.long.${WEEKDAYS[weekday - 1]}`) });
    }
    if (repeat === 'monthly' && monthDay) return t('task.repeat.monthlyOn', { day: monthDay });
    return t(repeat === 'daily' ? 'task.repeat.daily' : 'task.repeat.asNeeded');
  };
}

const styles = StyleSheet.create({
  row: {
    minHeight: size.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  pressed: { opacity: 0.6 },
  texts: { flex: 1, gap: spacing.xs },
});

import { uuid } from 'expo';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, StyleSheet, View } from 'react-native';

import { announce } from '@/components/announce';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChoiceList } from '@/components/choice-list';
import { DeleteSection } from '@/components/delete-section';
import { LastCompletionCard } from '@/components/last-completion-card';
import { MessageBox } from '@/components/message-box';
import { MonthDayField } from '@/components/month-day-field';
import { OptionGrid } from '@/components/option-grid';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { SwapFormCard } from '@/components/swap-form-card';
import { TextField } from '@/components/text-field';
import { TopBar } from '@/components/top-bar';
import { useForm } from '@/hooks/use-form';
import { useFormExit } from '@/hooks/use-form-exit';
import { useHome } from '@/hooks/use-home';
import { useTasks, type TaskPlace } from '@/hooks/use-tasks';
import { useTranslation } from '@/i18n';
import { usePoints } from '@/i18n/use-points';
import { WEEKDAYS } from '@/i18n/weekdays';
import type { RequestFailure } from '@/lib/call-function';
import { monthDayOf, weekdayOf, type LocalDate } from '@/lib/local-date';
import {
  createTask,
  deleteTask,
  DIFFICULTY_POINTS,
  matchesDraft,
  updateTask,
  type Difficulty,
  type Repeat,
  type Task,
  type TaskDraft,
} from '@/lib/tasks';
import { validateTaskTitle } from '@/lib/validation';
import { spacing } from '@/theme';

/** Görev ekleme; `id` verilirse düzenleme (docs/design/gorev-formu.md) */
export default function TaskFormScreen() {
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  const { household } = useHome();
  const { list } = useTasks();
  // Form açıldığı andaki bilgiyle çalışır; arkada yenilenen liste yazılanları değiştirmez.
  const [opened] = useState(() => ({
    homeId: household?.id,
    today: list?.today,
    task: list?.tasks.find((task) => task.id === id),
  }));

  if (!opened.homeId || !opened.today || (id && !opened.task)) return <Redirect href="/today" />;
  return (
    <TaskForm
      homeId={opened.homeId}
      today={opened.today}
      task={opened.task}
      place={from === 'tasks' ? 'tasks' : 'today'}
    />
  );
}

/** Sorumlu listesinde "Birlikte"; öbür seçenekler üye kimliğidir. */
const TOGETHER = 'together';

type TaskFormProps = {
  homeId: string;
  today: LocalDate;
  /** Yoksa yeni görev eklenir. */
  task?: Task;
  /** Formun açıldığı sekme; sonuç orada görünür. */
  place: TaskPlace;
};

function TaskForm({ homeId, today, task, place }: TaskFormProps) {
  const { t } = useTranslation();
  const { household } = useHome();
  const points = usePoints();
  const tasks = useTasks();
  const form = useForm<RequestFailure>();

  const [title, setTitle] = useState(task?.title ?? '');
  const [repeat, setRepeat] = useState<Repeat>(task?.repeat ?? 'weekly');
  const [weekday, setWeekday] = useState(task?.weekday ?? weekdayOf(today));
  const [monthDay, setMonthDay] = useState(task?.month_day ?? monthDayOf(today));
  const [difficulty, setDifficulty] = useState<Difficulty>(task?.difficulty ?? 'medium');
  const [chosenAssignee, setAssignee] = useState(task?.assignee?.member_id ?? TOGETHER);
  /** Sunucunun evden ayrıldığını söylediği kişi; ev bilgisi yenilenmese de listeden kalkar. */
  const [leftMember, setLeftMember] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailure, setDeleteFailure] = useState<RequestFailure | null>(null);

  // Yeniden denemede aynı kalır; yanıtı kaybolan istek ikinci görev oluşturmaz (H9.8).
  const [requestId] = useState(() => uuid.v4());
  const triedBefore = useRef(false);
  const deleteRunning = useRef(false);
  const { open, close } = useFormExit(homeId, place === 'tasks' ? '/tasks' : '/today');

  const members = (household?.members ?? []).filter(({ member_id: id }) => id !== leftMember);
  const alone = members.length === 1;
  const assignees = [
    {
      value: TOGETHER,
      label: t('task.assignee.together'),
      hint: alone ? t('task.assignee.togetherLater') : undefined,
    },
    // Kişinin kendisi önce gelir.
    ...[...members]
      .sort((a, b) => Number(b.is_me) - Number(a.is_me))
      .map((member) => ({
        value: member.member_id,
        label: member.is_me ? t('task.assignee.me') : member.display_name,
      })),
  ];
  // Seçilen kişi evden ayrıldıysa seçim boşalır (E14).
  const assignee = assignees.some(({ value }) => value === chosenAssignee) ? chosenAssignee : null;
  // Ayrıldığı arka planda öğrenildiyse nedeni hemen yazar; reddedilen kayıtta bunu form duyurur.
  const assigneeError =
    form.field('assignee').error ?? (assignee || !household ? undefined : t('error.memberLeft'));
  const leftUnnoticed = !!household && !assignee && chosenAssignee !== leftMember;
  const leftMessage = leftUnnoticed ? t('error.memberLeft') : null;
  useEffect(() => {
    if (leftMessage) announce(leftMessage);
  }, [leftMessage]);

  /** Eklemede yanıtı kaybolan istek görevi oluşturmuş olabilir; o zaman son yazılanlar da kaydedilir. */
  const add = async (draft: TaskDraft) => {
    const retrying = triedBefore.current;
    triedBefore.current = true;
    const result = await createTask(homeId, draft, requestId);
    return result.ok && retrying && !matchesDraft(result.task, draft)
      ? updateTask(result.task.id, draft)
      : result;
  };

  const showDeletedElsewhere = () => {
    tasks.apply(homeId, {
      removedId: task?.id,
      notice: open.current ? { place, kind: 'taskDeleted' } : undefined,
    });
    close();
  };

  const submit = () => {
    if (deleteRunning.current) return;
    Keyboard.dismiss();
    setDeleteFailure(null);
    return form.submit(
      {
        taskTitle: validateTaskTitle(title),
        assignee: assignee ? undefined : 'error.memberLeft',
      },
      async () => {
        const draft: TaskDraft = {
          title,
          difficulty,
          repeat,
          weekday,
          monthDay,
          assigneeId: assignee === TOGETHER ? null : assignee,
        };
        const result = task ? await updateTask(task.id, draft) : await add(draft);
        if (result.ok) {
          // Vazgeçilmiş formun sonucu yalnızca listeye işlenir; mesaj çıkmaz, ekran kaymaz.
          tasks.apply(homeId, {
            task: result.task,
            notice: open.current
              ? { place, kind: task ? 'saved' : 'added', task: result.task }
              : undefined,
          });
          close();
          return null;
        }
        if (result.failure === 'taskDeleted') {
          showDeletedElsewhere();
          return null;
        }
        if (result.failure === 'memberLeft' || result.failure === 'homeChanged') tasks.refreshAll();
        if (!open.current) return null;
        if (result.failure === 'memberLeft') {
          setLeftMember(assignee);
          return { assignee: 'error.memberLeft' };
        }
        return result.failure === 'offline' ? 'offline' : 'unexpected';
      },
    );
  };

  const remove = async ({ id }: Task) => {
    if (deleteRunning.current || !open.current) return;
    deleteRunning.current = true;
    form.clearFailure();
    setDeleteFailure(null);
    setDeleting(true);
    const result = await deleteTask(id);
    if (result.ok) {
      tasks.apply(homeId, {
        removedId: id,
        notice: open.current ? { place, kind: 'deleted' } : undefined,
      });
      close();
      return;
    }
    if (result.failure === 'homeChanged') tasks.refreshAll();
    deleteRunning.current = false;
    setDeleting(false);
    setDeleteFailure(result.failure === 'offline' ? 'offline' : 'unexpected');
  };

  const confirmDelete = (current: Task) =>
    Alert.alert(
      t('taskDelete.confirmTitle'),
      t('taskDelete.confirmBody', { task: current.title }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('taskDelete.action'),
          style: 'destructive',
          onPress: () => void remove(current),
        },
      ],
    );

  const locked = form.busy || deleting;
  const ruleChanged =
    !!task &&
    (repeat !== task.repeat ||
      (repeat === 'weekly' && weekday !== task.weekday) ||
      (repeat === 'monthly' && monthDay !== task.month_day));

  return (
    <Screen
      footer={
        <>
          {form.failure && <MessageBox message={t(`error.${form.failure}`)} />}
          <Button
            label={t(task ? 'taskForm.save' : 'taskForm.add')}
            busyLabel={form.busy ? t(task ? 'taskForm.saving' : 'taskForm.adding') : undefined}
            disabled={deleting}
            onPress={submit}
          />
        </>
      }>
      <TopBar left={<Button kind="text" label={t('common.cancel')} onPress={close} />} />
      <ScreenTitle takesFocus={!!task}>
        {t(task ? 'taskForm.editTitle' : 'taskForm.addTitle')}
      </ScreenTitle>
      <TextField
        {...form.field('taskTitle')}
        disabled={locked}
        label={t('field.taskTitle.label')}
        hint={t('field.taskTitle.hint')}
        value={title}
        onChangeText={(text) => {
          setTitle(text);
          form.clearError('taskTitle');
        }}
        autoFocus={!task}
        autoCapitalize="sentences"
        autoComplete="off"
        textContentType="none"
        returnKeyType="done"
      />
      <View style={styles.rule}>
        <OptionGrid<Repeat>
          label={t('field.repeat.label')}
          options={[
            { value: 'daily', label: t('task.repeat.daily') },
            { value: 'weekly', label: t('task.repeat.weekly') },
            { value: 'monthly', label: t('task.repeat.monthly') },
            { value: 'as_needed', label: t('task.repeat.asNeeded') },
          ]}
          value={repeat}
          onChange={setRepeat}
          columns={2}
          largeTextColumns={1}
          disabled={locked}
        />
        {repeat === 'weekly' && (
          <OptionGrid
            label={t('field.weekday.label')}
            options={WEEKDAYS.map((day, index) => ({
              value: index + 1,
              label: t(`weekday.short.${day}`),
              spokenLabel: t(`weekday.long.${day}`),
            }))}
            value={weekday}
            onChange={setWeekday}
            columns={4}
            largeTextColumns={2}
            disabled={locked}
          />
        )}
        {repeat === 'monthly' && (
          <MonthDayField value={monthDay} onChange={setMonthDay} disabled={locked} />
        )}
        {ruleChanged && repeat !== 'as_needed' && (
          <AppText variant="caption" color="textMuted" accessibilityLiveRegion="polite">
            {t('taskForm.ruleChange')}
          </AppText>
        )}
      </View>
      <ChoiceList
        {...form.field('assignee')}
        error={assigneeError}
        announceError={form.field('assignee').announceError || leftUnnoticed}
        disabled={locked}
        label={t('field.assignee.label')}
        options={assignees}
        value={assignee}
        onChange={(value) => {
          setAssignee(value);
          form.clearError('assignee');
        }}
      />
      <OptionGrid<Difficulty>
        label={t('field.difficulty.label')}
        options={(['easy', 'medium', 'hard'] as const).map((value) => {
          const label = t(`task.difficulty.${value}`);
          if (!tasks.list?.game_enabled) return { value, label };
          const detail = points.count(DIFFICULTY_POINTS[value]);
          return { value, label, detail, spokenLabel: `${label}, ${detail}` };
        })}
        value={difficulty}
        onChange={setDifficulty}
        columns={3}
        largeTextColumns={1}
        disabled={locked}
      />
      {task && (
        <LastCompletionCard
          homeId={homeId}
          task={task}
          disabled={locked}
          onTaskDeleted={showDeletedElsewhere}
        />
      )}
      {task && (
        <SwapFormCard
          task={task}
          unsaved={
            ruleChanged ||
            difficulty !== task.difficulty ||
            assignee !== (task.assignee?.member_id ?? TOGETHER)
          }
          disabled={locked}
        />
      )}
      {task && (
        <DeleteSection
          label={t('taskDelete.action')}
          busyLabel={deleting ? t('taskDelete.deleting') : undefined}
          disabled={form.busy}
          failure={deleteFailure}
          onPress={() => confirmDelete(task)}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Gün seçimi ve kural notu, ait oldukları tekrar kutularına yakın durur.
  rule: { gap: spacing.md },
});

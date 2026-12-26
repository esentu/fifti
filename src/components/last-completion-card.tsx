import { useRef, useState } from 'react';
import { View } from 'react-native';

import { useTasks } from '@/hooks/use-tasks';
import { useTranslation } from '@/i18n';
import { useDoneBy } from '@/i18n/use-done-by';
import { undoCompletion, type Completion, type Task } from '@/lib/tasks';
import { spacing } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { Card } from './card';
import { MessageBox } from './message-box';

type LastCompletionCardProps = {
  homeId: string;
  /** Formun açıldığı andaki görev; tamamlaması listedeki güncel hâlinden okunur. */
  task: Task;
  disabled: boolean;
  onTaskDeleted: () => void;
};

/** Görevi en son kimin, ne zaman yaptığı ve 24 saat içinde geri alma (H12.1) */
export function LastCompletionCard({
  homeId,
  task,
  disabled,
  onTaskDeleted,
}: LastCompletionCardProps) {
  const { t, formatDate } = useTranslation();
  const doneBy = useDoneBy();
  const tasks = useTasks();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<'undone' | 'offline' | 'unexpected' | 'undoExpired'>();
  /** Sunucunun süresi doldu dediği tamamlama; liste yenilenmese de düğmesi kapanır. */
  const [expiredId, setExpiredId] = useState<string>();
  const running = useRef(false);

  const current = tasks.list?.tasks.find(({ id }) => id === task.id) ?? task;
  const completion = current.last_completion;
  const canUndo = !!completion?.can_undo && completion.id !== expiredId;

  const undo = async ({ id }: Completion) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setMessage(undefined);
    const result = await undoCompletion(id);
    running.current = false;
    setBusy(false);
    if (result.ok) {
      tasks.apply(homeId, { task: result.task });
      setMessage('undone');
      return;
    }
    if (result.failure === 'taskDeleted') return onTaskDeleted();
    if (result.failure === 'homeChanged') tasks.refreshAll();
    if (result.failure === 'undoExpired') {
      setExpiredId(id);
      setMessage('undoExpired');
      return;
    }
    setMessage(result.failure === 'offline' ? 'offline' : 'unexpected');
  };

  return (
    <Card title={t('taskForm.last.title')}>
      {message && (
        <MessageBox
          tone={message === 'undone' ? 'info' : 'error'}
          message={t(message === 'undone' ? 'task.undone' : `error.${message}`)}
        />
      )}
      {completion ? (
        <>
          <View style={{ gap: spacing.xs }}>
            <AppText>{doneBy(completion)}</AppText>
            <AppText color="textMuted">
              {formatDate(completion.completed_at, tasks.list?.timezone)}
            </AppText>
          </View>
          <View style={{ gap: spacing.sm }}>
            <Button
              kind="secondary"
              label={t('task.undo')}
              spokenLabel={t('task.undoLabel', { task: current.title })}
              busyLabel={busy ? t('common.loading') : undefined}
              disabled={disabled || !canUndo}
              onPress={() => void undo(completion)}
            />
            {!canUndo && message !== 'undoExpired' && (
              <AppText variant="caption" color="textMuted">
                {t('taskForm.last.expired')}
              </AppText>
            )}
          </View>
        </>
      ) : (
        <AppText color="textMuted">{t('taskForm.last.none')}</AppText>
      )}
    </Card>
  );
}

import { useRef, useState } from 'react';
import { View } from 'react-native';

import { useTasks } from '@/hooks/use-tasks';
import { useTranslation } from '@/i18n';
import { useDoneBy } from '@/i18n/use-done-by';
import { usePoints } from '@/i18n/use-points';
import { gameOf, thankCompletion, undoCompletion, type Completion, type Task } from '@/lib/tasks';
import { spacing } from '@/theme';

import { announceResult } from './announce';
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

const MESSAGES = {
  undone: 'task.undone',
  offline: 'error.offline',
  unexpected: 'error.unexpected',
  undoExpired: 'error.undoExpired',
  thanksExpired: 'thanks.expired',
  memberLeft: 'error.memberLeft',
} as const;

/** `thanksFor`: teşekkürün sonucuysa ait olduğu tamamlama */
type Message = { kind: keyof typeof MESSAGES; thanksFor?: string };

/** Görevi en son kimin, ne zaman yaptığı; 24 saat içinde geri alma (H12.1) ve teşekkür (H28) */
export function LastCompletionCard({
  homeId,
  task,
  disabled,
  onTaskDeleted,
}: LastCompletionCardProps) {
  const { t, formatDate } = useTranslation();
  const doneBy = useDoneBy();
  const points = usePoints();
  const tasks = useTasks();
  const [busy, setBusy] = useState<'undo' | 'thank'>();
  const [lastMessage, setMessage] = useState<Message>();
  /** Sunucunun süresi doldu dediği tamamlama; liste yenilenmese de düğmesi kapanır. */
  const [expiredId, setExpiredId] = useState<string>();
  const running = useRef(false);

  const current = tasks.list?.tasks.find(({ id }) => id === task.id) ?? task;
  const completion = current.last_completion;
  const canUndo = !!completion?.can_undo && completion.id !== expiredId;
  const game = completion && gameOf(completion, !!tasks.list?.game_enabled);
  /** Sunucu bu işe artık teşekkür edilemeyeceğini söyledi; liste yenilenmese de düğme kalkar. */
  const refused =
    lastMessage?.thanksFor === completion?.id &&
    (lastMessage?.kind === 'thanksExpired' || lastMessage?.kind === 'memberLeft');
  const canThank = game?.thanks === 'available' && !refused;
  // Oyun kapandıysa, iş geri alındıysa ya da teşekkür ulaştıysa eski hatası görünmez.
  const thanksFor = lastMessage?.thanksFor;
  const message =
    !thanksFor || (game && thanksFor === completion?.id && (canThank || refused))
      ? lastMessage
      : undefined;
  // Kalkan hata, oyun yeniden açılınca geri gelmez.
  if (lastMessage && !message) setMessage(undefined);

  const undo = async ({ id }: Completion) => {
    if (running.current) return;
    running.current = true;
    setBusy('undo');
    setMessage(undefined);
    const result = await undoCompletion(id);
    running.current = false;
    setBusy(undefined);
    if (result.ok) {
      tasks.apply(homeId, { task: result.task });
      setMessage({ kind: 'undone' });
      return;
    }
    if (result.failure === 'taskDeleted') return onTaskDeleted();
    if (result.failure === 'homeChanged') tasks.refreshAll();
    if (result.failure === 'undoExpired') {
      setExpiredId(id);
      setMessage({ kind: 'undoExpired' });
      return;
    }
    setMessage({ kind: result.failure === 'offline' ? 'offline' : 'unexpected' });
  };

  const thank = async ({ id }: Completion) => {
    if (running.current) return;
    running.current = true;
    setBusy('thank');
    setMessage(undefined);
    const result = await thankCompletion(id);
    running.current = false;
    setBusy(undefined);
    if (result.ok) {
      tasks.apply(homeId, { task: result.task });
      announceResult(t('thanks.sent'));
      return;
    }
    switch (result.failure) {
      case 'taskDeleted':
        return onTaskDeleted();
      // İş bu arada geri alınmış ya da oyun kapanmış: kart yenilenir, hata yazmaz.
      case 'outdated':
        return tasks.refreshQuietly.current();
      case 'thanksExpired':
        setMessage({ kind: 'thanksExpired', thanksFor: id });
        return tasks.refreshQuietly.current();
      case 'memberLeft':
        setMessage({ kind: 'memberLeft', thanksFor: id });
        return tasks.refreshAll();
      case 'homeChanged':
        tasks.refreshAll();
    }
    setMessage({ kind: result.failure === 'offline' ? 'offline' : 'unexpected', thanksFor: id });
  };

  return (
    <Card title={t('taskForm.last.title')}>
      {message && (
        <MessageBox
          tone={message.kind === 'undone' ? 'info' : 'error'}
          message={t(MESSAGES[message.kind])}
          action={
            message.thanksFor && canThank && completion && !disabled
              ? { label: t('common.retry'), onPress: () => void thank(completion) }
              : undefined
          }
        />
      )}
      {completion ? (
        <>
          <View style={{ gap: spacing.xs }}>
            <AppText>
              {game ? points.label(doneBy(completion), game.points) : doneBy(completion)}
            </AppText>
            {game?.points === 0 && <AppText color="textMuted">{t('task.points.limit')}</AppText>}
            <AppText color="textMuted">
              {formatDate(completion.completed_at, tasks.list?.timezone)}
            </AppText>
            {(game?.thanks === 'received' || game?.thanks === 'sent') && (
              <AppText variant="caption" color="textMuted">
                {t(`thanks.${game.thanks}`)}
              </AppText>
            )}
          </View>
          {canThank && (
            <Button
              kind="secondary"
              label={t('thanks.action')}
              spokenLabel={t('thanks.actionLabel', { task: current.title })}
              busyLabel={busy === 'thank' ? t('thanks.sending') : undefined}
              disabled={disabled || busy === 'undo'}
              onPress={() => void thank(completion)}
            />
          )}
          <View style={{ gap: spacing.sm }}>
            <Button
              kind="secondary"
              label={t('task.undo')}
              spokenLabel={t('task.undoLabel', { task: current.title })}
              busyLabel={busy === 'undo' ? t('common.loading') : undefined}
              disabled={disabled || !canUndo || busy === 'thank'}
              onPress={() => void undo(completion)}
            />
            {!canUndo && message?.kind !== 'undoExpired' && (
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

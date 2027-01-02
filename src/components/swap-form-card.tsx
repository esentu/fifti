import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import { useSwapReason } from '@/hooks/use-swap-reason';
import { useTasks } from '@/hooks/use-tasks';
import { useTranslation } from '@/i18n';
import { turnAssignee, type Task } from '@/lib/tasks';
import { spacing } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { Card } from './card';
import { MessageBox } from './message-box';
import { NoticePlace } from './notice-place';

type SwapFormCardProps = {
  /** Formun açıldığı andaki görev; takası listedeki güncel hâlinden okunur. */
  task: Task;
  /** Kaydedilmemiş tekrar, gün, sorumlu ya da zorluk var. */
  unsaved: boolean;
  disabled: boolean;
};

/** Görev formunda bu seferin takası (docs/design/gorev-takasi.md, "Takası açma") */
export function SwapFormCard({ task, unsaved, disabled }: SwapFormCardProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { list, notice, clearNotice } = useTasks();
  const reasonOf = useSwapReason();
  useFocusEffect(useCallback(() => () => clearNotice.current('form'), [clearNotice]));

  const current = list?.tasks.find(({ id }) => id === task.id) ?? task;
  const assignee = turnAssignee(current);
  const pending = current.turn?.swap_obstacle === 'pending';
  const message = notice?.place === 'form' && (
    <NoticePlace notice={notice}>
      <MessageBox
        tone={notice.kind === 'swapSent' ? 'info' : 'error'}
        message={t(notice.kind === 'swapSent' ? 'swap.sent' : 'error.swapChanged')}
      />
    </NoticePlace>
  );

  if (current.turn?.swapped) {
    return (
      <Card title={t('swap.form.title')}>
        {message}
        <View style={{ gap: spacing.xs }}>
          <AppText>
            {assignee?.is_me
              ? t('swap.form.mine')
              : t('swap.form.theirs', { name: assignee?.display_name ?? '' })}
          </AppText>
          <AppText color="textMuted">{t('swap.form.returns')}</AppText>
        </View>
      </Card>
    );
  }
  // Diğer kişinin işinin takasını o açar.
  if (assignee && !assignee.is_me && !pending) {
    return message ? <Card title={t('swap.form.title')}>{message}</Card> : null;
  }

  const reason = reasonOf(current, { unsaved });
  return (
    <Card title={t('swap.form.title')}>
      {message}
      {!reason && <AppText color="textMuted">{t('swap.form.body')}</AppText>}
      <View style={{ gap: spacing.sm }}>
        <Button
          inCard
          kind="secondary"
          label={t('swap.action')}
          hint={reason ?? undefined}
          disabled={disabled || !!reason}
          onPress={() => router.navigate({ pathname: '/swap', params: { from: 'form', id: task.id } })}
        />
        {reason && (
          <AppText variant="caption" color="textMuted">
            {reason}
          </AppText>
        )}
        {pending && (
          <AppText variant="caption" color="textMuted">
            {t('swap.form.pendingHint')}
          </AppText>
        )}
      </View>
    </Card>
  );
}

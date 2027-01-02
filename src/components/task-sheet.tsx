import { View } from 'react-native';

import { useTranslation } from '@/i18n';
import { turnAssignee, type Task } from '@/lib/tasks';
import { spacing } from '@/theme';

import { AppText } from './app-text';
import { BottomSheet } from './bottom-sheet';
import { Button } from './button';

type TaskSheetProps = {
  task: Task;
  /** Evde tek kişi var; "Birlikte yaptık" kapalıdır (H11.4). */
  alone: boolean;
  onComplete: (together: boolean) => void;
  /** Verilirse takas önerilebilir; `reason` doluysa düğme kapalıdır ve nedeni yazar. */
  swap?: { reason: string | null; onPress: () => void };
  onEdit: () => void;
  onClose: () => void;
};

/** Görevi kimin yaptığını seçme ve düzenlemeye geçiş */
export function TaskSheet({ task, alone, onComplete, swap, onEdit, onClose }: TaskSheetProps) {
  const { t } = useTranslation();
  const preselected = !alone && !turnAssignee(task);
  const choice = (together: boolean) => (
    <Button
      kind={together === preselected ? 'primary' : 'secondary'}
      label={t(together ? 'task.choose.together' : 'task.choose.me')}
      disabled={together && alone}
      onPress={() => onComplete(together)}
    />
  );

  return (
    <BottomSheet title={task.title} onClose={onClose}>
      {choice(preselected)}
      <View style={{ gap: spacing.sm }}>
        {choice(!preselected)}
        {alone && (
          <AppText variant="caption" color="textMuted">
            {t('task.choose.togetherLater')}
          </AppText>
        )}
      </View>
      {swap && (
        <View>
          <Button
            kind="text"
            label={t('swap.action')}
            hint={swap.reason ?? undefined}
            disabled={!!swap.reason}
            onPress={swap.onPress}
          />
          {swap.reason && (
            <AppText variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
              {swap.reason}
            </AppText>
          )}
        </View>
      )}
      <Button kind="text" label={t('task.edit')} onPress={onEdit} />
      <Button kind="text" label={t('common.cancel')} onPress={onClose} />
    </BottomSheet>
  );
}

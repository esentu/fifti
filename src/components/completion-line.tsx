import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { RowState } from '@/hooks/use-task-actions';
import { useTranslation } from '@/i18n';
import { useDoneBy } from '@/i18n/use-done-by';
import type { Completion } from '@/lib/tasks';
import { LARGE_TEXT, spacing } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { RowError } from './row-error';

type UndoProps = {
  /** Ekran okuyucu hangi işin geri alınacağını söyler. */
  title: string;
  completion: Completion;
  state?: RowState;
  onUndo: () => void;
};

/** Satırın sağındaki "Geri al"; 24 saat dolduysa görünmez. */
export function UndoButton({ title, completion, state, onUndo }: UndoProps) {
  const { t } = useTranslation();
  if (!completion.can_undo || (state?.status === 'failed' && state.failure === 'undoExpired')) {
    return null;
  }
  return (
    <Button
      kind="text"
      label={t('task.undo')}
      spokenLabel={t('task.undoLabel', { task: title })}
      busyLabel={state?.status === 'busy' ? t('common.loading') : undefined}
      onPress={onUndo}
    />
  );
}

/** "Gerektiğinde" görevin bugünkü bir tamamlaması */
export function CompletionLine(props: UndoProps) {
  const doneBy = useDoneBy()(props.completion);
  const largeText = useWindowDimensions().fontScale > LARGE_TEXT;
  return (
    <View style={styles.line}>
      <View style={largeText ? styles.stacked : styles.main}>
        <AppText variant="caption" color="textMuted" style={!largeText && styles.text}>
          {doneBy}
        </AppText>
        <UndoButton {...props} />
      </View>
      <RowError state={props.state} onRetry={props.onUndo} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: { paddingBottom: spacing.xs },
  main: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stacked: { alignItems: 'flex-start' },
  text: { flex: 1 },
});

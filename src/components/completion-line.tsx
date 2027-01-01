import { useRef, type ComponentRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { RowState } from '@/hooks/use-task-actions';
import { useTranslation } from '@/i18n';
import { usePoints } from '@/i18n/use-points';
import type { Completion, CompletionGame } from '@/lib/tasks';
import { LARGE_TEXT, spacing } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { RowError } from './row-error';
import { ThanksPart } from './thanks-part';

type UndoProps = {
  /** Ekran okuyucu hangi işin geri alınacağını söyler. */
  title: string;
  completion: Completion;
  state?: RowState;
  onUndo: () => void;
};

/** Satırın "Geri al" düğmesi; altında işin puanı yazabilir. 24 saat dolduysa yalnızca puan kalır. */
export function UndoButton({ title, completion, state, onUndo, points }: UndoProps & { points?: string }) {
  const { t } = useTranslation();
  if (!completion.can_undo || (state?.status === 'failed' && state.failure === 'undoExpired')) {
    return points ? (
      // Ekran okuyucu puanı satırın yazısında okur.
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <AppText variant="caption" color="textMuted">
          {points}
        </AppText>
      </View>
    ) : null;
  }
  return (
    <Button
      kind="text"
      label={t('task.undo')}
      spokenLabel={t('task.undoLabel', { task: title })}
      busyLabel={state?.status === 'busy' ? t('common.loading') : undefined}
      detail={points}
      onPress={onUndo}
    />
  );
}

type CompletionLineProps = UndoProps & {
  /** Oyunlaştırma kapalıysa null */
  game: CompletionGame | null;
  /** Ekran açıkken gelen tamamlamada teşekkürün yeri açılmaz. */
  showsThanks: boolean;
  thanksState?: RowState;
  onThank: () => void;
};

/** "Gerektiğinde" görevin bugünkü bir tamamlaması */
export function CompletionLine({
  game,
  showsThanks,
  thanksState,
  onThank,
  ...undo
}: CompletionLineProps) {
  const { t } = useTranslation();
  const points = usePoints();
  const text = useRef<ComponentRef<typeof View>>(null);
  const largeText = useWindowDimensions().fontScale > LARGE_TEXT;
  const doneBy = points.doneBy(undo.completion, game);
  return (
    <View style={styles.line}>
      <View style={largeText ? styles.stacked : styles.main}>
        <View ref={text} accessible style={!largeText && styles.text}>
          <AppText variant="caption" color="textMuted">
            {game ? points.label(doneBy, game.points) : doneBy}
          </AppText>
          {game?.points === 0 && (
            <AppText variant="caption" color="textMuted">
              {t('task.points.limit')}
            </AppText>
          )}
        </View>
        <UndoButton {...undo} />
      </View>
      <RowError state={undo.state} onRetry={undo.onUndo} />
      {game && showsThanks && (
        <ThanksPart
          title={undo.title}
          thanks={game.thanks}
          state={thanksState}
          onThank={onThank}
          row={text}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { paddingBottom: spacing.xs },
  main: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stacked: { alignItems: 'flex-start' },
  text: { flex: 1 },
});

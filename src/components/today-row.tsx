import { useRef, useState, type ComponentRef, type RefObject } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { useTaskActions } from '@/hooks/use-task-actions';
import { useTranslation } from '@/i18n';
import { useFormatDay } from '@/i18n/use-format-day';
import { usePoints } from '@/i18n/use-points';
import type { Household } from '@/lib/household';
import { gameOf, turnAssignee, type Task } from '@/lib/tasks';
import { LARGE_TEXT, size, spacing, typography, useColors } from '@/theme';
import { textWidth } from '@/theme/fit-words';

import { AppText, useDetailScale } from './app-text';
import { AssigneeLine, useAssigneeName } from './assignee-line';
import { CheckCircle } from './check-circle';
import { CompletionLine, UndoButton } from './completion-line';
import { RowError } from './row-error';
import { RowSign } from './row-sign';
import { ThanksPart } from './thanks-part';

type TodayRowProps = {
  task: Task;
  members: Household['members'];
  actions: ReturnType<typeof useTaskActions>;
  /**
   * Oyunlaştırma açıkken verilir. `known`: liste dizilirken var olan tamamlamalar; teşekkürün yeri
   * yalnızca bunlarda açılır, sonradan gelen satırı büyütmez.
   */
  game?: { known: ReadonlySet<string> } | null;
  /** Liste dizilirken takas edilmişti. Sonradan edilenin "(takas)" yazısı satırı uzatamaz. */
  swapKnown?: boolean;
  /** Paneli açar; `row`, panel kapanınca ekran okuyucu odağının döneceği yerdir. */
  onOpen: (row: TodayRowRef) => void;
};

export type TodayRowRef = RefObject<ComponentRef<typeof View> | null>;

/** "Bugün" satırı: daire tamamlar, orta kısım ve "⋯" paneli açar (docs/design/bugun.md). */
export function TodayRow({ task, members, actions, game = null, swapKnown = true, onOpen }: TodayRowProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const formatDay = useFormatDay();
  const points = usePoints();
  const { fontScale, width } = useWindowDimensions();
  const largeText = fontScale > LARGE_TEXT;
  const middle = useRef<ComponentRef<typeof View>>(null);
  const person = turnAssignee(task);
  const swapped = !!task.turn?.swapped;
  const assignee = useAssigneeName()(person, swapped);
  /** Takas yazısı gizli ölçülür; ayrılan yere sığdığı görülen hâli */
  const [fitting, setFitting] = useState('');
  const swapText = [assignee, width, fontScale].join('|');
  const showsSwap = swapped && (swapKnown || fitting === swapText);
  const detailHeights = useRef({ place: 0, trial: 0 });
  const measure = (part: 'place' | 'trial', height: number) => {
    detailHeights.current[part] = height;
    const { place, trial } = detailHeights.current;
    if (trial > 0 && trial <= place) setFitting(swapText);
  };
  const partner = members.find(({ is_me }) => !is_me);
  // Tamamlanınca satır kısalmaz; alttaki satırlar parmağın altından kaymaz.
  const [pendingHeight, setPendingHeight] = useState(0);
  const [undoHeight, setUndoHeight] = useState(0);

  const done = task.status === 'done';
  const completion = done ? (task.completed_today.at(-1) ?? task.last_completion) : null;
  const earned = completion && gameOf(completion, !!game);
  const doneBy = completion && points.doneBy(completion, earned);
  const state = actions.completeState(task);
  const busy = state?.status === 'busy' && !done;
  const locked = done || busy || state?.status === 'filled';
  const together = members.length > 1 && !person;
  const dueOn =
    task.status === 'overdue' &&
    task.due_on &&
    t('today.dueOn', { date: formatDay(task.due_on) });
  const open = () => onOpen(middle);
  // Dairenin ve sağdaki düğmenin yeri. İş tamamlanınca da aynıdır, başlığın boyu değişmez.
  const widePoints = game ? points.count(WIDE_POINTS) : '';
  const sideWidth = largeText
    ? 0
    : fontScale *
      Math.max(
        textWidth(t('task.undo'), typography.label.fontSize),
        textWidth(widePoints, typography.caption.fontSize),
      );
  const besideTitle = CIRCLE_SPACE + spacing.sm + Math.max(size.touchTarget, sideWidth);
  const detailScale = useDetailScale()(task.title, besideTitle);
  const undo = completion && (
    <UndoButton
      title={task.title}
      completion={completion}
      state={actions.undoState(completion)}
      onUndo={() => actions.undo(task, completion)}
      points={earned ? points.count(earned.points) : undefined}
    />
  );
  // Sağdaki yer iş tamamlanmadan da sonra da aynıdır; başlığın satır sayısı değişmez.
  const reserved = !largeText && (
    <>
      <AppText variant="label" style={styles.reserved}>
        {t('task.undo')}
      </AppText>
      {game && (
        <AppText variant="caption" style={styles.reserved}>
          {widePoints}
        </AppText>
      )}
    </>
  );

  // "Gerektiğinde" görevde tamamlamalar satırın altına eklenir; yer ayrılmaz.
  const staysInPlace = task.repeat !== 'as_needed';
  // Kimin yaptığı iki satıra inebilir; yeri önceden ayrılır. Normal yazıda yalnızca eşin adı uzundur.
  const doneTexts = staysInPlace
    ? [
        partner && t('task.done.other', { name: partner.display_name }),
        largeText && t('task.done.me'),
        largeText && partner && t('task.done.together'),
        largeText && partner && game && t('thanks.received'),
      ].filter((text) => typeof text === 'string')
    : [];
  const completeError = (
    <RowError
      state={state}
      onRetry={() => {
        if (state?.status !== 'failed' || !state.attempt) return;
        actions.complete(task, state.attempt.together);
      }}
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
          <View
            ref={middle}
            accessible
            accessibilityLabel={
              earned ? `${task.title}, ${points.label(doneBy ?? '', earned.points)}` : undefined
            }
            style={[styles.middle, { minHeight: Math.max(size.touchTarget, pendingHeight) }]}>
            <AppText variant="label" color="textMuted" besideWidth={besideTitle}>
              {task.title}
            </AppText>
            <AppText
              variant="caption"
              color="textMuted"
              besideWidth={besideTitle}
              maxFontSizeMultiplier={detailScale}>
              {doneBy}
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
            <View
              testID="row-details"
              onLayout={({ nativeEvent }) => measure('place', nativeEvent.layout.height)}
              style={styles.details}>
              <View style={styles.detail}>
                <AssigneeLine
                  assignee={person}
                  swapped={showsSwap}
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
              </View>
              {doneTexts.map((text) => (
                <View
                  key={text}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={[styles.detail, styles.hidden]}>
                  <AppText
                    variant="caption"
                    besideWidth={besideTitle}
                    maxFontSizeMultiplier={detailScale}>
                    {text}
                  </AppText>
                </View>
              ))}
              {swapped && !showsSwap && (
                <View
                  testID="row-swap-trial"
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  onLayout={({ nativeEvent }) => measure('trial', nativeEvent.layout.height)}
                  style={[styles.detail, styles.hidden, styles.trial]}>
                  <AssigneeLine
                    assignee={person}
                    swapped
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
                </View>
              )}
            </View>
          </Pressable>
        )}
        {completion ? (
          !largeText &&
          (game ? (
            <View style={styles.side}>
              {undo}
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {reserved}
              </View>
            </View>
          ) : (
            undo
          ))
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
            {reserved}
          </Pressable>
        )}
      </View>
      <View style={styles.below}>
        {largeText && staysInPlace ? (
          // "Geri al" ve puan satırın altına iner; yerleri yapılacak satırda da ayrılır.
          <View
            testID="row-undo-place"
            onLayout={({ nativeEvent }) => {
              if (!completion) setUndoHeight(nativeEvent.layout.height);
            }}
            style={[styles.details, !!completion && { minHeight: undoHeight }]}>
            <View style={[styles.detail, styles.undoBelow]}>{completion ? undo : completeError}</View>
            {!completion && (
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                pointerEvents="none"
                style={[styles.detail, styles.undoBelow, styles.undoReserve, styles.hidden]}>
                <AppText variant="label">{t('task.undo')}</AppText>
                {game && <AppText variant="caption">{widePoints}</AppText>}
              </View>
            )}
          </View>
        ) : (
          !completion && completeError
        )}
        {completion && (
          <RowError
            state={actions.undoState(completion)}
            onRetry={() => actions.undo(task, completion)}
          />
        )}
        {completion && earned && game?.known.has(completion.id) && (
          <ThanksPart
            title={task.title}
            thanks={earned.thanks}
            state={actions.thanksState(completion)}
            onThank={() => actions.thank(task, completion)}
            row={middle}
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
              game={gameOf(item, !!game)}
              showsThanks={!!game?.known.has(item.id)}
              thanksState={actions.thanksState(item)}
              onThank={() => actions.thank(task, item)}
            />
          ))}
      </View>
    </View>
  );
}

/** Sağda yeri ayrılan en geniş olağan puan: zor iş ve teşekkür */
const WIDE_POINTS = 22;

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
  // Yan yana durur, yalnızca ilki görünür; yükseklik en yükseğininkidir.
  details: { flexDirection: 'row', overflow: 'hidden' },
  detail: { width: '100%', flexShrink: 0, gap: spacing.xs },
  hidden: { opacity: 0 },
  trial: { position: 'absolute', top: 0, left: 0 },
  more: {
    minWidth: size.touchTarget,
    minHeight: size.touchTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  side: { alignItems: 'flex-end', justifyContent: 'center' },
  undoBelow: { alignItems: 'flex-start' },
  // "Geri al" düğmesiyle aynı ölçüdedir; düğmede yazı ile puan bitişiktir.
  undoReserve: { minHeight: size.touchTarget, justifyContent: 'center', gap: 0 },
  reserved: { height: 0, opacity: 0 },
  below: { paddingLeft: CIRCLE_SPACE },
  pressed: { opacity: 0.6 },
});

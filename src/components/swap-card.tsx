import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from 'react';
import { AccessibilityInfo, StyleSheet, View, type Text } from 'react-native';

import type { SwapState } from '@/hooks/use-swap-actions';
import { useTranslation } from '@/i18n';
import { useFormatDay } from '@/i18n/use-format-day';
import type { LocalDate } from '@/lib/local-date';
import type { Swap, SwapCardStatus } from '@/lib/swaps';
import { radius, size, spacing, useColors } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { MessageBox } from './message-box';
import { SteadySwapPair } from './swap-pair';

const RESULTS = {
  accepted: 'swap.accepted',
  declined: 'swap.declined',
  withdrawn: 'swap.withdrawn',
  failed: 'swap.failed',
  closed: 'swap.closed',
  changed: 'error.swapChanged',
} as const;

type FrameProps = {
  title: string;
  titleRef?: Ref<ComponentRef<typeof Text>>;
  status: SwapCardStatus;
  state?: SwapState;
  pair: ReactNode;
  /** İstek açıkken ikilinin altında duranlar */
  children: ReactNode;
};

/**
 * Takas kartlarının ortak çerçevesi. Ekran açıkken hiç kısalmaz: kapanan kartın altındaki işler
 * parmağın altından kaymaz. Liste yeniden dizilince kart baştan kurulur ya da kalkar.
 */
function SwapCardFrame({ title, titleRef, status, state, pair, children }: FrameProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const [height, setHeight] = useState(0);
  const heading = useRef<ComponentRef<typeof Text>>(null);
  useImperativeHandle(titleRef, () => heading.current!);

  // Kişinin yanıtından sonra düğmeler kalkar; ekran okuyucu odağı başlığa gelir.
  const answering = useRef(false);
  const busy = state?.status === 'busy';
  useEffect(() => {
    if (busy) answering.current = true;
    else if (answering.current) {
      answering.current = false;
      if (status !== 'open' && heading.current) {
        AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus');
      }
    }
  }, [busy, status]);

  return (
    <View
      testID="swap-card"
      onLayout={({ nativeEvent }) => {
        const { height: measured } = nativeEvent.layout;
        setHeight((current) => Math.max(current, measured));
      }}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.outline, minHeight: height },
      ]}>
      <AppText ref={heading} variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {(status === 'open' || status === 'accepted') && pair}
      {status === 'open' ? (
        <View style={styles.layers}>
          <View style={[styles.layer, styles.answer]}>{children}</View>
          {/* Kabul cümlesi büyük yazıda düğmelerden uzun olabilir; yeri baştan ayrılır. Öbür sonuçlarda
              ikili de kalktığı için yer yeter. */}
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            pointerEvents="none"
            style={[styles.layer, styles.hidden]}>
            <AppText>{t(RESULTS.accepted)}</AppText>
          </View>
        </View>
      ) : (
        <AppText>{t(RESULTS[status])}</AppText>
      )}
    </View>
  );
}

type SwapCardProps = {
  swap: Swap;
  status: SwapCardStatus;
  state?: SwapState;
  partner: string;
  today: LocalDate;
  game: boolean;
};

const pairOf = ({ swap, partner, today, game }: SwapCardProps) => (
  <SteadySwapPair mine={swap.take} theirs={swap.give} partner={partner} today={today} game={game} />
);

function useAnswerLabel({ take, give }: Swap) {
  const { t } = useTranslation();
  return (action: string) =>
    t('swap.buttonLabel', { action, mine: take.title, theirs: give.title });
}

/** Karşılama kartı: gelen istek ve tek dokunuşla yanıtı (H34.1) */
export function SwapRequestCard({
  titleRef,
  onAnswer,
  ...card
}: SwapCardProps & {
  titleRef?: Ref<ComponentRef<typeof Text>>;
  onAnswer: (answer: 'accept' | 'reject') => void;
}) {
  const { t } = useTranslation();
  const formatDay = useFormatDay();
  const answerLabel = useAnswerLabel(card.swap);
  const { state, swap, today } = card;
  const busy = state?.status === 'busy' ? state.answer : null;
  const failure = state?.status === 'failed' ? state.failure : null;
  return (
    <SwapCardFrame
      title={t('swap.request')}
      titleRef={titleRef}
      status={card.status}
      state={state}
      pair={pairOf(card)}>
      {/* Hata, notun yerine yazılır; yeri baştan ayrılır ki düğmeler parmağın altından kaymasın. */}
      <View style={styles.layers}>
        <View style={styles.layer}>
          {failure ? (
            <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
              {t(`error.${failure}`)}
            </AppText>
          ) : (
            <>
              <AppText variant="caption" color="textMuted">
                {t('swap.onceShort')}
              </AppText>
              <AppText variant="caption" color="textMuted">
                {t('swap.lastDay', { date: formatDay(swap.expires_on, today) })}
              </AppText>
            </>
          )}
        </View>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.layer, styles.hidden]}>
          <AppText variant="caption">{t('swap.onceShort')}</AppText>
          <AppText variant="caption">
            {t('swap.lastDay', { date: formatDay(swap.expires_on, today) })}
          </AppText>
        </View>
        {(['offline', 'unexpected'] as const).map((error) => (
          <View
            key={error}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[styles.layer, styles.hidden]}>
            <AppText variant="caption">{t(`error.${error}`)}</AppText>
          </View>
        ))}
      </View>
      <View style={styles.buttons}>
        <Button
          inCard
          label={t('swap.accept')}
          spokenLabel={answerLabel(t('swap.accept'))}
          busyLabel={busy === 'accept' ? t('swap.accepting') : undefined}
          disabled={busy === 'reject'}
          onPress={() => onAnswer('accept')}
        />
        <Button
          inCard
          kind="secondary"
          label={t('swap.decline')}
          spokenLabel={answerLabel(t('swap.decline'))}
          busyLabel={busy === 'reject' ? t('swap.declining') : undefined}
          disabled={busy === 'accept'}
          onPress={() => onAnswer('reject')}
        />
      </View>
    </SwapCardFrame>
  );
}

/** Gönderenin yanıt bekleyen isteği; işlerin altında durur, onaysız geri çekilir (H33.6). */
export function PendingSwapCard({
  onWithdraw,
  ...card
}: SwapCardProps & { onWithdraw: () => void }) {
  const { t } = useTranslation();
  const formatDay = useFormatDay();
  const answerLabel = useAnswerLabel(card.swap);
  const { state, status, swap, today } = card;
  return (
    <SwapCardFrame
      title={t(status === 'open' ? 'swap.pending' : 'swap.form.title')}
      status={status}
      state={state}
      pair={pairOf(card)}>
      <AppText variant="caption" color="textMuted">
        {`${t('swap.lastDay', { date: formatDay(swap.expires_on, today) })} ${t('swap.lastDayHint')}`}
      </AppText>
      {state?.status === 'failed' && <MessageBox message={t(`error.${state.failure}`)} />}
      <Button
        inCard
        kind="secondary"
        label={t('swap.withdraw')}
        spokenLabel={answerLabel(t('swap.withdraw'))}
        busyLabel={state?.status === 'busy' ? t('swap.withdrawing') : undefined}
        onPress={onWithdraw}
      />
    </SwapCardFrame>
  );
}

/** Karttaki parçaların arası */
const GAP = spacing.sm + spacing.xs;

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    gap: GAP,
    borderRadius: radius.lg,
    borderWidth: size.outline,
  },
  // Yan yana durur, yalnızca ilki görünür; yükseklik en yükseğininkidir.
  layers: { flexDirection: 'row', overflow: 'hidden' },
  layer: { width: '100%', flexShrink: 0 },
  answer: { gap: GAP },
  hidden: { opacity: 0 },
  buttons: { gap: spacing.sm },
});

import { uuid } from 'expo';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { Fragment, useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { announce } from '@/components/announce';
import { AppText } from '@/components/app-text';
import { BottomSheet } from '@/components/bottom-sheet';
import { Button } from '@/components/button';
import { EmptyCard } from '@/components/empty-card';
import { MessageBox } from '@/components/message-box';
import { ARROW_SPACE, RowSign } from '@/components/row-sign';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { SummaryCard } from '@/components/summary-card';
import { SwapPair } from '@/components/swap-pair';
import { TopBar } from '@/components/top-bar';
import { useContentWidth } from '@/components/use-content-width';
import { useFormExit } from '@/hooks/use-form-exit';
import { useHome } from '@/hooks/use-home';
import { useTasks } from '@/hooks/use-tasks';
import { useTranslation } from '@/i18n';
import { useFormatDay } from '@/i18n/use-format-day';
import { useSwapTexts } from '@/i18n/use-swap-texts';
import { lastDayOf, openSwap, swapChoices, swapSide, type SwapSide } from '@/lib/swaps';
import { getTasks, turnAssignee, type Task } from '@/lib/tasks';
import { radius, size, spacing, useColors } from '@/theme';

/** Panel kapanırken verilen ekran okuyucu odağını sistem geri alır. */
const SHEET_CLOSING_MS = 500;

/** Kişinin takasa uygun işi; değilse null */
const ownSide = (task: Task | undefined) =>
  task && turnAssignee(task)?.is_me ? swapSide(task) : null;

/** "Takas öner" (docs/design/gorev-takasi.md) */
export default function SwapScreen() {
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  const { household } = useHome();
  const { list } = useTasks();
  const [opened] = useState(() => ({
    homeId: household?.id,
    mine: ownSide(list?.tasks.find((task) => task.id === id)),
  }));

  if (!opened.homeId || !opened.mine) return <Redirect href="/today" />;
  return (
    <SwapForm
      homeId={opened.homeId}
      opened={opened.mine}
      place={from === 'form' ? 'form' : 'today'}
    />
  );
}

type Summary = {
  mine: SwapSide;
  theirs: SwapSide;
  requestId: string;
  /** Özet açılırken kalan hak */
  left: number;
};

/** Aynı işler, aynı gün ve zorlukla mı seçildi? */
const sameChoice = (a: Summary, b: Summary) =>
  (['mine', 'theirs'] as const).every(
    (key) =>
      a[key].id === b[key].id &&
      a[key].day === b[key].day &&
      a[key].difficulty === b[key].difficulty,
  );

type Failure = 'offline' | 'unexpected' | 'swapLimit';

type SwapFormProps = {
  homeId: string;
  /** Takası açılan iş, ekran açıldığı andaki hâliyle */
  opened: SwapSide;
  /** Ekranın açıldığı yer; sonuç orada görünür. */
  place: 'today' | 'form';
};

function SwapForm({ homeId, opened, place }: SwapFormProps) {
  const { t, language } = useTranslation();
  const colors = useColors();
  const texts = useSwapTexts();
  const { household } = useHome();
  const tasks = useTasks();
  const { list } = tasks;
  const partnerName = household?.members.find(({ is_me }) => !is_me)?.display_name;
  // Özet açıkken eş evden ayrılsa da adı durur; gönderince E14 gelir.
  const [partner, setPartner] = useState(partnerName);
  if (partnerName && partnerName !== partner) setPartner(partnerName);
  const { open, close, closeTo } = useFormExit(homeId, 'back');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  /** Seçilen karşı iş bu arada değişmiş (E18) */
  const [changed, setChanged] = useState(false);
  const running = useRef(false);
  /** Yanıtı kaybolan istek açılmış olabilir; aynı seçimde kimliği korunur, ikinci hak gitmez. */
  const [lost, setLost] = useState<Summary | null>(null);
  const openedFrom = useRef<ComponentRef<typeof View> | null>(null);
  const rows = useRef(new Map<string, ComponentRef<typeof View>>());

  const mine = ownSide(list?.tasks.find(({ id }) => id === opened.id)) ?? opened;
  const choices = list ? swapChoices(list, language) : [];
  const today = list?.today ?? '';
  const game = !!list?.game_enabled;

  /** Hak, öbür telefonda bitmiş olabilir. Yanıtı kaybolan istek onu kendisi kullanmış olabilir. */
  const usedUp = list?.swaps?.remaining === 0;

  const choose = (theirs: SwapSide) => {
    openedFrom.current = rows.current.get(theirs.id) ?? null;
    const next = { mine, theirs, requestId: uuid.v4(), left: list?.swaps?.remaining ?? 0 };
    setFailure(null);
    setChanged(false);
    setSummary(lost && sameChoice(lost, next) ? lost : next);
  };

  const closeSummary = () => {
    if (running.current) return;
    setSummary(null);
    setTimeout(() => {
      if (openedFrom.current) {
        AccessibilityInfo.sendAccessibilityEvent(openedFrom.current, 'focus');
      }
    }, SHEET_CLOSING_MS);
  };

  const send = async (request: Summary) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFailure(null);
    const result = await openSwap(homeId, request);
    if (result.ok) {
      tasks.replace(
        homeId,
        result.list,
        open.current ? { place, kind: 'swapSent', taskId: request.mine.id } : undefined,
      );
      close();
      return;
    }
    if (result.failure === 'memberLeft') {
      tasks.apply(homeId, { notice: { place: 'today', kind: 'memberLeft' } });
      tasks.refreshAll();
      closeTo('/today');
      return;
    }
    if (result.failure === 'swapChanged') {
      // Hangi işin değiştiğini güncel liste söyler.
      const fresh = await getTasks();
      if (fresh.ok && fresh.household_id === homeId) {
        const { ok: _ok, ...freshList } = fresh;
        const usable = !!ownSide(freshList.tasks.find(({ id }) => id === opened.id));
        tasks.replace(homeId, freshList, usable ? undefined : { place, kind: 'swapChanged' });
        if (!usable) return close();
      } else {
        tasks.refreshQuietly.current();
      }
      setSummary(null);
      setChanged(true);
    } else {
      if (result.failure === 'homeChanged') tasks.refreshAll();
      if (result.failure === 'swapLimit') tasks.refreshQuietly.current();
      else setLost(request);
      const shown = result.failure === 'homeChanged' ? 'unexpected' : result.failure;
      setFailure(shown);
      announce(t(`error.${shown}`));
    }
    running.current = false;
    setBusy(false);
  };

  return (
    <>
      <Screen>
        <TopBar left={<Button kind="text" label={t('common.cancel')} onPress={close} />} />
        <View style={styles.heading}>
          <ScreenTitle>{t('swap.title')}</ScreenTitle>
          <AppText color="textMuted">{t('swap.subtitle')}</AppText>
        </View>
        {changed && <MessageBox message={t('error.swapChanged')} />}
        <SummaryCard>
          <AppText variant="caption" color="textMuted">
            {t('swap.yours')}
          </AppText>
          <View style={styles.texts}>
            <AppText variant="heading">{mine.title}</AppText>
            <SideDetails side={mine} today={today} game={game} />
          </View>
        </SummaryCard>
        <AppText variant="heading" accessibilityRole="header">
          {t('swap.pick')}
        </AppText>
        {tasks.error ? (
          <MessageBox
            message={t(`error.${tasks.error}`)}
            action={{ label: t('common.retry'), onPress: tasks.refresh }}
          />
        ) : tasks.pulling ? (
          <ActivityIndicator color={colors.link} accessibilityLabel={t('common.loading')} />
        ) : choices.length === 0 ? (
          <EmptyCard title={t('swap.empty.title')} body={t('swap.empty.body')} />
        ) : (
          <View
            style={[styles.list, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
            {choices.map((side, index) => (
              <Fragment key={side.id}>
                {index > 0 && (
                  <View style={[styles.divider, { backgroundColor: colors.divider }]} />
                )}
                <Pressable
                  ref={(row) => {
                    if (row) rows.current.set(side.id, row);
                    else rows.current.delete(side.id);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={[
                    side.title,
                    texts.spoken(texts.day(side.day, today)),
                    texts.spoken(texts.difficulty(side.difficulty, game)),
                  ].join(', ')}
                  onPress={() => choose(side)}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                  <View style={[styles.texts, styles.fill]}>
                    <AppText variant="label" besideWidth={ARROW_SPACE}>
                      {side.title}
                    </AppText>
                    <SideDetails side={side} today={today} game={game} besideWidth={ARROW_SPACE} />
                  </View>
                  <RowSign sign="›" />
                </Pressable>
              </Fragment>
            ))}
          </View>
        )}
      </Screen>
      {summary && (
        <SummarySheet
          summary={summary}
          partner={partner ?? ''}
          today={today}
          game={game}
          busy={busy}
          failure={failure ?? (usedUp && !busy && summary !== lost ? 'swapLimit' : null)}
          onSend={() => void send(summary)}
          onClose={closeSummary}
        />
      )}
    </>
  );
}

type SideDetailsProps = { side: SwapSide; today: string; game: boolean; besideWidth?: number };

/** İşin günü ve zorluğu */
function SideDetails({ side, today, game, besideWidth }: SideDetailsProps) {
  const texts = useSwapTexts();
  return [texts.day(side.day, today), texts.difficulty(side.difficulty, game)].map((text) => (
    <AppText key={text} variant="caption" color="textMuted" besideWidth={besideWidth}>
      {text}
    </AppText>
  ));
}

type SummarySheetProps = {
  summary: Summary;
  partner: string;
  today: string;
  game: boolean;
  busy: boolean;
  failure: Failure | null;
  onSend: () => void;
  onClose: () => void;
};

/** Gönderilen istek haktan düşer; o yüzden önce özeti görünür (H33.1, H33.5). */
function SummarySheet({
  summary: { mine, theirs, left },
  partner,
  today,
  game,
  busy,
  failure,
  onSend,
  onClose,
}: SummarySheetProps) {
  const { t } = useTranslation();
  const formatDay = useFormatDay();
  const contentWidth = useContentWidth();
  const limited = failure === 'swapLimit';
  return (
    <BottomSheet title={t('swap.summary')} onClose={onClose}>
      <SwapPair
        mine={theirs}
        theirs={mine}
        partner={partner}
        today={today}
        game={game}
        width={Math.min(contentWidth, size.contentMaxWidth - 2 * spacing.lg)}
      />
      <AppText>{t('swap.once')}</AppText>
      <AppText>
        {[
          t('swap.seen', { name: partner }),
          t('swap.lastDay', { date: formatDay(lastDayOf(mine, theirs), today) }),
          t('swap.lastDayHint'),
        ].join(' ')}
      </AppText>
      {!limited && (
        <View style={styles.texts}>
          <AppText variant="label">
            {t(left === 1 ? 'swap.left.one' : 'swap.left.other', { count: left })}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {t('swap.leftHint')}
          </AppText>
        </View>
      )}
      {failure && <MessageBox message={t(`error.${failure}`)} />}
      <Button
        label={t('swap.send')}
        busyLabel={busy ? t('swap.sending') : undefined}
        disabled={limited}
        onPress={onSend}
      />
      <Button kind="text" label={t('common.cancel')} disabled={busy} onPress={onClose} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.sm },
  texts: { gap: spacing.xs },
  fill: { flex: 1 },
  list: { borderRadius: radius.lg, borderWidth: size.outline, overflow: 'hidden' },
  divider: { height: size.outline },
  row: {
    minHeight: size.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  pressed: { opacity: 0.6 },
});

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { announceResult } from '@/components/announce';
import { BackButton } from '@/components/back-button';
import { ChoresCard } from '@/components/chores-card';
import { HomeRefreshControl } from '@/components/home-refresh';
import { MessageBox } from '@/components/message-box';
import { MoneyCard } from '@/components/money-card';
import { MonthNavigation } from '@/components/month-navigation';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { PendingCard } from '@/components/summary-card';
import { TopBar } from '@/components/top-bar';
import { useExpensesTab } from '@/hooks/use-expenses';
import { useHomeTab } from '@/hooks/use-home';
import { useMonthChores } from '@/hooks/use-month-chores';
import { useTranslation } from '@/i18n';
import { useChoreTexts } from '@/i18n/use-chore-texts';
import { formatMonth, type LocalDate } from '@/lib/local-date';
import { formatAmount } from '@/lib/money';
import { choresView } from '@/lib/month-chores';
import { spacing } from '@/theme';

/** Ayın özeti (docs/design/ayin-ozeti.md). Bakılan ay "Giderler"le ortaktır. */
export default function MonthSummaryScreen() {
  const { t, language } = useTranslation();
  const choreTexts = useChoreTexts();
  const router = useRouter();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const home = useHomeTab();
  const expenses = useExpensesTab(home.household?.id);
  const work = useMonthChores(home, expenses);
  const { month, currentMonth, list } = expenses;
  const members = home.household?.members ?? [];
  const view = work.chores && choresView(work.chores, members);
  // Ayın bitip bitmediğini sunucunun ayı belirler; eldeki eski yanıt da doğru okunur.
  const finished = !!month && !!currentMonth && month < currentMonth;

  const retryAll = () => {
    home.refreshQuietly.current();
    expenses.refresh();
    work.refresh();
  };
  const nothingRead = !list && !view && expenses.error && work.error;
  const notUpdated = (list && expenses.error) || (view && work.error);
  const topMessage = nothingRead
    ? expenses.error === 'offline' || work.error === 'offline'
      ? 'error.offline'
      : 'error.unexpected'
    : notUpdated
      ? 'summary.notUpdated'
      : null;

  /** Kişinin açtığı ay; iki bölümün de sonucu gelince bilgileri bir kez okunur. */
  const toAnnounce = useRef<LocalDate | null>(null);
  const settled = (list || expenses.error) && (view || work.error);
  useEffect(() => {
    if (!month || toAnnounce.current !== month || !settled) return;
    toAnnounce.current = null;
    const money =
      list &&
      (list.expenses.length === 0
        ? t('expenses.emptyMonth.title')
        : `${t('expenses.total')}: ${formatAmount(list.total, language)}`);
    const chores =
      view &&
      (view.kind === 'none'
        ? t('summary.noChores')
        : view.kind === 'shared'
          ? `${t('summary.chores')}: ${choreTexts.count(view.total)}`
          : choreTexts.raceStatus(view, finished));
    const known = [money, chores].filter(Boolean).join(', ');
    // Hatayı mesaj kutusu okutur.
    if (known) announceResult(known);
  });
  const show = (target: LocalDate) => {
    announceResult(formatMonth(target, language));
    toAnnounce.current = target;
    expenses.showMonth(target);
  };

  return (
    <Screen
      refreshControl={
        <HomeRefreshControl
          home={{ pulling: expenses.pulling || work.pulling, refresh: retryAll }}
        />
      }>
      <TopBar left={<BackButton onPress={() => router.dismissTo(from === 'week' ? '/week' : '/expenses')} />} />
      <ScreenTitle>{t('summary.title')}</ScreenTitle>
      <MonthNavigation expenses={expenses} onShow={show} />
      {topMessage && (
        <MessageBox
          message={t(topMessage)}
          action={{ label: t('common.retry'), onPress: retryAll }}
        />
      )}
      {!nothingRead && (
        <View style={styles.cards}>
          {list ? (
            <MoneyCard list={list} roommates={home.household?.type === 'roommates'} />
          ) : (
            <PendingCard
              title={t('expenses.total')}
              error={expenses.error}
              onRetry={expenses.refresh}
            />
          )}
          {view ? (
            <ChoresCard view={view} members={members} finished={finished} />
          ) : (
            <PendingCard
              title={t('summary.chores')}
              error={work.error}
              onRetry={work.refresh}
              quiet={!list && !expenses.error}
            />
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ cards: { gap: spacing.md } });

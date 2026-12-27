import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, type ComponentRef } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { announceResult } from '@/components/announce';
import { Button } from '@/components/button';
import { EmptyCard } from '@/components/empty-card';
import { ExpenseList } from '@/components/expense-list';
import { ExpenseSummary } from '@/components/expense-summary';
import { HomeRefreshControl } from '@/components/home-refresh';
import { MessageBox } from '@/components/message-box';
import { MonthSwitcher } from '@/components/month-switcher';
import { Screen, useRevealField } from '@/components/screen';
import { TabHeader } from '@/components/tab-header';
import { useExpensesTab, type ExpenseNotice } from '@/hooks/use-expenses';
import { useHomeTab } from '@/hooks/use-home';
import { useTranslation } from '@/i18n';
import { useFormatPastDay } from '@/i18n/use-format-day';
import { addMonths, formatMonth, type LocalDate } from '@/lib/local-date';
import { formatAmount } from '@/lib/money';
import { useColors } from '@/theme';

/** Giderler (docs/design/giderler.md) */
export default function ExpensesScreen() {
  const { t, language } = useTranslation();
  const colors = useColors();
  const router = useRouter();
  const home = useHomeTab();
  const expenses = useExpensesTab(home.household?.id);
  const { month, currentMonth, firstMonth, list, latest, today, notice, error } = expenses;

  /** Kişinin açtığı ay; bilgisi gelince toplamıyla birlikte bir kez okunur. */
  const toAnnounce = useRef<LocalDate | null>(null);
  useEffect(() => {
    if (!month || toAnnounce.current !== month || !(list || error)) return;
    toAnnounce.current = null;
    const name = formatMonth(month, language);
    announceResult(
      list ? `${name}, ${t('expenses.total')}: ${formatAmount(list.total, language)}` : name,
    );
  }, [month, list, error, language, t]);

  const show = (target: LocalDate) => {
    toAnnounce.current = target;
    expenses.showMonth(target);
  };
  const refresh = () => {
    home.refresh();
    expenses.refresh();
  };
  const addExpense = () => router.navigate('/expense-form');
  // Kod yenileme ve silmenin sonucu yalnızca "Ev"de görünür.
  const refreshError = error
    ? (`error.${error}` as const)
    : home.message?.retry && home.message.key;

  return (
    <Screen
      refreshControl={
        <HomeRefreshControl home={{ pulling: home.pulling || expenses.pulling, refresh }} />
      }>
      {/* Bugün bilinmeden form açılmaz; hiç gider yokken düğme kartın içindedir. */}
      <TabHeader
        title={t('tab.expenses')}
        action={!!latest?.has_expenses && { label: t('expense.add'), onPress: addExpense }}
      />
      {month && currentMonth && firstMonth && (
        <View>
          <MonthSwitcher
            month={month}
            onPrevious={month > firstMonth ? () => show(addMonths(month, -1)) : undefined}
            onNext={month < currentMonth ? () => show(addMonths(month, 1)) : undefined}
          />
          {month !== currentMonth && (
            <Button
              kind="text"
              label={t('expenses.backToThisMonth')}
              onPress={() => show(currentMonth)}
            />
          )}
        </View>
      )}
      {notice && today && <Notice notice={notice} today={today} />}
      {refreshError && !(notice && list) && (
        <MessageBox
          message={t(refreshError)}
          action={{ label: t('common.retry'), onPress: refresh }}
        />
      )}
      {list && (
        <ExpenseSummary
          list={list}
          onBudget={expenses.showsBudget ? () => router.navigate('/budget-form') : undefined}
          roommates={home.household?.type === 'roommates'}
        />
      )}
      {list && list.expenses.length > 0 && (
        <ExpenseList
          expenses={list.expenses}
          onOpen={({ id }) => router.navigate({ pathname: '/expense-form', params: { id } })}
        />
      )}
      {list?.expenses.length === 0 &&
        (latest?.has_expenses ? (
          <EmptyCard title={t('expenses.emptyMonth.title')} />
        ) : (
          <EmptyCard
            title={t('expenses.empty.title')}
            body={t('expenses.empty.body')}
            action={{ label: t('expenses.empty.add'), onPress: addExpense }}
          />
        ))}
      {!list && !error && (
        <ActivityIndicator color={colors.link} accessibilityLabel={t('common.loading')} />
      )}
    </Screen>
  );
}

const plainNotices = {
  saved: 'expense.saved',
  deleted: 'expenseDelete.done',
  budgetSaved: 'budget.saved',
  budgetRemoved: 'budget.removed',
} as const;

type NoticeProps = { notice: ExpenseNotice; today: LocalDate };

/** Gider ya da bütçe formunun sonucu; liste aşağı kaydırılmışken de görünür (H15.9, H17.2). */
function Notice({ notice, today }: NoticeProps) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const reveal = useRevealField();
  useFocusEffect(
    useCallback(() => {
      if (notice) reveal(box.current);
    }, [notice, reveal]),
  );
  return (
    <View ref={box} collapsable={false}>
      <NoticeBox notice={notice} today={today} />
    </View>
  );
}

function NoticeBox({ notice, today }: NoticeProps) {
  const { t, language } = useTranslation();
  const formatDay = useFormatPastDay();
  switch (notice.kind) {
    case 'expenseDeleted':
      return <MessageBox message={t('error.expenseDeleted')} />;
    case 'added':
      return (
        <MessageBox
          tone="info"
          message={t('expense.added', { date: formatDay(notice.day, today) })}
        />
      );
    case 'moved':
      return (
        <MessageBox
          tone="info"
          message={t('expense.savedMoved', { month: formatMonth(notice.month, language) })}
        />
      );
    default:
      return <MessageBox tone="info" message={t(plainNotices[notice.kind])} />;
  }
}

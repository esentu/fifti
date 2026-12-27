import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, StyleSheet, View } from 'react-native';

import { AmountField } from '@/components/amount-field';
import { announce } from '@/components/announce';
import { Button } from '@/components/button';
import { ChoiceList } from '@/components/choice-list';
import { ExpenseDateField } from '@/components/expense-date-field';
import { MessageBox } from '@/components/message-box';
import { OptionGrid } from '@/components/option-grid';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { TextField } from '@/components/text-field';
import { TopBar } from '@/components/top-bar';
import { useExpenses, type ExpenseNotice } from '@/hooks/use-expenses';
import { useForm } from '@/hooks/use-form';
import { useHome } from '@/hooks/use-home';
import { useTranslation } from '@/i18n';
import type { RequestFailure } from '@/lib/call-function';
import { createExpenseSaver, maybeSaved } from '@/lib/expense-saver';
import {
  CATEGORIES,
  categoryLabels,
  deleteExpense,
  payerValue,
  SHARED,
  type Category,
  type Expense,
} from '@/lib/expenses';
import { formatLocalDate, monthOf, type LocalDate } from '@/lib/local-date';
import {
  amountToType,
  EXPENSE_MAX,
  EXPENSE_MIN,
  formatAmount,
  parseAmount,
  validateAmount,
} from '@/lib/money';
import { normalizeNote, validateNote } from '@/lib/validation';
import { spacing } from '@/theme';

/** Gider ekleme; `id` verilirse düzenleme (docs/design/gider-formu.md) */
export default function ExpenseFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { household } = useHome();
  const { latest, today, findExpense } = useExpenses();
  // Form açıldığı andaki bilgiyle çalışır; arkada yenilenen liste yazılanları değiştirmez.
  const [opened] = useState(() => ({
    homeId: household?.id,
    today,
    earliest: latest?.earliest_date,
    expense: id ? findExpense(id) : undefined,
  }));

  if (!opened.homeId || !opened.today || !opened.earliest || (id && !opened.expense)) {
    return <Redirect href="/expenses" />;
  }
  return (
    <ExpenseForm
      homeId={opened.homeId}
      openedOn={opened.today}
      openedEarliest={opened.earliest}
      expense={opened.expense}
    />
  );
}

type ExpenseFormProps = {
  homeId: string;
  /** Form açılırkenki bugün ve seçilebilen en eski gün */
  openedOn: LocalDate;
  openedEarliest: LocalDate;
  /** Yoksa yeni gider eklenir. */
  expense?: Expense;
};

const LIMITS = { min: EXPENSE_MIN, max: EXPENSE_MAX };

function ExpenseForm({ homeId, openedOn, openedEarliest, expense }: ExpenseFormProps) {
  const { t, language } = useTranslation();
  const router = useRouter();
  const { household } = useHome();
  const expenses = useExpenses();
  const today = expenses.today ?? openedOn;
  const earliest = expenses.latest?.earliest_date ?? openedEarliest;
  const form = useForm<RequestFailure>({
    errorValues: {
      min: formatAmount(LIMITS.min, language),
      max: formatAmount(LIMITS.max, language),
      date: formatLocalDate(earliest, language, { withYear: true }),
    },
  });

  const [amount, setAmount] = useState(expense ? amountToType(expense.amount, language) : '');
  const [category, setCategory] = useState<Category | null>(expense?.category ?? null);
  /** null: kişinin kendisi */
  const [chosenPayer, setPayer] = useState(expense ? payerValue(expense.payer) : null);
  const [date, setDate] = useState(expense?.spent_on ?? openedOn);
  const [note, setNote] = useState(expense?.note ?? '');
  /** Sunucunun evden ayrıldığını söylediği kişi; ev bilgisi yenilenmese de listeden kalkar. */
  const [leftMember, setLeftMember] = useState<string | null>(null);
  /** Ödeyen değişikliği sunucuya yazılmış olabilir; ayrılan kişi yeniden ödeyen yapılamaz. */
  const [payerSent, setPayerSent] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailure, setDeleteFailure] = useState<RequestFailure | null>(null);

  const [save] = useState(() => createExpenseSaver(homeId, expense));
  const deleteRunning = useRef(false);
  // Vazgeçilmiş formun geç gelen yanıtı ekranı bir kez daha kapatmaz.
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const close = () => {
    if (!open.current) return;
    open.current = false;
    router.dismissTo('/expenses');
  };

  // Kişi bu arada başka bir eve geçti; eski evin gideri ekranda kalmaz.
  const homeChanged = !!household && household.id !== homeId;
  useEffect(() => {
    if (!homeChanged || !open.current) return;
    open.current = false;
    router.dismissTo('/today');
  }, [homeChanged, router]);

  const members = (household?.members ?? []).filter(({ member_id: id }) => id !== leftMember);
  const openedPayer = expense ? payerValue(expense.payer) : null;
  // Gideri ödeyen ayrılmışsa adı yazmaz; dokunulmazsa olduğu gibi kalır (H17.3, H19.4).
  const payerLeft =
    !!household &&
    openedPayer !== null &&
    openedPayer !== SHARED &&
    !members.some(({ member_id: id }) => id === openedPayer);
  const payers = [
    ...(payerLeft && !payerSent ? [{ value: openedPayer, label: t('expense.payer.former') }] : []),
    // Kişinin kendisi önce gelir.
    ...[...members]
      .sort((a, b) => Number(b.is_me) - Number(a.is_me))
      .map((member) => ({
        value: member.member_id,
        label: member.is_me ? t('expense.payer.me') : member.display_name,
      })),
    { value: SHARED, label: t('expense.payer.shared'), hint: t('expense.payer.sharedHint') },
  ];
  const wantedPayer = chosenPayer ?? members.find(({ is_me }) => is_me)?.member_id ?? null;
  // Seçilen kişi evden ayrıldıysa seçim boşalır (E14).
  const payer = payers.some(({ value }) => value === wantedPayer) ? wantedPayer : null;
  // Ayrıldığı arka planda öğrenildiyse nedeni hemen yazar; reddedilen kayıtta bunu form duyurur.
  const payerError =
    form.field('payer').error ?? (payer || !household ? undefined : t('error.memberLeft'));
  const leftUnnoticed = !!household && !payer && wantedPayer !== leftMember;
  const leftMessage = leftUnnoticed ? t('error.memberLeft') : null;
  useEffect(() => {
    if (leftMessage) announce(leftMessage);
  }, [leftMessage]);

  const showDeletedElsewhere = () => {
    expenses.apply(homeId, {
      removedId: expense?.id,
      notice: open.current ? { kind: 'expenseDeleted' } : undefined,
    });
    close();
  };

  const showSaved = (saved: Expense) => {
    const month = monthOf(saved.spent_on);
    const moved = !!expense && month !== monthOf(expense.spent_on);
    const notice: ExpenseNotice = !expense
      ? { kind: 'added', day: saved.spent_on }
      : moved
        ? { kind: 'moved', month }
        : { kind: 'saved' };
    // Vazgeçilmiş formun sonucu yalnızca listeye işlenir; kişinin baktığı ay değişmez.
    expenses.apply(
      homeId,
      open.current
        ? { expense: saved, notice, opens: expense ? undefined : month }
        : { expense: saved },
    );
    close();
  };

  const submit = () => {
    if (deleteRunning.current) return;
    Keyboard.dismiss();
    setDeleteFailure(null);
    return form.submit(
      {
        amount: validateAmount(amount, LIMITS),
        category: category ? undefined : 'field.category.required',
        payer: payer ? undefined : 'error.memberLeft',
        note: validateNote(note),
      },
      async () => {
        const kurus = parseAmount(amount);
        if (kurus === null || !category || !payer) return 'unexpected';
        const result = await save({
          amount: kurus,
          category,
          spent_on: date,
          payer,
          note: normalizeNote(note),
        });
        if (result.ok) {
          if (result.expense) showSaved(result.expense);
          else close();
          return null;
        }
        const { failure } = result;
        if (failure === 'expenseDeleted') {
          showDeletedElsewhere();
          return null;
        }
        if (failure === 'memberLeft' || failure === 'homeChanged') expenses.refreshAll();
        if (failure === 'dateOutOfRange') await expenses.refreshQuietly.current();
        if (!open.current) {
          // İstek kaydedilmiş olabilir; kişi listeye döndü bile.
          void expenses.refreshQuietly.current();
          return null;
        }
        if (failure === 'memberLeft') {
          setLeftMember(payer);
          return { payer: 'error.memberLeft' };
        }
        if (failure === 'dateOutOfRange') return { expenseDate: 'field.expenseDate.outOfRange' };
        if (maybeSaved(failure) && payer !== openedPayer) setPayerSent(true);
        return failure === 'offline' ? 'offline' : 'unexpected';
      },
    );
  };

  const remove = async ({ id }: Expense) => {
    if (deleteRunning.current || !open.current) return;
    deleteRunning.current = true;
    form.clearFailure();
    setDeleteFailure(null);
    setDeleting(true);
    const result = await deleteExpense(id);
    if (result.ok) {
      expenses.apply(homeId, {
        removedId: id,
        notice: open.current ? { kind: 'deleted' } : undefined,
      });
      close();
      return;
    }
    if (result.failure === 'homeChanged') expenses.refreshAll();
    deleteRunning.current = false;
    setDeleting(false);
    setDeleteFailure(result.failure === 'offline' ? 'offline' : 'unexpected');
  };

  const confirmDelete = (current: Expense) =>
    Alert.alert(
      t('expenseDelete.confirmTitle'),
      t('expenseDelete.confirmBody', {
        category: t(categoryLabels[current.category]),
        amount: formatAmount(current.amount, language),
      }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('expenseDelete.action'),
          style: 'destructive',
          onPress: () => void remove(current),
        },
      ],
    );

  const locked = form.busy || deleting;

  return (
    <Screen
      footer={
        <>
          {form.failure && <MessageBox message={t(`error.${form.failure}`)} />}
          <Button
            label={t(expense ? 'expenseForm.save' : 'expenseForm.add')}
            busyLabel={
              form.busy ? t(expense ? 'expenseForm.saving' : 'expenseForm.adding') : undefined
            }
            disabled={deleting}
            onPress={submit}
          />
        </>
      }>
      <TopBar left={<Button kind="text" label={t('common.cancel')} onPress={close} />} />
      <ScreenTitle takesFocus={!!expense}>
        {t(expense ? 'expenseForm.editTitle' : 'expenseForm.addTitle')}
      </ScreenTitle>
      <AmountField
        {...form.field('amount')}
        disabled={locked}
        label={t('field.amount.label')}
        value={amount}
        onChangeText={(text) => {
          setAmount(text);
          form.clearError('amount');
        }}
        autoFocus={!expense}
      />
      <OptionGrid<Category>
        {...form.field('category')}
        disabled={locked}
        label={t('field.category.label')}
        options={CATEGORIES.map((value) => ({ value, label: t(categoryLabels[value]) }))}
        value={category}
        onChange={(value) => {
          setCategory(value);
          form.clearError('category');
        }}
        columns={2}
        largeTextColumns="fit"
      />
      <ChoiceList
        {...form.field('payer')}
        error={payerError}
        announceError={form.field('payer').announceError || leftUnnoticed}
        disabled={locked}
        label={t('field.payer.label')}
        options={payers}
        value={payer}
        onChange={(value) => {
          setPayer(value);
          form.clearError('payer');
        }}
      />
      <ExpenseDateField
        {...form.field('expenseDate')}
        disabled={locked}
        value={date}
        onChange={(value) => {
          setDate(value);
          form.clearError('expenseDate');
        }}
        today={today}
        earliest={earliest}
      />
      <TextField
        {...form.field('note')}
        disabled={locked}
        label={t('field.note.label')}
        hint={t('field.note.hint')}
        keepsHint
        value={note}
        onChangeText={(text) => {
          setNote(text);
          form.clearError('note');
        }}
        autoCapitalize="sentences"
        autoComplete="off"
        textContentType="none"
        returnKeyType="done"
      />
      {expense && (
        <View style={styles.delete}>
          {deleteFailure && <MessageBox message={t(`error.${deleteFailure}`)} />}
          <Button
            kind="danger"
            label={t('expenseDelete.action')}
            busyLabel={deleting ? t('expenseDelete.deleting') : undefined}
            disabled={form.busy}
            onPress={() => confirmDelete(expense)}
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Ekranın kendi boşluğuyla birlikte son alandan xl uzakta
  delete: { marginTop: spacing.xl - spacing.lg, gap: spacing.md },
});

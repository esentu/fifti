import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { AmountField } from '@/components/amount-field';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { MessageBox } from '@/components/message-box';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { TopBar } from '@/components/top-bar';
import { useExpenses } from '@/hooks/use-expenses';
import { useForm } from '@/hooks/use-form';
import { useFormExit } from '@/hooks/use-form-exit';
import { useHome } from '@/hooks/use-home';
import { useTranslation, type TranslationKey } from '@/i18n';
import { createBudgetSaver } from '@/lib/budget-saver';
import type { RequestFailure } from '@/lib/call-function';
import {
  amountToType,
  BUDGET_MAX,
  BUDGET_MIN,
  formatAmount,
  parseAmount,
  validateAmount,
  type Kurus,
} from '@/lib/money';
import { spacing } from '@/theme';

/** Aylık bütçe (docs/design/butce.md) */
export default function BudgetFormScreen() {
  const { household } = useHome();
  const { list, showsBudget } = useExpenses();
  // Form açıldığı andaki bütçeyle çalışır; eşin bu sırada yazdığı, yazılanı değiştirmez.
  const [opened] = useState(() => ({
    homeId: household?.id,
    list: showsBudget ? list : null,
  }));

  if (!opened.homeId || !opened.list) return <Redirect href="/expenses" />;
  return <BudgetForm homeId={opened.homeId} budget={opened.list.budget} />;
}

const LIMITS = { min: BUDGET_MIN, max: BUDGET_MAX };

type BudgetFormProps = {
  homeId: string;
  /** Form açılırkenki bütçe; null: bütçe yok */
  budget: Kurus | null;
};

function BudgetForm({ homeId, budget }: BudgetFormProps) {
  const { t, language } = useTranslation();
  const expenses = useExpenses();
  const form = useForm<RequestFailure>({
    errorValues: {
      min: formatAmount(LIMITS.min, language),
      max: formatAmount(LIMITS.max, language),
    },
  });
  const { open, close } = useFormExit(homeId, '/expenses');
  const [amount, setAmount] = useState(budget === null ? '' : amountToType(budget, language));
  const [removing, setRemoving] = useState(false);
  const [save] = useState(() => createBudgetSaver(homeId, budget));

  /** null bütçeyi kaldırır. */
  const send = async (wanted: Kurus | null) => {
    setRemoving(wanted === null);
    const result = await save(wanted);
    if (result === 'unchanged') {
      close();
      return null;
    }
    if (result.ok) {
      // İstenene değil sunucudaki bütçeye göre: yinelenen istekte eşin yazdığı kalır (H18.7).
      const kind = result.budget === null ? 'budgetRemoved' : 'budgetSaved';
      expenses.applyBudget(homeId, result.budget, open.current ? { kind } : undefined);
      close();
      return null;
    }
    if (result.failure === 'homeChanged') expenses.refreshAll();
    if (!open.current) {
      // İstek kaydedilmiş olabilir; kişi "Giderler"e döndü bile.
      void expenses.refreshQuietly.current();
      return null;
    }
    return result.failure === 'offline' ? 'offline' : 'unexpected';
  };

  const amountError = (): TranslationKey | undefined => {
    const error = validateAmount(amount, LIMITS);
    if (error === 'field.amount.required') return 'field.budget.required';
    // Kaldırma düğmesini anlatır; bütçe yokken düğme de yoktur.
    if (error === 'field.amount.tooSmall' && budget !== null) return 'field.budget.tooSmall';
    return error;
  };

  const submit = () => {
    Keyboard.dismiss();
    return form.submit({ amount: amountError() }, async () => {
      const kurus = parseAmount(amount);
      return kurus === null ? 'unexpected' : send(kurus);
    });
  };
  const remove = () => {
    Keyboard.dismiss();
    return form.submit({}, () => send(null));
  };

  return (
    <Screen
      footer={
        <>
          {form.failure && <MessageBox message={t(`error.${form.failure}`)} />}
          <Button
            label={t('budget.save')}
            busyLabel={form.busy && !removing ? t('budget.saving') : undefined}
            disabled={form.busy && removing}
            onPress={submit}
          />
        </>
      }>
      <TopBar left={<Button kind="text" label={t('common.cancel')} onPress={close} />} />
      <View style={styles.title}>
        <ScreenTitle takesFocus={false}>{t('budget.title')}</ScreenTitle>
        <AppText color="textMuted">{t('budget.subtitle')}</AppText>
      </View>
      <AmountField
        {...form.field('amount')}
        label={t('field.budget.label')}
        value={amount}
        onChangeText={(text) => {
          setAmount(text);
          form.clearError('amount');
        }}
        autoFocus
      />
      {budget !== null && (
        <View style={styles.remove}>
          <Button
            kind="secondary"
            label={t('budget.remove')}
            busyLabel={form.busy && removing ? t('budget.removing') : undefined}
            disabled={form.busy && !removing}
            onPress={remove}
          />
          <AppText variant="caption" color="textMuted">
            {t('budget.removeHint')}
          </AppText>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { gap: spacing.sm },
  // Ekranın kendi boşluğuyla birlikte alandan xl uzakta
  remove: { marginTop: spacing.xl - spacing.lg, gap: spacing.sm },
});

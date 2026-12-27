import { StyleSheet } from 'react-native';

import { useTranslation } from '@/i18n';
import { CURRENCY, formatAmount, parseAmount } from '@/lib/money';

import { announceResult } from './announce';
import { AppText } from './app-text';
import { TextField, type TextFieldProps } from './text-field';

type AmountFieldProps = Omit<TextFieldProps, 'hint' | 'accessory' | 'large' | 'onBlur'> & {
  value: string;
};

/** Tutar alanı: yazılana dokunmaz, anlaşılan tutarı yardımın yerinde yazar (H15.4). */
export function AmountField({ value, ...props }: AmountFieldProps) {
  const { t, language } = useTranslation();
  const amount = parseAmount(value);
  // Sınırlar düğmeye basınca denetlenir; burada yalnızca yazım anlatılır.
  const understood =
    amount !== null &&
    amount < Number.MAX_SAFE_INTEGER &&
    t('field.amount.understood', { amount: formatAmount(amount, language) });
  return (
    <TextField
      {...props}
      value={value}
      hint={understood || t('field.amount.hint')}
      large
      keyboardType="decimal-pad"
      autoComplete="off"
      textContentType="none"
      // Her tuşta değil, alandan çıkınca bir kez okunur.
      onBlur={() => {
        if (understood) announceResult(understood);
      }}
      accessory={
        <AppText
          variant="heading"
          color="textMuted"
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={styles.unit}>
          {CURRENCY}
        </AppText>
      }
    />
  );
}

const styles = StyleSheet.create({ unit: { flexShrink: 0 } });

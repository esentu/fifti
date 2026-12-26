import { useTranslation } from '@/i18n';

import { TextField, type TextFieldProps } from './text-field';

export function EmailField(props: Omit<TextFieldProps, 'label'>) {
  const { t } = useTranslation();
  return (
    <TextField
      label={t('field.email.label')}
      keyboardType="email-address"
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="email"
      textContentType="username"
      {...props}
    />
  );
}

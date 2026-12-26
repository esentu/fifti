import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { useTranslation } from '@/i18n';
import { size } from '@/theme';

import { AppText } from './app-text';
import { TextField, type TextFieldProps } from './text-field';

type PasswordFieldProps = Omit<TextFieldProps, 'label' | 'accessory'> & {
  /** Telefon girişte kayıtlı şifreyi, kayıtta yeni bir şifreyi önerir. */
  purpose: 'current' | 'new';
};

export function PasswordField({ purpose, ...props }: PasswordFieldProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      label={t('field.password.label')}
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete={purpose === 'new' ? 'new-password' : 'current-password'}
      textContentType={purpose === 'new' ? 'newPassword' : 'password'}
      accessory={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(visible ? 'field.password.hideLabel' : 'field.password.showLabel')}
          onPress={() => setVisible(!visible)}
          style={styles.toggle}>
          <AppText variant="label" color="link">
            {t(visible ? 'field.password.hide' : 'field.password.show')}
          </AppText>
        </Pressable>
      }
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  toggle: {
    minWidth: size.touchTarget,
    minHeight: size.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

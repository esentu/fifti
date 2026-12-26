import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmailField } from '@/components/email-field';
import { LinkRow } from '@/components/link-row';
import { Logo } from '@/components/logo';
import { MessageBox } from '@/components/message-box';
import { PasswordField } from '@/components/password-field';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { useForm } from '@/hooks/use-form';
import { useTranslation } from '@/i18n';
import type { AuthFailure } from '@/lib/auth-errors';
import { validateEmail, validateExistingPassword } from '@/lib/validation';
import { useEmailDraft } from '@/session/email-draft';
import { useSession } from '@/session/session-provider';
import { spacing } from '@/theme';

/** Giriş (docs/design/giris.md) */
export default function SignInScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { signIn } = useSession();
  const form = useForm<Extract<AuthFailure, string>>();
  const [email, setEmail] = useEmailDraft();
  const [password, setPassword] = useState('');

  const submit = () =>
    form.submit(
      { email: validateEmail(email), password: validateExistingPassword(password) },
      () => signIn(email, password),
    );

  return (
    <Screen>
      <View>
        <View style={styles.brand}>
          <Logo size={56} />
          <AppText variant="title">{t('start.title')}</AppText>
        </View>
        <AppText color="textMuted" style={styles.subtitle}>
          {t('start.subtitle')}
        </AppText>
      </View>
      <ScreenTitle>{t('signIn.title')}</ScreenTitle>
      <EmailField
        {...form.field('email')}
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          form.clearError('email');
        }}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => form.focus('password')}
      />
      <PasswordField
        purpose="current"
        {...form.field('password')}
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          form.clearError('password');
        }}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {form.failure && <MessageBox message={t(`error.${form.failure}`)} />}
      <Button
        label={t('signIn.submit')}
        busyLabel={form.busy ? t('signIn.submitting') : undefined}
        onPress={submit}
      />
      <LinkRow
        text={t('signIn.noAccount')}
        label={t('signIn.goToSignUp')}
        onPress={() => router.navigate('/sign-up')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  subtitle: { marginTop: spacing.sm },
});

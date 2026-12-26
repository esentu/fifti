import { useRouter } from 'expo-router';
import { useState } from 'react';

import { BackButton } from '@/components/back-button';
import { Button } from '@/components/button';
import { EmailField } from '@/components/email-field';
import { LinkRow } from '@/components/link-row';
import { MessageBox } from '@/components/message-box';
import { PasswordField } from '@/components/password-field';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { TextField } from '@/components/text-field';
import { TopBar } from '@/components/top-bar';
import { useForm } from '@/hooks/use-form';
import { useTranslation } from '@/i18n';
import type { AuthFailure } from '@/lib/auth-errors';
import { validateEmail, validateMemberName, validateNewPassword } from '@/lib/validation';
import { useEmailDraft } from '@/session/email-draft';
import { useSession } from '@/session/session-provider';

/** Kayıt (docs/design/kayit.md) */
export default function SignUpScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { signUp } = useSession();
  const form = useForm<Extract<AuthFailure, string>>();
  const [name, setName] = useState('');
  const [email, setEmail] = useEmailDraft();
  const [password, setPassword] = useState('');

  const goToSignIn = () => router.dismissTo('/sign-in');

  const submit = () =>
    form.submit(
      {
        name: validateMemberName(name),
        email: validateEmail(email),
        password: validateNewPassword(password),
      },
      () => signUp(name, email, password),
    );

  return (
    <Screen>
      <TopBar left={<BackButton onPress={goToSignIn} />} />
      <ScreenTitle>{t('signUp.title')}</ScreenTitle>
      <TextField
        {...form.field('name')}
        label={t('field.memberName.label')}
        hint={t('field.memberName.hint')}
        value={name}
        onChangeText={(text) => {
          setName(text);
          form.clearError('name');
        }}
        autoCapitalize="words"
        autoComplete="given-name"
        textContentType="givenName"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => form.focus('email')}
      />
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
        purpose="new"
        {...form.field('password')}
        hint={t('field.password.hint')}
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          form.clearError('password');
        }}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {form.failure && (
        <MessageBox
          message={t(`error.${form.failure}`)}
          action={
            form.failure === 'emailTaken'
              ? { label: t('signUp.goToSignIn'), onPress: goToSignIn }
              : undefined
          }
        />
      )}
      <Button
        label={t('signUp.submit')}
        busyLabel={form.busy ? t('signUp.submitting') : undefined}
        onPress={submit}
      />
      <LinkRow
        text={t('signUp.haveAccount')}
        label={t('signUp.goToSignIn')}
        onPress={goToSignIn}
      />
    </Screen>
  );
}

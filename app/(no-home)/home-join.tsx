import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { BackButton } from '@/components/back-button';
import { Button } from '@/components/button';
import { MessageBox } from '@/components/message-box';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { TextField } from '@/components/text-field';
import { TopBar } from '@/components/top-bar';
import { useForm } from '@/hooks/use-form';
import { useTranslation } from '@/i18n';
import { joinHousehold, type JoinFailure } from '@/lib/household';
import { validateCode } from '@/lib/validation';
import { useHousehold } from '@/session/use-household';
import { spacing } from '@/theme';

/** Kodla katılma (docs/design/kodla-katilma.md) */
export default function HomeJoinScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { startHomeRequest, reload } = useHousehold();
  const form = useForm<Extract<JoinFailure, string>>();
  const [code, setCode] = useState('');

  const submit = () =>
    form.submit({ code: validateCode(code) }, async () => {
      // Kişinin kendi haberi evi yanıttan önce açabilir; geç yanıt sonraki değişikliği ezmez.
      const show = startHomeRequest();
      const result = await joinHousehold(code);
      if (!result.ok) return result.failure;
      show(result.household);
      return null;
    });

  const actionFor = (failure: string) => {
    if (failure === 'homeFull') {
      return {
        label: t('homeJoin.createInstead'),
        onPress: () => router.replace('/home-create'),
      };
    }
    if (failure === 'alreadyInHome') return { label: t('common.goHome'), onPress: reload };
  };

  return (
    <Screen>
      <TopBar left={<BackButton onPress={() => router.dismissTo('/home-choice')} />} />
      <View style={styles.heading}>
        {/* Ekran açılınca odak kod alanındadır. */}
        <ScreenTitle takesFocus={false}>{t('homeJoin.title')}</ScreenTitle>
        <AppText color="textMuted">{t('homeJoin.subtitle')}</AppText>
      </View>
      {/* maxLength konmaz: kenarında boşlukla yapıştırılan kodun sonu kesilirdi. */}
      <TextField
        {...form.field('code')}
        code
        autoFocus
        label={t('field.code.label')}
        hint={t('field.code.hint')}
        value={code}
        onChangeText={(text) => {
          setCode(text);
          form.clearError('code');
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="off"
        textContentType="none"
        returnKeyType="go"
        submitBehavior="submit"
        onSubmitEditing={submit}
      />
      {form.failure && (
        <MessageBox message={t(`error.${form.failure}`)} action={actionFor(form.failure)} />
      )}
      <Button
        label={t('homeJoin.submit')}
        busyLabel={form.busy ? t('homeJoin.submitting') : undefined}
        onPress={submit}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ heading: { gap: spacing.sm } });

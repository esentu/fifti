import { uuid } from 'expo';
import { useCalendars } from 'expo-localization';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { BackButton } from '@/components/back-button';
import { Button } from '@/components/button';
import { ChoiceList } from '@/components/choice-list';
import { MessageBox } from '@/components/message-box';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { TextField } from '@/components/text-field';
import { TopBar } from '@/components/top-bar';
import { useForm } from '@/hooks/use-form';
import { useTranslation } from '@/i18n';
import { createHousehold, type CreateFailure, type HouseholdType } from '@/lib/household';
import { validateHomeName } from '@/lib/validation';
import { useHousehold } from '@/session/use-household';

/** Ev kurma (docs/design/ev-kurma.md) */
export default function HomeCreateScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { startHomeRequest, reload } = useHousehold();
  const timezone = useCalendars()[0]?.timeZone ?? null;
  const form = useForm<CreateFailure>();
  // Yeniden denemede aynı kalır; yanıtı kaybolan istek ikinci ev kurmaz (E.4).
  const [requestId] = useState(() => uuid.v4());
  const [name, setName] = useState('');
  const [type, setType] = useState<HouseholdType | null>(null);

  const submit = () =>
    form.submit(
      { homeName: validateHomeName(name), homeType: type ? undefined : 'field.homeType.required' },
      async () => {
        // Kişinin kendi haberi evi yanıttan önce açabilir; geç yanıt sonraki değişikliği ezmez.
        const show = startHomeRequest();
        const result = await createHousehold(name, type!, requestId, timezone);
        if (!result.ok) return result.failure;
        show(result.household);
        return null;
      },
    );

  return (
    <Screen>
      <TopBar left={<BackButton onPress={() => router.dismissTo('/home-choice')} />} />
      <ScreenTitle>{t('homeCreate.title')}</ScreenTitle>
      <TextField
        {...form.field('homeName')}
        label={t('field.homeName.label')}
        hint={t('field.homeName.hint')}
        value={name}
        onChangeText={(text) => {
          setName(text);
          form.clearError('homeName');
        }}
        autoCapitalize="words"
        autoComplete="off"
        textContentType="none"
        returnKeyType="done"
      />
      <ChoiceList
        {...form.field('homeType')}
        label={t('field.homeType.label')}
        options={[
          { value: 'couple', label: t('home.type.couple') },
          { value: 'family', label: t('home.type.family') },
          { value: 'roommates', label: t('home.type.housemates') },
        ]}
        value={type}
        onChange={(value) => {
          setType(value);
          form.clearError('homeType');
        }}
      />
      {form.failure && (
        <MessageBox
          message={t(`error.${form.failure}`)}
          action={
            form.failure === 'alreadyInHome'
              ? { label: t('common.goHome'), onPress: reload }
              : undefined
          }
        />
      )}
      <Button
        label={t('homeCreate.submit')}
        busyLabel={form.busy ? t('homeCreate.submitting') : undefined}
        onPress={submit}
      />
    </Screen>
  );
}

import { useState } from 'react';

import { useForm } from '@/hooks/use-form';
import { useTranslation } from '@/i18n';
import type { RequestFailure } from '@/lib/call-function';
import { updateDisplayName } from '@/lib/household';
import { announceChange } from '@/lib/live-updates';
import { normalizeName, validateMemberName } from '@/lib/validation';
import { useHousehold } from '@/session/use-household';

import { Button } from './button';
import { MessageBox } from './message-box';
import { TextField } from './text-field';

/** Görünen adı değiştirme (docs/design/ayarlar.md, "Ad") */
export function NameForm() {
  const { t } = useTranslation();
  const { household, renameMe } = useHousehold();
  const form = useForm<RequestFailure>({ staysOpen: true });
  // Oturumdaki kullanıcı bilgisinde kayıttaki ilk ad kalır; güncel ad evdeki satırdadır.
  const current = household?.members.find(({ is_me }) => is_me)?.display_name ?? '';
  /** Yazılan ad; null: alanda güncel ad durur. */
  const [draft, setDraft] = useState<string | null>(null);
  /** Kaydedilen ya da yanıtı kaybolduğu için kaydedilmiş olabilecek ad */
  const [expected, setExpected] = useState<string | null>(null);

  const saved = expected !== null && expected === current;
  // Yanıtı kaybolan isteğin adı sonradan geldi: hatası ve taslağı kalkar.
  if (saved && !form.busy && draft !== null) {
    setDraft(null);
    form.clearFailure();
  }

  const name = draft ?? current;
  const submit = () => {
    setExpected(null);
    void form.submit({ name: validateMemberName(name) }, async () => {
      const result = await updateDisplayName(name);
      if (result.ok) {
        setDraft(null);
        setExpected(result.name);
        renameMe(result.name);
      } else if (normalizeName(name) !== current) {
        setExpected(normalizeName(name));
      }
      announceChange('all');
      return result.ok ? null : result.failure;
    });
  };

  return (
    <>
      <TextField
        {...form.field('name')}
        label={t('field.memberName.label')}
        hint={t('field.memberName.hint')}
        value={name}
        onChangeText={(text) => {
          setDraft(text);
          setExpected(null);
          form.clearError('name');
          form.clearFailure();
        }}
        autoCapitalize="words"
        autoComplete="given-name"
        textContentType="givenName"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      {saved && !form.busy ? (
        <MessageBox tone="info" message={t('settings.name.saved')} />
      ) : (
        form.failure && (
          <MessageBox
            message={t(`error.${form.failure}`)}
            action={{ label: t('common.retry'), onPress: submit }}
          />
        )
      )}
      <Button
        label={t('settings.name.save')}
        busyLabel={form.busy ? t('settings.name.saving') : undefined}
        onPress={submit}
      />
    </>
  );
}

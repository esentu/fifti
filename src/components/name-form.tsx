import { useState } from 'react';

import { useForm } from '@/hooks/use-form';
import { useMyName } from '@/hooks/use-my-name';
import { useTranslation } from '@/i18n';
import type { RequestFailure } from '@/lib/call-function';
import { updateDisplayName } from '@/lib/household';
import { announceChange } from '@/lib/live-updates';
import { normalizeName, validateMemberName } from '@/lib/validation';

import { Button } from './button';
import { MessageBox } from './message-box';
import { TextField } from './text-field';

/** Görünen adı değiştirme (docs/design/ayarlar.md, "Ad") */
export function NameForm() {
  const { t } = useTranslation();
  const { name: current, error: readError, retry, rename } = useMyName();
  const form = useForm<RequestFailure>({ staysOpen: true });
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

  const name = draft ?? current ?? '';
  // Güncel ad gelmeden yazılmaz ve kaydedilmez.
  const unread = current === null;
  const submit = () => {
    setExpected(null);
    void form.submit({ name: validateMemberName(name) }, async () => {
      const result = await updateDisplayName(name);
      if (result.ok) {
        setDraft(null);
        setExpected(result.name);
        rename(result.name);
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
        disabled={form.busy || unread}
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
      {readError && (
        <MessageBox
          message={t(`error.${readError}`)}
          action={{ label: t('common.retry'), onPress: retry }}
        />
      )}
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
        busyLabel={
          form.busy
            ? t('settings.name.saving')
            : unread && !readError
              ? t('common.loading')
              : undefined
        }
        disabled={readError !== null}
        onPress={submit}
      />
    </>
  );
}

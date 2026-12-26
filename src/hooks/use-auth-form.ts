import { useRef, useState, type ComponentRef } from 'react';
import type { TextInput } from 'react-native';

import { announce } from '@/components/announce';
import { useTranslation, type TranslationKey } from '@/i18n';
import type { AuthFailure } from '@/lib/auth-errors';

type Input = ComponentRef<typeof TextInput>;
type FieldName = 'name' | 'email' | 'password';
type FieldErrors = Partial<Record<FieldName, TranslationKey>>;
type FormFailure = Exclude<AuthFailure, 'emailInvalid' | 'passwordTooShort'>;

/** Ekrandaki sıra; odak ve duyuru ilk hatalı alana gider. */
const FIELD_ORDER: FieldName[] = ['name', 'email', 'password'];

const firstError = (errors: FieldErrors) => FIELD_ORDER.find((name) => errors[name]);

/** Giriş ve kayıt formlarının ortak davranışı: alan hataları, tek istek, istek hatası. */
export function useAuthForm() {
  const { t } = useTranslation();
  const inputs = useRef<Partial<Record<FieldName, Input | null>>>({});
  // Durum bir sonraki çizimde değişir; hızlı ikinci dokunuşu bu engeller.
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<FormFailure | null>(null);

  const showFieldErrors = (errors: FieldErrors) => {
    setFieldErrors(errors);
    const first = firstError(errors);
    if (!first) return;
    inputs.current[first]?.focus();
    announce(t(errors[first]!));
  };

  const submit = async (errors: FieldErrors, request: () => Promise<AuthFailure | null>) => {
    if (running.current) return;
    setFailure(null);
    showFieldErrors(errors);
    if (firstError(errors)) return;

    running.current = true;
    setBusy(true);
    const result = await request().catch((): AuthFailure => 'unexpected');
    // Başarıda ekran kapanır; o ana kadar düğme yükleniyor hâlinde kalır.
    if (result === null) return;
    running.current = false;
    setBusy(false);

    if (result === 'emailInvalid') showFieldErrors({ email: 'field.email.invalid' });
    else if (result === 'passwordTooShort') {
      showFieldErrors({ password: 'field.password.tooShort' });
    } else setFailure(result);
  };

  /** Bir alanın hata, odak ve kapanma özellikleri. */
  const field = (name: FieldName) => {
    const error = fieldErrors[name];
    return {
      ref: (input: Input | null) => {
        inputs.current[name] = input;
      },
      error: error && t(error),
      announceError: firstError(fieldErrors) === name,
      disabled: busy,
    };
  };

  const clearError = (name: FieldName) =>
    setFieldErrors((errors) => ({ ...errors, [name]: undefined }));

  const focus = (name: FieldName) => inputs.current[name]?.focus();

  return { busy, failure, submit, field, clearError, focus };
}

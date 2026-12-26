import { useEffect, useRef, useState } from 'react';

import { announce } from '@/components/announce';
import { useTranslation } from '@/i18n';
import type { FieldErrors, FieldName } from '@/lib/field-errors';

/** Ekrandaki sıra; odak ve duyuru ilk hatalı alana gider. */
const FIELD_ORDER: FieldName[] = [
  'name',
  'email',
  'password',
  'homeName',
  'homeType',
  'code',
  'taskTitle',
  'assignee',
];

const firstError = (errors: FieldErrors) => FIELD_ORDER.find((name) => errors[name]);

/**
 * Formların ortak davranışı: alan hataları, tek istek, istek hatası.
 * `Failure`, mesaj kutusunda gösterilecek hataların adlarıdır. `staysOpen`: başarıdan sonra ekran
 * kapanmaz, form yeniden kullanılır.
 */
export function useForm<Failure extends string>({ staysOpen = false } = {}) {
  const { t } = useTranslation();
  const inputs = useRef<Partial<Record<FieldName, { focus(): void } | null>>>({});
  // Durum bir sonraki çizimde değişir; hızlı ikinci dokunuşu bu engeller.
  const running = useRef(false);
  const fieldToFocus = useRef<FieldName | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<Failure | 'unexpected' | null>(null);

  useEffect(() => {
    // Odak çizimden sonra verilir; istek sürerken kapanan alan odak alamaz.
    if (!fieldToFocus.current) return;
    inputs.current[fieldToFocus.current]?.focus();
    fieldToFocus.current = undefined;
  });

  const showFieldErrors = (errors: FieldErrors) => {
    setFieldErrors(errors);
    const first = firstError(errors);
    if (!first) return;
    fieldToFocus.current = first;
    announce(t(errors[first]!));
  };

  const submit = async (
    errors: FieldErrors,
    request: () => Promise<Failure | 'unexpected' | FieldErrors | null>,
  ) => {
    if (running.current) return;
    setFailure(null);
    showFieldErrors(errors);
    if (firstError(errors)) return;

    running.current = true;
    setBusy(true);
    const result = await request().catch(() => 'unexpected' as const);
    // Başarıda ekran kapanır; o ana kadar düğme yükleniyor hâlinde kalır.
    if (result === null && !staysOpen) return;
    running.current = false;
    setBusy(false);

    if (result === null) return;
    if (typeof result === 'object') showFieldErrors(result);
    else setFailure(result);
  };

  /** Bir alanın hata, odak ve kapanma özellikleri. */
  const field = (name: FieldName) => {
    const error = fieldErrors[name];
    return {
      ref: (input: { focus(): void } | null) => {
        inputs.current[name] = input;
      },
      error: error && t(error),
      announceError: firstError(fieldErrors) === name,
      disabled: busy,
    };
  };

  const clearError = (name: FieldName) =>
    setFieldErrors((errors) => ({ ...errors, [name]: undefined }));

  const clearFailure = () => setFailure(null);

  const focus = (name: FieldName) => inputs.current[name]?.focus();

  return { busy, failure, submit, field, clearError, clearFailure, focus };
}

import type { TranslationKey } from '@/i18n';

export type FieldName =
  | 'name'
  | 'email'
  | 'password'
  | 'homeName'
  | 'homeType'
  | 'code'
  | 'taskTitle'
  | 'assignee';

export type FieldErrors = Partial<Record<FieldName, TranslationKey>>;

import type { TranslationKey } from '@/i18n';

export type FieldName =
  | 'name'
  | 'email'
  | 'password'
  | 'homeName'
  | 'homeType'
  | 'code'
  | 'taskTitle'
  | 'assignee'
  | 'amount'
  | 'category'
  | 'payer'
  | 'expenseDate'
  | 'note'
  | 'reward';

export type FieldErrors = Partial<Record<FieldName, TranslationKey>>;

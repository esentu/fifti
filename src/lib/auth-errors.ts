import {
  isAuthRetryableFetchError,
  isAuthWeakPasswordError,
  type AuthError,
} from '@supabase/supabase-js';

import type { FieldErrors } from './field-errors';

/** Mesaj kutusunda gösterilen hatanın adı ya da alanın altında gösterilen hata. */
export type AuthFailure =
  | 'emailTaken'
  | 'wrongCredentials'
  | 'tooManyAttempts'
  | 'offline'
  | 'unexpected'
  | FieldErrors;

/** Supabase hatasını koda göre eşler; hata metnine bakılmaz ve metin kullanıcıya gösterilmez. */
export function toAuthFailure(error: AuthError): AuthFailure {
  if (isAuthRetryableFetchError(error)) {
    // 0: istek sunucuya ulaşmadı. Öbürleri sunucunun 5xx yanıtlarıdır.
    return error.status === 0 ? 'offline' : 'unexpected';
  }
  if (isAuthWeakPasswordError(error)) {
    return error.reasons.includes('length') 
      ? { password: 'field.password.tooShort' }
      : 'unexpected';
  }

  switch (error.code) {
    case 'user_already_exists':
    case 'email_exists':
      return 'emailTaken';
    case 'invalid_credentials':
      return 'wrongCredentials';
    case 'email_address_invalid':
      return { email: 'field.email.rejected' };
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'tooManyAttempts';
    default:
      return error.status === 429 ? 'tooManyAttempts' : 'unexpected';
  }
}

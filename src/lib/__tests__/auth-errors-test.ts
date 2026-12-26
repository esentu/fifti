import {
  AuthApiError,
  AuthRetryableFetchError,
  AuthUnknownError,
  AuthWeakPasswordError,
} from '@supabase/supabase-js';

import { toAuthFailure } from '../auth-errors';

test.each([
  [new AuthApiError('x', 422, 'user_already_exists'), 'emailTaken'],
  [new AuthApiError('x', 422, 'email_exists'), 'emailTaken'],
  [new AuthApiError('x', 400, 'invalid_credentials'), 'wrongCredentials'],
  [new AuthApiError('x', 400, 'email_address_invalid'), { email: 'field.email.rejected' }],
  [new AuthApiError('x', 429, 'over_request_rate_limit'), 'tooManyAttempts'],
  [new AuthApiError('x', 429, 'over_email_send_rate_limit'), 'tooManyAttempts'],
  [new AuthApiError('x', 429, undefined), 'tooManyAttempts'],
  [new AuthWeakPasswordError('x', 422, ['length']), { password: 'field.password.tooShort' }],
  [new AuthWeakPasswordError('x', 422, ['pwned']), 'unexpected'],
  [new AuthRetryableFetchError('Network request failed', 0), 'offline'],
  [new AuthRetryableFetchError('x', 500), 'unexpected'],
  [new AuthRetryableFetchError('x', 503), 'unexpected'],
  [new AuthApiError('x', 400, 'email_not_confirmed'), 'unexpected'],
  [new AuthUnknownError('x', null), 'unexpected'],
  // Metin yanıltıcı olsa da yalnızca koda bakılır.
  [new AuthApiError('Invalid login credentials', 400, 'validation_failed'), 'unexpected'],
])('%s -> %j', (error, expected) => {
  expect(toAuthFailure(error)).toEqual(expected);
});

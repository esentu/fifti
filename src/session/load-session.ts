import { isAuthRetryableFetchError } from '@supabase/supabase-js';

import type { RequestFailure } from '@/lib/call-function';
import { getMyHousehold, type Household } from '@/lib/household';
import { getSupabase } from '@/lib/supabase';

export type SessionResult =
  | { status: 'signedOut' }
  | { status: 'signedIn'; household: Household | null }
  | { status: 'opening'; error: RequestFailure };

/** Telefondaki oturumu ve kişinin evini okur. Hata oturumu kapatmaz (E.3). */
export async function loadSession(): Promise<SessionResult> {
  const { data, error } = await getSupabase().auth.getSession();

  if (error && isAuthRetryableFetchError(error)) {
    return { status: 'opening', error: error.status === 0 ? 'offline' : 'unexpected' };
  }
  // Başka bir hata, sunucunun oturumu reddettiği anlamına gelir; Supabase onu telefondan da silmiştir.
  if (!data.session) return { status: 'signedOut' };

  const result = await getMyHousehold();
  return result.ok
    ? { status: 'signedIn', household: result.household }
    : { status: 'opening', error: result.error };
}

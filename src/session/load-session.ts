import { isAuthRetryableFetchError } from '@supabase/supabase-js';

import { getSupabase } from '@/lib/supabase';

export type OpeningError = 'offline' | 'unexpected';

export type SessionResult =
  | { status: 'signedOut' }
  | { status: 'signedIn'; householdId: string | null }
  | { status: 'opening'; error: OpeningError };

/** Telefondaki oturumu ve kişinin evini okur. Hata oturumu kapatmaz (E.3). */
export async function loadSession(): Promise<SessionResult> {
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.getSession();

  if (error && isAuthRetryableFetchError(error)) {
    return { status: 'opening', error: error.status === 0 ? 'offline' : 'unexpected' };
  }
  // Başka bir hata, sunucunun oturumu reddettiği anlamına gelir; Supabase onu telefondan da silmiştir.
  if (!data.session) return { status: 'signedOut' };

  const membership = await supabase
    .from('household_members')
    .select('household_id')
    .eq('user_id', data.session.user.id)
    // Kendiliğinden yinelemeler "bağlantı yok" mesajını saniyelerce geciktirir.
    .retry(false)
    .maybeSingle<{ household_id: string }>();

  if (membership.error) {
    return { status: 'opening', error: membership.status === 0 ? 'offline' : 'unexpected' };
  }
  return { status: 'signedIn', householdId: membership.data?.household_id ?? null };
}

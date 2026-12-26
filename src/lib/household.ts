import { isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js';

import type { FieldErrors } from './field-errors';
import { dropSessionOf, getSupabase } from './supabase';
import { normalizeCode, normalizeName } from './validation';

// Sözleşme: docs/api/ev-fonksiyonlari.md

export type HouseholdType = 'couple' | 'family' | 'roommates';

export type Invite = {
  code: string;
  expires_at: string;
  status: 'active' | 'expired' | 'used';
};

export type Household = {
  id: string;
  name: string;
  type: HouseholdType;
  /** Evi kuran üsttedir. */
  members: { member_id: string; display_name: string; is_me: boolean }[];
  /** Evde iki kişi varsa null */
  invite: Invite | null;
};

export type RequestFailure = 'offline' | 'unexpected';

type Failed<E extends string> = { ok: false; error: E };
type WithHousehold = { ok: true; household: Household };

/** Oturum yenileme bağlantı yokken yarım dakika sürebilir; en çok bu kadar beklenir. */
const SESSION_TIMEOUT_MS = 10_000;

/** İstekten önce oturumu hazırlar; böylece hatası gösterilmiş bir istek sonradan gitmez. */
async function sessionFailure(supabase: SupabaseClient): Promise<RequestFailure | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), SESSION_TIMEOUT_MS);
  });
  const result = await Promise.race([supabase.auth.getSession(), timeout]).finally(() =>
    clearTimeout(timer),
  );

  if (!result) return 'offline';
  if (result.data.session) return null;
  return isAuthRetryableFetchError(result.error) && result.error.status === 0
    ? 'offline'
    : 'unexpected';
}

/**
 * Sunucu fonksiyonunu çağırır. Beklenen hatalar sunucunun verdiği adla, ulaşılamayan sunucu
 * 'offline', kalan her şey 'unexpected' olarak döner; hiçbir durumda exception çıkmaz.
 */
async function call<Result extends { ok: true } | Failed<string>>(
  name: string,
  args?: Record<string, string>,
): Promise<Result | Failed<RequestFailure>> {
  const supabase = getSupabase();
  try {
    const failure = await sessionFailure(supabase);
    if (failure) return { ok: false, error: failure };

    // Zincire süzgeç ya da sütun seçimi eklenmez; join_household öyle isteği reddeder.
    const { data, error, status } = await supabase.rpc(name, args);
    if (!error) return data as Result;

    // Hesap silinmiş: oturum kapanır ve giriş ekranı açılır. 401'deki 42501 bunu göstermez;
    // istek oturum belgesi olmadan gitmiştir.
    if (status === 403 && error.code === '42501') await dropSessionOf(supabase);
    return { ok: false, error: status === 0 ? 'offline' : 'unexpected' };
  } catch {
    return { ok: false, error: 'unexpected' };
  }
}

const toRequestFailure = (error: string): RequestFailure =>
  error === 'offline' ? 'offline' : 'unexpected';

export const getMyHousehold = () =>
  call<{ ok: true; household: Household | null }>('get_my_household');

export type CreateFailure = 'alreadyInHome' | RequestFailure;

/** `requestId` form başına bir kez üretilir; yinelenen istek ikinci ev kurmaz (H4.4). */
export async function createHousehold(name: string, type: HouseholdType, requestId: string) {
  const result = await call<WithHousehold | Failed<'already_in_household' | 'invalid_input'>>(
    'create_household',
    { p_name: normalizeName(name), p_type: type, p_request_id: requestId },
  );
  if (result.ok) return result;
  const failure: CreateFailure =
    result.error === 'already_in_household' ? 'alreadyInHome' : toRequestFailure(result.error);
  return { ok: false as const, failure };
}

export type JoinFailure =
  | 'homeFull'
  | 'alreadyInHome'
  | 'tooManyAttempts'
  | RequestFailure
  | FieldErrors;

const joinFailures: Record<string, JoinFailure> = {
  invalid_code: { code: 'error.codeInvalid' },
  code_expired: { code: 'error.codeExpired' },
  household_full: 'homeFull',
  already_in_household: 'alreadyInHome',
  too_many_attempts: 'tooManyAttempts',
};

export async function joinHousehold(code: string) {
  const result = await call<WithHousehold | Failed<string>>('join_household', {
    p_code: normalizeCode(code),
  });
  if (result.ok) return result;
  const failure = joinFailures[result.error] ?? toRequestFailure(result.error);
  return { ok: false as const, failure };
}

/** Ekrandaki kod gönderilir; bu arada yenilenmişse sunucu yenisini üretmez, güncel kodu döner. */
export async function renewInviteCode(currentCode: string) {
  const result = await call<
    { ok: true; invite: Invite } | Failed<'household_full' | 'no_household'>
  >('renew_invite_code', { p_current_code: currentCode });
  if (result.ok) return result;
  const failure =
    result.error === 'household_full' ? ('full' as const) : toRequestFailure(result.error);
  return { ok: false as const, failure };
}

export async function deleteHousehold(householdId: string) {
  const result = await call<{ ok: true } | Failed<'household_not_empty' | 'not_member'>>(
    'delete_household',
    { p_household_id: householdId },
  );
  if (result.ok) return result;
  const failure =
    result.error === 'household_not_empty' ? ('full' as const) : toRequestFailure(result.error);
  return { ok: false as const, failure };
}

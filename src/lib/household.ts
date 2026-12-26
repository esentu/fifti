import {
  callFunction,
  send,
  toRequestFailure,
  type Failed,
  type RequestFailure,
} from './call-function';
import type { FieldErrors } from './field-errors';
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

type WithHousehold = { ok: true; household: Household };

export const getMyHousehold = () =>
  callFunction<{ ok: true; household: Household | null }>('get_my_household');

export type CreateFailure = 'alreadyInHome' | RequestFailure;

/**
 * `requestId` form başına bir kez üretilir; yinelenen istek ikinci ev kurmaz (H4.4). `timezone`
 * telefonun IANA adıdır; evin günü ona göre başlar.
 */
export async function createHousehold(
  name: string,
  type: HouseholdType,
  requestId: string,
  timezone: string | null,
) {
  const result = await callFunction<WithHousehold | Failed<'already_in_household' | 'invalid_input'>>(
    'create_household',
    {
      p_name: normalizeName(name),
      p_type: type,
      p_request_id: requestId,
      p_timezone: timezone,
    },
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
  const result = await callFunction<WithHousehold | Failed<string>>('join_household', {
    p_code: normalizeCode(code),
  });
  if (result.ok) return result;
  const failure = joinFailures[result.error] ?? toRequestFailure(result.error);
  return { ok: false as const, failure };
}

/** Ekrandaki kod gönderilir; bu arada yenilenmişse sunucu yenisini üretmez, güncel kodu döner. */
export async function renewInviteCode(currentCode: string) {
  const result = await callFunction<
    { ok: true; invite: Invite } | Failed<'household_full' | 'no_household'>
  >('renew_invite_code', { p_current_code: currentCode });
  if (result.ok) return result;
  const failure =
    result.error === 'household_full' ? ('full' as const) : toRequestFailure(result.error);
  return { ok: false as const, failure };
}

/** Evi olmayan kişinin adı; evi olanınki ev bilgisinde gelir. */
export async function getMyName() {
  const result = await send<{ display_name: string }>(
    async (supabase) => {
      const { data } = await supabase.auth.getSession();
      return supabase
        .from('profiles')
        .select('display_name')
        .eq('id', data.session?.user.id ?? '')
        .single()
        // Kütüphane okumaları kendisi yineler ve hatayı saniyelerce geciktirir; kişi yeniden dener.
        .retry(false);
    },
    { ownProfile: true },
  );
  return result.ok ? { ok: true as const, name: result.data.display_name } : result;
}

/** `name` sunucunun sakladığı addır. Aynı adı yeniden göndermek zararsızdır. */
export async function updateDisplayName(name: string) {
  const result = await callFunction<{ ok: true; display_name: string } | Failed<'invalid_input'>>(
    'update_display_name',
    { p_display_name: normalizeName(name) },
  );
  return result.ok
    ? { ok: true as const, name: result.display_name }
    : { ok: false as const, failure: toRequestFailure(result.error) };
}

/** `memberId` kişinin ekrandaki üyeliğidir; geç gelen bir yineleme sonraki evini etkilemez (H14.8). */
export async function leaveHousehold(memberId: string) {
  const result = await callFunction<{ ok: true } | Failed<'last_member' | 'not_member'>>(
    'leave_household',
    { p_member_id: memberId },
  );
  if (result.ok) return result;
  const failure =
    result.error === 'last_member' ? ('lastMember' as const) : toRequestFailure(result.error);
  return { ok: false as const, failure };
}

export async function deleteHousehold(householdId: string) {
  const result = await callFunction<{ ok: true } | Failed<'household_not_empty' | 'not_member'>>(
    'delete_household',
    { p_household_id: householdId },
  );
  if (result.ok) return result;
  const failure =
    result.error === 'household_not_empty' ? ('full' as const) : toRequestFailure(result.error);
  return { ok: false as const, failure };
}

import {
  callFunction,
  toRequestFailure,
  type Failed,
  type FunctionArgs,
  type RequestFailure,
} from './call-function';
import type { Household } from './household';
import type { LocalDate } from './local-date';

// Sözleşme: docs/api/ozet-fonksiyonlari.md

export type RaceMember = {
  member_id: string;
  display_name: string;
  is_me: boolean;
  /** İş sayısı */
  count: number;
  /** Yaptığı işlerin ve aldığı teşekkürlerin puanı */
  points: number;
  /** Puana göre ekrandaki sıra; eşitlikte evi kuran öndedir (H27.1). */
  place: 1 | 2;
};

/** Bir ayda evde tamamlanan işler. Aylar, ayın ilk günüyle yazılır. */
export type MonthChores = {
  household_id: string;
  today: LocalDate;
  /** ISO 8601, UTC */
  day_ends_at: string;
  /** İçinde bulunulan ay */
  current_month: LocalDate;
  /** Yanıttaki ay */
  month: LocalDate;
  /** Evin toplamı */
  total: number;
} & (
  | { view: 'shared' }
  | {
      view: 'race';
      /** İş sayısına göre gelir; ekranda `place` ile sıralanır. */
      members: [RaceMember, RaceMember];
      /** Şu anki iki üyenin birlikte yaptığı iş var (H23.5). */
      done_together: boolean;
      /** Toplamda, şu anki üyelerden hiçbirinin yapmadığı iş var (H23.6). */
      includes_former: boolean;
      /** Şu anki üyelerden birinin puanında teşekkür var (H28.2). */
      includes_thanks: boolean;
    }
);

/** `homeChanged`: kişi artık o evde olmayabilir; ev bilgisi yeniden okunur, metin E9'dur. */
export type SummaryFailure = 'homeChanged' | RequestFailure;

async function call<Success extends { ok: true }>(name: string, args?: FunctionArgs) {
  const result = await callFunction<Success | Failed<string>>(name, args);
  if (result.ok) return result;
  const failure: SummaryFailure =
    result.error === 'no_household' || result.error === 'not_member'
      ? 'homeChanged'
      : toRequestFailure(result.error);
  return { ok: false as const, failure };
}

/** `month` verilmezse içinde bulunulan ay; ay değişince yanıt kendiliğinden yeni aydır (H21.4). */
export const getMonthChores = (month: LocalDate | null) =>
  call<{ ok: true } & MonthChores>('get_month_chores', month ? { p_month: month } : undefined);

export const getGameSetting = () =>
  call<{ ok: true; household_id: string; game_enabled: boolean }>('get_game_setting');

/**
 * Dönen değer günceldir; yinelenen istekte eşin arada seçtiği olabilir. Yineleme aynı `requestId` ile,
 * yeni seçim yenisiyle gönderilir (H25.7).
 */
export const setGameEnabled = (householdId: string, enabled: boolean, requestId: string) =>
  call<{ ok: true; game_enabled: boolean }>('set_game_enabled', {
    p_household_id: householdId,
    p_enabled: enabled,
    p_request_id: requestId,
  });

/** Yarış bilgisini bırakır; yalnızca `except` ayınınki kalır. */
export const withoutRaces = (
  months: Record<LocalDate, MonthChores>,
  except?: LocalDate,
): Record<LocalDate, MonthChores> =>
  Object.fromEntries(
    Object.entries(months).filter(([month, { view }]) => view !== 'race' || month === except),
  );

/**
 * Yeni yanıtı saklar. Yarış bir ayda varsa sonraki aylarda da vardır (H23.1). Sonraki bir ay ortak
 * geldiyse ayar kapanmış ya da üye ayrılmıştır: kişi sayıları hiçbir aydan gösterilmez (H25.5).
 */
export function withMonth(
  months: Record<LocalDate, MonthChores>,
  fresh: MonthChores,
): Record<LocalDate, MonthChores> {
  const raceEnded =
    fresh.view === 'shared' &&
    Object.values(months).some(({ view, month }) => view === 'race' && month <= fresh.month);
  return { ...(raceEnded ? withoutRaces(months) : months), [fresh.month]: fresh };
}

export type ChoresView =
  | { kind: 'none' }
  | { kind: 'shared'; total: number; former: boolean }
  | {
      kind: 'race';
      total: number;
      /** Önde olan başta */
      members: [RaceMember, RaceMember];
      tied: boolean;
      together: boolean;
      thanks: boolean;
      former: boolean;
    };

/** İş kartında ne görüneceği (H23.1, H23.7, H23.9). `members`: evin şu anki üyeleri. */
export function choresView(chores: MonthChores, members: Household['members']): ChoresView {
  const { total } = chores;
  if (total === 0) return { kind: 'none' };
  // Üye ayrıldıysa eldeki eski yanıttan da kişi sayısı gösterilmez.
  const racing =
    chores.view === 'race' &&
    chores.members.every(({ member_id: id }) => members.some(({ member_id }) => member_id === id));
  if (!racing) return { kind: 'shared', total, former: false };
  const { members: racers, done_together: together, includes_former: former } = chores;
  const [first, second] = racers;
  // İşlerin hepsini ayrılan kişi yapmış.
  if (racers.every(({ count }) => count === 0)) return { kind: 'shared', total, former };
  return {
    kind: 'race',
    total,
    members: first.place <= second.place ? [first, second] : [second, first],
    tied: first.points === second.points,
    together,
    thanks: chores.includes_thanks,
    former,
  };
}

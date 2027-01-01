import {
  callFunction,
  toRequestFailure,
  type Failed,
  type FunctionArgs,
  type RequestFailure,
} from './call-function';
import type { LocalDate } from './local-date';
import { normalizeName } from './validation';

// Sözleşme: docs/api/hafta-fonksiyonlari.md

export type Reward = { id: string; title: string };

/** Oyunlaştırma açıkken evin içinde bulunulan haftası */
export type OpenWeek = {
  household_id: string;
  game_enabled: true;
  /** Evde bekleyen ya da açılmış ödül var. */
  has_reward: boolean;
  today: LocalDate;
  /** ISO 8601, UTC */
  day_ends_at: string;
  /** Pazartesi */
  week_start: LocalDate;
  /** Bugün dahil: pazartesi 7, pazar 1 */
  days_left: number;
  /** Evin haftalık puanı */
  points: number;
  /** null: bu hafta hedef yok */
  goal: number | null;
  reached: boolean;
  /** Gelecek haftanın planı, şu anki görevlerle 0'dan büyük */
  next_week_has_goal: boolean;
  /** Bekleyen ödül */
  reward: Reward | null;
  /** Bu hafta ödül yazılamaz ve değiştirilemez. */
  reward_locked: boolean;
  /** "Yaptık" denmemiş ödüller, eskisi önce */
  opened_rewards: Reward[];
  /** null: tekrarlı görev yok */
  health: { value: number; waiting: number } | null;
};

export type HomeWeek =
  | OpenWeek
  /** Oyunlaştırma kapalı; yalnızca ödülün olup olmadığı gelir (H32.5). */
  | { household_id: string; game_enabled: false; has_reward: boolean };

/**
 * `homeChanged`: kişi artık o evde olmayabilir; ev bilgisi yeniden okunur, metin E9'dur.
 * `rewardNotOpen`: bir iş geri alınmış, ödül yeniden bekliyor; hata yazılmaz, hafta yenilenir.
 */
export type WeekFailure =
  | 'homeChanged'
  | 'gameOff'
  | 'rewardLocked'
  | 'rewardNotOpen'
  | RequestFailure;

const failures: Record<string, WeekFailure> = {
  not_member: 'homeChanged',
  no_household: 'homeChanged',
  game_disabled: 'gameOff',
  reward_locked: 'rewardLocked',
  reward_not_open: 'rewardNotOpen',
};

async function call(name: string, args?: FunctionArgs) {
  const result = await callFunction<({ ok: true } & HomeWeek) | Failed<string>>(name, args);
  if (!result.ok) {
    return { ok: false as const, failure: failures[result.error] ?? toRequestFailure(result.error) };
  }
  const { ok: _ok, ...week } = result;
  return { ok: true as const, week: week as HomeWeek };
}

export const getHomeWeek = () => call('get_home_week');

/**
 * Dönen hafta günceldir; yinelenen istekte ödül, eşin arada yazdığı olabilir. Yineleme aynı
 * `requestId` ile, yeni kaydetme yenisiyle gönderilir (H32.9).
 */
export const setReward = (householdId: string, title: string, requestId: string) =>
  call('set_reward', {
    p_household_id: householdId,
    p_title: normalizeName(title),
    p_request_id: requestId,
  });

export const removeReward = (householdId: string, requestId: string) =>
  call('remove_reward', { p_household_id: householdId, p_request_id: requestId });

/** "Yaptık". Diğer kişi önce bastıysa da başarılıdır. */
export const finishReward = (rewardId: string) => call('finish_reward', { p_reward_id: rewardId });

/** Şeritteki kısa durum; açılmış ödül önceki haftadan da olabilir (H30.5). */
export const shortStatus = ({ reached, opened_rewards: opened }: OpenWeek) =>
  opened.length > 0 ? 'reward' : reached ? 'reached' : null;

/** Hedefin dolan kısmı, 0 ile 1 arası; hedef yoksa null */
export const goalShare = ({ points, goal }: OpenWeek) =>
  goal === null ? null : Math.min(1, points / goal);

/** Hedefsiz haftada yazılacak cümle (H29.7). Ulaşılmış haftada cümle yoktur. */
export function noGoalReason({ goal, reached, next_week_has_goal: next, health }: OpenWeek) {
  if (goal !== null || reached) return null;
  return next ? 'startsMonday' : health ? 'none' : 'needsTasks';
}

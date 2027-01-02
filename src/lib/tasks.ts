import {
  callFunction,
  toRequestFailure,
  type Failed,
  type FunctionArgs,
  type RequestFailure,
} from './call-function';
import type { LocalDate } from './local-date';
import type { Swaps } from './swaps';
import { normalizeName } from './validation';

// Sözleşme: docs/api/gorev-fonksiyonlari.md

export type Difficulty = 'easy' | 'medium' | 'hard';
export type Repeat = 'daily' | 'weekly' | 'monthly' | 'as_needed';

export type Person = {
  member_id: string | null;
  /** null: evden ayrılan kişi */
  display_name: string | null;
  is_me: boolean;
};

export type Completion = {
  id: string;
  /** ISO 8601, UTC; evin saat dilimiyle gösterilir */
  completed_at: string;
  completed_on: LocalDate;
  together: boolean;
  people: Person[];
  can_undo: boolean;
  /** Yalnızca oyunlaştırma açıkken gelir. Ekranda `gameOf` ile okunur. */
  game?: CompletionGame;
};

export type CompletionGame = {
  /** Teşekkürün puanı dahildir. 0: "gerektiğinde" görevin günlük sınırı doldu (H26.3). */
  points: number;
  /** `available`: kişi teşekkür edebilir, `sent`: etti, `received`: kişinin işine edildi */
  thanks: 'available' | 'sent' | 'received' | null;
};

/** Görevin sıradaki seferi. Takas yalnızca bunu değiştirir (docs/api/takas-fonksiyonlari.md). */
export type Turn = {
  /** "Gerektiğinde"de null */
  day: LocalDate | null;
  /** Bu seferin sorumlusu; takas yoksa görevin sorumlusuyla aynıdır. */
  assignee: Person | null;
  /** Bu sefer takasla el değiştirdi. */
  swapped: boolean;
  /** Bu seferin neden takas edilemeyeceği (H33.2); null: edilebilir */
  swap_obstacle: 'together' | 'as_needed' | 'overdue' | 'pending' | 'swapped' | null;
};

export type Task = {
  id: string;
  title: string;
  difficulty: Difficulty;
  repeat: Repeat;
  /** 1 pazartesi ... 7 pazar; yalnızca haftada birde */
  weekday: number | null;
  /** 1-31; yalnızca ayda birde */
  month_day: number | null;
  /** Kalıcı sorumlu, yalnızca görev formunda; listelerde `turnAssignee`. null: "Birlikte" */
  assignee: Person | null;
  /** Takası tanımayan eski sunucuda yoktur. */
  turn?: Turn;
  status: 'overdue' | 'due' | 'as_needed' | 'done' | 'upcoming';
  /** Bekleyen işin günü; yalnızca `overdue` ve `due` */
  due_on: LocalDate | null;
  /** Bugünden sonraki ilk gün; "gerektiğinde"de null */
  next_on: LocalDate | null;
  completed_today: Completion[];
  last_completion: Completion | null;
};

export type TaskList = {
  household_id: string;
  /** Evin saat dilimi, IANA adı */
  timezone: string;
  /** Evin oyunlaştırma ayarı */
  game_enabled: boolean;
  today: LocalDate;
  /** ISO 8601, UTC */
  day_ends_at: string;
  tasks: Task[];
  /** Takas bilgisi alınamadıysa yoktur. */
  swaps?: Swaps;
};

/** Formdan gönderilen bilgiler */
export type TaskDraft = {
  title: string;
  difficulty: Difficulty;
  repeat: Repeat;
  weekday: number;
  monthDay: number;
  /** null: "Birlikte" */
  assigneeId: string | null;
};

/**
 * `homeChanged`: kişi artık o evde olmayabilir; ev bilgisi yeniden okunur, metin E9'dur.
 * `periodChanged`: işin günü geçti; `outdated`: iş geri alınmış ya da oyunlaştırma kapanmış. İkisinde
 * de hata yazılmaz, liste yenilenir.
 */
export type TaskFailure =
  | 'taskDeleted'
  | 'memberLeft'
  | 'homeChanged'
  | 'periodChanged'
  | 'undoExpired'
  | 'thanksExpired'
  | 'outdated'
  | RequestFailure;

const failures: Record<string, TaskFailure> = {
  task_deleted: 'taskDeleted',
  member_left: 'memberLeft',
  period_changed: 'periodChanged',
  too_late: 'undoExpired',
  completion_undone: 'outdated',
  game_disabled: 'outdated',
  not_found: 'homeChanged',
  not_member: 'homeChanged',
  no_household: 'homeChanged',
};

async function call<Success extends { ok: true }>(
  name: string,
  args?: FunctionArgs,
) {
  const result = await callFunction<Success | Failed<string>>(name, args);
  if (result.ok) return result;
  return { ok: false as const, failure: failures[result.error] ?? toRequestFailure(result.error) };
}

export const getTasks = () => call<{ ok: true } & TaskList>('get_tasks');

const toArgs = (draft: TaskDraft) => ({
  p_title: normalizeName(draft.title),
  p_difficulty: draft.difficulty,
  p_repeat: draft.repeat,
  p_weekday: draft.repeat === 'weekly' ? draft.weekday : null,
  p_month_day: draft.repeat === 'monthly' ? draft.monthDay : null,
  p_assignee_member_id: draft.assigneeId,
});

/** `requestId` form başına bir kez üretilir; yinelenen istek ikinci görev oluşturmaz (H9.8). */
export const createTask = (householdId: string, draft: TaskDraft, requestId: string) =>
  call<{ ok: true; task: Task }>('create_task', {
    ...toArgs(draft),
    p_household_id: householdId,
    p_request_id: requestId,
  });

export const updateTask = (taskId: string, draft: TaskDraft) =>
  call<{ ok: true; task: Task }>('update_task', { ...toArgs(draft), p_task_id: taskId });

export const deleteTask = (taskId: string) =>
  call<{ ok: true }>('delete_task', { p_task_id: taskId });

/** Bir dokunuşun isteği. Yeniden denemede aynısı gider; ikinci kayıt oluşmaz (H11.7). */
export type CompletionAttempt = {
  /** Ekrandaki satırın günü; "gerektiğinde"de null */
  dueOn: LocalDate | null;
  together: boolean;
  requestId: string;
};

/** Diğer kişi önce tamamladıysa da başarılıdır; `task` onun kaydıyla döner (H11.5). */
export const completeTask = (taskId: string, { dueOn, together, requestId }: CompletionAttempt) =>
  call<{ ok: true; task: Task; already_completed: boolean }>('complete_task', {
    p_task_id: taskId,
    p_due_on: dueOn,
    p_together: together,
    p_request_id: requestId,
  });

/** Zaten geri alınmışsa da başarılıdır (H12.4). */
export const undoCompletion = (completionId: string) =>
  call<{ ok: true; task: Task }>('undo_completion', { p_completion_id: completionId });

/** Yinelenen istek ikinci teşekkür oluşturmaz, başarı döner (H28.2). */
export async function thankCompletion(completionId: string) {
  const result = await call<{ ok: true; task: Task }>('thank_completion', {
    p_completion_id: completionId,
  });
  if (result.ok || result.failure !== 'undoExpired') return result;
  return { ...result, failure: 'thanksExpired' as const };
}

/** Zorluğun puanı; yalnızca formda yazar. Yapılan işin puanını sunucu hesaplar. */
export const DIFFICULTY_POINTS: Record<Difficulty, number> = { easy: 5, medium: 10, hard: 20 };

/** Tamamlamanın puanı ve teşekkürü. Ayar kapandıysa eldeki eski yanıttan da gösterilmez (H32.1). */
export const gameOf = ({ game }: Completion, enabled: boolean): CompletionGame | null =>
  (enabled && game) || null;

/** Sunucudaki görev formdaki bilgilerle aynı mı? */
export function matchesDraft(task: Task, draft: TaskDraft): boolean {
  const args = toArgs(draft);
  return (
    task.title === args.p_title &&
    task.difficulty === args.p_difficulty &&
    task.repeat === args.p_repeat &&
    task.weekday === args.p_weekday &&
    task.month_day === args.p_month_day &&
    (task.assignee?.member_id ?? null) === args.p_assignee_member_id
  );
}

/** Sıradaki seferin sorumlusu. null: "Birlikte" */
export const turnAssignee = ({ turn, assignee }: Task): Person | null =>
  turn ? turn.assignee : assignee;

/** Sıradaki gün; eklemeden sonraki ilk gün de budur. "Gerektiğinde" görevde null. */
export const upcomingDay = (task: Task): LocalDate | null => task.due_on ?? task.next_on;

export const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** "Görevler" sırası: gecikenler, sıradaki güne göre öbürleri, en sonda "Gerektiğinde". */
export function sortTasks(tasks: Task[], language: string): Task[] {
  const group = (task: Task) =>
    task.status === 'overdue' ? 0 : task.repeat === 'as_needed' ? 2 : 1;
  return [...tasks].sort(
    (a, b) =>
      group(a) - group(b) ||
      compareText(upcomingDay(a) ?? '', upcomingDay(b) ?? '') ||
      a.title.localeCompare(b.title, language) ||
      compareText(a.id, b.id),
  );
}

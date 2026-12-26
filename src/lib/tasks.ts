import {
  callFunction,
  toRequestFailure,
  type Failed,
  type RequestFailure,
} from './call-function';
import type { LocalDate } from './local-date';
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
  /** null: "Birlikte" */
  assignee: Person | null;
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
  today: LocalDate;
  /** ISO 8601, UTC */
  day_ends_at: string;
  tasks: Task[];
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

/** `homeChanged`: kişi artık o evde olmayabilir; ev bilgisi yeniden okunur, metin E9'dur. */
export type TaskFailure = 'taskDeleted' | 'memberLeft' | 'homeChanged' | RequestFailure;

const failures: Record<string, TaskFailure> = {
  task_deleted: 'taskDeleted',
  member_left: 'memberLeft',
  not_found: 'homeChanged',
  not_member: 'homeChanged',
  no_household: 'homeChanged',
};

async function call<Success extends { ok: true }>(
  name: string,
  args?: Record<string, string | number | null>,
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

/** Sıradaki gün; eklemeden sonraki ilk gün de budur. "Gerektiğinde" görevde null. */
export const upcomingDay = (task: Task): LocalDate | null => task.due_on ?? task.next_on;

/** "Görevler" sırası: gecikenler, sıradaki güne göre öbürleri, en sonda "Gerektiğinde". */
export function sortTasks(tasks: Task[], language: string): Task[] {
  const group = (task: Task) =>
    task.status === 'overdue' ? 0 : task.repeat === 'as_needed' ? 2 : 1;
  const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return [...tasks].sort(
    (a, b) =>
      group(a) - group(b) ||
      compareText(upcomingDay(a) ?? '', upcomingDay(b) ?? '') ||
      a.title.localeCompare(b.title, language) ||
      compareText(a.id, b.id),
  );
}

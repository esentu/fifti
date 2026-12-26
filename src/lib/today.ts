import { compareText, type Task, type TaskList } from './tasks';

/** "Bugün"ün bölümleri, ekrandaki sırayla */
export const SECTIONS = ['overdue', 'due', 'asNeeded', 'done'] as const;
export type Section = (typeof SECTIONS)[number];

/** Hangi görevin hangi bölümde, kaçıncı sırada durduğu */
export type TodayLayout = Record<Section, string[]>;

const isPending = ({ status }: Task) => status === 'overdue' || status === 'due';

/** Gecikenler ve bugünün işleri; "Gerektiğinde" sayılmaz. */
export const countRemaining = (tasks: Task[]) => tasks.filter(isPending).length;

const homeSection = ({ status }: Task): Section | null =>
  status === 'upcoming' ? null : status === 'as_needed' ? 'asNeeded' : status;

/** Listeyi baştan dizer: gecikenlerde eski gün önce, sonra başlığa göre. */
export function arrange({ tasks }: TaskList, language: string): TodayLayout {
  const inSection = (section: Section) =>
    tasks
      .filter((task) => homeSection(task) === section)
      .sort(
        (a, b) =>
          (section === 'overdue' ? compareText(a.due_on ?? '', b.due_on ?? '') : 0) ||
          a.title.localeCompare(b.title, language) ||
          compareText(a.id, b.id),
      )
      .map(({ id }) => id);
  return {
    overdue: inSection('overdue'),
    due: inSection('due'),
    asNeeded: inSection('asNeeded'),
    done: inSection('done'),
  };
}

/**
 * Yeni listeyi ekrandaki satırları oynatmadan yerleştirir: tamamlanan iş yerinde kalır, bölümü
 * değişen ya da yeni gelen görev bölümünün sonuna eklenir, silinen kalkar.
 */
export function keepInPlace(layout: TodayLayout, { tasks }: TaskList): TodayLayout {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const stays = (id: string, section: Section) => {
    const task = byId.get(id);
    if (!task) return false;
    const home = homeSection(task);
    return home === section || (home === 'done' && section !== 'asNeeded');
  };
  const kept = (section: Section) => layout[section].filter((id) => stays(id, section));
  const next: TodayLayout = {
    overdue: kept('overdue'),
    due: kept('due'),
    asNeeded: kept('asNeeded'),
    done: kept('done'),
  };
  const placed = new Set(SECTIONS.flatMap((section) => next[section]));
  for (const task of tasks) {
    const home = homeSection(task);
    if (home && !placed.has(task.id)) next[home].push(task.id);
  }
  return next;
}

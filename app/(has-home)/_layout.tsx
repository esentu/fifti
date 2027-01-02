import { Stack } from 'expo-router';

import { HomeContext, useHomeState } from '@/hooks/use-home';
import { ExpensesContext, useExpensesState } from '@/hooks/use-expenses';
import { TasksContext, useTasksState } from '@/hooks/use-tasks';
import { useWeekState, WeekContext } from '@/hooks/use-week';
import { useColors } from '@/theme';

// Form doğrudan açılsa da altında sekmeler olur.
export const unstable_settings = { anchor: '(tabs)' };

/** Evi olan kişinin ekranları: dört sekme, alt menüsü olmayan formlar, "Evin haftası" ve "Ayın özeti" */
export default function HasHomeLayout() {
  const colors = useColors();
  const home = useHomeState();
  const tasks = useTasksState(home);
  const week = useWeekState(home, tasks);
  const expenses = useExpensesState(home, tasks.list?.today);
  return (
    <HomeContext value={home}>
      <TasksContext value={tasks}>
        <WeekContext value={week}>
          <ExpensesContext value={expenses}>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
              }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="task-form" />
              <Stack.Screen name="swap" />
              <Stack.Screen name="expense-form" />
              <Stack.Screen name="budget-form" />
              <Stack.Screen name="week" />
              <Stack.Screen name="reward-form" />
              <Stack.Screen name="month-summary" />
            </Stack>
          </ExpensesContext>
        </WeekContext>
      </TasksContext>
    </HomeContext>
  );
}

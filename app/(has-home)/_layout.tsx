import { Stack } from 'expo-router';

import { HomeContext, useHomeState } from '@/hooks/use-home';
import { ExpensesContext, useExpensesState } from '@/hooks/use-expenses';
import { TasksContext, useTasksState } from '@/hooks/use-tasks';
import { useColors } from '@/theme';

// Form doğrudan açılsa da altında sekmeler olur.
export const unstable_settings = { anchor: '(tabs)' };

/** Evi olan kişinin ekranları: dört sekme, alt menüsü olmayan formlar ve "Ayın özeti" */
export default function HasHomeLayout() {
  const colors = useColors();
  const home = useHomeState();
  const tasks = useTasksState(home);
  const expenses = useExpensesState(home, tasks.list?.today);
  return (
    <HomeContext value={home}>
      <TasksContext value={tasks}>
        <ExpensesContext value={expenses}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
            }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="task-form" />
            <Stack.Screen name="expense-form" />
            <Stack.Screen name="budget-form" />
            <Stack.Screen name="month-summary" />
          </Stack>
        </ExpensesContext>
      </TasksContext>
    </HomeContext>
  );
}

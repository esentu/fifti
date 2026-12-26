import { Stack } from 'expo-router';

import { HomeContext, useHomeState } from '@/hooks/use-home';
import { TasksContext, useTasksState } from '@/hooks/use-tasks';
import { useColors } from '@/theme';

// Görev formu doğrudan açılsa da altında sekmeler olur.
export const unstable_settings = { anchor: '(tabs)' };

/** Evi olan kişinin ekranları: üç sekme ve alt menüsü olmayan görev formu */
export default function HasHomeLayout() {
  const colors = useColors();
  const home = useHomeState();
  const tasks = useTasksState(home);
  return (
    <HomeContext value={home}>
      <TasksContext value={tasks}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="task-form" />
        </Stack>
      </TasksContext>
    </HomeContext>
  );
}

import { Stack } from 'expo-router';

import { useColors } from '@/theme';

// Grup açılınca ilk ekran budur; verilmezse yönlendirici formlardan birini seçebiliyor.
export const unstable_settings = { anchor: 'home-choice' };

/** Evi olmayan kişinin ekranları */
export default function NoHomeLayout() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="home-choice" />
      <Stack.Screen name="home-create" />
      <Stack.Screen name="home-join" />
      <Stack.Screen name="no-home-settings" />
    </Stack>
  );
}

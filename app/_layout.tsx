import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { SessionProvider, useSession } from '@/session/session-provider';
import { useColors } from '@/theme';

export default function RootLayout() {
  return (
    <SessionProvider>
      <StatusBar style="auto" />
      <RootStack />
    </SessionProvider>
  );
}

/** Koşulu bozulan ekran geçmişten de silinir; çıkıştan sonra geri dönülemez (H3.2). */
function RootStack() {
  const { state } = useSession();
  const colors = useColors();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Protected guard={state.status === 'opening'}>
        <Stack.Screen name="index" options={{ animation: 'none' }} />
      </Stack.Protected>
      <Stack.Protected guard={state.status === 'signedOut'}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={state.status === 'signedIn' && state.household === null}>
        <Stack.Screen name="home-choice" />
        <Stack.Screen name="home-create" />
        <Stack.Screen name="home-join" />
      </Stack.Protected>
      <Stack.Protected guard={state.status === 'signedIn' && state.household !== null}>
        <Stack.Screen name="home" />
      </Stack.Protected>
    </Stack>
  );
}

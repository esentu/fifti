import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { SessionProvider, useSession } from '@/session/session-provider';
import { useAppearance, useColors } from '@/theme';

export default function RootLayout() {
  const appearance = useAppearance();
  return (
    <SessionProvider>
      <StatusBar style={appearance === 'dark' ? 'light' : 'dark'} />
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
        <Stack.Screen name="(no-home)" />
      </Stack.Protected>
      <Stack.Protected guard={state.status === 'signedIn' && state.household !== null}>
        <Stack.Screen name="(has-home)" />
        <Stack.Screen name="settings" />
      </Stack.Protected>
    </Stack>
  );
}

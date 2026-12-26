import { Stack } from 'expo-router';

import { EmailDraftProvider } from '@/session/email-draft';
import { useColors } from '@/theme';

export const unstable_settings = { initialRouteName: 'sign-in' };

export default function AuthLayout() {
  const colors = useColors();
  return (
    <EmailDraftProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
      </Stack>
    </EmailDraftProvider>
  );
}

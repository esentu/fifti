import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/components/tab-bar';
import { useTranslation } from '@/i18n';
import { useColors } from '@/theme';

// Açılış, giriş, ev kurma ve katılma hep "Bugün"e götürür (H8.1).
export const unstable_settings = { anchor: 'today' };

/** Evi olan kişinin dört ana ekranı (docs/design/alt-menu.md) */
export default function TabsLayout() {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <Tabs
      // Android geri tuşu öbür sekmelerden "Bugün"e döner.
      backBehavior="initialRoute"
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen name="today" options={{ title: t('tab.today') }} />
      <Tabs.Screen name="tasks" options={{ title: t('tab.tasks') }} />
      <Tabs.Screen name="expenses" options={{ title: t('tab.expenses') }} />
      <Tabs.Screen name="home" options={{ title: t('tab.home') }} />
    </Tabs>
  );
}

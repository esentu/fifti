import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/components/tab-bar';
import { useTranslation } from '@/i18n';
import { useColors } from '@/theme';

// Açılış, giriş, ev kurma ve katılma hep "Bugün"e götürür (H8.1).
export const unstable_settings = { anchor: 'today' };

/** Evi olan kişinin üç ana ekranı (docs/design/alt-menu.md) */
export default function TabsLayout() {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <Tabs
      // Android geri tuşu "Görevler" ve "Ev"den "Bugün"e döner.
      backBehavior="firstRoute"
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen name="today" options={{ title: t('tab.today') }} />
      <Tabs.Screen name="tasks" options={{ title: t('tab.tasks') }} />
      {/* Baştan kurulur: ev bilgisini yenileyen `useHome` öbür sekmelerdeyken de çalışır. */}
      <Tabs.Screen name="home" options={{ title: t('tab.home'), lazy: false }} />
    </Tabs>
  );
}

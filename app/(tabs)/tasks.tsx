import { EmptyCard } from '@/components/empty-card';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { useTranslation } from '@/i18n';

/** Görevler (docs/design/gorevler.md) */
export default function TasksScreen() {
  const { t } = useTranslation();
  return (
    <Screen>
      <ScreenTitle>{t('tab.tasks')}</ScreenTitle>
      <EmptyCard title={t('today.empty.title')} body={t('tasks.empty.body')} />
    </Screen>
  );
}

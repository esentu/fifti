import { StyleSheet, View } from 'react-native';

import type { RowState } from '@/hooks/use-task-actions';
import { useTranslation } from '@/i18n';

import { AppText } from './app-text';
import { Button } from './button';

/** Başarısız isteğin satır içindeki hatası. Süresi dolan geri alma yeniden denenemez (E13). */
export function RowError({ state, onRetry }: { state?: RowState; onRetry: () => void }) {
  const { t } = useTranslation();
  if (state?.status !== 'failed') return null;
  return (
    <View style={styles.error}>
      <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
        {t(`error.${state.failure}`)}
      </AppText>
      {state.failure !== 'undoExpired' && (
        <Button kind="text" label={t('common.retry')} onPress={onRetry} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ error: { alignItems: 'flex-start' } });

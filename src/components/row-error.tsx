import { StyleSheet, View } from 'react-native';

import { failureText, type RowState } from '@/hooks/use-task-actions';
import { useTranslation } from '@/i18n';

import { AppText } from './app-text';
import { Button } from './button';

/** Başarısız isteğin satır içindeki hatası. Süresi dolan geri alma (E13) ve teşekkür yeniden denenemez. */
export function RowError({ state, onRetry }: { state?: RowState; onRetry: () => void }) {
  const { t } = useTranslation();
  if (state?.status !== 'failed') return null;
  return (
    <View style={styles.error}>
      <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
        {t(failureText(state.failure))}
      </AppText>
      {state.failure !== 'undoExpired' && state.failure !== 'thanksExpired' && (
        <Button kind="text" label={t('common.retry')} onPress={onRetry} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ error: { alignItems: 'flex-start' } });

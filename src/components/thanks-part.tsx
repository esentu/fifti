import { useEffect, useRef, type ComponentRef, type RefObject } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import type { RowState } from '@/hooks/use-task-actions';
import { useTranslation } from '@/i18n';
import type { CompletionGame } from '@/lib/tasks';
import { size } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { RowError } from './row-error';

type ThanksPartProps = {
  /** Ekran okuyucu hangi iş için teşekkür edileceğini söyler. */
  title: string;
  thanks: CompletionGame['thanks'];
  state?: RowState;
  onThank: () => void;
  /** Teşekkür edilince düğme kalkar; ekran okuyucu odağı satırın bu yazısında kalır. */
  row: RefObject<ComponentRef<typeof View> | null>;
};

/** Satırdaki teşekkür düğmesi ve aynı yerde sonucu (docs/design/bugun.md, "Puan ve teşekkür") */
export function ThanksPart({ title, thanks, state, onThank, row }: ThanksPartProps) {
  const { t } = useTranslation();
  const sending = useRef(false);
  const busy = state?.status === 'busy';
  const sent = thanks === 'sent';
  useEffect(() => {
    if (busy) sending.current = true;
    else if (sending.current) {
      sending.current = false;
      if (sent && row.current) AccessibilityInfo.sendAccessibilityEvent(row.current, 'focus');
    }
  }, [busy, sent, row]);

  if (sent) {
    return (
      <View style={styles.place}>
        <AppText variant="caption" color="textMuted">
          {t('thanks.sent')}
        </AppText>
      </View>
    );
  }
  if (state?.status === 'failed' && (thanks || state.failure === 'thanksExpired')) {
    return <RowError state={state} onRetry={onThank} />;
  }
  if (thanks !== 'available') return null;
  return (
    <View style={styles.place}>
      <Button
        kind="text"
        alignLeft
        label={t('thanks.action')}
        spokenLabel={t('thanks.actionLabel', { task: title })}
        busyLabel={busy ? t('thanks.sending') : undefined}
        onPress={onThank}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Düğme, gösterge ve "Teşekkür ettin" aynı yeri kaplar.
  place: { minHeight: size.touchTarget, alignItems: 'flex-start', justifyContent: 'center' },
});

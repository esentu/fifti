import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/i18n';
import type { RequestFailure } from '@/lib/call-function';
import { spacing } from '@/theme';

import { Button } from './button';
import { MessageBox } from './message-box';
import { useRevealMessage } from './use-reveal-message';

type DeleteSectionProps = {
  label: string;
  /** Silinirken; ekran okuyucu bunu okur. */
  busyLabel?: string;
  disabled: boolean;
  failure: RequestFailure | null;
  onPress: () => void;
};

/** Düzenleme formunun sonundaki silme düğmesi. Hata çıkınca düğmesiyle birlikte görünür yere kayar. */
export function DeleteSection({ label, busyLabel, disabled, failure, onPress }: DeleteSectionProps) {
  const { t } = useTranslation();
  const container = useRevealMessage(failure);
  return (
    <View ref={container} collapsable={false} style={styles.section}>
      {failure && <MessageBox message={t(`error.${failure}`)} />}
      <Button
        kind="danger"
        label={label}
        busyLabel={busyLabel}
        disabled={disabled}
        onPress={onPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Ekranın kendi boşluğuyla birlikte son alandan xl uzakta
  section: { marginTop: spacing.xl - spacing.lg, gap: spacing.md },
});

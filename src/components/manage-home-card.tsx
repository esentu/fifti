import { Alert, StyleSheet, View } from 'react-native';

import type { HomeBusy, HomeMessage } from '@/hooks/use-home';
import { useTranslation } from '@/i18n';
import type { Household } from '@/lib/household';
import { size, spacing, useColors } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { Card } from './card';
import { MessageBox } from './message-box';
import { useRevealMessage } from './use-reveal-message';

type ManageHomeCardProps = {
  household: Household;
  /** Süren istek; bitene kadar öbür işlem de kapalıdır. */
  busy: HomeBusy | null;
  /** Evde bekleyen ya da açılmış ödül var mı; biri ayrılınca silinir (H32.5). null: bilinmiyor */
  hasReward: boolean | null;
  /** Bilinmiyorsa onaydan önce çağrılır; null dönerse onay açılmaz. */
  onCheckReward: () => Promise<boolean | null>;
  leaveMessage: HomeMessage | null;
  deleteMessage: HomeMessage | null;
  onLeave: () => void;
  onDelete: () => void;
};

/** Evi yönet: kullanılamayan işlem kaybolmaz, kapanır ve nedenini yazar (H13.2). */
export function ManageHomeCard({
  household,
  busy,
  hasReward,
  onCheckReward,
  leaveMessage,
  deleteMessage,
  onLeave,
  onDelete,
}: ManageHomeCardProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const other = household.members.find(({ is_me }) => !is_me);

  const confirmLeave = async () => {
    const rewardLost = hasReward ?? (await onCheckReward());
    if (rewardLost === null) return;
    Alert.alert(
      t('homeLeave.confirmTitle'),
      [
        t('homeLeave.confirmBody', { name: other?.display_name ?? '' }),
        rewardLost && t('homeLeave.confirmReward'),
      ]
        .filter(Boolean)
        .join(' '),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('homeLeave.action'), style: 'destructive', onPress: onLeave },
      ],
    );
  };
  const confirmDelete = () =>
    Alert.alert(
      t('homeDelete.confirmTitle'),
      t('homeDelete.confirmBody', { home: household.name }),
      [
        { text: t('homeDelete.cancel'), style: 'cancel' },
        { text: t('homeDelete.confirm'), style: 'destructive', onPress: onDelete },
      ],
    );

  return (
    <Card title={t('home.manage')}>
      <Action
        label={t('homeLeave.action')}
        note={t(other ? 'homeLeave.hint' : 'homeLeave.closed')}
        message={leaveMessage}
        busyLabel={
          busy === 'leave'
            ? t('homeLeave.leaving')
            : busy === 'check'
              ? t('common.loading')
              : undefined
        }
        disabled={!other || busy !== null}
        onPress={() => void confirmLeave()}
      />
      <View style={[styles.divider, { backgroundColor: colors.divider }]} />
      <Action
        label={t('homeDelete.action')}
        note={t(other ? 'homeDelete.closed' : 'homeDelete.hint')}
        message={deleteMessage}
        busyLabel={busy === 'delete' ? t('homeDelete.deleting') : undefined}
        disabled={!!other || busy !== null}
        onPress={confirmDelete}
      />
    </Card>
  );
}

type ActionProps = {
  label: string;
  /** Ne olacağı; işlem kapalıysa nedeni. Ekran okuyucuda düğmenin hemen ardından okunur. */
  note: string;
  message: HomeMessage | null;
  busyLabel?: string;
  disabled: boolean;
  onPress: () => void;
};

function Action({ label, note, message, busyLabel, disabled, onPress }: ActionProps) {
  const { t } = useTranslation();
  // Kişi sayısı değişince üstteki kart uzar ya da kısalır ve bu bölüm kayar; `note` da o an değişir.
  const container = useRevealMessage(message, note);

  return (
    <View ref={container} collapsable={false}>
      {message && (
        <View style={styles.message}>
          <MessageBox tone={message.tone} message={t(message.key)} />
        </View>
      )}
      <View style={styles.button}>
        <Button
          kind="danger"
          alignLeft
          label={label}
          busyLabel={busyLabel}
          disabled={disabled && !busyLabel}
          onPress={onPress}
        />
      </View>
      <AppText variant="caption" color="textMuted">
        {note}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  message: { marginBottom: spacing.md },
  button: { alignItems: 'flex-start' },
  divider: { height: size.outline },
});

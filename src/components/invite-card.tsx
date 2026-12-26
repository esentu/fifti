import { Share, StyleSheet } from 'react-native';

import { useTranslation, type TranslationKey } from '@/i18n';
import type { Invite } from '@/lib/household';

import { AppText } from './app-text';
import { Button } from './button';
import { Card } from './card';
import { MessageBox } from './message-box';

type InviteCardProps = {
  invite: Invite;
  message: { key: TranslationKey; tone: 'error' | 'info' } | null;
  /** Son istek yanıtsız kaldı; ekrandaki kod artık geçersiz olabilir. */
  uncertain: boolean;
  renewing: boolean;
  /** Başka bir istek sürüyor. */
  locked: boolean;
  onRenew: () => void;
};

export function InviteCard({
  invite,
  message,
  uncertain,
  renewing,
  locked,
  onRenew,
}: InviteCardProps) {
  const { t, formatDate } = useTranslation();
  // Sürenin dolduğuna sunucu karar verir. Kullanılmış kod da süresi dolmuş gibi gösterilir.
  const active = invite.status === 'active';
  const usable = active && !uncertain;
  const date = formatDate(invite.expires_at);

  const share = () => {
    // Menü kapatılırsa ya da açılamazsa mesaj gösterilmez.
    Share.share({ message: t('home.invite.shareMessage', { code: invite.code, date }) }).catch(
      () => {},
    );
  };

  return (
    <Card title={t('home.invite.title')}>
      {active ? (
        <AppText>{t('home.invite.help')}</AppText>
      ) : (
        <AppText variant="label" color="danger" style={styles.centered}>
          {t('home.invite.expired')}
        </AppText>
      )}
      <AppText
        variant="code"
        color={usable ? 'text' : 'textMuted'}
        selectable={usable}
        maxFontSizeMultiplier={1.3}
        accessibilityLabel={t('home.invite.codeLabel', { code: [...invite.code].join(' ') })}
        style={styles.centered}>
        {invite.code}
      </AppText>
      {active ? (
        <AppText color="textMuted" style={styles.centered}>
          {t('home.invite.validUntil', { date })}
        </AppText>
      ) : (
        <AppText>{t('home.invite.expiredHelp')}</AppText>
      )}
      {message && <MessageBox tone={message.tone} message={t(message.key)} />}
      {active && (
        <Button
          label={t('home.invite.share')}
          disabled={!usable || renewing || locked}
          onPress={share}
        />
      )}
      <Button
        kind={active ? 'secondary' : 'primary'}
        label={t('home.invite.renew')}
        busyLabel={renewing ? t('home.invite.renewing') : undefined}
        disabled={locked}
        onPress={onRenew}
      />
      {active && (
        <AppText variant="caption" color="textMuted">
          {t('home.invite.renewHint')}
        </AppText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({ centered: { textAlign: 'center' } });

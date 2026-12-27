import { Share, StyleSheet, View } from 'react-native';

import { useTranslation, type TranslationKey } from '@/i18n';
import type { Invite } from '@/lib/household';

import { AppText } from './app-text';
import { Button } from './button';
import { Card } from './card';
import { MessageBox } from './message-box';
import { useRevealMessage } from './use-reveal-message';

type InviteCardProps = {
  /** Ev iki kişiyse yoktur. */
  invite: Invite | null;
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
  // Kod yenilenirken ikinci kişi katıldıysa (E11) kart kısalır, mesaj yerinde durur.
  const container = useRevealMessage(message, !invite);
  // Sürenin dolduğuna sunucu karar verir. Kullanılmış kod da süresi dolmuş gibi gösterilir.
  const active = invite?.status === 'active';
  const usable = active && !uncertain;

  return (
    <Card title={t('home.invite.title')}>
      {invite ? (
        <InviteCode invite={invite} usable={usable} />
      ) : (
        <AppText color="textMuted">{t('home.invite.full')}</AppText>
      )}
      {message && (
        <View ref={container} collapsable={false}>
          <MessageBox tone={message.tone} message={t(message.key)} />
        </View>
      )}
      {invite && active && (
        <Button
          label={t('home.invite.share')}
          disabled={!usable || renewing || locked}
          onPress={() => {
            const date = formatDate(invite.expires_at);
            // Menü kapatılırsa ya da açılamazsa mesaj gösterilmez.
            Share.share({
              message: t('home.invite.shareMessage', { code: invite.code, date }),
            }).catch(() => {});
          }}
        />
      )}
      {invite && (
        <Button
          kind={active ? 'secondary' : 'primary'}
          label={t('home.invite.renew')}
          busyLabel={renewing ? t('home.invite.renewing') : undefined}
          disabled={locked}
          onPress={onRenew}
        />
      )}
      {active && (
        <AppText variant="caption" color="textMuted">
          {t('home.invite.renewHint')}
        </AppText>
      )}
    </Card>
  );
}

function InviteCode({ invite, usable }: { invite: Invite; usable: boolean }) {
  const { t, formatDate } = useTranslation();
  const active = invite.status === 'active';
  return (
    <>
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
          {t('home.invite.validUntil', { date: formatDate(invite.expires_at) })}
        </AppText>
      ) : (
        <AppText>{t('home.invite.expiredHelp')}</AppText>
      )}
    </>
  );
}

const styles = StyleSheet.create({ centered: { textAlign: 'center' } });

import { Alert, RefreshControl, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { InviteCard } from '@/components/invite-card';
import { Logo } from '@/components/logo';
import { MemberList } from '@/components/member-list';
import { MessageBox } from '@/components/message-box';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { TopBar } from '@/components/top-bar';
import { useHome, type HomeMessage } from '@/hooks/use-home';
import { useTranslation, type TranslationKey } from '@/i18n';
import type { HouseholdType } from '@/lib/household';
import { useSession } from '@/session/session-provider';
import { spacing, useColors } from '@/theme';

const typeKeys: Record<HouseholdType, TranslationKey> = {
  couple: 'home.type.couple',
  family: 'home.type.family',
  roommates: 'home.type.housemates',
};

/** Ev ekranı (docs/design/ev-ekrani.md) */
export default function HomeScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const { signOut } = useSession();
  const home = useHome();
  const { household, message, busy } = home;

  // Ev silinince ya da çıkış yapılınca ekran kapanana kadar bir an boş kalır.
  if (!household) return null;

  const { invite } = household;
  const messageAt = (place: HomeMessage['place']) => (message?.place === place ? message : null);
  const topMessage = messageAt('top');
  const deleteMessage = messageAt('delete');

  const confirmDelete = () =>
    Alert.alert(
      t('homeDelete.confirmTitle'),
      t('homeDelete.confirmBody', { home: household.name }),
      [
        { text: t('homeDelete.cancel'), style: 'cancel' },
        {
          text: t('homeDelete.confirm'),
          style: 'destructive',
          onPress: () => void home.remove(household),
        },
      ],
    );

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={home.pulling}
          onRefresh={home.refresh}
          tintColor={colors.link}
          colors={[colors.link]}
          progressBackgroundColor={colors.surface}
        />
      }>
      <TopBar
        left={<Logo size={32} />}
        right={<Button kind="text" label={t('common.signOut')} onPress={signOut} />}
      />
      {topMessage && (
        <MessageBox
          tone={topMessage.tone}
          message={t(topMessage.key)}
          action={
            topMessage.retry ? { label: t('common.retry'), onPress: home.refresh } : undefined
          }
        />
      )}
      <View style={styles.identity}>
        <Logo size={72} waiting={household.members.length === 1} />
        <ScreenTitle centered>{household.name}</ScreenTitle>
        <AppText color="textMuted">{t(typeKeys[household.type])}</AppText>
      </View>
      <View style={styles.cards}>
        <Card title={t('home.members')}>
          <MemberList members={household.members} />
          {!invite && <MessageBox tone="info" message={t('home.complete')} />}
        </Card>
        {invite && (
          <InviteCard
            invite={invite}
            message={messageAt('invite')}
            uncertain={home.uncertain}
            renewing={busy === 'renew'}
            locked={busy === 'delete'}
            onRenew={() => void home.renew(household)}
          />
        )}
      </View>
      {invite && (
        <View style={styles.delete}>
          {deleteMessage && (
            <MessageBox tone={deleteMessage.tone} message={t(deleteMessage.key)} />
          )}
          <Button
            kind="danger"
            label={t('homeDelete.action')}
            busyLabel={busy === 'delete' ? t('homeDelete.deleting') : undefined}
            disabled={busy === 'renew'}
            onPress={confirmDelete}
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { alignItems: 'center', gap: spacing.sm },
  cards: { gap: spacing.md },
  // Ekranın kendi boşluğuyla birlikte davet kartından xl uzakta
  delete: { marginTop: spacing.xl - spacing.lg, gap: spacing.md },
});

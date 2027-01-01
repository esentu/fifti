import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { HomeRefreshControl, HomeTopMessage } from '@/components/home-refresh';
import { InviteCard } from '@/components/invite-card';
import { Logo } from '@/components/logo';
import { ManageHomeCard } from '@/components/manage-home-card';
import { MemberList } from '@/components/member-list';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { TopBar } from '@/components/top-bar';
import { useHomeTab, type HomeMessage } from '@/hooks/use-home';
import { useWeek } from '@/hooks/use-week';
import { useTranslation, type TranslationKey } from '@/i18n';
import type { HouseholdType } from '@/lib/household';
import { useSession } from '@/session/session-provider';
import { spacing } from '@/theme';

const typeKeys: Record<HouseholdType, TranslationKey> = {
  couple: 'home.type.couple',
  family: 'home.type.family',
  roommates: 'home.type.housemates',
};

/** Ev ekranı (docs/design/ev-ekrani.md) */
export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { signOut } = useSession();
  const home = useHomeTab();
  const { household, message, busy } = home;
  // Ayrılma onayı ödülün silineceğini güncel bilgiyle söyler.
  const { hasReward, refreshQuietly: refreshWeek } = useWeek();
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      refreshWeek.current();
      return () => {
        focused.current = false;
      };
    }, [refreshWeek]),
  );

  // Ev silinince ya da çıkış yapılınca ekran kapanana kadar bir an boş kalır.
  if (!household) return null;

  const messageAt = (place: HomeMessage['place']) => (message?.place === place ? message : null);

  return (
    <Screen refreshControl={<HomeRefreshControl home={home} />}>
      <TopBar
        left={
          <Button
            kind="text"
            label={t('settings.title')}
            onPress={() => router.navigate('/settings')}
          />
        }
        right={<Button kind="text" label={t('common.signOut')} onPress={signOut} />}
      />
      <HomeTopMessage home={home} />
      <View style={styles.identity}>
        <Logo size={72} waiting={household.members.length === 1} />
        <ScreenTitle centered>{household.name}</ScreenTitle>
        <AppText color="textMuted">{t(typeKeys[household.type])}</AppText>
      </View>
      <View style={styles.cards}>
        <Card title={t('home.members')}>
          <MemberList members={household.members} />
        </Card>
        <InviteCard
          invite={household.invite}
          message={messageAt('invite')}
          uncertain={home.uncertain}
          renewing={busy === 'renew'}
          locked={busy !== null && busy !== 'renew'}
          onRenew={() => void home.renew(household)}
        />
        <ManageHomeCard
          household={household}
          busy={busy}
          hasReward={hasReward}
          onCheckReward={async () => {
            const found = await home.checkReward(household);
            // Kişi bu sırada başka sekmeye geçtiyse onay orada açılmaz.
            return focused.current ? found : null;
          }}
          leaveMessage={messageAt('leave')}
          deleteMessage={messageAt('delete')}
          onLeave={() => void home.leave(household)}
          onDelete={() => void home.remove(household)}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { alignItems: 'center', gap: spacing.sm },
  cards: { gap: spacing.md },
});

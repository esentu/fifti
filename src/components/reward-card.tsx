import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Alert, StyleSheet, View, type Text } from 'react-native';

import { useHome } from '@/hooks/use-home';
import { useTasks } from '@/hooks/use-tasks';
import { useWeek } from '@/hooks/use-week';
import { useTranslation } from '@/i18n';
import { spokenParts } from '@/i18n/use-week-texts';
import type { RequestFailure } from '@/lib/call-function';
import { finishReward, type OpenWeek, type Reward } from '@/lib/week';
import { radius, spacing, useColors } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { Card } from './card';
import { MessageBox } from './message-box';

type RewardCardProps = {
  homeId: string;
  week: OpenWeek;
  alone: boolean;
  /** Ödül formunu açar. */
  onEdit: () => void;
};

/** Haftanın ödülü (docs/design/evin-haftasi.md, "Ödül kartı") */
export function RewardCard({ homeId, week, alone, onEdit }: RewardCardProps) {
  const { t } = useTranslation();
  const title = useRef<ComponentRef<typeof Text>>(null);
  const { finish, finishing, failed } = useFinishReward(homeId, week);

  // "Yaptık" denince kutu kalkar; ekran okuyucu odağı kartın başlığına gelir.
  const pressed = useRef<string | null>(null);
  useEffect(() => {
    if (!pressed.current || week.opened_rewards.some(({ id }) => id === pressed.current)) return;
    pressed.current = null;
    if (title.current) AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus');
  }, [week]);

  const done = t(alone ? 'reward.doneSingle' : 'reward.done');
  const confirm = (reward: Reward) =>
    Alert.alert(t('reward.confirmTitle'), t('reward.confirmBody', { reward: reward.title }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: done,
        onPress: () => {
          pressed.current = reward.id;
          void finish(reward);
        },
      },
    ]);

  return (
    <Card title={t('reward.title')} titleRef={title}>
      {week.opened_rewards.map((reward) => (
        <OpenedReward
          key={reward.id}
          reward={reward}
          title={t(alone ? 'reward.openedSingle' : 'reward.opened')}
          action={done}
          busy={finishing === reward.id}
          disabled={finishing !== null}
          error={failed?.id === reward.id ? failed.error : null}
          onDone={() => confirm(reward)}
        />
      ))}
      {week.reward_locked ? (
        <AppText variant="caption" color="textMuted">
          {t('reward.nextWeek')}
        </AppText>
      ) : week.reward ? (
        <>
          <View
            accessible
            accessibilityLabel={spokenParts([week.reward.title, t('reward.waiting')])}>
            <AppText variant="heading">{week.reward.title}</AppText>
            <AppText variant="caption" color="textMuted">
              {t('reward.waiting')}
            </AppText>
          </View>
          <Button kind="secondary" label={t('reward.change')} onPress={onEdit} />
        </>
      ) : (
        <>
          <AppText color="textMuted">{t(alone ? 'reward.promptSingle' : 'reward.prompt')}</AppText>
          <Button kind="secondary" label={t('reward.add')} onPress={onEdit} />
        </>
      )}
    </Card>
  );
}

type OpenedRewardProps = {
  reward: Reward;
  title: string;
  action: string;
  busy: boolean;
  disabled: boolean;
  error: RequestFailure | null;
  onDone: () => void;
};

/** Açılmış, "Yaptık" denmemiş ödül; önceki haftadan da olabilir (H30.5). */
function OpenedReward({ reward, title, action, busy, disabled, error, onDone }: OpenedRewardProps) {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <View style={[styles.opened, { backgroundColor: colors.highlightSurface }]}>
      <View accessible accessibilityLabel={`${title}, ${reward.title}`}>
        <AppText variant="caption" besideWidth={BOX_PADDING}>
          {title}
        </AppText>
        <AppText variant="heading" besideWidth={BOX_PADDING}>
          {reward.title}
        </AppText>
      </View>
      {error && <MessageBox message={t(`error.${error}`)} />}
      <Button
        kind="secondary"
        label={action}
        spokenLabel={t('reward.doneLabel', { action, reward: reward.title })}
        busyLabel={busy ? t('reward.doing') : undefined}
        disabled={disabled && !busy}
        onPress={onDone}
      />
    </View>
  );
}

/** "Yaptık" isteği; aynı anda tek ödül. Diğer kişi önce bastıysa da başarılıdır. */
function useFinishReward(homeId: string, { opened_rewards: opened }: OpenWeek) {
  const home = useHome();
  const tasks = useTasks();
  const week = useWeek();
  const [finishing, setFinishing] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ id: string; error: RequestFailure } | null>(null);
  // İş geri alınıp ödül yeniden beklemeye geçtiyse hatası kalkar; ödül yine açılınca geri gelmez.
  if (failed && !opened.some(({ id }) => id === failed.id)) setFailed(null);
  // Durum bir sonraki çizimde değişir; hızlı ikinci dokunuşu bu engeller.
  const running = useRef(false);

  const finish = async ({ id }: Reward) => {
    if (running.current) return;
    running.current = true;
    setFinishing(id);
    setFailed(null);
    const result = await finishReward(id);
    running.current = false;
    setFinishing(null);
    if (result.ok) return week.apply(homeId, result.week);
    switch (result.failure) {
      case 'gameOff':
        return tasks.turnGameOff(homeId);
      // Bir iş geri alınmış, ödül yeniden bekliyor: hata yazılmaz, hafta yenilenir (H30.4).
      case 'rewardNotOpen':
        return week.refreshQuietly.current();
      case 'homeChanged':
        home.refreshQuietly.current();
    }
    setFailed({ id, error: result.failure === 'offline' ? 'offline' : 'unexpected' });
  };
  return { finish, finishing, failed };
}

/** Kutunun iç boşluğu; yazıya kartın içinden bu kadar az yer kalır. */
const BOX_PADDING = 2 * spacing.md;

const styles = StyleSheet.create({
  opened: { padding: spacing.md, gap: spacing.md, borderRadius: radius.md },
});

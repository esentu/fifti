import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { announceResult } from '@/components/announce';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { MessageBox } from '@/components/message-box';
import { OptionGrid } from '@/components/option-grid';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { TextField } from '@/components/text-field';
import { TopBar } from '@/components/top-bar';
import { useForm } from '@/hooks/use-form';
import { useFormExit } from '@/hooks/use-form-exit';
import { useHome } from '@/hooks/use-home';
import { useTasks } from '@/hooks/use-tasks';
import { useCloseWhenGameOff, useWeek } from '@/hooks/use-week';
import { useTranslation } from '@/i18n';
import type { RequestFailure } from '@/lib/call-function';
import { createRewardSaver } from '@/lib/reward-saver';
import { normalizeName, validateReward } from '@/lib/validation';
import type { HomeWeek } from '@/lib/week';
import { spacing } from '@/theme';

/** Haftanın ödülü (docs/design/evin-haftasi.md, "Ödül formu") */
export default function RewardFormScreen() {
  const { household } = useHome();
  const { week } = useWeek();
  // Form açıldığı andaki ödülle çalışır; eşin bu sırada yazdığı, yazılanı değiştirmez.
  const [opened] = useState(() => ({ homeId: household?.id, week }));

  if (!opened.homeId || !opened.week) return <Redirect href="/today" />;
  if (opened.week.reward_locked) return <Redirect href="/week" />;
  return <RewardForm homeId={opened.homeId} reward={opened.week.reward?.title ?? null} />;
}

const IDEAS = ['movie', 'breakfast', 'walk', 'games'] as const;

type RewardFormProps = {
  homeId: string;
  /** Form açılırkenki ödül; null: ödül yok */
  reward: string | null;
};

function RewardForm({ homeId, reward }: RewardFormProps) {
  const { t } = useTranslation();
  const home = useHome();
  const tasks = useTasks();
  const week = useWeek();
  const form = useForm<RequestFailure>();
  const { open, close } = useFormExit(homeId, '/week');
  useCloseWhenGameOff(homeId);
  const [title, setTitle] = useState(reward ?? '');
  const [removing, setRemoving] = useState(false);
  const [save] = useState(() => createRewardSaver(homeId, reward));
  const alone = home.household?.members.length === 1;

  const change = (text: string) => {
    setTitle(text);
    form.clearError('reward');
  };

  const closeLocked = () => {
    if (!open.current) return;
    week.tell(homeId, { kind: 'locked' });
    close();
  };
  // Bu sırada hedefe ulaşıldı: yazılan kaydedilmez. Süren isteğin sonucunu sunucu söyler.
  const locked = !!week.week?.reward_locked && !form.busy;
  useEffect(() => {
    if (locked) closeLocked();
  });

  /** İstenene değil sunucudaki ödüle göre: yinelenen istekte eşin yazdığı kalır (H32.9). */
  const noticeOf = (fresh: HomeWeek, wanted: string | null) => {
    if (!fresh.game_enabled) return undefined;
    // Yazılan ödül, yanıtı beklenirken açılmış da olabilir.
    const kept = fresh.reward || (wanted !== null && fresh.reward_locked);
    return { kind: kept ? ('saved' as const) : ('removed' as const) };
  };

  /** null ödülü kaldırır. */
  const send = async (wanted: string | null) => {
    setRemoving(wanted === null);
    const result = await save(wanted);
    if (result === 'unchanged') {
      close();
      return null;
    }
    if (result.ok) {
      week.apply(homeId, result.week, open.current ? noticeOf(result.week, wanted) : undefined);
      close();
      return null;
    }
    switch (result.failure) {
      case 'rewardLocked':
        closeLocked();
        return null;
      case 'gameOff':
        tasks.turnGameOff(homeId);
        return null;
      case 'homeChanged':
        home.refreshQuietly.current();
    }
    if (!open.current) {
      // İstek kaydedilmiş olabilir; kişi "Evin haftası"na döndü bile.
      week.refreshQuietly.current();
      return null;
    }
    return result.failure === 'offline' ? 'offline' : 'unexpected';
  };

  const submit = () => {
    Keyboard.dismiss();
    return form.submit({ reward: validateReward(title) }, () => send(normalizeName(title)));
  };
  const remove = () => {
    Keyboard.dismiss();
    return form.submit({}, () => send(null));
  };

  const ideas = IDEAS.map((idea) => t(`reward.idea.${idea}`));
  return (
    <Screen
      footer={
        <>
          {form.failure && <MessageBox message={t(`error.${form.failure}`)} />}
          <Button
            label={t('reward.save')}
            busyLabel={form.busy && !removing ? t('reward.saving') : undefined}
            disabled={form.busy && removing}
            onPress={submit}
          />
        </>
      }>
      <TopBar left={<Button kind="text" label={t('common.cancel')} onPress={close} />} />
      <View style={styles.title}>
        <ScreenTitle>{t('reward.title')}</ScreenTitle>
        <AppText color="textMuted">
          {t(alone ? 'reward.subtitleSingle' : 'reward.subtitle')}
        </AppText>
      </View>
      {/* Klavye kendiliğinden açılmaz; öneriler görünür kalır. */}
      <TextField
        {...form.field('reward')}
        label={t('field.reward.label')}
        hint={t('field.reward.hint')}
        value={title}
        onChangeText={change}
        autoCapitalize="sentences"
        autoComplete="off"
        textContentType="none"
        returnKeyType="done"
      />
      <OptionGrid
        buttons
        label={t('reward.ideas')}
        options={ideas.map((idea) => ({ value: idea, label: idea }))}
        value={normalizeName(title)}
        onChange={(idea) => {
          change(idea);
          announceResult(idea);
        }}
        columns={2}
        largeTextColumns="fit"
        disabled={form.busy}
      />
      {reward !== null && (
        <View style={styles.remove}>
          <Button
            kind="secondary"
            label={t('reward.remove')}
            busyLabel={form.busy && removing ? t('reward.removing') : undefined}
            disabled={form.busy && !removing}
            onPress={remove}
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { gap: spacing.sm },
  // Ekranın kendi boşluğuyla birlikte önerilerden xl uzakta
  remove: { marginTop: spacing.xl - spacing.lg },
});

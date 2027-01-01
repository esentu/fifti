import { StyleSheet, View } from 'react-native';

import { useGameSetting } from '@/hooks/use-game-setting';
import { useTranslation } from '@/i18n';
import { spacing } from '@/theme';

import { announceResult } from './announce';
import { AppText } from './app-text';
import { ChoiceList } from './choice-list';
import { MessageBox } from './message-box';

type GameSettingProps = {
  homeId: string;
  /** Tek üyeli evde yarışın ne zaman görüneceği yazar (H25.8). */
  alone: boolean;
};

/** Evin oyunlaştırma ayarı (docs/design/ayarlar.md). Dokununca kaydedilir. */
export function GameSetting({ homeId, alone }: GameSettingProps) {
  const { t } = useTranslation();
  const { shown, saving, error, choose, retry } = useGameSetting(homeId);
  const announceSaved = (enabled: boolean) =>
    announceResult(t(enabled ? 'settings.game.on' : 'settings.game.off'));
  return (
    <View style={styles.section}>
      <ChoiceList
        label={t('settings.game.label')}
        options={[
          { value: 'on', label: t('settings.game.on'), hint: t('settings.game.onHint') },
          { value: 'off', label: t('settings.game.off'), hint: t('settings.game.offHint') },
        ]}
        value={shown === null ? null : shown ? 'on' : 'off'}
        onChange={(value) => choose(value === 'on', announceSaved)}
        disabled={shown === null || saving}
        savingLabel={saving ? t('settings.game.saving') : undefined}
      />
      {alone && (
        <AppText variant="caption" color="textMuted">
          {t('settings.game.single')}
        </AppText>
      )}
      {error && (
        <MessageBox
          message={t(`error.${error}`)}
          action={{ label: t('common.retry'), onPress: () => retry(announceSaved) }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.sm } });

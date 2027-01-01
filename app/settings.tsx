import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { BackButton } from '@/components/back-button';
import { ChoiceList } from '@/components/choice-list';
import { GameSetting } from '@/components/game-setting';
import { NameForm } from '@/components/name-form';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { TopBar } from '@/components/top-bar';
import { setLanguage, useLanguageChoice, useTranslation } from '@/i18n';
import { useHousehold } from '@/session/use-household';
import { setAppearance, size, spacing, useAppearanceChoice, useColors } from '@/theme';

/** Fifti ayarları (docs/design/ayarlar.md). Evi olmayan kişi no-home-settings adresinden açar. */
export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useColors();
  const appearance = useAppearanceChoice();
  const language = useLanguageChoice();
  const { household } = useHousehold();

  return (
    <Screen>
      <TopBar left={<BackButton onPress={() => router.dismissTo(household ? '/home' : '/home-choice')} />} />
      <ScreenTitle>{t('settings.title')}</ScreenTitle>
      <NameForm />
      {household && (
        <>
          <View style={[styles.divider, { backgroundColor: colors.divider }]} />
          <View style={styles.heading}>
            <AppText variant="heading" accessibilityRole="header">
              {t('settings.home.title')}
            </AppText>
            <AppText color="textMuted">{t('settings.home.subtitle')}</AppText>
          </View>
          <GameSetting
            key={household.id}
            homeId={household.id}
            alone={household.members.length === 1}
          />
        </>
      )}
      <View style={[styles.divider, { backgroundColor: colors.divider }]} />
      <View style={styles.heading}>
        <AppText variant="heading" accessibilityRole="header">
          {t('settings.phone')}
        </AppText>
        <AppText color="textMuted">{t('settings.subtitle')}</AppText>
      </View>
      <ChoiceList
        label={t('settings.appearance.label')}
        options={[
          { value: 'system', label: t('settings.sameAsPhone') },
          { value: 'light', label: t('settings.appearance.light') },
          { value: 'dark', label: t('settings.appearance.dark') },
        ]}
        value={appearance}
        onChange={setAppearance}
      />
      <ChoiceList
        label={t('settings.language.label')}
        options={[
          { value: 'system', label: t('settings.sameAsPhone') },
          { value: 'tr', label: t('settings.language.tr'), language: 'tr' },
          { value: 'en', label: t('settings.language.en'), language: 'en' },
        ]}
        value={language}
        onChange={setLanguage}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.sm },
  divider: { height: size.outline },
});

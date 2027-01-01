import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { spokenParts, useWeekTexts } from '@/i18n/use-week-texts';
import type { RequestFailure } from '@/lib/call-function';
import { goalShare, noGoalReason, shortStatus, type OpenWeek } from '@/lib/week';
import { LARGE_TEXT, radius, size, spacing, useColors } from '@/theme';

import { announceResult } from './announce';
import { AppText } from './app-text';
import { ShareBar } from './share-bar';

type WeekStripProps = {
  /** null: henüz gelmedi */
  week: OpenWeek | null;
  error: RequestFailure | null;
  onPress: () => void;
};

/** Şeridin bir hâlinde yazanlar */
type Lines = {
  days?: string;
  main?: string;
  short?: string;
  /** Çubuğun dolu kısmı, 0 ile 1 arası */
  share?: number | null;
  note?: string;
  unavailable?: boolean;
  /** Hedefe ulaşıldı: sarı zeminde soluk yazı kullanılmaz. */
  reached?: boolean;
};

/** "Bugün"deki hafta şeridi (docs/design/evin-haftasi.md). Dokununca "Evin haftası" açılır. */
export function WeekStrip({ week, error, onPress }: WeekStripProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const texts = useWeekTexts();
  useAnnounceNews(week);

  const status = week && shortStatus(week);
  const reason = week && noGoalReason(week);
  const lines: Lines = week
    ? {
        days: week.goal === null ? undefined : texts.daysLeft(week.days_left),
        main: texts.progress(week),
        short: status ? t(`week.short.${status}`) : undefined,
        share: goalShare(week),
        // Tekrarlı görev yokken şerit bir şey anlatmaz; nedeni "Evin haftası"nda yazar.
        note: reason && reason !== 'needsTasks' ? t(`week.goal.${reason}`) : undefined,
        reached: week.reached,
      }
    : { unavailable: !!error };
  const spoken = week
    ? [texts.spokenProgress(week), lines.days, lines.note, lines.short]
    : [t(error ? 'week.unavailable' : 'common.loading')];

  // Şerit bütün hâllerinin en yükseği kadardır; puan gelince ya da hedefe ulaşınca işler kaymaz.
  // Haftanın puanı hedefin iki katını pek geçmez; dört haneli sayının yeri baştan ayrılır.
  const goal = {
    main: texts.progress({
      points: Math.max(100, week?.points ?? 0, 2 * (week?.goal ?? 0)),
      goal: Math.max(100, week?.goal ?? 0),
    }),
    share: 1,
  };
  const others: Lines[] = [
    { ...goal, days: texts.daysLeft(7), short: t('week.short.reached') },
    { ...goal, days: texts.daysLeft(1), short: t('week.short.reward') },
    { main: goal.main, note: t('week.goal.startsMonday'), short: t('week.short.reward') },
    { main: goal.main, note: t('week.goal.none'), short: t('week.short.reward') },
    { unavailable: true },
  ];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spokenParts([t('week.title'), ...spoken])}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: pressed
            ? colors.background
            : week?.reached
              ? colors.highlightSurface
              : colors.surface,
          borderColor: colors.outline,
        },
      ]}>
      <View style={styles.states}>
        <View style={styles.state}>
          <StripLines {...lines} />
          {!week && !error && (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.link} />
            </View>
          )}
        </View>
        {others.map((other, index) => (
          <View
            key={index}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[styles.state, styles.hidden]}>
            <StripLines {...other} />
          </View>
        ))}
      </View>
    </Pressable>
  );
}

function StripLines({ days, main, short, share, note, unavailable, reached }: Lines) {
  const { t } = useTranslation();
  const stacked = useWindowDimensions().fontScale > LARGE_TEXT;
  const line = stacked ? undefined : styles.line;
  const quiet = reached ? 'text' : 'textMuted';
  return (
    <>
      <View style={line}>
        <AppText variant="caption" color={quiet}>
          {t('week.title')}
        </AppText>
        <AppText variant="caption" color={quiet}>
          {days ? `${days}\u00a0 ›` : '›'}
        </AppText>
      </View>
      {main && (
        <View style={line}>
          <AppText variant="label">{main}</AppText>
          {short ? (
            <AppText variant="captionStrong">{short}</AppText>
          ) : (
            // Yazı büyükken kısa durumun satırı hep ayrılır; belirince çubuk yerinden oynamaz.
            stacked && (
              <AppText
                variant="captionStrong"
                accessibilityElementsHidden
                importantForAccessibility="no"
                style={styles.hidden}>
                {t('week.short.reached')}
              </AppText>
            )
          )}
        </View>
      )}
      {unavailable && <AppText>{t('week.unavailable')}</AppText>}
      {typeof share === 'number' && (
        <View style={styles.bar}>
          <ShareBar share={share} />
        </View>
      )}
      {note && (
        <AppText variant="caption" color="textMuted">
          {note}
        </AppText>
      )}
    </>
  );
}

/** Ekran açıkken hedefe ulaşılınca ya da ödül açılınca kısa durum bir kez okunur. */
function useAnnounceNews(week: OpenWeek | null) {
  const { t } = useTranslation();
  const focused = useIsFocused();
  const before = useRef<OpenWeek | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = week;
    if (!week || !last || last === week || !focused) return;
    const opened = week.opened_rewards.some(
      ({ id }) => !last.opened_rewards.some((reward) => reward.id === id),
    );
    const status = shortStatus(week);
    if (status && (opened || (week.reached && !last.reached))) {
      announceResult(t(`week.short.${status}`));
    }
  }, [week, focused, t]);
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + spacing.xs,
    borderRadius: radius.lg,
    borderWidth: size.outline,
  },
  // Hâller yan yanadır, yalnızca ilki görünür; satırın yüksekliği en yükseğininkidir.
  states: { flexDirection: 'row', overflow: 'hidden' },
  state: { width: '100%', flexShrink: 0 },
  hidden: { opacity: 0 },
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.sm,
  },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bar: { paddingTop: spacing.sm },
});

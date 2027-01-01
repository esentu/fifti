import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { spokenParts, useWeekTexts } from '@/i18n/use-week-texts';
import { goalShare, noGoalReason, type OpenWeek } from '@/lib/week';
import { spacing } from '@/theme';

import { AppText } from './app-text';
import { Logo } from './logo';
import { ShareBar } from './share-bar';
import { SummaryCard } from './summary-card';
import { TotalText } from './total-text';

const LOGO = 40;
const BESIDE_LOGO = LOGO + spacing.md;

type GoalCardProps = {
  week: OpenWeek;
  /** Tek üyeli evde metin ikinci bir kişi varmış gibi konuşmaz (H29.10). */
  alone: boolean;
};

/** Haftanın hedefi (docs/design/evin-haftasi.md, "Hedef kartı") */
export function GoalCard({ week, alone }: GoalCardProps) {
  const { t } = useTranslation();
  const texts = useWeekTexts();
  const { reached } = week;
  const share = goalShare(week);
  const reason = noGoalReason(week);
  const quiet = reached ? 'text' : 'textMuted';
  const reachedBody = t(alone ? 'week.goal.reachedBodySingle' : 'week.goal.reachedBody');
  const days = share !== null && texts.daysLeft(week.days_left);
  const together = share !== null && !alone && t('week.goal.together');
  const note = reason && t(`week.goal.${reason}`);
  return (
    <SummaryCard highlighted={reached}>
      <View
        accessible
        accessibilityLabel={spokenParts([
          t(reached ? 'week.goal.reached' : 'week.goal.title'),
          reached && reachedBody,
          texts.spokenProgress(week),
          days,
          together,
          note,
        ])}
        style={styles.texts}>
        {reached ? (
          <View style={styles.reached}>
            <Logo size={LOGO} />
            <View style={styles.beside}>
              <AppText variant="heading" besideWidth={BESIDE_LOGO}>
                {t('week.goal.reached')}
              </AppText>
              <AppText besideWidth={BESIDE_LOGO}>{reachedBody}</AppText>
            </View>
          </View>
        ) : (
          <AppText variant="caption" color={quiet}>
            {t('week.goal.title')}
          </AppText>
        )}
        <TotalText>{texts.progress(week)}</TotalText>
        {share !== null && <Bar share={share} />}
        {[days, together].map(
          (text) =>
            text && (
              <AppText key={text} variant="caption" color={quiet}>
                {text}
              </AppText>
            ),
        )}
        {note && <AppText color="textMuted">{note}</AppText>}
      </View>
    </SummaryCard>
  );
}

/** Ev sağlığı. Düşük değerde renk, işaret ya da söz değişmez (H31.5). */
export function HealthCard({ health }: { health: OpenWeek['health'] }) {
  const { t } = useTranslation();
  const texts = useWeekTexts();
  const waiting = health && texts.waiting(health.waiting);
  return (
    <SummaryCard>
      <View
        accessible
        accessibilityLabel={spokenParts([
          t('health.title'),
          ...(health ? [texts.spokenHealth(health.value), waiting] : [t('health.empty')]),
        ])}
        style={styles.texts}>
        <AppText variant="caption" color="textMuted">
          {t('health.title')}
        </AppText>
        {health ? (
          <>
            <TotalText>{texts.health(health.value)}</TotalText>
            <Bar share={health.value / 100} />
            <AppText>{waiting}</AppText>
          </>
        ) : (
          <AppText>{t('health.empty')}</AppText>
        )}
      </View>
    </SummaryCard>
  );
}

const Bar = ({ share }: { share: number }) => (
  <View style={styles.bar}>
    <ShareBar share={share} />
  </View>
);

const styles = StyleSheet.create({
  texts: { gap: spacing.xs },
  reached: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm - spacing.xs,
  },
  beside: { flex: 1 },
  bar: { paddingVertical: spacing.sm - spacing.xs },
});

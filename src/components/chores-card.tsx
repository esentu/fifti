import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { useChoreTexts } from '@/i18n/use-chore-texts';
import { usePoints } from '@/i18n/use-points';
import type { Household } from '@/lib/household';
import type { ChoresView, RaceMember } from '@/lib/month-chores';
import { brand, radius, size, spacing, typography, useColors } from '@/theme';
import { wordsFit } from '@/theme/fit-words';

import { AppText, useFittingScale } from './app-text';
import { HalfCircle } from './half-circle';
import { SummaryCard } from './summary-card';
import { TotalText } from './total-text';
import { useCardWidth } from './use-content-width';
import { oneLineWidth, ValueLine } from './value-line';

type ChoresCardProps = {
  view: ChoresView;
  /** Evin üyeleri; renk sıradan değil, evi kimin kurduğundan gelir. */
  members: Household['members'];
  /** Bakılan ay bitti */
  finished: boolean;
};

/** Ayın biten işleri: evin ortak sayısı (H23) ya da puan yarışı (H27) */
export function ChoresCard({ view, members, finished }: ChoresCardProps) {
  const { t } = useTranslation();
  const texts = useChoreTexts();
  if (view.kind === 'race') return <RaceCard race={view} members={members} finished={finished} />;

  const count = view.kind === 'none' ? t('summary.noChores') : texts.count(view.total);
  return (
    <SummaryCard>
      <View accessible accessibilityLabel={`${t('summary.chores')}, ${count}`} style={styles.texts}>
        <AppText variant="caption" color="textMuted">
          {t('summary.chores')}
        </AppText>
        {view.kind === 'none' ? <AppText>{count}</AppText> : <TotalText>{count}</TotalText>}
      </View>
      {view.kind === 'shared' && view.former && <Note>{t('summary.race.former')}</Note>}
    </SummaryCard>
  );
}

type RaceCardProps = Omit<ChoresCardProps, 'view'> & { race: ChoresView & { kind: 'race' } };

function RaceCard({ race, members, finished }: RaceCardProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const texts = useChoreTexts();
  const layout = useLaneLayout(race.members);
  const status = texts.raceStatus(race, finished);
  return (
    <SummaryCard>
      <View
        accessible
        accessibilityLabel={`${t('summary.race.title')}, ${status}`}
        style={styles.texts}>
        <AppText variant="caption" color="textMuted">
          {t('summary.race.title')}
        </AppText>
        <View style={[styles.status, { backgroundColor: colors.highlightSurface }]}>
          <AppText variant="label" besideWidth={2 * spacing.md}>
            {status}
          </AppText>
        </View>
      </View>
      {race.members.map((member) => (
        <Lane
          key={member.member_id}
          member={member}
          // Büyük puan üsttedir. İkisi de 0 ise işaretler baştadır.
          share={member.points / Math.max(1, race.members[0].points)}
          side={members[0]?.member_id === member.member_id ? 'left' : 'right'}
          layout={layout}
        />
      ))}
      <View style={[styles.divider, { backgroundColor: colors.divider }]} />
      <ValueLine
        name={t('summary.chores')}
        nameVariant="caption"
        value={texts.count(race.total)}
      />
      {(race.together || race.thanks || race.former) && (
        <View style={styles.texts}>
          {race.together && <Note>{t('summary.race.together')}</Note>}
          {race.thanks && <Note>{t('summary.race.thanks')}</Note>}
          {race.former && <Note>{t('summary.race.former')}</Note>}
        </View>
      )}
    </SummaryCard>
  );
}

type LaneLayout = { stacked: boolean; nameScale: number };

/** İki kulvar hep aynı düzende ve aynı yazı boyundadır; biri sığmıyorsa ikisinde de puan alta iner. */
function useLaneLayout(members: RaceMember[]): LaneLayout {
  const { t } = useTranslation();
  const points = usePoints();
  const { fontScale } = useWindowDimensions();
  const cardWidth = useCardWidth();
  const fittingScale = useFittingScale();
  const lanes = members.map(({ display_name: name, is_me: isMe, points: earned }) => ({
    name,
    you: isMe
      ? spacing.sm + oneLineWidth(t('home.you'), typography.body.fontSize, fontScale)
      : 0,
    points: spacing.md + oneLineWidth(points.count(earned), typography.heading.fontSize, fontScale),
  }));
  const stacked = lanes.some(
    ({ name, you, points: beside }) =>
      !wordsFit(
        [{ text: name, fontSize: typography.label.fontSize }],
        cardWidth - you - beside,
        fontScale,
      ),
  );
  const nameScale = Math.min(
    ...lanes.map(({ name, you, points: beside }) =>
      fittingScale(name, 'label', stacked ? you : you + beside),
    ),
  );
  return { stacked, nameScale };
}

type LaneProps = {
  member: RaceMember;
  /** Büyük puana oranı, 0 ile 1 arası */
  share: number;
  side: 'left' | 'right';
  layout: LaneLayout;
};

function Lane({ member, share, side, layout: { stacked, nameScale } }: LaneProps) {
  const { t } = useTranslation();
  const count = useChoreTexts().count(member.count);
  const points = usePoints().count(member.points);
  const name = member.display_name;
  return (
    <View
      accessible
      accessibilityLabel={`${member.is_me ? t('home.youLabel', { name }) : name}, ${points}, ${count}`}
      style={styles.texts}>
      <View style={!stacked && styles.line}>
        <View style={[styles.person, !stacked && styles.shrinks]}>
          <AppText variant="label" maxFontSizeMultiplier={nameScale} style={styles.shrinks}>
            {name}
          </AppText>
          {member.is_me && (
            <AppText color="textMuted" maxFontSizeMultiplier={nameScale}>
              {t('home.you')}
            </AppText>
          )}
        </View>
        <AppText variant="heading">{points}</AppText>
      </View>
      <AppText variant="caption" color="textMuted">
        {count}
      </AppText>
      <Track share={share} side={side} />
    </View>
  );
}

/** Süs: kim olduğu adla, puanı yazıyla anlatılır. Yazıyla büyümez. */
function Track({ share, side }: Pick<LaneProps, 'share' | 'side'>) {
  const colors = useColors();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.track}>
      <View style={[styles.road, { backgroundColor: colors.divider }]} />
      {/* İşaretin genişliği kadar kısadır; işaret pistin dışına taşmaz. */}
      <View style={styles.course}>
        <View
          style={[
            styles.road,
            styles.covered,
            {
              backgroundColor: side === 'left' ? brand.coral : brand.blue,
              right: `${(1 - share) * 100}%`,
            },
          ]}
        />
        <View style={[styles.mark, { left: `${share * 100}%` }]}>
          <HalfCircle side={side} size={MARK} />
        </View>
      </View>
    </View>
  );
}

function Note({ children }: { children: string }) {
  return (
    <AppText variant="caption" color="textMuted">
      {children}
    </AppText>
  );
}

const MARK = 24;
const ROAD = 8;

const styles = StyleSheet.create({
  texts: { gap: spacing.xs },
  status: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  divider: { height: size.outline },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  // Uzun ad kendi hücresinde alt satıra geçer, "sen" etiketi hep görünür.
  shrinks: { flexShrink: 1 },
  track: { height: MARK },
  road: {
    position: 'absolute',
    top: (MARK - ROAD) / 2,
    left: 0,
    right: 0,
    height: ROAD,
    borderRadius: radius.pill,
  },
  course: { flex: 1, marginRight: MARK / 2 },
  // İşaretin altına kadar uzanır; yarım dairenin yuvarlak yanında boşluk kalmaz.
  covered: { marginRight: -MARK / 4 },
  mark: { position: 'absolute', top: 0 },
});

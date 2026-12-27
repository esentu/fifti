import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/i18n';
import type { Household } from '@/lib/household';
import { size, spacing } from '@/theme';

import { AppText } from './app-text';
import { HalfCircle } from './half-circle';

const MARK = 24;
const MARK_SPACE = MARK + spacing.sm;

/** Evdekiler: evi kuran mercan, sonradan katılan mavi yarım daireyle. */
export function MemberList({ members }: { members: Household['members'] }) {
  const { t } = useTranslation();
  return (
    <View>
      {members.map((member, index) => (
        <View
          key={member.member_id}
          accessible
          accessibilityLabel={
            member.is_me ? t('home.youLabel', { name: member.display_name }) : member.display_name
          }
          style={styles.row}>
          <HalfCircle side={index === 0 ? 'left' : 'right'} size={MARK} />
          <AppText besideWidth={MARK_SPACE} style={styles.name}>
            {member.display_name}
          </AppText>
          {member.is_me && (
            <AppText color="textMuted" style={styles.you}>
              {t('home.you')}
            </AppText>
          )}
        </View>
      ))}
      {members.length === 1 && (
        <View accessible accessibilityLabel={t('home.waiting')} style={styles.row}>
          <HalfCircle side="right" size={MARK} empty />
          <AppText color="textMuted" besideWidth={MARK_SPACE} style={styles.name}>
            {t('home.waiting')}
          </AppText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: size.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  // Uzun ad kendi hücresinde alt satıra geçer, "sen" etiketi hep görünür.
  name: { flexShrink: 1 },
  you: { flexShrink: 0 },
});

import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/i18n';
import type { Household } from '@/lib/household';
import type { Person } from '@/lib/tasks';
import { spacing } from '@/theme';

import { AppText } from './app-text';
import { HalfCircle } from './half-circle';
import { Logo } from './logo';

const MARK = 16;

/** Listelerde sorumlunun adı: "Sen", diğer kişinin adı ya da "Birlikte"; takaslı seferde "Sen (takas)" */
export function useAssigneeName() {
  const { t } = useTranslation();
  return (assignee: Person | null, swapped = false) => {
    const who = assignee?.is_me
      ? t('task.assignee.you')
      : (assignee?.display_name ?? t('task.assignee.together'));
    return swapped ? t('task.assignee.swapped', { who }) : who;
  };
}

type AssigneeLineProps = {
  assignee: Person | null;
  /** Bu sefer takasla el değiştirdi. */
  swapped?: boolean;
  members: Household['members'];
  /** Satırda yanındaki öğelerin yeri ve satırın yazı sınırı */
  besideWidth?: number;
  maxScale?: number;
};

/** Sorumlu işareti ve adı. Evi kuran mercan, katılan mavi yarım daire; "Birlikte" tam logo. */
export function AssigneeLine({
  assignee,
  swapped,
  members,
  besideWidth = 0,
  maxScale,
}: AssigneeLineProps) {
  const name = useAssigneeName()(assignee, swapped);
  const founder = assignee?.member_id === members[0]?.member_id;
  return (
    <View style={styles.line}>
      {assignee ? (
        <HalfCircle side={founder ? 'left' : 'right'} size={MARK} />
      ) : (
        <Logo size={MARK} />
      )}
      <AppText
        variant="caption"
        color="textMuted"
        besideWidth={MARK + spacing.xs + besideWidth}
        maxFontSizeMultiplier={maxScale}
        style={styles.name}>
        {name}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  name: { flexShrink: 1 },
});

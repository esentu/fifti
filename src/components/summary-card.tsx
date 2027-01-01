import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/i18n';
import type { RequestFailure } from '@/lib/call-function';
import { radius, size, spacing, useColors } from '@/theme';

import { AppText } from './app-text';
import { MessageBox } from './message-box';

type SummaryCardProps = {
  children: ReactNode;
  /** Hedefe ulaşıldı: sarı zemin; içinde yalnızca `text` rengi kullanılır. */
  highlighted?: boolean;
};

/** "Ayın özeti"nin ve "Evin haftası"nın kartı */
export function SummaryCard({ children, highlighted }: SummaryCardProps) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: highlighted ? colors.highlightSurface : colors.surface,
          borderColor: colors.divider,
        },
      ]}>
      {children}
    </View>
  );
}

type PendingCardProps = {
  title: string;
  /** null: yükleniyor */
  error: RequestFailure | null;
  onRetry: () => void;
  /** Birden çok kart birlikte yüklenirken gösterge bir kez okunur. */
  quiet?: boolean;
};

/** Bilgisi henüz olmayan kart; 0 ya da boş ay cümlesi yazmaz (H24.4). */
export function PendingCard({ title, error, onRetry, quiet }: PendingCardProps) {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <SummaryCard>
      <AppText variant="caption" color="textMuted">
        {title}
      </AppText>
      {error ? (
        <MessageBox
          message={t(`error.${error}`)}
          action={{ label: t('common.retry'), onPress: onRetry }}
        />
      ) : (
        <ActivityIndicator
          color={colors.link}
          accessibilityLabel={quiet ? undefined : t('common.loading')}
          accessibilityElementsHidden={quiet}
          importantForAccessibility={quiet ? 'no-hide-descendants' : 'auto'}
        />
      )}
    </SummaryCard>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.outline,
  },
});

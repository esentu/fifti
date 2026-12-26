import { RefreshControl, type RefreshControlProps } from 'react-native';

import { useTranslation } from '@/i18n';
import type { useHome } from '@/hooks/use-home';
import { useColors } from '@/theme';

import { MessageBox } from './message-box';

type Home = ReturnType<typeof useHome>;

/** Aşağı çekince yeniler. Kalan özellikleri `ScrollView` verir. */
export function HomeRefreshControl({
  home,
  ...props
}: { home: Pick<Home, 'pulling' | 'refresh'> } & Omit<RefreshControlProps, 'refreshing'>) {
  const colors = useColors();
  return (
    <RefreshControl
      {...props}
      refreshing={home.pulling}
      onRefresh={home.refresh}
      tintColor={colors.link}
      colors={[colors.link]}
      progressBackgroundColor={colors.surface}
    />
  );
}

/** Ekranın üstündeki mesaj; yenileme hatasında "Yeniden dene" düğmesi vardır. */
export function HomeTopMessage({ home }: { home: Home }) {
  const { t } = useTranslation();
  const { message } = home;
  if (message?.place !== 'top') return null;
  return (
    <MessageBox
      tone={message.tone}
      message={t(message.key)}
      action={message.retry ? { label: t('common.retry'), onPress: home.refresh } : undefined}
    />
  );
}

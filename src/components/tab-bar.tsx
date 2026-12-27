import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { radius, size, spacing, typography, useColors } from '@/theme';
import { largestScale } from '@/theme/fit-words';

import { AppText } from './app-text';
import { TabIcon, type TabName } from './tab-icon';

/** Alt menü (docs/design/alt-menu.md). Telefonun alt güvenli alanını bu bileşen ekler. */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const tabWidth = (width - insets.left - insets.right) / state.routes.length;
  // En uzun sekme adı tek satırda kalır, dört yazı da aynı boydadır.
  const textScale = Math.min(
    MAX_SCALE,
    ...state.routes.map(({ key }) =>
      largestScale(descriptors[key].options.title ?? '', typography.captionStrong.fontSize, tabWidth),
    ),
  );

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.divider,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}>
      {state.routes.map((route, index) => {
        const selected = index === state.index;
        const label = descriptors[route.key].options.title;

        const press = () => {
          // Seçili sekmede bu olay ekranı başa kaydırır.
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!selected && !event.defaultPrevented) navigateToTab(route.key);
        };

        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={press}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[styles.pill, selected && { backgroundColor: colors.primary }]}>
              <TabIcon
                name={route.name as TabName}
                color={selected ? colors.onPrimary : colors.textMuted}
              />
            </View>
            <AppText
              variant="captionStrong"
              color={selected ? 'text' : 'textMuted'}
              maxFontSizeMultiplier={textScale}
              style={styles.label}>
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const MAX_SCALE = 1.5;

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: size.outline },
  tab: {
    flex: 1,
    minHeight: size.tabBar,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  pressed: { opacity: 0.6 },
  pill: {
    width: 56,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  label: { textAlign: 'center' },
});

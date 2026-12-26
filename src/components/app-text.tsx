import type { ComponentProps } from 'react';
import { Text } from 'react-native';

import { typography, useColors, type ThemeColors } from '@/theme';

type AppTextProps = ComponentProps<typeof Text> & {
  variant?: keyof typeof typography;
  color?: keyof ThemeColors;
};

export function AppText({ variant = 'body', color = 'text', style, ...props }: AppTextProps) {
  const colors = useColors();
  return <Text {...props} style={[typography[variant], { color: colors[color] }, style]} />;
}

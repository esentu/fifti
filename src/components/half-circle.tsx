import { StyleSheet, View } from 'react-native';

import { brand, size as sizes, useColors } from '@/theme';

type HalfCircleProps = {
  /** Sol yarım mercan, sağ yarım mavidir. */
  side: 'left' | 'right';
  /** Tam dairenin çapı */
  size: number;
  width?: number;
  /** Henüz gelmemiş üye: kesikli çizgi */
  empty?: boolean;
};

export function HalfCircle({ side, size, width = size / 2, empty }: HalfCircleProps) {
  const colors = useColors();
  const round = size / 2;
  const corners =
    side === 'left'
      ? { borderTopLeftRadius: round, borderBottomLeftRadius: round }
      : { borderTopRightRadius: round, borderBottomRightRadius: round };
  const fill = empty
    ? { borderColor: colors.outline, borderWidth: sizes.outline }
    : { backgroundColor: side === 'left' ? brand.coral : brand.blue };

  return <View style={[{ width, height: size }, corners, fill, empty && styles.dashed]} />;
}

const styles = StyleSheet.create({ dashed: { borderStyle: 'dashed' } });

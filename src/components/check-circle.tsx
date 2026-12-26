import { StyleSheet, View } from 'react-native';

import { size, useColors } from '@/theme';

/** Görev dairesi; doluyken onay işareti taşır. Anlamını saran öğe söyler. */
export function CheckCircle({ checked }: { checked: boolean }) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.circle,
        checked
          ? { backgroundColor: colors.primary, borderColor: colors.primary }
          : { borderColor: colors.outline },
      ]}>
      {checked && <View style={[styles.mark, { borderColor: colors.onPrimary }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: size.check,
    height: size.check,
    borderRadius: size.check / 2,
    borderWidth: size.outlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Kutunun sağ ve alt kenarı döndürülünce onay işareti olur.
  mark: {
    width: 7,
    height: 13,
    marginTop: -3,
    borderRightWidth: 2.5,
    borderBottomWidth: 2.5,
    transform: [{ rotate: '45deg' }],
  },
});

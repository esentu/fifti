import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

export type TabName = 'today' | 'tasks' | 'expenses' | 'home';

/** Alt menü işaretleri, 24x24. Süstür; ekran okuyucudan `TabBar` gizler. */
export function TabIcon({ name, color }: { name: TabName; color: string }) {
  const icons: Record<TabName, ReactNode> = {
    today: (
      <View style={[styles.circle, { borderColor: color }]}>
        <View style={[styles.check, { borderColor: color }]} />
      </View>
    ),
    tasks: (
      <View style={styles.list}>
        {[0, 1, 2].map((row) => (
          <View key={row} style={styles.row}>
            <View style={[styles.dot, { backgroundColor: color }]} />
            <View style={[styles.line, { backgroundColor: color }]} />
          </View>
        ))}
      </View>
    ),
    expenses: (
      <View style={[styles.receipt, { borderColor: color }]}>
        <View style={[styles.receiptLine, { backgroundColor: color }]} />
        <View style={[styles.receiptLine, { backgroundColor: color }]} />
      </View>
    ),
    home: (
      <>
        <View style={[styles.roof, { borderBottomColor: color }]} />
        <View style={[styles.walls, { backgroundColor: color }]} />
      </>
    ),
  };
  return <View style={styles.box}>{icons[name]}</View>;
}

const STROKE = 2;

const styles = StyleSheet.create({
  box: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  circle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: STROKE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: {
    width: 6,
    height: 10,
    // Döndürülen işaretin görsel ortası aşağıda kalır.
    marginTop: -3,
    borderRightWidth: STROKE,
    borderBottomWidth: STROKE,
    transform: [{ rotate: '45deg' }],
  },
  list: { gap: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  dot: { width: 4, height: 4, borderRadius: 2 },
  line: { width: 14, height: STROKE },
  receipt: {
    width: 16,
    height: 20,
    borderRadius: 3,
    borderWidth: STROKE,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  receiptLine: { width: 8, height: STROKE },
  roof: {
    width: 0,
    height: 0,
    borderLeftWidth: 11,
    borderRightWidth: 11,
    borderBottomWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  walls: { width: 16, height: 10 },
});

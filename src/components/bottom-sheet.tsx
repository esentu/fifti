import { useRef, type ComponentRef, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type Text,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, size, spacing, useColors } from '@/theme';

import { AppText } from './app-text';

type BottomSheetProps = { title: string; onClose: () => void; children: ReactNode };

/** Alttan açılan panel; ekranda olduğu sürece açıktır. */
export function BottomSheet({ title, onClose, children }: BottomSheetProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const heading = useRef<ComponentRef<typeof Text>>(null);

  return (
    <Modal
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
      onRequestClose={onClose}
      onShow={() => {
        if (heading.current) AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus');
      }}>
      <View style={styles.fill}>
        {/* Ekran okuyucu paneli "Vazgeç" ile kapatır. */}
        <Pressable
          testID="sheet-backdrop"
          accessible={false}
          importantForAccessibility="no"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
        />
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          style={[styles.panel, { backgroundColor: colors.surface }]}>
          <ScrollView
            alwaysBounceVertical={false}
            contentContainerStyle={{
              gap: spacing.md,
              paddingTop: spacing.lg,
              paddingBottom: insets.bottom + spacing.lg,
              paddingLeft: insets.left + spacing.lg,
              paddingRight: insets.right + spacing.lg,
            }}>
            <AppText ref={heading} variant="heading" accessibilityRole="header">
              {title}
            </AppText>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  panel: {
    width: '100%',
    maxWidth: size.contentMaxWidth,
    maxHeight: '85%',
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    overflow: 'hidden',
  },
});

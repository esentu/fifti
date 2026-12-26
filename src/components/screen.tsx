import { useScrollToTop } from 'expo-router';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  type ComponentRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  View,
  type RefreshControlProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { size, spacing, useColors } from '@/theme';

type RevealField = (field: ComponentRef<typeof View> | null) => void;

const RevealFieldContext = createContext<RevealField>(() => {});

/** Verilen alanı yardım ya da hata metniyle birlikte klavyenin üstüne kaydırır. */
export const useRevealField = () => use(RevealFieldContext);

type ScreenProps = {
  children: ReactNode;
  /** İçerik ekrandan kısaysa dikeyde ortalanır. */
  centered?: boolean;
  refreshControl?: ReactElement<RefreshControlProps>;
};

export function Screen({ children, centered, refreshControl }: ScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  // Sekmelerde alt güvenli alanı menü ekler.
  const inTabs = use(BottomTabBarHeightContext) !== undefined;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(0);
  // Seçili sekmeye yeniden dokununca; sekme dışındaki ekranlarda etkisizdir.
  useScrollToTop(scroll);
  const focusedField = useRef<ComponentRef<typeof View> | null>(null);

  const scrollToField = useCallback(() => {
    const keyboardTop = Keyboard.metrics()?.screenY;
    if (keyboardTop === undefined) return;
    focusedField.current?.measureInWindow((_x, y, _width, height) => {
      const hidden = y + height + spacing.md - keyboardTop;
      if (hidden > 0) scroll.current?.scrollTo({ y: scrollY.current + hidden });
    });
  }, []);

  const reveal = useCallback<RevealField>(
    (field) => {
      focusedField.current = field;
      scrollToField();
    },
    [scrollToField],
  );

  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', scrollToField);
    return () => subscription.remove();
  }, [scrollToField]);

  return (
    <KeyboardAvoidingView
      behavior="padding"
      // Üst boşluk burada: kayan içerik saatin altına girmez.
      style={[styles.fill, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <ScrollView
        ref={scroll}
        refreshControl={refreshControl}
        onScroll={(event) => {
          scrollY.current = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          styles.content,
          centered && styles.centered,
          {
            paddingTop: spacing.lg,
            paddingBottom: (inTabs ? 0 : insets.bottom) + spacing.lg,
            paddingLeft: insets.left + spacing.lg,
            paddingRight: insets.right + spacing.lg,
          },
        ]}>
        <RevealFieldContext value={reveal}>
          <View style={styles.column}>{children}</View>
        </RevealFieldContext>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center' },
  centered: { justifyContent: 'center' },
  column: { width: '100%', maxWidth: size.contentMaxWidth, gap: spacing.lg },
});

import { useScrollToTop } from 'expo-router';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type RefreshControlProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { size, spacing, useColors } from '@/theme';

type RevealField = (field: ComponentRef<typeof View> | null) => void;

const RevealFieldContext = createContext<RevealField>(() => {});

/** Verilen alanı yardım ya da hata metniyle birlikte ekranın görünen kısmına kaydırır. */
export const useRevealField = () => use(RevealFieldContext);

type ScreenProps = {
  children: ReactNode;
  /** İçerik ekrandan kısaysa dikeyde ortalanır. */
  centered?: boolean;
  refreshControl?: ReactElement<RefreshControlProps>;
  /** Kaymayan alt çubuk; klavye açılınca onun üstüne çıkar. */
  footer?: ReactNode;
};

export function Screen({ children, centered, refreshControl, footer }: ScreenProps) {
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
    const keyboardTop = Keyboard.metrics()?.screenY ?? Infinity;
    scroll.current?.measureInWindow((_x, top, _width, height) => {
      const bottom = Math.min(top + height, keyboardTop);
      focusedField.current?.measureInWindow((_fieldX, y, _fieldWidth, fieldHeight) => {
        const below = y + fieldHeight + spacing.md - bottom;
        const above = top + spacing.md - y;
        // Alan sığmıyorsa üstü görünür.
        const shift = above > 0 ? -above : Math.max(0, Math.min(below, -above));
        if (shift !== 0) scroll.current?.scrollTo({ y: Math.max(0, scrollY.current + shift) });
      });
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
            paddingBottom: (inTabs || footer ? 0 : insets.bottom) + spacing.lg,
            paddingLeft: insets.left + spacing.lg,
            paddingRight: insets.right + spacing.lg,
          },
        ]}>
        <RevealFieldContext value={reveal}>
          <View style={styles.column}>{children}</View>
        </RevealFieldContext>
      </ScrollView>
      {footer && <Footer>{footer}</Footer>}
    </KeyboardAvoidingView>
  );
}

function Footer({ children }: { children: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  return (
    <View
      style={[
        styles.footer,
        {
          backgroundColor: colors.background,
          borderTopColor: colors.divider,
          // Klavye açıkken alt güvenli alan onun arkasındadır.
          paddingBottom: (keyboardOpen ? 0 : insets.bottom) + spacing.md,
          paddingLeft: insets.left + spacing.lg,
          paddingRight: insets.right + spacing.lg,
        },
      ]}>
      <View style={styles.footerColumn}>{children}</View>
    </View>
  );
}

function useKeyboardOpen() {
  const [open, setOpen] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    // Android yalnızca "did" olaylarını gönderir.
    const ios = Platform.OS === 'ios';
    const subscriptions = [
      Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true)),
      Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false)),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, []);
  return open;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center' },
  centered: { justifyContent: 'center' },
  footer: { alignItems: 'center', paddingTop: spacing.md, borderTopWidth: size.outline },
  footerColumn: { width: '100%', maxWidth: size.contentMaxWidth, gap: spacing.md },
  column: { width: '100%', maxWidth: size.contentMaxWidth, gap: spacing.lg },
});

import { useScrollToTop } from 'expo-router';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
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
  useWindowDimensions,
  View,
  type RefreshControlProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LARGE_TEXT, size, spacing, useColors } from '@/theme';

type Field = ComponentRef<typeof View> | null;

type Reveal = {
  /** `showsEnd`: alan sığmıyorsa üstü yerine sonu görünür. */
  reveal: (field: Field, options?: { showsEnd?: boolean }) => void;
  follow: (field: Field) => void;
  unfollow: (field: Field) => void;
  /** Ekranı başa kaydırır. */
  toStart: () => void;
  /** İçerikte bu noktada biten bölüm, yukarı kaydırılıp ekrandan tümüyle çıkmış mı? */
  isAbove: (bottom: number) => boolean;
};

const RevealContext = createContext<Reveal>({
  reveal: () => {},
  follow: () => {},
  unfollow: () => {},
  toStart: () => {},
  isAbove: () => false,
});

/** Verilen bölümü bir kez ekranın görünen kısmına kaydırır. */
export const useRevealField = () => use(RevealContext).reveal;

export const useScrollToStart = () => use(RevealContext).toStart;

export const useIsAbove = () => use(RevealContext).isAbove;

/**
 * Odaktaki alanı yardım ya da hata metniyle birlikte görünür tutar: klavye sonradan açılınca yeniden
 * kaydırır. Odak gidince `unfollow` çağrılır; yoksa klavye başka ekranda açılınca da kayardı.
 */
export const useFollowField = () => use(RevealContext);

type ScreenProps = {
  children: ReactNode;
  /** İçerik ekrandan kısaysa dikeyde ortalanır. */
  centered?: boolean;
  refreshControl?: ReactElement<RefreshControlProps>;
  /**
   * Kaymayan alt çubuk; klavye açılınca onun üstüne çıkar. Yazı büyükken klavyeyle ikisi yazılan
   * alana yer bırakmaz; o zaman klavye kapanana kadar içeriğin sonunda durur.
   */
  footer?: ReactNode;
  /** İçeriğin üstünde, ekranın dibinde sabit duran çubuk; içeriği itmez. */
  overlay?: ReactNode;
  /** Son satır çubuğun altında kalmasın diye içeriğin dibine eklenen boşluk */
  overlaySpace?: number;
  /** Ekrana dokunulunca; kaydırma da dokunmayla başlar. */
  onTouch?: () => void;
};

export function Screen({
  children,
  centered,
  refreshControl,
  footer,
  overlay,
  overlaySpace = 0,
  onTouch,
}: ScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  // Sekmelerde alt güvenli alanı menü ekler.
  const inTabs = use(BottomTabBarHeightContext) !== undefined;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(0);
  const keyboardOpen = useKeyboardOpen();
  const footerInContent = useWindowDimensions().fontScale > LARGE_TEXT && keyboardOpen;
  // Seçili sekmeye yeniden dokununca; sekme dışındaki ekranlarda etkisizdir.
  useScrollToTop(scroll);
  const followed = useRef<Field>(null);

  const reveal = useCallback<Reveal['reveal']>((field, { showsEnd = false } = {}) => {
    const keyboardTop = Keyboard.metrics()?.screenY ?? Infinity;
    scroll.current?.measureInWindow((_x, top, _width, height) => {
      const bottom = Math.min(top + height, keyboardTop);
      field?.measureInWindow((_fieldX, y, _fieldWidth, fieldHeight) => {
        const below = y + fieldHeight + spacing.md - bottom;
        const above = top + spacing.md - y;
        const tooTall = below + above > 0;
        const shift =
          tooTall && showsEnd
            ? below
            : // Alan sığmıyorsa üstü görünür.
              above > 0
              ? -above
              : Math.max(0, Math.min(below, -above));
        if (shift !== 0) scroll.current?.scrollTo({ y: Math.max(0, scrollY.current + shift) });
      });
    });
  }, []);

  const revealing = useMemo<Reveal>(
    () => ({
      reveal,
      follow(field) {
        followed.current = field;
        reveal(field);
      },
      unfollow(field) {
        // Odak başka alana geçtiyse yeni alan izlenmeye devam eder.
        if (followed.current === field) followed.current = null;
      },
      toStart: () => scroll.current?.scrollTo({ y: 0 }),
      isAbove: (bottom) => scrollY.current >= spacing.lg + bottom,
    }),
    [reveal],
  );

  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', () => reveal(followed.current));
    return () => subscription.remove();
  }, [reveal]);

  return (
    <KeyboardAvoidingView
      behavior="padding"
      onTouchStart={onTouch}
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
            paddingBottom: (inTabs || footer ? 0 : insets.bottom) + spacing.lg + overlaySpace,
            paddingLeft: insets.left + spacing.lg,
            paddingRight: insets.right + spacing.lg,
          },
        ]}>
        <RevealContext value={revealing}>
          <View style={styles.column}>
            {children}
            {footerInContent && footer && <View style={styles.footerColumn}>{footer}</View>}
          </View>
        </RevealContext>
      </ScrollView>
      {overlay && (
        <View
          pointerEvents="box-none"
          style={[
            styles.overlay,
            {
              top: insets.top + spacing.sm,
              paddingLeft: insets.left + spacing.md,
              paddingRight: insets.right + spacing.md,
            },
          ]}>
          <RevealContext value={revealing}>{overlay}</RevealContext>
        </View>
      )}
      {footer && !footerInContent && <Footer keyboardOpen={keyboardOpen}>{footer}</Footer>}
    </KeyboardAvoidingView>
  );
}

function Footer({ keyboardOpen, children }: { keyboardOpen: boolean; children: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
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
  // Üstten de sınırlıdır: uzun çubuk saatin altına girmez.
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: spacing.sm,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  column: { width: '100%', maxWidth: size.contentMaxWidth, gap: spacing.lg },
});

import { AccessibilityInfo, Platform } from 'react-native';

/** Beliren mesajı iOS'ta okutur. Android'de aynı işi mesajın `accessibilityLiveRegion` özelliği yapar. */
export function announce(message: string) {
  if (Platform.OS === 'ios') announceResult(message);
}

/** Ekranda mesaj kutusu belirmeyen bir işlemin sonucunu iki telefonda da okutur. */
export function announceResult(message: string) {
  // Kuyruğa girer ki odak değişince okunan alan adı mesajı kesmesin.
  AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
}

/** Telefonun kendi yazı tipi kullanılır (iOS: San Francisco, Android: Roboto). */
export const typography = {
  /** Ekran başlığı ve ev adı */
  title: { fontSize: 28, lineHeight: 34, fontWeight: '700' },
  /** Kart başlığı */
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  /** Alan etiketi ve düğme */
  label: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  /** Yardım ve hata metni */
  caption: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  /** Alt menü yazısı, bölüm sayısı ve satır içi kısa vurgu */
  captionStrong: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  /** Davet kodu */
  code: { fontSize: 36, lineHeight: 44, fontWeight: '700', letterSpacing: 6 },
} as const;

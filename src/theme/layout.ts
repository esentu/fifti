export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/** Telefonun yazısı bundan büyükse yan yana duran parçalar alt alta iner. */
export const LARGE_TEXT = 1.3;

export const radius = {
  /** Metin alanı ve bilgi kutusu */
  md: 12,
  /** Kart */
  lg: 20,
  /** Tam yuvarlak: alt menüde seçili işaretin zemini */
  pill: 999,
} as const;

export const size = {
  /** Dokunulan her öğenin en küçük genişliği ve yüksekliği */
  touchTarget: 44,
  /** Düğme ve metin alanının en küçük yüksekliği; yazı büyürse öğe de büyür */
  control: 52,
  /** Alt menünün en küçük yüksekliği; telefonun alt güvenli alanı buna eklenir */
  tabBar: 64,
  /** Davet kodunun yazıldığı alan */
  codeField: 60,
  /** Tablet ve yatay ekranda içeriğin en büyük genişliği */
  contentMaxWidth: 480,
  /** Görev dairesinin çapı; dokunma alanı yine touchTarget kadardır */
  check: 28,
  outline: 1,
  /** Odaktaki, seçili ya da hatalı öğenin kenarlığı */
  outlineStrong: 2,
} as const;

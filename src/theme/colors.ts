/** Marka renkleri. Yalnızca logo ve ev rozeti gibi süslerde kullanılır; metin rengi değildir. */
export const brand = {
  coral: '#ff5b4a',
  blue: '#2d6cdf',
  yellow: '#ffc531',
} as const;

export type ThemeColors = {
  /** Ekran zemini */
  background: string;
  /** Kart ve metin alanı zemini */
  surface: string;
  text: string;
  /** Yardım metni ve ikincil bilgi */
  textMuted: string;
  /** Metin alanı, seçenek ve ikincil düğme kenarlığı (zemine karşı en az 3:1) */
  outline: string;
  /** Kart kenarlığı ve ayraç; yalnızca süs, tek başına anlam taşımaz */
  divider: string;
  /** Ana düğme zemini */
  primary: string;
  primaryPressed: string;
  onPrimary: string;
  /** Metin düğmesi, odak kenarlığı ve seçili seçenek */
  link: string;
  /** Hata metni, hatalı alan kenarlığı ve silme düğmesi */
  danger: string;
  dangerSurface: string;
  /** Olumlu bilgi kutusu zemini; üstündeki metin `text` rengindedir */
  highlightSurface: string;
  /** Alttan açılan panelin arkasındaki karartma */
  overlay: string;
};

export const lightColors: ThemeColors = {
  background: '#f5f7fb',
  surface: '#ffffff',
  text: '#171b26',
  textMuted: '#565e70',
  outline: '#7a8296',
  divider: '#dde2ec',
  primary: brand.blue,
  primaryPressed: '#2459bd',
  onPrimary: '#ffffff',
  link: '#2459bd',
  danger: '#b8301f',
  dangerSurface: '#fdecea',
  highlightSurface: '#fff1c7',
  overlay: '#00000080',
};

export const darkColors: ThemeColors = {
  background: '#12151d',
  surface: '#1c212c',
  text: '#f2f4f9',
  textMuted: '#aab2c5',
  outline: '#7c869c',
  divider: '#303747',
  primary: brand.blue,
  primaryPressed: '#2459bd',
  onPrimary: '#ffffff',
  link: '#9dbcff',
  danger: '#ff9c8f',
  dangerSurface: '#3b1d1a',
  highlightSurface: '#3a3113',
  overlay: '#000000a6',
};

export const colors = { light: lightColors, dark: darkColors } as const;

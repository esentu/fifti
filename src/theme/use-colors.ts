import { useAppearance } from './appearance';
import { colors, type ThemeColors } from './colors';

/** Tema "Fifti ayarları"ndaki seçimi, seçim yoksa telefonun ayarını izler. */
export function useColors(): ThemeColors {
  return colors[useAppearance()];
}

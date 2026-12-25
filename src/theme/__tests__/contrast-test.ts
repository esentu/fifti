import { colors, size, type ThemeColors } from '@/theme';

/** WCAG 2.x kontrast oranı; renkler #rrggbb biçiminde. */
function contrast(first: string, second: string) {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5]
      .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
      .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

type Pair = [foreground: keyof ThemeColors, background: keyof ThemeColors];

// docs/design/tema.md içindeki kontrast tablosuyla aynı çiftler.
const textPairs: Pair[] = [
  ['text', 'background'],
  ['text', 'surface'],
  ['text', 'dangerSurface'],
  ['text', 'highlightSurface'],
  ['textMuted', 'background'],
  ['textMuted', 'surface'],
  ['link', 'background'],
  ['link', 'surface'],
  ['link', 'dangerSurface'],
  ['danger', 'background'],
  ['danger', 'surface'],
  ['danger', 'dangerSurface'],
  ['onPrimary', 'primary'],
  ['onPrimary', 'primaryPressed'],
];

const interfacePairs: Pair[] = [
  ['outline', 'background'],
  ['outline', 'surface'],
  ['primary', 'background'],
  ['primary', 'surface'],
];

describe.each(['light', 'dark'] as const)('%s tema kontrastı', (scheme) => {
  test.each(textPairs)('metin: %s / %s en az 4.5', (foreground, background) => {
    expect(contrast(colors[scheme][foreground], colors[scheme][background])).toBeGreaterThanOrEqual(4.5);
  });

  test.each(interfacePairs)('arayüz öğesi: %s / %s en az 3', (foreground, background) => {
    expect(contrast(colors[scheme][foreground], colors[scheme][background])).toBeGreaterThanOrEqual(3);
  });
});

test('dokunma alanı en az 44', () => {
  expect(size.touchTarget).toBeGreaterThanOrEqual(44);
  expect(size.control).toBeGreaterThanOrEqual(size.touchTarget);
});

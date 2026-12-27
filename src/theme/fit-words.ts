/**
 * Harflerin yazı boyuna göre yaklaşık genişliği (kalın sistem yazısı). Bilerek biraz geniş tutulur:
 * yazı gereğinden az büyür ama kelime bölünmez.
 */
const charWidth = (char: string) => {
  if (/[mwMW@%]/.test(char)) return 0.97;
  if (/[iıljtfrIİ.,:;'’!()\u00a0-]/.test(char)) return 0.42;
  if (/\d/.test(char)) return 0.68;
  // Büyük harf ve Latin dışı yazılar
  if (!/\p{Ll}/u.test(char)) return char.charCodeAt(0) > 0x2000 ? 1.3 : 0.76;
  return 0.62;
};

// Birleşik emoji (ör. aile) ekranda tek karakterdir; birleşen parçaları ve işaretleri sayılmaz.
const visibleChars = (word: string) =>
  word.normalize('NFC').replace(/\u200d.|\p{Mn}|[\u{1f3fb}-\u{1f3ff}]/gu, '');

const wordWidth = (word: string) =>
  [...visibleChars(word)].reduce((sum, char) => sum + charWidth(char), 0);

/** Tek satırdaki yazının yaklaşık genişliği */
export const textWidth = (text: string, fontSize: number) => wordWidth(text) * fontSize;

// Bölünmez boşluk kelimenin içindedir: "1.250,50 TL" tek kelimedir.
const longestWord = (text: string) =>
  Math.max(0, ...text.split(/[^\S\u00a0]+/).map(wordWidth));

/** Tahminin gerçek yazıya oranı; yazı büyütülmemişken fazla tahmin düzeni gereksiz yere değiştirmez. */
const REAL_WIDTH = 0.86;

/** En uzun kelimenin telefonun yazı büyütmesiyle kapladığı yaklaşık yer */
export const shownWidth = (text: string, fontSize: number, fontScale: number) =>
  longestWord(text) * fontSize * (fontScale > 1 ? fontScale : REAL_WIDTH * fontScale);

/** Yazıların en uzun kelimesi, telefonun yazı büyütmesiyle, verilen genişliğe sığıyor mu? */
export function wordsFit(
  texts: { text: string; fontSize: number }[],
  width: number,
  fontScale: number,
) {
  return texts.every(({ text, fontSize }) => shownWidth(text, fontSize, fontScale) <= width);
}

/**
 * En uzun kelimenin verilen genişliğe tek satırda sığdığı en büyük yazı büyütmesi. 1'in altına
 * inmez: normal boyda da sığmayan kelime (ör. boşluksuz uzun ev adı) alt satıra geçer.
 */
export function largestScale(text: string, fontSize: number, width: number) {
  const longest = longestWord(text);
  return longest === 0 ? Infinity : Math.max(1, width / (longest * fontSize));
}

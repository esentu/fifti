/**
 * Harflerin yazı boyuna göre yaklaşık genişliği (kalın sistem yazısı). Bilerek biraz geniş tutulur:
 * yazı gereğinden az büyür ama kelime bölünmez.
 */
const charWidth = (char: string) => {
  if (/[mwMW@%]/.test(char)) return 0.97;
  if (/[iıljtfrIİ.,:;'’!()-]/.test(char)) return 0.42;
  // Büyük harf, rakam ve Latin dışı yazılar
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

/**
 * En uzun kelimenin verilen genişliğe tek satırda sığdığı en büyük yazı büyütmesi. 1'in altına
 * inmez: normal boyda da sığmayan kelime (ör. boşluksuz uzun ev adı) alt satıra geçer.
 */
export function largestScale(text: string, fontSize: number, width: number) {
  const longest = Math.max(0, ...text.split(/\s+/).map(wordWidth));
  return longest === 0 ? Infinity : Math.max(1, width / (longest * fontSize));
}

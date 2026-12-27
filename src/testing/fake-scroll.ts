import { fireEvent, screen } from '@testing-library/react-native';
import { ScrollView } from 'react-native';

type Done = (x: number, y: number, width: number, height: number) => void;

/**
 * Testlerde yerleşim hesaplanmaz; ölçüleri bu verir. Kişi 600 yüksekliğindeki ekranı `scrolledBy`
 * kadar kaydırmıştır, görünür yapılmak istenen bölüm ekranın `top` noktasında başlar.
 * Dönen işlev ekranın son olarak nereye kaydırıldığını söyler. Test bitince `forgetSection` çağrılır.
 */
export async function placeSection({
  scrolledBy,
  top,
  height,
}: {
  scrolledBy: number;
  top: number;
  height: number;
}) {
  // Taklit bileşenlerin hepsi bu işlevleri paylaşır.
  const shared = new (ScrollView as any)({}) as {
    scrollTo: jest.Mock;
    measureInWindow: jest.Mock<void, [Done]>;
  };
  shared.measureInWindow.mockImplementation(function (this: unknown, done) {
    if (this instanceof ScrollView) done(0, 0, 375, 600);
    else done(0, top, 375, height);
  });
  for (const view of screen.container.queryAll(({ type }) => type === 'RCTScrollView')) {
    await fireEvent.scroll(view, { nativeEvent: { contentOffset: { x: 0, y: scrolledBy } } });
  }
  shared.scrollTo.mockClear();
  return () => shared.scrollTo.mock.lastCall?.[0].y as number | undefined;
}

/** Ölçüler sonraki teste kalmaz. */
export const forgetSection = () =>
  (new (ScrollView as any)({}).measureInWindow as jest.Mock).mockReset();

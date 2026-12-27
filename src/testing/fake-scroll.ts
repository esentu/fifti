import { fireEvent, screen } from '@testing-library/react-native';
import { ScrollView } from 'react-native';

/** Yeri en son ölçülen bileşen */
let measured: unknown = null;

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
    else {
      measured = this;
      done(0, top, 375, height);
    }
  });
  for (const view of screen.container.queryAll(({ type }) => type === 'RCTScrollView')) {
    await fireEvent.scroll(view, { nativeEvent: { contentOffset: { x: 0, y: scrolledBy } } });
  }
  shared.scrollTo.mockClear();
  measured = null;
  return () => shared.scrollTo.mock.lastCall?.[0].y as number | undefined;
}

/** Ekranın kaydırıldığı bölüm; içinde ne olduğuna `within` ile bakılır. */
export function revealedSection() {
  const [section] = screen.container.queryAll(
    ({ unstable_fiber: fiber }) => !!measured && fiber?.return?.stateNode === measured,
  );
  if (!section) throw new Error('Hiçbir bölüm görünür yere kaydırılmadı.');
  return section;
}

/** Ölçüler sonraki teste kalmaz. */
export function forgetSection() {
  measured = null;
  (new (ScrollView as any)({}).measureInWindow as jest.Mock).mockReset();
}

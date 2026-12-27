import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useEffect, useRef, type ComponentRef } from 'react';
import { Dimensions, Keyboard, ScrollView, View, Text } from 'react-native';

import { Screen, useRevealField } from '../screen';
import { TextField } from '../text-field';

jest.mock('expo-router', () => ({ useScrollToTop: () => {} }));
jest.mock('expo-router/js-tabs', () => ({
  BottomTabBarHeightContext: jest.requireActual('react').createContext(undefined),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

type Measure = (done: (x: number, y: number, width: number, height: number) => void) => void;

const keyboardListeners = new Set<() => void>();
const willShowListeners = new Set<() => void>();
const openKeyboard = () =>
  act(async () => [...willShowListeners, ...keyboardListeners].forEach((listen) => listen()));

// Taklit ScrollView'larda bu işlevler ortaktır.
const scroll = new (ScrollView as any)({}) as {
  scrollTo: jest.Mock;
  measureInWindow: jest.Mock<void, Parameters<Measure>>;
};

beforeEach(() => {
  keyboardListeners.clear();
  willShowListeners.clear();
  jest.spyOn(Keyboard, 'addListener').mockImplementation((event, listener) => {
    const run = listener as () => void;
    if (event === 'keyboardDidShow') keyboardListeners.add(run);
    if (event === 'keyboardWillShow') willShowListeners.add(run);
    return {
      remove: () => {
        keyboardListeners.delete(run);
        willShowListeners.delete(run);
      },
    } as never;
  });
  scroll.scrollTo.mockClear();
  // Ekran 600 yüksekliğinde; ölçülen her bölüm onun altında kalır.
  scroll.measureInWindow.mockImplementation((done) => done(0, 0, 375, 600));
});

/** Görününce ekranı kendine kaydıran bölüm */
function Message() {
  const reveal = useRevealField();
  const view = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    reveal({ measureInWindow: ((done) => done(0, 700, 375, 50)) as Measure } as never);
  }, [reveal]);
  return <View ref={view} />;
}

test('mesaja bir kez kayar; klavye sonradan açılınca yeniden kaymaz', async () => {
  await render(
    <Screen>
      <Message />
    </Screen>,
  );
  expect(scroll.scrollTo).toHaveBeenCalledTimes(1);
  await openKeyboard();
  expect(scroll.scrollTo).toHaveBeenCalledTimes(1);
});

test('odaktaki alan klavye açılınca izlenir, odak gidince bırakılır', async () => {
  const measure = jest
    .spyOn(View.prototype as unknown as { measureInWindow: Measure }, 'measureInWindow')
    .mockImplementation((done) => done(0, 700, 375, 50));
  await render(
    <Screen>
      <TextField label="Birinci" />
      <TextField label="İkinci" />
    </Screen>,
  );
  const moves = async () => {
    scroll.scrollTo.mockClear();
    await openKeyboard();
    return scroll.scrollTo.mock.calls.length;
  };
  const [first, second] = ['Birinci', 'İkinci'].map((label) => screen.getByLabelText(label));
  expect(await moves()).toBe(0);
  await fireEvent(first, 'focus', {});
  expect(await moves()).toBe(1);
  // Yeni alanın odağı, eskisinin bırakılmasından önce gelebilir.
  await fireEvent(second, 'focus', {});
  await fireEvent(first, 'blur', {});
  expect(await moves()).toBe(1);
  await fireEvent(second, 'blur', {});
  expect(await moves()).toBe(0);
  measure.mockRestore();
});

test.each([
  [1, false],
  [3.1, true],
])('#78: yazı %s kat, klavye açıkken alt çubuk içeriğin sonunda: %s', async (fontScale, inContent) => {
  await act(async () =>
    Dimensions.set({ window: { width: 375, height: 667, scale: 2, fontScale } } as never),
  );
  await render(
    <Screen footer={<Text>Ekle</Text>}>
      <TextField label="Ad" />
    </Screen>,
  );
  const scrolls = () => {
    const [view] = screen.container.queryAll(({ type }) => type === 'RCTScrollView');
    return view.queryAll((item) => item.props.children === 'Ekle').length > 0;
  };
  expect(scrolls()).toBe(false);
  await openKeyboard();
  expect(screen.getAllByText('Ekle')).toHaveLength(1);
  expect(scrolls()).toBe(inContent);
});

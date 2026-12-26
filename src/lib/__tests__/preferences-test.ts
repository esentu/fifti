import { getItem, setItem } from 'expo-secure-store';

import { createPreference } from '../preferences';

jest.mock('expo-secure-store', () => ({ getItem: jest.fn(), setItem: jest.fn() }));

const create = () => createPreference('deneme', ['system', 'light', 'dark']);
const fail = () => {
  throw new Error('Depo açılamadı');
};

beforeEach(() => {
  jest.mocked(getItem).mockReset().mockReturnValue(null);
  jest.mocked(setItem).mockReset();
});

test.each([
  [null, 'system'],
  ['dark', 'dark'],
  ['mor', 'system'],
  ['', 'system'],
])('saklanan değer %j ise seçim %s', (stored, expected) => {
  jest.mocked(getItem).mockReturnValue(stored);
  expect(create().get()).toBe(expected);
});

test('okuma başarısızsa ilk değer geçerlidir', () => {
  jest.mocked(getItem).mockImplementation(fail);
  expect(create().get()).toBe('system');
});

test('seçim saklanır ve dinleyenlere bildirilir', () => {
  const preference = create();
  const listener = jest.fn();
  const unsubscribe = preference.subscribe(listener);
  preference.set('dark');
  expect(preference.get()).toBe('dark');
  expect(setItem).toHaveBeenCalledWith('deneme', 'dark');
  expect(listener).toHaveBeenCalledTimes(1);

  unsubscribe();
  preference.set('light');
  expect(listener).toHaveBeenCalledTimes(1);
});

test('saklama başarısızsa seçim yine uygulanır', () => {
  jest.mocked(setItem).mockImplementation(fail);
  const preference = create();
  const listener = jest.fn();
  preference.subscribe(listener);
  preference.set('dark');
  expect(preference.get()).toBe('dark');
  expect(listener).toHaveBeenCalledTimes(1);
});

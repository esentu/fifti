import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import en from '@/i18n/en.json';

import { useForm } from '../use-form';

jest.mock('expo-localization', () => ({
  useLocales: () => [{ languageCode: 'en' }],
  useCalendars: () => [],
}));

const announced = jest
  .spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions')
  .mockImplementation(() => {});

beforeEach(() => announced.mockClear());

test('araya çizim girmeden iki dokunuş tek istek gönderir', async () => {
  const { result } = await renderHook(() => useForm());
  const request = jest.fn(async () => 'offline' as const);
  await act(async () => {
    const { submit } = result.current;
    await Promise.all([submit({}, request), submit({}, request)]);
  });
  expect(request).toHaveBeenCalledTimes(1);

  // Hatadan sonra yeniden denenebilir.
  await act(async () => result.current.submit({}, request));
  expect(request).toHaveBeenCalledTimes(2);
});

test('birden çok alan hatalıysa odak ve duyuru ilkine gider', async () => {
  const { result } = await renderHook(() => useForm());
  const name = { focus: jest.fn() };
  const email = { focus: jest.fn() };
  result.current.field('name').ref(name as never);
  result.current.field('email').ref(email as never);
  await act(async () =>
    result.current.submit(
      { email: 'field.email.required', name: 'field.memberName.required' },
      async () => null,
    ),
  );
  expect(name.focus).toHaveBeenCalledTimes(1);
  expect(email.focus).not.toHaveBeenCalled();
  expect(announced.mock.calls.map(([text]) => text)).toEqual([en.field.memberName.required]);
  expect(result.current.field('name').announceError).toBe(true);
  expect(result.current.field('email').announceError).toBe(false);
});

test('beklenmedik biçimde kopan istek genel hataya döner', async () => {
  const { result } = await renderHook(() => useForm());
  await act(async () => result.current.submit({}, () => Promise.reject(new Error('ham'))));
  expect(result.current.failure).toBe('unexpected');
  expect(result.current.busy).toBe(false);
});

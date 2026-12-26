import { act, renderHook } from '@testing-library/react-native';

import type { Household } from '@/lib/household';

import { useHomeState } from '../use-home';

const mockShow = jest.fn();
const mockRead = jest.fn();
const mockSession = {
  household: null as Household | null,
  startHomeRequest: () => mockShow,
};
jest.mock('@/session/use-household', () => ({ useHousehold: () => mockSession }));
jest.mock('@/lib/household', () => ({ getMyHousehold: () => mockRead() }));

test('ev ekranları kapandığında süren okumanın sonucu yok sayılır', async () => {
  let answer = (_result: object) => {};
  mockRead.mockImplementation(
    () => new Promise((resolve) => (answer = resolve)),
  );
  const { result, unmount } = await renderHook(() => useHomeState());
  await act(async () => result.current.refreshQuietly.current());
  expect(mockRead).toHaveBeenCalledTimes(1);
  await unmount();
  await act(async () => answer({ ok: true, household: null }));
  expect(mockShow).not.toHaveBeenCalled();
});

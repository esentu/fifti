import { act, renderHook } from '@testing-library/react-native';

import type { Household } from '@/lib/household';

import { useHomeState } from '../use-home';

const mockSession = {
  household: null as Household | null,
  show: jest.fn(),
  readHousehold: jest.fn(),
  keepNewName: () => (household: Household) => household,
};
jest.mock('@/session/use-household', () => ({ useHousehold: () => mockSession }));

test('ev ekranları kapandığında süren okumanın sonucu yok sayılır', async () => {
  let answer = (_result: object) => {};
  mockSession.readHousehold.mockImplementation(
    () => new Promise((resolve) => (answer = resolve)),
  );
  const { result, unmount } = await renderHook(() => useHomeState());
  await act(async () => result.current.refreshQuietly.current());
  expect(mockSession.readHousehold).toHaveBeenCalledTimes(1);
  await unmount();
  await act(async () => answer({ ok: true, household: null }));
  expect(mockSession.show).not.toHaveBeenCalled();
});

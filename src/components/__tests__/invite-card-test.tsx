import { render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import tr from '@/i18n/tr.json';
import type { Invite } from '@/lib/household';

import { InviteCard } from '../invite-card';

const mockReveal = jest.fn();
jest.mock('../screen', () => ({ useRevealField: () => mockReveal }));
jest.mock('expo-router', () => ({ useIsFocused: () => true }));
jest.mock('expo-localization', () => ({
  useLocales: () => [{ languageCode: 'tr' }],
  useCalendars: () => [],
}));
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => {} }));

const invite = { code: 'K7M4PX', status: 'active', expires_at: '2026-12-30T10:00:00Z' } as Invite;

test('E11: kart kısalınca mesaj yerinde kalır, görünür yere kayar ve bir kez okunur', async () => {
  const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
  const message = { key: 'error.renewHomeFull', tone: 'info' } as const;
  const card = (value: Invite | null, shown: typeof message | null) => (
    <InviteCard
      invite={value}
      message={shown}
      uncertain={false}
      renewing={false}
      locked={false}
      onRenew={() => {}}
    />
  );
  const { rerender } = await render(card(invite, null));
  expect(mockReveal).not.toHaveBeenCalled();
  await rerender(card(invite, message));
  expect(mockReveal).toHaveBeenCalledTimes(1);
  await rerender(card(null, message));
  expect(mockReveal).toHaveBeenCalledTimes(2);
  expect(screen.getByText(tr.error.renewHomeFull)).toBeTruthy();
  expect(screen.getByText(tr.home.invite.full)).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
  expect(say).toHaveBeenCalledTimes(1);
});

import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import tr from '@/i18n/tr.json';
import type { HomeMessage } from '@/hooks/use-home';
import type { Household } from '@/lib/household';

import { ManageHomeCard } from '../manage-home-card';

const mockReveal = jest.fn();
jest.mock('../screen', () => ({ useRevealField: () => mockReveal }));
jest.mock('expo-router', () => ({ useIsFocused: () => true }));
jest.mock('expo-localization', () => ({
  useLocales: () => [{ languageCode: 'tr' }],
  useCalendars: () => [],
}));
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => {} }));

const me = { member_id: 'a', display_name: 'Ada', is_me: true };
const other = { member_id: 'b', display_name: 'Can', is_me: false };
const card = (members: Household['members'], leaveMessage: HomeMessage | null) => (
  <ManageHomeCard
    household={{ id: 'ev', name: 'Ev', type: 'couple', members, invite: null }}
    busy={null}
    hasReward={false}
    onCheckReward={async () => null}
    leaveMessage={leaveMessage}
    deleteMessage={null}
    onLeave={() => {}}
    onDelete={() => {}}
  />
);

test('mesaj çıkınca ve kart kayınca ekranın görünen kısmına gelir', async () => {
  const message: HomeMessage = { place: 'leave', key: 'error.lastMember', tone: 'error' };
  const { rerender } = await render(card([me, other], null));
  expect(mockReveal).not.toHaveBeenCalled();
  await rerender(card([me, other], message));
  expect(mockReveal).toHaveBeenCalledTimes(1);
  // Ev tek kişilik görünür: davet kartı uzar, "Evi yönet" aşağı kayar.
  await rerender(card([me], message));
  expect(mockReveal).toHaveBeenCalledTimes(2);
  // Kişi sonra kendisi kaydırırsa ekran yerinden oynamaz.
  await rerender(card([me], message));
  expect(mockReveal).toHaveBeenCalledTimes(2);
});

test('işlem adları iki satıra inince açıklaması gibi sola yaslanır', async () => {
  await render(card([me, other], null));
  for (const label of [tr.homeLeave.action, tr.homeDelete.action]) {
    expect(StyleSheet.flatten(screen.getByText(label).props.style).textAlign).toBeUndefined();
  }
});

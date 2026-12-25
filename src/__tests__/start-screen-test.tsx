import { render, screen } from '@testing-library/react-native';
import { useLocales } from 'expo-localization';

import en from '@/i18n/en.json';
import tr from '@/i18n/tr.json';

import StartScreen from '../../app/index';

jest.mock('expo-localization', () => ({ useLocales: jest.fn() }));

const setDeviceLanguage = (languageCode: string) =>
  jest.mocked(useLocales).mockReturnValue([{ languageCode }] as unknown as ReturnType<typeof useLocales>);

describe('başlangıç ekranı', () => {
  test.each([
    ['tr', tr],
    ['en', en],
    ['de', en],
  ])('cihaz dili %s iken metinler doğru dilde', async (languageCode, texts) => {
    setDeviceLanguage(languageCode);

    await render(<StartScreen />);

    expect(screen.getByRole('header', { name: texts.start.title })).toBeTruthy();
    expect(screen.getByText(texts.start.subtitle)).toBeTruthy();
  });
});

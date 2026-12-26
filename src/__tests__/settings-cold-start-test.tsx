import { screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Appearance, StatusBar, StyleSheet } from 'react-native';

import en from '@/i18n/en.json';
import { darkColors } from '@/theme';

jest.mock('expo-localization', () => ({
  useLocales: () => [{ languageCode: 'tr' }],
  useCalendars: () => [],
}));
jest.mock('expo-secure-store', () => {
  // Seçimler uygulama yüklenirken okunur; görünümün sistem pencerelerine verildiği de burada izlenir.
  const { Appearance: appearance } = jest.requireActual('react-native');
  jest.spyOn(appearance, 'setColorScheme').mockImplementation(() => {});
  const stored: Record<string, string> = { 'fifti-appearance': 'dark', 'fifti-language': 'en' };
  return {
    getItem: (key: string) => stored[key] ?? null,
    // Oturum okunurken açılış ekranı kalır.
    getItemAsync: () => new Promise(() => {}),
  };
});

// Ayrı dosyada: seçimler yalnızca uygulama yüklenirken bir kez okunur.
test('telefon açık ve Türkçeyken ilk çizim seçilen renk ve dilde', async () => {
  expect(Appearance.setColorScheme).toHaveBeenCalledWith('dark');
  const statusBar = jest.spyOn(StatusBar, 'pushStackEntry');
  await renderRouter('./app');
  expect(screen.getByLabelText(en.common.loading)).toBeTruthy();
  const title = screen.getByRole('header', { name: en.start.title });
  expect(StyleSheet.flatten(title.props.style).color).toBe(darkColors.text);
  expect(statusBar.mock.calls[0][0]).toMatchObject({ barStyle: 'light-content' });
});

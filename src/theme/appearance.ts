import { Appearance, useColorScheme } from 'react-native';

import { createPreference, usePreference } from '@/lib/preferences';

const preference = createPreference('fifti-appearance', ['system', 'light', 'dark']);

export type AppearanceChoice = ReturnType<typeof preference.get>;

/** Uyarı pencereleri, klavye ve paylaşım menüsü de seçilen görünümde açılır. */
function applyToSystemViews(choice: AppearanceChoice) {
  Appearance.setColorScheme(choice === 'system' ? 'unspecified' : choice);
}

// İlk çizimden önce; "Telefonla aynı"da değiştirilecek bir şey yoktur.
if (preference.get() !== 'system') applyToSystemViews(preference.get());

export function setAppearance(choice: AppearanceChoice) {
  applyToSystemViews(choice);
  preference.set(choice);
}

export const useAppearanceChoice = () => usePreference(preference);

/** Ekranda geçerli olan görünüm */
export function useAppearance(): 'light' | 'dark' {
  const choice = useAppearanceChoice();
  const phone = useColorScheme() === 'dark' ? 'dark' : 'light';
  return choice === 'system' ? phone : choice;
}

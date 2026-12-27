import { act, render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import { AppText } from '../app-text';
import { ChoiceList } from '../choice-list';
import { LinkCard } from '../link-card';
import { OptionGrid } from '../option-grid';
import { TextField } from '../text-field';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const phone = (fontScale: number, width = 375) =>
  act(async () =>
    Dimensions.set({ window: { width, height: 667, scale: 2, fontScale } } as never),
  );
const limit = (text: string) => screen.getByText(text).props.maxFontSizeMultiplier;

test('yazı boyu değişince açık ekrandaki yazılar ve alanlar yeniden ölçülür', async () => {
  await phone(1);
  await render(
    <>
      <AppText>Metin</AppText>
      <AppText maxFontSizeMultiplier={1.5}>Menü</AppText>
      <TextField label="Adın" value="Ada" />
    </>,
  );
  expect([limit('Metin'), limit('Menü')]).toEqual([1, 1]);
  await phone(3.1);
  expect([limit('Metin'), limit('Menü')]).toEqual([3.1, 1.5]);
  expect(screen.getByLabelText('Adın').props.maxFontSizeMultiplier).toBe(3.1);
});

test('başlık, en uzun kelimesi satıra sığana kadar büyür', async () => {
  await phone(3.1);
  await render(
    <>
      <AppText variant="title">Ev kur</AppText>
      <AppText variant="title">Denemeevimiz</AppText>
      <AppText variant="heading">Bugün tamamlananlar</AppText>
      <AppText>tamamlananlar</AppText>
    </>,
  );
  expect(limit('Ev kur')).toBe(3.1);
  expect(limit('Denemeevimiz')).toBeGreaterThan(1.4);
  expect(limit('Denemeevimiz')).toBeLessThan(1.7);
  expect(limit('Bugün tamamlananlar')).toBeLessThan(2.2);
  // Başlık olmayan yazının kelimesi de bölünmez (#78).
  expect(limit('tamamlananlar')).toBeGreaterThan(2);
  expect(limit('tamamlananlar')).toBeLessThan(3.1);

  // Dar ekranda daha az büyür.
  const before = limit('Denemeevimiz');
  await phone(3.1, 320);
  expect(limit('Denemeevimiz')).toBeLessThan(before);
});

test('geniş ekranda içerik genişliği sınırlıdır; başlık ona göre büyür', async () => {
  const name = 'Denemeevimizdenemeevimiz';
  await phone(3.1, 900);
  await render(<AppText variant="title">{name}</AppText>);
  expect(limit(name)).toBeLessThan(1.3);
});

test('bağlantı kartında başlık, "›" işaretinin yerini de hesaba katar', async () => {
  // Telefonun sınırı araya girmesin diye çok büyük yazı
  await phone(9, 320);
  await render(
    <>
      <AppText variant="heading">Invite the second person</AppText>
      <LinkCard title="Invite the second one" body="Açıklama" onPress={() => {}} />
    </>,
  );
  const arrow = limit('›');
  expect(arrow).toBe(1.5);
  // Aynı kelime; aradaki fark işaretin en geniş hâli ve boşluktur.
  const share = limit('Invite the second one') / limit('Invite the second person');
  const card = 320 - 82;
  expect(share).toBeCloseTo((card - 16 - 15) / card);
});

test('#78: seçenek listesi ve kutularda kelimeler bölünmez', async () => {
  await phone(3.1);
  await render(
    <>
      <ChoiceList
        label="Kim?"
        options={[{ value: 'a', label: 'Housemates' }]}
        value={null}
        onChange={() => {}}
      />
      <OptionGrid
        label="Ne sıklıkta?"
        options={[
          { value: 'a', label: 'Her gün' },
          { value: 'b', label: 'Gerektiğinde çok uzunbirkelimeli' },
        ]}
        value="a"
        onChange={() => {}}
        columns={2}
        largeTextColumns={1}
      />
    </>,
  );
  // "Housemates" kalın yazıda 16 puntoda yaklaşık 88 punto; daire ve boşluklardan sonra 257 kalır.
  expect(limit('Housemates') * 88).toBeLessThan(257);
  // Kutuların yazısı aynı boydadır.
  expect(limit('Her gün')).toBe(limit('Gerektiğinde çok uzunbirkelimeli'));
  expect(limit('Her gün')).toBeLessThan(3.1);
});

# Tema

Tokenlar `src/theme/` altındadır ve tek kaynak orasıdır: `colors.ts`, `typography.ts`, `layout.ts`. Ekranlarda elle renk, yazı boyutu ya da boşluk yazılmaz.

## Marka
İki yarım daire bir bütün olur: solda mercan `#ff5b4a`, sağda mavi `#2d6cdf`. Sarı `#ffc531` küçük bir vurgudur.

- Mercan ve sarı açık zeminde metin için yeterli kontrast vermez. İkisi de **yalnızca süs** olarak kullanılır (logo, ev rozeti); taşıdıkları bilgi her zaman yanında metinle de yazar.
- Mercan ailesinden metin gerektiğinde koyu ton `danger` kullanılır: `#b8301f` (açık), `#ff9c8f` (koyu).
- Mavi, ana düğmenin zeminidir. Mavi metin için ayrı ton `link` vardır: `#2459bd` (açık), `#9dbcff` (koyu).

## Kontrast
WCAG 2.x oranları. Sınır metinde 4.5, arayüz öğesinde 3. Aynı çiftleri `src/theme/__tests__/contrast-test.ts` her kontrolde yeniden hesaplar.

| Ön | Zemin | Sınır | Açık | Koyu |
| --- | --- | --- | --- | --- |
| `text` | `background` | 4.5 | 16.03 | 16.58 |
| `text` | `surface` | 4.5 | 17.19 | 14.64 |
| `text` | `dangerSurface` | 4.5 | 15.03 | 13.86 |
| `text` | `highlightSurface` | 4.5 | 15.27 | 11.71 |
| `textMuted` | `background` | 4.5 | 6.06 | 8.58 |
| `textMuted` | `surface` | 4.5 | 6.50 | 7.58 |
| `link` | `background` | 4.5 | 6.04 | 9.62 |
| `link` | `surface` | 4.5 | 6.48 | 8.49 |
| `link` | `dangerSurface` | 4.5 | 5.66 | 8.04 |
| `danger` | `background` | 4.5 | 5.62 | 9.04 |
| `danger` | `surface` | 4.5 | 6.03 | 7.98 |
| `danger` | `dangerSurface` | 4.5 | 5.27 | 7.55 |
| `onPrimary` | `primary` | 4.5 | 4.85 | 4.85 |
| `onPrimary` | `primaryPressed` | 4.5 | 6.48 | 6.48 |
| `outline` | `background` | 3 | 3.58 | 4.99 |
| `outline` | `surface` | 3 | 3.84 | 4.40 |
| `primary` | `background` | 3 | 4.53 | 3.75 |
| `primary` | `surface` | 3 | 4.85 | 3.31 |

Süs olarak kullanılan marka renkleri (sınır aranmaz, bilgi olarak):

| Renk | Açık `background` | Açık `surface` | Koyu `background` | Koyu `surface` |
| --- | --- | --- | --- | --- |
| Mercan | 2.85 | 3.06 | 5.95 | 5.25 |
| Mavi | 4.53 | 4.85 | 3.75 | 3.31 |
| Sarı | 1.47 | 1.58 | 11.54 | 10.19 |

`overlay` panelin arkasındaki karartmadır; üstünde metin durmaz.

`divider` yalnızca süstür; kartı ya da alanı ayırt etmek için tek başına ona güvenilmez.

## Yazı
Telefonun kendi yazı tipi. Kullanım yerleri `typography.ts` içindeki açıklamalarda.

- Telefonun yazı büyütme ayarı kapatılmaz (`allowFontScaling` varsayılan kalır). Düğme ve alanlarda sabit yükseklik yerine `minHeight` kullanılır. Ekranlar %200 yazı boyutunda kaydırılarak kullanılabilmelidir.
- Üç istisna: davet kodu tek satırda kalsın diye `maxFontSizeMultiplier` 1.3; alt menü yazıları dört sekmeye sığacak kadar, en çok 1.5 (`alt-menu.md`; #67 ile, öncesinde üç sekmede sabit 1.5); satır ve karttaki "›" ile "⋯" başlığa yer bıraksın diye 1.5.
- `AppText` kullanan bütün yazılar, en uzun kelimesi satıra sığana kadar büyür; kelime ortasından bölünmez (`fit-words.ts`). Normal boyda da sığmayan boşluksuz ad alt satıra geçer. "Bugün" ve "Görevler" satırındaki görev adı da böyledir (`besideWidth`).
- Uygulama açıkken telefonun yazı boyu değişirse açık ekran da hemen değişir. Yazı için `AppText`, alan için `TextField` kullanılır; doğrudan `Text` kullanılırsa bu çalışmaz.

## Boşluk
Ekran kenarı `lg`, alanlar arası `lg`, etiket ile alan arası `sm`, kart içi `md`, kartlar arası `md`.

## Uygulama için gerekenler
- Tema başta telefonun ayarını izler; kişi "Fifti ayarları"ndan açık ya da koyu seçebilir (`ayarlar.md`, #37).
- Koyu temanın çalışması için `app.json` içindeki `userInterfaceStyle` değeri `light` yerine `automatic`, `app/_layout.tsx` içindeki `StatusBar` değeri `dark` yerine `auto` olmalıdır.

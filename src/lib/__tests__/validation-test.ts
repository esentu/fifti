import {
  normalizeName,
  validateEmail,
  validateExistingPassword,
  validateMemberName,
  validateNewPassword,
} from '../validation';

describe('ad kuralı (sunucudaki kısıtlarla aynı)', () => {
  test.each([
    ['', 'boş'],
    ['   ', 'yalnızca boşluk'],
    ['\u00a0\u3000', 'bölünmez ve geniş boşluk'],
    ['\u200b\u2060\ufeff', 'sıfır genişlikli'],
    ['\u3164', 'Hangul dolgu'],
    ['\u2800', 'boş Braille'],
    ['\u200d\ufe0f', 'yalnızca emoji birleştirici'],
    ['\u{e0041}', 'etiket karakteri'],
  ])('%j reddedilir (%s)', (name) => {
    expect(validateMemberName(name)).toBe('field.memberName.required');
  });

  test.each(['A', 'Tuğçe', 'Ali Can', '👨‍👩‍👧', '李', 'a'.repeat(20), '😀'.repeat(20)])(
    '%j kabul edilir',
    (name) => expect(validateMemberName(name)).toBeUndefined(),
  );

  test('21 kod noktası uzundur, emoji tek sayılır', () => {
    expect(validateMemberName('a'.repeat(21))).toBe('field.memberName.tooLong');
    expect(validateMemberName('😀'.repeat(21))).toBe('field.memberName.tooLong');
  });

  test('kenar boşluğu uzunluğa sayılmaz', () => {
    expect(validateMemberName(`  ${'a'.repeat(20)}\u200b `)).toBeUndefined();
  });

  test('ayrık yazılmış harf birleşik sayılır', () => {
    const decomposed = 'g\u0306'.repeat(20);
    expect(validateMemberName(decomposed)).toBeUndefined();
    expect(normalizeName(decomposed)).toBe('ğ'.repeat(20));
  });

  test('gönderilen adın yalnızca kenarları temizlenir', () => {
    expect(normalizeName('\u200b \u2060Ali  Can\u00a0\ufeff')).toBe('Ali  Can');
    expect(normalizeName('👨‍👩‍👧')).toBe('👨‍👩‍👧');
  });
});

describe('e-posta', () => {
  test.each(['', '  '])('%j boş sayılır', (email) => {
    expect(validateEmail(email)).toBe('field.email.required');
  });
  test.each(['ada', 'ada@', '@example.com', 'ada@example', 'a b@example.com', 'ada@example.', 'ada@@example.com'])(
    '%s eksik',
    (email) => expect(validateEmail(email)).toBe('field.email.invalid'),
  );
  test.each(['ada@example.com', ' ada+ev@mail.example.com.tr '])('%j geçerli', (email) => {
    expect(validateEmail(email)).toBeUndefined();
  });
});

describe('şifre', () => {
  test('kayıtta en az 8 karakter, boşluk da sayılır', () => {
    expect(validateNewPassword('')).toBe('field.password.required');
    expect(validateNewPassword('1234567')).toBe('field.password.tooShort');
    expect(validateNewPassword('        ')).toBeUndefined();
    expect(validateNewPassword('12345678')).toBeUndefined();
  });
  test('girişte uzunluk denetlenmez', () => {
    expect(validateExistingPassword('')).toBe('field.password.required');
    expect(validateExistingPassword('1')).toBeUndefined();
  });
});

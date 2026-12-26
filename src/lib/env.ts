/** Expo bu değerleri derlerken koda yerleştirir; bu yüzden adları tam yazılmalıdır. */
export function readSupabaseEnv() {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    const missing = [
      !url && 'EXPO_PUBLIC_SUPABASE_URL',
      !publishableKey && 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    ].filter(Boolean);
    throw new Error(
      `Supabase ayarı eksik: ${missing.join(', ')}. ` +
        '.env.example dosyasını .env adıyla kopyala, değerleri doldur ve "npx expo start" komutunu yeniden başlat.',
    );
  }
  return { url, publishableKey };
}

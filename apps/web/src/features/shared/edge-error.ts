// features/shared/edge-error.ts
// Edge Function çağrılarının (`supabase.functions.invoke`) döndürdüğü hata
// nesnesinden `{ error: '<kod>' }` gövdesini çıkaran ortak yardımcı.
// Edge Function çağıran feature'lar (ör. features/media/api.ts manage-media)
// paylaşır — kod tek yerde yaşar, kopya
// tutulmaz. Sözleşme: FunctionsHttpError'ın `context` alanı bir Response'tur;
// gövdesi json değilse ya da `error` alanı yoksa 'bilinmeyen' döner.
export async function edgeErrorCode(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response }).context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const body = (await ctx.json()) as { error?: string };
      if (body.error) return body.error;
    } catch {
      /* gövde json değilse aşağıya düş */
    }
  }
  return 'bilinmeyen';
}

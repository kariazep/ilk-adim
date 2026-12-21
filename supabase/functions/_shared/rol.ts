// G38 Task 5 (docs/plans/38-destek-oturumu.md) — EF rol bağlamının TEK
// çözüm noktası. Ölçüm (`grep -rn "async function resolveRole"
// supabase/functions/` → 9; `await resolveRole(` → 17): 9 yerel `resolveRole`
// kopyası (17 çağrı noktası) + silinen yazı taslağı programının
// `fetchActiveRole`'ü bu tek yardımcıya taşındı. (Spec §5'in "17" sayısı KOPYA
// değil ÇAĞRI sayısıdır.)
//
// `userId` parametresi YOKTUR: `ef_rol_baglami` kimliği `auth.uid()`ten
// alır (userClient'ın Authorization başlığı). Tek round-trip: rol bağlamı
// tek RPC'de çözülür; Y3-2a'dan beri RPC yalnız üyelik dalını taşır ve
// dönüşü TAM iki anahtardır (`role` + `kaynak`).
//
// BU DOSYA Deno'ya özgüdür (npm: URL tip import'u) — vitest'ten import
// EDİLMEZ; saf karar mantığı kardeş modül `rol-mantik.ts`'tedir ve
// apps/web/tests/functions/rol-mantik.test.ts oradan import eder.
//
// `SupabaseClient` tip import'u `_shared/idempotency.ts`teki AYNI kalıptır
// (`import type`, sürüm sabitli `npm:` belirteci).
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';
import { rolNormalize, type RolBaglami } from './rol-mantik.ts';

// Hata davranışı BİLİNÇLİ olarak değişti (G38): eski yerel gövdeler sorgu
// hatasında `null` döndürüp sessizce `yetkisiz` üretiyordu. Gerçek bir RPC
// arızası artık FIRLAR — EF'lerin üst-düzey catch'i 500 `bilinmeyen` +
// yerel hata günlüğü kaydı üretir. Yetki gevşemesi YOKTUR: `role === null` yolu
// (üyelik yok, oturum yok) aynen mevcut `yetkisiz` dalına düşer.
//
// TEK İSTİSNA — `lottery-report`: o EF'in `handleRequest`'inde sarmalayıcı
// try/catch YOKTUR (`Deno.serve(async (req) => corsUygula(await
// handleRequest(req), req));` — fırlarsa `corsUygula` HİÇ koşmaz, yanıt CORS
// başlıksız ham 500 olur) ve yerel hata günlüğü işlevi ithal edilmemiştir; bu
// yüzden ORADA çağrı YEREL bir try/catch ile sarılır (Task 6 Step 3c).
export async function resolveRole(userClient: SupabaseClient, organizationId: string): Promise<RolBaglami> {
  const { data, error } = await userClient.rpc('ef_rol_baglami', { p_org: organizationId });
  if (error) throw error;

  const satir = data as { role?: string | null; kaynak?: string | null } | null;
  return {
    role: rolNormalize(satir?.role),
    kaynak: satir?.kaynak === 'uyelik' ? 'uyelik' : null,
  };
}

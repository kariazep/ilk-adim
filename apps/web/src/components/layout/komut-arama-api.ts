// components/layout/komut-arama-api.ts — G86-A (görev kartı G86-A/Sonnet-B,
// plan docs/superpowers/plans/2026-09-22-g86-kucuk-supurme.md "Arayüzler"
// A-B). Komut kutusunun (⌘K) TEK birleşik arama RPC'sinin (`search_komut_
// kutusu`, Sonnet-A migration'ı) istemci sarmalayıcısı — features/*/api.ts
// kalıbı (`supabase.rpc(...)` + `if (error) throw new Error(error.message)`,
// bkz. features/attendance-alerts/api.ts). Dönüş `komutAramaSonucuSchema.
// parse` ile doğrulanır (sunucunun jsonb şeklini RUNTIME'da da sabitler).
import { supabase } from '../../lib/supabase';
import { komutAramaSonucuSchema, type KomutAramaBolumu, type KomutAramaSonucu } from '@shared/komut-arama';

export const komutAramaKeys = {
  ara: (orgId: string, sorgu: string, kampus: string, bolumlerAnahtari: string) =>
    ['org', orgId, 'komut-arama', sorgu, kampus, bolumlerAnahtari] as const,
};

export async function fetchKomutArama(
  orgId: string,
  varyantlar: string[],
  locationId: string | undefined,
  bolumler: KomutAramaBolumu[],
): Promise<KomutAramaSonucu> {
  const { data, error } = await supabase.rpc('search_komut_kutusu', {
    p_org: orgId,
    p_varyantlar: varyantlar,
    p_location_id: locationId ?? null,
    p_bolumler: bolumler,
  });
  if (error) throw new Error(error.message);
  return komutAramaSonucuSchema.parse(data);
}

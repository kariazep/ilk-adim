// packages/shared/src/lottery-beacon.ts — G41 Kura v2 Görev 15 düzeltme
// turu 1 (B1, kontrolör kararı — YÜKSEK). drand quicknet zincir hash'inin
// TEK KANONİK kaynağı (§5.3 md.2): `52db9ba70e0cc0f6eaf7803dd07447a1f5477735
// fd3f661792ba94600c84e971`. `apps/web` (routes/lottery/draw.tsx — kilitli
// panelin "drand turunu görüntüle" bağlantısı) BURADAN import eder.
//
// EF kopyaları (`supabase/functions/_shared/beacon.ts:DRAND_CHAIN_HASH`,
// `supabase/functions/lottery-report/sozlesme.ts:DRAND_CHAIN_HASH_KOPYA`)
// BU DOSYAYI İTHAL EDEMEZ (Deno'nun göreli import'larda ZORUNLU tuttuğu
// `.ts` uzantısı + `@shared/*` alias'ının Deno çalışma zamanında hiç
// TANIMLI OLMAMASI — o iki dosyanın KENDİ başlık yorumları AYNEN) — ikisi
// de KENDİ yerel literal kopyalarını taşımaya devam eder; sürüklenmeye
// karşı TEK bekçi `tests/shared/lottery-beacon.test.ts`teki üç-yönlü parite
// testidir (bu modül + `_shared/beacon.ts` + `lottery-report/sozlesme.ts`
// AYNI URL'i üretmeli).
export const DRAND_CHAIN_HASH = '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971';

/**
 * drand doğrulama bağlantısı — `https://api.drand.sh/v2/chains/{hash}/rounds/{round}`
 * (§5.3 md.2 AYNEN, `_shared/beacon.ts:beaconRelayUrls`'in İLK elemanıyla
 * bire bir). `round` yoksa (kuramsal — `locked` bir kurada `beacon_round`
 * HER ZAMAN doludur, §5.2 md.6) `null` — çağıran bunu '—' ile karşılar.
 */
export function drandRoundUrl(round: number | string | null | undefined): string | null {
  if (round === null || round === undefined || round === '') return null;
  return `https://api.drand.sh/v2/chains/${DRAND_CHAIN_HASH}/rounds/${round}`;
}

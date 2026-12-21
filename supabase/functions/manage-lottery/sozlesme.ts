// supabase/functions/manage-lottery/sozlesme.ts — G41 Kura v2 Görev 11
// düzeltme turu 1 (B6, kontrolör kararı). `index.ts`'in SAF (yan etkisiz)
// sözleşme mantığı buraya çıkarıldı: hata kodu eşleme (§4.7), lock
// idempotency anahtarı türetimi, draw kapıları (§5.4 md.1-2) ve beacon/salon
// dal seçimi (§5.3 md.2-3).
//
// ⚠ DENO'SUZ SAF TS (`_shared/beacon.ts` İLE AYNI ilke) — `Deno.*`/`npm:`
// HİÇ KULLANILMAZ; bu yüzden `index.ts` (Deno runtime) KADAR vitest
// (Node/jsdom) de bu dosyayı DOĞRUDAN İTHAL EDİP saf-fonksiyon testi
// yazabilir (apps/web/tests/features/manage-lottery-sozlesme.test.ts).
//
// ⚠ SIFIR İÇE AKTARMA (BİLEREK) — bu dosya `_shared/beacon.ts`den HİÇBİR
// ŞEY İTHAL ETMEZ, DURAĞAN parça aşağıda YEREL olarak yeniden tanımlanır
// (`BeaconDalGirdisi`): Deno'nun yerel/göreli import'larda ZORUNLU tuttuğu
// `.ts` uzantısı, apps/web'in tsconfig'inde `allowImportingTsExtensions`
// AÇIK OLMADIĞI için `tsc --noEmit`i (bu dosya vitest üzerinden ORAYA da
// pulled-in olduğundan) BAŞARISIZ kılar — proje-geneli bir tsconfig
// gevşetmesi yerine (kapsam dışı, riskli) bu KÜÇÜK/SABİT parça yerel
// kopyalanır. `EfYanit` zaten `_shared/idempotency.ts`nin
// `IdempotentResponse`'uyla YAPISAL OLARAK AYNI (iki alan: status/body),
// `index.ts` ikisini birbirinin yerine sorunsuz kullanır (o modül BİLEREK
// İTHAL EDİLMEZ — npm: tip importu taşır).
export interface EfYanit {
  status: number;
  body: Record<string, unknown>;
}

// §4.7 hata kodu tablosu (Y2-2: SQL artık abonelik, özellik ve plan-sınırı
// kodlarını fırlatmadığından o üç kod çıkarıldı) + G41 Görev 11 düzeltme turu
// 1 B4 EKLERİ
// (`aile_grubu_bulunamadi`/`zaten_grupta` — `save_family_group`nin TK-H kod
// ailesi, 20260829140000_g41_tanim_rpc.sql:1532/1567/1597/1608).
export const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  gecersiz_idempotency_key: 400,
  idempotency_gerekli: 400,
  kura_bulunamadi: 404,
  basvuru_bulunamadi: 404,
  sinif_bulunamadi: 404,
  aile_grubu_bulunamadi: 404,
  kura_kilitli: 409,
  kura_onaylandi: 409,
  kura_onaysiz: 409,
  gecersiz_durum: 409,
  zaten_kayitli: 409,
  zaten_grupta: 409,
  donem_kurasi_var: 409,
  havuz_bos: 409,
  toren_saati_gelmedi: 409,
  toren_saati_gecti: 409,
  erteleme_araligi: 400,
  beacon_suresi_dolmadi: 409,
  salon_gerekli: 400,
  sinif_dolu: 409,
  yedek_yok: 409,
  yedek_bilet_sigmaz: 409,
  kilit_dogrulama: 409,
  gecersiz_payload: 500,
  kod_uretilemedi: 500,
  // EF-üretimi (RPC'den DEĞİL — beacon.ts'in sınıflandırdığı relay sonucu).
  beacon_erisilemedi: 503,
  beacon_tutarsiz: 409,
};

// B10 (düzeltme turu 1, kontrolör kararı) — anahtarlar UZUNLUĞA GÖRE AZALAN
// sırada denenir (bir kısa kodun, gelecekte eklenebilecek daha uzun/daha
// özgül bir kodun ÖN EKİ olduğu senaryoda yanlış eşleşmeyi önler) +
// `startsWith(k) || startsWith(k+':')` (yalnız `includes` DEĞİL — mesajın
// TAM BAŞINDA olmalı, cümle içinde GEÇMESİ yetmez; ':' soneki TS motor
// twin'inin `'gecersiz_payload: <bağlam>'` biçimini de kapsar — kontrolör
// eki: "TS motor hataları 'gecersiz_payload: bağlam' tek dize — tüketici
// startsWith ile eşleştirir").
const KODLAR_UZUNLUGA_GORE_AZALAN = Object.keys(ERROR_STATUS).sort((a, b) => b.length - a.length);

export function esdegerKod(message: string): string {
  return (
    KODLAR_UZUNLUGA_GORE_AZALAN.find((k) => message.startsWith(k) || message.startsWith(`${k}:`)) ?? 'bilinmeyen'
  );
}

// PostgREST `error.details` — herhangi bir RPC'nin `using detail = <json>`
// ile ürettiği JSON'u yanıt gövdesine `details` olarak TAŞIR.
//
// G41 Kura v2 Görev 16 düzeltme turu 1 (B4, kontrolör kararı) — bu geçirim
// ÖNCEDEN yalnız `code === 'kilit_dogrulama'` (dizi şekilli detay) iken
// KOD-BAĞIMSIZ hâle getirildi: `promote_reserve`nin `sinif_dolu`
// (`{bekleyen_atanmis}`) ve `yedek_bilet_sigmaz` (`{family_no,needed,
// available}`) detayları — TEK-OBJE şekilli, `kilit_dogrulama`nın DİZİ
// şeklinden FARKLI — artık AYNI YOLDAN geçer (istemcinin `apps/web/src/
// features/lottery/api.ts:LotteryDetailError`ı zaten bu genel `details`
// alanını okuyacak şekilde İLERİ-UYUMLU yazılmıştı, bkz. Görev 16 raporu).
// `kilit_dogrulama` davranışı AYNEN (JSON.parse bir dizi string'i yine
// dizi üretir) — bu değişiklik yalnız KOŞULU genişletir, dönüşüm mantığını
// DEĞİŞTİRMEZ. `error.details` JSON DEĞİLSE (beklenmez, savunma) düz
// hataya düşülür — hiçbir kod BUNDAN etkilenmez.
export function errorResult(error: { message: string; details?: string | null }): EfYanit {
  const code = esdegerKod(error.message);
  const status = ERROR_STATUS[code] ?? 500;

  if (typeof error.details === 'string' && error.details.length > 0) {
    try {
      return { status, body: { error: code, details: JSON.parse(error.details) } };
    } catch {
      // detail JSON çözümlenemezse (beklenmez, savunma) düz hataya düş.
    }
  }

  return { status, body: { error: code } };
}

// §4.6 tablosu — lock anahtarı `${key}:${lock_no}`. Düzeltme turu 1 B1
// (YÜKSEK): `lock_no` istemciden ASLA okunmaz — `index.ts` bu değeri
// userClient (RLS staff) ile SUNUCUDA okuyup buraya geçirir (bir istemci,
// KENDİ taşıdığı bayat/uydurma bir `lock_no` göndererek `unlock`tan sonra
// eski/artık geçersiz bir `lock` yanıtını YENİDEN OYNATABİLİRDİ — bileşik
// anahtarın TÜM güvencesi bu değerin SUNUCU taraflı doğruluğuna dayanır).
export function lockIdempotencyStorageKey(clientKey: string, serverLockNo: number): string {
  return `${clientKey}:${serverLockNo}`;
}

// Düzeltme turu 2 (Y1, kontrolör kararı) — `_shared/idempotency.ts`nin
// `UUID_PATTERN`i KATI hâline DÖNDÜ (yalnız çıplak UUID); `withIdempotency`
// artık AYRI bir `storageKey` parametresi alıyor (istemci başlığı HER ZAMAN
// katı desenle doğrulanır, saklama İSTENİRSE farklı bir anahtarla yapılır).
// Bu, HAFİF bir yerel ön-kontrol — TEK amacı bariz bozuk bir istemci
// başlığı (ör. sunucu-türetilmiş `:<lock_no>` sonekini TAKLİT eden) için
// aşağıdaki `lock_no` SELECT'ini BOŞA ÇIKARMAMAK ve bu davranışın vitest'te
// DOĞRUDAN test edilebilmesini sağlamak (`_shared/idempotency.ts` Deno-only,
// vitest'e İTHAL EDİLEMEZ — dosya başı "SIFIR İÇE AKTARMA" notu). YETKİLİ/
// TEK biçim doğrulaması HER ZAMAN `withIdempotency`nin kendi katı
// `isValidIdempotencyKey`idir — bu yalnız erken-red/netlik katmanıdır,
// TEK güvenlik sınırı DEĞİLDİR (savunma derinliği, ÜÇ KAPI gölgelemesi
// gibi bilinçli bir katman — kontrolöre raporlandı).
export function idempotencySonekVarMi(key: string): boolean {
  return key.includes(':');
}

// Düzeltme turu 2 (B1 artığı, kontrolör kararı) — `lock` dalında `lock_no`
// RLS okuması satır DÖNDÜRMEZSE (kura bulunamadı/erişim reddi/silinmiş)
// artık SESSİZCE 0'a DÜŞÜLMEZ: bu durum 409 `gecersiz_durum` ile açıkça
// reddedilir (EF genellikle NEDENİ bilmez — RLS reddi mi, gerçekten yok mu
// — bu yüzden jenerik ama DÜRÜST bir "durum geçersiz" kodu döner, RPC'nin
// KENDİ kapılarının vereceği daha özgül bir kodu TAKLİT ETMEYE ÇALIŞMAZ).
export type LockKeyKarari = { ok: true; storageKey: string } | { ok: false; status: number; error: string };

export function lockStorageKeyDegerlendir(
  clientKey: string,
  lockRow: { lock_no: number } | null,
): LockKeyKarari {
  if (!lockRow || typeof lockRow.lock_no !== 'number') {
    return { ok: false, status: 409, error: 'gecersiz_durum' };
  }
  return { ok: true, storageKey: lockIdempotencyStorageKey(clientKey, lockRow.lock_no) };
}

// ── §5.4 md.1-2 draw KAPILARI (durum makinesi + saat) ──────────────────
// Tek RLS SELECT'in (status, ceremony_at, beacon_round) SAF değerlendirmesi
// — düzeltme turu 1 B2 (kontrolör kararı): `set_stage('baslatildi')` YALNIZ
// bu kapılardan SONRA çağrılır (önceden set_stage HER draw denemesinde İLK
// adımdı — geçersiz bir denemede BİLE `ceremony_stage`i 'baslatildi'ya
// çekiyordu, personel törenle hiç başlamamışken tören ekranı yanlış evre
// gösterebilirdi).
export interface DrawGateRow {
  status: string;
  ceremony_at: string | null;
  beacon_round: number | null;
}

export type DrawGateSonuc =
  | { ok: true; beaconRound: number; ceremonyAtMs: number }
  | { ok: false; status: number; error: string };

export function drawKapilariDegerlendir(row: DrawGateRow | null, nowMs: number): DrawGateSonuc {
  if (!row) return { ok: false, status: 404, error: 'kura_bulunamadi' };
  if (row.status === 'drawn') return { ok: false, status: 409, error: 'kura_kilitli' };
  if (row.status === 'approved') return { ok: false, status: 409, error: 'kura_onaylandi' };
  if (row.status !== 'locked') return { ok: false, status: 409, error: 'gecersiz_durum' };
  // B9 (düzeltme turu 1) — alanlar null İSE 404 DEĞİL 409 gecersiz_durum:
  // status='locked' olduğu halde beacon_round/ceremony_at eksikse bu bir
  // VERİ TUTARSIZLIĞIDIR — "kura bulunamadı" (404) YANLIŞ bir teşhis olurdu
  // (kayıt zaten bulundu, yalnız beklenmeyen bir şekilde eksik).
  if (row.beacon_round == null || !row.ceremony_at) {
    return { ok: false, status: 409, error: 'gecersiz_durum' };
  }
  const ceremonyAtMs = new Date(row.ceremony_at).getTime();
  if (nowMs < ceremonyAtMs) return { ok: false, status: 409, error: 'toren_saati_gelmedi' };
  return { ok: true, beaconRound: row.beacon_round, ceremonyAtMs };
}

// ── §5.3 md.2-3 beacon/salon DAL SEÇİMİ ─────────────────────────────────
export function sinifKoduBirlesik(siniflar: readonly string[]): string {
  // ≤200 karakter, ham exception metni/URL YOK — yalnız kısa sınıf kodları
  // virgülle birleştirilir (kontrolör eki).
  return siniflar.join(',').slice(0, 200);
}

export type BeaconDalKarari =
  | { yol: 'drand'; beaconSignature: string }
  | { yol: 'salon'; beaconError: string }
  | { yol: 'reddet'; status: number; error: string; beaconError: string };

// Yerel eşdeğer tip — `_shared/beacon.ts`'in `BeaconSonuc`'uyla (
// `BeaconBasarili | BeaconBasarisiz`) YAPISAL OLARAK AYNI; yukarıdaki
// "SIFIR İÇE AKTARMA" gerekçesiyle BURADA YENİDEN TANIMLANIR. TypeScript'in
// YAPISAL tiplemesi sayesinde `index.ts`nin GERÇEK `BeaconSonuc` değerini
// (beacon.ts'ten) buraya geçirmesi VE bu fonksiyonun dönüşünü index.ts'te
// sorunsuz kullanması için EK bir dönüşüm/cast GEREKMEZ.
export type BeaconDalGirdisi =
  | { signature: string }
  | { hata: 'beacon_erisilemedi' | 'beacon_tutarsiz'; siniflar: readonly string[] };

// B3 (düzeltme turu 1, kontrolör kararı — spec kazanır): "salon kestirmesi"
// (fetch'i TAMAMEN ATLAMA) KALDIRILDI — relay'ler HER ZAMAN denenir; salon
// dalı YALNIZ fetch başarısız OLDUĞUNDA ∧ tören saatinden 10 dk geçtiğinde
// ∧ entropi verildiğinde devreye girer (§5.3 md.2-3 AYNEN — "entropi
// verilmişse yalnız ek girdi olarak geçer", drand başarısı ZORUNLU yol).
export function beaconDaliSec(
  sonuc: BeaconDalGirdisi,
  opts: { salonEntropyProvided: boolean; nowMs: number; ceremonyAtMs: number; salonEsikMs: number },
): BeaconDalKarari {
  if ('signature' in sonuc) return { yol: 'drand', beaconSignature: sonuc.signature };

  const salonUygun = opts.salonEntropyProvided && opts.nowMs >= opts.ceremonyAtMs + opts.salonEsikMs;
  const kod = sinifKoduBirlesik(sonuc.siniflar);

  if (salonUygun) return { yol: 'salon', beaconError: kod };
  return { yol: 'reddet', status: ERROR_STATUS[sonuc.hata] ?? 500, error: sonuc.hata, beaconError: kod };
}

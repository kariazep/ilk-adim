// apps/web/tests/features/manage-lottery-sozlesme.test.ts — G41 Kura v2
// Görev 11 düzeltme turu 1 (B6, kontrolör kararı).
// `supabase/functions/manage-lottery/sozlesme.ts` BİLEREK Deno'suz saf
// TS'tir (`_shared/beacon.ts` İLE AYNI ilke) — bu yüzden gerçek EF çalışma
// zamanına (Deno) hiç ihtiyaç DUYMADAN doğrudan İTHAL EDİLİP saf-fonksiyon
// testleri yazılabilir: hata kodu eşleme (`errorResult`/`esdegerKod`, §4.7 +
// düzeltme turu 1 B4 EKLERİ + `details` geçirimi), lock idempotency anahtar
// türetimi (B1), draw kapıları (B2/B9) ve beacon/salon dal seçimi (B3).
// Ağa/DB'ye HİÇ ÇIKILMAZ — TÜMÜ saf fonksiyon girdi/çıktısı.
import { describe, it, expect } from 'vitest';
import {
  ERROR_STATUS,
  errorResult,
  esdegerKod,
  idempotencySonekVarMi,
  lockIdempotencyStorageKey,
  lockStorageKeyDegerlendir,
  drawKapilariDegerlendir,
  beaconDaliSec,
  type DrawGateRow,
} from '../../../../supabase/functions/manage-lottery/sozlesme';
import type { BeaconSonuc } from '../../../../supabase/functions/_shared/beacon';

describe('errorResult / esdegerKod — §4.7 hata eşleme', () => {
  it('bilinen bir kodu TAM eşleşmede status+body.error olarak döner', () => {
    expect(errorResult({ message: 'kura_kilitli' })).toEqual({ status: 409, body: { error: 'kura_kilitli' } });
    expect(errorResult({ message: 'yetkisiz' })).toEqual({ status: 401, body: { error: 'yetkisiz' } });
  });

  it('B4 (düzeltme turu 1) — save_family_group\'un TK-H kod ailesi EF haritasında', () => {
    expect(ERROR_STATUS.aile_grubu_bulunamadi).toBe(404);
    expect(ERROR_STATUS.zaten_grupta).toBe(409);
    expect(errorResult({ message: 'aile_grubu_bulunamadi' })).toEqual({
      status: 404,
      body: { error: 'aile_grubu_bulunamadi' },
    });
    expect(errorResult({ message: 'zaten_grupta' })).toEqual({ status: 409, body: { error: 'zaten_grupta' } });
  });

  it('bilinmeyen bir mesaj 500 bilinmeyen döner', () => {
    expect(errorResult({ message: 'hic-bir-koda-benzemeyen-hata' })).toEqual({
      status: 500,
      body: { error: 'bilinmeyen' },
    });
  });

  it('B10 (düzeltme turu 1) — kod mesajın TAM BAŞINDA olmalı: yalnız CÜMLE İÇİNDE geçmesi ARTIK yetmez (includes → startsWith)', () => {
    // "kura_kilitli" mesajın SONUNDA geçiyor ama BAŞINDA değil — önceki
    // `includes` kalıbı bunu YANLIŞLIKLA eşleştirirdi, `startsWith` etmez.
    expect(errorResult({ message: 'bir hata oldu: kura_kilitli' })).toEqual({
      status: 500,
      body: { error: 'bilinmeyen' },
    });
  });

  it("B10 — ':' soneki TS motor twin'inin 'kod: bağlam' biçimini kapsar", () => {
    expect(errorResult({ message: 'gecersiz_payload: dagitim rules.balance eksik' })).toEqual({
      status: 500,
      body: { error: 'gecersiz_payload' },
    });
  });

  it("kilit_dogrulama — error.details GEÇERLİ JSON dizisiyse yanıt gövdesine 'details' olarak taşınır", () => {
    const detaylar = [{ kod: 'havuz_bos' }, { kod: 'yas_grubu_yok', candidate_ids: ['a', 'b'] }];
    const sonuc = errorResult({ message: 'kilit_dogrulama', details: JSON.stringify(detaylar) });
    expect(sonuc).toEqual({ status: 409, body: { error: 'kilit_dogrulama', details: detaylar } });
  });

  it('kilit_dogrulama — error.details BOZUK JSON ise (beklenmez, savunma) düz hataya düşer (details ALANI YOK)', () => {
    const sonuc = errorResult({ message: 'kilit_dogrulama', details: 'bu-json-degil{{{' });
    expect(sonuc).toEqual({ status: 409, body: { error: 'kilit_dogrulama' } });
    expect(Object.keys(sonuc.body)).not.toContain('details');
  });

  it('kilit_dogrulama — error.details YOKSA/boşsa da düz hataya düşer', () => {
    expect(errorResult({ message: 'kilit_dogrulama' })).toEqual({ status: 409, body: { error: 'kilit_dogrulama' } });
    expect(errorResult({ message: 'kilit_dogrulama', details: '' })).toEqual({
      status: 409,
      body: { error: 'kilit_dogrulama' },
    });
  });

  // G41 Kura v2 Görev 16 düzeltme turu 1 (B4, kontrolör kararı) — `details`
  // geçirimi ARTIK KOD-BAĞIMSIZ: `promote_reserve`/`enroll_application`ın
  // `using detail=` ile ürettiği TEK-OBJE şekilli (kilit_dogrulama'nın DİZİ
  // şeklinden FARKLI) detaylar da AYNI yoldan geçer.
  it("sinif_dolu — error.details GEÇERLİ JSON objesiyse (bekleyen_atanmis) yanıt gövdesine 'details' olarak taşınır", () => {
    const detay = { bekleyen_atanmis: 3 };
    const sonuc = errorResult({ message: 'sinif_dolu', details: JSON.stringify(detay) });
    expect(sonuc).toEqual({ status: 409, body: { error: 'sinif_dolu', details: detay } });
  });

  it("yedek_bilet_sigmaz — error.details GEÇERLİ JSON objesiyse (family_no,needed,available) yanıt gövdesine 'details' olarak taşınır", () => {
    const detay = { family_no: 4, needed: 2, available: 1 };
    const sonuc = errorResult({ message: 'yedek_bilet_sigmaz', details: JSON.stringify(detay) });
    expect(sonuc).toEqual({ status: 409, body: { error: 'yedek_bilet_sigmaz', details: detay } });
  });

  it('sinif_dolu — error.details YOKSA (ör. enroll_application v1 dalı) details ALANI YOK', () => {
    const sonuc = errorResult({ message: 'sinif_dolu' });
    expect(sonuc).toEqual({ status: 409, body: { error: 'sinif_dolu' } });
    expect(Object.keys(sonuc.body)).not.toContain('details');
  });

  it('esdegerKod doğrudan çağrıda AYNI kuralları uygular', () => {
    expect(esdegerKod('salon_gerekli')).toBe('salon_gerekli');
    expect(esdegerKod('toren_saati_gelmedi')).toBe('toren_saati_gelmedi');
    expect(esdegerKod('tamamen-alakasiz-mesaj')).toBe('bilinmeyen');
  });
});

describe('lockIdempotencyStorageKey — B1 (düzeltme turu 1, YÜKSEK)', () => {
  it('{key}:{lock_no} biçimini AYNEN üretir', () => {
    expect(lockIdempotencyStorageKey('3fa85f64-5717-4562-b3fc-2c963f66afa6', 0)).toBe(
      '3fa85f64-5717-4562-b3fc-2c963f66afa6:0',
    );
    expect(lockIdempotencyStorageKey('3fa85f64-5717-4562-b3fc-2c963f66afa6', 7)).toBe(
      '3fa85f64-5717-4562-b3fc-2c963f66afa6:7',
    );
  });
});

describe('idempotencySonekVarMi — düzeltme turu 2 (Y1, hafif yerel ön-kontrol)', () => {
  it("':' içeren bir başlık için true döner (bariz bozuk/taklit)", () => {
    expect(idempotencySonekVarMi('3fa85f64-5717-4562-b3fc-2c963f66afa6:5')).toBe(true);
    expect(idempotencySonekVarMi(':')).toBe(true);
  });

  it("':' İÇERMEYEN bir başlık için false döner (çıplak UUID VEYA başka bir bozuk biçim — YETKİLİ karar burada VERİLMEZ, yalnız _shared/idempotency.ts'in katı UUID_PATTERN'i verir)", () => {
    expect(idempotencySonekVarMi('3fa85f64-5717-4562-b3fc-2c963f66afa6')).toBe(false);
    expect(idempotencySonekVarMi('bariz-bozuk-ama-iki-nokta-ustu-siz')).toBe(false);
  });
});

describe('lockStorageKeyDegerlendir — düzeltme turu 2 (B1 artığı, kontrolör kararı)', () => {
  it('RLS SELECT satır DÖNDÜRMEZSE (null) SESSİZCE 0 DEĞİL, 409 gecersiz_durum', () => {
    expect(lockStorageKeyDegerlendir('3fa85f64-5717-4562-b3fc-2c963f66afa6', null)).toEqual({
      ok: false,
      status: 409,
      error: 'gecersiz_durum',
    });
  });

  it("lock_no sayı DEĞİLSE (savunma, beklenmez) de 409 gecersiz_durum", () => {
    expect(
      lockStorageKeyDegerlendir('3fa85f64-5717-4562-b3fc-2c963f66afa6', {
        lock_no: 'bozuk' as unknown as number,
      }),
    ).toEqual({ ok: false, status: 409, error: 'gecersiz_durum' });
  });

  it('geçerli bir satır VARSA ok:true + lockIdempotencyStorageKey İLE AYNI storageKey döner', () => {
    expect(lockStorageKeyDegerlendir('3fa85f64-5717-4562-b3fc-2c963f66afa6', { lock_no: 3 })).toEqual({
      ok: true,
      storageKey: '3fa85f64-5717-4562-b3fc-2c963f66afa6:3',
    });
  });

  it('lock_no=0 (ilk kilit denemesi) DA geçerli sayılır', () => {
    expect(lockStorageKeyDegerlendir('3fa85f64-5717-4562-b3fc-2c963f66afa6', { lock_no: 0 })).toEqual({
      ok: true,
      storageKey: '3fa85f64-5717-4562-b3fc-2c963f66afa6:0',
    });
  });
});

describe('drawKapilariDegerlendir — B2/B9 (düzeltme turu 1)', () => {
  const NOW = new Date('2027-05-20T10:00:00Z').getTime();
  const GECMIS = '2027-05-20T09:00:00Z'; // NOW'dan ÖNCE
  const GELECEK = '2027-05-20T11:00:00Z'; // NOW'dan SONRA

  it('satır bulunamazsa (null) 404 kura_bulunamadi', () => {
    expect(drawKapilariDegerlendir(null, NOW)).toEqual({ ok: false, status: 404, error: 'kura_bulunamadi' });
  });

  it("status='drawn' → 409 kura_kilitli", () => {
    const row: DrawGateRow = { status: 'drawn', ceremony_at: GECMIS, beacon_round: 5 };
    expect(drawKapilariDegerlendir(row, NOW)).toEqual({ ok: false, status: 409, error: 'kura_kilitli' });
  });

  it("status='approved' → 409 kura_onaylandi", () => {
    const row: DrawGateRow = { status: 'approved', ceremony_at: GECMIS, beacon_round: 5 };
    expect(drawKapilariDegerlendir(row, NOW)).toEqual({ ok: false, status: 409, error: 'kura_onaylandi' });
  });

  it("status='draft' → 409 gecersiz_durum", () => {
    const row: DrawGateRow = { status: 'draft', ceremony_at: null, beacon_round: null };
    expect(drawKapilariDegerlendir(row, NOW)).toEqual({ ok: false, status: 409, error: 'gecersiz_durum' });
  });

  it("bilinmeyen/beklenmedik bir status (fail-closed) → 409 gecersiz_durum", () => {
    const row: DrawGateRow = { status: 'garip_durum', ceremony_at: GECMIS, beacon_round: 5 };
    expect(drawKapilariDegerlendir(row, NOW)).toEqual({ ok: false, status: 409, error: 'gecersiz_durum' });
  });

  it("B9 — status='locked' AMA beacon_round null → 404 DEĞİL 409 gecersiz_durum", () => {
    const row: DrawGateRow = { status: 'locked', ceremony_at: GECMIS, beacon_round: null };
    expect(drawKapilariDegerlendir(row, NOW)).toEqual({ ok: false, status: 409, error: 'gecersiz_durum' });
  });

  it("B9 — status='locked' AMA ceremony_at null → 404 DEĞİL 409 gecersiz_durum", () => {
    const row: DrawGateRow = { status: 'locked', ceremony_at: null, beacon_round: 5 };
    expect(drawKapilariDegerlendir(row, NOW)).toEqual({ ok: false, status: 409, error: 'gecersiz_durum' });
  });

  it("status='locked' + tören saati HENÜZ GELMEDİ → 409 toren_saati_gelmedi", () => {
    const row: DrawGateRow = { status: 'locked', ceremony_at: GELECEK, beacon_round: 5 };
    expect(drawKapilariDegerlendir(row, NOW)).toEqual({ ok: false, status: 409, error: 'toren_saati_gelmedi' });
  });

  it("status='locked' + tüm kapılar geçildi → ok:true (beaconRound/ceremonyAtMs taşınır)", () => {
    const row: DrawGateRow = { status: 'locked', ceremony_at: GECMIS, beacon_round: 5 };
    expect(drawKapilariDegerlendir(row, NOW)).toEqual({
      ok: true,
      beaconRound: 5,
      ceremonyAtMs: new Date(GECMIS).getTime(),
    });
  });

  it('tören saati TAM NOW ANINDA ise geçer (now < ceremony_at KATI eşitsizlik)', () => {
    const row: DrawGateRow = { status: 'locked', ceremony_at: new Date(NOW).toISOString(), beacon_round: 5 };
    expect(drawKapilariDegerlendir(row, NOW)).toEqual({ ok: true, beaconRound: 5, ceremonyAtMs: NOW });
  });
});

describe('beaconDaliSec — B3 (düzeltme turu 1, spec kazanır)', () => {
  const CEREMONY_AT_MS = 1_000_000;
  const SALON_ESIK_MS = 10 * 60 * 1000;
  const BASARILI_SIG = 'a1'.repeat(48);
  const BASARILI: BeaconSonuc = { signature: BASARILI_SIG };
  const ERISILEMEDI: BeaconSonuc = { hata: 'beacon_erisilemedi', siniflar: ['timeout', 'http_5xx'] };
  const TUTARSIZ: BeaconSonuc = { hata: 'beacon_tutarsiz', siniflar: ['imza_farki'] };

  it('beacon BAŞARILIYSA HER ZAMAN drand dalı (entropi verilmiş olsa BİLE)', () => {
    const dal = beaconDaliSec(BASARILI, {
      salonEntropyProvided: true,
      nowMs: CEREMONY_AT_MS + SALON_ESIK_MS + 1,
      ceremonyAtMs: CEREMONY_AT_MS,
      salonEsikMs: SALON_ESIK_MS,
    });
    expect(dal).toEqual({ yol: 'drand', beaconSignature: BASARILI_SIG });
  });

  it('beacon BAŞARISIZ + entropi YOK → reddet (salon UYGUN DEĞİL, entropi şartı eksik)', () => {
    const dal = beaconDaliSec(ERISILEMEDI, {
      salonEntropyProvided: false,
      nowMs: CEREMONY_AT_MS + SALON_ESIK_MS + 1,
      ceremonyAtMs: CEREMONY_AT_MS,
      salonEsikMs: SALON_ESIK_MS,
    });
    expect(dal).toEqual({ yol: 'reddet', status: 503, error: 'beacon_erisilemedi', beaconError: 'timeout,http_5xx' });
  });

  it('beacon BAŞARISIZ + entropi VAR AMA süre HENÜZ DOLMADI → reddet', () => {
    const dal = beaconDaliSec(ERISILEMEDI, {
      salonEntropyProvided: true,
      nowMs: CEREMONY_AT_MS + SALON_ESIK_MS - 1, // eşiğe 1ms KALA
      ceremonyAtMs: CEREMONY_AT_MS,
      salonEsikMs: SALON_ESIK_MS,
    });
    expect(dal.yol).toBe('reddet');
  });

  it('beacon BAŞARISIZ + entropi VAR + süre DOLDU → salon dalı, beaconError sınıf kodları birleşik', () => {
    const dal = beaconDaliSec(ERISILEMEDI, {
      salonEntropyProvided: true,
      nowMs: CEREMONY_AT_MS + SALON_ESIK_MS, // TAM eşikte (>= — KATI DEĞİL)
      ceremonyAtMs: CEREMONY_AT_MS,
      salonEsikMs: SALON_ESIK_MS,
    });
    expect(dal).toEqual({ yol: 'salon', beaconError: 'timeout,http_5xx' });
  });

  it('beacon_tutarsiz (çapraz kontrol) de AYNI dal seçim kuralına tabidir — status 409', () => {
    const dal = beaconDaliSec(TUTARSIZ, {
      salonEntropyProvided: false,
      nowMs: CEREMONY_AT_MS + SALON_ESIK_MS + 1,
      ceremonyAtMs: CEREMONY_AT_MS,
      salonEsikMs: SALON_ESIK_MS,
    });
    expect(dal).toEqual({ yol: 'reddet', status: 409, error: 'beacon_tutarsiz', beaconError: 'imza_farki' });
  });
});

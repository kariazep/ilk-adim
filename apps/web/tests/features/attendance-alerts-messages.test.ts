// apps/web/tests/features/attendance-alerts-messages.test.ts
// G24 Oturum 3 Opus Ö3-2 + KÜÇÜK-2/KÜÇÜK-4 — features/attendance-alerts/
// messages.ts:ALERT_HATA_MESAJI_METIN/mapAlertHataMesaji + formatVeliKarti
// Aciklama birim testleri.
//
// Ö3-2 — kaynak-okuyan bekçi: ALERT_HATA_MESAJI_METIN'in daha önce HİÇBİR
// bekçisi yoktu (yalnız EF'in kaynağını KOPYALAYAN bir sözlüktü, senkronu
// hiçbir test doğrulamıyordu). Kalıp `tests/shared/attendance-alerts.test.ts`'teki
// "ÜÇLÜ SENKRON" describe bekçisinin KLONUDUR — `import.meta.
// glob('…', { query: '?raw' })` ile manage-attendance-alerts/index.ts'i HAM
// okur, `failAlert(` çağrılarının LİTERAL (tırnaklı) 4. argümanlarını
// regex'le çıkarır, her birinin ALERT_HATA_MESAJI_METIN'de (KÜÇÜK-4'ün
// `Object.hasOwn`'ıyla AYNI ilke) bir anahtarı olduğunu doğrular. Kör-tarama
// sigortası: glob boş dönerse ya da 0 literal yakalanırsa test FAIL (aynı
// dosyanın doktrini — yol kayması sessizce "temiz" YALANINI söylemez).
// Mutasyon öz-testi (aynı dosyanın 'öz-test — bekçi mantığı GERÇEKTEN fark yakalıyor' it'i kalıbı) bekçinin GERÇEKTEN fark
// yakaladığını kanıtlar.
import { describe, it, expect } from 'vitest';
import { mapAlertHataMesaji, ALERT_HATA_MESAJI_METIN } from '../../src/features/attendance-alerts/messages';

// ════════════════════════════════════════════════════════════════════
// KÜÇÜK-4 — mapAlertHataMesaji artık `Object.hasOwn` kullanır (`in`
// PROTOTİP ZİNCİRİNİ de tarardı).
// ════════════════════════════════════════════════════════════════════
describe('mapAlertHataMesaji — KÜÇÜK-4 (Object.hasOwn, prototip-zinciri sızıntısı yok)', () => {
  it('Object.prototype üyesi bir "kod" (ör. "toString") ASLA eşleşmez — bilinmeyen yedeğe düşer', () => {
    const yedek = mapAlertHataMesaji('__kesinlikle_bilinmeyen__');
    expect(mapAlertHataMesaji('toString')).toBe(yedek);
    expect(mapAlertHataMesaji('constructor')).toBe(yedek);
    expect(mapAlertHataMesaji('hasOwnProperty')).toBe(yedek);
  });

  it('null -> bilinmeyen yedek metin', () => {
    const yedek = mapAlertHataMesaji('__kesinlikle_bilinmeyen__');
    expect(mapAlertHataMesaji(null)).toBe(yedek);
  });

  it('bilinen bir literal (ör. sablon_yok) doğru Türkçe cümleye eşlenir', () => {
    expect(mapAlertHataMesaji('sablon_yok')).toBe(ALERT_HATA_MESAJI_METIN.sablon_yok);
  });
});

// ════════════════════════════════════════════════════════════════════
// Ö3-2 — ALERT_HATA_MESAJI_METIN bekçisi.
// ════════════════════════════════════════════════════════════════════
const EF_SOURCE = import.meta.glob('../../../../supabase/functions/manage-attendance-alerts/index.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// failAlert( çağrılarının İLK ÜÇ argümanı KAYNAKTA HER ZAMAN AYNI
// (`serviceClient, alert.id, alert.organization_id`) — yalnız 4. argüman
// (hataMesaji) DEĞİŞİR. Regex yalnız bu 4. argüman TIRNAKLI bir LİTERAL
// olduğunda eşleşir; bir DEĞİŞKEN (ör. `kod`) BİLEREK EŞLEŞMEZ — böyle bir çağrı
// kapalı sözlük DIŞI bir ham kod taşıyabileceğinden `mapAlertHataMesaji`'nin
// bilinmeyen yedeğine düşmesi BEKLENEN davranıştır (bekçinin kapsamı DIŞI).
// Sunucu kaynağında artık böyle bir çağrı yoktur: dört literal kapalı sözlüktür.
const FAIL_ALERT_LITERAL_REGEX = /failAlert\(\s*serviceClient,\s*alert\.id,\s*alert\.organization_id,\s*'([a-zA-Z0-9_]+)'/g;

function extractFailAlertLiterals(kaynak: string): string[] {
  return Array.from(kaynak.matchAll(FAIL_ALERT_LITERAL_REGEX)).map((m) => m[1]!);
}

describe('ALERT_HATA_MESAJI_METIN bekçisi — manage-attendance-alerts/index.ts:failAlert( literalleri', () => {
  const efKaynaklar = Object.entries(EF_SOURCE);

  it('kapsam özdenetimi — glob GERÇEKTEN dosya buluyor (kör-tarama sigortası)', () => {
    expect(efKaynaklar.length).toBe(1);
  });

  it('kapsam özdenetimi — kaynaktan failAlert( literalleri GERÇEKTEN yakalanıyor', () => {
    const [, efKaynak] = efKaynaklar[0]!;
    const literaller = extractFailAlertLiterals(efKaynak);
    expect(literaller.length).toBeGreaterThan(0);
  });

  it('kör-tarama sigortası — regex dördüncü argümanı DEĞİŞKEN olan çağrıyı YAKALAMAZ, yalnız literal', () => {
    // Kaynakta artık değişkenli çağrı yok; regex'in davranışı bellekteki örnek dizgeyle kanıtlanır.
    const degiskenli = 'await failAlert(serviceClient, alert.id, alert.organization_id, kod, yanit);';
    expect(extractFailAlertLiterals(degiskenli)).toEqual([]);
    const karisik = `${degiskenli}\nawait failAlert(serviceClient, alert.id, alert.organization_id, 'sablon_yok');`;
    expect(extractFailAlertLiterals(karisik)).toEqual(['sablon_yok']);
  });

  it('EF (index.ts) failAlert( literallerinin TÜMÜ ALERT_HATA_MESAJI_METIN\'de anahtar olarak var (Object.hasOwn)', () => {
    const [, efKaynak] = efKaynaklar[0]!;
    const literalSet = new Set(extractFailAlertLiterals(efKaynak));
    expect(literalSet.size).toBeGreaterThan(0);
    for (const literal of literalSet) {
      expect(Object.hasOwn(ALERT_HATA_MESAJI_METIN, literal)).toBe(true);
    }
  });

  it('literal kümesi ALERT_HATA_MESAJI_METIN ile TAM SENKRON (fazlalık/eksik anahtar YOK)', () => {
    const [, efKaynak] = efKaynaklar[0]!;
    const literalSet = new Set(extractFailAlertLiterals(efKaynak));
    const haritaAnahtarlari = new Set(Object.keys(ALERT_HATA_MESAJI_METIN));
    expect(Array.from(literalSet).sort()).toEqual(Array.from(haritaAnahtarlari).sort());
  });

  it('bilinen HER literal mapAlertHataMesaji ile Türkçe cümleye eşlenir (bilinmeyen yedeğe ASLA DÜŞMEZ)', () => {
    const [, efKaynak] = efKaynaklar[0]!;
    const literalSet = new Set(extractFailAlertLiterals(efKaynak));
    const bilinmeyenYedek = mapAlertHataMesaji('__kesinlikle_bilinmeyen_bir_kod__');
    for (const literal of literalSet) {
      expect(mapAlertHataMesaji(literal)).not.toBe(bilinmeyenYedek);
    }
  });

  // Öz-test — bekçinin GERÇEKTEN fark yakaladığını kanıtlar (mutasyon
  // denemesi, shared/attendance-alerts.test.ts'teki 'öz-test — bekçi mantığı GERÇEKTEN fark yakalıyor' it'i İLE AYNI ilke):
  // kaynak dosyaya DOKUNMADAN, yalnız bellekteki bir metni elle bozup aynı
  // regex/hasOwn mantığının artık haritada OLMAYAN bir anahtar ürettiğini
  // gösterir.
  it('öz-test — bekçi mantığı GERÇEKTEN fark yakalıyor (mutasyon denemesi)', () => {
    const bozukKaynak = "await failAlert(serviceClient, alert.id, alert.organization_id, 'uydurma_bilinmeyen_kod');";
    const literaller = extractFailAlertLiterals(bozukKaynak);
    expect(literaller).toEqual(['uydurma_bilinmeyen_kod']);
    expect(Object.hasOwn(ALERT_HATA_MESAJI_METIN, 'uydurma_bilinmeyen_kod')).toBe(false);
  });
});

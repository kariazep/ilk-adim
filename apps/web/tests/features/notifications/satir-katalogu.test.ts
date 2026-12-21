// apps/web/tests/features/notifications/satir-katalogu.test.ts
// G113 Dalga 1 · T10 (D17) — bildirim zilinin satır kataloğu
// (features/notifications/satir-katalogu.ts). SAF modül testi (DOM yok, node ortamı):
// hangi anahtar hangi TÜRde (`eylem` | `suregelen`), hangi etiket ve hedefle çizilir; zil rozeti
// ve zil listesi YALNIZ `eylem` satırlarından kurulur.
//
// Hedefler bugünkü değerlerle birebir pinlenir (ELLE yazılı beklenti, kaynaktan türetilmez —
// yalnız ayar sayfası (KVKK), kaynağın kendisi de bu yardımcıyla yazdığı için aynı yardımcıyla
// pinlenir). Zilin tıklama davranışı kabuk-bildirim.test.tsx'te, pano kartıyla href senkronu
// dikkat-href-senkron.test.tsx'te ölçülür. Y4-9a — veli dalı kalktı; Y4-9b — öğretmen ve muhasebe
// dalları kalktı; Y5-5 — katalog rol sormaz.
//
// Sayaç fikstürleri (KT-40, P16 kanıt turu): canlı sayı kabul ölçütü DEĞİLDİR; zil
// sayısı tohum ve saatle değişir. Burada ölçülen kural: rozet = `eylem` anahtarlarının toplamı,
// süregelen anahtarlar (geciken fatura, eksik evrak, bayat rıza) toplama ve listeye GİRMEZ.
import { describe, it, expect } from 'vitest';
import { LAYOUT_METIN } from '../../../src/components/layout/messages';
import { sayfaRotasi } from '../../../src/features/settings/ayar-rotalari';
import type { PendingCounts } from '../../../src/features/notifications/api';
import { satirTanimlariniOlustur, zilSatirlari, zilToplami } from '../../../src/features/notifications/satir-katalogu';

const YONETICI_TURLERI = [
  ['mazeret', 'eylem'],
  ['izin', 'eylem'],
  ['uyari', 'eylem'],
  ['geciken_fatura', 'suregelen'],
  ['bayat_riza', 'suregelen'],
  // Y4-4 — `dekont` satırı dekont onay kuyruğuyla birlikte kalktı.
  // Y4-2 (kart F3) — takip günü gelmiş görüşme notu kullanıcıdan iş bekler: eylem (zilde ve rozette).
  ['gorusme_takip', 'eylem'],
  ['eksik_evrak', 'suregelen'],
] as const;

function turlerSirasiyla() {
  return satirTanimlariniOlustur().map((t) => [t.anahtar, t.tur]);
}

function anahtarlar(tur: 'eylem' | 'suregelen') {
  return satirTanimlariniOlustur()
    .filter((t) => t.tur === tur)
    .map((t) => t.anahtar);
}

function hedefler() {
  return Object.fromEntries(satirTanimlariniOlustur().map((t) => [t.anahtar, t.href]));
}

function etiketler() {
  return Object.fromEntries(satirTanimlariniOlustur().map((t) => [t.anahtar, t.etiket]));
}

describe('satir-katalogu — tür kümeleri ve sıra', () => {
  it('tüm satırlar bugünkü sırayla, eylem / süregelen türleri doğru', () => {
    expect(turlerSirasiyla()).toEqual(YONETICI_TURLERI);
    expect(anahtarlar('eylem')).toEqual(['mazeret', 'izin', 'uyari', 'gorusme_takip']);
    expect(anahtarlar('suregelen')).toEqual(['geciken_fatura', 'bayat_riza', 'eksik_evrak']);
  });

  it('anahtarlar tekildir ve her satırın etiketi ile hedefi doludur', () => {
    const tanimlar = satirTanimlariniOlustur();
    expect(tanimlar.length).toBeGreaterThan(0);
    expect(new Set(tanimlar.map((t) => t.anahtar)).size).toBe(tanimlar.length);
    for (const t of tanimlar) {
      expect(t.etiket.length).toBeGreaterThan(0);
      expect(t.href.startsWith('/')).toBe(true);
    }
  });
});

describe('satir-katalogu — hedefler bugünkü değerlerle aynı', () => {
  // Y4-2 — yedi → sekiz: görüşme takibi Görüşme Notları ekranının takip süzgecine gider.
  // Y4-4 — sekiz → yedi: dekont satırı (/fees/receipts) kalktı.
  it('yedi yönetici hedefi birebir', () => {
    expect(hedefler()).toEqual({
      mazeret: '/attendance',
      izin: '/leave',
      uyari: '/attendance/alerts',
      geciken_fatura: '/fees',
      bayat_riza: sayfaRotasi('kayit/kvkk').rota,
      gorusme_takip: '/meeting-notes?takip=bekleyen',
      eksik_evrak: '/documents?durum=eksik',
    });
  });

  // Y4-9a (F3) — hiçbir hedef kalkan veli portalına gitmez.
  it('hiçbir hedef /portal/ ile başlamaz', () => {
    expect(Object.values(hedefler()).filter((href) => href.startsWith('/portal/'))).toEqual([]);
  });
});

describe('satir-katalogu — etiketler LAYOUT_METIN.bildirim.satir ile eşleşir', () => {
  const s = LAYOUT_METIN.bildirim.satir;

  it('yönetici eksik evrak etiketi çocuk biçimindedir', () => {
    expect(etiketler().eksik_evrak).toBe(s.eksikEvrak);
  });

  it('yönetici satırlarının etiketleri sözlükle birebir', () => {
    expect(etiketler()).toEqual({
      mazeret: s.mazeret,
      izin: s.izin,
      uyari: s.uyari,
      geciken_fatura: s.gecikenFatura,
      bayat_riza: s.bayatRiza,
      gorusme_takip: s.gorusmeTakip,
      eksik_evrak: s.eksikEvrak,
    });
  });
});

describe('satir-katalogu — zil toplamı yalnız eylem (D17, KT-40 fikstürleri)', () => {
  // KT-40: Kurucu zili 43 idi = süregelen 40 + eylem 3. Bu fikstür aynı oranı küçük sayılarla taşır.
  const KURUCU: PendingCounts = { eksik_evrak: 28, geciken_fatura: 12, izin: 2, mazeret: 1 };

  it('owner: toplam 3 (mazeret + izin); 28 eksik evrak ve 12 geciken fatura sayılmaz', () => {
    const satirlar = zilSatirlari(KURUCU);
    expect(zilToplami(satirlar)).toBe(3);
    expect(satirlar.map((s) => s.anahtar)).toEqual(['mazeret', 'izin']);
    expect(satirlar.map((s) => s.sayi)).toEqual([1, 2]);
  });

  it('süregelen anahtarlar zil satırı olmaz: her anahtar 1 iken yalnız eylem satırları döner', () => {
    const hepsiBir: PendingCounts = {
      mazeret: 1,
      izin: 1,
      uyari: 1,
      geciken_fatura: 1,
      bayat_riza: 1,
      eksik_evrak: 1,
      gorusme_takip: 1,
    };
    const beklenen = anahtarlar('eylem');
    expect(zilSatirlari(hepsiBir).map((s) => s.anahtar)).toEqual(beklenen);
    expect(zilToplami(zilSatirlari(hepsiBir))).toBe(beklenen.length);
  });

  // Y4-2 (kart F3) — takip bekleyen görüşme bir eylemdir: zil satırı olur ve rozete girer.
  it('owner: gorusme_takip zil satırıdır ve rozete girer; eksik evrak girmez', () => {
    const satirlar = zilSatirlari({ gorusme_takip: 2, eksik_evrak: 5, mazeret: 1 });
    expect(satirlar.map((s) => s.anahtar)).toEqual(['mazeret', 'gorusme_takip']);
    expect(zilToplami(satirlar)).toBe(3);
  });

  it('sayısı 0 olan ve hiç gelmeyen eylem anahtarları elenir', () => {
    const satirlar = zilSatirlari({ mazeret: 0, izin: 2 });
    expect(satirlar.map((s) => s.anahtar)).toEqual(['izin']);
    expect(zilToplami(satirlar)).toBe(2);
  });

  it('sayaç verisi boşsa zil satırı yoktur, toplam 0', () => {
    expect(zilSatirlari({})).toEqual([]);
    expect(zilToplami([])).toBe(0);
  });
});

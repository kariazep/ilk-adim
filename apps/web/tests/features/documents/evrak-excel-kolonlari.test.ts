// apps/web/tests/features/documents/evrak-excel-kolonlari.test.ts
// G109-F TF4 (K-G109-13 / Koşu 0 F2) — Evrak Özeti Excel'inin "En Yakın Son Tarih" sütunu
// (features/documents/components/evrak-ozet.tsx, EXCEL_KOLONLARI). Sütun eskiden dd.MM.yyyy METNİ
// yazıyordu ve en yakın son tarih yokken "belirtilmemiş" metnini basıyordu; artık gerçek bir tarih
// hücresidir (Excel'de sıralama ve süzme tarih gibi çalışır) ve tarih yoksa null döner (hücre boş
// yazılır, "null" dizesi yazılmaz).
//
// Değer UTC gece yarısı bir Date'tir: lib/excel.ts `hucreDegeri` tarih hücresini anın İstanbul
// takvim gününe çevirir (G99-H) ve UTC gece yarısı (00:00Z = 03:00 İstanbul) her saat diliminde
// aynı günde kalır; yerel gece yarısı kurulsaydı o an saat dilimine göre kayardı (İstanbul'da
// önceki günün 21:00 UTC'si).
//
// SAAT DİLİMİ PİNİ: CI (GitHub Actions, ubuntu) UTC'de koşar; UTC'de yerel gece yarısı ile UTC
// gece yarısı AYNI andır ve `Z`siz eski kod da yeşil kalırdı (dişsiz bekçi). Bu yüzden dosya
// Europe/Istanbul'a sabitlenir ve ilk adım pinin gerçekten etkili olduğunu sigortalar (emsal:
// tests/features/drivers-excel-tarih.test.ts). TZ çevre değişkeni beforeAll'da atanır, afterAll'da
// özgün değerine döner (özgün tanımsızsa silinir).
//
// Saf `.test.ts` olduğundan `node` ortamında koşar; bileşen render edilmez, yalnız dışa aktarılan
// sütun tanımları çağrılır.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DocumentBelgeHucresi, DocumentMatrixRow } from '../../../src/features/documents/api';
import { EXCEL_KOLONLARI } from '../../../src/features/documents/components/evrak-ozet';
import { DOCUMENTS_METIN } from '../../../src/features/documents/messages';

let oncekiTz: string | undefined;

beforeAll(() => {
  oncekiTz = process.env.TZ;
  process.env.TZ = 'Europe/Istanbul';
});

afterAll(() => {
  if (oncekiTz === undefined) delete process.env.TZ;
  else process.env.TZ = oncekiTz;
});

// Fikstür alanları tests/excel.test.tsx'teki belgeFixture / evrakSatir ile aynıdır; sütun yalnız
// eksik belgelerin `sonTarih` alanını okur.
function hucre(sonTarih: string | null): DocumentBelgeHucresi {
  return {
    docType: 'fikstur-belge',
    etiket: 'fikstur-belge',
    kisaEtiket: 'fikstur-belge',
    aciklama: null,
    zorunluluk: 'zorunlu',
    yenileme: 'tek_seferlik',
    dosyaIzinli: true,
    sira: 0,
    gerekli: true,
    durum: 'bekleniyor',
    eksik: true,
    geciken: false,
    yenilenmeli: false,
    sonTarih,
    teslimTarihi: null,
    notMetni: null,
    dosyaVar: false,
  };
}

const SATIR: DocumentMatrixRow = {
  childId: 'child-1',
  ad: 'Ada',
  soyad: 'Yılmaz',
  classId: 'class-1',
  sinif: 'Kelebekler',
  sinifRenk: null,
  specialEducation: false,
  gerekliSayisi: 2,
  tamamSayisi: 0,
  eksikSayisi: 2,
  gecikenSayisi: 0,
  belgeler: [],
  guardianName: 'Ayşe Yılmaz',
  guardianPhone: '5551234567',
};

const kolon = EXCEL_KOLONLARI.find((k) => k.baslik === DOCUMENTS_METIN.excelRapor.kolonSonTarih)!;

describe('EXCEL_KOLONLARI — "En Yakın Son Tarih" sütunu gerçek tarih hücresidir', () => {
  it('En Yakın Son Tarih sütunu tarih tipindedir; en yakın son tarih UTC gece yarısı Date olarak yazılır (K-G109-13)', () => {
    // Sigorta: saat dilimi pini etkili (yerel gece yarısı UTC gece yarısından farklı).
    expect(new Date(2026, 10, 13).getTime()).not.toBe(Date.UTC(2026, 10, 13));

    expect(kolon.baslik).toBe('En Yakın Son Tarih');
    expect(kolon.tip).toBe('tarih');

    // Eksikler ters sırayla verilir: ilk gelen (1 Aralık) değil, en yakın (13 Kasım) seçilir.
    const deger = kolon.deger({ row: SATIR, eksikler: [hucre('2026-12-01'), hucre('2026-11-13')] });
    expect(deger).toBeInstanceOf(Date);
    expect((deger as Date).getTime()).toBe(Date.UTC(2026, 10, 13));
  });

  it('en yakın son tarih yoksa hücre değeri null olur: eksik listesi boş ya da hiçbir eksik belgenin son tarihi yok (K-G109-13)', () => {
    expect(kolon.deger({ row: SATIR, eksikler: [] })).toBeNull();
    expect(kolon.deger({ row: SATIR, eksikler: [hucre(null), hucre(null)] })).toBeNull();
  });
});

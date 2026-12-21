import { konuGruplari, SIK_SORULANLAR } from './icerik/katalog';

// features/help/api.ts — Yardım Merkezi veri katmanı. Konu rehberi uygulamaya
// gömülüdür (features/help/icerik); bu yüzden katman YEREL ve EŞZAMANLIDIR:
// ağ çağrısı, sorgu önbelleği ve bekleyen iş yoktur. İçerik klasörünü ithal
// eden TEK dosya budur — sayfa ve bileşenler içeriği yalnız aşağıdaki sade
// özet tipleri üzerinden okur, böylece rehber yalnız yardım rotasının tembel
// yığınında kalır (tests/features/yardim-icerik.test.ts ithal sınırı).
export interface YardimEkran {
  etiket: string;
  yol: string;
}

export interface YardimKonuOzeti {
  id: string;
  baslik: string;
  ozet: string;
  adimlar: string[];
  ekran: YardimEkran;
  anahtarlar: string[];
}

export interface YardimGrubu {
  baslik: string;
  konular: YardimKonuOzeti[];
}

export interface YardimSss {
  id: string;
  soru: string;
  konuId: string;
}

export interface YardimKatalogu {
  gruplar: YardimGrubu[];
  sss: YardimSss[];
}

// yardimKatalogu — tek kataloğun (Y4-9b: yalnız yönetim) konu gruplarını ve sık
// sorulanlarını içerikten üretir. Her çağrı YENİ nesne ve dizi döndürür (çağıran
// değiştirse içerik bozulmaz); konu özetine yalnız ekranın ihtiyacı olan alanlar
// taşınır (etiketler içerik tarafında kalır).
export function yardimKatalogu(): YardimKatalogu {
  return {
    gruplar: konuGruplari().map((grup) => ({
      baslik: grup.baslik,
      konular: grup.konular.map((konu) => ({
        id: konu.id,
        baslik: konu.baslik,
        ozet: konu.ozet,
        adimlar: [...konu.adimlar],
        ekran: { etiket: konu.ekran.etiket, yol: konu.ekran.yol },
        anahtarlar: [...konu.anahtarlar],
      })),
    })),
    sss: SIK_SORULANLAR.map((soru) => ({ id: soru.id, soru: soru.soru, konuId: soru.konuId })),
  };
}

// ekranaGoreKonuBul — üst çubuk yardım düğmesinin (spec §5.7) ve `?ekran=`
// derin bağlantısının (routes/help.tsx, Koşu D1) çözücüsü. Saf fonksiyon:
// tüm grupların konularını sırayla düzleştirir, DÖRT basamakta arar.
export function ekranaGoreKonuBul(ekran: string, gruplar: YardimGrubu[]): string | null {
  const konular = gruplar.flatMap((g) => g.konular);

  // 1) Tam eşleşme — konu yolu VERİLEN `ekran` değeriyle (sorgu dizesi
  // dahil) birebir aynı.
  const tam = konular.find((k) => k.ekran.yol === ekran);
  if (tam) return tam.id;

  // 2) Sorgu dizesi atılmış hâlle tam eşleşme — konu yolu da sorgu
  // dizesinden arındırılarak karşılaştırılır.
  const sorgusuzEkran = ekran.split('?')[0];
  const sorgusuz = konular.find((k) => k.ekran.yol.split('?')[0] === sorgusuzEkran);
  if (sorgusuz) return sorgusuz.id;

  // 3) En uzun önek eşleşmesi — konu yolu `/` DEĞİL ve geçerli yolun
  // `<konuYolu>/…` biçiminde bir öneki. Eşitlikte İLK (katalog sırası) kazanır.
  let enUzunKonu: YardimKonuOzeti | null = null;
  let enUzunUzunluk = -1;
  for (const k of konular) {
    const konuYolu = k.ekran.yol.split('?')[0];
    if (konuYolu === '/') continue;
    if (sorgusuzEkran.startsWith(`${konuYolu}/`) && konuYolu.length > enUzunUzunluk) {
      enUzunKonu = k;
      enUzunUzunluk = konuYolu.length;
    }
  }
  if (enUzunKonu) return enUzunKonu.id;

  // 4) Hiçbiri eşleşmedi.
  return null;
}

// konuyuBul — sık sorulan seçiminin ve derin bağlantının (`?konu=<id>`)
// çözücüsü. Düz arama; bulunamazsa null.
export function konuyuBul(id: string, gruplar: YardimGrubu[]): YardimKonuOzeti | null {
  for (const grup of gruplar) {
    const konu = grup.konular.find((k) => k.id === id);
    if (konu) return konu;
  }
  return null;
}

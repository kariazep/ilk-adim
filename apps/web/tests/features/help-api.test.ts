// apps/web/tests/features/help-api.test.ts
// features/help/api.ts birim testleri: tek katalog (`yardimKatalogu` — içerikten
// üretilir, parametresizdir, ağ çağrısı yoktur) ve iki çözücü (`ekranaGoreKonuBul`, `konuyuBul`).
import { describe, it, expect } from 'vitest';
import {
  ekranaGoreKonuBul,
  konuyuBul,
  yardimKatalogu,
  type YardimGrubu,
  type YardimKonuOzeti,
} from '../../src/features/help/api';

const konuIdleri = (): string[] => yardimKatalogu().gruplar.flatMap((grup) => grup.konular.map((konu) => konu.id));

describe('yardimKatalogu', () => {
  // Y4-9b — öğretmen ve muhasebe katalogları kalktı; tek katalog yönetimindir. Y4-9c — Hesaplar ve Davetler
  // konusu ile sık sorulanı kalktı: 52 konu, 5 sık sorulan.
  // Y8-3 (G16) — Yedekleme konusu eklendi: 52 → 53 konu.
  // Y8-4 — Geri yükleme konusu eklendi: 53 → 54 konu.
  // Y8-5 — Güncelleme konusu eklendi: 54 → 55 konu.
  it('parametresiz çağrılır; 55 konu ve 5 sık sorulan döner, yonetici-hesaplar yok', () => {
    expect(yardimKatalogu.length).toBe(0);
    const katalog = yardimKatalogu();
    expect(konuIdleri()).toHaveLength(55);
    expect(katalog.sss).toHaveLength(5);
    expect(konuIdleri()).not.toContain('yonetici-hesaplar');
  });

  it('her sık sorulanın konuId si katalogdaki bir konudur', () => {
    const idler = new Set(konuIdleri());
    expect(idler.size, 'konu listesi boş').toBeGreaterThan(0);
    for (const soru of yardimKatalogu().sss) {
      expect(idler.has(soru.konuId), `"${soru.id}" bilinmeyen konuId taşıyor (${soru.konuId})`).toBe(true);
    }
  });

  it('katalogda öğretmen ya da muhasebe konusu yok', () => {
    // Olumlu denetim boş kümeden sahte yeşil geçmesini önler.
    expect(konuIdleri()).toContain('yonetici-yoklama');
    expect(konuIdleri().filter((id) => id.startsWith('ogretmen-') || id.startsWith('muhasebe-'))).toEqual([]);
  });

  it('konu özeti TAM altı alan taşır; etiketler içerikte kalır', () => {
    for (const grup of yardimKatalogu().gruplar) {
      for (const konu of grup.konular) {
        expect(Object.keys(konu).sort(), `${konu.id} özeti`).toEqual([
          'adimlar',
          'anahtarlar',
          'baslik',
          'ekran',
          'id',
          'ozet',
        ]);
        expect(Object.keys(konu.ekran).sort(), `${konu.id} ekranı`).toEqual(['etiket', 'yol']);
      }
    }
  });

  it('iki çağrı eşit içerikli ama AYRI nesne döndürür; çağıranın değişikliği içeriği bozmaz', () => {
    const ilk = yardimKatalogu();
    const ikinci = yardimKatalogu();
    expect(ilk).toEqual(ikinci);
    expect(ilk).not.toBe(ikinci);
    expect(ilk.gruplar[0]).not.toBe(ikinci.gruplar[0]);
    const ilkKonu = ilk.gruplar[0]?.konular[0];
    expect(ilkKonu?.adimlar).not.toBe(ikinci.gruplar[0]?.konular[0]?.adimlar);
    ilkKonu?.adimlar.push('eklenen adım');
    ilkKonu?.anahtarlar.push('eklenen anahtar');
    if (ilkKonu) ilkKonu.ekran.yol = '/degisti';
    expect(yardimKatalogu()).toEqual(ikinci);
  });
});

// ekranaGoreKonuBul — sabit test kataloğu (dört gruplu, kendi içinde
// yeterli — içerik kataloğuna bağımlı DEĞİL).
const yolKonu = (id: string, yol: string): YardimKonuOzeti => ({
  id,
  baslik: id,
  ozet: 'özet',
  adimlar: ['adım'],
  ekran: { etiket: id, yol },
  anahtarlar: [],
});

const EKRAN_GRUPLARI: YardimGrubu[] = [
  {
    baslik: 'Grup 1',
    konular: [yolKonu('veli-cocuklar', '/children'), yolKonu('veli-cocuk-detay', '/children?tab=saglik')],
  },
  {
    baslik: 'Grup 2',
    konular: [yolKonu('veli-anasayfa', '/'), yolKonu('veli-mesajlar', '/meeting-notes')],
  },
];

describe('ekranaGoreKonuBul', () => {
  it('1) tam eşleşme — konu yolu AYNEN verilen ekranla eşleşir', () => {
    expect(ekranaGoreKonuBul('/meeting-notes', EKRAN_GRUPLARI)).toBe('veli-mesajlar');
  });

  it('2) sorgu dizesi atılmış hâlle tam eşleşme — konu yolu da sorgusuz karşılaştırılır', () => {
    // '/children?tab=saglik' konusu sorgusuz '/children' — verilen ekran '/children?ref=topbar'
    // sorgusuz haliyle '/children'e eşit; AMA basamak 1'de '/children' konusu zaten tam eşleşir,
    // bu yüzden basamak 2'yi izole etmek için '/children' konusunu KALDIRIP ayrı bir kataloğa bakıyoruz.
    const gruplar: YardimGrubu[] = [{ baslik: 'G', konular: [yolKonu('veli-cocuk-detay', '/children?tab=saglik')] }];
    expect(ekranaGoreKonuBul('/children?ref=topbar', gruplar)).toBe('veli-cocuk-detay');
  });

  it('3) en uzun önek eşleşmesi — /children/123 → /children konusu (childrenx DEĞİL)', () => {
    const gruplar: YardimGrubu[] = [
      { baslik: 'G', konular: [yolKonu('veli-cocuklar', '/children'), yolKonu('yanlis', '/childrenx')] },
    ];
    expect(ekranaGoreKonuBul('/children/123', gruplar)).toBe('veli-cocuklar');
  });

  it("'/childrenx' öneki sayılmaz — '/children/123' yalnız '/children' konusuna eşleşir", () => {
    const gruplar: YardimGrubu[] = [{ baslik: 'G', konular: [yolKonu('yanlis', '/childrenx')] }];
    expect(ekranaGoreKonuBul('/children/123', gruplar)).toBeNull();
  });

  it("kök yol '/' önek sayılmaz", () => {
    const gruplar: YardimGrubu[] = [{ baslik: 'G', konular: [yolKonu('kok', '/')] }];
    expect(ekranaGoreKonuBul('/children/123', gruplar)).toBeNull();
  });

  it('en uzun önek eşitlikte İLK katalog sırasını korur', () => {
    const gruplar: YardimGrubu[] = [
      { baslik: 'G', konular: [yolKonu('birinci', '/a/b'), yolKonu('ikinci', '/a/b')] },
    ];
    expect(ekranaGoreKonuBul('/a/b/c', gruplar)).toBe('birinci');
  });

  it('4) hiçbir basamak eşleşmezse null döner', () => {
    expect(ekranaGoreKonuBul('/ayarlar/bilinmeyen', EKRAN_GRUPLARI)).toBeNull();
  });
});

describe('konuyuBul', () => {
  it('kimlik gruplar içinde bulunursa konuyu döner', () => {
    const konu = konuyuBul('veli-mesajlar', EKRAN_GRUPLARI);
    expect(konu?.id).toBe('veli-mesajlar');
  });

  it('kimlik bulunamazsa null döner', () => {
    expect(konuyuBul('yok-boyle-bir-konu', EKRAN_GRUPLARI)).toBeNull();
  });
});

// apps/web/tests/features/transport-disa-aktarim.test.ts
// G109 T11 — servis güzergâhları listesinin "Dışa aktar" tanımı (features/transport/disa-aktarim.ts):
// güzergâh × öğrenci düzleştirmesi, sütun başlıkları ve tipleri, hücre değerleri, şoför telefonu
// (bu listede dışarı çıkan tek iletişim bilgisi), süzgeç özeti, PDF özeti ve eager satır kaynağı.
// Tanım gerçektir, taklit yoktur: satırlar ekrandaki sorgulardan hazır gelir. Saf `.test.ts`
// olduğundan `node` ortamında koşar (jsdom ve jest-dom eşleştiricileri yok).
import { describe, expect, it } from 'vitest';
import type { ServiceRouteRow, TransportChildRow } from '../../src/features/transport/api';
import { TRANSPORT_METIN } from '../../src/features/transport/messages';
import {
  servisKolonlari,
  servisSatirlariOlustur,
  servisTanimiOlustur,
  type ServisSatiri,
  type ServisTanimArgs,
} from '../../src/features/transport/disa-aktarim';

function guzergah(ek: Partial<ServiceRouteRow> = {}): ServiceRouteRow {
  return {
    id: 'route-1',
    name: 'Sabah Servisi',
    plate: '34 ABC 123',
    driverId: 'driver-1',
    driverName: 'Hasan Koç',
    phone: '5551112233',
    capacity: 2,
    active: true,
    ...ek,
  };
}

function ogrenci(ek: Partial<TransportChildRow> = {}): TransportChildRow {
  return {
    id: 'child-1',
    firstName: 'Elif',
    lastName: 'Yıldız',
    status: 'active',
    routeId: 'route-1',
    ...ek,
  };
}

const R1 = guzergah({ id: 'route-1', name: 'Sabah Servisi' });
const R2 = guzergah({ id: 'route-2', name: 'Akşam Servisi' });
const C1 = ogrenci({ id: 'child-1', firstName: 'Elif', lastName: 'Yıldız', routeId: 'route-1' });
const C2 = ogrenci({ id: 'child-2', firstName: 'Can', lastName: 'Demir', routeId: 'route-1' });
const C3 = ogrenci({ id: 'child-3', routeId: null });
const C4 = ogrenci({ id: 'child-4', routeId: 'listede-olmayan' });

function tanimArgs(ek: Partial<ServisTanimArgs> = {}): ServisTanimArgs {
  return {
    okulAdi: 'Yıldız Anaokulu',
    logoUrl: null,
    kampusEtiketi: undefined,
    routes: [R1, R2],
    children: [C1, C2, C3, C4],
    ...ek,
  };
}

describe('servisSatirlariOlustur', () => {
  it('atanmış her öğrenci için bir satır, öğrencisiz güzergâh için tek satır; atanmamış ve listede olmayan güzergâhlı öğrenci satıra girmez', () => {
    expect(servisSatirlariOlustur([R1, R2], [C1, C2, C3, C4])).toEqual([
      { route: R1, child: C1 },
      { route: R1, child: C2 },
      { route: R2, child: null },
    ]);
  });

  it('girdi sırası korunur: önce güzergâh sırası, sonra o güzergâhtaki öğrenci sırası; sıralama yapılmaz', () => {
    const zeytin = guzergah({ id: 'route-z', name: 'Zeytin Servisi' });
    const akasya = guzergah({ id: 'route-a', name: 'Akasya Servisi' });
    const sonra = ogrenci({ id: 'child-b', firstName: 'Zeynep', routeId: 'route-z' });
    const once = ogrenci({ id: 'child-a', firstName: 'Ali', routeId: 'route-z' });
    const baska = ogrenci({ id: 'child-c', firstName: 'Mina', routeId: 'route-a' });

    const satirlar = servisSatirlariOlustur([zeytin, akasya], [sonra, baska, once]);

    expect(satirlar.map((s) => [s.route.id, s.child?.id])).toEqual([
      ['route-z', 'child-b'],
      ['route-z', 'child-a'],
      ['route-a', 'child-c'],
    ]);
  });

  it('güzergâh yoksa satır yok', () => {
    expect(servisSatirlariOlustur([], [C1, C2])).toEqual([]);
  });
});

describe('servisKolonlari', () => {
  it('başlıklar TRANSPORT_METIN.disaAktar.kolonlar sırasıyla, tipler kapasite hariç metin', () => {
    const kolonlar = servisKolonlari();

    expect(kolonlar.map((k) => k.baslik)).toEqual(Object.values(TRANSPORT_METIN.disaAktar.kolonlar));
    expect(kolonlar.map((k) => k.baslik)).toEqual([
      'Güzergâh',
      'Plaka',
      'Şoför',
      'Şoför Telefonu',
      'Kapasite',
      'Öğrenci',
      'Güzergâh Durumu',
    ]);
    expect(kolonlar.map((k) => k.tip)).toEqual(['metin', 'metin', 'metin', 'metin', 'sayi', 'metin', 'metin']);
  });

  it('hücre değerleri: güzergâh adı, plaka, şoför adı, şoför telefonu, kapasite, öğrenci adı, durum etiketi', () => {
    const [ad, plaka, sofor, telefon, kapasite, ogrenciAdi, durum] = servisKolonlari();
    const satir: ServisSatiri = { route: guzergah(), child: C1 };

    expect(ad.deger(satir)).toBe('Sabah Servisi');
    expect(plaka.deger(satir)).toBe('34 ABC 123');
    expect(sofor.deger(satir)).toBe('Hasan Koç');
    expect(telefon.deger(satir)).toBe('5551112233');
    expect(kapasite.deger(satir)).toBe(2);
    expect(ogrenciAdi.deger(satir)).toBe('Elif Yıldız');
    expect(durum.deger(satir)).toBe(TRANSPORT_METIN.liste.durum.active);
    expect(durum.deger(satir)).toBe('Aktif');
  });

  it('boş değerler: şoför yoksa "Şoför atanmadı" (liste metni), plaka ve telefon boş, kapasite null, öğrenci boş, pasif güzergâh "Pasif"', () => {
    const [, plaka, sofor, telefon, kapasite, ogrenciAdi, durum] = servisKolonlari();
    const bos: ServisSatiri = {
      route: guzergah({ plate: null, driverName: null, phone: null, capacity: null, active: false }),
      child: null,
    };

    expect(sofor.deger(bos)).toBe(TRANSPORT_METIN.liste.soforYok);
    expect(sofor.deger(bos)).toBe('Şoför atanmadı');
    expect(sofor.deger(bos)).not.toBe(TRANSPORT_METIN.ekle.soforYok);
    expect(plaka.deger(bos)).toBe('');
    expect(telefon.deger(bos)).toBe('');
    expect(kapasite.deger(bos)).toBeNull();
    expect(ogrenciAdi.deger(bos)).toBe('');
    expect(durum.deger(bos)).toBe(TRANSPORT_METIN.liste.durum.inactive);
    expect(durum.deger(bos)).toBe('Pasif');
  });

  it('iletişim sınırı: dosyadaki tek telefon şoförünkidir; öğrenci satırında başka iletişim sütunu yoktur', () => {
    const kolonlar = servisKolonlari();
    const satir: ServisSatiri = { route: guzergah({ phone: '5551112233' }), child: C1 };

    expect(kolonlar.filter((k) => /telefon/i.test(k.baslik)).map((k) => k.baslik)).toEqual(['Şoför Telefonu']);
    expect(kolonlar.some((k) => /e-posta|veli/i.test(k.baslik))).toBe(false);
    expect(kolonlar.filter((k) => String(k.deger(satir)).includes('5551112233'))).toHaveLength(1);
  });
});

describe('servisTanimiOlustur', () => {
  it('tanım alanları: belge adı, dosya adı gövdesi, okul, kampüs etiketi ve sütunlar', () => {
    const tanim = servisTanimiOlustur(tanimArgs({ kampusEtiketi: 'Merkez' }));

    expect(tanim.belgeAdi).toBe('Servis Listesi');
    expect(tanim.dosyaAdiGovdesi).toBe('servis-listesi');
    expect(tanim.okulAdi).toBe('Yıldız Anaokulu');
    expect(tanim.logoUrl).toBeNull();
    expect(tanim.kampusEtiketi).toBe('Merkez');
    expect(tanim.kolonlar).toHaveLength(7);
  });

  it('süzgeç özeti: kampüs etiketi varsa "Kampüs: Merkez", yoksa null', () => {
    expect(servisTanimiOlustur(tanimArgs({ kampusEtiketi: 'Merkez' })).filtreOzeti).toBe('Kampüs: Merkez');
    expect(servisTanimiOlustur(tanimArgs({ kampusEtiketi: undefined })).filtreOzeti).toBeNull();
  });

  it('satirlariGetir ekrandaki güzergâh ve öğrencilerden düzleşmiş satırları döner (ağ çağrısı yok, kırpma yok)', async () => {
    const args = tanimArgs();
    const tanim = servisTanimiOlustur(args);

    const sonuc = await tanim.satirlariGetir();

    expect(sonuc).toEqual({ satirlar: servisSatirlariOlustur(args.routes, args.children) });
    expect(sonuc.satirlar).toHaveLength(3);
    expect(sonuc.kirpildi).toBeUndefined();
  });

  it('ozetOlustur: güzergâh sayısı ve taşınan öğrenci sayısı', async () => {
    const tanim = servisTanimiOlustur(tanimArgs());
    const { satirlar } = await tanim.satirlariGetir();

    expect(tanim.ozetOlustur?.(satirlar)).toEqual([
      { etiket: 'Güzergâh sayısı', deger: '2' },
      { etiket: 'Taşınan öğrenci', deger: '2' },
    ]);
  });

  it('ozetOlustur kendisine verilen satırlardan hesaplar, tanım argümanlarından değil', () => {
    const tanim = servisTanimiOlustur(tanimArgs());

    expect(tanim.ozetOlustur?.([{ route: R1, child: C1 }])).toEqual([
      { etiket: TRANSPORT_METIN.disaAktar.ozet.guzergah, deger: '1' },
      { etiket: TRANSPORT_METIN.disaAktar.ozet.tasinan, deger: '1' },
    ]);
    expect(tanim.ozetOlustur?.([{ route: R2, child: null }])).toEqual([
      { etiket: TRANSPORT_METIN.disaAktar.ozet.guzergah, deger: '1' },
      { etiket: TRANSPORT_METIN.disaAktar.ozet.tasinan, deger: '0' },
    ]);
    expect(tanim.ozetOlustur?.([])).toEqual([
      { etiket: TRANSPORT_METIN.disaAktar.ozet.guzergah, deger: '0' },
      { etiket: TRANSPORT_METIN.disaAktar.ozet.tasinan, deger: '0' },
    ]);
  });
});

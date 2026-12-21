// apps/web/tests/features/staff-disa-aktarim.test.ts
// G109 T9 — personel listesinin "Dışa aktar" tanımı (features/staff-members/disa-aktarim.ts):
// sütun başlıkları ve tipleri, kişisel veri sınırı (telefon ve e-posta hiçbir sütunda yok),
// haftalık vardiya günleri, durum, süzgeç özeti, özet ve satır kaynağı. Tanım gerçektir,
// taklit yoktur: satırlar ekrandaki sorgudan hazır gelir. Saf `.test.ts` olduğundan `node`
// ortamında koşar (jsdom ve jest-dom eşleştiricileri yok).
import { describe, expect, it } from 'vitest';
import type { StaffMemberRow } from '../../src/features/staff-members/api';
import {
  GUN_ETIKETLERI,
  GUN_SIRASI,
  STAFF_MEMBERS_METIN,
  personelRolEtiket,
  vardiyaEtiket,
} from '../../src/features/staff-members/messages';
import {
  personelKolonlari,
  personelTanimiOlustur,
  type PersonelTanimArgs,
} from '../../src/features/staff-members/disa-aktarim';

function personel(ek: Partial<StaffMemberRow> = {}): StaffMemberRow {
  return {
    id: 'staff-1',
    name: 'Ayşe Yılmaz',
    role: 'ogretmen',
    phone: '5551234567',
    email: 'ayse@example.com',
    defaultShift: 'sabah',
    weeklyShifts: {},
    active: true,
    locationId: 'loc-1',
    ...ek,
  };
}

const KAMPUS_ADLARI: Record<string, string> = { 'loc-1': 'Merkez', 'loc-2': 'Bahçelievler' };
const kampusAdi = (id: string | undefined) => (id ? (KAMPUS_ADLARI[id] ?? '') : '');

function tanimArgs(ek: Partial<PersonelTanimArgs> = {}): PersonelTanimArgs {
  return {
    okulAdi: 'Demo Anaokulu',
    logoUrl: null,
    kampusEtiketi: undefined,
    rows: [personel()],
    bugunIzinliSayisi: 0,
    kampusGorunur: false,
    kampusAdi,
    ...ek,
  };
}

describe('personelKolonlari', () => {
  const GUN_BASLIKLARI = GUN_SIRASI.map((gun) => GUN_ETIKETLERI[gun]);

  it('kampüs kapalıyken Ad Soyad, Görev, Varsayılan Vardiya, beş gün, Durum; açıkken sona Kampüs eklenir; hepsi metin', () => {
    const kapali = personelKolonlari({ kampusGorunur: false, kampusAdi });
    expect(kapali.map((k) => k.baslik)).toEqual(['Ad Soyad', 'Görev', 'Varsayılan Vardiya', ...GUN_BASLIKLARI, 'Durum']);
    expect(kapali.map((k) => k.baslik)).toEqual([
      'Ad Soyad',
      'Görev',
      'Varsayılan Vardiya',
      'Pazartesi',
      'Salı',
      'Çarşamba',
      'Perşembe',
      'Cuma',
      'Durum',
    ]);
    expect(kapali.every((k) => k.tip === 'metin')).toBe(true);

    const acik = personelKolonlari({ kampusGorunur: true, kampusAdi });
    expect(acik.map((k) => k.baslik)).toEqual([...kapali.map((k) => k.baslik), 'Kampüs']);
    expect(acik.every((k) => k.tip === 'metin')).toBe(true);
  });

  it('başlıklar STAFF_MEMBERS_METIN.disaAktar.kolonlar ile aynı kaynaktan gelir', () => {
    const K = STAFF_MEMBERS_METIN.disaAktar.kolonlar;
    const baslik = personelKolonlari({ kampusGorunur: true, kampusAdi }).map((k) => k.baslik);
    expect(baslik[0]).toBe(K.adSoyad);
    expect(baslik[1]).toBe(K.gorev);
    expect(baslik[2]).toBe(K.varsayilanVardiya);
    expect(baslik[baslik.length - 2]).toBe(K.durum);
    expect(baslik[baslik.length - 1]).toBe(K.kampus);
  });

  it('hücre değerleri: ad, görev etiketi, varsayılan vardiya etiketi, durum, kampüs adı', () => {
    const kolonlar = personelKolonlari({ kampusGorunur: true, kampusAdi });
    const satir = personel({ role: 'asci', defaultShift: 'tam-gun', locationId: 'loc-2' });
    const deger = (baslik: string) => kolonlar.find((k) => k.baslik === baslik)?.deger(satir);

    expect(deger('Ad Soyad')).toBe('Ayşe Yılmaz');
    expect(deger('Görev')).toBe(personelRolEtiket('asci'));
    expect(deger('Görev')).toBe('Aşçı');
    expect(deger('Varsayılan Vardiya')).toBe(vardiyaEtiket('tam-gun'));
    expect(deger('Durum')).toBe('Aktif');
    expect(deger('Kampüs')).toBe('Bahçelievler');
  });

  it('arşivlenmiş (active: false) personel Durum sütununda "Arşivli" olur', () => {
    const durum = personelKolonlari({ kampusGorunur: false, kampusAdi }).find((k) => k.baslik === 'Durum');
    expect(durum?.deger(personel({ active: false }))).toBe('Arşivli');
    expect(durum?.deger(personel({ active: false }))).toBe(STAFF_MEMBERS_METIN.disaAktar.durum.arsivli);
    expect(durum?.deger(personel({ active: true }))).toBe(STAFF_MEMBERS_METIN.disaAktar.durum.aktif);
  });

  it('haftalık vardiya: yalnız istisna gün farklı, kalan günler varsayılan vardiyayı izler', () => {
    const kolonlar = personelKolonlari({ kampusGorunur: false, kampusAdi });
    const satir = personel({ defaultShift: 'sabah', weeklyShifts: { '2': 'ogle' } });
    const gun = (etiket: string) => kolonlar.find((k) => k.baslik === etiket)?.deger(satir);

    expect(gun(GUN_ETIKETLERI['2'])).toBe(vardiyaEtiket('ogle'));
    expect(gun(GUN_ETIKETLERI['2'])).toBe('Öğle');
    for (const kalan of ['1', '3', '4', '5'] as const) {
      expect(gun(GUN_ETIKETLERI[kalan])).toBe(vardiyaEtiket('sabah'));
    }
  });

  it('kişisel veri sınırı: telefon ve e-posta hiçbir sütunda yer almaz', () => {
    const satir = personel({ phone: '5551234567', email: 'ayse@example.com', locationId: 'loc-2' });
    const kolonlar = personelKolonlari({ kampusGorunur: true, kampusAdi });

    expect(kolonlar.every((k) => !String(k.deger(satir)).includes('5551234567'))).toBe(true);
    expect(kolonlar.every((k) => !String(k.deger(satir)).includes('ayse@example.com'))).toBe(true);
    expect(kolonlar.some((k) => /telefon|e-posta/i.test(k.baslik))).toBe(false);
  });
});

describe('personelTanimiOlustur', () => {
  it('tanım alanları: belge adı, dosya adı gövdesi, okul, logo, kampüs etiketi', () => {
    const tanim = personelTanimiOlustur(tanimArgs({ kampusEtiketi: 'Merkez' }));

    expect(tanim.belgeAdi).toBe('Personel Listesi');
    expect(tanim.dosyaAdiGovdesi).toBe('personel-listesi');
    expect(tanim.okulAdi).toBe('Demo Anaokulu');
    expect(tanim.logoUrl).toBeNull();
    expect(tanim.kampusEtiketi).toBe('Merkez');
    expect(tanim.kolonlar).toHaveLength(9);
    expect(personelTanimiOlustur(tanimArgs({ kampusGorunur: true })).kolonlar).toHaveLength(10);
  });

  it('süzgeç özeti: kampüs etiketi varken "Kampüs: …", yokken null', () => {
    expect(personelTanimiOlustur(tanimArgs({ kampusEtiketi: 'Merkez' })).filtreOzeti).toBe('Kampüs: Merkez');
    expect(personelTanimiOlustur(tanimArgs({ kampusEtiketi: 'Tüm kampüsler' })).filtreOzeti).toBe(
      'Kampüs: Tüm kampüsler',
    );
    expect(personelTanimiOlustur(tanimArgs()).filtreOzeti).toBeNull();
  });

  it('ozetOlustur: toplam personel (verilen satırlardan) ve bugün izinli (ekranın sayısı)', () => {
    const tanim = personelTanimiOlustur(tanimArgs({ bugunIzinliSayisi: 1 }));
    expect(tanim.ozetOlustur?.([personel(), personel({ id: 'staff-2' })])).toEqual([
      { etiket: 'Toplam personel', deger: '2' },
      { etiket: 'Bugün izinli', deger: '1' },
    ]);
  });

  it('izin verisi yokken (null) özetin "Bugün izinli" satırı "—" basar', () => {
    const tanim = personelTanimiOlustur(tanimArgs({ bugunIzinliSayisi: null }));
    expect(tanim.ozetOlustur?.([personel()])).toEqual([
      { etiket: 'Toplam personel', deger: '1' },
      { etiket: 'Bugün izinli', deger: '—' },
    ]);
    // Sıfır gerçek bir sayıdır, "veri yok" değildir: "0" olarak yazılır.
    expect(personelTanimiOlustur(tanimArgs({ bugunIzinliSayisi: 0 })).ozetOlustur?.([personel()])[1].deger).toBe('0');
  });

  it('satirlariGetir ekranda hazır satırları aynen döner (ağ çağrısı yok), kirpildi tanımsız', async () => {
    const satirlar = [personel(), personel({ id: 'staff-2', name: 'Bora Kaya', active: false })];
    const sonuc = await personelTanimiOlustur(tanimArgs({ rows: satirlar })).satirlariGetir();

    expect(sonuc.satirlar).toBe(satirlar);
    expect(sonuc.kirpildi).toBeUndefined();
  });
});

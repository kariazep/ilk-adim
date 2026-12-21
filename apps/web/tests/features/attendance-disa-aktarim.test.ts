// apps/web/tests/features/attendance-disa-aktarim.test.ts
// G109 T7 — /attendance/history "Dışa aktar" tanımı (features/attendance/disa-aktarim.ts): sütunlar,
// saat metni, teslim alan çözümü, PDF özeti ve süzgeç özeti. Saf TS; node ortamında koşar
// (jest-dom eşleştiricisi yok). Test makinesinin saat dilimi sabit değildir: saat beklentisi
// date-fns `format` ile aynı anın yerel saatinden hesaplanır, tarih beklentisi öğlen UTC anıdır.
import { describe, expect, it } from 'vitest';
import { format } from 'date-fns';
import type { DailySheetRow } from '../../src/features/attendance/api';
import { ATTENDANCE_METIN } from '../../src/features/attendance/messages';
import {
  saatMetni,
  yoklamaKolonlari,
  yoklamaOzeti,
  yoklamaTanimiOlustur,
  type YoklamaTanimArgs,
} from '../../src/features/attendance/disa-aktarim';

const K = ATTENDANCE_METIN.disaAktar.kolonlar;
const D = ATTENDANCE_METIN.durum;
const GIRIS_ISO = '2026-07-15T06:30:00Z';
const CIKIS_ISO = '2026-07-15T13:45:00Z';

function satir(ek: Partial<DailySheetRow> = {}): DailySheetRow {
  return {
    childId: 'child-1',
    firstName: 'Elif',
    lastName: 'Demir',
    status: 'present',
    checkInAt: GIRIS_ISO,
    checkOutAt: CIKIS_ISO,
    pickedUpBy: null,
    pickedUpByContact: null,
    note: null,
    ...ek,
  };
}

function tanimArgs(ek: Partial<YoklamaTanimArgs> = {}): YoklamaTanimArgs {
  return {
    okulAdi: 'Yıldız Anaokulu',
    logoUrl: null,
    kampusEtiketi: undefined,
    rows: [satir()],
    guardianNames: {},
    contactNames: {},
    sinifAdi: 'Kelebekler',
    tarih: new Date('2026-07-15T09:00:00Z'),
    ...ek,
  };
}

const KOLON_ARGS = { guardianNames: { 'veli-1': 'Ayşe Demir' }, contactNames: { 'kisi-1': 'Mehmet Demir' } };

function degerler(s: DailySheetRow, args = KOLON_ARGS) {
  return yoklamaKolonlari(args).map((k) => k.deger(s));
}

describe('yoklamaKolonlari', () => {
  it('başlıklar ATTENDANCE_METIN.disaAktar.kolonlar değerleriyle aynı sırada, hepsi metin tipinde', () => {
    const kolonlar = yoklamaKolonlari(KOLON_ARGS);

    expect(kolonlar.map((k) => k.baslik)).toEqual([K.ogrenci, K.durum, K.giris, K.cikis, K.teslimAlan, K.not]);
    expect(kolonlar.map((k) => k.tip)).toEqual(['metin', 'metin', 'metin', 'metin', 'metin', 'metin']);
  });

  it('bir satır için değerler: ad soyad, durum etiketi, giriş / çıkış saati, teslim alan veli, not', () => {
    const s = satir({ status: 'late', pickedUpBy: 'veli-1', note: 'Süt alerjisi var' });

    expect(degerler(s)).toEqual([
      'Elif Demir',
      D.late,
      format(new Date(GIRIS_ISO), 'HH:mm'),
      format(new Date(CIKIS_ISO), 'HH:mm'),
      'Ayşe Demir',
      'Süt alerjisi var',
    ]);
  });

  it('işaretlenmemiş satırda durum "İşaretlenmedi", saatler ve not boş metin olur', () => {
    const s = satir({ status: null, checkInAt: null, checkOutAt: null, note: null });
    const [, durum, giris, cikis, , not] = degerler(s);

    expect(durum).toBe(D.isaretsiz);
    expect(durum).toBe('İşaretlenmedi');
    expect(giris).toBe('');
    expect(cikis).toBe('');
    expect(not).toBe('');
  });

  it('teslim alan: veli adı → onaylı kişi adı → boş; çözülemeyen kimlik boş metin verir', () => {
    const teslim = (ek: Partial<DailySheetRow>) => degerler(satir(ek))[4];

    expect(teslim({ pickedUpBy: 'veli-1' })).toBe('Ayşe Demir');
    expect(teslim({ pickedUpByContact: 'kisi-1' })).toBe('Mehmet Demir');
    expect(teslim({ pickedUpBy: null, pickedUpByContact: null })).toBe('');
    expect(teslim({ pickedUpBy: 'veli-yok' })).toBe('');
    expect(teslim({ pickedUpByContact: 'kisi-yok' })).toBe('');
    expect(teslim({ pickedUpBy: 'veli-1', pickedUpByContact: 'kisi-1' })).toBe('Ayşe Demir');
  });
});

describe('saatMetni', () => {
  it('null boş metin, ISO an yerel HH:mm olur', () => {
    expect(saatMetni(null)).toBe('');
    expect(saatMetni(GIRIS_ISO)).toBe(format(new Date(GIRIS_ISO), 'HH:mm'));
    expect(saatMetni(GIRIS_ISO)).toMatch(/^\d{2}:\d{2}$/);
  });
});

describe('yoklamaOzeti', () => {
  it('beş durum satırı sırayla: geldi, gelmedi, geç geldi, izinli, işaretlenmedi sayıları', () => {
    const ozet = yoklamaOzeti([
      satir({ childId: 'a', status: 'present' }),
      satir({ childId: 'b', status: 'present' }),
      satir({ childId: 'c', status: 'absent' }),
      satir({ childId: 'd', status: null }),
    ]);

    expect(ozet).toEqual([
      { etiket: D.present, deger: '2' },
      { etiket: D.absent, deger: '1' },
      { etiket: D.late, deger: '0' },
      { etiket: D.excused, deger: '0' },
      { etiket: D.isaretsiz, deger: '1' },
    ]);
  });
});

describe('yoklamaTanimiOlustur', () => {
  it('rapor adı, dosya adı, okul bilgileri, birebir süzgeç özeti ve özet işlevi tanıma yazılır', () => {
    const tanim = yoklamaTanimiOlustur(tanimArgs({ kampusEtiketi: 'Merkez' }));

    expect(tanim.belgeAdi).toBe('Yoklama Çizelgesi');
    expect(tanim.dosyaAdiGovdesi).toBe('yoklama-cizelgesi');
    expect(tanim.okulAdi).toBe('Yıldız Anaokulu');
    expect(tanim.logoUrl).toBeNull();
    expect(tanim.kampusEtiketi).toBe('Merkez');
    expect(tanim.filtreOzeti).toBe('Sınıf: Kelebekler · Tarih: 15.07.2026');
    expect(tanim.kolonlar).toHaveLength(6);
    expect(tanim.ozetOlustur).toBe(yoklamaOzeti);
  });

  it('satirlariGetir ekrandaki satırları olduğu gibi döner (ağ çağrısı yok, kırpma yok)', async () => {
    const rows = [satir({ childId: 'a' }), satir({ childId: 'b', status: null })];
    const tanim = yoklamaTanimiOlustur(tanimArgs({ rows }));

    const sonuc = await tanim.satirlariGetir();

    expect(sonuc).toEqual({ satirlar: rows });
    expect(sonuc.satirlar).toBe(rows);
  });
});

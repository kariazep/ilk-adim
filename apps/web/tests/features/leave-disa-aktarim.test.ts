// apps/web/tests/features/leave-disa-aktarim.test.ts
// G109 T12 — izin listesinin "Dışa aktar" tanımı (features/leave/disa-aktarim.ts): sütun
// başlıkları ve tipleri, hücre değerleri (gün sayısı, tür ve durum etiketleri, tarih tipi,
// boş not), süzgeç özeti, PDF özeti ve eager satır kaynağı. Tanım gerçektir, taklit yoktur:
// satırlar ekrandaki sorgudan hazır gelir. Saf `.test.ts` olduğundan `node` ortamında koşar
// (jsdom ve jest-dom eşleştiricileri yok).
import { describe, expect, it } from 'vitest';
import type { StaffLeaveRow } from '../../src/features/leave/api';
import { LEAVE_METIN, izinTuruEtiket } from '../../src/features/leave/messages';
import {
  izinKolonlari,
  izinTanimiOlustur,
  type IzinTanimArgs,
} from '../../src/features/leave/disa-aktarim';

function izin(ek: Partial<StaffLeaveRow> = {}): StaffLeaveRow {
  return {
    id: 'leave-1',
    staffId: 'staff-1',
    staffName: 'Ayşe Yılmaz',
    type: 'yillik',
    startDate: '2026-08-01',
    endDate: '2026-08-03',
    note: null,
    status: 'pending',
    resolutionNote: null,
    createdAt: '2026-07-20T09:00:00.000Z',
    ...ek,
  };
}

function tanimArgs(ek: Partial<IzinTanimArgs> = {}): IzinTanimArgs {
  return {
    okulAdi: 'Yıldız Anaokulu',
    logoUrl: null,
    kampusEtiketi: undefined,
    leaves: [izin()],
    ...ek,
  };
}

describe('izinKolonlari', () => {
  it('başlıklar LEAVE_METIN.disaAktar.kolonlar sırasıyla, tipler metin · metin · tarih · tarih · sayi · metin · metin · metin · tarih', () => {
    const kolonlar = izinKolonlari();

    expect(kolonlar.map((k) => k.baslik)).toEqual(Object.values(LEAVE_METIN.disaAktar.kolonlar));
    expect(kolonlar.map((k) => k.baslik)).toEqual([
      'Personel',
      'İzin Türü',
      'Başlangıç',
      'Bitiş',
      'Gün',
      'Durum',
      'Not',
      'Karar Notu',
      'Talep Tarihi',
    ]);
    expect(kolonlar.map((k) => k.tip)).toEqual([
      'metin',
      'metin',
      'tarih',
      'tarih',
      'sayi',
      'metin',
      'metin',
      'metin',
      'tarih',
    ]);
  });

  // Y5-6 — kararı veren hesabın adı dışa aktarmada yok; karar notu ve talep tarihi durur.
  it('"Karar Veren" başlığı YOK', () => {
    expect(izinKolonlari().map((k) => k.baslik)).not.toContain('Karar Veren');
  });

  it('hücre değerleri: personel adı, tür etiketi, başlangıç ve bitiş (Date), gün sayısı, durum etiketi, talep tarihi (Date)', () => {
    const [personel, tur, baslangic, bitis, gun, durum, , , talep] = izinKolonlari();
    const satir = izin();

    expect(personel.deger(satir)).toBe('Ayşe Yılmaz');
    expect(tur.deger(satir)).toBe(izinTuruEtiket('yillik'));
    const baslangicDegeri = baslangic.deger(satir);
    const bitisDegeri = bitis.deger(satir);
    expect(baslangicDegeri instanceof Date).toBe(true);
    expect(bitisDegeri instanceof Date).toBe(true);
    expect((baslangicDegeri as Date).getTime()).toBe(new Date('2026-08-01').getTime());
    expect((bitisDegeri as Date).getTime()).toBe(new Date('2026-08-03').getTime());
    expect(gun.deger(satir)).toBe(3);
    expect(durum.deger(satir)).toBe(LEAVE_METIN.durum.pending);
    const talepDegeri = talep.deger(satir);
    expect(talepDegeri instanceof Date).toBe(true);
    expect((talepDegeri as Date).getTime()).toBe(new Date('2026-07-20T09:00:00.000Z').getTime());
  });

  it('tek günlük izin 1 gün sayılır; üç durum etiketi ayrı yazılır', () => {
    const [, , , , gun, durum] = izinKolonlari();

    expect(gun.deger(izin({ startDate: '2026-08-05', endDate: '2026-08-05' }))).toBe(1);
    expect(durum.deger(izin({ status: 'approved' }))).toBe(LEAVE_METIN.durum.approved);
    expect(durum.deger(izin({ status: 'rejected' }))).toBe(LEAVE_METIN.durum.rejected);
  });

  it('boş not ve karar notu boş metin olur; doluyken aynen yazılır', () => {
    const [, , , , , , not, kararNotu] = izinKolonlari();
    const bos = izin({ note: null, resolutionNote: null });
    const dolu = izin({
      note: 'Hastane randevusu',
      status: 'rejected',
      resolutionNote: 'O hafta kadro eksik',
    });

    expect(not.deger(bos)).toBe('');
    expect(kararNotu.deger(bos)).toBe('');
    expect(not.deger(dolu)).toBe('Hastane randevusu');
    expect(kararNotu.deger(dolu)).toBe('O hafta kadro eksik');
  });
});

describe('izinTanimiOlustur', () => {
  it('tanım alanları: belge adı, dosya adı gövdesi, okul, kampüs etiketi ve sütunlar', () => {
    const tanim = izinTanimiOlustur(tanimArgs({ kampusEtiketi: 'Merkez' }));

    expect(tanim.belgeAdi).toBe('İzin Listesi');
    expect(tanim.dosyaAdiGovdesi).toBe('izin-listesi');
    expect(tanim.okulAdi).toBe('Yıldız Anaokulu');
    expect(tanim.logoUrl).toBeNull();
    expect(tanim.kampusEtiketi).toBe('Merkez');
    expect(tanim.kolonlar).toHaveLength(9);
  });

  it('süzgeç özeti: kampüs etiketi varsa "Kampüs: Merkez", yoksa null', () => {
    expect(izinTanimiOlustur(tanimArgs({ kampusEtiketi: 'Merkez' })).filtreOzeti).toBe('Kampüs: Merkez');
    expect(izinTanimiOlustur(tanimArgs({ kampusEtiketi: undefined })).filtreOzeti).toBeNull();
  });

  it('satirlariGetir ekrandaki izinleri olduğu gibi döner (ağ çağrısı yok, kırpma yok)', async () => {
    const leaves = [izin({ id: 'leave-a' }), izin({ id: 'leave-b', status: 'approved' })];
    const tanim = izinTanimiOlustur(tanimArgs({ leaves }));

    const sonuc = await tanim.satirlariGetir();

    expect(sonuc).toEqual({ satirlar: leaves });
    expect(sonuc.satirlar).toBe(leaves);
    expect(sonuc.kirpildi).toBeUndefined();
  });

  it('ozetOlustur: bekleyen, onaylı ve reddedilen izin sayıları', () => {
    const tanim = izinTanimiOlustur(tanimArgs());

    expect(
      tanim.ozetOlustur?.([
        izin({ id: 'leave-a', status: 'pending' }),
        izin({ id: 'leave-b', status: 'approved' }),
        izin({ id: 'leave-c', status: 'approved' }),
      ]),
    ).toEqual([
      { etiket: 'Bekleyen', deger: '1' },
      { etiket: 'Onaylı', deger: '2' },
      { etiket: 'Reddedilen', deger: '0' },
    ]);
    expect(tanim.ozetOlustur?.([izin({ status: 'rejected' })])).toEqual([
      { etiket: LEAVE_METIN.disaAktar.ozet.bekleyen, deger: '0' },
      { etiket: LEAVE_METIN.disaAktar.ozet.onayli, deger: '0' },
      { etiket: LEAVE_METIN.disaAktar.ozet.reddedilen, deger: '1' },
    ]);
  });
});

// apps/web/tests/features/calendar-disa-aktarim.test.ts
// G109 T13 — takvimin "Dışa aktar" tanımı (features/calendar/disa-aktarim.ts): sütun başlıkları ve
// tipleri, hücre değerleri, süzgeç özeti, tanım alanları, özet ve satır kaynağı. Tanım gerçektir,
// taklit yoktur: etkinlikler ekrandaki süzgeçten hazır gelir. Saf `.test.ts` olduğundan `node`
// ortamında koşar (jsdom ve jest-dom eşleştiricileri yok).
import { describe, expect, it } from 'vitest';
import type { EventRow } from '../../src/features/calendar/api';
import { CALENDAR_METIN, EVENT_TYPE_LABELS } from '../../src/features/calendar/messages';
import {
  takvimFiltreOzeti,
  takvimKolonlari,
  takvimTanimiOlustur,
  type TakvimTanimArgs,
} from '../../src/features/calendar/disa-aktarim';

function etkinlik(ek: Partial<EventRow> = {}): EventRow {
  return {
    id: 'ev-1',
    title: 'Ekim Veli Toplantısı',
    eventDate: '2026-10-05',
    type: 'veli_toplantisi',
    description: 'Ekim ayı bilgilendirme toplantısı',
    location: 'Çok Amaçlı Salon',
    source: 'school',
    mebKey: null,
    createdAt: '2026-08-01T10:00:00.000Z',
    ...ek,
  };
}

function tanimArgs(ek: Partial<TakvimTanimArgs> = {}): TakvimTanimArgs {
  return {
    okulAdi: 'Demo Anaokulu',
    logoUrl: null,
    kampusEtiketi: undefined,
    events: [etkinlik()],
    turEtiketi: null,
    arama: '',
    ...ek,
  };
}

describe('takvimKolonlari', () => {
  it('başlıklar CALENDAR_METIN.disaAktar.kolonlar sırasındadır; tarih sütunu tarih, kalanı metin', () => {
    const kolonlar = takvimKolonlari();
    expect(kolonlar.map((k) => k.baslik)).toEqual(Object.values(CALENDAR_METIN.disaAktar.kolonlar));
    expect(kolonlar.map((k) => k.baslik)).toEqual(['Tarih', 'Başlık', 'Tür', 'Yer', 'Açıklama', 'Kaynak']);
    expect(kolonlar.map((k) => k.tip)).toEqual(['tarih', 'metin', 'metin', 'metin', 'metin', 'metin']);
  });

  it('hücre değerleri: tarih (UTC gece yarısı), başlık aynen, tür etiketi, yer, açıklama, kaynak', () => {
    const kolonlar = takvimKolonlari();
    const deger = (baslik: string, satir: EventRow) => kolonlar.find((k) => k.baslik === baslik)?.deger(satir);
    const satir = etkinlik();

    const tarih = deger('Tarih', satir);
    expect(tarih).toBeInstanceOf(Date);
    expect((tarih as Date).getTime()).toBe(new Date('2026-10-05').getTime());
    expect(deger('Başlık', satir)).toBe('Ekim Veli Toplantısı');
    expect(deger('Tür', satir)).toBe(EVENT_TYPE_LABELS.veli_toplantisi);
    expect(deger('Tür', satir)).toBe('Veli Toplantısı');
    expect(deger('Yer', satir)).toBe('Çok Amaçlı Salon');
    expect(deger('Açıklama', satir)).toBe('Ekim ayı bilgilendirme toplantısı');
    expect(deger('Kaynak', satir)).toBe('Okul');
  });

  it('yer ve açıklama boşsa (null) hücre boş metindir', () => {
    const kolonlar = takvimKolonlari();
    const satir = etkinlik({ location: null, description: null });
    expect(kolonlar.find((k) => k.baslik === 'Yer')?.deger(satir)).toBe('');
    expect(kolonlar.find((k) => k.baslik === 'Açıklama')?.deger(satir)).toBe('');
  });

  it('kaynak: MEB takviminden aktarılan "MEB", okulun kendi etkinliği "Okul"', () => {
    const kaynak = takvimKolonlari().find((k) => k.baslik === 'Kaynak');
    expect(kaynak?.deger(etkinlik({ source: 'meb', mebKey: 'ilk-ders-zili' }))).toBe(CALENDAR_METIN.disaAktar.kaynak.meb);
    expect(kaynak?.deger(etkinlik({ source: 'meb', mebKey: 'ilk-ders-zili' }))).toBe('MEB');
    expect(kaynak?.deger(etkinlik({ source: 'school' }))).toBe(CALENDAR_METIN.disaAktar.kaynak.okul);
    expect(kaynak?.deger(etkinlik({ source: 'school' }))).toBe('Okul');
  });

  it('her tür kendi etiketiyle yazılır (ham tür kodu çıktıya girmez)', () => {
    const tur = takvimKolonlari().find((k) => k.baslik === 'Tür');
    for (const [kod, etiket] of Object.entries(EVENT_TYPE_LABELS)) {
      expect(tur?.deger(etkinlik({ type: kod as EventRow['type'] }))).toBe(etiket);
    }
  });
});

describe('takvimFiltreOzeti', () => {
  it('tür etiketi ve kırpılmış arama " · " ile birleşir; arama tek tırnak içindedir', () => {
    expect(takvimFiltreOzeti({ turEtiketi: 'Veli Toplantısı', arama: '  kermes ', kampusEtiketi: undefined })).toBe(
      "Tür: Veli Toplantısı · Arama: 'kermes'",
    );
  });

  it('kampüs etiketi varsa sona " · Kampüs: …" eklenir', () => {
    expect(takvimFiltreOzeti({ turEtiketi: 'Veli Toplantısı', arama: '  kermes ', kampusEtiketi: 'Merkez' })).toBe(
      "Tür: Veli Toplantısı · Arama: 'kermes' · Kampüs: Merkez",
    );
    expect(takvimFiltreOzeti({ turEtiketi: null, arama: '', kampusEtiketi: 'Merkez' })).toBe('Kampüs: Merkez');
  });

  it('yalnız boşluktan oluşan arama atlanır', () => {
    expect(takvimFiltreOzeti({ turEtiketi: 'Resmi Tatil', arama: '   ', kampusEtiketi: undefined })).toBe(
      'Tür: Resmi Tatil',
    );
  });

  it('hiçbir süzgeç yoksa null döner', () => {
    expect(takvimFiltreOzeti({ turEtiketi: null, arama: '', kampusEtiketi: undefined })).toBeNull();
    expect(takvimFiltreOzeti({ turEtiketi: null, arama: '  ', kampusEtiketi: undefined })).toBeNull();
  });
});

describe('takvimTanimiOlustur', () => {
  it('tanım alanları: belge adı, dosya adı gövdesi, okul, logo, kampüs etiketi, süzgeç özeti, sütunlar', () => {
    const args = tanimArgs({
      kampusEtiketi: 'Merkez',
      turEtiketi: 'Resmi Tatil',
      arama: 'bayram',
    });
    const tanim = takvimTanimiOlustur(args);

    expect(tanim.belgeAdi).toBe('Etkinlik Listesi');
    expect(tanim.dosyaAdiGovdesi).toBe('etkinlik-listesi');
    expect(tanim.okulAdi).toBe('Demo Anaokulu');
    expect(tanim.logoUrl).toBeNull();
    expect(tanim.kampusEtiketi).toBe('Merkez');
    expect(tanim.filtreOzeti).toBe(takvimFiltreOzeti(args));
    expect(tanim.filtreOzeti).toBe("Tür: Resmi Tatil · Arama: 'bayram' · Kampüs: Merkez");
    expect(tanim.kolonlar).toHaveLength(6);
    expect(takvimTanimiOlustur(tanimArgs()).filtreOzeti).toBeNull();
  });

  it('ozetOlustur: toplam etkinlik (verilen satırlardan)', () => {
    const tanim = takvimTanimiOlustur(tanimArgs());
    expect(tanim.ozetOlustur?.([etkinlik(), etkinlik({ id: 'ev-2' })])).toEqual([
      { etiket: 'Toplam etkinlik', deger: '2' },
    ]);
  });

  it('satirlariGetir ekranda süzülmüş etkinlikleri aynen döner (ağ çağrısı yok), kirpildi tanımsız', async () => {
    const events = [etkinlik(), etkinlik({ id: 'ev-2', title: 'Bahar Şenliği', source: 'meb' })];
    const sonuc = await takvimTanimiOlustur(tanimArgs({ events })).satirlariGetir();

    expect(sonuc.satirlar).toBe(events);
    expect(sonuc.kirpildi).toBeUndefined();
  });
});

// apps/web/tests/features/summaries-disa-aktarim.test.ts
// G109 T14 + T15 — Personel ve Sınıf Özeti ile Veli ve Aidat Takibi'nin "Dışa aktar" tanımları
// (features/summaries/disa-aktarim.ts): sütun başlıkları ve tipleri, hücre değerleri, süzgeç
// özeti, özet, ölçüt satırları ve satır kaynağı. Tanımlar gerçektir, taklit yoktur: satırlar
// ekrandaki sorgulardan hazır gelir. Saf `.test.ts` olduğundan `node` ortamında koşar (jsdom ve
// jest-dom eşleştiricileri yok).
import { describe, expect, it } from 'vitest';
import { bugunGgAaYyyy } from '../../src/lib/disa-aktarim';
import type { SinifSatiri } from '../../src/features/summaries/hesaplar';
import { SUMMARIES_METIN } from '../../src/features/summaries/messages';
import {
  ogretmenOzetKolonlari,
  ogretmenOzetTanimiOlustur,
  veliOzetKolonlari,
  veliOzetSatirlari,
  veliOzetTanimiOlustur,
  type OgretmenOzetTanimArgs,
  type VeliOzetSatirlariArgs,
  type VeliOzetTanimArgs,
} from '../../src/features/summaries/disa-aktarim';

const K = SUMMARIES_METIN.ogretmen.tablo.kolonlar;

function sinifSatiri(ek: Partial<SinifSatiri> = {}): SinifSatiri {
  return {
    classId: 'c1',
    className: 'Papatya',
    ogretmenAdi: 'Ayşe Yılmaz',
    gelenSayisi: 8,
    izinliSayisi: 1,
    yokSayisi: 2,
    raporYazildiMi: true,
    ...ek,
  };
}

function ogretmenArgs(ek: Partial<OgretmenOzetTanimArgs> = {}): OgretmenOzetTanimArgs {
  return {
    okulAdi: 'Demo Anaokulu',
    logoUrl: null,
    kampusEtiketi: undefined,
    satirlar: [sinifSatiri()],
    gorevdeSayisi: 3,
    bekleyenMazeret: 2,
    ...ek,
  };
}

function veliArgs(ek: Partial<VeliOzetSatirlariArgs> = {}): VeliOzetSatirlariArgs {
  return {
    veliSayisi: 5,
    kvkkBekleyenSayisi: 2,
    aidatGuncelOrani: null,
    ...ek,
  };
}

function veliTanimArgs(ek: Partial<VeliOzetTanimArgs> = {}): VeliOzetTanimArgs {
  return {
    okulAdi: 'Demo Anaokulu',
    logoUrl: null,
    kampusEtiketi: undefined,
    satirlar: veliOzetSatirlari(veliArgs()),
    ...ek,
  };
}

describe('ogretmenOzetKolonlari', () => {
  it('başlıklar ekrandaki tabloyla aynı kaynaktan ve aynı sırada gelir; sayı sütunları sayı tipinde', () => {
    const kolonlar = ogretmenOzetKolonlari();
    expect(kolonlar.map((k) => k.baslik)).toEqual([K.ogretmen, K.sinif, K.geldi, K.izinli, K.yok, K.gunlukRapor]);
    expect(kolonlar.map((k) => k.baslik)).toEqual(['Öğretmen', 'Sınıf', 'Geldi', 'İzinli', 'Yok', 'Günlük Rapor']);
    expect(kolonlar.map((k) => k.tip)).toEqual(['metin', 'metin', 'sayi', 'sayi', 'sayi', 'metin']);
  });

  it('hücre değerleri: öğretmen adı aynen, sınıf adı, sayılar number, rapor durumu etiketi', () => {
    const kolonlar = ogretmenOzetKolonlari();
    const satir = sinifSatiri();
    const deger = (baslik: string, s: SinifSatiri) => kolonlar.find((k) => k.baslik === baslik)?.deger(s);

    expect(deger(K.ogretmen, satir)).toBe('Ayşe Yılmaz');
    expect(deger(K.sinif, satir)).toBe('Papatya');
    expect(deger(K.geldi, satir)).toBe(8);
    expect(deger(K.izinli, satir)).toBe(1);
    expect(deger(K.yok, satir)).toBe(2);
    expect(typeof deger(K.geldi, satir)).toBe('number');
    expect(deger(K.gunlukRapor, satir)).toBe(SUMMARIES_METIN.ogretmen.tablo.raporYazildi);
    expect(deger(K.gunlukRapor, satir)).toBe('Yazıldı');
    expect(deger(K.gunlukRapor, sinifSatiri({ raporYazildiMi: false }))).toBe(
      SUMMARIES_METIN.ogretmen.tablo.raporYazilmadi,
    );
    expect(deger(K.gunlukRapor, sinifSatiri({ raporYazildiMi: false }))).toBe('Yazılmadı');
  });

  it('öğretmen atanmamışsa (boş ad) ekrandaki tabloyla aynı "Atanmamış" metni yazılır', () => {
    const ogretmen = ogretmenOzetKolonlari().find((k) => k.baslik === K.ogretmen);
    expect(ogretmen?.deger(sinifSatiri({ ogretmenAdi: '' }))).toBe(SUMMARIES_METIN.ogretmen.tablo.ogretmenYok);
    expect(ogretmen?.deger(sinifSatiri({ ogretmenAdi: '' }))).toBe('Atanmamış');
  });
});

describe('ogretmenOzetTanimiOlustur', () => {
  it('tanım alanları: belge adı, dosya adı gövdesi, okul, logo, kampüs etiketi, sütunlar', () => {
    const tanim = ogretmenOzetTanimiOlustur(ogretmenArgs({ kampusEtiketi: 'Merkez' }));

    expect(tanim.belgeAdi).toBe('Personel ve Sınıf Özeti');
    expect(tanim.dosyaAdiGovdesi).toBe('personel-ve-sinif-ozeti');
    expect(tanim.okulAdi).toBe('Demo Anaokulu');
    expect(tanim.logoUrl).toBeNull();
    expect(tanim.kampusEtiketi).toBe('Merkez');
    expect(tanim.kolonlar).toHaveLength(6);
  });

  it('süzgeç özeti: bugünün tarihi; kampüs etiketi varsa sona " · Kampüs: …" eklenir', () => {
    expect(ogretmenOzetTanimiOlustur(ogretmenArgs()).filtreOzeti).toBe(`Tarih: ${bugunGgAaYyyy()}`);
    expect(ogretmenOzetTanimiOlustur(ogretmenArgs({ kampusEtiketi: 'Merkez' })).filtreOzeti).toBe(
      `Tarih: ${bugunGgAaYyyy()} · Kampüs: Merkez`,
    );
  });

  it('ozetOlustur: görevdeki öğretmen ve bekleyen mazeret sayıları (ekranın sayıları)', () => {
    const tanim = ogretmenOzetTanimiOlustur(ogretmenArgs({ gorevdeSayisi: 3, bekleyenMazeret: 2 }));
    expect(tanim.ozetOlustur?.([sinifSatiri()])).toEqual([
      { etiket: 'Görevdeki öğretmen', deger: '3' },
      { etiket: 'Bekleyen mazeret', deger: '2' },
    ]);
  });

  it('satirlariGetir ekranda hazır satırları aynen döner (ağ çağrısı yok), kirpildi tanımsız', async () => {
    const satirlar = [sinifSatiri(), sinifSatiri({ classId: 'c2', className: 'Menekşe', ogretmenAdi: '' })];
    const sonuc = await ogretmenOzetTanimiOlustur(ogretmenArgs({ satirlar })).satirlariGetir();

    expect(sonuc.satirlar).toBe(satirlar);
    expect(sonuc.kirpildi).toBeUndefined();
  });
});

describe('veliOzetSatirlari', () => {
  // Y4-4 — "Bekleyen dekont" ölçütü dekont onay kuyruğuyla birlikte kalktı: altı → beş satır.
  // Y4-5a — "Günlük akış okuma oranı" ölçütü okundu izleriyle birlikte kalktı: beş → dört satır.
  // Y4-8 F11 — "Davet bekleyen" ölçütü rapordan kalktı: dört → üç satır.
  it('üç ölçüt satırı ekrandaki kart sırasıyla yazılır; hesaplanamayan oran "—"', () => {
    expect(veliOzetSatirlari(veliArgs())).toEqual([
      { olcut: 'Kayıtlı veli', deger: '5' },
      { olcut: 'Fotoğraf izni bekleyen', deger: '2' },
      { olcut: 'Aidatı güncel oranı', deger: '—' },
    ]);
  });

  it('oran ekrandaki biçimle birebir: sıfır yüzde "%0" olur ("—" değil), null yalnız "—"', () => {
    const satirlar = veliOzetSatirlari(veliArgs({ aidatGuncelOrani: 0 }));
    expect(satirlar[2]).toEqual({ olcut: 'Aidatı güncel oranı', deger: '%0' });
    expect(veliOzetSatirlari(veliArgs({ aidatGuncelOrani: null }))[2].deger).toBe('—');
    expect(veliOzetSatirlari(veliArgs({ aidatGuncelOrani: 100 }))[2].deger).toBe('%100');
  });

  it('dosyada davet satırı yoktur: hiçbir ölçüt adı "davet" sözcüğünü taşımaz', () => {
    const satirlar = veliOzetSatirlari(veliArgs());
    expect(satirlar).toHaveLength(3);
    for (const satir of satirlar) expect(satir.olcut.toLocaleLowerCase('tr')).not.toContain('davet');
  });
});

describe('veliOzetKolonlari', () => {
  it('iki metin sütunu: Ölçüt ve Değer', () => {
    const kolonlar = veliOzetKolonlari();
    expect(kolonlar.map((k) => k.baslik)).toEqual(['Ölçüt', 'Değer']);
    expect(kolonlar.map((k) => k.tip)).toEqual(['metin', 'metin']);
    expect(kolonlar.map((k) => k.deger({ olcut: 'Kayıtlı veli', deger: '5' }))).toEqual(['Kayıtlı veli', '5']);
  });
});

describe('veliOzetTanimiOlustur', () => {
  it('tanım alanları: belge adı, dosya adı gövdesi, okul, logo, kampüs etiketi, sütunlar', () => {
    const tanim = veliOzetTanimiOlustur(veliTanimArgs({ kampusEtiketi: 'Merkez' }));

    expect(tanim.belgeAdi).toBe('Veli ve Aidat Takibi');
    expect(tanim.dosyaAdiGovdesi).toBe('veli-ve-aidat-takibi');
    expect(tanim.okulAdi).toBe('Demo Anaokulu');
    expect(tanim.logoUrl).toBeNull();
    expect(tanim.kampusEtiketi).toBe('Merkez');
    expect(tanim.kolonlar).toHaveLength(2);
  });

  it('süzgeç özeti: kampüs etiketi varken "Kampüs: …", yokken null; özet bloğu yok', () => {
    expect(veliOzetTanimiOlustur(veliTanimArgs({ kampusEtiketi: 'Merkez' })).filtreOzeti).toBe('Kampüs: Merkez');
    expect(veliOzetTanimiOlustur(veliTanimArgs()).filtreOzeti).toBeNull();
    expect(veliOzetTanimiOlustur(veliTanimArgs()).ozetOlustur).toBeUndefined();
  });

  it('satirlariGetir ölçüt satırlarını aynen döner (ağ çağrısı yok), kirpildi tanımsız', async () => {
    const satirlar = veliOzetSatirlari(veliArgs());
    const sonuc = await veliOzetTanimiOlustur(veliTanimArgs({ satirlar })).satirlariGetir();

    expect(sonuc.satirlar).toBe(satirlar);
    expect(sonuc.kirpildi).toBeUndefined();
  });
});

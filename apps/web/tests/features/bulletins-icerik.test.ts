// apps/web/tests/features/bulletins-icerik.test.ts — G23 Faz 6: SAF
// (React'siz) içerik dönüşümlerinin testleri (kart §7.8). `temizleIcerik`
// sahte-"Güncellendi" önlemini (§3.5), `gizliBolumleriKoru` gizli bölümün
// mevcut içeriğinin korunmasını (§3.6), `kopyalanacakIcerik` "Dünü kopyala"
// akışının gizli-bölüm elemesini (karar d) kanıtlar.
import { describe, it, expect } from 'vitest';
import type { BulletinContent, BulletinSectionKey } from '@shared/bulletins';
import {
  gorunurBolumler,
  temizleIcerik,
  gizliBolumleriKoru,
  kopyalanacakIcerik,
  bultenDuzMetni,
} from '../../src/features/bulletins/icerik';
import type { BulletinSettingsRow } from '../../src/features/bulletins/api';
import {
  BULTEN_METIN,
  BULTEN_BOLUM_METIN,
  BULTEN_OGUN_METIN,
  BULTEN_PORSIYON_METIN,
  formatBultenTarihi,
} from '../../src/features/bulletins/messages';

function ayar(overrides: Partial<BulletinSettingsRow> = {}): BulletinSettingsRow {
  return {
    bolumEtkinlikler: true,
    bolumBeslenme: true,
    bolumUyku: true,
    bolumRuhHali: true,
    bolumYarinNotlari: true,
    bolumFotograflar: true,
    ...overrides,
  };
}

describe('gorunurBolumler', () => {
  it('altı bayrak da true iken altı bölümü de döner (fotograflar DAHİL)', () => {
    const sonuc = gorunurBolumler(ayar());
    expect(sonuc.size).toBe(6);
    expect(sonuc.has('fotograflar')).toBe(true);
  });

  it('kapalı bir bölüm kümede YOK', () => {
    const sonuc = gorunurBolumler(ayar({ bolumRuhHali: false }));
    expect(sonuc.has('ruh_hali')).toBe(false);
    expect(sonuc.has('etkinlikler')).toBe(true);
  });
});

describe('temizleIcerik (§3.5 — sahte-"Güncellendi" önlemi)', () => {
  it('boş metin anahtarı DÜŞER — anahtar hiç OLUŞMAZ (undefined atanmaz)', () => {
    const sonuc = temizleIcerik({ etkinlikler: '' });
    expect('etkinlikler' in sonuc).toBe(false);
  });

  it('yalnız whitespace olan metin anahtarı da DÜŞER', () => {
    const sonuc = temizleIcerik({ ruh_hali: '   ' });
    expect('ruh_hali' in sonuc).toBe(false);
  });

  it('dolu metin değeri trim uygulanmış hâlde KALIR', () => {
    const sonuc = temizleIcerik({ yarin_notlari: '  Kitap getir  ' });
    expect(sonuc.yarin_notlari).toBe('Kitap getir');
  });

  it('boş beslenme nesnesi (hiçbir öğün seçilmemiş) DÜŞER', () => {
    const sonuc = temizleIcerik({ beslenme: {} });
    expect('beslenme' in sonuc).toBe(false);
  });

  it('kısmi beslenme (yalnız bir öğün seçili) KALIR — diğer öğünler eklenmez', () => {
    const sonuc = temizleIcerik({ beslenme: { kahvalti: 'all' } });
    expect(sonuc.beslenme).toEqual({ kahvalti: 'all' });
  });

  it('uyudu=false iken sure_dakika GİTMEZ (RPC gecersiz_girdi dalının aynası)', () => {
    // Zod normalde bu kombinasyonu reddeder ama saf fonksiyon KENDİ
    // güvencesini de taşır — kasıtlı geçersiz girdiyle test edilir.
    const sonuc = temizleIcerik({ uyku: { uyudu: false, sure_dakika: 45 } as BulletinContent['uyku'] });
    expect(sonuc.uyku).toEqual({ uyudu: false });
  });

  it('uyudu=true ve sure_dakika dolu iken İKİSİ DE KALIR', () => {
    const sonuc = temizleIcerik({ uyku: { uyudu: true, sure_dakika: 90 } });
    expect(sonuc.uyku).toEqual({ uyudu: true, sure_dakika: 90 });
  });

  it('hiç dokunulmamış (undefined) bölüm anahtarları sonuçta YOK', () => {
    const sonuc = temizleIcerik({});
    expect(Object.keys(sonuc)).toEqual([]);
  });

  it('fotograflar hiçbir zaman content anahtarı olarak ELE ALINMAZ', () => {
    const sonuc = temizleIcerik({ etkinlikler: 'Bahçe oyunu' });
    expect('fotograflar' in sonuc).toBe(false);
  });
});

describe('gizliBolumleriKoru (§3.6 — gizli bölümün mevcut içeriği korunur)', () => {
  const TUM_BOLUMLER = new Set<BulletinSectionKey>([
    'etkinlikler',
    'beslenme',
    'uyku',
    'ruh_hali',
    'yarin_notlari',
    'fotograflar',
  ]);

  it('mevcut null ise (yeni bülten) yeni içerik AYNEN döner', () => {
    const yeni: BulletinContent = { etkinlikler: 'Bahçe oyunu' };
    expect(gizliBolumleriKoru(yeni, null, TUM_BOLUMLER)).toEqual(yeni);
  });

  it('gizli bölümün MEVCUT değeri korunur (silinmez)', () => {
    const mevcut: BulletinContent = { ruh_hali: 'Neşeli' };
    const gorunur = new Set<BulletinSectionKey>(['etkinlikler', 'beslenme', 'uyku', 'yarin_notlari', 'fotograflar']); // ruh_hali GİZLİ
    const yeni: BulletinContent = { etkinlikler: 'Bahçe oyunu' };
    const sonuc = gizliBolumleriKoru(yeni, mevcut, gorunur);
    expect(sonuc.ruh_hali).toBe('Neşeli');
    expect(sonuc.etkinlikler).toBe('Bahçe oyunu');
  });

  it('gizli bölüm mevcutta da YOKSA (hiç dolmamış) oluşturulmaz', () => {
    const mevcut: BulletinContent = { etkinlikler: 'Bahçe oyunu' }; // ruh_hali hiç yok
    const gorunur = new Set<BulletinSectionKey>(['etkinlikler', 'beslenme', 'uyku', 'yarin_notlari', 'fotograflar']);
    const sonuc = gizliBolumleriKoru({}, mevcut, gorunur);
    expect('ruh_hali' in sonuc).toBe(false);
  });

  it('görünür bölümler formdan gelen (yeni) değeri kullanır — mevcut değer ÜZERİNE YAZMAZ', () => {
    const mevcut: BulletinContent = { etkinlikler: 'Dünkü etkinlik' };
    const yeni: BulletinContent = { etkinlikler: 'Bugünkü etkinlik' };
    const sonuc = gizliBolumleriKoru(yeni, mevcut, TUM_BOLUMLER);
    expect(sonuc.etkinlikler).toBe('Bugünkü etkinlik');
  });
});

describe('kopyalanacakIcerik (karar d — "Dünü kopyala")', () => {
  it('gizli bölüm anahtarları ELENİR — yeni bültende HİÇ oluşmaz', () => {
    const onceki: BulletinContent = { etkinlikler: 'Bahçe oyunu', ruh_hali: 'Neşeli' };
    const gorunur = new Set<BulletinSectionKey>(['etkinlikler', 'beslenme', 'uyku', 'yarin_notlari', 'fotograflar']); // ruh_hali GİZLİ
    const sonuc = kopyalanacakIcerik(onceki, gorunur);
    expect(sonuc.etkinlikler).toBe('Bahçe oyunu');
    expect('ruh_hali' in sonuc).toBe(false);
  });

  it('görünür bölümlerin tamamı önceki değerlerle taşınır', () => {
    const onceki: BulletinContent = {
      etkinlikler: 'Bahçe oyunu',
      beslenme: { kahvalti: 'all' },
      uyku: { uyudu: true, sure_dakika: 60 },
      ruh_hali: 'Neşeli',
      yarin_notlari: 'Kitap getir',
    };
    const gorunur = new Set<BulletinSectionKey>([
      'etkinlikler',
      'beslenme',
      'uyku',
      'ruh_hali',
      'yarin_notlari',
      'fotograflar',
    ]);
    expect(kopyalanacakIcerik(onceki, gorunur)).toEqual(onceki);
  });

  it('önceki bültende bir bölüm hiç yoksa (undefined) sonuçta da YOK', () => {
    const onceki: BulletinContent = { etkinlikler: 'Bahçe oyunu' };
    const gorunur = new Set<BulletinSectionKey>(['etkinlikler', 'beslenme', 'uyku', 'ruh_hali', 'yarin_notlari', 'fotograflar']);
    const sonuc = kopyalanacakIcerik(onceki, gorunur);
    expect('beslenme' in sonuc).toBe(false);
  });
});

// Y4-5b (F3) — Günlük Akış çıktısının düz metni: başlık, sınıf, tarih ve yalnız AÇIK bölümler.
// Öğrenciye özel not bu işlevin girdisinde bile yoktur; fotoğraf bölümü metne hiç girmez.
describe('bultenDuzMetni (Y4-5b F3)', () => {
  const tumIcerik: BulletinContent = {
    etkinlikler: 'Bahçede boyama yaptık.',
    beslenme: { kahvalti: 'all', ogle: 'some' },
    uyku: { uyudu: true, sure_dakika: 90 },
    ruh_hali: 'Neşeli',
    yarin_notlari: 'Yağmurluk getirin.',
  };

  it('başlık, sınıf, tarih ve görünür bölümleri etiketleriyle yazar; ham enum değeri yazmaz', () => {
    const metin = bultenDuzMetni({
      baslik: 'Bugünkü akış',
      sinifAdi: 'Kelebekler',
      tarih: '2026-08-06',
      icerik: tumIcerik,
      gorunur: gorunurBolumler(ayar()),
    });

    expect(metin).toContain('Bugünkü akış');
    expect(metin).toContain(BULTEN_METIN.cikti.etiketliSatir(BULTEN_METIN.form.sinifEtiketi, 'Kelebekler'));
    expect(metin).toContain(BULTEN_METIN.cikti.etiketliSatir(BULTEN_METIN.form.tarihEtiketi, formatBultenTarihi('2026-08-06')));
    expect(metin).toContain(BULTEN_BOLUM_METIN.etkinlikler);
    expect(metin).toContain('Bahçede boyama yaptık.');
    expect(metin).toContain(BULTEN_METIN.cikti.etiketliSatir(BULTEN_OGUN_METIN.kahvalti, BULTEN_PORSIYON_METIN.all));
    expect(metin).toContain(BULTEN_METIN.cikti.etiketliSatir(BULTEN_OGUN_METIN.ogle, BULTEN_PORSIYON_METIN.some));
    expect(metin).toContain(BULTEN_METIN.cikti.uykuMetni(true, 90));
    expect(metin).toContain('Neşeli');
    expect(metin).toContain('Yağmurluk getirin.');
    // Ham veritabanı değerleri ('all', 'some') ve fotoğraf bölümü metne girmez.
    expect(metin).not.toMatch(/\ball\b|\bsome\b/);
    expect(metin).not.toContain(BULTEN_BOLUM_METIN.fotograflar);
  });

  it('kapalı bölümün içeriğini yazmaz', () => {
    const metin = bultenDuzMetni({
      baslik: 'Bugünkü akış',
      sinifAdi: 'Kelebekler',
      tarih: '2026-08-06',
      icerik: tumIcerik,
      gorunur: gorunurBolumler(ayar({ bolumRuhHali: false, bolumBeslenme: false })),
    });

    expect(metin).not.toContain('Neşeli');
    expect(metin).not.toContain(BULTEN_BOLUM_METIN.ruh_hali);
    expect(metin).not.toContain(BULTEN_BOLUM_METIN.beslenme);
    expect(metin).not.toContain(BULTEN_PORSIYON_METIN.all);
    expect(metin).toContain('Bahçede boyama yaptık.');
  });

  it('açık ama boş bölümü atlar; uyumadıysa süre yazılmaz', () => {
    const metin = bultenDuzMetni({
      baslik: 'Bugünkü akış',
      sinifAdi: 'Kelebekler',
      tarih: '2026-08-06',
      icerik: { uyku: { uyudu: false } },
      gorunur: gorunurBolumler(ayar()),
    });

    expect(metin).not.toContain(BULTEN_BOLUM_METIN.etkinlikler);
    expect(metin).not.toContain(BULTEN_BOLUM_METIN.yarin_notlari);
    expect(metin).toContain(BULTEN_METIN.cikti.uykuMetni(false));
  });

  it('içerikte fazladan bir özel not alanı olsa bile metne geçmez (yalnız bilinen bölümler okunur)', () => {
    const icerik = { ...tumIcerik, ozelNot: 'Ayşe bugün ateşlendi' } as unknown as BulletinContent;
    const metin = bultenDuzMetni({
      baslik: 'Bugünkü akış',
      sinifAdi: 'Kelebekler',
      tarih: '2026-08-06',
      icerik,
      gorunur: gorunurBolumler(ayar()),
    });

    expect(metin).not.toContain('Ayşe bugün ateşlendi');
  });
});

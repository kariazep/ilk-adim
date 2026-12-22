// Sanal makine adım üreteci (Y6-8 kartı P2, A6, G8, G10; kabul 1): tur listesi ekran turunun 31 adresiyle birebir, bağlantı ve
// alan adları uygulamanın kendi metin sabitlerinden gelir (kaynak değişince çıktı değişir), uygulama parolası yalnız onu
// taşıması gereken adım dosyalarına yazılır ve günlük satırında `deger` maskelenir.
import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ADIM_DOSYALARI,
  GIRDI_DOSYALARI,
  IKINCI_OGRENCI,
  ISLEMLER,
  KIMLIK,
  KURA,
  LISANS_KVKK,
  MISAFIR_KLASORLERI,
  OGRENCI,
  OKUL,
  SAGLIK_NOTU,
  adimSatiri,
  diskOkuyucu,
  dosyaAcAdimlari,
  dosyaSilAdimlari,
  dosyaYukleAdimlari,
  elimdeYedekAdimlari,
  elimdeYedekKilitAdimlari,
  elimdeYedekKurAdimlari,
  elleYedekYukleAdimlari,
  evKilitKlasorAdimlari,
  evYedegiYukleAdimlari,
  evrakUret,
  fotoUret,
  geriYukleAdimlari,
  guncellemeGuncelAdimlari,
  guncellemeKurAdimlari,
  hataEkraniAdimlari,
  hataTanilamaAdimlari,
  ikiOgrenciDenetimAdimlari,
  ilkAcilisAdimlari,
  imhaOnayAdimlari,
  isMetinleriniOku,
  kaldirAcikAdimlari,
  kaldirVazgecAdimlari,
  kaldirVeriKalsinAdimlari,
  kaldirVeriSilAdimlari,
  kapatmaAdimlari,
  kopyaKapaliAdimlari,
  kopyaKapatAdimlari,
  kurucuMetinleriniOku,
  lisansAdimlari,
  nsisParcalari,
  ogrenciDenetimAdimlari,
  kilitAcilirAdimlari,
  kilitAcmaAdimlari,
  kilitPanelAdimlari,
  panelBekleAdimlari,
  yedekSorusuAdimlari,
  yerindeKilitAcmaAdimlari,
  kuraAdayiDogumu,
  kuraDonemi,
  kuraKurAdimlari,
  metinleriOku,
  ogrenciKurAdimlari,
  oncekiVeriyeDonAdimlari,
  panelDenetimAdimlari,
  pdfKaydetAdimlari,
  pdfUretAdimlari,
  rastgeleParola,
  saglikGezAdimlari,
  saglikGirAdimlari,
  sahneAcAdimlari,
  saklamaKurAdimlari,
  tanilamaAdimlari,
  tekOgrenciDenetimAdimlari,
  torenCevrimdisiAdimlari,
  torenCevrimiciAdimlari,
  torenSalonAdimlari,
  turAdimlari,
  turAdresleri,
  tutanakAdimlari,
  uret,
  yedekAlAdimlari,
  type Adim,
  type IsKlasorleri,
  type KaynakOkuyucu,
} from '../arac/vm/adim-uret.ts';
import { ANA_MESAJLAR } from '../src/mesajlar/ana.ts';

const MASAUSTU = path.resolve(import.meta.dirname, '..');

/** Ekran turunun adres listesi (tests/e2e/yardimci/tur.ts `TUR_ADRESLERI`); dosya Playwright ithal ettiği için metinden okunur. */
function e2eTurAdresleri(): string[] {
  const metin = fs.readFileSync(path.join(MASAUSTU, 'tests', 'e2e', 'yardimci', 'tur.ts'), 'utf8');
  const dizi = (ad: string): string[] => {
    const eslesme = new RegExp(`const ${ad} = \\[([\\s\\S]*?)\\];`).exec(metin);
    if (eslesme === null) throw new Error(`${ad} bulunamadı`);
    return [...eslesme[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  };
  return [...dizi('MENU_ADRESLERI'), ...dizi('AYAR_ADRESLERI')];
}

/** Gerçek kaynağı okur; verilen dosyada metni değiştirir (değişmezse test kendini düşürür). */
function degistirenOkuyucu(dosyaSonu: string, eski: string, yeni: string): KaynakOkuyucu {
  return (gorece) => {
    const metin = diskOkuyucu(gorece);
    if (!gorece.endsWith(dosyaSonu)) return metin;
    if (!metin.includes(eski)) throw new Error(`${dosyaSonu} içinde ${eski} yok`);
    return metin.replace(eski, yeni);
  };
}

const geciciler: string[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const klasor of geciciler.splice(0)) fs.rmSync(klasor, { recursive: true, force: true });
});

describe('tur listesi', () => {
  it('adresler ekran turunun 31 adresiyle sırasıyla aynıdır', () => {
    const adresler = turAdresleri(metinleriOku());
    expect(adresler).toHaveLength(31);
    expect(adresler).toEqual(e2eTurAdresleri());
  });

  it('her tur adresi için tam bir git adımı vardır; ara geçişler bas adımıdır', () => {
    const adimlar = turAdimlari(metinleriOku());
    expect(adimlar.filter((a) => a.islem === 'git')).toHaveLength(31);
    expect(adimlar.every((a) => ['bekle', 'git', 'bas'].includes(a.islem))).toBe(true);
    expect(adimlar.every((a) => a.deger === undefined)).toBe(true);
  });

  it('menü bağlantı adları nav-items.ts etiketlerinden gelir', () => {
    const adlar = turAdimlari(metinleriOku()).filter((a) => a.islem === 'git').map((a) => a.ad);
    expect(adlar.slice(0, 3)).toEqual(['Genel Durum', 'Yardım Merkezi', 'Yoklama']);
    expect(adlar).toContain('Ayarlar');
  });

  it('menü etiketi kaynakta değişince adım adı da değişir', () => {
    const oku = degistirenOkuyucu('components/layout/messages.ts', "yoklama: 'Yoklama',", "yoklama: 'Yoklama Sahte',");
    const adlar = turAdimlari(metinleriOku(oku)).map((a) => a.ad);
    expect(adlar).toContain('Yoklama Sahte');
    expect(adlar).not.toContain('Yoklama');
  });

  it('ayar sayfası adı kaynakta değişince adım adı da değişir', () => {
    const oku = degistirenOkuyucu('features/settings/messages.ts', "ad: 'KVKK ve Onaylar'", "ad: 'KVKK Sahte'");
    const adlar = turAdimlari(metinleriOku(oku)).map((a) => a.ad);
    expect(adlar).toContain('KVKK Sahte');
    expect(adlar).not.toContain('KVKK ve Onaylar');
  });

  it('kampüs sayfası (tek kampüste listelenmez) Yardım Merkezi konusunun bağlantısıyla açılır', () => {
    const adimlar = turAdimlari(metinleriOku());
    const sira = adimlar.findIndex((a) => a.islem === 'git' && a.ad === 'Kampüsler ekranını aç');
    expect(sira).toBeGreaterThan(0);
    expect(adimlar[sira - 1]).toEqual({ islem: 'bas', ad: 'Kampüsleri yönetme', tur: 'dugme', sureSn: 30 });
    expect(adimlar[sira - 2]).toEqual({ islem: 'bas', ad: 'Yardım Merkezi', tur: 'baglanti', sureSn: 30 });
  });

  it('tur disk şifrelemesi şeridini bekleyerek başlar', () => {
    const [ilk] = turAdimlari(metinleriOku());
    expect(ilk).toEqual({
      islem: 'bekle',
      ad: 'Bu bilgisayarda disk şifrelemesi etkinleştirilmemiş. Sağlık bilgileri kilitli.',
      tur: 'metin',
      sureSn: 60,
    });
  });
});

describe('disk şifrelemesi şeridinin nedeni', () => {
  const ETKIN_DEGIL = 'Bu bilgisayarda disk şifrelemesi etkinleştirilmemiş. Sağlık bilgileri kilitli.';
  const KAPALI = 'Bu bilgisayarda disk şifrelemesi kapalı. Sağlık bilgileri kilitli.';
  // tur.json'un ilk adımı, kilit-ac.json'un ve panel-denetim.json'un şerit (metin bekleme) adımı.
  const seritAdimlari = (klasor: string): string[] => {
    const oku = (dosya: string): Adim[] => JSON.parse(fs.readFileSync(path.join(klasor, dosya), 'utf8')) as Adim[];
    const serit = (dosya: string): string | undefined =>
      oku(dosya).find((a) => a.islem === 'bekle' && a.tur === 'metin' && a.ad !== OKUL.ad)?.ad;
    return [oku(ADIM_DOSYALARI.tur)[0].ad, serit(ADIM_DOSYALARI.kilitAc) ?? '', serit(ADIM_DOSYALARI.panelDenetim) ?? ''];
  };

  it('varsayılan (sanal makine) üretim "etkin-degil" metnini bekler', () => {
    const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'adim-uret-'));
    geciciler.push(klasor);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    uret(klasor, { parola: rastgeleParola() });
    expect(seritAdimlari(klasor)).toEqual([ETKIN_DEGIL, ETKIN_DEGIL, ETKIN_DEGIL]);
  });

  it('"kapali" seçeneği "kapali" metnini bekler', () => {
    const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'adim-uret-'));
    geciciler.push(klasor);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    uret(klasor, { parola: rastgeleParola(), seritNedeni: 'kapali' });
    expect(seritAdimlari(klasor)).toEqual([KAPALI, KAPALI, KAPALI]);
  });

  it('şerit metni kaynakta değişince adım adı da değişir', () => {
    const oku = degistirenOkuyucu('features/masaustu/messages.ts', 'etkinleştirilmemiş.', 'etkin değil (sahte).');
    const [ilk] = turAdimlari(metinleriOku(oku));
    expect(ilk.ad).toBe('Bu bilgisayarda disk şifrelemesi etkin değil (sahte). Sağlık bilgileri kilitli.');
  });
});

describe('ilk açılış, kilit ve kapatma adımları', () => {
  it('ilk açılış sihirbaz, parola, kurtarma anahtarı, yedek klasörü ve panel sırasını izler', () => {
    const adimlar = ilkAcilisAdimlari(metinleriOku(), 'parola-ornegi-1');
    const bekleler = adimlar.filter((a) => a.islem === 'bekle').map((a) => a.ad);
    expect(bekleler).toEqual([
      'Okulunu Kur',
      'Uygulama parolası belirleyin',
      'Kurtarma anahtarınız',
      'Yedekler nereye kopyalansın?',
      'Okulunuz hazır.',
      'Genel Durum',
    ]);
    expect(adimlar.filter((a) => a.deger === 'parola-ornegi-1').map((a) => a.ad)).toEqual(['Parola', 'Parola (tekrar)']);
    expect(adimlar).toContainEqual({ islem: 'yaz', ad: 'Okul Adı', tur: 'alan', deger: OKUL.ad, sureSn: 30 });
    expect(adimlar).toContainEqual({
      islem: 'bas',
      ad: 'Kurtarma anahtarını yazdım ve güvenli bir yere koydum.',
      tur: 'dugme',
      sureSn: 30,
    });
    expect(adimlar).toContainEqual({ islem: 'bas', ad: 'Şimdilik geç', tur: 'dugme', sureSn: 30 });
  });

  it('kilit açma sihirbazın çıkmadığını denetler ve okul adını bekler', () => {
    const adimlar = kilitAcmaAdimlari(metinleriOku(), 'parola-ornegi-2');
    expect(adimlar[0]).toMatchObject({ islem: 'bekle', ad: 'İLK ADIM kilitli', tur: 'baslik' });
    expect(adimlar[1]).toMatchObject({ islem: 'yok', ad: 'Okulunu Kur', tur: 'baslik' });
    expect(adimlar).toContainEqual({ islem: 'bas', ad: 'Kilidi aç', tur: 'dugme', sureSn: 30 });
    expect(adimlar.at(-1)).toMatchObject({ islem: 'bekle', ad: OKUL.ad, tur: 'metin' });
  });

  it('kilitten panele liste panel başlığında biter (açılış süresi orada durur); kalanı panel denetimidir', () => {
    const m = metinleriOku();
    const panel = kilitPanelAdimlari(m, 'parola-ornegi-3');
    expect(panel.at(-1)).toMatchObject({ islem: 'bekle', ad: 'Genel Durum', tur: 'baslik' });
    const denetim = panelDenetimAdimlari(m);
    expect(denetim.map((a) => [a.islem, a.tur])).toEqual([
      ['bekle', 'metin'],
      ['bekle', 'metin'],
    ]);
    expect(denetim.at(-1)?.ad).toBe(OKUL.ad);
    expect(kilitAcmaAdimlari(m, 'parola-ornegi-3')).toEqual([...panel, ...denetim]);
  });

  it('kilit-ac-yerinde: kilit başlığı → parola → Kilidi aç → kilit başlığı kalkar → panel denetimi (panel başlığı beklenmez)', () => {
    const m = metinleriOku();
    const adimlar = yerindeKilitAcmaAdimlari(m, 'parola-ornegi-4');
    expect(adimlar.slice(0, 4)).toEqual([
      { islem: 'bekle', ad: 'İLK ADIM kilitli', tur: 'baslik', sureSn: kilitAcmaAdimlari(m, 'x')[0].sureSn },
      { islem: 'yaz', ad: m.kilit.parola, tur: 'alan', deger: 'parola-ornegi-4', sureSn: 30 },
      { islem: 'bas', ad: 'Kilidi aç', tur: 'dugme', sureSn: 30 },
      { islem: 'yok', ad: 'İLK ADIM kilitli', tur: 'baslik', sureSn: kilitPanelAdimlari(m, 'x').at(-1)?.sureSn },
    ]);
    expect(adimlar.slice(4)).toEqual(panelDenetimAdimlari(m));
    expect(adimlar.some((a) => a.ad === m.panelBasligi)).toBe(false);
  });

  it('kilit-ac-yerinde: kilit başlığı kaynakta değişince bekleme ve kalkma adımları da değişir', () => {
    const oku = degistirenOkuyucu('features/masaustu/messages.ts', "baslik: 'İLK ADIM kilitli',", "baslik: 'Kilit Sahte',");
    const adlar = yerindeKilitAcmaAdimlari(metinleriOku(oku), 'parola-ornegi-5').map((a) => a.ad);
    expect(adlar.filter((ad) => ad === 'Kilit Sahte')).toHaveLength(2);
    expect(adlar).not.toContain('İLK ADIM kilitli');
  });

  it('kapatma onayında çıkış düğmesinin adı ana süreç metninden gelir', () => {
    // Y8-10 kartı P2: pencere kapanış yedeği bitene dek açık kalır; süre onu da kapsar.
    expect(kapatmaAdimlari()).toEqual([{ islem: 'kapat', ad: ANA_MESAJLAR.kapatmaOnayi.cik, sureSn: 180 }]);
  });
});

describe('parola ve günlük', () => {
  it('rastgele parola her çağrıda farklıdır ve yalnız harf ve rakamdır', () => {
    const a = rastgeleParola();
    const b = rastgeleParola();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9]{20}$/);
  });

  it('günlük satırı deger alanını maskeler', () => {
    const satir = adimSatiri({ islem: 'yaz', ad: 'Parola', tur: 'alan', deger: 'gizli-deger-123' });
    expect(satir).not.toContain('gizli-deger-123');
    expect(satir).toContain('"deger":"***"');
    expect(adimSatiri({ islem: 'git', ad: 'Ayarlar', tur: 'baglanti' })).not.toContain('deger');
  });

  it('parola yalnız onu taşıması gereken adım dosyalarına yazılır; çıktıya ve öbür dosyalara girmez', () => {
    const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'adim-uret-'));
    geciciler.push(klasor);
    const parola = rastgeleParola();
    const yazilan: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((...arg: unknown[]) => void yazilan.push(arg.join(' ')));
    const ozet = uret(klasor, { parola });
    expect(ozet).toBe(`ADIM_OK dosya=${Object.keys(ADIM_DOSYALARI).length}`);
    expect(yazilan.join('\n')).not.toContain(parola);
    expect(ozet).not.toContain(parola);
    const parolali = new Set<string>([
      ADIM_DOSYALARI.ilkAcilis,
      ADIM_DOSYALARI.kilitAc,
      ADIM_DOSYALARI.kilitAcYerinde,
      ADIM_DOSYALARI.kilitPanel,
      ADIM_DOSYALARI.elimdeYedekKur,
      ADIM_DOSYALARI.elimdeYedekKilit,
      ADIM_DOSYALARI.evKilitKlasor,
      ADIM_DOSYALARI.kilitAcilir,
    ]);
    for (const dosya of Object.values(ADIM_DOSYALARI)) {
      const metin = fs.readFileSync(path.join(klasor, dosya), 'utf8');
      expect(JSON.parse(metin)).toBeInstanceOf(Array);
      expect(metin.includes(parola), dosya).toBe(parolali.has(dosya));
    }
    for (const dosya of Object.values(GIRDI_DOSYALARI)) {
      expect(fs.readFileSync(path.join(klasor, dosya)).includes(parola), dosya).toBe(false);
    }
    expect(fs.readdirSync(klasor).sort()).toEqual([...Object.values(ADIM_DOSYALARI), ...Object.values(GIRDI_DOSYALARI)].sort());
  });
});

// ---- Y7-10 kartı P2: dosya, PDF, tanılama, saklama ve imha akışları ----

const IS = isMetinleriniOku();
const KLASOR: IsKlasorleri = { girdi: 'C:\\Girdi', cikti: 'C:\\Cikti' };
/** [islem, ad, deger?, sira?] dörtlüsü: sıra testleri adımın türünü ve süresini değil, akışı ölçer. */
const ozet = (adimlar: Adim[]): (string | number | undefined)[][] =>
  adimlar.map((a) => [a.islem, a.ad, a.deger, a.sira]);
const OGRENCI_SAYFASI = [
  ['git', 'Öğrenciler', undefined, undefined],
  ['git', 'Ada Deneme', undefined, undefined],
];

describe('Y7-10 adım dosyaları: sıra', () => {
  it('ogrenci-kur: form alanları, takvim, sınıf, KVKK onayı, veli, kayıt ve öğrenci sayfası', () => {
    expect(ozet(ogrenciKurAdimlari(IS))).toEqual([
      ['git', 'Öğrenciler', undefined, undefined],
      ['bas', 'Öğrenci Ekle', undefined, undefined],
      ['bekle', 'Öğrenci Ekle', undefined, undefined],
      ['yaz', 'Ad (zorunlu)', OGRENCI.ad, undefined],
      ['yaz', 'Soyad (zorunlu)', OGRENCI.soyad, undefined],
      ['bas', 'Doğum Tarihi (zorunlu)', undefined, undefined],
      ['sec', 'Yılı seçin', '2022', undefined],
      ['sec', 'Ayı seçin', 'Mart', undefined],
      ['bas', '15 Mart 2022 Salı', undefined, undefined],
      ['sec', 'Sınıf', OKUL.sinif, undefined],
      ['bas', 'Fotoğraf çekimi ve paylaşımı için veli onayı (KVKK)', undefined, undefined],
      ['yaz', 'Ad Soyad (zorunlu)', OGRENCI.veli, undefined],
      ['yaz', 'Telefon (zorunlu)', OGRENCI.telefon, undefined],
      ['bas', 'Yasal Temsilci', undefined, undefined],
      ['bas', 'Kaydet', undefined, undefined],
      ['bekle', 'Öğrenci kaydı oluşturuldu.', undefined, undefined],
      ['bekle', 'Fotoğraf Yükle', undefined, undefined],
    ]);
  });

  it('dosya-yukle: fotoğraf öğrenci sayfasından, evrak ayrıntıdaki ilk "Yükle" düğmesinden, iki dosya da girdi klasöründen', () => {
    expect(ozet(dosyaYukleAdimlari(IS, KLASOR))).toEqual([
      ...OGRENCI_SAYFASI,
      ['bas', 'Fotoğraf Yükle', undefined, undefined],
      ['dosya-ac', '', 'C:\\Girdi\\foto.png', undefined],
      ['bekle', 'Fotoğraf yüklendi.', undefined, undefined],
      ['bekle', 'Fotoğrafı Kaldır', undefined, undefined],
      ['git', 'Evrak', undefined, undefined],
      ['bas', 'Ada Deneme için evrak ayrıntılarını aç', undefined, undefined],
      ['bas', 'Yükle', undefined, 1],
      ['dosya-ac', '', 'C:\\Girdi\\evrak.pdf', undefined],
      ['bekle', 'Dosya yüklendi.', undefined, undefined],
      ['bekle', 'Görüntüle', undefined, undefined],
    ]);
  });

  it('dosya-ac: başka sayfa → Evrak → ayrıntı → Görüntüle', () => {
    expect(ozet(dosyaAcAdimlari(IS))).toEqual([
      ['git', 'Öğrenciler', undefined, undefined],
      ['git', 'Evrak', undefined, undefined],
      ['bas', 'Ada Deneme için evrak ayrıntılarını aç', undefined, undefined],
      ['bas', 'Görüntüle', undefined, undefined],
    ]);
  });

  it('pdf-uret: Evraklar sekmesi → ilk form → PDF üret → bildirim → kapat → üretilen belge', () => {
    expect(ozet(pdfUretAdimlari(IS))).toEqual([
      ...OGRENCI_SAYFASI,
      ['bas', 'Evraklar', undefined, undefined],
      ['bas', 'Formu hazırla', undefined, 1],
      ['bas', 'PDF üret ve kaydet', undefined, undefined],
      ['bekle', 'PDF üretildi ve kaydedildi.', undefined, undefined],
      ['bas', 'Kapat', undefined, 1],
      ['bas', 'belgesini indir', undefined, undefined],
    ]);
  });

  it('pdf-kaydet: Öğrenciler → Dışa aktar → PDF raporu (kaydet) → çıktı klasöründe liste.pdf', () => {
    expect(ozet(pdfKaydetAdimlari(IS, KLASOR))).toEqual([
      ['git', 'Öğrenciler', undefined, undefined],
      ['bas', 'Dışa aktar', undefined, undefined],
      ['bas', 'PDF raporu (kaydet)', undefined, undefined],
      ['dosya-kaydet', '', 'C:\\Cikti\\liste.pdf', undefined],
      ['bekle', 'PDF kaydedildi.', undefined, undefined],
    ]);
  });

  it('dosya-sil: öğrenci sayfasında fotoğraf kaldırılır, düğme ekrandan kalkar', () => {
    expect(ozet(dosyaSilAdimlari(IS))).toEqual([
      ...OGRENCI_SAYFASI,
      ['bas', 'Fotoğrafı Kaldır', undefined, undefined],
      ['bekle', 'Fotoğraf kaldırıldı.', undefined, undefined],
      ['yok', 'Fotoğrafı Kaldır', undefined, undefined],
    ]);
  });

  it('tanilama: Ayarlar → Profilim → Tanılama dosyası oluştur → çıktı klasöründe tanilama.txt', () => {
    expect(ozet(tanilamaAdimlari(IS, KLASOR))).toEqual([
      ['git', 'Ayarlar', undefined, undefined],
      ['git', 'Profilim', undefined, undefined],
      ['bas', 'Tanılama dosyası oluştur', undefined, undefined],
      ['dosya-kaydet', '', 'C:\\Cikti\\tanilama.txt', undefined],
      ['bekle', 'Tanılama dosyası kaydedildi.', undefined, undefined],
    ]);
  });

  it('saklama-kur: katlı bölüm açılır, süre 1 ay (en kısa), onay, öğrenci arşivlenir', () => {
    expect(ozet(saklamaKurAdimlari(IS))).toEqual([
      ['git', 'Ayarlar', undefined, undefined],
      ['git', 'KVKK ve Onaylar', undefined, undefined],
      ['bas', 'Saklama ve İmha', undefined, undefined],
      ['yaz', 'Ayrılan çocuk kaydının saklanma süresi (ay)', '1', undefined],
      ['bas', 'Kaydet', undefined, 1],
      ['bas', 'Süreyi Kaydet', undefined, undefined],
      ['bekle', 'Saklama süresi kaydedildi.', undefined, undefined],
      ...OGRENCI_SAYFASI,
      ['bas', 'Öğrenciyi Arşivle', undefined, undefined],
      ['bas', 'Arşivle', undefined, undefined],
      ['bekle', 'Öğrenci kaydı arşivlendi.', undefined, undefined],
    ]);
  });

  it('imha-onay: şerit → İncele → gözden geçir → onayla → bildirim → şerit yok', () => {
    expect(ozet(imhaOnayAdimlari(IS))).toEqual([
      ['bekle', 'Bekleyen imha uyarısı', undefined, undefined],
      ['bas', 'İncele', undefined, undefined],
      ['bas', 'Gözden geçir ve onayla', undefined, undefined],
      ['bas', 'Onayla ve sil', undefined, undefined],
      ['bekle', '1 kayıt silindi.', undefined, undefined],
      ['yok', 'Bekleyen imha uyarısı', undefined, undefined],
    ]);
  });

  it('kura-kur: sınıf, sihirbazla başvuru, şablonun yalnız 5 yaş grubu, bugünün tarihi, saat, doğrulama ve kilit', () => {
    expect(IS.donem).toBe(kuraDonemi(new Date()));
    const dogum = kuraAdayiDogumu(IS.donem);
    expect(ozet(kuraKurAdimlari(IS))).toEqual([
      ['git', 'Sınıflar', undefined, undefined],
      ['bas', 'Sınıf Ekle', undefined, undefined],
      ['yaz', 'Sınıf Adı', KURA.sinif, undefined],
      ['yaz', 'Eğitim Yılı', IS.donem, undefined],
      ['bas', 'Kaydet', undefined, undefined],
      ['bekle', 'Sınıf oluşturuldu.', undefined, undefined],
      ['git', 'Kayıt ve Kura', undefined, undefined],
      ['git', 'Başvuru Ekle', undefined, 1],
      ['bekle', 'Çocuk', undefined, undefined],
      ['yaz', 'Aday Adı', KURA.aday, undefined],
      ['yaz', 'Aday Soyadı', KURA.soyad, undefined],
      ['bas', 'Doğum Tarihi', undefined, undefined],
      ['sec', 'Yılı seçin', String(dogum.getFullYear()), undefined],
      ['sec', 'Ayı seçin', 'Mart', undefined],
      ['bas', `15 Mart ${dogum.getFullYear()} ${IS.kuraTakvimi.gun.split(' ').at(-1)}`, undefined, undefined],
      ['bas', 'İleri', undefined, undefined],
      ['bekle', 'Veli', undefined, undefined],
      ['yaz', 'Veli Adı', KURA.veli, undefined],
      ['yaz', 'Veli Telefonu', KURA.telefon, undefined],
      ['bas', 'İleri', undefined, undefined],
      ['bekle', 'Kura ve Öncelik', undefined, undefined],
      ['bas', 'İleri', undefined, undefined],
      ['bekle', 'Onaylar ve Özet', undefined, undefined],
      ['bas', 'Kaydet', undefined, undefined],
      ['bekle', 'Başvuru oluşturuldu.', undefined, undefined],
      ['git', 'Kura', undefined, undefined],
      ['bas', 'Kura Oluştur', undefined, 1],
      ['bas', 'Özel Anaokulu', undefined, undefined],
      ['bas', 'Grubu Sil', undefined, 4],
      ['bas', 'Grubu Sil', undefined, 3],
      ['bas', 'Grubu Sil', undefined, 2],
      ['yaz', 'Başlık', KURA.baslik, undefined],
      ['bas', KURA.sinif, undefined, undefined],
      ['bas', 'Tören Tarihi', undefined, undefined],
      ['bas', 'Bugün,', undefined, undefined],
      ['saat', 'Tören Saati (zorunlu)', '{saat+11}', undefined],
      ['bas', 'Oluştur', undefined, undefined],
      ['bekle', 'Kura oluşturuldu.', undefined, undefined],
      ['bas', 'Doğrula', undefined, undefined],
      ['bekle', 'Kura kilitlemeye hazır.', undefined, undefined],
      ['bas', 'Kapat', undefined, undefined],
      ['yok', 'Kura kilitlemeye hazır.', undefined, undefined],
      ['bas', 'Kilitle', undefined, undefined],
      ['bas', 'Evet, Kilitle', undefined, undefined],
      ['bekle', 'Kura kilitlendi.', undefined, undefined],
    ]);
  });

  it('kura dönemi Ağustos\'ta döner; kura adayı 5 yaş grubunun ortasındadır (30 Eylül\'de 66 ay)', () => {
    expect(kuraDonemi(new Date(2026, 6, 31))).toBe('2026-2027');
    expect(kuraDonemi(new Date(2026, 7, 1))).toBe('2027-2028');
    expect(kuraDonemi(new Date(2026, 11, 16))).toBe('2027-2028');
    const dogum = kuraAdayiDogumu('2027-2028');
    expect([dogum.getFullYear(), dogum.getMonth(), dogum.getDate()]).toEqual([2022, 2, 15]);
    // `bugun` verilirse metinler o güne göre üretilir.
    expect(isMetinleriniOku(diskOkuyucu, new Date(2030, 8, 1)).donem).toBe('2031-2032');
  });

  it('sahne-ac: menüden Kura sekmesi → bağlantı → Sahne penceresi → kuranın adı → ana pencere', () => {
    expect(ozet(sahneAcAdimlari(IS))).toEqual([
      ['git', 'Kayıt ve Kura', undefined, undefined],
      ['git', 'Kura', undefined, undefined],
      ['bas', 'Sahne Modu (projeksiyon)', undefined, undefined],
      ['pencere', 'Nasıl çekilecek?', undefined, undefined],
      ['bekle', KURA.baslik, undefined, undefined],
      ['pencere', 'Töreni Başlat', undefined, undefined],
    ]);
  });

  const TOREN_PENCERESI = [
    ['pencere', 'Kayıt ve Kura', undefined, undefined],
    ['git', 'Kayıt ve Kura', undefined, undefined],
    ['git', 'Kura', undefined, undefined],
    ['bas', 'Töreni Başlat', undefined, undefined],
    ['yok', 'Tören saati gelmedi', undefined, undefined],
    ['bas', 'Evet, Töreni Başlat', undefined, undefined],
  ];

  it('toren-cevrimici: ana pencerede Kura sekmesi, tören saatine dek beklenir (900 sn), çekim, ana pencere küçülür, Sahne töreni sonuna dek oynatır, ana pencere geri gelir', () => {
    const adimlar = torenCevrimiciAdimlari(IS);
    expect(ozet(adimlar)).toEqual([
      ...TOREN_PENCERESI,
      ['bekle', 'Çekim tamamlandı.', undefined, undefined],
      ['kucult', '', undefined, undefined],
      ['pencere', 'Tören tamamlandı', undefined, undefined],
      ['bekle', 'Sonuçlar', undefined, undefined],
      ['geri', '', undefined, undefined],
      ['pencere', 'Sonuçlara Git', undefined, undefined],
    ]);
    expect(adimlar[4].sureSn).toBe(900);
    expect(adimlar[8].sureSn).toBe(900);
  });

  it('toren-cevrimdisi: "ulaşılamadı" iletisi, pencere kapanır', () => {
    expect(ozet(torenCevrimdisiAdimlari(IS))).toEqual([
      ...TOREN_PENCERESI,
      ['bekle', 'Dış rastgelelik kaynağına ulaşılamadı. Birazdan tekrar deneyin.', undefined, undefined],
      ['bas', 'Vazgeç', undefined, undefined],
      ['yok', 'Evet, Töreni Başlat', undefined, undefined],
    ]);
  });

  it('toren-salon: salon girişi, sayı, yöntem Zar, Devam Et, çekim', () => {
    expect(ozet(torenSalonAdimlari(IS))).toEqual([
      ...TOREN_PENCERESI,
      ['bekle', 'Yedek (Salon) Girişi', undefined, undefined],
      ['yaz', '6 Haneli Sayı', KURA.salonSayisi, undefined],
      ['sec', 'Yöntem', 'Zar', undefined],
      ['bas', 'Devam Et', undefined, undefined],
      ['bekle', 'Çekim tamamlandı.', undefined, undefined],
    ]);
  });

  it('tutanak: ana pencere → Sonuçlara Git → Onayla → Tutanağı İndir → çıktı klasöründe tutanak.pdf', () => {
    expect(ozet(tutanakAdimlari(IS, KLASOR))).toEqual([
      ['pencere', 'Sonuçlara Git', undefined, undefined],
      ['git', 'Sonuçlara Git', undefined, undefined],
      ['bas', 'Onayla', undefined, undefined],
      ['bekle', 'Kura onaylandı.', undefined, undefined],
      ['bas', 'Tutanağı İndir', undefined, undefined],
      ['dosya-kaydet', '', 'C:\\Cikti\\tutanak.pdf', undefined],
    ]);
  });

  it('dosya yolları verilmezse misafirin klasörleridir; uret girdi dosyalarını yazar (geçerli PDF ve PNG)', () => {
    const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'adim-uret-'));
    geciciler.push(klasor);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    uret(klasor, { parola: rastgeleParola() });
    const oku = (dosya: string): Adim[] => JSON.parse(fs.readFileSync(path.join(klasor, dosya), 'utf8')) as Adim[];
    const yollar = [ADIM_DOSYALARI.dosyaYukle, ADIM_DOSYALARI.pdfKaydet, ADIM_DOSYALARI.tanilama, ADIM_DOSYALARI.tutanak].flatMap((d) =>
      oku(d).filter((a) => a.islem.startsWith('dosya-')).map((a) => a.deger),
    );
    expect(yollar).toEqual([
      'C:\\IlkAdimDeneme\\adim\\foto.png',
      'C:\\IlkAdimDeneme\\adim\\evrak.pdf',
      'C:\\IlkAdimDeneme\\durum\\liste.pdf',
      'C:\\IlkAdimDeneme\\durum\\tanilama.txt',
      'C:\\IlkAdimDeneme\\durum\\tutanak.pdf',
    ]);
    expect(MISAFIR_KLASORLERI).toEqual({ girdi: 'C:\\IlkAdimDeneme\\adim', cikti: 'C:\\IlkAdimDeneme\\durum' });
    expect(fs.readFileSync(path.join(klasor, GIRDI_DOSYALARI.evrak), 'latin1')).toMatch(/^%PDF-1\.4\n[\s\S]*%%EOF\n$/);
    expect([...fs.readFileSync(path.join(klasor, GIRDI_DOSYALARI.foto)).subarray(0, 8)]).toEqual([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    expect(fotoUret().equals(fotoUret())).toBe(true);
    expect(evrakUret().length).toBeGreaterThan(100);
  });
});

describe('Y7-10 adım dosyaları: metin kaynakta değişince adım adı değişir', () => {
  /** Değiştirilmiş kaynakla adım listesini üretir; yeni ad var, eski ad yok. */
  const degisir = (
    dosyaSonu: string,
    eski: string,
    yeni: string,
    liste: (i: ReturnType<typeof isMetinleriniOku>) => Adim[],
    eskiAd: string,
    yeniAd: string,
  ): void => {
    const adlar = liste(isMetinleriniOku(degistirenOkuyucu(dosyaSonu, eski, yeni))).map((a) => a.ad);
    expect(adlar).toContain(yeniAd);
    expect(adlar).not.toContain(eskiAd);
  };

  it('ogrenci-kur: kayıt bildirimi ve "(zorunlu)" eki', () => {
    degisir('features/children/messages.ts', "basariliOlustur: 'Öğrenci kaydı oluşturuldu.',", "basariliOlustur: 'Kayıt Sahte',", ogrenciKurAdimlari, 'Öğrenci kaydı oluşturuldu.', 'Kayıt Sahte');
    degisir('components/ui/messages.ts', "zorunlu: '(zorunlu)'", "zorunlu: '(gerekli)'", ogrenciKurAdimlari, 'Ad (zorunlu)', 'Ad (gerekli)');
  });

  it('dosya-yukle: evrak "Yükle" düğmesi', () => {
    degisir('features/documents/messages.ts', "yukleButon: 'Yükle',", "yukleButon: 'Yükle Sahte',", (i) => dosyaYukleAdimlari(i, KLASOR), 'Yükle', 'Yükle Sahte');
  });

  it('dosya-ac: "Görüntüle" düğmesi', () => {
    degisir('features/documents/messages.ts', "goruntule: 'Görüntüle',", "goruntule: 'Görüntüle Sahte',", dosyaAcAdimlari, 'Görüntüle', 'Görüntüle Sahte');
  });

  it('pdf-uret: "PDF üret ve kaydet" düğmesi', () => {
    degisir('features/registration-forms/messages.ts', "dugme: 'PDF üret ve kaydet',", "dugme: 'PDF üret Sahte',", pdfUretAdimlari, 'PDF üret ve kaydet', 'PDF üret Sahte');
  });

  it('pdf-kaydet: "PDF raporu (kaydet)" menü öğesi', () => {
    degisir('components/ui/messages.ts', "pdfKaydet: 'PDF raporu (kaydet)',", "pdfKaydet: 'PDF Sahte',", (i) => pdfKaydetAdimlari(i, KLASOR), 'PDF raporu (kaydet)', 'PDF Sahte');
  });

  it('dosya-sil: "Fotoğrafı Kaldır" düğmesi', () => {
    degisir('features/children/messages.ts', "kaldir: 'Fotoğrafı Kaldır',", "kaldir: 'Fotoğraf Sahte',", dosyaSilAdimlari, 'Fotoğrafı Kaldır', 'Fotoğraf Sahte');
  });

  it('tanilama: "Tanılama dosyası oluştur" düğmesi', () => {
    degisir('features/masaustu/messages.ts', "kaydet: 'Tanılama dosyası oluştur',", "kaydet: 'Tanılama Sahte',", (i) => tanilamaAdimlari(i, KLASOR), 'Tanılama dosyası oluştur', 'Tanılama Sahte');
  });

  it('saklama-kur: saklama süresi alanı ve bölümün bağlantısı', () => {
    degisir('features/privacy/messages.ts', "sureEtiketi: 'Ayrılan çocuk kaydının saklanma süresi (ay)',", "sureEtiketi: 'Süre Sahte',", saklamaKurAdimlari, 'Ayrılan çocuk kaydının saklanma süresi (ay)', 'Süre Sahte');
    degisir('features/privacy/messages.ts', "baslik: 'Saklama ve İmha',", "baslik: 'Bölüm Sahte',", saklamaKurAdimlari, 'Saklama ve İmha', 'Bölüm Sahte');
  });

  it('imha-onay: "Onayla ve sil" düğmesi', () => {
    degisir('features/masaustu/messages.ts', "onayla: 'Onayla ve sil',", "onayla: 'Onayla Sahte',", imhaOnayAdimlari, 'Onayla ve sil', 'Onayla Sahte');
  });

  it('kura-kur: sınıf ve kilit bildirimleri', () => {
    degisir('features/classes/messages.ts', "basariliOlustur: 'Sınıf oluşturuldu.',", "basariliOlustur: 'Sınıf Sahte',", kuraKurAdimlari, 'Sınıf oluşturuldu.', 'Sınıf Sahte');
    degisir('features/lottery/messages.ts', "basarili: 'Kura kilitlendi.',", "basarili: 'Kilit Sahte',", kuraKurAdimlari, 'Kura kilitlendi.', 'Kilit Sahte');
  });

  it('sahne-ac: Sahne Modu bağlantısı ve Sahne penceresinin başlığı', () => {
    degisir('features/lottery/messages.ts', "sahneModu: 'Sahne Modu (projeksiyon)',", "sahneModu: 'Sahne Sahte',", sahneAcAdimlari, 'Sahne Modu (projeksiyon)', 'Sahne Sahte');
    degisir('features/lottery/sahne/messages.ts', "kurallarBaslik: 'Nasıl çekilecek?',", "kurallarBaslik: 'Kural Sahte',", sahneAcAdimlari, 'Nasıl çekilecek?', 'Kural Sahte');
  });

  it('toren-cevrimici: Sahne\'nin "Tören tamamlandı" başlığı', () => {
    degisir('features/lottery/sahne/messages.ts', "baslik: 'Tören tamamlandı',", "baslik: 'Bitti Sahte',", torenCevrimiciAdimlari, 'Tören tamamlandı', 'Bitti Sahte');
  });

  it('toren-cevrimdisi: "ulaşılamadı" iletisi', () => {
    const eski = 'Dış rastgelelik kaynağına ulaşılamadı. Birazdan tekrar deneyin.';
    degisir('features/lottery/messages.ts', `beacon_erisilemedi: '${eski}',`, "beacon_erisilemedi: 'Ulaşılamadı Sahte',", torenCevrimdisiAdimlari, eski, 'Ulaşılamadı Sahte');
  });

  it('toren-salon: salon girişi başlığı', () => {
    degisir('features/lottery/messages.ts', "baslik: 'Yedek (Salon) Girişi',", "baslik: 'Salon Sahte',", torenSalonAdimlari, 'Yedek (Salon) Girişi', 'Salon Sahte');
  });

  it('tutanak: "Tutanağı İndir" düğmesi', () => {
    degisir('features/lottery/messages.ts', "tutanagiIndir: 'Tutanağı İndir',", "tutanagiIndir: 'Tutanak Sahte',", (i) => tutanakAdimlari(i, KLASOR), 'Tutanağı İndir', 'Tutanak Sahte');
  });
});

// ---- Y8-6 kartı P2: kurucu ve kaldırıcı adımları (K-14 … K-17, kart kararı L-10, VB-6) ----

/** Sahte `installer.nsh`: altı LangString (M2), iki !define (A1); yol iletiye değişkenden gelir. */
const SAHTE_NSH = [
  '!define ILKADIM_ONBELLEK "ilkadim-updater"',
  '!define ILKADIM_KORUNAN "yedekler"',
  'LangString ilkadimProgramAcik 1055 "İLK ADIM açık.$\\nÖnce programı kapatın, sonra kaldırmayı yeniden başlatın."',
  'LangString ilkadimVeriSorusu 1055 "Okul verileri de silinsin mi?$\\nHAYIR (önerilen): Program kaldırılır.$\\nEVET: Bu bilgisayardaki bütün okul verileri kalıcı olarak silinir."',
  'LangString ilkadimVeriOnayi ${LANG_TURKISH} "Emin misiniz? Bu işlem geri alınamaz.$\\nSilinecek klasör: $ilkadimVeriKoku$\\nBu klasördeki $\\"${ILKADIM_KORUNAN}$\\" klasörü silinmez."',
  'LangString ilkadimVeriKaldi 1055 "İLK ADIM kaldırıldı.$\\nOkul verileriniz silinmedi; şu klasörde duruyor:$\\n$0$\\nProgramı yeniden kurduğunuzda verileriniz geri gelir."',
  'LangString ilkadimVeriSilindi 1055 "İLK ADIM kaldırıldı ve okul verileri silindi.$\\nYedekleriniz silinmedi; şu klasörde duruyor:$\\n$0\\${ILKADIM_KORUNAN}$\\nBu yedeklere ihtiyacınız yoksa klasörü elle silebilirsiniz."',
  'LangString ilkadimVeriSilinemedi 1055 "İLK ADIM kaldırıldı, ancak okul verilerinin tamamı silinemedi.$\\nŞu klasörü elle silebilirsiniz:$\\n$(ilkadimBaska)"',
  '      MessageBox MB_OK|MB_ICONEXCLAMATION "$(ilkadimProgramAcik)"',
  '      MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "$(ilkadimVeriSorusu)" IDNO ilkadimSoruBitti',
  '      MessageBox MB_YESNO|MB_ICONEXCLAMATION|MB_DEFBUTTON2 "$(ilkadimVeriOnayi)" IDNO ilkadimSoruBitti',
  '        MessageBox MB_OK|MB_ICONINFORMATION "$(ilkadimVeriKaldi)"',
  '        MessageBox MB_OK|MB_ICONINFORMATION "$(ilkadimVeriSilindi)"',
  '        MessageBox MB_OK|MB_ICONEXCLAMATION "$(ilkadimVeriSilinemedi)"',
].join('\r\n');
const SAHTE_LISANS = '\uFEFFİLK ADIM — Sahte Lisans Başlığı\r\nKullanım Koşulları\r\n\r\n6698 sayılı Kişisel Verilerin Korunması Kanunu\'ndan doğan yükümlülükler.\r\n';

/** Kurucu dosyalarını verilen metinle, öbür kaynakları diskten okur. */
function kurucuOkuyucu(nsh: string = SAHTE_NSH, lisans: string = SAHTE_LISANS): KaynakOkuyucu {
  return (gorece) => {
    if (gorece === 'apps/desktop/kurucu/installer.nsh') return nsh;
    if (gorece === 'apps/desktop/kurucu/lisans.txt') return lisans;
    return diskOkuyucu(gorece);
  };
}

describe('VB-6 kurucu ve kaldırıcı adımları', () => {
  const k = kurucuMetinleriniOku(kurucuOkuyucu());

  it('VB-6 lisans: ilk satır (BOM\'suz) ve KVKK dizgisi lisans.txt\'den; metin kimlik 1000, kabul kimlik 1', () => {
    expect(k.lisansIlkSatir).toBe('İLK ADIM — Sahte Lisans Başlığı');
    expect(lisansAdimlari(k)).toEqual([
      { islem: 'metin-oku', ad: '1000', parcalar: ['İLK ADIM — Sahte Lisans Başlığı', LISANS_KVKK], ekran: 'lisans', sureSn: expect.any(Number) },
      { islem: 'kimlik-bas', ad: '1', sureSn: expect.any(Number) },
    ]);
  });

  it('VB-6 lisans metni KVKK dizgisini taşımıyorsa ya da boşsa üretici düşer', () => {
    expect(() => kurucuMetinleriniOku(kurucuOkuyucu(SAHTE_NSH, 'İLK ADIM\nbaşka metin\n'))).toThrow('lisans-kvkk-yok');
    expect(() => kurucuMetinleriniOku(kurucuOkuyucu(SAHTE_NSH, '\uFEFF\n'))).toThrow('lisans-bos');
  });

  it('VB-6 LangString parçaları: kaçışlar çözülür, değişkenler parçayı böler, dosyadaki !define yerine konur', () => {
    expect(k.ileti.programAcik).toEqual(['İLK ADIM açık. Önce programı kapatın, sonra kaldırmayı yeniden başlatın.']);
    expect(k.ileti.veriOnayi).toEqual(['Emin misiniz? Bu işlem geri alınamaz. Silinecek klasör:', 'Bu klasördeki "yedekler" klasörü silinmez.']);
    expect(k.ileti.veriKaldi).toEqual(['İLK ADIM kaldırıldı. Okul verileriniz silinmedi; şu klasörde duruyor:', 'Programı yeniden kurduğunuzda verileriniz geri gelir.']);
    expect(k.ileti.veriSilindi).toEqual([
      'İLK ADIM kaldırıldı ve okul verileri silindi. Yedekleriniz silinmedi; şu klasörde duruyor:',
      '\\yedekler Bu yedeklere ihtiyacınız yoksa klasörü elle silebilirsiniz.',
    ]);
    expect(k.ileti.veriSilinemedi).toEqual(['İLK ADIM kaldırıldı, ancak okul verilerinin tamamı silinemedi. Şu klasörü elle silebilirsiniz:']);
    expect(nsisParcalari('a$$b $${X} c', new Map())).toEqual(['a$b ${X} c']);
  });

  it('VB-6 LangString adı eksikse ya da yalnız başka dilde yazılmışsa üretici düşer', () => {
    const eksik = SAHTE_NSH.split('\r\n').filter((s) => !s.includes('ilkadimVeriOnayi')).join('\n');
    expect(() => kurucuMetinleriniOku(kurucuOkuyucu(eksik))).toThrow('langstring-yok ilkadimVeriOnayi');
    const ingilizce = SAHTE_NSH.replace('LangString ilkadimVeriKaldi 1055', 'LangString ilkadimVeriKaldi 1033');
    expect(() => kurucuMetinleriniOku(kurucuOkuyucu(ingilizce))).toThrow('langstring-yok ilkadimVeriKaldi');
  });

  it('VB-6 kaldırma adımları A1 sırasını izler; düğmeler kimlikle (şablon Tamam 1, tek düğmeli Tamam 2, Evet 6, Hayır 7); şablon sorusunun metni denetlenmez', () => {
    // Lider ölçümü (GetDlgCtrlID): MB_OK kutusunun tek düğmesi 2, MB_OKCANCEL'in Tamam'ı 1, MB_YESNO 6 / 7.
    const akis = (adimlar: Adim[]): [string, string, string[] | undefined][] => adimlar.map((a) => [a.islem, a.ad, a.parcalar]);
    const sablon: [string, string, undefined] = ['ileti', '1', undefined];
    expect(akis(kaldirAcikAdimlari(k))).toEqual([sablon, ['ileti', '2', k.ileti.programAcik]]);
    expect(akis(kaldirVeriKalsinAdimlari(k))).toEqual([sablon, ['ileti', '7', k.ileti.veriSorusu], ['ileti', '2', k.ileti.veriKaldi]]);
    expect(akis(kaldirVeriSilAdimlari(k))).toEqual([
      sablon,
      ['ileti', '6', k.ileti.veriSorusu],
      ['ileti', '6', k.ileti.veriOnayi],
      ['ileti', '2', k.ileti.veriSilindi],
    ]);
    expect(akis(kaldirVazgecAdimlari(k))).toEqual([
      sablon,
      ['ileti', '6', k.ileti.veriSorusu],
      ['ileti', '7', k.ileti.veriOnayi],
      ['ileti', '2', k.ileti.veriKaldi],
    ]);
    expect(KIMLIK).toEqual({ tamam: '1', tekTamam: '2', iptal: '2', evet: '6', hayir: '7', lisansKabul: '1', lisansMetni: '1000' });
  });

  it('VB-6 ileti kutusunun türü installer.nsh\'deki MessageBox bayrağından doğrulanır; uymazsa ya da kutu yoksa üretici düşer', () => {
    // Son iletiler tek düğmeli (MB_OK: Tamam 2), iki soru Evet / Hayır (MB_YESNO: 6 / 7) olmalıdır.
    const ikiDugmeli = SAHTE_NSH.replace('MessageBox MB_OK|MB_ICONINFORMATION "$(ilkadimVeriKaldi)"', 'MessageBox MB_OKCANCEL|MB_ICONINFORMATION "$(ilkadimVeriKaldi)"');
    expect(() => kurucuMetinleriniOku(kurucuOkuyucu(ikiDugmeli))).toThrow('ileti-dugme ilkadimVeriKaldi');
    const tamamIptal = SAHTE_NSH.replace('MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "$(ilkadimVeriSorusu)"', 'MessageBox MB_OKCANCEL|MB_ICONQUESTION "$(ilkadimVeriSorusu)"');
    expect(() => kurucuMetinleriniOku(kurucuOkuyucu(tamamIptal))).toThrow('ileti-dugme ilkadimVeriSorusu');
    const kutusuz = SAHTE_NSH.split('\r\n').filter((s) => !s.includes('"$(ilkadimProgramAcik)"')).join('\r\n');
    expect(() => kurucuMetinleriniOku(kurucuOkuyucu(kutusuz))).toThrow('ileti-dugme ilkadimProgramAcik');
  });

  it('VB-6 ekran görüntüsü adları: lisans, şablon sorusu ve LangString anahtarından türeyen M2 adları', () => {
    // Kullanıcı onayı 2026-12-18: yalnız kurucu / kaldırıcı penceresinin göründüğü adımlar; ad yalnız [a-z0-9-].
    const ekranlar = (adimlar: Adim[]): (string | undefined)[] => adimlar.map((a) => a.ekran);
    expect(ekranlar(lisansAdimlari(k))).toEqual(['lisans', undefined]);
    expect(ekranlar(kaldirAcikAdimlari(k))).toEqual(['sablon-sorusu', 'program-acik']);
    expect(ekranlar(kaldirVeriKalsinAdimlari(k))).toEqual(['sablon-sorusu', 'veri-sorusu', 'veri-kaldi']);
    expect(ekranlar(kaldirVeriSilAdimlari(k))).toEqual(['sablon-sorusu', 'veri-sorusu', 'veri-onayi', 'veri-silindi']);
    expect(ekranlar(kaldirVazgecAdimlari(k))).toEqual(['sablon-sorusu', 'veri-sorusu', 'veri-onayi', 'veri-kaldi']);
  });

  it('VB-6 uret yalnız kurucu ve kaldırıcı adım dosyalarına ekran alanı koyar; parola ya da kurtarma anahtarı gösterebilen hiçbir adım almaz', () => {
    const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'adim-uret-'));
    geciciler.push(klasor);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    uret(klasor, { parola: 'parola-ornegi-6', oku: kurucuOkuyucu() });
    const ekranli = new Set<string>([ADIM_DOSYALARI.lisans, ADIM_DOSYALARI.kaldirAcik, ADIM_DOSYALARI.kaldirVeriKalsin, ADIM_DOSYALARI.kaldirVeriSil, ADIM_DOSYALARI.kaldirVazgec]);
    for (const dosya of Object.values(ADIM_DOSYALARI)) {
      const adimlar = JSON.parse(fs.readFileSync(path.join(klasor, dosya), 'utf8')) as Adim[];
      const alanli = adimlar.filter((a) => a.ekran !== undefined);
      if (!ekranli.has(dosya)) {
        expect(alanli, dosya).toEqual([]);
        continue;
      }
      expect(alanli.length, dosya).toBeGreaterThan(0);
      for (const a of alanli) {
        expect(['ileti', 'metin-oku'], dosya).toContain(a.islem);
        expect(a.ekran, dosya).toMatch(/^[a-z0-9-]{1,40}$/);
      }
    }
  });

  it('VB-6 kaldırma iletisi metni installer.nsh\'de değişince adım parçası da değişir', () => {
    const degisik = kurucuMetinleriniOku(kurucuOkuyucu(SAHTE_NSH.replace('İLK ADIM açık.', 'Program Sahte açık.')));
    expect(kaldirAcikAdimlari(degisik)[1].parcalar).toEqual(['Program Sahte açık. Önce programı kapatın, sonra kaldırmayı yeniden başlatın.']);
  });

  it('VB-6 ogrenci-denetim: Öğrenciler sayfasında eklenen öğrencinin bağlantısı görünür', () => {
    expect(ozet(ogrenciDenetimAdimlari(IS))).toEqual([
      ['git', 'Öğrenciler', undefined, undefined],
      ['bekle', 'Ada Deneme', undefined, undefined],
    ]);
  });

  it('VB-6 uret kurucu ve kaldırıcı adım dosyalarını yazar; yeni dosyalar parola taşımaz', () => {
    const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'adim-uret-'));
    geciciler.push(klasor);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    uret(klasor, { parola: 'parola-ornegi-5', oku: kurucuOkuyucu() });
    const oku = (dosya: string): Adim[] => JSON.parse(fs.readFileSync(path.join(klasor, dosya), 'utf8')) as Adim[];
    expect(oku(ADIM_DOSYALARI.lisans)).toEqual(lisansAdimlari(k));
    expect(oku(ADIM_DOSYALARI.kaldirAcik)).toEqual(kaldirAcikAdimlari(k));
    expect(oku(ADIM_DOSYALARI.kaldirVeriKalsin)).toEqual(kaldirVeriKalsinAdimlari(k));
    expect(oku(ADIM_DOSYALARI.kaldirVeriSil)).toEqual(kaldirVeriSilAdimlari(k));
    expect(oku(ADIM_DOSYALARI.kaldirVazgec)).toEqual(kaldirVazgecAdimlari(k));
    expect(oku(ADIM_DOSYALARI.ogrenciDenetim)).toEqual(ogrenciDenetimAdimlari(IS));
    for (const dosya of [ADIM_DOSYALARI.lisans, ADIM_DOSYALARI.kaldirAcik, ADIM_DOSYALARI.kaldirVeriSil, ADIM_DOSYALARI.ogrenciDenetim]) {
      expect(fs.readFileSync(path.join(klasor, dosya), 'utf8')).not.toContain('parola-ornegi-5');
    }
  });

  it('VB-6 gerçek kurucu dosyaları (kurucu/lisans.txt, kurucu/installer.nsh) okunur: lisansın ilk satırı M1, altı ileti adı var', () => {
    const gercek = kurucuMetinleriniOku();
    expect(gercek.lisansIlkSatir).toBe('İLK ADIM — Okul Yönetim Sistemi');
    for (const parcalar of Object.values(gercek.ileti)) expect(parcalar.length).toBeGreaterThan(0);
  });

  it('VB-7 adım türleri listesi sürücünün tanıdığı işlemlerle aynıdır (yeni üç tür dahil)', () => {
    expect(ISLEMLER).toEqual(expect.arrayContaining(['ileti', 'metin-oku', 'kimlik-bas']));
    expect(new Set(ISLEMLER).size).toBe(ISLEMLER.length);
  });
});

// ---- Y8-10 kartı P2: bozuk güncellemeden dönüş (K-19), yedekten temiz makineye (K-20) ----

describe('Y8-10 adım dosyaları (K-19, K-20)', () => {
  const METIN = metinleriOku();
  /** [islem, ad, deger?, tur?]: aynı metin hem başlık hem düğmedir ("Yedekten geri yükle"), tür de ölçülür. */
  const akis = (adimlar: Adim[]): (string | undefined)[][] => adimlar.map((a) => [a.islem, a.ad, a.deger, a.tur]);

  it('hata-ekrani: başlık, neden, "önceki sürümü" geçen not, "Tanılama dosyası kaydet" ve "Yedekten geri yükle" düğmeleri', () => {
    const adimlar = hataEkraniAdimlari(IS);
    expect(akis(adimlar)).toEqual([
      ['bekle', 'İLK ADIM açılamadı', undefined, 'baslik'],
      ['bekle', 'Veritabanı başlatılamadı. Bilgisayarı yeniden başlatıp uygulamayı tekrar açın.', undefined, 'metin'],
      ['bekle', IS.acilisHatasi.guncellemeNotu, undefined, 'metin'],
      ['bekle', 'Tanılama dosyası kaydet', undefined, 'dugme'],
      ['bekle', 'Yedekten geri yükle', undefined, 'dugme'],
    ]);
    expect(adimlar[2].ad).toContain('önceki sürümü');
    // Göç öncesi yedek ve düşen migration bu beklemenin içindedir.
    expect(adimlar[0].sureSn).toBeGreaterThanOrEqual(180);
  });

  it('hata-tanilama: hata ekranından tanılama dosyası çıktı klasörüne kaydedilir', () => {
    expect(akis(hataTanilamaAdimlari(IS, KLASOR))).toEqual([
      ['bas', 'Tanılama dosyası kaydet', undefined, 'dugme'],
      ['dosya-kaydet', '', 'C:\\Cikti\\tanilama.txt', undefined],
      ['bekle', 'Tanılama dosyası kaydedildi.', undefined, 'metin'],
    ]);
  });

  it('geri-yukle: göç öncesi yedek seçilir, "Devam" özete geçer (aynı bilgisayarda parola sorulmaz), geri yükleme biter', () => {
    const adimlar = geriYukleAdimlari(IS);
    expect(akis(adimlar)).toEqual([
      ['bas', 'Yedekten geri yükle', undefined, 'dugme'],
      ['bekle', 'Yedekten geri yükle', undefined, 'baslik'],
      ['bas', 'Yeni sürüm açılmadan önce alındı', undefined, 'secenek'],
      ['bas', 'Devam', undefined, 'dugme'],
      ['bekle', 'Geri yüklemeden önce okuyun', undefined, 'baslik'],
      ['bas', 'Geri yükle', undefined, 'dugme'],
      ['bekle', 'Geri yükleme tamamlandı', undefined, 'baslik'],
      ['bas', 'Devam', undefined, 'dugme'],
    ]);
    expect(adimlar[6].sureSn).toBe(900);
  });

  it('yedek-al: Ayarlar → Yedekleme → klasör seçilir → "Şimdi yedekle"; bildirim kopyanın klasöre konduğunu söyler', () => {
    expect(akis(yedekAlAdimlari(IS))).toEqual([
      ['git', 'Ayarlar', undefined, 'baglanti'],
      ['git', 'Yedekleme', undefined, 'baglanti'],
      ['bas', 'Klasör seç', undefined, 'dugme'],
      ['dosya-ac', '', 'C:\\IlkAdimDeneme\\yedek', undefined],
      ['bekle', 'Yedek klasörü seçildi.', undefined, 'metin'],
      ['bas', 'Şimdi yedekle', undefined, 'dugme'],
      ['bekle', 'Yedek alındı ve yedek klasörüne kopyalandı.', undefined, 'metin'],
    ]);
  });

  it('elimde-yedek: dosya seçilince ayrı "Devam" istenmeden parola ekranı gelir', () => {
    const adimlar = elimdeYedekAdimlari(METIN, IS);
    expect(akis(adimlar)).toEqual([
      ['bekle', METIN.sihirbaz.baslik, undefined, 'baslik'],
      ['bas', 'Elimde yedek var', undefined, 'dugme'],
      ['bekle', 'Yedekten kur', undefined, 'baslik'],
      ['bekle', 'Bu bilgisayarda yedek yok', undefined, 'metin'],
      ['bas', 'Başka dosya seç', undefined, 'dugme'],
      ['dosya-ac', '', 'C:\\IlkAdimDeneme\\yedek\\elimdeki.ilkyedek', undefined],
      ['bekle', 'Yedeğin parolasını girin', undefined, 'baslik'],
    ]);
    expect(adimlar[0].sureSn).toBe(900);
  });

  it('elimde-yedek-kur ve elimde-yedek-kilit: parola → "Yedeği aç" → "Kur" → "Devam"; kilit açılınca yedek klasörü sorulur', () => {
    expect(akis(elimdeYedekKurAdimlari(IS, 'parola-ornegi-7'))).toEqual([
      ['yaz', 'Yedeğin alındığı günkü parola', 'parola-ornegi-7', 'alan'],
      ['bas', 'Yedeği aç', undefined, 'dugme'],
      ['bekle', 'Kurmadan önce okuyun', undefined, 'baslik'],
      ['bas', 'Kur', undefined, 'dugme'],
      ['bekle', 'Geri yükleme tamamlandı', undefined, 'baslik'],
      ['bas', 'Devam', undefined, 'dugme'],
    ]);
    expect(akis(elimdeYedekKilitAdimlari(METIN, 'parola-ornegi-7'))).toEqual([
      ['bekle', METIN.kilit.baslik, undefined, 'baslik'],
      ['yaz', METIN.kilit.parola, 'parola-ornegi-7', 'alan'],
      ['bas', METIN.kilit.ac, undefined, 'dugme'],
      ['bekle', 'Yedekler nereye kopyalansın?', undefined, 'baslik'],
      ['bas', 'Şimdilik geç', undefined, 'dugme'],
      ['bekle', METIN.panelBasligi, undefined, 'baslik'],
    ]);
  });

  it('metin kaynakta değişince adım adı değişir', () => {
    const adlar = (eski: string, yeni: string, liste: (i: ReturnType<typeof isMetinleriniOku>) => Adim[]): string[] =>
      liste(isMetinleriniOku(degistirenOkuyucu('features/masaustu/messages.ts', eski, yeni))).map((a) => a.ad);
    expect(adlar("goc: 'Yeni sürüm açılmadan önce alındı',", "goc: 'Neden Sahte',", geriYukleAdimlari)).toContain('Neden Sahte');
    expect(adlar("simdiYedekle: 'Şimdi yedekle',", "simdiYedekle: 'Yedekle Sahte',", (i) => yedekAlAdimlari(i))).toContain('Yedekle Sahte');
    expect(adlar("baslik: 'İLK ADIM açılamadı',", "baslik: 'Hata Sahte',", hataEkraniAdimlari)).toContain('Hata Sahte');
  });
});

// ---- Y8-10 kartı P3: acil durum zinciri (K-21), sağlık sayfaları (K-22), elektrik kesintisi (K-23), güncelleme (K-24) ----

describe('Y8-10 adım dosyaları (K-21 … K-24)', () => {
  const METIN = metinleriOku();
  /** "işlem|ad|tür", değer varsa "=değer". */
  const akis = (adimlar: Adim[]): string[] =>
    adimlar.map((a) => `${a.islem}|${a.ad}|${a.tur ?? ''}${a.deger === undefined ? '' : `=${a.deger}`}`);
  const GERI_YUKLEME = (neden: string): string[] => [
    'git|Ayarlar|baglanti',
    'git|Yedekleme|baglanti',
    'bas|Yedekten geri yükle|dugme',
    'bekle|Yedekten geri yükle|baslik',
    `bas|${neden}|secenek`,
    'bas|Devam|dugme',
    'bekle|Geri yüklemeden önce okuyun|baslik',
    'bas|Geri yükle|dugme',
  ];

  it('K-21 ev-kilit-klasor: kilit açılır, sorulan yedek klasörü seçilir, panel gelir', () => {
    expect(akis(evKilitKlasorAdimlari(METIN, IS, 'parola-ornegi-8'))).toEqual([
      `bekle|${METIN.kilit.baslik}|baslik`,
      `yaz|${METIN.kilit.parola}|alan=parola-ornegi-8`,
      `bas|${METIN.kilit.ac}|dugme`,
      'bekle|Yedekler nereye kopyalansın?|baslik',
      'bas|Klasör seç|dugme',
      'dosya-ac||=C:\\IlkAdimDeneme\\yedek',
      'bekle|Seçilen klasör|metin',
      'bas|Devam|dugme',
      `bekle|${METIN.panelBasligi}|baslik`,
    ]);
  });

  it('K-21 kopya-kapat ve kopya-kapali: yedek alınıp kopya kapatılır; yeniden açılışta kilit, panel ve menü yoktur', () => {
    expect(akis(kopyaKapatAdimlari(IS))).toEqual([
      'git|Ayarlar|baglanti',
      'git|Yedekleme|baglanti',
      'bas|Yedek al ve bu kopyayı kapat|dugme',
      'bekle|Bu kopya kapatılsın mı?|baslik',
      'bas|Yedek al ve kapat|dugme',
      'bekle|Bu kopya kapatıldı|baslik',
    ]);
    expect(akis(kopyaKapaliAdimlari(METIN, IS))).toEqual([
      'bekle|Bu kopya kapatıldı|baslik',
      `yok|${METIN.kilit.baslik}|baslik`,
      `yok|${METIN.panelBasligi}|baslik`,
      'yok|Öğrenciler|baglanti',
    ]);
  });

  it('K-21 ev-yedegi-yukle: evden gelen yedek Ayarlar’dan, parola adımı olmadan geri yüklenir', () => {
    const adimlar = evYedegiYukleAdimlari(IS);
    expect(akis(adimlar)).toEqual([
      ...GERI_YUKLEME('Kopya kapatılırken alındı'),
      'bekle|Geri yükleme tamamlandı|baslik',
      'bas|Devam|dugme',
    ]);
    expect(adimlar.some((a) => a.islem === 'yaz')).toBe(false);
  });

  it('K-23 elle-yedek-yukle "Geri yükle"ye basınca biter: kesintiyi koşucu yapar', () => {
    expect(akis(elleYedekYukleAdimlari(IS))).toEqual(GERI_YUKLEME('Elle alındı'));
  });

  it('K-23 onceki-veriye-don: hata ekranından önceki verilere dönülür', () => {
    expect(akis(oncekiVeriyeDonAdimlari(IS))).toEqual([
      'bekle|İLK ADIM açılamadı|baslik',
      'bas|Önceki verilere dön|dugme',
      'bekle|Önceki verilere dönülsün mü?|baslik',
      'bas|Önceki verilere dön|dugme',
      'yok|İLK ADIM açılamadı|baslik',
    ]);
  });

  it('K-23 kilit-acilir, yedek-sorusu ve panel-bekle: kilit ekranı kalkar; soru kısa beklenir ve geçilir; panel ayrı beklenir', () => {
    expect(akis(kilitAcilirAdimlari(METIN, 'parola-ornegi-9'))).toEqual([
      `bekle|${METIN.kilit.baslik}|baslik`,
      `yok|${METIN.sihirbaz.baslik}|baslik`,
      `yaz|${METIN.kilit.parola}|alan=parola-ornegi-9`,
      `bas|${METIN.kilit.ac}|dugme`,
      `yok|${METIN.kilit.baslik}|baslik`,
    ]);
    const soru = yedekSorusuAdimlari(METIN);
    expect(akis(soru)).toEqual(['bekle|Yedekler nereye kopyalansın?|baslik', 'bas|Şimdilik geç|dugme']);
    // Soru iki açılışta da gelmezse senaryo en çok 30 sn uzar.
    expect(2 * (soru[0].sureSn ?? Infinity)).toBeLessThanOrEqual(30);
    expect(akis(panelBekleAdimlari(METIN))).toEqual(['bekle|Genel Durum|baslik']);
    const sahte = metinleriOku(degistirenOkuyucu('features/masaustu/messages.ts', "simdilikGec: 'Şimdilik geç',", "simdilikGec: 'Geç Sahte',"));
    expect(yedekSorusuAdimlari(sahte)[1].ad).toBe('Geç Sahte');
  });

  it('K-21, K-23 ikinci öğrenci ilkinden başka ad ve telefonla eklenir; iki denetim ikincinin varlığında ayrılır', () => {
    const kur = akis(ogrenciKurAdimlari(IS, IKINCI_OGRENCI));
    expect(kur.filter((s) => s.startsWith('yaz|')).join('\n')).toContain(`=${IKINCI_OGRENCI.telefon}`);
    expect(kur.join('\n')).not.toContain(`=${OGRENCI.ad}\n`);
    expect(IKINCI_OGRENCI.telefon).not.toBe(OGRENCI.telefon);
    expect(kur.length).toBe(ogrenciKurAdimlari(IS).length);
    const ortak = ['git|Öğrenciler|baglanti', 'bekle|Ada Deneme|baglanti'];
    expect(akis(ikiOgrenciDenetimAdimlari(IS))).toEqual([...ortak, 'bekle|Efe Deneme|baglanti']);
    expect(akis(tekOgrenciDenetimAdimlari(IS))).toEqual([...ortak, 'yok|Efe Deneme|baglanti']);
  });

  it('K-22 saglik-gir ve saglik-gez: her "kilitli yok" denetiminden hemen önce yalnız kilitsizken çizilen öğe beklenir', () => {
    const gir = akis(saglikGirAdimlari(IS));
    expect(gir.slice(-5)).toEqual([
      'bas|Sağlık verisi (alerji, kan grubu, ilaç, acil durum notu) işlenmesi için açık rıza veriyorum.|dugme',
      'bekle|Sağlık verisi rızası kaydedildi.|metin',
      `yaz|Beslenme Notu|alan=${SAGLIK_NOTU}`,
      'bas|Sağlık Bilgilerini Kaydet|dugme',
      'bekle|Sağlık bilgileri kaydedildi.|metin',
    ]);
    const gez = akis(saglikGezAdimlari(IS));
    const KILITLI = 'yok|Bu bölüm kilitli|metin';
    for (const [liste, sayi] of [[gir, 1], [gez, 5]] as const) {
      const yerler = liste.flatMap((s, n) => (s === KILITLI ? [n] : []));
      expect(yerler.length).toBe(sayi);
      for (const n of yerler) expect(liste[n - 1]).toMatch(/^bekle\|/);
    }
    // Kayıt hem Sağlık sayfasında hem öğrencinin sayfasında okunur.
    expect(gez.filter((s) => s === `bekle|${SAGLIK_NOTU}|metin`).length).toBe(2);
    expect(gez).toEqual(expect.arrayContaining(['git|Sağlık|baglanti', 'bas|İlaç Kayıtları|metin', 'bekle|İlaç Takibi|metin', 'bekle|Henüz not yok|metin']));
  });

  it('K-24 guncelleme-guncel ve guncelleme-kur: beklenen sürüm üreticiye verilir, onay penceresinde aynı adlı düğmeye basılır', () => {
    const denetle = ['git|Ayarlar|baglanti', 'git|Güncelleme|baglanti', 'bas|Denetle|dugme'];
    expect(akis(guncellemeGuncelAdimlari(IS))).toEqual([...denetle, 'bekle|Program güncel.|metin']);
    const hedefli = isMetinleriniOku(diskOkuyucu, new Date(), '1.2.3');
    expect(akis(guncellemeKurAdimlari(hedefli))).toEqual([
      ...denetle,
      'bekle|Yeni sürüm hazır: 1.2.3|metin',
      'bas|Güncelle ve yeniden başlat|dugme',
      'bekle|Yeni sürüm kurulsun mu?|baslik',
      'bas|Güncelle ve yeniden başlat|dugme',
    ]);
    const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'adim-uret-'));
    geciciler.push(klasor);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    uret(klasor, { hedefSurum: '1.2.3' });
    expect(fs.readFileSync(path.join(klasor, ADIM_DOSYALARI.guncellemeKur), 'utf8')).toContain('Yeni sürüm hazır: 1.2.3');
  });

  it('metin kaynakta değişince adım adı değişir', () => {
    const adlar = (dosya: string, eski: string, yeni: string, liste: (i: ReturnType<typeof isMetinleriniOku>) => Adim[]): string[] =>
      liste(isMetinleriniOku(degistirenOkuyucu(dosya, eski, yeni))).map((a) => a.ad);
    expect(adlar('features/masaustu/messages.ts', "'Yedek al ve kapat'", "'Kapat Sahte'", kopyaKapatAdimlari)).toContain('Kapat Sahte');
    expect(adlar('features/masaustu/messages.ts', "'Program güncel.'", "'Güncel Sahte'", guncellemeGuncelAdimlari)).toContain('Güncel Sahte');
    expect(adlar('features/health/messages.ts', "'Sağlık Bilgilerini Kaydet'", "'Kaydet Sahte'", saglikGirAdimlari)).toContain('Kaydet Sahte');
    expect(adlar('components/ui/messages.ts', "'Bu bölüm kilitli'", "'Kilit Sahte'", saglikGezAdimlari)).toContain('Kilit Sahte');
  });
});

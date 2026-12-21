// apps/web/tests/features/yardim-icerik.test.ts — G96 Koşu B (Sonnet-A).
// Yardım Merkezi konu rehberinin (apps/web/src/features/help/icerik/) kapsama
// ve yapı bekçisi. Tek kataloğun (Y4-9b: yalnız kurucu ve yönetici; öğretmen ve muhasebe katalogları kalktı)
// yönetim menü ağacını VE bütün ayar sayfalarını (Y5-5b'den beri izin süzgeci yok) eksiksiz kapsadığını, her konunun yapısal kurallara
// uyduğunu ve etiketlerin gerçek arayüz metniyle eşleştiğini ölçer; rehberin yalnız yardım
// rotasının tembel yığınında kaldığını da (ithal sınırı) sınar.
import { describe, expect, it } from 'vitest';
import { konuGruplari, TUM_KONULAR, SIK_SORULANLAR } from '../../src/features/help/icerik/katalog';
import { navAgaciSec, tumOgeleriDuzlestir } from '../../src/components/layout/nav-aktiflik';
import { tumSekmeHedefleri } from '../../src/components/layout/sekme-katalogu';
import { HEALTH_METIN } from '../../src/features/health/messages';
import { AYAR_ROTALARI, type AyarRotasi } from '../../src/features/settings/ayar-rotalari';

// sayfa-aciklama-uzunlugu.test.ts'teki `IKINCI_TEKIL_ZAMIR` / `IKINCI_TEKIL_EK` İLE AYNEN (kopya, kart AYNEN
// istiyor — iki test dosyası AYNI deseni BAĞIMSIZ taşır, cross-test import
// YOK).
const IKINCI_TEKIL_ZAMIR = /(?<!\p{L})(sen|sana|seni|senin|kendin)(?!\p{L})/u;
const IKINCI_TEKIL_EK = /(sin|sın|sun|sün)(?!\p{L})/u;

// '/help' (Yardım Merkezi'nin kendisi) ve '/assistant' (eski adres) menü
// kapsaması dışında tutulur.
const MENU_HARIC_YOLLAR = new Set(['/help', '/assistant']);

// messages.ts kaynaklarının HAM (ayrıştırılmamış) metni — etiket geçerliliği
// VE kör-tarama sigortası bunu kullanır. `eager: true` + `query: '?raw'` +
// `import: 'default'` → Record<yol, hamMetin> (Promise YOK, senkron).
const MESSAGES_KAYNAKLARI = import.meta.glob('/src/**/messages.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const MESSAGES_METIN_LISTESI = Object.values(MESSAGES_KAYNAKLARI);

describe('yardim-icerik — öz-test', () => {
  // Y4-9b — tek katalog: yönetimin 48 konusu ve 6 sık sorulanı (içerik değişmedi; kalkan yalnız öğretmen ve
  // muhasebe dosyaları ile onların sık sorulanlarıdır). Y4-9c — Hesaplar ve Davetler konusu ile ona bağlı
  // sık sorulan kalktı: 48 → 47, 6 → 5. Y7-5 (K-Y7-24) — yerel uygulamanın beş konusu eklendi: 47 → 52.
  // Y8-3 (G16) — yedekleme konusu eklendi: 52 → 53.
  // Y8-4 (G15 – G17) — geri yükleme konusu eklendi: 53 → 54.
  // Y8-5 — güncelleme konusu eklendi: 54 → 55.
  it('TUM_KONULAR 55 konu, SIK_SORULANLAR 5 soru taşır', () => {
    expect(TUM_KONULAR).toHaveLength(55);
    expect(SIK_SORULANLAR).toHaveLength(5);
  });
});

// Y8-3 kartı P3-6 (G15, G16) — yedekleme konusu tanılama konusundan hemen sonra, Yönetim grubunda, Yedekleme
// sayfasını gösterir; metni Google Drive'a yüklendiğini söylemez.
describe('yardim-icerik — yedekleme konusu (Y8-3)', () => {
  it("'yonetici-yedekleme' tanılama konusundan sonra gelir ve Yedekleme sayfasına bağlıdır", () => {
    const idler = TUM_KONULAR.map((konu) => konu.id);
    expect(idler[idler.indexOf('yonetici-tanilama-dosyasi') + 1]).toBe('yonetici-yedekleme');
    const konu = TUM_KONULAR.find((k) => k.id === 'yonetici-yedekleme');
    expect(konu?.grup).toBe('Yönetim');
    expect(konu?.ekran.yol).toBe('/settings/okul/yedekleme');
    expect(konu?.anahtarlar).toEqual(expect.arrayContaining(['yedek', 'google drive']));
    const metin = [konu?.baslik, konu?.ozet, ...(konu?.adimlar ?? [])].join(' ').toLocaleLowerCase('tr');
    for (const yasak of ['yüklendi', 'bulut', 'senkron']) expect(metin).not.toContain(yasak);
  });
});

// Y8-4 kartı P3 iş 6 (G15, G17) — geri yükleme konusu yedekleme konusundan hemen sonra gelir; nereden açıldığını,
// özet ekranını ve parolasız yedeğin açılamayacağını söyler.
describe('yardim-icerik — geri yükleme konusu (Y8-4)', () => {
  it("'yonetici-geri-yukleme' yedekleme konusundan sonra gelir ve Yedekleme sayfasına bağlıdır", () => {
    const idler = TUM_KONULAR.map((konu) => konu.id);
    expect(idler[idler.indexOf('yonetici-yedekleme') + 1]).toBe('yonetici-geri-yukleme');
    const konu = TUM_KONULAR.find((k) => k.id === 'yonetici-geri-yukleme');
    expect(konu?.grup).toBe('Yönetim');
    expect(konu?.ekran.yol).toBe('/settings/okul/yedekleme');
    expect(konu?.anahtarlar).toEqual(expect.arrayContaining(['geri yükleme', 'kopyayı kapat']));
    const metin = [konu?.baslik, konu?.ozet, ...(konu?.adimlar ?? [])].join(' ').toLocaleLowerCase('tr');
    expect(metin).toContain('silinecek');
    expect(metin).toContain('açılamaz');
    for (const yasak of ["drive'a yüklendi", 'bulut', 'senkron']) expect(metin).not.toContain(yasak);
  });
});

// Y8-5 kartı P3 — güncelleme konusu geri yükleme konusundan hemen sonra, Yönetim grubunda, Güncelleme sayfasını
// gösterir; kurulumdan önce yedek alındığını söyler.
describe('yardim-icerik — güncelleme konusu (Y8-5)', () => {
  it("'yonetici-guncelleme' geri yükleme konusundan sonra gelir ve Güncelleme sayfasına bağlıdır", () => {
    const idler = TUM_KONULAR.map((konu) => konu.id);
    expect(idler[idler.indexOf('yonetici-geri-yukleme') + 1]).toBe('yonetici-guncelleme');
    const konu = TUM_KONULAR.find((k) => k.id === 'yonetici-guncelleme');
    expect(konu?.grup).toBe('Yönetim');
    expect(konu?.ekran.yol).toBe('/settings/okul/guncelleme');
    expect(konu?.anahtarlar).toEqual(expect.arrayContaining(['güncelleme', 'sürüm']));
    const metin = [konu?.baslik, konu?.ozet, ...(konu?.adimlar ?? [])].join(' ').toLocaleLowerCase('tr');
    expect(metin).toContain('yedek');
    for (const yasak of ['internet', 'sunucu']) expect(metin).not.toContain(yasak);
  });
});

// Y7-5 (K-Y7-24) — yerel uygulamanın beş konusu `yonetici-profilim`den hemen sonra, Yönetim grubunda durur;
// profil özeti "şifre" değil "uygulama parolası" der, arama sözcüğü "şifre" kalır (G6).
describe('yardim-icerik — yerel uygulama konuları (Y7-5)', () => {
  const YENI_KONULAR = [
    'yonetici-uygulama-kilidi',
    'yonetici-kurtarma-anahtari',
    'yonetici-saglik-kilidi',
    'yonetici-bekleyen-imha',
    'yonetici-tanilama-dosyasi',
  ];

  it('beş konu profil konusundan hemen sonra sırayla gelir ve Yönetim grubundadır', () => {
    const idler = TUM_KONULAR.map((konu) => konu.id);
    const profil = idler.indexOf('yonetici-profilim');
    expect(profil).toBeGreaterThanOrEqual(0);
    expect(idler.slice(profil + 1, profil + 1 + YENI_KONULAR.length)).toEqual(YENI_KONULAR);
    for (const id of YENI_KONULAR) {
      expect(TUM_KONULAR.find((konu) => konu.id === id)?.grup, id).toBe('Yönetim');
    }
  });

  it('profil özeti uygulama parolasını anar; arama sözcüklerinde parola ve şifre birlikte durur', () => {
    const profil = TUM_KONULAR.find((konu) => konu.id === 'yonetici-profilim');
    expect(profil?.ozet).toBe('Adınızı, temanızı ve uygulama parolanızı Profilim sayfasından düzenlersiniz.');
    expect(profil?.anahtarlar).toEqual(expect.arrayContaining(['parola', 'şifre']));
  });
});

// Y4-9c (F9) — uygulamada davet kalmadı: konu ve sık sorulan silindi, kalan kimlikler DEĞİŞMEDİ (sık
// sorulan numaraları ardışık değildir); iki konunun metni daveti anlatmaz.
describe('yardim-icerik — davet konusu kalktı (Y4-9c)', () => {
  it("'yonetici-hesaplar' konusu yok; kalan sık sorulan kimlikleri değişmedi", () => {
    expect(TUM_KONULAR.map((konu) => konu.id)).not.toContain('yonetici-hesaplar');
    expect(SIK_SORULANLAR.map((soru) => soru.id)).toEqual([
      'sss-yonetici-1',
      'sss-yonetici-2',
      'sss-yonetici-3',
      'sss-yonetici-4',
      'sss-yonetici-6',
    ]);
  });

  it.each(['yonetici-veliler', 'yonetici-ayarlar'])('%s metninde "davet" geçmez', (id) => {
    const konu = TUM_KONULAR.find((k) => k.id === id);
    expect(konu, `${id} konusu yok`).toBeDefined();
    expect(JSON.stringify(konu).toLocaleLowerCase('tr')).not.toContain('davet');
  });
});

describe('yardim-icerik — öğretmen, muhasebe ve veli katalogları kalktı (Y4-9a, Y4-9b)', () => {
  it("TUM_KONULAR içinde 'ogretmen-', 'muhasebe-' ya da 'veli-' önekli konu yok", () => {
    const kalkan = TUM_KONULAR.filter((konu) => /^(ogretmen|muhasebe|veli)-/.test(konu.id)).map((konu) => konu.id);
    expect(kalkan).toEqual([]);
  });

  it("sık sorulanlarda 'sss-ogretmen-', 'sss-muhasebe-' ya da 'sss-veli-' satırı yok", () => {
    const kalkan = SIK_SORULANLAR.filter((soru) => /^sss-(ogretmen|muhasebe|veli)-/.test(soru.id)).map((soru) => soru.id);
    expect(kalkan).toEqual([]);
  });

  it('konu ve sık sorulan kayıtlarında rol alanı yok', () => {
    expect(TUM_KONULAR.filter((konu) => 'roller' in konu).map((konu) => konu.id)).toEqual([]);
    expect(SIK_SORULANLAR.filter((soru) => 'roller' in soru).map((soru) => soru.id)).toEqual([]);
  });
});

describe('yardim-icerik — kimlik tekilliği', () => {
  it('id kümesinin boyutu dizi uzunluğuna eşittir', () => {
    const idler = TUM_KONULAR.map((k) => k.id);
    expect(new Set(idler).size).toBe(idler.length);
  });

  it("her id 'yonetici-' önekli kebab-case desenine uyar", () => {
    for (const konu of TUM_KONULAR) {
      expect(konu.id, `id deseni uymuyor: ${konu.id}`).toMatch(/^yonetici-[a-z0-9-]+$/);
    }
  });
});

describe('yardim-icerik — yapı', () => {
  it('her konu boyut/uzunluk kurallarına uyar', () => {
    for (const konu of TUM_KONULAR) {
      expect(konu.ozet.length, `${konu.id}: ozet çok uzun`).toBeLessThanOrEqual(160);
      expect(konu.adimlar.length, `${konu.id}: adım sayısı 1-6 dışında`).toBeGreaterThanOrEqual(1);
      expect(konu.adimlar.length, `${konu.id}: adım sayısı 1-6 dışında`).toBeLessThanOrEqual(6);
      for (const adim of konu.adimlar) {
        expect(adim.length, `${konu.id}: adım çok uzun — "${adim}"`).toBeLessThanOrEqual(200);
      }
      expect(konu.etiketler.length, `${konu.id}: etiketler boş`).toBeGreaterThanOrEqual(1);
      expect(konu.anahtarlar.length, `${konu.id}: anahtarlar < 2`).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('yardim-icerik — hitap', () => {
  it('hiçbir baslik/ozet/adım ikinci tekil şahıs taşımaz', () => {
    for (const konu of TUM_KONULAR) {
      const parcalar = [konu.baslik, konu.ozet, ...konu.adimlar];
      for (const parca of parcalar) {
        expect(IKINCI_TEKIL_ZAMIR.test(parca), `${konu.id}: ikinci tekil zamir — "${parca}"`).toBe(false);
        expect(IKINCI_TEKIL_EK.test(parca), `${konu.id}: ikinci tekil ek — "${parca}"`).toBe(false);
      }
    }
  });
});

describe('yardim-icerik — etiket geçerliliği', () => {
  it('her etiket kendi adımında AYNEN ve bir messages.ts kaynağında AYNEN geçer', () => {
    for (const konu of TUM_KONULAR) {
      for (const etiket of konu.etiketler) {
        const adimdaVar = konu.adimlar.some((adim) => adim.includes(etiket));
        expect(adimdaVar, `${konu.id}: "${etiket}" hiçbir adımda geçmiyor`).toBe(true);
        const kaynaktaVar = MESSAGES_METIN_LISTESI.some((kaynak) => kaynak.includes(etiket));
        expect(kaynaktaVar, `${konu.id}: "${etiket}" hiçbir messages.ts kaynağında geçmiyor`).toBe(true);
      }
    }
  });
});

describe('yardim-icerik — yol geçerliliği', () => {
  it('her ekran.yol geçerli bir menü, sekme hedefi, Sağlık ekranı sekmesi ya da ayar rotasıdır', () => {
    const gecerliYollar = new Set<string>(['/']);
    const agac = navAgaciSec();
    for (const oge of tumOgeleriDuzlestir(agac)) gecerliYollar.add(oge.to);
    // G113 T7 — menüden düşen 12 öğenin adresleri sekme kataloğunda yaşar (Yoklama Geçmişi, Aidat Planları …).
    for (const hedef of tumSekmeHedefleri()) gecerliYollar.add(hedef.to);
    // Y4-6 — Öğretmen Odası dağıtıldı; ilaç kaydı Sağlık ekranının İlaç Kayıtları sekmesindedir
    // (`yonetici-ilac-kaydi` konusu bu adrese bağlıdır). Sekme kimliği Sağlık sekme sözlüğünden türer.
    for (const sekme of Object.keys(HEALTH_METIN.sekmeler)) gecerliYollar.add(`/health?sekme=${sekme}`);
    for (const rota of AYAR_ROTALARI) gecerliYollar.add(rota.rota);

    for (const konu of TUM_KONULAR) {
      expect(gecerliYollar.has(konu.ekran.yol), `${konu.id}: geçersiz yol "${konu.ekran.yol}"`).toBe(true);
    }
  });
});

describe('yardim-icerik — menü kapsaması', () => {
  it('yönetim menü ağacındaki her yol bir konuda geçer', () => {
    const tumOgeler = tumOgeleriDuzlestir(navAgaciSec());
    // Kör-tarama sigortası: ağaç boşsa "her yol kapsanıyor" iddiası sahte yeşil olurdu.
    expect(tumOgeler.length, 'yönetim menüsü boş').toBeGreaterThan(0);
    for (const oge of tumOgeler) {
      if (MENU_HARIC_YOLLAR.has(oge.to)) continue;
      expect(
        TUM_KONULAR.some((konu) => konu.ekran.yol === oge.to),
        `"${oge.to}" (${oge.label}) için konu yok`,
      ).toBe(true);
    }
  });
});

// G113 T7 (K-G113-11) — yönetici menüsünün kategorileri değişti (Kayıt ve Okul Yönetimi ile Raporlar → Yönetim):
// adım metninde "Menüde X başlığı altından" diye anılan X, gerçek yönetim menü ağacında bir kategori
// başlığı olmalıdır. Küme `navAgaciSec`ten gelir, `NAV_METIN.kategori` değerlerinden DEĞİL: eski kategori
// anahtarları sözlükte kaldığından (kasıtlı) bir sözlük kümesi eski adı da kabul eder ve bekçi koşu içinde de
// yeşil kalırdı.
describe('yardim-icerik — menü kategori adı', () => {
  const DESEN = /Menüde (.+?) başlığı altından/;
  const kategoriBasliklari = (): string[] => navAgaciSec().kategoriler.map((k) => k.baslik);

  it("adım metninde 'Menüde X başlığı altından' geçen X, yönetim menü ağacındaki bir kategori başlığıdır (NAV_METIN.kategori değeri)", () => {
    const basliklar = kategoriBasliklari();
    let eslesen = 0;
    for (const konu of TUM_KONULAR) {
      for (const adim of konu.adimlar) {
        const bulunan = DESEN.exec(adim);
        if (!bulunan) continue;
        eslesen += 1;
        const ad = bulunan[1] as string;
        expect(basliklar, `${konu.id}: "${ad}" menüde kategori başlığı değil — "${adim}"`).toContain(ad);
      }
    }
    // Kör-tarama sigortası: desen hiçbir adımı bulamazsa "ihlal yok" iddiası sahte yeşil olurdu (T8 öncesi 64, sonrası 62; Y3-2b'de yönetici destek konusu da düştü → 60; Y3-3'te iki ön kayıt konusu düştü → 58; Y4-9b'de öğretmen ve muhasebe konuları kalktı → 47; bugün 46 — Y4-9c'de Hesaplar ve Davetler konusu kalktı).
    expect(eslesen).toBeGreaterThanOrEqual(46);
  });

  it('öz-test: owner kategori başlıkları tam beş yeni başlıktır; eski Okul Yönetimi / Kayıt / Raporlar kategorileri yok', () => {
    const basliklar = kategoriBasliklari();
    expect(basliklar).toEqual(['Öğrenci Takibi', 'İletişim', 'Muhasebe', 'Personel & Servis', 'Yönetim']);
    for (const eski of ['Okul Yönetimi', 'Kayıt', 'Raporlar']) expect(basliklar).not.toContain(eski);
  });
});

// G113 T14 (K-G113-17) — Yardım Merkezi menü ve sekme satırıyla AYNI adları konuşur: konu grupları menü kategori
// başlıklarıdır (Yönetim dahil), ekran adı grup sayfasının sekme kataloğundaki adıdır (grup kökü grup adını, sekme
// "Grup · Sekme" adını taşır). Beklenen kümeler sabit bir listeden DEĞİL, menü ağacından (`navAgaciSec`) ve sekme
// kataloğundan (`tumSekmeHedefleri`) türer: menü ya da katalog değişirse bu bekçi kırılır.
describe('yardim-icerik — G113 grup ve ekran adları', () => {
  it('konu grupları Genel, Hesabım ya da yönetim menüsünün kategori başlığıdır; grup sırası menü sırasıdır; eski grup adları yok', () => {
    const gecerli = new Set<string>([
      'Genel',
      'Hesabım',
      ...navAgaciSec().kategoriler.map((k) => k.baslik),
    ]);
    for (const konu of TUM_KONULAR) {
      expect(gecerli.has(konu.grup), `${konu.id} grubu "${konu.grup}" menü kategorisi değil`).toBe(true);
    }
    expect(konuGruplari().map((g) => g.baslik)).toEqual([
      'Genel',
      'Öğrenci Takibi',
      'İletişim',
      'Muhasebe',
      'Personel & Servis',
      'Yönetim',
    ]);
    for (const eski of ['Kayıt', 'Okul Yönetimi', 'Raporlar']) {
      expect(TUM_KONULAR.filter((konu) => konu.grup === eski).map((konu) => konu.id), `eski grup adı: ${eski}`).toEqual([]);
    }
  });

  it('ekran adı sekme kataloğundaki addır: grup kökü grup adını, sekme "Grup · Sekme" adını taşır', () => {
    let eslesen = 0;
    for (const hedef of tumSekmeHedefleri()) {
      const [grupAdi, sekmeAdi] = hedef.label.split(' · ') as [string, string];
      const beklenen = hedef.end || sekmeAdi === grupAdi ? grupAdi : hedef.label;
      for (const konu of TUM_KONULAR.filter((k) => k.ekran.yol === hedef.to)) {
        eslesen += 1;
        expect(konu.ekran.etiket, `${konu.id} (${hedef.to}) ekran adı`).toBe(beklenen);
      }
    }
    // Kör-tarama sigortası: hiçbir konu bir sekme hedefiyle eşleşmezse "ad farkı yok" iddiası sahte yeşil olurdu.
    expect(eslesen, 'hiçbir konu sekme hedefiyle eşleşmedi').toBeGreaterThan(0);
  });

  // Ekran adları tekildir (G113 1g, Fable kararı 2026-10-27): menü ve sekme ekranlarıyla ad çakışması
  // 'Ayarlar · …' adıyla çözüldü — Ayarlar'daki Evrak ve Günlük Akış sayfaları 'Ayarlar · Evrak' ve
  // 'Ayarlar · Günlük Akış' adını taşır (`SETTINGS_METIN.baslik` = 'Ayarlar'; ayraç öbür 'Grup · Sekme' adlarıyla
  // aynı orta noktadır).
  it('ekran adları tekildir; iki ayar sayfası Ayarlar · … adını taşır', () => {
    // Konulardaki tekil ekranlar: yol'a göre tekil, ilk görülen tutulur.
    const ekranlar: Array<{ etiket: string; yol: string }> = [];
    const gorulenYollar = new Set<string>();
    for (const konu of TUM_KONULAR) {
      if (gorulenYollar.has(konu.ekran.yol)) continue;
      gorulenYollar.add(konu.ekran.yol);
      ekranlar.push(konu.ekran);
    }
    const yollar = new Map<string, string[]>();
    for (const ekran of ekranlar) {
      yollar.set(ekran.etiket, [...(yollar.get(ekran.etiket) ?? []), ekran.yol]);
    }
    // Kör-tarama sigortası: liste boşsa "çakışma yok" iddiası sahte yeşil olurdu.
    expect(ekranlar.length, 'ekran listesi boş').toBeGreaterThan(0);
    expect([...yollar].filter(([, liste]) => liste.length > 1), 'ekran adı çakışıyor').toEqual([]);
    expect(TUM_KONULAR.find((k) => k.id === 'yonetici-ayar-evrak')?.ekran.etiket).toBe('Ayarlar · Evrak');
    expect(TUM_KONULAR.find((k) => k.id === 'yonetici-ayar-gunluk-akis')?.ekran.etiket).toBe('Ayarlar · Günlük Akış');
  });
});

describe('yardim-icerik — ayar kapsaması', () => {
  const rotalar: readonly AyarRotasi[] = AYAR_ROTALARI;

  // Y5-5b (2026-12-08) — ayar sayfaları izin sormaz: kapsama her sayfayı ölçer.
  it('her ayar sayfası bir konuda geçer', () => {
    for (const rota of rotalar) {
      expect(
        TUM_KONULAR.some((konu) => konu.ekran.yol === rota.rota),
        `"${rota.rota}" ayar sayfası için konu yok`,
      ).toBe(true);
    }
    // Kör-tarama sigortası: sayfa listesi boşsa "her sayfa kapsanıyor" iddiası sahte yeşil olurdu.
    expect(rotalar.length, 'ayar sayfası listesi boş').toBeGreaterThan(0);
  });
});

describe('yardim-icerik — sık sorulanlar', () => {
  it('her sık sorulan bir konuya bağlanır', () => {
    for (const soru of SIK_SORULANLAR) {
      expect(
        TUM_KONULAR.some((k) => k.id === soru.konuId),
        `"${soru.id}" bilinmeyen konuId taşıyor (${soru.konuId})`,
      ).toBe(true);
    }
  });

  it('SIK_SORULANLAR dizisinin kendisinde id tekildir', () => {
    const idler = SIK_SORULANLAR.map((s) => s.id);
    expect(new Set(idler).size).toBe(idler.length);
  });
});

describe('yardim-icerik — katalog yardımcıları', () => {
  it('konuGruplari grup sırası TUM_KONULAR içindeki ilk görülme sırasıdır; her konu bir kez yer alır', () => {
    const beklenenSira: string[] = [];
    for (const konu of TUM_KONULAR) {
      if (!beklenenSira.includes(konu.grup)) beklenenSira.push(konu.grup);
    }
    const gruplar = konuGruplari();
    expect(gruplar.map((g) => g.baslik), 'grup sırası ilk-görülme sırasıyla uyuşmuyor').toEqual(beklenenSira);
    expect(gruplar.flatMap((g) => g.konular.map((k) => k.id))).toEqual(TUM_KONULAR.map((k) => k.id));
  });
});

describe('yardim-icerik — kör-tarama sigortası', () => {
  it('messages.ts glob’u en az 30 dosya döner', () => {
    expect(Object.keys(MESSAGES_KAYNAKLARI).length).toBeGreaterThanOrEqual(30);
  });
});

// Rehber (1 466 satır Türkçe metin) giriş paketine sızmasın diye ithal sınırı: içerik klasörünü `apps/web/src`
// içinde yalnız veri katmanı (features/help/api.ts) ithal eder; veri katmanını features/help DIŞINDA yalnız
// yardım sayfası (routes/help.tsx) ithal eder — böylece rehber yalnız yardım rotasının tembel yığınında kalır.
// "İthal eden" tanımı: dosyadaki her `from '<yol>'`, `import('<yol>')` ve `import '<yol>'` belirteci (tip ithali, çok
// satırlı ithal, yeniden dışa aktarım ve yan etki ithali dahil). `.` ile başlayan yol dosyanın dizinine göre
// ÇÖZÜLÜR; kaba "icerik" araması YAPILMAZ (başka özelliklerin `icerik` adlı ithalleri sahte eşleşir). Tarama HAM
// metin üzerindedir: yorumdaki belirteç de sayılır.
describe('yardim-icerik — ithal sınırı', () => {
  const KAYNAK_DOSYALARI = import.meta.glob('/src/**/*.{ts,tsx}', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>;
  const dosyalar = Object.entries(KAYNAK_DOSYALARI);

  const ICERIK_KOKU = '/src/features/help/icerik';
  const VERI_KATMANI = '/src/features/help/api';
  const BELIRTEC = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])([^'"\n]+)\1/g;

  function cozulmusBelirtecler(dosya: string, metin: string): string[] {
    return [...metin.matchAll(BELIRTEC)].map((eslesme) => {
      const yol = eslesme[2] as string;
      return yol.startsWith('.') ? new URL(yol, `file://${dosya}`).pathname : yol;
    });
  }

  const icerikMi = (yol: string) => yol === ICERIK_KOKU || yol.startsWith(`${ICERIK_KOKU}/`);
  const veriKatmaniMi = (yol: string) => yol === VERI_KATMANI || yol === `${VERI_KATMANI}.ts`;

  it('içerik klasörünü ithal eden tek dosya features/help/api.ts dir', () => {
    // Kör-tarama sigortası: tarama boş kalırsa "tek ithalci" iddiası sahte yeşil olurdu. Y4-9a
    // (2026-11-24): veli portalı, Mesajlar ve Gelişim Raporu söküldü — 579. Y4-9b (2026-11-24): muhasebe
    // pano blokları, dar muhasebe listesi ve iki rol konu kataloğu silindi (beş dosya) — 574. Y4-9c
    // (2026-11-29): davet ve giriş rol kartları söküldü (sekiz dosya silindi, biri eklendi) — 567.
    // Y4-11a (2026-11-30): teacher-portal metin dosyası silindi — 566 (ölçülen değer).
    // Y5-3b (2026-12-07): profil Verilerim kartı silindi — 565 (ölçülen değer).
    // Y5-4 (2026-12-07): kampüs personel ataması bileşeni ve üyelik sorgusu modülü silindi — 563 (ölçülen değer).
    // Y5-5b (2026-12-08): arayüz izin kancasının modülü silindi — 562 (ölçülen değer).
    // Y7-7 (2026-12-15): giriş ekranı ve giriş sonrası sayfalar söküldü, 20 kaynak silindi — 580 → 560 (ölçülen değer).
    expect(dosyalar.length, 'taranan kaynak dosyası sayısı').toBeGreaterThanOrEqual(560);
    const ithalciler = dosyalar
      .filter(([dosya]) => !dosya.startsWith(`${ICERIK_KOKU}/`))
      .filter(([dosya, metin]) => cozulmusBelirtecler(dosya, metin).some(icerikMi))
      .map(([dosya]) => dosya)
      .sort();
    expect(ithalciler).toEqual(['/src/features/help/api.ts']);
  });

  it('veri katmanını features/help dışında ithal eden tek dosya routes/help.tsx tir', () => {
    expect(dosyalar.length, 'taranan kaynak dosyası sayısı').toBeGreaterThanOrEqual(560);
    const ithalciler = dosyalar
      .filter(([dosya]) => !dosya.startsWith('/src/features/help/'))
      .filter(([dosya, metin]) => cozulmusBelirtecler(dosya, metin).some(veriKatmaniMi))
      .map(([dosya]) => dosya)
      .sort();
    expect(ithalciler).toEqual(['/src/routes/help.tsx']);
  });
});

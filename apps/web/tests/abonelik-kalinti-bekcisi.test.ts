// apps/web/tests/abonelik-kalinti-bekcisi.test.ts — Y2-5a abonelik kalıntı bekçisi.
//
// Yerel Windows geçişinde (CLAUDE.md GEÇİŞ bloğu, K-YW-2: veri göçü yok) abonelik / paket / deneme
// katmanı Y2-1…Y2-5 koşularında söküldü: veritabanı tabloları, SQL kapıları, Edge Function sınıfları,
// ortak paket modülleri, hata sözlükleri ve görünen metinler. Bu bekçi sökümün geri sızmasını kalıcı
// denetler: KAPSAMLAR'daki kaynaklarda, YORUM DIŞI satırlarda SOZCUK_KUMESI eşleşmesi kalmaz.
// Yorumlar muaftır (tarihçe anlatımı serbest); dize, test başlığı, iddia açıklaması, fikstür değeri ve
// değişken adı yorum DEĞİLDİR ve taranır.
//
// İstisna deseni YOKTUR. Tek muafiyet IZIN_LISTESI'dir: dosya yolu + gerekçe; her girdi en az bir
// gerçek eşleşme taşımak zorundadır (bayat izin kırmızıdır) ve izin dosya YOLUNA bağlıdır — izinli bir
// dosyanın adını içeriğinde anan başka dosya muaf olmaz. Yeni bir ihlali listeye eklemek yerine
// kalıntıyı kaynaktan silmek beklenen yoldur; liste yalnız kütüphane API'si, okulun kendi gider kalemi,
// hukuki metin gövdesi ve tarihçe sabitleri içindir.
//
// Tarama kalıbı öbür kalıntı bekçileriyle aynıdır (import.meta.glob ?raw): `node:fs` KULLANILMAZ,
// çünkü Node tipleri ana programın `types` listesinde değildir (G117, tests/types-node-kapsam-bekcisi).
// `supabase/migrations` BİLEREK taranmaz: eski migration dosyaları değişmez, abonelik tablolarını
// yaratan ve düşüren tarihçe orada kalır.
//
// Yol normalleştirme, yorum ayıklama ve ihlal bulma ortak yardımcıdadır (Y3-7); yorum ayıklama
// kurallarının ayrıntısı `kalinti-tarama.ts` başlığında.
import { describe, it, expect } from 'vitest';
import {
  yolNormalle,
  eslesenSatirlar as ortakEslesenSatirlar,
  ihlalBul as ortakIhlalBul,
  ihlalMesaji as ortakIhlalMesaji,
  type Ihlal,
} from './kalinti-tarama';

// ---- Kapsam -----------------------------------------------------------------------------------
// Desen kökleri: '/...' = apps/web kökü; '../../../...' = bu dosyadan repo kökü. vite:import-glob
// seçenekleri satır-içi obje literal İSTER (sabite alınamaz); bu yüzden her kapsam ayrı çağrıdır.
const WEB_SRC = import.meta.glob('/src/**/*.{ts,tsx}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const WEB_TESTS = import.meta.glob('/tests/**/*.{ts,tsx}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const SHARED_SRC = import.meta.glob('../../../packages/shared/src/**/*.ts', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const FONKSIYONLAR = import.meta.glob('../../../supabase/functions/**/*.ts', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const PGTAP = import.meta.glob('../../../supabase/tests/**/*.sql', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const TOHUM = import.meta.glob('../../../supabase/seed.sql', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const OLCUM = import.meta.glob('../../../supabase/perf/*.sql', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const IS_AKISLARI = import.meta.glob('../../../.github/workflows/*.yml', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
// Y8-7 (2026-12-21): `supabase/config.toml` silindi (Supabase komut satırı aracı projeden çıktı); glob'u kalktı.

interface Kapsam {
  ad: string;
  kaynaklar: Record<string, string>;
  /** Boş / daralmış glob "temiz" değil "kör" demektir: dosya sayısı bu tabanın altına inemez. */
  taban: number;
}

const KAPSAMLAR: readonly Kapsam[] = [
  // Y4-9a (2026-11-24): veli portalı, Mesajlar ve Gelişim Raporu söküldü — src 579 dosya. Y4-9b (2026-11-24):
  // muhasebe pano blokları, dar muhasebe listesi ve iki rol konu kataloğu silindi — src 574 dosya. Y4-9c
  // (2026-11-29): davet ve giriş rol kartları söküldü (sekiz dosya silindi, biri eklendi) — src 567 dosya.
  // Y4-11a (2026-11-30): teacher-portal metin dosyası silindi, 567 → 566 (ölçülen değer).
  // Y5-3b (2026-12-07): profil Verilerim kartı silindi, 566 → 565 (ölçülen değer).
  // Y5-4 (2026-12-07): kampüs personel ataması bileşeni ve üyelik sorgusu modülü silindi, 565 → 563 (ölçülen değer).
  // Y5-5b (2026-12-08): izin kancasının modülü silindi, 563 → 562 (ölçülen değer).
  // Y7-7 (2026-12-15): giriş ekranı ve giriş sonrası sayfalar söküldü (20 kaynak silindi, ölçülen 580 → 560), taban
  // 562 → 560 (ölçülen değer).
  { ad: 'apps/web/src', kaynaklar: WEB_SRC, taban: 560 },
  // Y5-5b (2026-12-08): izin matrisinin testi silindi, 400 → 399 (ölçülen değer).
  // Y7-7 (2026-12-15): giriş ekranı ve giriş sonrası sayfaların 20 test dosyası silindi, iki dosya eklendi (Node
  // bildirimleri, tarayıcı kipi kalıntı bekçisi); ölçülen 398, taban 399 → 398.
  // Y7-8 (2026-12-16): üç dar bekçi (Firebase, hata gönderimi, HTTPS) bulut bekçisine taşınıp silindi, bulut
  // bekçisi eklendi; ölçülen 396, taban 398 → 396.
  { ad: 'apps/web/tests', kaynaklar: WEB_TESTS, taban: 396 },
  // Y7-7 (2026-12-15): tarayıcı e2e ağacı (`apps/web/e2e`, 37 dosya) silindi; kapsam satırı kalktı.
  { ad: 'packages/shared/src', kaynaklar: SHARED_SRC, taban: 40 },
  // Y4-9c (2026-11-29): accept-invite programı silindi, 40 → 39 (ölçülen değer).
  // Y4-10 (2026-11-30): üyelik ve davet programı silindi, 39 → 38 (ölçülen değer).
  // Y5-7 (2026-12-08): hukuki sürüm kopyası silindi, 38 → 37 (ölçülen değer).
  // Y7-4 (2026-12-14): `lottery-verify` programı silindi (iki dosya), 37 → 35 (ölçülen değer).
  { ad: 'supabase/functions', kaynaklar: FONKSIYONLAR, taban: 35 },
  { ad: 'supabase/tests', kaynaklar: PGTAP, taban: 100 },
  { ad: 'supabase/seed.sql', kaynaklar: TOHUM, taban: 1 },
  { ad: 'supabase/perf', kaynaklar: OLCUM, taban: 2 },
  // Y8-7 (2026-12-21): `saas-deploy.yml` silindi, 2 → 1 (ölçülen değer); `supabase/config.toml` kapsamı kalktı.
  { ad: '.github/workflows', kaynaklar: IS_AKISLARI, taban: 1 },
];

// ---- Sözcük kümesi ----------------------------------------------------------------------------
// Tek düzenli ifade, büyük / küçük harf duyarsız. `\bsubscriptions?\b` yalın `subscription` sözcüğünü
// de yakalar (supabase-js `onAuthStateChange` dönüşündeki nesne IZIN_LISTESI'ndedir).
const SOZCUK_KUMESI = new RegExp(
  [
    'abonelik',
    '\\bsubscriptions?\\b',
    'subscription_request',
    'billing_period',
    'BillingPeriod',
    'fetchOrgFeatures',
    'effective_feature',
    'current_period',
    'ai_daily_limit',
    'feature_override',
    'trialing',
    'ozellik_yok',
    'personel_limiti',
    'plan_code',
    'trial-emails',
    'trial_notification',
    '30 gün(lük)? deneme',
    'deneme süresi',
    'cocuk_limiti',
    'ücretsiz deneme',
  ].join('|'),
  'i',
);

// ---- İzin listesi -----------------------------------------------------------------------------
interface Izin {
  yol: string;
  gerekce: string;
}

const IZIN_LISTESI: readonly Izin[] = [
  {
    yol: 'apps/web/src/hooks/use-session.tsx',
    gerekce: 'supabase-js onAuthStateChange dönüşündeki `subscription` nesnesi (kütüphane API\'si)',
  },
  {
    yol: 'apps/web/tests/hooks/use-session.test.tsx',
    gerekce: 'aynı kütüphane nesnesinin taklidi',
  },
  {
    yol: 'apps/web/tests/hooks/use-session-signout.test.tsx',
    gerekce: 'aynı kütüphane nesnesinin taklidi',
  },
  {
    yol: 'apps/web/src/features/legal/metinler.ts',
    gerekce: 'hukuki metin gövdesi; Y10\'da yeniden yazılır, değişikliği kullanıcı onayı ister (K-YW-53)',
  },
  {
    yol: 'packages/shared/src/finance.ts',
    gerekce: 'okulun kendi gider kalemi etiketi (Tanıtım / Danışmanlık / Abonelik) — ürün aboneliği değil',
  },
  {
    yol: 'apps/web/tests/shared/finance.test.ts',
    gerekce: 'aynı gider kalemi etiketinin sınanması',
  },
  {
    yol: 'apps/web/tests/shared/audit-actions.test.ts',
    gerekce: 'Y2-4 tarihçe sabiti: düşen üretici anahtarları',
  },
];

const IZINLI_YOLLAR: ReadonlySet<string> = new Set(IZIN_LISTESI.map((i) => i.yol));
const KENDI_YOLU = 'apps/web/tests/abonelik-kalinti-bekcisi.test.ts';
const KENDI_HARIC: ReadonlySet<string> = new Set([KENDI_YOLU]);

// ---- Ortak yardımcıya bağlama -----------------------------------------------------------------
// Taşınan işlevler `desen` / `baslik` parametresi alır; bu sarmalayıcılar Y2 sözcük kümesini ve
// başlığını sabitler, böylece aşağıdaki `describe` bloğu taşımadan önceki hâliyle aynı kalır.
const eslesenSatirlar = (yol: string, icerik: string): Ihlal[] => ortakEslesenSatirlar(yol, icerik, SOZCUK_KUMESI);
const ihlalBul = (k: Record<string, string>, izinli: ReadonlySet<string>, haric: ReadonlySet<string>): Ihlal[] =>
  ortakIhlalBul(k, SOZCUK_KUMESI, izinli, haric);
const ihlalMesaji = (ihlaller: readonly Ihlal[]): string => ortakIhlalMesaji('Abonelik kalıntısı', ihlaller);

/** Tüm kapsamlar, anahtarları depo-göreli yola çevrilmiş tek harita. */
const TUM_ICERIK: Record<string, string> = {};
for (const kapsam of KAPSAMLAR) {
  for (const [anahtar, icerik] of Object.entries(kapsam.kaynaklar)) {
    TUM_ICERIK[yolNormalle(anahtar)] = icerik;
  }
}

describe('abonelik kalıntı bekçisi (Y2-5a)', () => {
  it('kapsam özdenetimi: her glob gerçekten dosya buluyor', () => {
    // Boş glob sonucu "temiz" değil "kör" demektir (yol kayması bu iddiayla yakalanır).
    for (const kapsam of KAPSAMLAR) {
      const sayi = Object.keys(kapsam.kaynaklar).length;
      expect(sayi, `${kapsam.ad}: ${sayi} dosya, taban ${kapsam.taban}`).toBeGreaterThanOrEqual(kapsam.taban);
    }
  });

  it('kapsam özdenetimi: gerçek glob anahtarları depo-göreli yola normalleşiyor', () => {
    const anahtarlar = new Set(Object.keys(TUM_ICERIK));
    expect(anahtarlar.has('apps/web/src/hooks/use-session.tsx')).toBe(true);
    expect(anahtarlar.has('apps/web/tests/kalinti-tarama.ts')).toBe(true);
    expect(anahtarlar.has('packages/shared/src/finance.ts')).toBe(true);
    expect(anahtarlar.has('supabase/seed.sql')).toBe(true);
    // Y8-7 (2026-12-21): `supabase/config.toml` anahtar beklentisi kalktı (dosya silindi).
    expect(anahtarlar.has('.github/workflows/saas-ci.yml')).toBe(true);
    expect([...anahtarlar].filter((y) => y.startsWith('/') || y.startsWith('../'))).toEqual([]);
  });

  it('öz-test: yol normalleştirme', () => {
    expect(yolNormalle('/src/hooks/use-session.tsx')).toBe('apps/web/src/hooks/use-session.tsx');
    expect(yolNormalle('/tests/ornek.test.ts')).toBe('apps/web/tests/ornek.test.ts');
    expect(yolNormalle('../../../packages/shared/src/finance.ts')).toBe('packages/shared/src/finance.ts');
    expect(yolNormalle('../../../supabase/seed.sql')).toBe('supabase/seed.sql');
    // Y8-7 (2026-12-21): `supabase/config.toml` örneği kalktı (dosya ve kapsamı silindi).
    expect(yolNormalle('../../../.github/workflows/saas-ci.yml')).toBe('.github/workflows/saas-ci.yml');
  });

  it('öz-test: kod satırındaki sözcük yakalanır; // /* */ -- # yorumlarındaki yakalanmaz', () => {
    const sahte: Record<string, string> = {
      '/src/kod.ts': "export const a = 'ozellik_yok';\nexport const b = 1;\n",
      '/src/satir-yorumu.ts': '// abonelik\nexport const b = 1; // trialing\n',
      '/src/blok-yorumu.tsx':
        '/* abonelik\n   subscription_request */\nexport const b = 1;\nexport const x = <p>{/* plan_code */}</p>;\n',
      '/src/blok-sonrasi.ts': "/* gecmis */ export const c = 'plan_code';\n",
      '/src/sablon.ts': 'export const t = `ilk // satir\n${1} /* ikinci */ feature_override`;\n',
      '../../../supabase/tests/database/a.sql': "-- abonelik\nselect 1; /* feature_override */\nselect 'plan_code';\n",
      '../../../supabase/tests/database/b.sql': "select '--abonelik';\nselect 'it''s billing_period';\n/* a /* iç */ abonelik */\nselect 2;\n",
      '../../../.github/workflows/a.yml': '# abonelik\nrun: echo ok # trialing\nname: bu ekibin işi # cocuk_limiti\n',
      '../../../.github/workflows/b.yml': 'run: echo "a # abonelik"\n',
      // Y8-7 (2026-12-21): `supabase/config.toml` yorum örneği kalktı (dosya ve kapsamı silindi).
    };
    const bulunan = ihlalBul(sahte, new Set(), new Set()).map((x) => ({ dosya: x.dosya, satir: x.satir }));
    expect(bulunan).toEqual([
      { dosya: '.github/workflows/b.yml', satir: 1 },
      { dosya: 'apps/web/src/blok-sonrasi.ts', satir: 1 },
      { dosya: 'apps/web/src/kod.ts', satir: 1 },
      { dosya: 'apps/web/src/sablon.ts', satir: 2 },
      { dosya: 'supabase/tests/database/a.sql', satir: 3 },
      { dosya: 'supabase/tests/database/b.sql', satir: 1 },
      { dosya: 'supabase/tests/database/b.sql', satir: 2 },
    ]);
  });

  it('öz-test: dize içindeki https:// ve glob deseni sonrasındaki kod satırı yine yakalanır', () => {
    const sahte: Record<string, string> = {
      '/src/url.ts': "export const u = 'https://ornek.test/abonelik';\n",
      '/src/glob.ts': "export const g = '/x/*.tsx';\nexport const a = 'ozellik_yok';\n",
      '/src/jsx.tsx': 'export const j = <a href="https://ornek.test/abonelik">bag</a>;\n',
      '/src/regex.ts':
        "export const kalip = /[\"'`]/g;\nexport const a = 'ozellik_yok';\nexport const b = 4 / 2; // trialing\n",
      '/src/bolme.ts': "export const o = (6 / 3) / 1; export const a = 'plan_code';\n",
    };
    const bulunan = ihlalBul(sahte, new Set(), new Set()).map((x) => ({ dosya: x.dosya, satir: x.satir }));
    expect(bulunan).toEqual([
      { dosya: 'apps/web/src/bolme.ts', satir: 1 },
      { dosya: 'apps/web/src/glob.ts', satir: 2 },
      { dosya: 'apps/web/src/jsx.tsx', satir: 1 },
      { dosya: 'apps/web/src/regex.ts', satir: 2 },
      { dosya: 'apps/web/src/url.ts', satir: 1 },
    ]);
  });

  it('öz-test: Türkçe büyük İ (ABONELİK, DENEME SÜRESİ) kod satırında yakalanır, yorumda yakalanmaz; ASCII büyük I yazımı yakalanmaya devam eder', () => {
    const sahte: Record<string, string> = {
      '/src/buyuk-i.ts': "export const a = 'ABONELİK';\nexport const b = 'DENEME SÜRESİ';\n// ABONELİK\n",
      '/src/ascii-i.ts': "export const c = 'ABONELIK';\nexport const d = 'TRIALING';\n",
    };
    const bulunan = ihlalBul(sahte, new Set(), new Set()).map((x) => ({ dosya: x.dosya, satir: x.satir }));
    expect(bulunan).toEqual([
      { dosya: 'apps/web/src/ascii-i.ts', satir: 1 },
      { dosya: 'apps/web/src/ascii-i.ts', satir: 2 },
      { dosya: 'apps/web/src/buyuk-i.ts', satir: 1 },
      { dosya: 'apps/web/src/buyuk-i.ts', satir: 2 },
    ]);
  });

  it('öz-test: izin dosya YOLUNA bağlıdır; izinli dosyanın adını anan başka dosya yakalanır', () => {
    const izinliYol = 'apps/web/src/hooks/use-session.tsx';
    const sahte: Record<string, string> = {
      '/src/hooks/use-session.tsx': 'const { subscription } = veri;\n',
      '/src/baska.ts': `export const dosya = '${izinliYol}';\nexport const a = 'ozellik_yok';\n`,
      '/src/ucuncu.ts': `// ${izinliYol} izinlidir\nexport const a = 'plan_code';\n`,
    };
    const izinli = new Set([izinliYol]);
    const bulunan = ihlalBul(sahte, izinli, new Set()).map((x) => x.dosya);
    expect(bulunan).toEqual(['apps/web/src/baska.ts', 'apps/web/src/ucuncu.ts']);
    // İzin kaldırılınca izinli dosyanın kendisi de yakalanır; hariç tutulan dosya hiç yakalanmaz.
    expect(ihlalBul(sahte, new Set(), new Set()).map((x) => x.dosya)).toContain(izinliYol);
    expect(ihlalBul(sahte, new Set(), new Set([izinliYol])).map((x) => x.dosya)).not.toContain(izinliYol);
  });

  it('öz-test: bekçi kendi dosyasını açıkça dışlar, aynı içerik başka adla yakalanır', () => {
    // Vite, import.meta.glob sonucundan çağıran modülü zaten çıkarır; açık dışlama o davranışa
    // yaslanmadan aynı sonucu garanti eder (bu dosyanın kendi sözcük kümesi kalıntı sayılmaz).
    const icerik = "export const a = 'plan_code';\n";
    const kendi = { '/tests/abonelik-kalinti-bekcisi.test.ts': icerik };
    expect(ihlalBul(kendi, new Set(), KENDI_HARIC)).toEqual([]);
    expect(ihlalBul(kendi, new Set(), new Set())).toHaveLength(1);
    expect(ihlalBul({ '/tests/baska-bekci.test.ts': icerik }, new Set(), KENDI_HARIC)).toHaveLength(1);
  });

  it('izin listesi: tam 7 girdi, benzersiz yol, gerekçeli', () => {
    expect(IZIN_LISTESI).toHaveLength(7);
    expect(IZINLI_YOLLAR.size).toBe(7);
    for (const izin of IZIN_LISTESI) expect(izin.gerekce.trim().length, izin.yol).toBeGreaterThan(10);
  });

  it.each(IZIN_LISTESI.map((i) => i.yol))(
    'izin girdisi %s: dosya var ve en az 1 yorum-dışı eşleşme taşıyor (bayat izin kırmızıdır)',
    (yol) => {
      const icerik = TUM_ICERIK[yol];
      expect(icerik, `${yol}: dosya kapsamda bulunamadı`).toBeDefined();
      expect(eslesenSatirlar(yol, icerik).length, `${yol}: izinli ama eşleşme yok`).toBeGreaterThanOrEqual(1);
    },
  );

  it('kalıntı: izin dışı yorum-dışı eşleşme yok', () => {
    const ihlaller = ihlalBul(TUM_ICERIK, IZINLI_YOLLAR, KENDI_HARIC);
    expect(ihlaller.length, ihlalMesaji(ihlaller)).toBe(0);
  });
});

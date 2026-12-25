// apps/web/tests/bulut-bekcisi.test.ts — Y7-8 bulut bekçisi (kart A3; K-Y7-32 (a)).
//
// İLK ADIM tek bilgisayarda, ağa çıkmadan çalışır: web yayını (Netlify), hata gönderimi (Sentry), kısa mesaj
// sağlayıcısı, Firebase, insan doğrulaması (Turnstile), dış hesapla giriş, bulut veritabanı adresi, HTTPS yayın
// başlıkları, derleme ortam değişkenleri ve anlık ileti (realtime) kanalları söküldü. Bu bekçi bunların geri
// sızmasını tek yerde, kalıcı denetler. Üç dar bekçinin (Firebase izi, hata gönderimi ve kısa mesaj izi, HTTPS
// bekçisi) desenleri ve öz-test örnekleri buraya taşındı; HSTS / içerik güvenliği başlık iddiaları taşınmadı:
// ölçtükleri yayın dosyası yoktur ve yokluğunu aşağıdaki dosya yokluğu iddiası ölçer. Masaüstünün içerik güvenliği
// kuralını `apps/desktop/tests/kural-icerik-guvenligi.test.ts` ölçer.
//
// Üç kural:
//   1. DESENLER: KAPSAMLAR'daki kaynakların YORUM DIŞI satırlarında desenlerden birine uyan satır kalmaz
//      (büyük / küçük harf duyarsız). Yorumlar muaftır (tarihçe anlatımı serbest); dize, test başlığı ve değişken
//      adı yorum DEĞİLDİR ve taranır. Tek muafiyet IZIN_LISTESI'dir: dosya yolu + gerekçe; her girdi en az bir
//      gerçek eşleşme taşır (bayat izin kırmızıdır). Giriş rotası burada aranmaz: tarayici-kipi-kalinti-bekcisi
//      ölçer.
//   2. Dış adres: ürün kodunda (URUN_KAPSAMI) yorum dışı her `http(s)://` ve `ws(s)://` adresinin sunucu adı
//      IZINLI_SUNUCULAR'da TAM eşleşir ve şeması o sunucu için izinlidir. Sunucu adı değişkenden kurulan adres
//      (`https://${…}`) ihlaldir; tek istisna `apps/desktop/src` içindeki `http://${HOST}`dir ve bekçi `HOST`
//      sabitinin değerini de ölçer. Ardından sunucu karakteri gelmeyen şema (`http://*/*` engelleme kalıbı, bir
//      metinde tek başına `http://`) adres değildir; `*.alan` biçimindeki joker sunucu adı ise adrestir. İki HTML
//      dosyasında mutlak adres şeması yalnız `https://` olabilir (HTTPS bekçisinden taşınan iddia).
//   3. Dosya yokluğu: yayın dosyaları ve web betikleri klasörü yoktur.
//
// `supabase/migrations` ve `apps/desktop/taklit` BİLEREK taranmaz: geçmiş migration'lar değişmez, realtime yer
// tutucusu (kart A1) taklitte yaşar. Tarama kalıbı öbür kalıntı bekçileriyle aynıdır: kapsam satır-içi seçenekli
// glob çağrılarıyla ham metin olarak okunur; yorum ayıklama ve satır eşleme ortak yardımcıdadır
// (`kalinti-tarama.ts`). Yalnız dosya yokluğu `node:fs` `existsSync` ile ölçülür (`tests/node-globals.d.ts`
// bildirir): olmayan dosya glob ile sorulamaz.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import {
  yolNormalle,
  yorumAyikla,
  eslesenSatirlar as ortakEslesenSatirlar,
  ihlalBul as ortakIhlalBul,
  ihlalMesaji,
  type Ihlal,
} from './kalinti-tarama';

// ---- Kapsam -----------------------------------------------------------------------------------
// Desen kökleri: '/...' = apps/web kökü; '../../../...' = bu dosyadan repo kökü. vite:import-glob
// seçenekleri satır-içi obje literal İSTER (sabite alınamaz); bu yüzden her kapsam ayrı glob çağrısıdır.
// `supabase/functions` içindeki ortam dosyası glob'a girmez (uzantı listesi dar tutulur). `json` uzantıları
// silinen Firebase ve HTTPS bekçilerinin kapsamından taşındı.
const WEB_SRC = import.meta.glob('/src/**/*.{ts,tsx,css,json}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const WEB_TESTS = import.meta.glob('/tests/**/*.{ts,tsx}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const WEB_HTML = import.meta.glob(['/index.html', '/acilis.html'], {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const WEB_PUBLIC_JS = import.meta.glob('/public/*.js', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const WEB_YAPILANDIRMA = import.meta.glob(['/package.json', '/vite.config.ts', '/eslint.config.js'], {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const SHARED_SRC = import.meta.glob('../../../packages/shared/src/**/*.{ts,tsx}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const FONKSIYONLAR = import.meta.glob('../../../supabase/functions/**/*.{ts,json,toml}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
// Y8-7 (2026-12-21): `supabase/config.toml` silindi (Supabase komut satırı aracı projeden çıktı); glob'u kalktı.
const IS_AKISLARI = import.meta.glob('../../../.github/workflows/*.yml', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const MASAUSTU = import.meta.glob('../../../apps/desktop/{src,arac,tests}/**/*.{ts,cts,json}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const MASAUSTU_YAPILANDIRMA = import.meta.glob(
  ['../../../apps/desktop/package.json', '../../../apps/desktop/electron-builder.yml'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

// Vite, `../../../apps/desktop/…` glob anahtarını `../../desktop/…` olarak kısaltır; ortak yardımcının yol
// normalleştirmesi bu biçimi tanımaz, bu yüzden masaüstü anahtarı burada depo-göreli yola çevrilir.
const MASAUSTU_ONEKI = '../../desktop/';
const depoYolu = (anahtar: string): string =>
  anahtar.startsWith(MASAUSTU_ONEKI) ? `apps/desktop/${anahtar.slice(MASAUSTU_ONEKI.length)}` : yolNormalle(anahtar);

const normalle = (kaynaklar: Record<string, string>): Record<string, string> => {
  const sonuc: Record<string, string> = {};
  for (const [anahtar, icerik] of Object.entries(kaynaklar)) sonuc[depoYolu(anahtar)] = icerik;
  return sonuc;
};

interface Kapsam {
  ad: string;
  kaynaklar: Record<string, string>;
  /** Boş / daralmış glob "temiz" değil "kör" demektir: dosya sayısı bu tabanın altına inemez. */
  taban: number;
}

// Tabanlar Y7-8'de ölçülen değerdir (2026-12-16); dosya silen koşu tabanı ölçülen değere indirir, gerekçe yazar.
const KAPSAMLAR: readonly Kapsam[] = [
  { ad: 'apps/web/src', kaynaklar: normalle(WEB_SRC), taban: 562 },
  { ad: 'apps/web/tests', kaynaklar: normalle(WEB_TESTS), taban: 396 },
  { ad: 'apps/web/{index,acilis}.html', kaynaklar: normalle(WEB_HTML), taban: 2 },
  { ad: 'apps/web/public/*.js', kaynaklar: normalle(WEB_PUBLIC_JS), taban: 1 },
  { ad: 'apps/web/{package.json,vite.config.ts,eslint.config.js}', kaynaklar: normalle(WEB_YAPILANDIRMA), taban: 3 },
  { ad: 'packages/shared/src', kaynaklar: normalle(SHARED_SRC), taban: 54 },
  { ad: 'supabase/functions', kaynaklar: normalle(FONKSIYONLAR), taban: 35 },
  // Y8-7 (2026-12-21): `supabase/config.toml` kapsamı kalktı; `saas-deploy.yml` silindi, 2 → 1 (ölçülen değer).
  { ad: '.github/workflows', kaynaklar: normalle(IS_AKISLARI), taban: 1 },
  { ad: 'apps/desktop/{src,arac,tests}', kaynaklar: normalle(MASAUSTU), taban: 203 },
  { ad: 'apps/desktop/{package.json,electron-builder.yml}', kaynaklar: normalle(MASAUSTU_YAPILANDIRMA), taban: 2 },
];

/** Tüm kapsamlar, anahtarları depo-göreli yola çevrilmiş tek harita. */
const TUM_ICERIK: Record<string, string> = {};
for (const kapsam of KAPSAMLAR) Object.assign(TUM_ICERIK, kapsam.kaynaklar);

// ---- Kural 1: desenler ------------------------------------------------------------------------
// Her girdi bir düzenli ifade parçası ve onun yakalaması gereken gerçekçi bir kod örneğidir. Parçalar `|` ile
// tek ifadede birleşir, büyük / küçük harf duyarsız; `g` bayrağı YOK (ortak yardımcının sözleşmesi).
// İnsan doğrulaması ve dış hesapla giriş girdileri dizeyi iki parçadan BİRLEŞTİREREK kurar: platform-kimlik
// kalıntı bekçisi `apps/web/tests`i de tarar ve bu üç sözcüğü kendi desenleri arasında taşır; kaynak satırında
// sözcük bütün geçseydi bu dosya onun izin listesine girmek zorunda kalırdı.
const DESENLER: readonly { kaynak: string; ornek: string }[] = [
  // Web yayını
  { kaynak: 'netlify', ornek: "const kok = 'https://ilkadimportal.netlify.app';" },
  // Hata gönderimi
  { kaynak: '@sentry/', ornek: "import * as Sentry from '@sentry/react';" },
  { kaynak: 'sentry\\.io', ornek: "const sunucu = 'o1.ingest.sentry.io';" },
  { kaynak: 'SENTRY_', ornek: 'const dsn = env.SENTRY_DSN;' },
  { kaynak: 'sentryVitePlugin', ornek: 'plugins: [sentryVitePlugin({ org })],' },
  { kaynak: 'initSentry', ornek: 'initSentry();' },
  { kaynak: '_shared/sentry', ornek: "import { hataBildir } from '../_shared/sentry.ts';" },
  { kaynak: '\\breportError\\(', ornek: 'await reportError(error, { function: "x" });' },
  // Kısa mesaj sağlayıcısı
  { kaynak: 'netgsm', ornek: 'const BASE = process.env.NETGSM_URL;' },
  { kaynak: 'send-sms', ornek: "action: 'send-sms'," },
  // Firebase
  { kaynak: 'firebase', ornek: "import { initializeApp } from 'firebase/app'" },
  { kaynak: 'firestore', ornek: 'const db = getFirestore(app)' },
  // İnsan doğrulaması
  { kaynak: 'turn' + 'stile', ornek: '<Turn' + 'stile siteKey={anahtar} onSuccess={setJeton} />' },
  { kaynak: 'captcha' + 'Token', ornek: 'options: { captcha' + 'Token: jeton }' },
  { kaynak: 'challenges\\.cloudflare', ornek: "script-src 'self' https://challenges.cloudflare.com" },
  // Dış hesapla giriş
  { kaynak: 'signInWithOAuth', ornek: "await supabase.auth.signInWithOAuth({ provider: 'google' });" },
  { kaynak: 'GOOGLE_' + 'GIRIS', ornek: 'const acik = ortam.VITE_GOOGLE_' + "GIRIS === 'true';" },
  { kaynak: 'google ile giriş', ornek: "dugme: 'Google ile giriş yap'," },
  // Bulut veritabanı adresi
  { kaynak: 'supabase\\.co\\b', ornek: "const url = 'https://abcd.supabase.co';" },
  // HTTPS yayın başlıkları
  { kaynak: 'Strict-Transport-Security', ornek: "basliklar.set('Strict-Transport-Security', 'max-age=31536000');" },
  { kaynak: '\\bHSTS\\b', ornek: 'const hsts = sureyiOku();' },
  // Derleme ortam değişkenleri
  { kaynak: '\\bVITE_', ornek: 'const url = import.meta.env.VITE_SUPABASE_URL;' },
  // Anlık ileti (realtime) kanalları
  { kaynak: '\\.channel\\(', ornek: "const kanal = supabase.channel('okul');" },
  { kaynak: 'removeChannel', ornek: 'supabase.removeChannel(kanal);' },
  { kaynak: 'postgres_changes', ornek: "kanal.on('postgres_changes', { event: '*' }, yenile);" },
];

const SOZCUK_KUMESI = new RegExp(DESENLER.map((d) => d.kaynak).join('|'), 'i');

// Silinen üç dar bekçinin öz-test ihlal örnekleri (K-Y7-32 (a): hepsi taşındı). Desen kümesi her birini
// yakalar; `yorum` işaretli örnek bir yorum satırıdır ve yeni bekçide muaftır (kararın tek farkı).
const ESKI_IHLAL_ORNEKLERI: readonly { ornek: string; bekci: string; yorum?: true }[] = [
  { ornek: "import { initializeApp } from 'firebase/app'", bekci: 'firebase-guard' },
  { ornek: 'const db = getFirestore(app)', bekci: 'firebase-guard' },
  { ornek: '"firebase-admin": "^12.0.0"', bekci: 'firebase-guard' },
  { ornek: 'VITE_FIREBASE_API_KEY=abc', bekci: 'firebase-guard' },
  { ornek: '// Firestore kalıntısı', bekci: 'firebase-guard', yorum: true },
  { ornek: "import * as Sentry from '@sentry/react';", bekci: 'sentry-import-bekcisi' },
  { ornek: "const sunucu = 'o1.ingest.sentry.io';", bekci: 'sentry-import-bekcisi' },
  { ornek: 'const dsn = env.SENTRY_DSN;', bekci: 'sentry-import-bekcisi' },
  { ornek: 'plugins: [sentryVitePlugin({ org })],', bekci: 'sentry-import-bekcisi' },
  { ornek: 'initSentry();', bekci: 'sentry-import-bekcisi' },
  { ornek: 'await reportError(error, { function: "x" });', bekci: 'sentry-import-bekcisi' },
  { ornek: "import { reportError } from '../_shared/sentry.ts';", bekci: 'sentry-import-bekcisi' },
  { ornek: 'const BASE = process.env.NETGSM_URL;', bekci: 'sentry-import-bekcisi' },
  { ornek: "action: 'send-sms',", bekci: 'sentry-import-bekcisi' },
];

// Yaşayan kodun taşıyabileceği ve desenlere TAKILMAMASI gereken komşular: biri yakalanırsa desen daraltılır.
const YASAYAN_ADLAR: readonly string[] = [
  'const girisEntry = rotalar.find(ilkGiris);',
  'canAccessEntry(kayit)',
  "select('invite_token')",
  "const yedek = 'https://drand.cloudflare.com';",
  'mapReportError(error)',
  "hataGunlugeYaz({ function: 'manage-media' }, hata);",
  "await supabase.functions.invoke('manage-attendance-alerts', { body: { action: 'generate-letter' } });",
  "const hedef = 'tanilama-paketi';",
  'fireball spell',
  'supabase.rpc(...)',
  'import.meta.env.DEV',
  "const belge = 'https://supabase.com/docs';",
];

// ---- İzin listesi -----------------------------------------------------------------------------
interface Izin {
  yol: string;
  gerekce: string;
}

const IZIN_LISTESI: readonly Izin[] = [
  {
    yol: 'apps/web/src/features/legal/metinler.ts',
    gerekce: 'hukuki metin gövdesi; Y10\'da yeniden yazılır, değişikliği kullanıcı onayı ister (K-YW-53)',
  },
  // Y8-7 (2026-12-21): `supabase/config.toml` ve `saas-deploy.yml` silindi; iki izin girdisi kalktı.
  {
    yol: 'apps/web/tests/platform-kimlik-kalinti-bekcisi.test.ts',
    gerekce: 'öbür kalıntı bekçisinin kendi desen örnekleri',
  },
  {
    yol: 'apps/web/tests/tarayici-kipi-kalinti-bekcisi.test.ts',
    gerekce: 'öbür kalıntı bekçisinin kendi desen örnekleri',
  },
];

const IZINLI_YOLLAR: ReadonlySet<string> = new Set(IZIN_LISTESI.map((i) => i.yol));
const KENDI_YOLU = 'apps/web/tests/bulut-bekcisi.test.ts';
const KENDI_HARIC: ReadonlySet<string> = new Set([KENDI_YOLU]);

const eslesenSatirlar = (yol: string, icerik: string): Ihlal[] => ortakEslesenSatirlar(yol, icerik, SOZCUK_KUMESI);
const ihlalBul = (k: Record<string, string>, izinli: ReadonlySet<string>, haric: ReadonlySet<string>): Ihlal[] =>
  ortakIhlalBul(k, SOZCUK_KUMESI, izinli, haric);

// ---- Kural 2: dış adres -----------------------------------------------------------------------
interface SunucuIzni {
  semalar: ReadonlySet<string>;
  /** Doluysa adres bu tam öneklerden biriyle başlamalıdır (XML ad alanı adları). */
  onekler?: readonly string[];
}

const IZINLI_SUNUCULAR: ReadonlyMap<string, SunucuIzni> = new Map([
  // Kura rastgeleliği (drand); yalnız HTTPS.
  ['api.drand.sh', { semalar: new Set(['https']) }],
  ['drand.cloudflare.com', { semalar: new Set(['https']) }],
  // Güncelleme denetimi (Y8-5 kartı L4; Y9-1b, K-Y9-24): kaynak deponun sürümler sayfasının adresleri; yalnız HTTPS.
  ['github.com', { semalar: new Set(['https']) }],
  // Yerel ağ geçidi ve PostgREST; yalnız HTTP.
  ['127.0.0.1', { semalar: new Set(['http']) }],
  // SVG ve XLink ad alanı ADLARI (ağ adresi değil; tarayıcı istemez, `https` yazılırsa SVG bozulur).
  ['www.w3.org', { semalar: new Set(['http']), onekler: ['http://www.w3.org/2000/svg', 'http://www.w3.org/1999/xlink'] }],
]);

/** Ürün kodu kapsamı: dış adres kuralı yalnız burada uygulanır. */
const urunKoduMu = (yol: string): boolean =>
  yol.startsWith('apps/web/src/') ||
  yol === 'apps/web/index.html' ||
  yol === 'apps/web/acilis.html' ||
  /^apps\/web\/public\/[^/]+\.js$/.test(yol) ||
  yol.startsWith('packages/shared/src/') ||
  yol.startsWith('supabase/functions/') ||
  yol.startsWith('apps/desktop/src/');

const HOST_ISTISNASI = '${HOST}';
const MASAUSTU_SRC_ONEKI = 'apps/desktop/src/';

// Şema + sunucu: `${…}` değişken sunucu, `*.alan` joker sunucu, köşeli parantezli IPv6 ya da ad / IPv4.
// Sunucu grubu boşsa (`http://*/*`, tek başına `http://`) eşleşme adres değildir.
const ADRES = /\b(https?|wss?):\/\/(\$\{[^}\n]*\}|\*\.[a-z0-9.-]+|\[[^\]\n]*\]|[a-z0-9][a-z0-9.-]*)?/gi;

interface AdresSonucu {
  ihlaller: string[];
  /** `apps/desktop/src` içindeki `http://${HOST}` kullanımı (istisna; bayat istisna sayılır). */
  hostIstisnasi: number;
}

/** Yorum dışı metindeki izin dışı adresler. */
function disAdresler(yol: string, icerik: string): AdresSonucu {
  const metin = yorumAyikla(yol, icerik);
  const sonuc: AdresSonucu = { ihlaller: [], hostIstisnasi: 0 };
  for (const m of metin.matchAll(ADRES)) {
    const sunucu = m[2];
    if (sunucu === undefined) continue;
    const sema = m[1].toLowerCase();
    if (sunucu.startsWith('${')) {
      if (yol.startsWith(MASAUSTU_SRC_ONEKI) && sema === 'http' && sunucu === HOST_ISTISNASI) {
        sonuc.hostIstisnasi++;
      } else {
        sonuc.ihlaller.push(m[0]);
      }
      continue;
    }
    const izin = IZINLI_SUNUCULAR.get(sunucu.toLowerCase());
    const uygun =
      izin !== undefined &&
      izin.semalar.has(sema) &&
      (izin.onekler === undefined || izin.onekler.some((onek) => metin.startsWith(onek, m.index)));
    if (!uygun) sonuc.ihlaller.push(m[0]);
  }
  return sonuc;
}

// HTML: `<şema>://` ile başlayan HER mutlak adres `https://` olmalı (HTTPS bekçisinden taşındı; ham metin).
function httpsDisiAdresler(kaynak: string): string[] {
  return [...kaynak.matchAll(/\b[a-z][a-z0-9+.-]*:\/\//gi)]
    .map((m) => m[0])
    .filter((adres) => adres.toLowerCase() !== 'https://');
}

// ---- Kural 3: dosya yokluğu -------------------------------------------------------------------
const WEB_KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OLMAYACAKLAR: readonly string[] = ['netlify.toml', 'public/_headers', 'public/_redirects', 'scripts'];

describe('bulut bekçisi (Y7-8)', () => {
  it('kapsam özdenetimi: her glob gerçekten dosya buluyor', () => {
    for (const kapsam of KAPSAMLAR) {
      const sayi = Object.keys(kapsam.kaynaklar).length;
      expect(sayi, `${kapsam.ad}: ${sayi} dosya, taban ${kapsam.taban}`).toBeGreaterThanOrEqual(kapsam.taban);
    }
    // Yol normalleştirmesi kör değil: adı geçen tek dosyalar depo-göreli anahtarla bulunur.
    for (const yol of [
      'apps/web/index.html',
      'apps/web/acilis.html',
      'apps/web/public/theme-init.js',
      'apps/web/package.json',
      'apps/web/vite.config.ts',
      'apps/web/eslint.config.js',
      // Y8-7 (2026-12-21): `supabase/config.toml` beklentisi kalktı (dosya silindi).
      'supabase/functions/_shared/cors.ts',
      'apps/desktop/src/cekirdek/surec/ortak.ts',
      'apps/desktop/package.json',
      'apps/desktop/electron-builder.yml',
    ]) {
      expect(TUM_ICERIK[yol], yol).toBeDefined();
    }
    for (const onek of ['apps/desktop/src/', 'apps/desktop/arac/', 'apps/desktop/tests/']) {
      expect(Object.keys(TUM_ICERIK).some((y) => y.startsWith(onek)), onek).toBe(true);
    }
    // Ürün kodu kapsamı boş değil.
    expect(Object.keys(TUM_ICERIK).filter(urunKoduMu).length).toBeGreaterThan(600);
  });

  it('öz-test: her desen kendi örneğini yakalar', () => {
    expect(DESENLER).toHaveLength(25);
    for (const { kaynak, ornek } of DESENLER) {
      expect(new RegExp(kaynak, 'i').test(ornek), `${kaynak} ← ${ornek}`).toBe(true);
      expect(eslesenSatirlar('apps/web/src/ornek.tsx', `${ornek}\n`), ornek).toHaveLength(1);
    }
  });

  it('öz-test: silinen üç bekçinin ihlal örnekleri yakalanır (yorum satırı muaf)', () => {
    expect(ESKI_IHLAL_ORNEKLERI).toHaveLength(14);
    for (const { ornek, bekci, yorum } of ESKI_IHLAL_ORNEKLERI) {
      expect(SOZCUK_KUMESI.test(ornek), `${bekci} ← ${ornek}`).toBe(true);
      expect(eslesenSatirlar('apps/web/src/ornek.ts', `${ornek}\n`), ornek).toHaveLength(yorum ? 0 : 1);
    }
  });

  it('öz-test: yaşayan komşular yakalanmaz', () => {
    expect(YASAYAN_ADLAR).toHaveLength(12);
    for (const ad of YASAYAN_ADLAR) {
      expect(eslesenSatirlar('apps/web/src/yasayan.ts', `${ad}\n`), ad).toEqual([]);
    }
  });

  it('öz-test: kod satırındaki desen yakalanır; // /* */ # yorumlarındaki yakalanmaz; büyük İ / I yakalanır', () => {
    const sahte: Record<string, string> = {
      '/src/kod.ts': "export const a = 'netlify';\nexport const b = 1;\n",
      '/src/satir-yorumu.ts': '// firebase\nexport const b = 1; // initSentry\n',
      '/src/blok-yorumu.tsx': '/* firestore\n   VITE_X */\nexport const x = <p>{/* removeChannel */}</p>;\n',
      '/src/buyuk-harf.ts': "export const c = 'FİREBASE';\nexport const d = 'NETLIFY';\n",
      '../../../.github/workflows/a.yml': '# netlify\nrun: echo ok # firebase\nenv: VITE_X\n',
      '../../desktop/src/ana/a.ts': "const y = 'send-sms';\n",
    };
    const bulunan = ihlalBul(normalle(sahte), new Set(), new Set()).map((x) => ({ dosya: x.dosya, satir: x.satir }));
    expect(bulunan).toEqual([
      { dosya: '.github/workflows/a.yml', satir: 3 },
      { dosya: 'apps/desktop/src/ana/a.ts', satir: 1 },
      { dosya: 'apps/web/src/buyuk-harf.ts', satir: 1 },
      { dosya: 'apps/web/src/buyuk-harf.ts', satir: 2 },
      { dosya: 'apps/web/src/kod.ts', satir: 1 },
    ]);
  });

  it('öz-test: izin dosya YOLUNA bağlıdır; bekçi kendi dosyasını dışlar', () => {
    const izinliYol = 'apps/web/package.json';
    const sahte: Record<string, string> = {
      [izinliYol]: '"@sentry/react": "^1.0.0"\n',
      'apps/web/src/baska.ts': `export const dosya = '${izinliYol}';\nexport const a = '@sentry/react';\n`,
      [KENDI_YOLU]: "export const a = 'netlify';\n",
    };
    expect(ihlalBul(sahte, new Set([izinliYol]), KENDI_HARIC).map((x) => x.dosya)).toEqual(['apps/web/src/baska.ts']);
    expect(ihlalBul(sahte, new Set(), new Set()).map((x) => x.dosya)).toEqual([
      izinliYol,
      'apps/web/src/baska.ts',
      KENDI_YOLU,
    ]);
  });

  it('öz-test: dış adres kuralı izin dışı sunucuyu, şemayı ve değişken sunucuyu yakalar', () => {
    const ihlal = (yol: string, metin: string): string[] => disAdresler(yol, `${metin}\n`).ihlaller;
    const SRC = 'apps/web/src/ornek.ts';
    // YAKALANIR:
    expect(ihlal(SRC, 'const a = `https://${sunucu}/x`;')).toEqual(['https://${sunucu}']);
    expect(ihlal(SRC, "const a = 'http://localhost.evil.example';")).toEqual(['http://localhost.evil.example']);
    expect(ihlal(SRC, "const a = 'http://api.drand.sh/x';")).toEqual(['http://api.drand.sh']);
    expect(ihlal(SRC, "const a = 'http://evil.example/x';")).toEqual(['http://evil.example']);
    expect(ihlal(SRC, "const a = 'ws://evil.example';")).toEqual(['ws://evil.example']);
    expect(ihlal(SRC, "const a = 'http://www.w3.org/TR/CSP3/';")).toEqual(['http://www.w3.org']);
    expect(ihlal(SRC, "const a = 'https://www.w3.org/2000/svg';")).toEqual(['https://www.w3.org']);
    expect(ihlal(SRC, "const a = 'http://localhost:5173';")).toEqual(['http://localhost']);
    expect(ihlal(SRC, "const a = 'http://kong:8000';")).toEqual(['http://kong']);
    expect(ihlal(SRC, "const a = 'https://x.supabase.co';")).toEqual(['https://x.supabase.co']);
    expect(ihlal(SRC, "const a = 'wss://x.supabase.co';")).toEqual(['wss://x.supabase.co']);
    expect(ihlal(SRC, "const a = 'https://127.0.0.1:9';")).toEqual(['https://127.0.0.1']);
    expect(ihlal(SRC, "const a = 'https://drand.cloudflare.com.evil.example';")).toEqual([
      'https://drand.cloudflare.com.evil.example',
    ]);
    expect(ihlal(SRC, "const a = 'http://github.com/x';")).toEqual(['http://github.com']);
    expect(ihlal(SRC, "const a = 'https://github.com.evil.example/x';")).toEqual(['https://github.com.evil.example']);
    expect(ihlal(SRC, "const a = 'https://api.github.com/x';")).toEqual(['https://api.github.com']);
    expect(ihlal(SRC, "const a = 'https://*.ornek.example';")).toEqual(['https://*.ornek.example']);
    expect(ihlal(SRC, "const a = 'http://[::1]:3000';")).toEqual(['http://[::1]']);
    expect(ihlal(SRC, 'const a = `http://${HOST}:${port}`;')).toEqual(['http://${HOST}']);
    expect(ihlal('apps/desktop/src/a.ts', 'const a = `https://${HOST}`;')).toEqual(['https://${HOST}']);
    expect(ihlal('apps/desktop/src/a.ts', 'const a = `http://${BASKA}`;')).toEqual(['http://${BASKA}']);
    // GEÇER:
    expect(ihlal(SRC, "const a = 'http://127.0.0.1:54321';")).toEqual([]);
    expect(ihlal(SRC, 'const a = `https://api.drand.sh/v2/chains/${h}/rounds/${r}`;')).toEqual([]);
    expect(ihlal(SRC, 'const a = `https://drand.cloudflare.com/${h}/public/${r}`;')).toEqual([]);
    expect(ihlal(SRC, 'const a = `https://github.com/${sahip}/${depo}/`;')).toEqual([]);
    expect(ihlal(SRC, "const a = \"xmlns='http://www.w3.org/2000/svg'\";")).toEqual([]);
    expect(ihlal(SRC, "const a = 'http://www.w3.org/1999/xlink';")).toEqual([]);
    expect(ihlal(SRC, "const a = 'yalnız `http://` HİÇBİR ZAMAN';")).toEqual([]);
    expect(ihlal(SRC, "const ag = ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'];")).toEqual([]);
    expect(ihlal(SRC, '// https://evil.example yorumda muaf')).toEqual([]);
    const masaustu = disAdresler('apps/desktop/src/a.ts', 'const a = `http://${HOST}:${port}/x`;\n');
    expect(masaustu).toEqual({ ihlaller: [], hostIstisnasi: 1 });
    // HTML: yalnız https şeması.
    expect(httpsDisiAdresler('<a href="http://ornek.example">')).toEqual(['http://']);
    expect(httpsDisiAdresler('<a href="ftp://ornek.example">')).toEqual(['ftp://']);
    expect(httpsDisiAdresler('<a href="https://ornek.example">')).toEqual([]);
  });

  it('izin listesi: tam 3 girdi, benzersiz yol, gerekçeli', () => {
    // Y8-7 (2026-12-21): `supabase/config.toml` ve `saas-deploy.yml` silindi, iki girdi kalktı, 5 → 3.
    expect(IZIN_LISTESI).toHaveLength(3);
    expect(IZINLI_YOLLAR.size).toBe(3);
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

  it('desenler: izin dışı yorum-dışı eşleşme yok', () => {
    const ihlaller = ihlalBul(TUM_ICERIK, IZINLI_YOLLAR, KENDI_HARIC);
    expect(ihlaller.length, ihlalMesaji('Bulut kalıntısı', ihlaller)).toBe(0);
  });

  it('dış adres: ürün kodunda izin dışı adres yok; HOST istisnası yaşıyor ve değeri 127.0.0.1', () => {
    const ihlaller: string[] = [];
    let hostIstisnasi = 0;
    for (const [yol, icerik] of Object.entries(TUM_ICERIK)) {
      if (!urunKoduMu(yol)) continue;
      const sonuc = disAdresler(yol, icerik);
      ihlaller.push(...sonuc.ihlaller.map((adres) => `${yol} → ${adres}`));
      hostIstisnasi += sonuc.hostIstisnasi;
    }
    expect(ihlaller).toEqual([]);
    expect(hostIstisnasi, 'bayat istisna: http://${HOST} kullanımı kalmadı').toBeGreaterThanOrEqual(1);
    const ortak = yorumAyikla('apps/desktop/src/cekirdek/surec/ortak.ts', TUM_ICERIK['apps/desktop/src/cekirdek/surec/ortak.ts'] ?? '');
    expect(ortak).toMatch(/^export const HOST = '127\.0\.0\.1';$/m);
  });

  it('iki HTML dosyasında mutlak adres şeması yalnız https', () => {
    for (const yol of ['apps/web/index.html', 'apps/web/acilis.html']) {
      expect(httpsDisiAdresler(TUM_ICERIK[yol] ?? ''), yol).toEqual([]);
    }
  });

  it('dosya yokluğu: yayın dosyaları ve web betikleri klasörü yok', () => {
    // Çözücü kör değil: var olan dosya bulunur.
    expect(existsSync(path.resolve(WEB_KOK, 'index.html'))).toBe(true);
    for (const yol of OLMAYACAKLAR) {
      expect(existsSync(path.resolve(WEB_KOK, yol)), `apps/web/${yol} var`).toBe(false);
    }
  });
});

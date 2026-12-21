// İş akışı bekçisi (Y8-7 kartı P1, CI-1): `.github/workflows/saas-ci.yml` kartın A1 arayüzünden sapmaz. Dosya metin olarak
// okunur (YAML kütüphanesi yok) ve kurallar saf `denetle` işleviyle ölçülür: tam iki iş (`web`, `masaustu`) ve koşucu
// etiketleri; her işte süre sınırı; izin yalnız `contents: read`; yasak listesi (gizli değer ve değişken kullanımı, hatayı
// yutan adım, `pull_request_target`, kapsayıcı aracı, Supabase komut satırı aracı, derleme ortam değişkeni öneki); masaüstü
// işinin adım adları A1 sırasıyla; her `npm run <ad>` çağrısının betiği adımın klasöründeki package.json'da var; gömülü
// pgTAP adımı iki `--beklenen` bayrağını taşır ve dosya sayısı `supabase/tests` altındaki `.sql` sayısına eşittir; eylemler
// yalnız A1'deki beşi; sekme karakteri yok; `playwright.config.ts` CI'a özgü yeniden deneme ve `.only` yasağını taşır
// (K-Y8-30 (a)). Y8-7b kartı (A1, L-12 – L-15) ekler: masaüstü işinin ilk adımı `Ortam bilgisi`dir; pencere testleri
// (`npm run e2e`) iş akışında geçmez (K-Y8-31); masaüstü işinin süre sınırı tam 120 dakikadır; `Gömülü pgTAP` ve `Duman`
// adımları `if: ${{ !cancelled() }}` taşır; kökteki `.gitattributes` tek kural satırıdır (`* text=auto eol=lf`). Y8-8 kartı
// (A3, L-6): eylemler tam commit özetiyle ve yanında sürüm yorumuyla yazılır; ana sürüm etiketiyle yazım ihlaldir. İşlev
// gerçek dosyaya ve her kural için gerçek dosyadan bozularak üretilen örneğe uygulanır: bozulmuş örnek yalnız gerçek
// dosyada OLMAYAN ihlali taşıyınca geçer.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const DEPO_KOKU = path.resolve(import.meta.dirname, '..', '..', '..');
// Satır sonu LF'ye çevrilir: Windows'ta çekilen kopya CRLF taşıyabilir, kurallar satır sonundan bağımsızdır.
const lfOku = (...parcalar: string[]): string =>
  fs.readFileSync(path.join(DEPO_KOKU, ...parcalar), 'utf8').replace(/\r\n/g, '\n');
const IS_AKISI = lfOku('.github', 'workflows', 'saas-ci.yml');
const PLAYWRIGHT = lfOku('apps', 'desktop', 'playwright.config.ts');
const GIT_OZNITELIKLERI = lfOku('.gitattributes');

const sqlSay = (dizin: string): number =>
  fs.readdirSync(dizin, { withFileTypes: true }).reduce((toplam, girdi) => {
    if (girdi.isDirectory()) return toplam + sqlSay(path.join(dizin, girdi.name));
    return toplam + (girdi.name.endsWith('.sql') ? 1 : 0);
  }, 0);
const PGTAP_DOSYA = sqlSay(path.join(DEPO_KOKU, 'supabase', 'tests'));

const betikler = (dizin: string): ReadonlySet<string> | undefined => {
  const dosya = path.join(DEPO_KOKU, dizin, 'package.json');
  if (!fs.existsSync(dosya)) return undefined;
  const paket = JSON.parse(fs.readFileSync(dosya, 'utf8')) as { scripts?: Record<string, string> };
  return new Set(Object.keys(paket.scripts ?? {}));
};

// ---- A1 ---------------------------------------------------------------------------------------
const ISLER: Readonly<Record<string, string>> = { web: 'ubuntu-latest', masaustu: 'windows-2025' };
const MASAUSTU_ADIM_SAYISI = 13;
const MASAUSTU_SURE_DAKIKA = 120;
const MASAUSTU_ADLARI = [
  'Ortam bilgisi',
  'Saat dilimi ve ekran',
  'Arayüz derlemesi',
  'Masaüstü bağımlılıkları',
  'İkili önbelleği',
  'İkililer',
  'Tür denetimi',
  'Lint',
  'Birim testleri',
  'Gömülü pgTAP',
  'Duman',
];
// Önceki adım düşse de koşan kapılar (Y8-7b kartı L-13); iptal edilen koşuda koşmazlar.
const KOSULSUZ_KAPILAR = ['Gömülü pgTAP', 'Duman'];
const KOSUL_SATIRI = '        if: ${{ !cancelled() }}';
const GIT_OZNITELIK_KURALI = '* text=auto eol=lf';
// Y8-8 kartı A3: tam commit özeti + sürüm yorumu (ölçüm 2026-12-21).
const EYLEMLER = new Set([
  'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
  'actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0',
  'denoland/setup-deno@22d081ff2d3a40755e97629de92e3bcbfa7cf2ed # v2.0.5',
  'actions/cache@55cc8345863c7cc4c66a329aec7e433d2d1c52a9 # v6.1.0',
  'actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2',
]);
// Yasak listesi tüm metne (yorumlar dahil) uygulanır. Derleme ortam değişkeni öneki iki parçadan kurulur: web bekçisi
// (`apps/web/tests/bulut-bekcisi.test.ts`) bu klasörü tarar ve öneki yorum dışında taşıyan satırı ihlal sayar.
const ORTAM_ONEKI = 'VITE' + '_';
const YASAKLAR: readonly { ad: string; desen: RegExp; ornek: string }[] = [
  { ad: 'secrets', desen: /\bsecrets\./i, ornek: '        run: echo ${{ secrets.ANAHTAR }}' },
  { ad: 'vars', desen: /\bvars\./i, ornek: '        run: echo ${{ vars.DEGER }}' },
  { ad: 'continue-on-error', desen: /continue-on-error/i, ornek: '        continue-on-error: true' },
  { ad: 'pull_request_target', desen: /pull_request_target/i, ornek: '# pull_request_target' },
  { ad: 'docker', desen: /docker/i, ornek: '        run: docker ps' },
  { ad: 'npx -y supabase', desen: /npx -y supabase/i, ornek: '        run: npx -y supabase@2.122.0 status' },
  { ad: 'SUPABASE_CLI', desen: /SUPABASE_CLI/i, ornek: '      SUPABASE_CLI: x' },
  { ad: 'supabase start', desen: /supabase start/i, ornek: '        run: supabase start' },
  { ad: 'supabase test', desen: /supabase test/i, ornek: '        run: supabase test db' },
  { ad: 'ortam-oneki', desen: new RegExp(ORTAM_ONEKI, 'i'), ornek: `      ${ORTAM_ONEKI}ADRES: x` },
];
const PLAYWRIGHT_SATIRLARI: Readonly<Record<string, string>> = {
  retries: 'retries: process.env.CI ? 1 : 0',
  forbidOnly: 'forbidOnly: process.env.CI !== undefined',
};

// ---- Metin çözümleme --------------------------------------------------------------------------
interface Adim {
  ad?: string;
  eylem?: string;
  dizin?: string;
  metin: string;
}
interface Is {
  ad: string;
  metin: string;
  varsayilanDizin?: string;
  adimlar: Adim[];
}

const ADIM_ALANI = (alan: string): RegExp => new RegExp(`^(?:      - |        )${alan}:\\s*(.*?)\\s*$`, 'm');
const tirnaksiz = (deger: string): string => deger.replace(/^(['"])(.*)\1$/, '$2');

const isleriAyir = (metin: string): Is[] => {
  const satirlar = metin.split(/\r?\n/);
  const bas = satirlar.findIndex((s) => /^jobs:\s*$/.test(s));
  if (bas < 0) return [];
  const isler: { ad: string; satirlar: string[] }[] = [];
  for (const satir of satirlar.slice(bas + 1)) {
    if (/^\S/.test(satir)) break;
    const baslik = /^ {2}([\w-]+):\s*$/.exec(satir);
    if (baslik) isler.push({ ad: baslik[1], satirlar: [] });
    else isler.at(-1)?.satirlar.push(satir);
  }
  return isler.map(({ ad, satirlar: isSatirlari }) => {
    const adimBasi = isSatirlari.findIndex((s) => /^ {4}steps:\s*$/.test(s));
    const ust = adimBasi < 0 ? isSatirlari : isSatirlari.slice(0, adimBasi);
    const adimlar: string[][] = [];
    if (adimBasi >= 0) {
      for (const satir of isSatirlari.slice(adimBasi + 1)) {
        if (/^ {6}- /.test(satir)) adimlar.push([satir]);
        else adimlar.at(-1)?.push(satir);
      }
    }
    const varsayilan = /working-directory:\s*([^,}\s]+)/.exec(ust.join('\n'));
    return {
      ad,
      metin: isSatirlari.join('\n'),
      varsayilanDizin: varsayilan?.[1],
      adimlar: adimlar.map((a) => {
        const adimMetni = a.join('\n');
        const ad = ADIM_ALANI('name').exec(adimMetni);
        const eylem = ADIM_ALANI('uses').exec(adimMetni);
        const dizin = ADIM_ALANI('working-directory').exec(adimMetni);
        return {
          ad: ad ? tirnaksiz(ad[1]) : undefined,
          eylem: eylem ? tirnaksiz(eylem[1]) : undefined,
          dizin: dizin ? tirnaksiz(dizin[1]) : undefined,
          metin: adimMetni,
        };
      }),
    };
  });
};

const izinSatirlari = (metin: string): string[] => {
  const satirlar = metin.split(/\r?\n/);
  const bas = satirlar.findIndex((s) => /^permissions:\s*$/.test(s));
  if (bas < 0) return [];
  const blok: string[] = [];
  for (const satir of satirlar.slice(bas + 1)) {
    if (/^\S/.test(satir)) break;
    if (satir.trim() !== '' && !satir.trim().startsWith('#')) blok.push(satir.trim());
  }
  return blok;
};

interface Girdi {
  isAkisi: string;
  playwright: string;
  gitOznitelikleri: string;
  pgtapDosya: number;
  betikler: (dizin: string) => ReadonlySet<string> | undefined;
}

/** Kural ihlallerinin kodları; boş liste = A1'e uygun. */
const denetle = (g: Girdi): string[] => {
  const ihlaller: string[] = [];
  const isler = isleriAyir(g.isAkisi);

  const adlar = isler.map((i) => i.ad).sort();
  if (adlar.join(',') !== Object.keys(ISLER).sort().join(',')) ihlaller.push('is-listesi');

  for (const is of isler) {
    const kosucu = /^ {4}runs-on:\s*(\S+)\s*$/m.exec(is.metin)?.[1];
    if (ISLER[is.ad] !== undefined && kosucu !== ISLER[is.ad]) ihlaller.push(`kosucu:${is.ad}`);
    if (!/^ {4}timeout-minutes:\s*[1-9]\d*\s*$/m.test(is.metin)) ihlaller.push(`sure-siniri:${is.ad}`);

    for (const adim of is.adimlar) {
      if (adim.eylem !== undefined && !EYLEMLER.has(adim.eylem)) ihlaller.push(`eylem:${adim.eylem}`);
      const dizin = adim.dizin ?? is.varsayilanDizin ?? '.';
      for (const [, betik] of adim.metin.matchAll(/npm run ([\w:-]+)/g)) {
        if (!g.betikler(dizin)?.has(betik)) ihlaller.push(`betik-yok:${is.ad}:${dizin}:${betik}`);
      }
    }
  }

  const izin = izinSatirlari(g.isAkisi);
  const izinSayisi = g.isAkisi.match(/^\s*permissions:/gm)?.length ?? 0;
  if (izinSayisi !== 1 || izin.join('|') !== 'contents: read') ihlaller.push('izin');

  for (const yasak of YASAKLAR) if (yasak.desen.test(g.isAkisi)) ihlaller.push(`yasak:${yasak.ad}`);

  const masaustu = isler.find((i) => i.ad === 'masaustu');
  const masaustuAdlari = masaustu?.adimlar.flatMap((a) => (a.ad === undefined ? [] : [a.ad])) ?? [];
  if (masaustu?.adimlar.length !== MASAUSTU_ADIM_SAYISI || masaustuAdlari.join('|') !== MASAUSTU_ADLARI.join('|')) {
    ihlaller.push('adim-adlari');
  }

  const masaustuSure = masaustu ? /^ {4}timeout-minutes:\s*(\d+)\s*$/m.exec(masaustu.metin)?.[1] : undefined;
  if (masaustuSure !== undefined && Number(masaustuSure) !== MASAUSTU_SURE_DAKIKA) ihlaller.push('sure-degeri:masaustu');

  for (const ad of KOSULSUZ_KAPILAR) {
    const adim = masaustu?.adimlar.find((a) => a.ad === ad);
    if (!adim?.metin.split('\n').includes(KOSUL_SATIRI)) ihlaller.push(`kosul:${ad}`);
  }

  if (/npm run e2e\b/.test(g.isAkisi)) ihlaller.push('pencere-testi');

  const oznitelikSatirlari = g.gitOznitelikleri.split('\n').filter((s) => s.trim() !== '');
  if (oznitelikSatirlari.join('|') !== GIT_OZNITELIK_KURALI) ihlaller.push('git-oznitelikleri');

  const pgtap = masaustu?.adimlar.find((a) => a.ad === 'Gömülü pgTAP');
  const dosya = pgtap ? /--beklenen-dosya (\d+)/.exec(pgtap.metin) : null;
  if (!pgtap || !dosya || !/--beklenen-iddia \d+/.test(pgtap.metin)) ihlaller.push('pgtap-bayrak');
  else if (Number(dosya[1]) !== g.pgtapDosya) ihlaller.push('pgtap-dosya');

  if (g.isAkisi.includes('\t')) ihlaller.push('sekme');

  for (const [ad, satir] of Object.entries(PLAYWRIGHT_SATIRLARI)) {
    if (!g.playwright.includes(satir)) ihlaller.push(`playwright:${ad}`);
  }
  return ihlaller;
};

// ---- Testler ----------------------------------------------------------------------------------
const GERCEK: Girdi = {
  isAkisi: IS_AKISI,
  playwright: PLAYWRIGHT,
  gitOznitelikleri: GIT_OZNITELIKLERI,
  pgtapDosya: PGTAP_DOSYA,
  betikler,
};
const GERCEK_IHLALLER = denetle(GERCEK);

const degistir = (metin: string, eski: string | RegExp, yeni: string | ((...p: string[]) => string)): string => {
  const sonuc = typeof yeni === 'string' ? metin.replace(eski, yeni) : metin.replace(eski, yeni);
  expect(sonuc, 'bozma işlemi metni değiştirmedi').not.toBe(metin);
  return sonuc;
};

const isSureSatiri = (metin: string, isAdi: string): string => {
  const is = isleriAyir(metin).find((i) => i.ad === isAdi);
  return (is ? /^ {4}timeout-minutes:.*$/m.exec(is.metin)?.[0] : undefined) ?? '\u0000';
};

// Her örnek gerçek dosyayı tek yerinden bozar; beklenen ihlal gerçek dosyada YOKTUR, bozulmuş örnekte VARDIR.
const BOZUK_ORNEKLER: readonly { ad: string; ihlal: string; boz: (g: Girdi) => Girdi }[] = [
  {
    ad: 'iş adı değişir',
    ihlal: 'is-listesi',
    boz: (g) => ({ ...g, isAkisi: degistir(g.isAkisi, /^ {2}web:[ \t]*$/m, '  arayuz:') }),
  },
  {
    ad: 'üçüncü iş eklenir',
    ihlal: 'is-listesi',
    boz: (g) => ({ ...g, isAkisi: `${g.isAkisi.trimEnd()}\n  fazla:\n    runs-on: ubuntu-latest\n    timeout-minutes: 5\n` }),
  },
  {
    ad: 'masaüstü koşucusu kayan etikete döner',
    ihlal: 'kosucu:masaustu',
    boz: (g) => ({ ...g, isAkisi: degistir(g.isAkisi, 'runs-on: windows-2025', 'runs-on: windows-latest') }),
  },
  {
    ad: 'web koşucusu değişir',
    ihlal: 'kosucu:web',
    boz: (g) => ({ ...g, isAkisi: degistir(g.isAkisi, 'runs-on: ubuntu-latest', 'runs-on: ubuntu-24.04') }),
  },
  {
    ad: 'web işinin süre sınırı kalkar',
    ihlal: 'sure-siniri:web',
    boz: (g) => ({ ...g, isAkisi: degistir(g.isAkisi, `${isSureSatiri(g.isAkisi, 'web')}\n`, '') }),
  },
  {
    ad: 'masaüstü işinin süre sınırı kalkar',
    ihlal: 'sure-siniri:masaustu',
    boz: (g) => ({ ...g, isAkisi: degistir(g.isAkisi, `${isSureSatiri(g.isAkisi, 'masaustu')}\n`, '') }),
  },
  {
    ad: 'izin genişler',
    ihlal: 'izin',
    boz: (g) => ({ ...g, isAkisi: degistir(g.isAkisi, /^ {2}contents: read$/m, '  contents: write') }),
  },
  {
    ad: 'izine ikinci hak eklenir',
    ihlal: 'izin',
    boz: (g) => ({ ...g, isAkisi: degistir(g.isAkisi, /^ {2}contents: read$/m, '  contents: read\n  actions: write') }),
  },
  {
    ad: 'işe ayrı izin bloğu eklenir',
    ihlal: 'izin',
    boz: (g) => ({
      ...g,
      isAkisi: degistir(g.isAkisi, 'runs-on: windows-2025', 'runs-on: windows-2025\n    permissions:\n      contents: write'),
    }),
  },
  ...YASAKLAR.map((yasak) => ({
    ad: `yasak: ${yasak.ad}`,
    ihlal: `yasak:${yasak.ad}`,
    boz: (g: Girdi): Girdi => ({ ...g, isAkisi: `${g.isAkisi.trimEnd()}\n${yasak.ornek}\n` }),
  })),
  {
    ad: 'masaüstü adımlarının sırası bozulur',
    ihlal: 'adim-adlari',
    boz: (g) => ({
      ...g,
      isAkisi: degistir(
        degistir(degistir(g.isAkisi, 'name: Tür denetimi', 'name: GECICI'), 'name: Lint', 'name: Tür denetimi'),
        'name: GECICI',
        'name: Lint',
      ),
    }),
  },
  {
    ad: 'masaüstü adımının adı değişir',
    ihlal: 'adim-adlari',
    boz: (g) => ({ ...g, isAkisi: degistir(g.isAkisi, 'name: Duman', 'name: Duman testi') }),
  },
  {
    ad: 'masaüstü işine adsız adım eklenir',
    ihlal: 'adim-adlari',
    boz: (g) => ({ ...g, isAkisi: `${g.isAkisi.trimEnd()}\n      - run: echo fazla\n` }),
  },
  {
    ad: 'masaüstü işinde olmayan betik çağrılır',
    ihlal: 'betik-yok:masaustu:apps/desktop:nobetci-derleme',
    boz: (g) => ({ ...g, isAkisi: degistir(g.isAkisi, 'npm run nobetci-derle', 'npm run nobetci-derleme') }),
  },
  {
    ad: 'web işinde olmayan betik çağrılır',
    ihlal: 'betik-yok:web:apps/web:tur-denetimi',
    boz: (g) => ({ ...g, isAkisi: degistir(g.isAkisi, /npm run typecheck$/m, 'npm run tur-denetimi') }),
  },
  {
    ad: 'arayüz derlemesi yanlış klasörde koşar',
    ihlal: 'betik-yok:masaustu:apps/desktop:build',
    boz: (g) => ({
      ...g,
      isAkisi: degistir(g.isAkisi, /(name: Arayüz derlemesi\r?\n\s+working-directory: )apps\/web/, '$1apps/desktop'),
    }),
  },
  {
    ad: 'pgTAP adımı iddia bayrağını yitirir',
    ihlal: 'pgtap-bayrak',
    boz: (g) => ({ ...g, isAkisi: degistir(g.isAkisi, / --beklenen-iddia \d+/, '') }),
  },
  {
    ad: 'pgTAP adımı dosya bayrağını yitirir',
    ihlal: 'pgtap-bayrak',
    boz: (g) => ({ ...g, isAkisi: degistir(g.isAkisi, / --beklenen-dosya \d+/, '') }),
  },
  {
    ad: 'pgTAP dosya sayısı bayatlar (test dosyası eklendi, iş akışı güncellenmedi)',
    ihlal: 'pgtap-dosya',
    boz: (g) => ({ ...g, pgtapDosya: g.pgtapDosya + 1 }),
  },
  {
    ad: 'pgTAP dosya sayısı yanlış yazılır',
    ihlal: 'pgtap-dosya',
    boz: (g) => ({
      ...g,
      isAkisi: degistir(g.isAkisi, /--beklenen-dosya (\d+)/, (_, n) => `--beklenen-dosya ${Number(n) - 1}`),
    }),
  },
  {
    ad: 'eylem ana sürüm etiketine döner',
    ihlal: 'eylem:actions/cache@v6',
    boz: (g) => ({ ...g, isAkisi: degistir(g.isAkisi, /actions\/cache@\S+ # \S+/, 'actions/cache@v6') }),
  },
  {
    ad: 'eylemin özeti değişir',
    ihlal: 'eylem:actions/cache@0000000000000000000000000000000000000000 # v6.1.0',
    boz: (g) => ({
      ...g,
      isAkisi: degistir(g.isAkisi, /actions\/cache@[0-9a-f]{40}/, 'actions/cache@0000000000000000000000000000000000000000'),
    }),
  },
  {
    ad: 'eylemin sürüm yorumu kalkar',
    ihlal: 'eylem:actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9',
    boz: (g) => ({ ...g, isAkisi: degistir(g.isAkisi, ' # v7.0.2', '') }),
  },
  {
    ad: 'listede olmayan eylem eklenir',
    ihlal: 'eylem:baska/eylem@1111111111111111111111111111111111111111 # v1.0.0',
    boz: (g) => ({
      ...g,
      isAkisi: `${g.isAkisi.trimEnd()}\n      - uses: baska/eylem@1111111111111111111111111111111111111111 # v1.0.0\n`,
    }),
  },
  {
    ad: 'sekme karakteri girer',
    ihlal: 'sekme',
    boz: (g) => ({ ...g, isAkisi: degistir(g.isAkisi, 'name: ci', 'name:\tci') }),
  },
  {
    ad: 'masaüstü işinin ilk adımı ortam bilgisini yitirir',
    ihlal: 'adim-adlari',
    boz: (g) => ({ ...g, isAkisi: degistir(g.isAkisi, 'name: Ortam bilgisi', 'name: Ortam') }),
  },
  {
    ad: 'pencere testleri iş akışına geri döner',
    ihlal: 'pencere-testi',
    boz: (g) => ({
      ...g,
      isAkisi: `${g.isAkisi.trimEnd()}\n      - name: Pencere testleri\n        working-directory: apps/desktop\n        run: npm run e2e\n`,
    }),
  },
  {
    ad: 'masaüstü işinin süre sınırı yükselir',
    ihlal: 'sure-degeri:masaustu',
    boz: (g) => ({
      ...g,
      isAkisi: degistir(g.isAkisi, isSureSatiri(g.isAkisi, 'masaustu'), '    timeout-minutes: 150'),
    }),
  },
  ...KOSULSUZ_KAPILAR.map((ad) => ({
    ad: `${ad} adımı önceki adım düşünce koşmaz`,
    ihlal: `kosul:${ad}`,
    boz: (g: Girdi): Girdi => ({
      ...g,
      isAkisi: degistir(g.isAkisi, `      - name: ${ad}\n${KOSUL_SATIRI}\n`, `      - name: ${ad}\n`),
    }),
  })),
  ...KOSULSUZ_KAPILAR.map((ad) => ({
    ad: `${ad} adımı iptal edilen koşuda da koşar`,
    ihlal: `kosul:${ad}`,
    boz: (g: Girdi): Girdi => ({
      ...g,
      isAkisi: degistir(g.isAkisi, `      - name: ${ad}\n${KOSUL_SATIRI}\n`, `      - name: ${ad}\n        if: always()\n`),
    }),
  })),
  {
    ad: '.gitattributes satır sonunu sabitlemez',
    ihlal: 'git-oznitelikleri',
    boz: (g) => ({ ...g, gitOznitelikleri: degistir(g.gitOznitelikleri, ' eol=lf', '') }),
  },
  {
    ad: '.gitattributes ikinci kural alır',
    ihlal: 'git-oznitelikleri',
    boz: (g) => ({ ...g, gitOznitelikleri: `${g.gitOznitelikleri.trimEnd()}\n*.ps1 eol=crlf\n` }),
  },
  {
    ad: '.gitattributes boşalır',
    ihlal: 'git-oznitelikleri',
    boz: (g) => ({ ...g, gitOznitelikleri: '' }),
  },
  {
    ad: 'playwright yerelde de yeniden dener',
    ihlal: 'playwright:retries',
    boz: (g) => ({ ...g, playwright: degistir(g.playwright, 'retries: process.env.CI ? 1 : 0', 'retries: 1') }),
  },
  {
    ad: 'playwright `.only` yasağını yitirir',
    ihlal: 'playwright:forbidOnly',
    boz: (g) => ({ ...g, playwright: degistir(g.playwright, /^.*forbidOnly.*\r?\n/m, '') }),
  },
];

describe('CI-1 iş akışı bekçisi', () => {
  it('CI-1 gerçek iş akışı ve playwright yapılandırması A1 kurallarına uyar', () => {
    expect(GERCEK_IHLALLER).toEqual([]);
  });

  it('CI-1 pgTAP test klasörü sayılabilir (boş sayım kör bekçidir)', () => {
    expect(PGTAP_DOSYA).toBeGreaterThan(0);
  });

  it.each(BOZUK_ORNEKLER.map((o) => [o.ad, o] as const))('CI-1 bozulmuş örnek kırmızıdır: %s', (_ad, ornek) => {
    expect(GERCEK_IHLALLER).not.toContain(ornek.ihlal);
    expect(denetle(ornek.boz(GERCEK))).toContain(ornek.ihlal);
  });
});

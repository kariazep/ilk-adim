// Yayım iş akışı bekçisi (Y8-8 kartı A1, A3, L-3, L-4, L-6, L-7; izin ve jeton düzeni Y9-1b kartı K-Y9-29):
// `.github/workflows/yayim.yml` kartların arayüzünden sapmaz.
// Yöntem `ci-bekcisi.test.ts` ile aynıdır: dosya metin olarak okunur (YAML kütüphanesi yok), kurallar saf `denetle`
// işleviyle ölçülür, işlev gerçek dosyaya ve her kural için gerçek dosyadan bozularak üretilen örneğe uygulanır; bozulmuş
// örnek yalnız gerçek dosyada OLMAYAN ihlali taşıyınca geçer.
//
// Kurallar: tetikleyici yalnız `main` dalına ve `deneme-*` etiketine push · üstteki izin yalnız `contents: read`; `taslak`
// işinin kendi izni yalnız `contents: write`; `derleme` işi izin bloğu taşımaz (salt okur) · `concurrency` A1'deki gibi ·
// iki iş, bu sırayla (kartın koşu kaydı, "Ek paket — yükleme ayrı işte"; L-3'ün düzeltilmiş hâli):
// `derleme` (`windows-2025`, 30 dakika) kurucuyu üretir ve yalnız üç varlığı `kurucu` adlı çıktıya koyar; `taslak`
// (`windows-2025`, 10 dakika, `needs: derleme`) o üç dosyayı alır ve taslağı açar · her işin adım adları, sırası,
// klasörleri, komutları ve eylem seçenekleri kartın tablosundaki gibi · jeton iş akışının kendi jetonudur ve tek yazımla
// verilir (`secrets.` tam iki kez, ikisi de `GH_TOKEN` adıyla `GITHUB_TOKEN`; `github` bağlamından okunmaz);
// yalnız `derleme`nin `Ön denetim` adımında ve `taslak`ın `Taslak sürüm` adımında; `Ön denetim`den önce komut koşan adım yok; `derleme`de başka adım ve işin kendi ortamı gizli değer almaz · `taslak` işinde `npm` ve `npx`
// hiç geçmez (jetonu gören adımdan önce yalnız özetle sabitlenmiş üç eylem koşar) · `Paket çıktısı` tam üç dosya yolu taşır,
// paket klasörünün tamamını vermez · `run:` satırlarında ifade yok · yasak listesi (koşul,
// hatayı yutan adım, önbellek, paketleyicinin yayım bayrağı ve adı, öbür tetikleyiciler) tüm metne, yorumlar dahil, iki işe
// birden uygulanır · iki `Kaynak` adımı da kimlik bilgisini diskte bırakmaz · eylemler yalnız dördü ve A3'teki özet + sürüm
// yorumuyla · her `npm run <ad>` betiği adımın klasöründeki package.json'da var · sekme karakteri yok.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const DEPO_KOKU = path.resolve(import.meta.dirname, '..', '..', '..');
// Satır sonu LF'ye çevrilir: Windows'ta çekilen kopya CRLF taşıyabilir, kurallar satır sonundan bağımsızdır.
const IS_AKISI = fs.readFileSync(path.join(DEPO_KOKU, '.github', 'workflows', 'yayim.yml'), 'utf8').replace(/\r\n/g, '\n');

const betikler = (dizin: string): ReadonlySet<string> | undefined => {
  const dosya = path.join(DEPO_KOKU, dizin, 'package.json');
  if (!fs.existsSync(dosya)) return undefined;
  const paket = JSON.parse(fs.readFileSync(dosya, 'utf8')) as { scripts?: Record<string, string> };
  return new Set(Object.keys(paket.scripts ?? {}));
};

// ---- A1 ve A3 ---------------------------------------------------------------------------------
const TETIKLEYICI = ['push:', 'branches: [main]', "tags: ['deneme-*']"];
const CONCURRENCY = ['group: yayim', 'cancel-in-progress: false'];
const KOSUCU = 'windows-2025';
const JETON_SATIRI = '          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}';
const KIMLIK_SATIRI = '          persist-credentials: false';
const PAKET_KLASORU = 'apps/desktop/.bin/paket';
// Yalnız üç varlık yüklenir; açılmış program klasörü (`win-unpacked`) ve paketleyicinin ara dosyaları yüklenmez.
const CIKTI_YOLLARI = [
  `${PAKET_KLASORU}/IlkAdim-Kurulum-*.exe`,
  `${PAKET_KLASORU}/IlkAdim-Kurulum-*.exe.blockmap`,
  `${PAKET_KLASORU}/latest.yml`,
];
// A3 ve ek paket: tam commit özeti + sürüm yorumu (ölçüm 2026-12-21).
const EYLEMLER = new Set([
  'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
  'actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0',
  'actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2',
  'actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333 # v8.0.2',
]);
interface BeklenenAdim {
  ad: string;
  eylem?: string;
  dizin?: string;
  komut?: string;
  /** `with:` bloğunun kırpılmış satırları, sırasıyla. */
  secenekler?: readonly string[];
  jeton?: true;
}
interface BeklenenIs {
  ad: string;
  sure: number;
  ihtiyac?: string;
  /** İşin kendi `permissions:` bloğu; yoksa iş üstteki salt okur izinle koşar. */
  izin?: string;
  adimlar: readonly BeklenenAdim[];
}
const KAYNAK: BeklenenAdim = { ad: 'Kaynak', eylem: 'actions/checkout', secenekler: ['persist-credentials: false'] };
const NODE: BeklenenAdim = { ad: 'Node', eylem: 'actions/setup-node', secenekler: ['node-version: 24'] };
const ISLER: readonly BeklenenIs[] = [
  {
    ad: 'derleme',
    sure: 30,
    adimlar: [
      KAYNAK,
      NODE,
      { ad: 'Ön denetim', dizin: 'apps/desktop', komut: 'node arac/yayim.ts on-denetim', jeton: true },
      { ad: 'Arayüz derlemesi', dizin: 'apps/web', komut: 'npm ci && npm run build' },
      { ad: 'Masaüstü bağımlılıkları', dizin: 'apps/desktop', komut: 'npm ci' },
      { ad: 'İkililer', dizin: 'apps/desktop', komut: 'npm run indir && npm run nobetci-derle' },
      { ad: 'Paketleme', dizin: 'apps/desktop', komut: 'npm run derle && npm run paket-hazirla && npm run paket' },
      {
        ad: 'Paket çıktısı',
        eylem: 'actions/upload-artifact',
        secenekler: [
          'name: kurucu',
          'path: |',
          ...CIKTI_YOLLARI,
          'if-no-files-found: error',
          'retention-days: 1',
          'compression-level: 0',
        ],
      },
    ],
  },
  {
    ad: 'taslak',
    sure: 10,
    ihtiyac: 'derleme',
    izin: 'contents: write',
    adimlar: [
      KAYNAK,
      NODE,
      { ad: 'Paket çıktısını al', eylem: 'actions/download-artifact', secenekler: ['name: kurucu', `path: ${PAKET_KLASORU}`] },
      { ad: 'Taslak sürüm', dizin: 'apps/desktop', komut: 'node arac/yayim.ts taslak', jeton: true },
    ],
  },
];
// Paketleyicinin adı iki parçadan kurulur: bekçinin kendi metni yasak listesini taşımak zorunda kalmaz.
const PAKETLEYICI = 'electron' + '-builder';
const YASAKLAR: readonly { ad: string; desen: RegExp; ornek: string }[] = [
  { ad: 'if', desen: /\bif:/, ornek: "        if: ${{ success() }}" },
  { ad: 'continue-on-error', desen: /continue-on-error/i, ornek: '        continue-on-error: true' },
  { ad: '|| true', desen: /\|\|\s*true/, ornek: '        run: npm run paket || true' },
  { ad: 'actions/cache', desen: /actions\/cache/i, ornek: '      - uses: actions/cache@v6' },
  { ad: 'cache:', desen: /cache:/i, ornek: '          cache: npm' },
  { ad: '--publish', desen: /--publish/i, ornek: '        run: npx paket --publish always' },
  { ad: 'paketleyici', desen: new RegExp(PAKETLEYICI, 'i'), ornek: `        run: npx ${PAKETLEYICI} --win` },
  { ad: 'github.token', desen: /github\.token/i, ornek: '          GH_TOKEN: ${{ github.token }}' },
  { ad: 'pull_request', desen: /pull_request/i, ornek: '  pull_request:' },
  { ad: 'workflow_dispatch', desen: /workflow_dispatch/i, ornek: '  workflow_dispatch:' },
  { ad: 'schedule', desen: /\bschedule\b/i, ornek: '  schedule:' },
];

// ---- Metin çözümleme --------------------------------------------------------------------------
interface Adim {
  ad?: string;
  eylem?: string;
  dizin?: string;
  komut?: string;
  metin: string;
}
interface Is {
  ad: string;
  metin: string;
  /** İşin `steps:` satırından önceki kısmı (koşucu, süre, `needs`, işin ortamı). */
  ust: string;
  adimlar: Adim[];
}

const ADIM_ALANI = (alan: string): RegExp => new RegExp(`^(?:      - |        )${alan}:\\s*(.*?)\\s*$`, 'm');
const tirnaksiz = (deger: string): string => deger.replace(/^(['"])(.*)\1$/, '$2');
const alan = (metin: string, ad: string): string | undefined => {
  const m = ADIM_ALANI(ad).exec(metin);
  return m ? tirnaksiz(m[1]) : undefined;
};

/** Üst düzey bir anahtarın altındaki yorum dışı, boş olmayan satırlar (kırpılmış). */
const blok = (metin: string, anahtar: string): string[] | undefined => {
  const satirlar = metin.split('\n');
  const bas = satirlar.findIndex((s) => new RegExp(`^${anahtar}:\\s*$`).test(s));
  if (bas < 0) return undefined;
  const sonuc: string[] = [];
  for (const satir of satirlar.slice(bas + 1)) {
    if (/^\S/.test(satir)) break;
    if (satir.trim() !== '' && !satir.trim().startsWith('#')) sonuc.push(satir.trim());
  }
  return sonuc;
};

/** İşin kendi `permissions:` bloğunun yorum dışı satırları (kırpılmış, `|` ile bitişik); blok yoksa `undefined`. */
const isIzni = (ust: string): string | undefined => {
  const satirlar = ust.split('\n');
  const bas = satirlar.findIndex((s) => /^ {4}permissions:/.test(s));
  if (bas < 0) return undefined;
  const sonuc = [satirlar[bas].slice('    permissions:'.length).trim()];
  for (const satir of satirlar.slice(bas + 1)) {
    if (/^ {0,4}\S/.test(satir)) break;
    if (satir.trim() !== '' && !satir.trim().startsWith('#')) sonuc.push(satir.trim());
  }
  return sonuc.filter((s) => s !== '').join('|');
};

const isleriAyir = (metin: string): Is[] => {
  const satirlar = metin.split('\n');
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
    const adimlar: string[][] = [];
    if (adimBasi >= 0) {
      for (const satir of isSatirlari.slice(adimBasi + 1)) {
        if (/^ {6}- /.test(satir)) adimlar.push([satir]);
        else adimlar.at(-1)?.push(satir);
      }
    }
    return {
      ad,
      metin: isSatirlari.join('\n'),
      ust: (adimBasi >= 0 ? isSatirlari.slice(0, adimBasi) : isSatirlari).join('\n'),
      adimlar: adimlar.map((a) => {
        const adimMetni = a.join('\n');
        return {
          ad: alan(adimMetni, 'name'),
          eylem: alan(adimMetni, 'uses'),
          dizin: alan(adimMetni, 'working-directory'),
          komut: alan(adimMetni, 'run'),
          metin: adimMetni,
        };
      }),
    };
  });
};

/** Bir adımın `with:` bloğundaki yorum dışı, boş olmayan satırlar (kırpılmış). */
const secenekler = (adimMetni: string): string[] => {
  const satirlar = adimMetni.split('\n');
  const bas = satirlar.findIndex((s) => /^ {8}with:\s*$/.test(s));
  if (bas < 0) return [];
  const sonuc: string[] = [];
  for (const satir of satirlar.slice(bas + 1)) {
    if (satir.trim() === '' || satir.trim().startsWith('#')) continue;
    if (!/^ {10}/.test(satir)) break;
    sonuc.push(satir.trim());
  }
  return sonuc;
};

/** `with:` bloğundaki `path` değerleri: tek satırlı biçimde bir, `path: |` biçiminde alttaki her satır. */
const yollar = (secenekSatirlari: readonly string[]): string[] => {
  const bas = secenekSatirlari.findIndex((s) => /^path:/.test(s));
  if (bas < 0) return [];
  const ilk = secenekSatirlari[bas].slice('path:'.length).trim();
  if (ilk !== '|') return [ilk];
  const sonuc: string[] = [];
  for (const satir of secenekSatirlari.slice(bas + 1)) {
    if (/^[\w-]+:(\s|$)/.test(satir)) break;
    sonuc.push(satir);
  }
  return sonuc;
};

interface Girdi {
  isAkisi: string;
  betikler: (dizin: string) => ReadonlySet<string> | undefined;
}

/** Kural ihlallerinin kodları; boş liste = A1 ve A3'e uygun. */
const denetle = (g: Girdi): string[] => {
  const ihlaller: string[] = [];
  const metin = g.isAkisi;

  if (blok(metin, 'on')?.join('|') !== TETIKLEYICI.join('|')) ihlaller.push('tetikleyici');

  const izinSayisi = metin.match(/^\s*permissions:/gm)?.length ?? 0;
  const beklenenIzinSayisi = 1 + ISLER.filter((i) => i.izin !== undefined).length;
  if (izinSayisi !== beklenenIzinSayisi || blok(metin, 'permissions')?.join('|') !== 'contents: read') ihlaller.push('izin');

  const esZamanlilikSayisi = metin.match(/^\s*concurrency:/gm)?.length ?? 0;
  if (esZamanlilikSayisi !== 1 || blok(metin, 'concurrency')?.join('|') !== CONCURRENCY.join('|')) {
    ihlaller.push('concurrency');
  }

  const isler = isleriAyir(metin);
  if (isler.map((i) => i.ad).join(',') !== ISLER.map((i) => i.ad).join(',')) ihlaller.push('is-listesi');

  for (const beklenenIs of ISLER) {
    const is = isler.find((i) => i.ad === beklenenIs.ad);
    const ust = is?.ust ?? '';
    if (/^ {4}runs-on:\s*(\S+)\s*$/m.exec(ust)?.[1] !== KOSUCU) ihlaller.push(`kosucu:${beklenenIs.ad}`);
    if (/^ {4}timeout-minutes:\s*(\d+)\s*$/m.exec(ust)?.[1] !== String(beklenenIs.sure)) ihlaller.push(`sure:${beklenenIs.ad}`);
    if (/^ {4}needs:\s*(.*?)\s*$/m.exec(ust)?.[1] !== beklenenIs.ihtiyac) ihlaller.push(`needs:${beklenenIs.ad}`);
    if (isIzni(ust) !== beklenenIs.izin) ihlaller.push(`izin:${beklenenIs.ad}`);

    const adimlar = is?.adimlar ?? [];
    if (adimlar.map((a) => a.ad ?? '').join('|') !== beklenenIs.adimlar.map((a) => a.ad).join('|')) {
      ihlaller.push(`adim-adlari:${beklenenIs.ad}`);
    }
    for (const beklenen of beklenenIs.adimlar) {
      const adim = adimlar.find((a) => a.ad === beklenen.ad);
      if (!adim) continue;
      if (adim.dizin !== beklenen.dizin) ihlaller.push(`dizin:${beklenen.ad}`);
      if (adim.komut !== beklenen.komut) ihlaller.push(`komut:${beklenen.ad}`);
      if (beklenen.eylem !== undefined && !adim.eylem?.startsWith(`${beklenen.eylem}@`)) ihlaller.push(`eylem-yeri:${beklenen.ad}`);
      if (secenekler(adim.metin).join('|') !== (beklenen.secenekler ?? []).join('|')) {
        ihlaller.push(`secenek:${beklenenIs.ad}:${beklenen.ad}`);
      }
    }

    const kaynak = adimlar.find((a) => a.ad === 'Kaynak');
    if (!kaynak?.metin.split('\n').includes(KIMLIK_SATIRI)) ihlaller.push(`kimlik-bilgisi:${beklenenIs.ad}`);

    // Jeton yalnız beklenen adımın ortamında, `GH_TOKEN` adıyla; işin kendi ortamında değil.
    const beklenenJetonlu = beklenenIs.adimlar.filter((a) => a.jeton).map((a) => a.ad);
    const jetonluAdlar = adimlar.filter((a) => a.metin.includes('secrets.')).map((a) => a.ad ?? '');
    const jetonuDogruTasiyan = adimlar.filter((a) => a.metin.split('\n').includes(JETON_SATIRI)).map((a) => a.ad ?? '');
    if (
      ust.includes('secrets.') ||
      jetonluAdlar.join('|') !== beklenenJetonlu.join('|') ||
      jetonuDogruTasiyan.join('|') !== beklenenJetonlu.join('|')
    ) {
      ihlaller.push(`jeton-adimi:${beklenenIs.ad}`);
    }
  }

  for (const adim of isler.flatMap((i) => i.adimlar)) {
    if (adim.eylem !== undefined && !EYLEMLER.has(adim.eylem)) ihlaller.push(`eylem:${adim.eylem}`);
    const dizin = adim.dizin ?? '.';
    for (const [, betik] of adim.metin.matchAll(/npm run ([\w:-]+)/g)) {
      if (!g.betikler(dizin)?.has(betik)) ihlaller.push(`betik-yok:${dizin}:${betik}`);
    }
  }

  // Ek paket: jetonu gören `Ön denetim`, üçüncü taraf kod koşmadan önce koşar; `derleme`de başka yer gizli değer görmez.
  const derleme = isler.find((i) => i.ad === 'derleme');
  const derlemeAdimlari = derleme?.adimlar ?? [];
  const onDenetimSirasi = derlemeAdimlari.findIndex((a) => a.ad === 'Ön denetim');
  if (onDenetimSirasi < 0 || derlemeAdimlari.slice(0, onDenetimSirasi).some((a) => /^ {6}- run:|^ {8}run:/m.test(a.metin))) {
    ihlaller.push('jeton-oncesi-run');
  }
  if ((derleme?.ust ?? '').includes('secrets.') || derlemeAdimlari.some((a) => a.ad !== 'Ön denetim' && a.metin.includes('secrets.'))) {
    ihlaller.push('derleme-gizli-env');
  }

  // Ek paket: `taslak` işinde paket yöneticisi hiç koşmaz (yorum dışı hiçbir satırda `npm` ya da `npx` yok).
  const taslakSatirlari = (isler.find((i) => i.ad === 'taslak')?.metin ?? '').split('\n').filter((s) => !s.trim().startsWith('#'));
  if (taslakSatirlari.some((s) => /\bnp[mx]\b/.test(s))) ihlaller.push('taslak-npm');

  // Ek paket: çıktıya tam üç dosya yolu girer; paket klasörünün tamamı verilmez.
  const ciktiYollari = yollar(secenekler(derlemeAdimlari.find((a) => a.ad === 'Paket çıktısı')?.metin ?? ''));
  if (ciktiYollari.join('|') !== CIKTI_YOLLARI.join('|')) ihlaller.push('paket-cikti-yolu');
  if (ciktiYollari.some((y) => /\.bin\/paket(?:\/[*/]*)?$/.test(y))) ihlaller.push('paket-cikti-klasor');

  // L-3: jeton tam iki yerde, `GH_TOKEN` adıyla.
  const satirlar = metin.split('\n');
  if ((metin.match(/secrets\./g)?.length ?? 0) !== 2) ihlaller.push('jeton-sayisi');
  if (satirlar.some((s) => s.includes('secrets.') && s !== JETON_SATIRI)) ihlaller.push('jeton-bicim');

  if (satirlar.some((s) => /^\s*(?:- )?run:/.test(s) && s.includes('${{'))) ihlaller.push('run-ifade');

  for (const yasak of YASAKLAR) if (yasak.desen.test(metin)) ihlaller.push(`yasak:${yasak.ad}`);

  if (metin.includes('\t')) ihlaller.push('sekme');
  return ihlaller;
};

// ---- Testler ----------------------------------------------------------------------------------
const GERCEK: Girdi = { isAkisi: IS_AKISI, betikler };
const GERCEK_IHLALLER = denetle(GERCEK);

const degistir = (metin: string, eski: string | RegExp, yeni: string): string => {
  const sonuc = metin.replace(eski, yeni);
  expect(sonuc, 'bozma işlemi metni değiştirmedi').not.toBe(metin);
  return sonuc;
};
const ekle = (metin: string, satirlar: string): string => `${metin.trimEnd()}\n${satirlar}\n`;
const adimiBul = (metin: string, isAdi: string, ad: string): string =>
  (isleriAyir(metin).find((i) => i.ad === isAdi)?.adimlar.find((a) => a.ad === ad)?.metin ?? '\u0000').trimEnd();
/** Yalnız adı verilen işin bölümünde değiştirir (iki işte aynı satır varken). */
const isteDegistir = (metin: string, isAdi: string, eski: string | RegExp, yeni: string): string => {
  const bas = metin.indexOf(`\n  ${isAdi}:\n`);
  expect(bas, `iş bulunamadı: ${isAdi}`).toBeGreaterThan(-1);
  const sonraki = metin.slice(bas + 1).search(/\n {2}[\w-]+:\n/);
  const son = sonraki < 0 ? metin.length : bas + 1 + sonraki;
  return metin.slice(0, bas) + degistir(metin.slice(bas, son), eski, yeni) + metin.slice(son);
};
// Eski kişisel jetonun adı iki parçadan kurulur: ad depoda aranınca yalnız gerçek bir kullanım bulunsun.
const ESKI_JETON_ADI = 'DAGITIM' + '_JETONU';
/** Bir adımın ortamındaki jetonu kaldırır. */
const jetonuKaldir = (metin: string, komut: string): string =>
  degistir(metin, `        env:\n${JETON_SATIRI}\n        run: ${komut}`, `        run: ${komut}`);

// Her örnek gerçek dosyayı tek yerinden bozar; beklenen ihlal gerçek dosyada YOKTUR, bozulmuş örnekte VARDIR.
const BOZUK_ORNEKLER: readonly { ad: string; ihlal: string; boz: (metin: string) => string }[] = [
  { ad: 'dev dalı da tetikler', ihlal: 'tetikleyici', boz: (m) => degistir(m, 'branches: [main]', 'branches: [main, dev]') },
  { ad: 'her etiket tetikler', ihlal: 'tetikleyici', boz: (m) => degistir(m, "tags: ['deneme-*']", "tags: ['*']") },
  { ad: 'etiket tetikleyicisi kalkar', ihlal: 'tetikleyici', boz: (m) => degistir(m, /^ {4}tags: .*\n/m, '') },
  {
    ad: 'elle başlatma eklenir',
    ihlal: 'tetikleyici',
    boz: (m) => degistir(m, "    tags: ['deneme-*']\n", "    tags: ['deneme-*']\n  workflow_dispatch:\n"),
  },
  { ad: 'üstteki izin yazmaya genişler', ihlal: 'izin', boz: (m) => degistir(m, /^ {2}contents: read$/m, '  contents: write') },
  { ad: 'üstteki izne ikinci hak eklenir', ihlal: 'izin', boz: (m) => degistir(m, /^ {2}contents: read$/m, '  contents: read\n  id-token: write') },
  {
    ad: 'derleme işine izin bloğu eklenir',
    ihlal: 'izin:derleme',
    boz: (m) => isteDegistir(m, 'derleme', `runs-on: ${KOSUCU}`, `runs-on: ${KOSUCU}\n    permissions:\n      contents: write`),
  },
  {
    ad: 'derleme işine adımlardan sonra izin bloğu eklenir',
    ihlal: 'izin',
    boz: (m) => degistir(m, /^ {2}taslak:$/m, '    permissions:\n      contents: write\n  taslak:'),
  },
  {
    ad: 'taslak işinin izin bloğu kalkar',
    ihlal: 'izin:taslak',
    boz: (m) => isteDegistir(m, 'taslak', /^ {4}permissions:\n {6}contents: write\n/m, ''),
  },
  {
    ad: 'taslak iznine ikinci hak eklenir',
    ihlal: 'izin:taslak',
    boz: (m) => isteDegistir(m, 'taslak', /^ {6}contents: write$/m, '      contents: write\n      id-token: write'),
  },
  {
    ad: 'taslak izni okumaya iner',
    ihlal: 'izin:taslak',
    boz: (m) => isteDegistir(m, 'taslak', /^ {6}contents: write$/m, '      contents: read'),
  },
  {
    ad: 'taslak izni bütün haklara açılır',
    ihlal: 'izin:taslak',
    boz: (m) => isteDegistir(m, 'taslak', /^ {4}permissions:\n {6}contents: write$/m, '    permissions: write-all'),
  },
  { ad: 'eşzamanlı koşu iptal edilir', ihlal: 'concurrency', boz: (m) => degistir(m, 'cancel-in-progress: false', 'cancel-in-progress: true') },
  { ad: 'eşzamanlılık grubu dala bağlanır', ihlal: 'concurrency', boz: (m) => degistir(m, 'group: yayim', 'group: yayim-${{ github.ref }}') },
  { ad: 'üçüncü iş eklenir', ihlal: 'is-listesi', boz: (m) => ekle(m, `  fazla:\n    runs-on: ${KOSUCU}\n    timeout-minutes: 5`) },
  { ad: 'derleme işinin adı değişir', ihlal: 'is-listesi', boz: (m) => degistir(m, /^ {2}derleme:$/m, '  derle:') },
  { ad: 'taslak işinin adı değişir', ihlal: 'is-listesi', boz: (m) => degistir(m, /^ {2}taslak:$/m, '  yukle:') },
  {
    ad: 'derleme işinin koşucusu kayan etikete döner',
    ihlal: 'kosucu:derleme',
    boz: (m) => isteDegistir(m, 'derleme', `runs-on: ${KOSUCU}`, 'runs-on: windows-latest'),
  },
  {
    ad: 'taslak işinin koşucusu kayan etikete döner',
    ihlal: 'kosucu:taslak',
    boz: (m) => isteDegistir(m, 'taslak', `runs-on: ${KOSUCU}`, 'runs-on: windows-latest'),
  },
  {
    ad: 'derleme işinin süre sınırı yükselir',
    ihlal: 'sure:derleme',
    boz: (m) => isteDegistir(m, 'derleme', /^ {4}timeout-minutes: \d+$/m, '    timeout-minutes: 60'),
  },
  {
    ad: 'taslak işinin süre sınırı yükselir',
    ihlal: 'sure:taslak',
    boz: (m) => isteDegistir(m, 'taslak', /^ {4}timeout-minutes: \d+$/m, '    timeout-minutes: 30'),
  },
  { ad: 'taslak işinin süre sınırı kalkar', ihlal: 'sure:taslak', boz: (m) => isteDegistir(m, 'taslak', /^ {4}timeout-minutes: \d+\n/m, '') },
  { ad: 'taslak derlemeyi beklemez', ihlal: 'needs:taslak', boz: (m) => degistir(m, /^ {4}needs: derleme\n/m, '') },
  { ad: 'taslak başka bir işi de bekler', ihlal: 'needs:taslak', boz: (m) => degistir(m, 'needs: derleme', 'needs: [derleme, fazla]') },
  {
    ad: 'derleme işi bir işi bekler',
    ihlal: 'needs:derleme',
    boz: (m) => isteDegistir(m, 'derleme', `runs-on: ${KOSUCU}`, `needs: taslak\n    runs-on: ${KOSUCU}`),
  },
  {
    ad: 'paketleme paket çıktısından sonraya kayar',
    ihlal: 'adim-adlari:derleme',
    boz: (m) => {
      const paketleme = adimiBul(m, 'derleme', 'Paketleme');
      const cikti = adimiBul(m, 'derleme', 'Paket çıktısı');
      return degistir(degistir(m, `${paketleme}\n`, ''), cikti, `${cikti}\n${paketleme}`);
    },
  },
  {
    ad: 'taslak sürüm paket çıktısını almadan önce koşar',
    ihlal: 'adim-adlari:taslak',
    boz: (m) => {
      const al = adimiBul(m, 'taslak', 'Paket çıktısını al');
      const taslak = adimiBul(m, 'taslak', 'Taslak sürüm');
      return degistir(m, `${al}\n${taslak}`, `${taslak}\n${al}`);
    },
  },
  {
    ad: 'paketleme taslak işine taşınır',
    ihlal: 'taslak-npm',
    boz: (m) => {
      const paketleme = adimiBul(m, 'derleme', 'Paketleme');
      const taslak = adimiBul(m, 'taslak', 'Taslak sürüm');
      return degistir(degistir(m, `${paketleme}\n`, ''), taslak, `${paketleme}\n${taslak}`);
    },
  },
  { ad: 'adım adı değişir', ihlal: 'adim-adlari:derleme', boz: (m) => degistir(m, 'name: Ön denetim', 'name: Denetim') },
  { ad: 'adsız adım eklenir', ihlal: 'adim-adlari:taslak', boz: (m) => ekle(m, '      - run: echo fazla') },
  {
    ad: 'ön denetim yanlış klasörde koşar',
    ihlal: 'dizin:Ön denetim',
    boz: (m) => degistir(m, adimiBul(m, 'derleme', 'Ön denetim'), adimiBul(m, 'derleme', 'Ön denetim').replace('apps/desktop', 'apps/web')),
  },
  { ad: 'ön denetimin komutu değişir', ihlal: 'komut:Ön denetim', boz: (m) => degistir(m, 'run: node arac/yayim.ts on-denetim', 'run: node arac/yayim.ts taslak') },
  { ad: 'taslak adımı ikinci komut alır', ihlal: 'komut:Taslak sürüm', boz: (m) => degistir(m, 'run: node arac/yayim.ts taslak', 'run: node arac/yayim.ts taslak && node -v') },
  {
    ad: 'ikililer adımı pgTAP kurulumunu da koşar',
    ihlal: 'komut:İkililer',
    boz: (m) => degistir(m, 'run: npm run indir && npm run nobetci-derle', 'run: npm run indir && npm run nobetci-derle && npm run pgtap-kur'),
  },
  { ad: 'olmayan betik çağrılır', ihlal: 'betik-yok:apps/desktop:paket-hazirlik', boz: (m) => degistir(m, 'npm run paket-hazirla', 'npm run paket-hazirlik') },
  {
    ad: 'taslak işinde bağımlılık kurulur',
    ihlal: 'taslak-npm',
    boz: (m) =>
      degistir(m, '      - name: Taslak sürüm\n', '      - name: Bağımlılıklar\n        working-directory: apps/desktop\n        run: npm ci\n      - name: Taslak sürüm\n'),
  },
  { ad: 'taslak aracı npx ile koşar', ihlal: 'taslak-npm', boz: (m) => degistir(m, 'run: node arac/yayim.ts taslak', 'run: npx tsx arac/yayim.ts taslak') },
  {
    ad: 'taslak adımı çok satırlı komutta npm koşar',
    ihlal: 'taslak-npm',
    boz: (m) => degistir(m, 'run: node arac/yayim.ts taslak', 'run: |\n          npm ci\n          node arac/yayim.ts taslak'),
  },
  {
    ad: 'derlemenin kaynak adımı kimlik bilgisini diskte bırakır',
    ihlal: 'kimlik-bilgisi:derleme',
    boz: (m) => isteDegistir(m, 'derleme', KIMLIK_SATIRI, '          persist-credentials: true'),
  },
  {
    ad: 'taslağın kaynak adımı kimlik bilgisini diskte bırakır',
    ihlal: 'kimlik-bilgisi:taslak',
    boz: (m) => isteDegistir(m, 'taslak', KIMLIK_SATIRI, '          persist-credentials: true'),
  },
  {
    ad: 'taslağın kaynak adımının seçeneği kalkar',
    ihlal: 'kimlik-bilgisi:taslak',
    boz: (m) => isteDegistir(m, 'taslak', /^ {8}with:\n {10}persist-credentials: false\n/m, ''),
  },
  { ad: 'taslak işinde Node sürümü değişir', ihlal: 'secenek:taslak:Node', boz: (m) => isteDegistir(m, 'taslak', 'node-version: 24', 'node-version: 22') },
  {
    ad: 'taslak işinde Node seçeneği eklenir',
    ihlal: 'secenek:taslak:Node',
    boz: (m) => isteDegistir(m, 'taslak', 'node-version: 24', 'node-version: 24\n          check-latest: true'),
  },
  { ad: 'eylem ana sürüm etiketine döner', ihlal: 'eylem:actions/checkout@v7', boz: (m) => degistir(m, /actions\/checkout@\S+ # \S+/, 'actions/checkout@v7') },
  {
    ad: 'eylemin özeti değişir',
    ihlal: 'eylem:actions/setup-node@0000000000000000000000000000000000000000 # v7.2.0',
    boz: (m) => degistir(m, /actions\/setup-node@[0-9a-f]{40}/, 'actions/setup-node@0000000000000000000000000000000000000000'),
  },
  {
    ad: 'eylemin sürüm yorumu kalkar',
    ihlal: 'eylem:actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1',
    boz: (m) => degistir(m, ' # v7.0.1', ''),
  },
  {
    ad: 'çıktı yükleme eylemi ana sürüm etiketine döner',
    ihlal: 'eylem:actions/upload-artifact@v7',
    boz: (m) => degistir(m, /actions\/upload-artifact@\S+ # \S+/, 'actions/upload-artifact@v7'),
  },
  {
    ad: 'çıktı indirme eyleminin özeti değişir',
    ihlal: 'eylem:actions/download-artifact@0000000000000000000000000000000000000000 # v8.0.2',
    boz: (m) => degistir(m, /actions\/download-artifact@[0-9a-f]{40}/, 'actions/download-artifact@0000000000000000000000000000000000000000'),
  },
  {
    ad: 'paket çıktısı adımı indirme eylemine döner',
    ihlal: 'eylem-yeri:Paket çıktısı',
    boz: (m) => degistir(m, /actions\/upload-artifact@\S+ # \S+/, 'actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333 # v8.0.2'),
  },
  {
    ad: 'listede olmayan eylem eklenir',
    ihlal: 'eylem:baska/eylem@1111111111111111111111111111111111111111 # v1.0.0',
    boz: (m) => ekle(m, '      - uses: baska/eylem@1111111111111111111111111111111111111111 # v1.0.0'),
  },
  {
    ad: 'paket çıktısı paket klasörünün tamamını yükler',
    ihlal: 'paket-cikti-klasor',
    boz: (m) => degistir(m, `          path: |\n${CIKTI_YOLLARI.map((y) => `            ${y}\n`).join('')}`, `          path: ${PAKET_KLASORU}\n`),
  },
  {
    ad: 'paket çıktısı klasör kalıbıyla yükler',
    ihlal: 'paket-cikti-klasor',
    boz: (m) => degistir(m, `          path: |\n${CIKTI_YOLLARI.map((y) => `            ${y}\n`).join('')}`, `          path: ${PAKET_KLASORU}/**\n`),
  },
  {
    ad: 'paket çıktısına açılmış program klasörü eklenir',
    ihlal: 'paket-cikti-yolu',
    boz: (m) => degistir(m, `            ${PAKET_KLASORU}/latest.yml\n`, `            ${PAKET_KLASORU}/latest.yml\n            ${PAKET_KLASORU}/win-unpacked/**\n`),
  },
  { ad: 'paket çıktısından latest.yml düşer', ihlal: 'paket-cikti-yolu', boz: (m) => degistir(m, `            ${PAKET_KLASORU}/latest.yml\n`, '') },
  {
    ad: 'paket çıktısı bulunamazsa yalnız uyarır',
    ihlal: 'secenek:derleme:Paket çıktısı',
    boz: (m) => degistir(m, 'if-no-files-found: error', 'if-no-files-found: warn'),
  },
  { ad: 'paket çıktısı doksan gün saklanır', ihlal: 'secenek:derleme:Paket çıktısı', boz: (m) => degistir(m, 'retention-days: 1', 'retention-days: 90') },
  { ad: 'paket çıktısı sıkıştırılır', ihlal: 'secenek:derleme:Paket çıktısı', boz: (m) => degistir(m, 'compression-level: 0', 'compression-level: 6') },
  { ad: 'paket çıktısının adı değişir', ihlal: 'secenek:derleme:Paket çıktısı', boz: (m) => isteDegistir(m, 'derleme', 'name: kurucu', 'name: kurulum') },
  { ad: 'indirilen çıktının adı değişir', ihlal: 'secenek:taslak:Paket çıktısını al', boz: (m) => isteDegistir(m, 'taslak', 'name: kurucu', 'name: kurulum') },
  {
    ad: 'paket çıktısı başka klasöre iner',
    ihlal: 'secenek:taslak:Paket çıktısını al',
    boz: (m) => degistir(m, `          path: ${PAKET_KLASORU}\n`, '          path: apps/desktop\n'),
  },
  {
    ad: 'jeton bağımlılık adımına da verilir',
    ihlal: 'jeton-adimi:derleme',
    boz: (m) => degistir(m, 'name: Masaüstü bağımlılıkları\n', `name: Masaüstü bağımlılıkları\n        env:\n${JETON_SATIRI}\n`),
  },
  {
    ad: 'jeton paketleme adımına da verilir',
    ihlal: 'jeton-sayisi',
    boz: (m) => degistir(m, 'name: Paketleme\n', `name: Paketleme\n        env:\n${JETON_SATIRI}\n`),
  },
  {
    ad: 'jeton ön denetimden paket çıktısı adımına taşınır',
    ihlal: 'derleme-gizli-env',
    boz: (m) =>
      degistir(jetonuKaldir(m, 'node arac/yayim.ts on-denetim'), 'name: Paket çıktısı\n', `name: Paket çıktısı\n        env:\n${JETON_SATIRI}\n`),
  },
  {
    ad: 'jeton derleme işinin ortamına taşınır',
    ihlal: 'derleme-gizli-env',
    boz: (m) =>
      isteDegistir(jetonuKaldir(m, 'node arac/yayim.ts on-denetim'), 'derleme', /^ {4}timeout-minutes: \d+\n/m, `    timeout-minutes: 30\n    env:\n${JETON_SATIRI.slice(4)}\n`),
  },
  {
    ad: 'jeton taslak işinin ortamına taşınır',
    ihlal: 'jeton-adimi:taslak',
    boz: (m) =>
      isteDegistir(jetonuKaldir(m, 'node arac/yayim.ts taslak'), 'taslak', /^ {4}timeout-minutes: \d+\n/m, `    timeout-minutes: 10\n    env:\n${JETON_SATIRI.slice(4)}\n`),
  },
  {
    ad: 'ön denetimden önce komut koşar',
    ihlal: 'jeton-oncesi-run',
    boz: (m) => degistir(m, '      - name: Ön denetim\n', '      - name: Hazırlık\n        run: npm ci\n      - name: Ön denetim\n'),
  },
  {
    ad: 'ön denetim arayüz derlemesinden sonraya kayar',
    ihlal: 'jeton-oncesi-run',
    boz: (m) => {
      const onDenetim = adimiBul(m, 'derleme', 'Ön denetim');
      const arayuz = adimiBul(m, 'derleme', 'Arayüz derlemesi');
      return degistir(degistir(m, `${onDenetim}\n`, ''), arayuz, `${arayuz}\n${onDenetim}`);
    },
  },
  { ad: 'jeton başka adla verilir', ihlal: 'jeton-bicim', boz: (m) => degistir(m, JETON_SATIRI, JETON_SATIRI.replace('GH_TOKEN', 'JETON')) },
  { ad: 'başka gizli değer okunur', ihlal: 'jeton-bicim', boz: (m) => degistir(m, JETON_SATIRI, JETON_SATIRI.replace('GITHUB_TOKEN', ESKI_JETON_ADI)) },
  {
    ad: 'jeton github bağlamından okunur',
    ihlal: 'yasak:github.token',
    boz: (m) => degistir(m, JETON_SATIRI, JETON_SATIRI.replace('secrets.GITHUB_TOKEN', 'github.token')),
  },
  {
    ad: 'jeton komut satırına girer',
    ihlal: 'run-ifade',
    boz: (m) => degistir(m, 'run: node arac/yayim.ts on-denetim', 'run: node arac/yayim.ts on-denetim ${{ github.ref }}'),
  },
  ...YASAKLAR.map((yasak) => ({
    ad: `yasak: ${yasak.ad}`,
    ihlal: `yasak:${yasak.ad}`,
    boz: (m: string): string => ekle(m, yasak.ornek),
  })),
  { ad: 'sekme karakteri girer', ihlal: 'sekme', boz: (m) => degistir(m, 'name: yayim', 'name:\tyayim') },
];

describe('YH-4 yayım iş akışı bekçisi', () => {
  it('YH-4 gerçek iş akışı A1, A3 ve ek paket kurallarına uyar', () => {
    expect(GERCEK_IHLALLER).toEqual([]);
  });

  it('YH-4 çözümleyici kör değil: iki iş, sekiz ve dört adım, iki jetonlu adım, altı eylem, üç paket yolu bulunur', () => {
    const isler = isleriAyir(IS_AKISI);
    expect(isler.map((i) => i.ad)).toEqual(['derleme', 'taslak']);
    expect(isler.map((i) => i.adimlar.length)).toEqual([8, 4]);
    const adimlar = isler.flatMap((i) => i.adimlar);
    expect(adimlar.filter((a) => a.metin.includes(JETON_SATIRI))).toHaveLength(2);
    expect(adimlar.filter((a) => a.eylem !== undefined)).toHaveLength(6);
    expect(yollar(secenekler(adimiBul(IS_AKISI, 'derleme', 'Paket çıktısı')))).toEqual(CIKTI_YOLLARI);
    expect(isler[1]?.ust).toMatch(/^ {4}needs: derleme$/m);
  });

  it.each(BOZUK_ORNEKLER.map((o) => [o.ad, o] as const))('YH-4 bozulmuş örnek kırmızıdır: %s', (_ad, ornek) => {
    expect(GERCEK_IHLALLER).not.toContain(ornek.ihlal);
    expect(denetle({ ...GERCEK, isAkisi: ornek.boz(GERCEK.isAkisi) })).toContain(ornek.ihlal);
  });
});

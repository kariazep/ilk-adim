// Ana süreç bekçisi (Y6-3 kartı P2, kurallar B1 … B5 ve kör tarama). Her kural metin alan saf bir işlevdir; önce
// örnek metinle KIRMIZI görülür, sonra `src/` ağacına uygulanır. Ağaç özyinelemeli taranır: sonradan gelen
// klasörler (ör. `src/ana/kopruler`) kendiliğinden girer.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { KANALLAR } from '../src/ana/kopru-kanallari.ts';
import { testKipiDegeri } from '../src/cekirdek/disk-sifreleme/test-kipi.ts';

const KOK = path.resolve(import.meta.dirname, '..');
const SRC = path.join(KOK, 'src');
const ONYUKLEME = path.join(SRC, 'onyukleme', 'onyukleme.cts');

// ---------------------------------------------------------------------------------------------------------------
// Kurallar (saf)

/** B1: `electron`ın çalışma zamanında ithal edildiği ifadeler (`import type` / `export type` serbest). */
function electronCalismaZamaniIthalleri(metin: string): string[] {
  const desenler = [
    /^\s*(?:import|export)\s+(?!type\s)(?:(?!\bfrom\b)[^;])*?\bfrom\s*['"]electron['"]/gm,
    /^\s*import\s*['"]electron['"]/gm,
    /\bimport\s*\(\s*['"]electron['"]\s*\)/g,
    /\brequire\s*\(\s*['"]electron['"]\s*\)/g,
  ];
  return desenler.flatMap((d) => [...metin.matchAll(d)].map((m) => m[0].trim()));
}

/** B2: metinde `process.env` erişimi var mı. */
function processEnvVarMi(metin: string): boolean {
  return /\bprocess\s*(?:\.\s*env\b|\[\s*['"]env['"]\s*\])/.test(metin);
}

/**
 * B2: izinli olmayan `ILKADIM_` önekli adlar. İzinli: ortam değişkeni `ILKADIM_VERI` ile kartın kabuk sözleşmesindeki
 * iki hata işareti (`ILKADIM_VERI_YOK`, `ILKADIM_WEB_YOK`; P3 açılış sırası 1 ve 6) — bunlar ortam adı değil,
 * stderr'e yazılan işarettir. Y6-7 kartı G4: disk şifrelemesi test kipi `ILKADIM_DISK_SIFRELEME` (K-Y6-9'un onaylı
 * istisnası); `src` ağacında yalnız `cekirdek/disk-sifreleme/test-kipi.ts` içinde geçer ve paketliyken okunmaz.
 */
const TEST_KIPI_ADI = 'ILKADIM_DISK_SIFRELEME';
const TEST_KIPI_DOSYASI = 'cekirdek/disk-sifreleme/test-kipi.ts';
// Y8-5 kartı G13 (K-Y8-24 (a)): güncelleme test kipi; `src` ağacında yalnız `cekirdek/guncelleme/test-kipi.ts` içinde.
const GUNCELLEME_TEST_ADI = 'ILKADIM_GUNCELLEME_ADRESI';
const GUNCELLEME_TEST_DOSYASI = 'cekirdek/guncelleme/test-kipi.ts';
const IZINLI_ILKADIM_ADLARI = new Set([
  'ILKADIM_VERI',
  'ILKADIM_VERI_YOK',
  'ILKADIM_WEB_YOK',
  TEST_KIPI_ADI,
  GUNCELLEME_TEST_ADI,
]);
function yasakIlkadimAdlari(metin: string): string[] {
  return [...metin.matchAll(/\bILKADIM_[A-Za-z0-9_]+/g)].map((m) => m[0]).filter((ad) => !IZINLI_ILKADIM_ADLARI.has(ad));
}

/** Y8-5 kartı G8, L-13: `electron-updater`ın geçtiği ifadeler, durağan ve dinamik ithal ayrı (`import type` dahil). */
function guncelleyiciIthalleri(metin: string): { duragan: string[]; dinamik: string[] } {
  const duragan = [
    /^\s*(?:import|export)\s+(?:(?!\bfrom\b)[^;])*?\bfrom\s*['"]electron-updater(?:\/[^'"]*)?['"]/gm,
    /^\s*import\s*['"]electron-updater(?:\/[^'"]*)?['"]/gm,
    /\brequire\s*\(\s*['"]electron-updater(?:\/[^'"]*)?['"]\s*\)/g,
  ].flatMap((d) => [...metin.matchAll(d)].map((m) => m[0].trim()));
  const dinamik = [...metin.matchAll(/\bimport\s*\(\s*['"]electron-updater['"]\s*\)/g)].map((m) => m[0]);
  return { duragan, dinamik };
}

/** Satırdaki dize sabitleri (tek, çift tırnak ve ters tırnak); ters tırnakta `${…}` parçaları atılır. */
function dizeSabitleri(parca: string): string[] {
  return [...parca.matchAll(/(['"`])((?:\\.|(?!\1).)*)\1/g)].map((m) =>
    m[1] === '`' ? m[2].replace(/\$\{[^}]*\}/g, '') : m[2],
  );
}
const HARF = /\p{L}/u;

/** B3: kullanıcıya görünen alanda tırnaklı düz metin taşıyan satırlar (metin `ANA_MESAJLAR`dan gelmeli). */
function duzMetinSatirlari(metin: string): string[] {
  const bulunan: string[] = [];
  for (const satir of metin.split(/\r?\n/)) {
    const parcalar: string[] = [];
    for (const m of satir.matchAll(/\b(?:message|detail|title)\s*:\s*((['"`])(?:\\.|(?!\2).)*\2)/g)) parcalar.push(m[1]);
    for (const m of satir.matchAll(/\bbuttons\s*:\s*\[([^\]]*)/g)) parcalar.push(m[1]);
    for (const m of satir.matchAll(/\bshowErrorBox\s*\(([^)]*)/g)) parcalar.push(m[1]);
    if (parcalar.some((p) => dizeSabitleri(p).some((d) => HARF.test(d)))) bulunan.push(satir.trim());
  }
  return bulunan;
}

/** B4: preload kaynağındaki `'ilkadim:…'` kanal adları (tekrarsız, sıralı). */
function onyuklemeKanallari(metin: string): string[] {
  return [...new Set([...metin.matchAll(/(['"`])(ilkadim:[^'"`]*)\1/g)].map((m) => m[2]))].sort();
}

/** B4: `require(` çağrıları (ham metin). */
function requireCagrilari(metin: string): string[] {
  return [...metin.matchAll(/\brequire\s*\([^)]*\)?/g)].map((m) => m[0]);
}

/** B4: preload'un etkinlik dinleyicisini bağladığı olay adları (`for (const tur of […])` listesi, sırasıyla). */
function etkinlikOlaylari(metin: string): string[] {
  const liste = /for \(const tur of \[([^\]]*)\]\)/.exec(metin)?.[1] ?? '';
  return dizeSabitleri(liste);
}

/** B5: güvenliği gevşeten pencere ayarları ve geliştirici aracı açılışı. */
function yasakAyarlar(metin: string): string[] {
  const desenler = [
    /\bnodeIntegration\w*\s*:\s*true\b/g,
    /\bsandbox\s*:\s*false\b/g,
    /\bcontextIsolation\s*:\s*false\b/g,
    /\bwebSecurity\s*:\s*false\b/g,
    /\ballowRunningInsecureContent\b/g,
    /\bopenDevTools\s*\(/g,
  ];
  return desenler.flatMap((d) => [...metin.matchAll(d)].map((m) => m[0]));
}

// ---------------------------------------------------------------------------------------------------------------
// Tarama

const KAYNAK_UZANTILARI = new Set(['.ts', '.cts', '.mts']);

/** Klasör altındaki kaynak dosyalar (özyinelemeli, depo köküne göre değil `src`e göre göreli, `/` ayraçlı). */
function kaynaklar(klasor: string): string[] {
  if (!fs.existsSync(klasor)) return [];
  return fs
    .readdirSync(klasor, { recursive: true, withFileTypes: true })
    .filter((g) => g.isFile() && KAYNAK_UZANTILARI.has(path.extname(g.name)))
    .map((g) => path.relative(SRC, path.join(g.parentPath, g.name)).split(path.sep).join('/'))
    .sort();
}

function oku(goreli: string): string {
  return fs.readFileSync(path.join(SRC, goreli), 'utf8');
}

function ihlaller(dosyalar: string[], kural: (metin: string) => string[] | boolean): string[] {
  return dosyalar.flatMap((d) => {
    const sonuc = kural(oku(d));
    if (sonuc === true) return [d];
    if (Array.isArray(sonuc)) return sonuc.map((s) => `${d}: ${s}`);
    return [];
  });
}

// ---------------------------------------------------------------------------------------------------------------

describe('ana-bekcisi kuralları (kırmızı ve yeşil örnekler)', () => {
  it('B1: çalışma zamanı electron ithali yakalanır; import type serbest', () => {
    expect(electronCalismaZamaniIthalleri("import { app } from 'electron';")).toHaveLength(1);
    expect(electronCalismaZamaniIthalleri("import {\n  app,\n  BrowserWindow,\n} from 'electron';")).toHaveLength(1);
    expect(electronCalismaZamaniIthalleri("import electron from \"electron\";")).toHaveLength(1);
    expect(electronCalismaZamaniIthalleri("import 'electron';")).toHaveLength(1);
    expect(electronCalismaZamaniIthalleri("const e = await import('electron');")).toHaveLength(1);
    expect(electronCalismaZamaniIthalleri("const e = require('electron');")).toHaveLength(1);
    expect(electronCalismaZamaniIthalleri("export { app } from 'electron';")).toHaveLength(1);
    expect(electronCalismaZamaniIthalleri("import type { App } from 'electron';")).toEqual([]);
    expect(electronCalismaZamaniIthalleri("export type { App } from 'electron';")).toEqual([]);
    expect(
      electronCalismaZamaniIthalleri("import { x } from './x.ts';\nimport type { App } from 'electron';"),
    ).toEqual([]);
  });

  it('B2: process.env ve izinsiz ILKADIM_ adı yakalanır', () => {
    expect(processEnvVarMi('const a = process.env.X;')).toBe(true);
    expect(processEnvVarMi("const a = process['env'];")).toBe(true);
    expect(processEnvVarMi('const a = process.argv;')).toBe(false);
    expect(yasakIlkadimAdlari("const k = ortam.ILKADIM_TEST_KIPI;")).toEqual(['ILKADIM_TEST_KIPI']);
    expect(yasakIlkadimAdlari("if (process.env.ILKADIM_E2E) {}")).toEqual(['ILKADIM_E2E']);
    expect(yasakIlkadimAdlari("ortam.ILKADIM_VERI; console.error('ILKADIM_VERI_YOK'); 'ILKADIM_WEB_YOK'")).toEqual([]);
    expect(yasakIlkadimAdlari("const a = 'ILKADIM_GUNCELLEME_ADRESI';")).toEqual([]);
    expect(yasakIlkadimAdlari("const a = 'ILKADIM_GUNCELLEME_ADRES';")).toEqual(['ILKADIM_GUNCELLEME_ADRES']);
  });

  it('YG-1 (Y8-5 L-13): electron-updater ithalleri durağan ve dinamik olarak ayrı yakalanır', () => {
    expect(guncelleyiciIthalleri("import { autoUpdater } from 'electron-updater';").duragan).toHaveLength(1);
    expect(guncelleyiciIthalleri("import type { AppUpdater } from 'electron-updater';").duragan).toHaveLength(1);
    expect(guncelleyiciIthalleri("import x from \"electron-updater/out/main\";").duragan).toHaveLength(1);
    expect(guncelleyiciIthalleri("import 'electron-updater';").duragan).toHaveLength(1);
    expect(guncelleyiciIthalleri("const u = require('electron-updater');").duragan).toHaveLength(1);
    expect(guncelleyiciIthalleri("const u = await import('electron-updater');")).toEqual({
      duragan: [],
      dinamik: ["import('electron-updater')"],
    });
    expect(guncelleyiciIthalleri("import { app } from 'electron';")).toEqual({ duragan: [], dinamik: [] });
    expect(guncelleyiciIthalleri("export const GUNCELLEME_OTURUM_BOLUMU = 'electron-updater';")).toEqual({
      duragan: [],
      dinamik: [],
    });
  });

  it('B3: görünen alanlarda tırnaklı düz metin yakalanır; ANA_MESAJLAR serbest', () => {
    expect(duzMetinSatirlari("dialog.showMessageBoxSync({ message: 'Emin misiniz?' });")).toHaveLength(1);
    expect(duzMetinSatirlari('  detail: "Ayrıntı",')).toHaveLength(1);
    expect(duzMetinSatirlari('  title: `Kaydet ${ad}`,')).toHaveLength(1);
    expect(duzMetinSatirlari("  buttons: [ANA_MESAJLAR.tamam, 'Vazgeç'],")).toHaveLength(1);
    expect(duzMetinSatirlari("dialog.showErrorBox(ANA_MESAJLAR.hata.baslik, 'Bir hata');")).toHaveLength(1);
    expect(duzMetinSatirlari("dialog.showErrorBox('Hata', ANA_MESAJLAR.hata.beklenmeyen);")).toHaveLength(1);
    expect(
      duzMetinSatirlari(
        [
          "dialog.showMessageBoxSync(p, { type: 'warning', message: ANA_MESAJLAR.kapatmaOnayi.mesaj,",
          '  detail: ANA_MESAJLAR.kapatmaOnayi.ayrinti, buttons: [m.kal, m.cik], title: girdi.baslik });',
          'dialog.showErrorBox(ANA_MESAJLAR.hata.baslik, ANA_MESAJLAR.hata.arayuzYok);',
          '  title: `${ANA_MESAJLAR.uygulamaAdi}`,',
          "  message: '',",
        ].join('\n'),
      ),
    ).toEqual([]);
  });

  it('B4: kanal adları ve require çağrıları okunur', () => {
    const ornek = "const { contextBridge } = require('electron');\nipcRenderer.invoke('ilkadim:pdf-kaydet', x);";
    expect(onyuklemeKanallari(ornek)).toEqual(['ilkadim:pdf-kaydet']);
    expect(requireCagrilari(ornek)).toEqual(["require('electron')"]);
    const kirmizi = "const yol = require('node:path');\nconst e = require('electron');\ninvoke('ilkadim:yeni-kanal')";
    expect(requireCagrilari(kirmizi)).toHaveLength(2);
    expect(onyuklemeKanallari(kirmizi)).not.toEqual(Object.values(KANALLAR).sort());
  });

  it('B5: güvenliği gevşeten ayarlar yakalanır', () => {
    for (const k of [
      'nodeIntegration: true',
      'nodeIntegrationInSubFrames: true',
      'sandbox: false',
      'contextIsolation:false',
      'webSecurity: false',
      'allowRunningInsecureContent: false',
      'win.webContents.openDevTools();',
    ]) {
      expect(yasakAyarlar(k), k).toHaveLength(1);
    }
    expect(yasakAyarlar('sandbox: true, contextIsolation: true, nodeIntegration: false, devTools: !paketli')).toEqual([]);
  });

  it('kör tarama: boş klasörde 0 dosya bulunur (sayım sigortası kendini sınar)', () => {
    expect(kaynaklar(path.join(SRC, 'olmayan-klasor'))).toEqual([]);
  });
});

describe('ana-bekcisi (src ağacı)', () => {
  const ana = kaynaklar(path.join(SRC, 'ana'));
  const cekirdek = kaynaklar(path.join(SRC, 'cekirdek'));
  const onyukleme = kaynaklar(path.join(SRC, 'onyukleme'));
  const tum = kaynaklar(SRC);

  it('kör tarama: src/ana, src/cekirdek ve src/onyukleme altında taranan dosya var', () => {
    expect(ana.length, 'src/ana').toBeGreaterThan(0);
    expect(cekirdek.length, 'src/cekirdek').toBeGreaterThan(0);
    expect(onyukleme.length, 'src/onyukleme').toBeGreaterThan(0);
  });

  it('B1: saf katmanlar electronı çalışma zamanında ithal etmez', () => {
    const saf = tum.filter(
      (d) =>
        d.startsWith('cekirdek/') || d.startsWith('mesajlar/') || d.startsWith('ana/kurallar/') || d === 'ana/guvenli-depo.ts',
    );
    expect(ihlaller(saf, electronCalismaZamaniIthalleri)).toEqual([]);
  });

  it('B1 (Y7-1 kartı A2): src/cekirdek/dosyalar electronı ithal etmez (import type dahil)', () => {
    const dosyalar = kaynaklar(path.join(SRC, 'cekirdek', 'dosyalar'));
    expect(dosyalar.length, 'src/cekirdek/dosyalar').toBeGreaterThan(0);
    expect(ihlaller(dosyalar, (metin) => /['"]electron['"]/.test(metin))).toEqual([]);
  });

  it('B2: src/ana ve src/onyukleme altında process.env yalnız giris.ts içinde', () => {
    const dosyalar = [...ana, ...onyukleme].filter((d) => d !== 'ana/giris.ts');
    expect(ihlaller(dosyalar, processEnvVarMi)).toEqual([]);
  });

  it('B2: src ağacında ILKADIM_VERI dışında ILKADIM_ önekli ad yok (test kapısı yok, G6)', () => {
    expect(ihlaller(tum, yasakIlkadimAdlari)).toEqual([]);
  });

  it('B2 (Y6-7 G4): ILKADIM_DISK_SIFRELEME src ağacında yalnız test-kipi.ts içinde geçer', () => {
    expect(tum).toContain(TEST_KIPI_DOSYASI);
    expect(tum.filter((d) => oku(d).includes(TEST_KIPI_ADI))).toEqual([TEST_KIPI_DOSYASI]);
  });

  it('B2 (Y6-7 G4): testKipiDegeri paketliyken her girdide null döner ve ortamı okumaz', () => {
    const okunan: Array<string | symbol> = [];
    const ortamlar: NodeJS.ProcessEnv[] = [
      {},
      ...['acik', 'kapali', 'okunamiyor', '', 'baska'].map((deger) => ({ [TEST_KIPI_ADI]: deger })),
      new Proxy<NodeJS.ProcessEnv>(
        { [TEST_KIPI_ADI]: 'acik' },
        {
          get: (h, a) => (okunan.push(a), Reflect.get(h, a)),
          has: (h, a) => (okunan.push(a), Reflect.has(h, a)),
          ownKeys: (h) => (okunan.push('ownKeys'), Reflect.ownKeys(h)),
        },
      ),
    ];
    for (const ortam of ortamlar) expect(testKipiDegeri({ paketli: true, ortam })).toBeNull();
    expect(okunan).toEqual([]);
  });

  it('B2 (Y8-5 G13): ILKADIM_GUNCELLEME_ADRESI src ağacında yalnız cekirdek/guncelleme/test-kipi.ts içinde geçer', () => {
    expect(tum).toContain(GUNCELLEME_TEST_DOSYASI);
    expect(tum.filter((d) => oku(d).includes(GUNCELLEME_TEST_ADI))).toEqual([GUNCELLEME_TEST_DOSYASI]);
  });

  it('YG-1 (Y8-5 G8, L-13): electron-updater src ağacında yalnız ana/guncelleyici.ts içinde ve yalnız dinamik ithalle', () => {
    expect(tum).toContain('ana/guncelleyici.ts');
    // Ölçülen ithaldir (durağan ya da dinamik); oturum bölümünün adı olan düz dize (`oturum-kurallari.ts`) ithal değildir.
    const gecenler = tum.filter((d) => {
      const { duragan, dinamik } = guncelleyiciIthalleri(oku(d));
      return duragan.length + dinamik.length > 0;
    });
    expect(gecenler).toEqual(['ana/guncelleyici.ts']);
    const { duragan, dinamik } = guncelleyiciIthalleri(oku('ana/guncelleyici.ts'));
    expect(duragan).toEqual([]);
    expect(dinamik).toHaveLength(1);
  });

  it('B3: src/ana altında görünen alanlarda düz metin yok', () => {
    expect(ihlaller(ana, duzMetinSatirlari)).toEqual([]);
  });

  it('B4: preload kanalları KANALLAR ile birebir; tek require ve o da electron', () => {
    expect(fs.existsSync(ONYUKLEME), 'src/onyukleme/onyukleme.cts yok').toBe(true);
    const metin = fs.readFileSync(ONYUKLEME, 'utf8');
    expect(onyuklemeKanallari(metin)).toEqual([...new Set(Object.values(KANALLAR))].sort());
    expect(requireCagrilari(metin)).toEqual(["require('electron')"]);
  });

  it('B4 (Y7-4 kartı A3; Y7-5 kartı A1; Y8-3, Y8-4 ve Y8-5 kartı A1): etkinlik dört girdi olayı ve Sahne olayıyla bildirilir; kanal kümesi 41', () => {
    const metin = fs.readFileSync(ONYUKLEME, 'utf8');
    expect(etkinlikOlaylari(metin)).toEqual(['keydown', 'pointerdown', 'pointermove', 'wheel', 'ilkadim-etkinlik']);
    expect(Object.keys(KANALLAR)).toHaveLength(41);
    expect(new Set(Object.values(KANALLAR)).size).toBe(41);
  });

  it('YÇ-1 (Y8-3 kartı A1): her kanalın ana süreçte tek işleyicisi var', () => {
    // Kanal adı yalnız işleyicisi bağlanırken kodda geçer (doğrudan `ipcMain.handle` / `ipcMain.on` ya da köprünün
    // kendi sarmalayıcısıyla): yorum satırları atılınca src/ana altında (tanım dosyası dışında) her `KANALLAR.<ad>`
    // tam bir kez bulunur. İkinci kayıt ya da kaydı unutulmuş kanal bu listeyi bozar.
    const kod = (metin: string): string =>
      metin
        .split(/\r?\n/)
        .filter((s) => !/^\s*(?:\/\/|\*|\/\*)/.test(s))
        .join('\n');
    const gecenler = ana
      .filter((d) => d !== 'ana/kopru-kanallari.ts')
      .flatMap((d) => [...kod(oku(d)).matchAll(/\bKANALLAR\.(\w+)/g)].map((m) => m[1]))
      .sort();
    expect(gecenler).toEqual(Object.keys(KANALLAR).sort());
  });

  it('B5: src ağacında güvenliği gevşeten ayar yok', () => {
    expect(ihlaller(tum, yasakAyarlar)).toEqual([]);
  });
});

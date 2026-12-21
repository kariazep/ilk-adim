// Paket yerleşim bekçisi (Y6-8 kartı P1 kabul 6, G1, G2, G3; Review Focus RF-2): electron-builder.yml'in ek kaynakları
// yollariCoz'un paketli dalının beklediği altı klasör adıyla birebir; uygulama dosyaları yalnız dist ve package.json;
// kurucu kullanıcı başına ve asgari. Beklenen adlar ELLE yazılmaz, yollariCoz çıktısından türetilir.
// Y8-5 kartı GN-4: yayım bloğu ZORUNLUDUR (sağlayıcı github, sahip ve depo GUNCELLEME_DEPOSU ile aynı) ve paket betiği
// `--publish never` taşır (kartın on ikinci lider kararı: yüklemeyi yayım hattı yapar, paketleme kendiliğinden yükleme
// denemez).
// Y8-6 kartı KU-5: kurucunun lisans sayfası (`nsis.license`) ve kaldırma kancaları (`nsis.include`) bağlıdır; lisans notu
// kurulum klasörüne `extraFiles` kaydıyla girer (Y8-8b kartı A3: kökteki LICENSE de aynı anahtarla, LICENSE adıyla;
// `extraFiles` tam bu iki kayıttır); installer.nsh'deki indirme önbelleği adı electron-builder'in
// güncelleyiciye verdiği adla (`extraMetadata.name` küçük harf + `-updater`) aynıdır; paket-sonraki de `--publish never`
// taşır.
// YAML paketi yok: dosya satır satır okunur (sigorta-bekcisi ile aynı yaklaşım).
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { yollariCoz } from '../src/cekirdek/yollar.ts';
import { GUNCELLEME_DEPOSU } from '../src/cekirdek/guncelleme/depo.ts';
import { yerlesimTablosu } from '../arac/paket-kurallari.ts';
import { paketSonrakiArgumanlari } from '../arac/paket-sonraki.ts';

const MASAUSTU = path.resolve(import.meta.dirname, '..');
const YML = path.join(MASAUSTU, 'electron-builder.yml');
const PAKET_JSON = path.join(MASAUSTU, 'package.json');
const KURUCU_NSH = path.join(MASAUSTU, 'kurucu', 'installer.nsh');

interface Ekler {
  nsh: string; // kurucu/installer.nsh metni
  sonraki: readonly string[]; // paket-sonraki'nin electron-builder argümanları
}

function gercekEkler(): Ekler {
  return { nsh: fs.readFileSync(KURUCU_NSH, 'utf8'), sonraki: paketSonrakiArgumanlari('0.9.0') };
}

/** package.json'daki `paket` betiği. */
function paketBetigi(): string {
  const paket = JSON.parse(fs.readFileSync(PAKET_JSON, 'utf8')) as { scripts?: Record<string, string> };
  return paket.scripts?.paket ?? '';
}

/** yollariCoz paketli dalının kaynak köküne göre beklediği klasör adları, sıralı. */
function beklenenAdlar(): string[] {
  const kok = path.join(MASAUSTU, 'sahte-resources');
  const y = yollariCoz({ paketli: true, kaynakKoku: kok, ortam: { ProgramData: 'C:\\ProgramData' } });
  return [y.pgKoku, path.dirname(y.postgrestExe), y.taklitDizini, y.gocDizini, y.webDizini, path.dirname(y.nobetciExe)]
    .map((yol) => path.relative(kok, yol))
    .sort();
}

interface Satir {
  girinti: number;
  metin: string;
}

/** Yorumsuz, boş olmayan satırlar. */
function satirlar(metin: string): Satir[] {
  return metin
    .split(/\r?\n/)
    .map((ham) => ham.replace(/\s+#.*$/, ''))
    .filter((ham) => ham.trim() !== '' && !ham.trim().startsWith('#'))
    .map((ham) => ({ girinti: ham.length - ham.trimStart().length, metin: ham.trim() }));
}

/** En üst düzey `ad:` anahtarının altındaki girintili satırlar; anahtar yoksa null. */
function blok(metin: string, ad: string): Satir[] | null {
  const tum = satirlar(metin);
  const bas = tum.findIndex((s) => s.girinti === 0 && new RegExp(`^${ad}:`).test(s.metin));
  if (bas === -1) return null;
  const sonuc: Satir[] = [];
  for (const s of tum.slice(bas + 1)) {
    if (s.girinti === 0) break;
    sonuc.push(s);
  }
  return sonuc;
}

function degeriTemizle(deger: string): string {
  return deger.trim().replace(/^["']|["']$/g, '');
}

/** Bloğun en dış düzeyindeki `anahtar: değer` çiftleri. */
function anahtarlar(b: Satir[] | null): Record<string, string> {
  if (b === null || b.length === 0) return {};
  const dis = Math.min(...b.map((s) => s.girinti));
  const sonuc: Record<string, string> = {};
  for (const s of b) {
    const m = /^([A-Za-z0-9]+):\s*(.*)$/.exec(s.metin);
    if (s.girinti === dis && m) sonuc[m[1]] = degeriTemizle(m[2]);
  }
  return sonuc;
}

/** `- değer` öğeleri. */
function liste(b: Satir[] | null): string[] {
  return (b ?? []).filter((s) => s.metin.startsWith('- ')).map((s) => degeriTemizle(s.metin.slice(2)));
}

/** `- from: a` / `to: b` öğeleri. */
function ekKaynaklar(b: Satir[] | null): Array<{ from?: string; to?: string }> {
  const sonuc: Array<Record<string, string>> = [];
  for (const s of b ?? []) {
    const oge = s.metin.startsWith('- ');
    const m = /^(?:- )?([A-Za-z]+):\s*(.*)$/.exec(s.metin);
    if (oge) sonuc.push({});
    if (m && sonuc.length > 0) sonuc[sonuc.length - 1][m[1]] = degeriTemizle(m[2]);
  }
  return sonuc;
}

interface Bulgu {
  ad: string;
  sorun: string;
}

/** Ayarın karta (Y6-8 G1 – G3, Y8-5 GN-4, Y8-6 KU-5) ve yerleşim sözleşmesine aykırı her yeri. */
function denetle(metin: string, adlar: readonly string[], betik: string, ek: Ekler = gercekEkler()): Bulgu[] {
  const bulgular: Bulgu[] = [];
  const ekle = (ad: string, sorun: string): void => {
    bulgular.push({ ad, sorun });
  };

  const kaynaklar = ekKaynaklar(blok(metin, 'extraResources'));
  const hedefler = kaynaklar.map((k) => k.to ?? '').sort();
  if (hedefler.join(',') !== [...adlar].sort().join(',')) ekle('extraResources', `hedefler ${hedefler.join(',')}`);
  for (const k of kaynaklar) {
    if (k.from !== `.bin/kaynak/${k.to}`) ekle('extraResources', `kaynak ${k.from ?? ''} -> ${k.to ?? ''}`);
  }

  const dosyalar = liste(blok(metin, 'files'));
  if (dosyalar.join(',') !== 'dist/**,package.json') ekle('files', dosyalar.join(','));

  const nsis = anahtarlar(blok(metin, 'nsis'));
  const beklenenNsis: Record<string, string> = {
    perMachine: 'false',
    oneClick: 'true',
    runAfterFinish: 'false',
    deleteAppDataOnUninstall: 'false',
    createDesktopShortcut: 'false',
    // Kurucu yönetici izni istemez: electron-builder'in yükseltme yardımcısı (elevate.exe) pakete girmez.
    packElevateHelper: 'false',
  };
  for (const [ad, deger] of Object.entries(beklenenNsis)) {
    if (nsis[ad] !== deger) ekle(`nsis.${ad}`, nsis[ad] ?? 'yok');
  }
  // Y8-6 KU-5: lisans sayfası ve kaldırma kancaları.
  if (nsis.license !== 'kurucu/lisans.txt') ekle('nsis.license', nsis.license ?? 'yok');
  if (nsis.include !== 'kurucu/installer.nsh') ekle('nsis.include', nsis.include ?? 'yok');

  // Y8-6 KU-5 lisans notu + Y8-8b A3 kökteki LICENSE (kaynak yol apps/desktop'a göre); başka kayıt yok.
  const ekDosyalar = ekKaynaklar(blok(metin, 'extraFiles')).map((k) => `${k.from ?? ''} -> ${k.to ?? ''}`);
  const beklenenEkDosyalar = ['.bin/lisans/UCUNCU-TARAF-LISANSLARI.txt -> UCUNCU-TARAF-LISANSLARI.txt', '../../LICENSE -> LICENSE'];
  if ([...ekDosyalar].sort().join(',') !== [...beklenenEkDosyalar].sort().join(',')) ekle('extraFiles', ekDosyalar.join(','));

  const onbellek = /^!define ILKADIM_ONBELLEK "([^"]*)"\s*$/m.exec(ek.nsh)?.[1];
  const adVeri = anahtarlar(blok(metin, 'extraMetadata')).name;
  if (adVeri === undefined || onbellek !== `${adVeri.toLowerCase()}-updater`) ekle('installer.nsh.onbellek', onbellek ?? 'yok');

  const yayimSirasi = ek.sonraki.indexOf('--publish');
  if (yayimSirasi === -1 || ek.sonraki[yayimSirasi + 1] !== 'never') ekle('paket-sonraki', ek.sonraki.join(' '));

  const yayim = blok(metin, 'publish');
  if (yayim === null) {
    ekle('publish', 'yok');
  } else {
    const y = anahtarlar(yayim);
    if (y.provider !== 'github') ekle('publish.provider', y.provider ?? 'yok');
    if (y.owner !== GUNCELLEME_DEPOSU.sahip || y.repo !== GUNCELLEME_DEPOSU.depo) {
      ekle('publish.depo', `${y.owner ?? 'yok'}/${y.repo ?? 'yok'}`);
    }
  }
  if (!/(^|\s)--publish never(\s|$)/.test(betik)) ekle('paket-betigi', betik);

  const win = anahtarlar(blok(metin, 'win'));
  if (win.target !== 'nsis') ekle('win.target', win.target ?? 'yok');
  if (win.artifactName !== 'IlkAdim-Kurulum-${version}.exe') ekle('win.artifactName', win.artifactName ?? 'yok');

  // G2: kullanıcı başına tek tık kurulumda klasör adı paket adından gelir (`@anaokulu/desktop` olamaz).
  const ekVeri = anahtarlar(blok(metin, 'extraMetadata'));
  if (ekVeri.name !== 'IlkAdim') ekle('extraMetadata.name', ekVeri.name ?? 'yok');
  return bulgular;
}

const ADLAR = beklenenAdlar();

describe('paket-yerlesim-bekcisi (kural örnekleri)', () => {
  const dogru = fs.readFileSync(YML, 'utf8');
  const betik = paketBetigi();

  it('R-1: yanlış hedef adı yakalanır ("web" yerine "dist")', () => {
    const metin = dogru.replace(/to: web\b/, 'to: dist');
    expect(denetle(metin, ADLAR, betik).map((b) => b.ad)).toContain('extraResources');
  });

  it('R-2: kullanıcı başına olmayan kurucu yakalanır', () => {
    const metin = dogru.replace(/perMachine: false/, 'perMachine: true');
    expect(denetle(metin, ADLAR, betik).map((b) => b.ad)).toContain('nsis.perMachine');
  });

  it('R-3: files listesine eklenen desen yakalanır', () => {
    const metin = dogru.replace(/files:\r?\n/, 'files:\n  - node_modules/**\n');
    expect(denetle(metin, ADLAR, betik).map((b) => b.ad)).toContain('files');
  });

  it('R-4: yükseltme yardımcısını pakete koyan ayar yakalanır', () => {
    const metin = dogru.replace(/^(\s+)packElevateHelper: false\s*$/m, '$1packElevateHelper: true');
    expect(denetle(metin, ADLAR, betik).map((b) => b.ad)).toContain('nsis.packElevateHelper');
  });

  it('R-5 (GN-4): yayım bloğunun yokluğu tek ihlal olarak yakalanır', () => {
    const metin = dogru.replace(/^publish:\r?\n(?:[ \t]+.*\r?\n)*/m, '');
    expect(denetle(metin, ADLAR, betik).map((b) => b.ad)).toEqual(['publish']);
  });

  it('R-6 (GN-4): github dışındaki sağlayıcı tek ihlal olarak yakalanır', () => {
    const metin = dogru.replace(/^(\s+)provider: github\s*$/m, '$1provider: generic');
    expect(denetle(metin, ADLAR, betik).map((b) => b.ad)).toEqual(['publish.provider']);
  });

  it('R-7 (GN-4): başka sahip ya da başka depo tek ihlal olarak yakalanır', () => {
    const baskaDepo = dogru.replace(/^(\s+)repo: .*$/m, '$1repo: baska-depo');
    expect(denetle(baskaDepo, ADLAR, betik).map((b) => b.ad)).toEqual(['publish.depo']);
    const baskaSahip = dogru.replace(/^(\s+)owner: .*$/m, '$1owner: baska-sahip');
    expect(denetle(baskaSahip, ADLAR, betik).map((b) => b.ad)).toEqual(['publish.depo']);
  });

  it('R-8 (GN-4): paket betiğinde eksik `--publish never` tek ihlal olarak yakalanır', () => {
    const eksik = betik.replace(/\s*--publish never/, '');
    expect(eksik).not.toBe(betik);
    expect(denetle(dogru, ADLAR, eksik).map((b) => b.ad)).toEqual(['paket-betigi']);
    expect(denetle(dogru, ADLAR, `${eksik} --publish always`).map((b) => b.ad)).toEqual(['paket-betigi']);
  });

  it('KU-5a: eksik ya da başka lisans dosyası tek ihlal olarak yakalanır', () => {
    const eksik = dogru.replace(/^\s+license: .*\r?\n/m, '');
    expect(eksik).not.toBe(dogru);
    expect(denetle(eksik, ADLAR, betik).map((b) => b.ad)).toEqual(['nsis.license']);
    const baska = dogru.replace(/^(\s+)license: .*$/m, '$1license: LICENSE.txt');
    expect(denetle(baska, ADLAR, betik).map((b) => b.ad)).toEqual(['nsis.license']);
  });

  it('KU-5b: eksik ya da başka kaldırma kancası dosyası tek ihlal olarak yakalanır', () => {
    const eksik = dogru.replace(/^\s+include: .*\r?\n/m, '');
    expect(eksik).not.toBe(dogru);
    expect(denetle(eksik, ADLAR, betik).map((b) => b.ad)).toEqual(['nsis.include']);
    const baska = dogru.replace(/^(\s+)include: .*$/m, '$1include: build/installer.nsh');
    expect(denetle(baska, ADLAR, betik).map((b) => b.ad)).toEqual(['nsis.include']);
  });

  it('KU-5c: lisans notu kaydının yokluğu, başka hedefi ve fazladan kayıt tek ihlal olarak yakalanır', () => {
    const eksik = dogru.replace(/^extraFiles:\r?\n(?:[ \t]+.*\r?\n)*/m, '');
    expect(eksik).not.toBe(dogru);
    expect(denetle(eksik, ADLAR, betik).map((b) => b.ad)).toEqual(['extraFiles']);
    const baskaHedef = dogru.replace(/^(\s+)to: UCUNCU-TARAF-LISANSLARI\.txt\s*$/m, '$1to: resources/UCUNCU-TARAF-LISANSLARI.txt');
    expect(denetle(baskaHedef, ADLAR, betik).map((b) => b.ad)).toEqual(['extraFiles']);
    const fazla = dogru.replace(/^extraFiles:\r?\n/m, 'extraFiles:\n  - from: .bin/fazla.txt\n    to: fazla.txt\n');
    expect(denetle(fazla, ADLAR, betik).map((b) => b.ad)).toEqual(['extraFiles']);
  });

  it('KU-5f (A3): kökteki LICENSE kaydının yokluğu, başka kaynağı ve başka hedefi tek ihlal olarak yakalanır', () => {
    const eksik = dogru.replace(/^[ \t]+- from: \.\.\/\.\.\/LICENSE\r?\n[ \t]+to: LICENSE\r?\n/m, '');
    expect(eksik).not.toBe(dogru);
    expect(denetle(eksik, ADLAR, betik).map((b) => b.ad)).toEqual(['extraFiles']);
    const baskaKaynak = dogru.replace(/^(\s+- from:) \.\.\/\.\.\/LICENSE\s*$/m, '$1 LICENSE');
    expect(baskaKaynak).not.toBe(dogru);
    expect(denetle(baskaKaynak, ADLAR, betik).map((b) => b.ad)).toEqual(['extraFiles']);
    const baskaHedef = dogru.replace(/^(\s+)to: LICENSE\s*$/m, '$1to: resources/LICENSE');
    expect(baskaHedef).not.toBe(dogru);
    expect(denetle(baskaHedef, ADLAR, betik).map((b) => b.ad)).toEqual(['extraFiles']);
  });

  it('KU-5d: installer.nsh önbellek adı paket adından türeyen addan ayrılırsa tek ihlal olarak yakalanır', () => {
    const ek = gercekEkler();
    const baskaAd = { ...ek, nsh: ek.nsh.replace(/^!define ILKADIM_ONBELLEK ".*"/m, '!define ILKADIM_ONBELLEK "anaokulu-updater"') };
    expect(baskaAd.nsh).not.toBe(ek.nsh);
    expect(denetle(dogru, ADLAR, betik, baskaAd).map((b) => b.ad)).toEqual(['installer.nsh.onbellek']);
    const tanimsiz = { ...ek, nsh: ek.nsh.replace(/^!define ILKADIM_ONBELLEK ".*"\r?\n/m, '') };
    expect(denetle(dogru, ADLAR, betik, tanimsiz).map((b) => b.ad)).toEqual(['installer.nsh.onbellek']);
  });

  it('KU-5e: paket-sonraki argümanlarında eksik `--publish never` tek ihlal olarak yakalanır', () => {
    const ek = gercekEkler();
    const yayimsiz = { ...ek, sonraki: ek.sonraki.filter((a) => a !== '--publish' && a !== 'never') };
    expect(denetle(dogru, ADLAR, betik, yayimsiz).map((b) => b.ad)).toEqual(['paket-sonraki']);
    const always = { ...ek, sonraki: ek.sonraki.map((a) => (a === 'never' ? 'always' : a)) };
    expect(denetle(dogru, ADLAR, betik, always).map((b) => b.ad)).toEqual(['paket-sonraki']);
  });
});

describe('paket-yerlesim-bekcisi (electron-builder.yml)', () => {
  it('S-1: yollariCoz paketli dalı altı klasör adı verir ve paket-hazirla aynı tabloyu kullanır', () => {
    expect(ADLAR).toHaveLength(6);
    expect(ADLAR).toEqual(['goc', 'nobetci', 'postgresql', 'postgrest', 'taklit', 'web']);
    expect(yerlesimTablosu(MASAUSTU).map((s) => s.ad)).toEqual(ADLAR);
  });

  it('S-2: ayar dosyası karta ve yerleşim sözleşmesine uyar', () => {
    expect(denetle(fs.readFileSync(YML, 'utf8'), ADLAR, paketBetigi())).toEqual([]);
  });
});

// Yayım aracı (Y8-8 kartı A2, L-1, L-3, L-7; Review Focus 1, 2, 3, 5): `on-denetim` ve `taslak` komutları geçici bir
// klasörde, sahte `gh` ile koşar — testler ağa çıkmaz, `gh`yi çağırmaz. Sahte `gh` kaynak deponun sürüm listesini
// bellekte tutar; `release create` çağrısı kaydı ve (istenirse eksik) varlıklarını bu listeye ekler. Sahte jeton değeri
// gerçek bir jeton kalıbına benzemez.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { calistir, type Baglam, type GhSonucu } from '../arac/yayim.ts';
import { GUNCELLEME_DEPOSU } from '../src/cekirdek/guncelleme/depo.ts';

const JETON = 'SAHTE-JETON-0123';
const COMMIT = '0123456789abcdef0123456789abcdef01234567';
const DEPO = `${GUNCELLEME_DEPOSU.sahip}/${GUNCELLEME_DEPOSU.depo}`;
const NOT = 'Deneme sürümü. Kurulum ve güncelleme denemeleri için hazırlandı; okullara dağıtılmaz.';
const KURUCU = 'IlkAdim-Kurulum-0.9.0.exe';
const BLOCKMAP = `${KURUCU}.blockmap`;
const LISTE_ARGUMANLARI = ['api', '--paginate', '--slurp', `repos/${DEPO}/releases?per_page=100`];

interface Varlik {
  id: number;
  name: string;
  size: number;
}
interface Kayit {
  tag_name: string;
  draft: boolean;
  assets: Varlik[];
}
interface SahteGh {
  cagrilar: string[][];
  kayitlar: Kayit[];
  /** `release create` anında okunan not dosyasının içeriği. */
  okunanNot?: string;
  /** Sıfırdan başlayarak kaçıncı liste okumasının düşeceği; `api` çağrıları sayılır. */
  dusenListe?: number;
  listeHataMetni?: string;
  bozukListe?: boolean;
  yuklemeHatasi?: boolean;
  /** Yükleme sonrası kayda eklenmeyecek varlık adı (yarıda kalan yükleme). */
  gitmeyenVarlik?: string;
  yayimlanmisDoner?: boolean;
  boyutKaydir?: boolean;
}

let kok: string;
let gh: SahteGh;
let satirlar: string[];

const sahteGhOlustur = (): SahteGh => ({ cagrilar: [], kayitlar: [] });

function ghCalistir(argumanlar: readonly string[]): GhSonucu {
  gh.cagrilar.push([...argumanlar]);
  if (argumanlar[0] === 'api') {
    const sira = gh.cagrilar.filter((c) => c[0] === 'api').length - 1;
    if (gh.dusenListe === sira) return { kod: 1, cikti: '', hata: gh.listeHataMetni ?? 'HTTP 401: Bad credentials' };
    if (gh.bozukListe) return { kod: 0, cikti: '<html>', hata: '' };
    return { kod: 0, cikti: JSON.stringify([gh.kayitlar]), hata: '' };
  }
  if (argumanlar[0] === 'release' && argumanlar[1] === 'create') {
    const notDosyasi = argumanlar[argumanlar.indexOf('--notes-file') + 1];
    gh.okunanNot = fs.readFileSync(notDosyasi, 'utf8');
    if (gh.yuklemeHatasi) return { kod: 1, cikti: '', hata: 'upload failed' };
    const dosyalar = argumanlar.slice(3, argumanlar.indexOf('--repo'));
    gh.kayitlar.push({
      tag_name: argumanlar[2],
      draft: !gh.yayimlanmisDoner,
      assets: dosyalar
        .filter((d) => path.basename(d) !== gh.gitmeyenVarlik)
        .map((d, i) => ({ id: 100 + i, name: path.basename(d), size: fs.statSync(d).size + (gh.boyutKaydir ? 1 : 0) })),
    });
    return { kod: 0, cikti: '', hata: '' };
  }
  return { kod: 1, cikti: '', hata: `beklenmeyen gh çağrısı: ${argumanlar.join(' ')}` };
}

const baglam = (ortam: Record<string, string | undefined> = {}): Baglam => ({
  kok,
  ortam: { GH_TOKEN: JETON, GITHUB_REF: 'refs/tags/deneme-0.9.0', GITHUB_SHA: COMMIT, ...ortam },
  gh: ghCalistir,
  yaz: (satir) => satirlar.push(satir),
});

const sonSatir = (): string | undefined => satirlar.at(-1);
const paketYolu = (...p: string[]): string => path.join(kok, '.bin', 'paket', ...p);

function latestYaz(degisiklik: { surum?: string; dosya?: string; boyut?: number; sha512?: string } = {}): void {
  const icerik = fs.readFileSync(paketYolu(KURUCU));
  const sha512 = degisiklik.sha512 ?? crypto.createHash('sha512').update(icerik).digest('base64');
  const dosya = degisiklik.dosya ?? KURUCU;
  fs.writeFileSync(
    paketYolu('latest.yml'),
    [
      `version: ${degisiklik.surum ?? '0.9.0'}`,
      'files:',
      `  - url: ${dosya}`,
      `    sha512: ${sha512}`,
      `    size: ${degisiklik.boyut ?? icerik.length}`,
      `path: ${dosya}`,
      `sha512: ${sha512}`,
      "releaseDate: '2026-12-21T14:55:53.231Z'",
      '',
    ].join('\n'),
  );
}

beforeEach(() => {
  kok = fs.mkdtempSync(path.join(os.tmpdir(), 'yayim-araci-'));
  fs.writeFileSync(path.join(kok, 'package.json'), JSON.stringify({ version: '0.9.0' }));
  fs.writeFileSync(path.join(kok, 'surum-notlari.md'), `# Sürüm notları\n\n## 0.9.0\n\n${NOT}\n`);
  fs.mkdirSync(paketYolu(), { recursive: true });
  fs.writeFileSync(paketYolu(KURUCU), Buffer.from('sahte kurucu içeriği'));
  fs.writeFileSync(paketYolu(BLOCKMAP), Buffer.from('sahte blok haritası'));
  latestYaz();
  gh = sahteGhOlustur();
  satirlar = [];
});

afterEach(() => {
  fs.rmSync(kok, { recursive: true, force: true });
});

const jetonSizmadi = (): void => {
  for (const satir of satirlar) expect(satir).not.toContain(JETON);
  for (const cagri of gh.cagrilar) for (const arguman of cagri) expect(arguman).not.toContain(JETON);
};

describe('YH-3 on-denetim', () => {
  it('Review Focus 1: jeton boşsa jeton-yok ve gh hiç çağrılmaz', () => {
    expect(calistir('on-denetim', baglam({ GH_TOKEN: '' }))).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA jeton-yok');
    expect(calistir('on-denetim', baglam({ GH_TOKEN: undefined }))).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA jeton-yok');
    expect(gh.cagrilar).toEqual([]);
  });

  it('Review Focus 1: süresi dolmuş jetonla liste okunamaz, depo-erisim; gh hata çıktısındaki jeton *** olur', () => {
    gh.dusenListe = 0;
    gh.listeHataMetni = `HTTP 401: Bad credentials (${JETON})`;
    expect(calistir('on-denetim', baglam())).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA depo-erisim');
    expect(satirlar.some((s) => s.includes('HTTP 401: Bad credentials (***)'))).toBe(true);
    expect(gh.cagrilar).toEqual([LISTE_ARGUMANLARI]);
    jetonSizmadi();
  });

  it('gh hata çıktısı en çok 300 karakter yazılır; kesme gizlemeden sonra olur', () => {
    gh.dusenListe = 0;
    gh.listeHataMetni = `${'x'.repeat(290)}${JETON}${'y'.repeat(500)}`;
    calistir('on-denetim', baglam());
    const ayrinti = satirlar.slice(0, -1);
    expect(ayrinti.length).toBeGreaterThan(0);
    for (const satir of ayrinti) expect(satir.length).toBeLessThanOrEqual(300 + 'gh: '.length);
    for (const satir of satirlar) expect(satir).not.toContain('SAHTE-JETON');
  });

  it('liste JSON değilse depo-erisim', () => {
    gh.bozukListe = true;
    expect(calistir('on-denetim', baglam())).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA depo-erisim');
  });

  it('Review Focus 3: etiket sürümle uyuşmuyorsa paketlemeye ve depoya gitmeden durur', () => {
    expect(calistir('on-denetim', baglam({ GITHUB_REF: 'refs/tags/deneme-0.9.1' }))).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA etiket-surum-uyusmuyor');
    expect(gh.cagrilar).toEqual([]);
  });

  it('Review Focus 3: sürüm notu yazılmamışsa not-yok; not dosyası yoksa da not-yok', () => {
    fs.writeFileSync(path.join(kok, 'surum-notlari.md'), '# Sürüm notları\n\n## 0.8.0\n\nEski.\n');
    expect(calistir('on-denetim', baglam())).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA not-yok');
    fs.rmSync(path.join(kok, 'surum-notlari.md'));
    expect(calistir('on-denetim', baglam())).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA not-yok');
    expect(gh.cagrilar).toEqual([]);
  });

  it('izinsiz dal ref-izinsiz', () => {
    expect(calistir('on-denetim', baglam({ GITHUB_REF: 'refs/heads/dev' }))).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA ref-izinsiz');
    expect(calistir('on-denetim', baglam({ GITHUB_REF: undefined }))).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA ref-izinsiz');
    expect(gh.cagrilar).toEqual([]);
  });

  it('Review Focus 5: listede v<sürüm> varsa surum-var; yalnız okuma çağrısı yapılır, var olana dokunulmaz', () => {
    gh.kayitlar.push({ tag_name: 'v0.9.0', draft: true, assets: [{ id: 7, name: KURUCU, size: 1 }] });
    const once = JSON.stringify(gh.kayitlar);
    expect(calistir('on-denetim', baglam())).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA surum-var');
    expect(gh.cagrilar).toEqual([LISTE_ARGUMANLARI]);
    expect(JSON.stringify(gh.kayitlar)).toBe(once);
  });

  it('başka sürümlerin varlığı engel değildir; sonuç satırı sürümü ve türü taşır', () => {
    gh.kayitlar.push({ tag_name: 'v0.8.0', draft: false, assets: [] });
    expect(calistir('on-denetim', baglam())).toBe(0);
    expect(sonSatir()).toBe('YAYIM_DENETIM_OK surum=0.9.0 tur=deneme');
    expect(calistir('on-denetim', baglam({ GITHUB_REF: 'refs/heads/main' }))).toBe(0);
    expect(sonSatir()).toBe('YAYIM_DENETIM_OK surum=0.9.0 tur=ana');
    expect(gh.cagrilar).toEqual([LISTE_ARGUMANLARI, LISTE_ARGUMANLARI]);
    jetonSizmadi();
  });
});

describe('YH-3 taslak', () => {
  it.each([KURUCU, BLOCKMAP, 'latest.yml'])('varlık eksikse paket-eksik <ad> ve gh çağrılmaz: %s', (ad) => {
    fs.rmSync(paketYolu(ad));
    expect(calistir('taslak', baglam())).toBe(1);
    expect(sonSatir()).toBe(`YAYIM_HATA paket-eksik ${ad}`);
    expect(gh.cagrilar).toEqual([]);
  });

  it.each([
    ['boyut', { boyut: 1 }],
    ['özet', { sha512: crypto.createHash('sha512').update('başka').digest('base64') }],
    ['sürüm', { surum: '0.9.1' }],
    ['dosya adı', { dosya: 'IlkAdim-Kurulum-0.9.1.exe' }],
  ] as const)('latest.yml kurucuya uymazsa latest-uyusmuyor ve gh çağrılmaz: %s', (_ad, degisiklik) => {
    latestYaz(degisiklik);
    expect(calistir('taslak', baglam())).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA latest-uyusmuyor');
    expect(gh.cagrilar).toEqual([]);
  });

  it('latest.yml biçimsizse latest-bozuk', () => {
    fs.writeFileSync(paketYolu('latest.yml'), 'version: 0.9.0\n');
    expect(calistir('taslak', baglam())).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA latest-bozuk');
  });

  it('mutlu yol: özet satırı, --draft ile tek yükleme, doğrulama, YAYIM_OK; jeton hiçbir yerde yok', () => {
    const icerik = fs.readFileSync(paketYolu(KURUCU));
    expect(calistir('taslak', baglam())).toBe(0);
    expect(satirlar).toContain(
      `YAYIM_OZET dosya=${KURUCU} sha256=${crypto.createHash('sha256').update(icerik).digest('hex')} boyut=${icerik.length}`,
    );
    expect(sonSatir()).toBe('YAYIM_OK surum=0.9.0 taslak=true varlik=3');
    const olusturma = gh.cagrilar.filter((c) => c[0] === 'release');
    expect(olusturma).toHaveLength(1);
    const notDosyasi = olusturma[0][olusturma[0].indexOf('--notes-file') + 1];
    expect(olusturma[0]).toEqual([
      'release',
      'create',
      'v0.9.0',
      paketYolu(KURUCU),
      paketYolu(BLOCKMAP),
      paketYolu('latest.yml'),
      '--repo',
      DEPO,
      '--target',
      COMMIT,
      '--draft',
      '--title',
      'İLK ADIM 0.9.0',
      '--notes-file',
      notDosyasi,
    ]);
    expect(gh.okunanNot).toBe(NOT);
    expect(fs.existsSync(notDosyasi), 'geçici not dosyası silinmedi').toBe(false);
    // Okuma → yükleme → okuma: yüklemeden önce liste yeniden okunur, sonra kayıt doğrulanır.
    expect(gh.cagrilar.map((c) => c[0])).toEqual(['api', 'release', 'api']);
    jetonSizmadi();
  });

  it.each([
    ['tanımsız', undefined],
    ['boş', ''],
    ['kısa özet', COMMIT.slice(0, 7)],
    ['39 hane', COMMIT.slice(1)],
    ['41 hane', `${COMMIT}8`],
    ['onaltılık olmayan 40 hane', `g${COMMIT.slice(1)}`],
    ['dal adı', 'dev'],
  ])('K-Y9-28: GITHUB_SHA tam commit özeti değilse commit-yok ve gh çağrılmaz: %s', (_ad, commit) => {
    expect(calistir('taslak', baglam({ GITHUB_SHA: commit }))).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA commit-yok');
    expect(gh.cagrilar).toEqual([]);
  });

  it('Review Focus 2: yükleme yarıda kalırsa (listede iki varlık) dogrulama; sonraki koşu surum-var der', () => {
    gh.gitmeyenVarlik = BLOCKMAP;
    expect(calistir('taslak', baglam())).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA dogrulama');
    const cagriSayisi = gh.cagrilar.length;
    expect(calistir('on-denetim', baglam())).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA surum-var');
    expect(calistir('taslak', baglam())).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA surum-var');
    expect(gh.cagrilar.slice(cagriSayisi).every((c) => c[0] === 'api')).toBe(true);
  });

  it('yüklenen kayıt taslak değilse ya da boyutu farklıysa dogrulama', () => {
    gh.yayimlanmisDoner = true;
    expect(calistir('taslak', baglam())).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA dogrulama');
    gh = sahteGhOlustur();
    gh.boyutKaydir = true;
    expect(calistir('taslak', baglam())).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA dogrulama');
  });

  it('gh yüklemede düşerse yukleme-hatasi; geçici not dosyası yine silinir', () => {
    gh.yuklemeHatasi = true;
    expect(calistir('taslak', baglam())).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA yukleme-hatasi');
    const olusturma = gh.cagrilar.find((c) => c[0] === 'release') ?? [];
    expect(fs.existsSync(olusturma[olusturma.indexOf('--notes-file') + 1])).toBe(false);
  });

  it('Review Focus 5: yükleme öncesi okumada sürüm varsa surum-var ve release create çağrılmaz', () => {
    gh.kayitlar.push({ tag_name: 'v0.9.0', draft: true, assets: [] });
    const once = JSON.stringify(gh.kayitlar);
    expect(calistir('taslak', baglam())).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA surum-var');
    expect(gh.cagrilar).toEqual([LISTE_ARGUMANLARI]);
    expect(JSON.stringify(gh.kayitlar)).toBe(once);
  });

  it('yükleme öncesi liste okunamazsa depo-erisim ve yükleme yok', () => {
    gh.dusenListe = 0;
    expect(calistir('taslak', baglam())).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA depo-erisim');
    expect(gh.cagrilar).toEqual([LISTE_ARGUMANLARI]);
  });
});

describe('YH-3 komut', () => {
  it('bilinmeyen komut komut-bilinmiyor ile çıkar', () => {
    expect(calistir('yayimla', baglam())).toBe(1);
    expect(sonSatir()).toBe('YAYIM_HATA komut-bilinmiyor');
    expect(calistir(undefined, baglam())).toBe(1);
    expect(gh.cagrilar).toEqual([]);
  });
});

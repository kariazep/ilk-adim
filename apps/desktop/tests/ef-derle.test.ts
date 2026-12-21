// Sunucu programı derleyicisi (Y6-4 kartı A3, G2, G3). Girdi ağaçları test içinde geçici klasöre yazılır: Deno
// sözdizimli `.ts` fikstürü depoda dursaydı `tsc --noEmit` onların `npm:` ithallerini çözmeye çalışırdı.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { efDerle } from '../arac/ef-derle.ts';

const BAGIMLILIKLAR = { paket: '1.2.3', '@a/b': '1.0.0', '@x/y': '2.0.0' };

let kok: string;
let kaynak: string;
let hedef: string;

function yaz(goreli: string, metin: string): void {
  const tam = path.join(kaynak, goreli);
  fs.mkdirSync(path.dirname(tam), { recursive: true });
  fs.writeFileSync(tam, metin);
}

function cikti(goreli: string): string {
  return fs.readFileSync(path.join(hedef, goreli), 'utf8');
}

function derle(): ReturnType<typeof efDerle> {
  return efDerle({ kaynakDizini: kaynak, hedefDizini: hedef, bagimliliklar: BAGIMLILIKLAR });
}

function ornekAgac(): void {
  yaz(
    'prog/index.ts',
    [
      "import { olustur } from 'npm:paket@1.2.3';",
      "import { alt } from 'npm:@a/b@^1.0.0/alt';",
      "import type { Tip } from 'npm:@x/y@~2.0.0';",
      "import { x } from './x.ts';",
      "import { y } from '../_shared/y.ts';",
      "export { x } from './x.ts';",
      'type T = typeof import(\'npm:paket@1.2.3\');',
      'const sayi: number = 1;',
      'export async function yukle(): Promise<unknown> {',
      "  const m: T = await import('npm:paket@1.2.3');",
      "  const s = await import('npm:@x/y@2.0.0');",
      "  const n = await import('../_shared/y.ts');",
      '  return [m, s, n, olustur, alt, x, y, sayi] as Tip[];',
      '}',
      '',
    ].join('\n'),
  );
  yaz('prog/x.ts', 'export const x: string = "x";\n');
  yaz('prog/x.test.ts', "import { x } from './x.ts';\nconsole.log(x);\n");
  yaz('prog/notlar.md', '# not\n');
  yaz('_shared/y.ts', 'export const y = 2;\n');
  yaz('_shared/Font-OFL.txt', 'lisans\n');
  yaz('kutuphane/yardimci.ts', 'export const z = 3;\n'); // index.ts yok: program sayılmaz
}

beforeEach(() => {
  kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-ef-derle-'));
  kaynak = path.join(kok, 'functions');
  hedef = path.join(kok, 'dist', 'ef');
});

afterEach(() => {
  fs.rmSync(kok, { recursive: true, force: true });
});

describe('efDerle — çeviri', () => {
  it('npm: belirteçleri çıplak paket adına çevrilir (sürüm ve ^ / ~ atılır, alt yol korunur)', () => {
    ornekAgac();
    derle();
    const js = cikti('prog/index.js');
    expect(js).toContain("from 'paket'");
    expect(js).toContain("from '@a/b/alt'");
    expect(js).not.toContain('npm:');
  });

  it('göreli ./x.ts ve ../_shared/y.ts ithalleri .js olur (export … from dahil)', () => {
    ornekAgac();
    derle();
    const js = cikti('prog/index.js');
    expect(js).toContain("from './x.js'");
    expect(js).toContain("from '../_shared/y.js'");
    expect(js).toMatch(/export \{ x \} from '\.\/x\.js'/);
    expect(js).not.toMatch(/\.ts['"]/);
  });

  it("dinamik import('npm:…') ve import('../_shared/y.ts') de çevrilir", () => {
    ornekAgac();
    derle();
    const js = cikti('prog/index.js');
    expect(js).toContain("import('paket')");
    expect(js).toContain("import('@x/y')");
    expect(js).toContain("import('../_shared/y.js')");
  });

  it('tipler ayıklanır, yorumlar atılır', () => {
    ornekAgac();
    yaz('_shared/yorumlu.ts', "// bkz. index.ts'teki 'npm:paket@9.9.9' notu\nexport const k: number = 1;\n");
    derle();
    expect(cikti('prog/index.js')).not.toContain(': number');
    expect(cikti('prog/index.js')).not.toContain('Tip');
    expect(cikti('_shared/yorumlu.js')).not.toContain('npm:');
  });

  it('çıktı düzeni ve sonuç: <hedef>/<program>/index.js, <hedef>/_shared/*.js; programlar sıralı', () => {
    ornekAgac();
    yaz('a-prog/index.ts', 'export const a = 1;\n');
    const sonuc = derle();
    expect(sonuc).toEqual({ dosyaSayisi: 5, programlar: ['a-prog', 'prog'] });
    const dosyalar = fs
      .readdirSync(hedef, { recursive: true, encoding: 'utf8' })
      .filter((g) => fs.statSync(path.join(hedef, g)).isFile())
      .map((g) => g.split(path.sep).join('/'))
      .sort();
    expect(dosyalar).toEqual(['_shared/y.js', 'a-prog/index.js', 'kutuphane/yardimci.js', 'prog/index.js', 'prog/x.js']);
  });

  it('*.test.ts ve .ts olmayan dosyalar atlanır', () => {
    ornekAgac();
    derle();
    expect(fs.existsSync(path.join(hedef, 'prog', 'x.test.js'))).toBe(false);
    expect(fs.existsSync(path.join(hedef, 'prog', 'notlar.md'))).toBe(false);
    expect(fs.existsSync(path.join(hedef, '_shared', 'Font-OFL.txt'))).toBe(false);
  });

  it('hedefteki eski dosya silinir', () => {
    ornekAgac();
    fs.mkdirSync(path.join(hedef, 'eski-prog'), { recursive: true });
    fs.writeFileSync(path.join(hedef, 'eski-prog', 'index.js'), 'eski');
    derle();
    expect(fs.existsSync(path.join(hedef, 'eski-prog'))).toBe(false);
  });

  it('kaynak ağacına dokunmaz', () => {
    ornekAgac();
    const once = fs.readFileSync(path.join(kaynak, 'prog', 'index.ts'), 'utf8');
    derle();
    expect(fs.readFileSync(path.join(kaynak, 'prog', 'index.ts'), 'utf8')).toBe(once);
    expect(fs.readdirSync(path.join(kaynak, 'prog')).sort()).toEqual(['index.ts', 'notlar.md', 'x.test.ts', 'x.ts']);
  });
});

describe('efDerle — hatalar (mesaj dosya adını taşır; hedefe çıktı yazılmaz)', () => {
  function hatayiAl(goreli: string, metin: string): Error {
    ornekAgac();
    yaz(goreli, metin);
    try {
      derle();
    } catch (hata) {
      expect(fs.existsSync(path.join(hedef, 'prog', 'index.js'))).toBe(false);
      return hata as Error;
    }
    throw new Error('hata bekleniyordu');
  }

  it('jsr: ithali', () => {
    const hata = hatayiAl('kotu1/index.ts', "import { a } from 'jsr:@std/path@1.0.0';\nconsole.log(a);\n");
    expect(hata.message).toContain('kotu1/index.ts');
    expect(hata.message).toContain('jsr:');
  });

  it('https: ithali', () => {
    const hata = hatayiAl('_shared/kotu2.ts', "export * from 'https://deno.land/std/path/mod.ts';\n");
    expect(hata.message).toContain('_shared/kotu2.ts');
    expect(hata.message).toContain('https:');
  });

  it('sürümü bağımlılıkla uyuşmayan belirteç', () => {
    const hata = hatayiAl('kotu3/index.ts', "const m = await import('npm:paket@^1.2.4');\nexport { m };\n");
    expect(hata.message).toContain('kotu3/index.ts');
    expect(hata.message).toContain('1.2.4');
  });

  it('bağımlılıklarda hiç olmayan paket', () => {
    const hata = hatayiAl('kotu4/index.ts', "import { z } from 'npm:yok-paket@1.0.0';\nconsole.log(z);\n");
    expect(hata.message).toContain('kotu4/index.ts');
    expect(hata.message).toContain('yok-paket');
  });

  it('sürümsüz npm: belirteci', () => {
    const hata = hatayiAl('kotu5/index.ts', "import { o } from 'npm:paket';\nconsole.log(o);\n");
    expect(hata.message).toContain('kotu5/index.ts');
  });

  it('çeviri tanısı (sözdizimi hatası)', () => {
    const hata = hatayiAl('kotu6/index.ts', 'const = ;\n');
    expect(hata.message).toContain('kotu6/index.ts');
  });

  it('çıktıda kalan npm: ithali (çevrilemeyen, değişken parçalı şablon dizesi)', () => {
    const hata = hatayiAl('kotu7/index.ts', "const s = '1.2.3';\nexport const m = await import(`npm:paket@${s}`);\n");
    expect(hata.message).toContain('kotu7/index.ts');
    expect(hata.message).toContain('npm:');
  });

  it('çıktıda kalan .ts ithali (değişken parçalı şablon dizesi)', () => {
    const hata = hatayiAl('kotu8/index.ts', "const s = 'x';\nexport const m = await import(`./${s}.ts`);\n");
    expect(hata.message).toContain('kotu8/index.ts');
  });
});

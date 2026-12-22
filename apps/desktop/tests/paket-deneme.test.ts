// Deneme kurucusu aracı (Y8-10 kartı P1, K1-6; A1, A2, L-3): deneme migration'ları doğru türe girer, ürünün paket
// kaynağına (.bin/kaynak) hiçbir şey yazılmaz, türetilen ayar electron-builder.yml'den yalnız göç klasöründe ayrılır.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { denemeKaynagiHazirla, paketDenemeArgumanlari, turOku } from '../arac/paket-deneme.ts';
import { DENEME_GOCLERI, DENEME_TURLERI, denemeYollari } from '../arac/paket-kurallari.ts';

const MASAUSTU = path.resolve(import.meta.dirname, '..');
const DENEME_GOC = path.join(MASAUSTU, 'arac', 'deneme-goc');
const URUN_GOC = path.join(MASAUSTU, '..', '..', 'supabase', 'migrations');

const BES_DOSYA = [
  '99990101000001_deneme_bir.sql',
  '99990101000002_deneme_iki.sql',
  '99990101000003_deneme_uc.sql',
  '99990101000004_deneme_bozuk.sql',
  '99990101000005_deneme_yavas.sql',
];

/** Klasördeki her dosyanın göreli yolu ve içeriği. */
function icerik(kok: string): Record<string, string> {
  return Object.fromEntries(
    fs
      .readdirSync(kok, { recursive: true, withFileTypes: true })
      .filter((girdi) => girdi.isFile())
      .map((girdi) => path.join(girdi.parentPath, girdi.name))
      .sort()
      .map((yol) => [path.relative(kok, yol).split(path.sep).join('/'), fs.readFileSync(yol, 'utf8')]),
  );
}

describe('deneme migration dosyaları (A2)', () => {
  const oku = (ad: string): string => fs.readFileSync(path.join(DENEME_GOC, ad), 'utf8');

  it('DG-1: klasörde tam olarak beş dosya var ve her biri en az bir türde kullanılır', () => {
    expect(fs.readdirSync(DENEME_GOC).sort()).toEqual(BES_DOSYA);
    expect([...new Set(DENEME_TURLERI.flatMap((tur) => DENEME_GOCLERI[tur]))].sort()).toEqual(BES_DOSYA);
  });

  it('DG-2: ürünün migration klasöründe 9999 ile başlayan dosya yok; deneme damgaları ürünün hepsinden büyük', () => {
    const urun = fs.readdirSync(URUN_GOC).filter((ad) => ad.endsWith('.sql')).sort();
    expect(urun.length).toBeGreaterThan(0);
    expect(urun.filter((ad) => ad.startsWith('9999'))).toEqual([]);
    expect(BES_DOSYA[0] > urun[urun.length - 1]).toBe(true);
  });

  it('DG-3: kurulan her tablo public şemasındadır, RLS açılır, hiçbir dosya hak vermez', () => {
    for (const ad of BES_DOSYA) {
      const metin = oku(ad);
      for (const [, tablo] of metin.matchAll(/^create table (\S+)/gm)) {
        expect(tablo, ad).toMatch(/^public\.deneme_goc_/);
        expect(metin, ad).toContain(`alter table ${tablo} enable row level security;`);
      }
      expect(metin, ad).not.toMatch(/^\s*(grant|create policy)\b/im);
    }
  });

  it('DG-4: üçüncü dosya public.children satırlarını sayar, bozuk dosya bilinen iletiyle düşer, yavaş dosya 60 saniye bekler', () => {
    expect(oku('99990101000003_deneme_uc.sql')).toMatch(/count\(\*\)[^;]*from public\.children;/);
    expect(oku('99990101000004_deneme_bozuk.sql')).toContain("raise exception 'deneme-goc: bilerek hata';");
    expect(oku('99990101000005_deneme_yavas.sql')).toMatch(/^select pg_sleep\(60\);$/m);
  });
});

describe('denemeKaynagiHazirla', () => {
  let kok: string;

  beforeEach(() => {
    kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-paket-deneme-'));
    fs.cpSync(DENEME_GOC, path.join(kok, 'arac', 'deneme-goc'), { recursive: true });
    fs.copyFileSync(path.join(MASAUSTU, 'electron-builder.yml'), path.join(kok, 'electron-builder.yml'));
    fs.mkdirSync(path.join(kok, '.bin', 'kaynak', 'goc'), { recursive: true });
    fs.writeFileSync(path.join(kok, '.bin', 'kaynak', 'goc', '20260101000000_urun.sql'), 'select 1;\r\n');
  });

  afterEach(() => {
    fs.rmSync(kok, { recursive: true, force: true });
  });

  it.each(DENEME_TURLERI)('DK-1: %s göç klasörü ürünün dosyaları ile türün deneme dosyalarıdır; .bin/kaynak değişmez', (tur) => {
    const once = icerik(path.join(kok, '.bin', 'kaynak'));
    denemeKaynagiHazirla(kok, tur);
    const goc = icerik(path.join(kok, denemeYollari(tur).goc));
    expect(Object.keys(goc)).toEqual(['20260101000000_urun.sql', ...DENEME_GOCLERI[tur]]);
    expect(goc['20260101000000_urun.sql']).toBe('select 1;\r\n');
    for (const ad of DENEME_GOCLERI[tur]) expect(goc[ad], ad).toBe(fs.readFileSync(path.join(DENEME_GOC, ad), 'utf8'));
    expect(icerik(path.join(kok, '.bin', 'kaynak'))).toEqual(once);
  });

  it('DK-2: önceki koşunun kalıntısı silinir', () => {
    const { goc } = denemeYollari('yavas');
    fs.mkdirSync(path.join(kok, goc), { recursive: true });
    fs.writeFileSync(path.join(kok, goc, '20250101000000_kalinti.sql'), 'select 1;');
    denemeKaynagiHazirla(kok, 'yavas');
    expect(fs.existsSync(path.join(kok, goc, '20250101000000_kalinti.sql'))).toBe(false);
  });

  it('DK-3: paket kaynağı hazır değilse `kaynak-yok` ile düşer', () => {
    fs.rmSync(path.join(kok, '.bin'), { recursive: true });
    expect(() => denemeKaynagiHazirla(kok, 'goclu')).toThrow(/^kaynak-yok \(npm run paket-hazirla\)$/);
  });

  it('DK-4: yazılan ayar electron-builder.yml ile yalnız göç klasörünün kaynağında ayrılır', () => {
    denemeKaynagiHazirla(kok, 'bozuk');
    const asil = fs.readFileSync(path.join(kok, 'electron-builder.yml'), 'utf8').split('\n');
    const turemis = fs.readFileSync(path.join(kok, denemeYollari('bozuk').ayar), 'utf8').split('\n');
    expect(turemis).toHaveLength(asil.length);
    expect(turemis.filter((satir, i) => satir !== asil[i])).toEqual(['  - from: .bin/kaynak-deneme/bozuk/goc']);
  });
});

describe('paketDenemeArgumanlari ve turOku', () => {
  it('DA-1: yayımlamaz; sürüm, çıktı klasörü ve türetilmiş ayar türe göredir', () => {
    expect(paketDenemeArgumanlari('0.9.1', 'goclu')).toEqual([
      '--win',
      '--publish',
      'never',
      '--config',
      '.bin/kaynak-deneme/goclu/electron-builder.yml',
      '-c.extraMetadata.version=0.9.4',
      '-c.directories.output=.bin/paket-goclu',
    ]);
  });

  it('DA-2: yalnız `--tur goclu|bozuk|yavas` kabul edilir', () => {
    for (const tur of DENEME_TURLERI) expect(turOku(['--tur', tur])).toBe(tur);
    for (const argv of [[], ['--tur'], ['--tur', 'baska'], ['goclu'], ['--tur', 'goclu', 'fazla']]) {
      expect(() => turOku(argv), argv.join(' ')).toThrow(/^tur-gecersiz \(--tur goclu\|bozuk\|yavas\)$/);
    }
  });

  it('DA-3: package.json üç deneme betiğini taşır', () => {
    const { scripts } = JSON.parse(fs.readFileSync(path.join(MASAUSTU, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    for (const tur of DENEME_TURLERI) expect(scripts[`paket-${tur}`]).toBe(`node arac/paket-deneme.ts --tur ${tur}`);
  });
});

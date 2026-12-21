// Masaüstü paket bekçisi (Y6-1, kart G2): bağımlılık listesi ve sürümleri onaylı tabloyla birebir kalır.
// Araç paketleri apps/web kilidindeki kurulu sürümlerle, sunucu programlarının ithal ettiği paketler
// supabase/functions içindeki `npm:` belirteçleriyle eşittir.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const PAKET_KOKU = path.resolve(import.meta.dirname, '..');
const DEPO_KOKU = path.resolve(PAKET_KOKU, '../..');

interface PaketDosyasi {
  main: string;
  type: string;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
}

const paket = JSON.parse(fs.readFileSync(path.join(PAKET_KOKU, 'package.json'), 'utf8')) as PaketDosyasi;
const tumu: Record<string, string> = { ...paket.dependencies, ...paket.devDependencies };

const ONAYLI_ADLAR = [
  '@eslint/js',
  '@pdf-lib/fontkit',
  '@playwright/test',
  '@supabase/supabase-js',
  '@types/node',
  'electron',
  'electron-builder',
  'electron-updater',
  'eslint',
  'pdf-lib',
  'typescript',
  'typescript-eslint',
  'vitest',
];

// `@playwright/test` Y7-9'dan beri web kilidinde yok (tarayıcı testleri masaüstünde); yalnız ONAYLI_ADLAR'da ölçülür.
const ARAC_PAKETLERI = [
  'typescript',
  'vitest',
  'eslint',
  '@eslint/js',
  'typescript-eslint',
  '@types/node',
];

const SUNUCU_PAKETLERI = ['@supabase/supabase-js', 'pdf-lib', '@pdf-lib/fontkit'];

function sunucuBelirtecleri(): Array<{ ad: string; surum: string }> {
  const kok = path.join(DEPO_KOKU, 'supabase/functions');
  const dosyalar = fs
    .readdirSync(kok, { recursive: true, encoding: 'utf8' })
    .filter((yol) => yol.endsWith('.ts') && !yol.split(/[\\/]/).includes('node_modules'));
  const sonuc: Array<{ ad: string; surum: string }> = [];
  const desen = /npm:(@supabase\/supabase-js|pdf-lib|@pdf-lib\/fontkit)@([^'"/\s]+)/g;
  for (const dosya of dosyalar) {
    const metin = fs.readFileSync(path.join(kok, dosya), 'utf8');
    for (const m of metin.matchAll(desen)) sonuc.push({ ad: m[1], surum: m[2].replace(/^[~^]/, '') });
  }
  return sonuc;
}

describe('paket-bekcisi (masaüstü bağımlılıkları onaylı tabloyla birebir)', () => {
  it('bağımlılık adları onaylı on üç adla birebir aynı, sürümler tam yazılmış', () => {
    expect(Object.keys(tumu).sort()).toEqual([...ONAYLI_ADLAR].sort());
    for (const [ad, surum] of Object.entries(tumu)) {
      expect(surum, ad).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });

  it('araç paketleri apps/web kilidindeki kurulu sürümlerle eşit', () => {
    const kilit = JSON.parse(fs.readFileSync(path.join(DEPO_KOKU, 'apps/web/package-lock.json'), 'utf8')) as {
      packages: Record<string, { version?: string }>;
    };
    for (const ad of ARAC_PAKETLERI) {
      expect(tumu[ad], ad).toBe(kilit.packages[`node_modules/${ad}`]?.version);
    }
  });

  it('sunucu programlarının ithal ettiği sürümlerle eşit; her paket için en az bir belirteç var', () => {
    const belirtecler = sunucuBelirtecleri();
    for (const ad of SUNUCU_PAKETLERI) {
      const bulunan = belirtecler.filter((b) => b.ad === ad);
      expect(bulunan.length, `${ad}: belirteç bulunmalı (kör-tarama sigortası)`).toBeGreaterThan(0);
      for (const b of bulunan) expect(b.surum, ad).toBe(tumu[ad]);
    }
  });

  it('electron 45.x, electron-builder 26.x; @electron/fuses ve vite doğrudan bağımlılık değil', () => {
    expect(tumu.electron).toMatch(/^45\./);
    expect(tumu['electron-builder']).toMatch(/^26\./);
    expect(tumu).not.toHaveProperty('@electron/fuses');
    expect(tumu).not.toHaveProperty('vite');
  });

  it('main ve type alanları', () => {
    expect(paket.main).toBe('dist/ana/giris.js');
    expect(paket.type).toBe('module');
  });
});

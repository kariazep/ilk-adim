// G116 K5 — Edge Function supabase-js sürüm paritesi bekçisi (K-G116-12 a, D-G116-8). `supabase/functions`
// altındaki `.ts` dosyalarında `from 'npm:@supabase/supabase-js@<sürüm>'` biçimindeki İÇE AKTARMA
// belirteçleri birbirine ve `apps/web/package.json` `dependencies["@supabase/supabase-js"]` aralığının
// `^` / `~` soyulmuş alt sınırına eşit olmalı. Yorum satırları SAYILMAZ (`//`, `/*`, `*` ile başlayan
// satır): bir başlık yorumu içe aktarma biçimini birebir anabilir.
// Taban 19 = 15 `index.ts` + 4 `_shared` modülü (Y3-2a — manage-support söküldü, 24 → 23 `index.ts`;
// Y3-3 — health ve public-prereg söküldü, 23 → 21 `index.ts`; Y3-4a — manage-mfa söküldü, 21 → 20
// `index.ts`; Y3-5a — iki program söküldü, 20 → 18 `index.ts`; `_shared/jwt-aal.ts` supabase-js
// içe aktarmaz, `_shared` sayısı 5 kalır; ölçülen yorum dışı belirteç sayısı 23, yani 25 → 23,
// her dosyada tek `import` satırı; Y3-6 — hız sınırlayıcı modülü söküldü, `_shared` 5 → 4, 23 → 22;
// Y4-9c — accept-invite söküldü, 18 → 17 `index.ts`, 22 → 21;
// Y4-10 — üyelik ve davet programı söküldü, 17 → 16 `index.ts`, 21 → 20;
// Y7-4 (2026-12-14) — `lottery-verify` silindi, 16 → 15 `index.ts`, 20 → 19).
// `readdirSync` `tests/node-globals.d.ts`'te bildirilmediğinden yalnız bu testin kullandığı imza yerel
// olarak daraltılır (`satir-atif-bekcisi.test.ts` deseni).
// Sürümsüz ya da yüzen (`^` / `~` / `latest`) belirteç de sapma sayılır (K5 denetçi bulgusu 1).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dizinFs = fs as unknown as {
  readdirSync(yol: string, secenek: { recursive: true }): string[];
};

const TEST_DIZINI = path.dirname(fileURLToPath(import.meta.url));
const WEB_PAKETI = path.resolve(TEST_DIZINI, '../package.json');
const EF_KOKU = path.resolve(TEST_DIZINI, '../../../supabase/functions');
const TABAN = 19;
const BELIRTEC = /from\s+['"]npm:@supabase\/supabase-js(?:@([^'"]*))?['"]/g;
const YORUM_SATIRI = /^\s*(\/\/|\/\*|\*)/;

interface Belirtec {
  dosya: string;
  surum: string;
}

function webAltSinir(): string {
  const paket = JSON.parse(fs.readFileSync(WEB_PAKETI, 'utf-8')) as { dependencies: Record<string, string> };
  return (paket.dependencies['@supabase/supabase-js'] ?? '').replace(/^[~^]/, '');
}

function efBelirtecleri(): Belirtec[] {
  const sonuc: Belirtec[] = [];
  const dosyalar = dizinFs
    .readdirSync(EF_KOKU, { recursive: true })
    .filter((yol) => yol.endsWith('.ts') && !yol.split(/[\\/]/).includes('node_modules'));
  for (const dosya of dosyalar) {
    for (const satir of fs.readFileSync(path.resolve(EF_KOKU, dosya), 'utf-8').split(/\r?\n/)) {
      if (YORUM_SATIRI.test(satir)) continue;
      for (const m of satir.matchAll(BELIRTEC)) sonuc.push({ dosya, surum: m[1] ?? '' });
    }
  }
  return sonuc;
}

describe('Edge Function supabase-js sürüm paritesi (G116 K5)', () => {
  it('her Edge Function içe aktarması supabase-js için web paketiyle aynı sürümü taşır', () => {
    const altSinir = webAltSinir();
    expect(altSinir).toMatch(/^\d+\.\d+\.\d+$/);
    const belirtecler = efBelirtecleri();
    expect(belirtecler.filter((b) => b.surum !== altSinir)).toEqual([]);
    expect([...new Set(belirtecler.map((b) => b.surum))]).toEqual([altSinir]);
  });

  it('içe aktarma sayısı tabanın altına düşmez', () => {
    expect(efBelirtecleri().length).toBeGreaterThanOrEqual(TABAN);
  });
});

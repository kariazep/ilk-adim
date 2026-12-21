import { describe, expect, it } from 'vitest';

// G57 Görev A1 — YENİ migration'larda `not in (select …)` YASAK (teknik-mimari.md'deki "Fail-closed guard kuralı" paragrafı).
// Eşik: G57 öncesi son damga 20260908100000; ondan BÜYÜK damgalı dosyalar taranır.
const ESIK = 20260908100000;
const KAYNAKLAR = import.meta.glob('../../../supabase/migrations/*.sql', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;

function damga(yol: string): number {
  const ad = yol.split('/').pop() ?? '';
  return Number(ad.slice(0, 14));
}
function yorumsuz(sql: string): string {
  return sql.split('\n').filter((s) => !s.trimStart().startsWith('--')).join('\n');
}

describe('migration-not-in-guard', () => {
  it('eşikten sonraki migration dosyaları bulunuyor (kör-tarama sigortası)', () => {
    expect(Object.keys(KAYNAKLAR).filter((y) => damga(y) > ESIK).length).toBeGreaterThan(0);
  });
  it('yeni migration\'larda `not in (select` geçmiyor', () => {
    const ihlal = Object.entries(KAYNAKLAR)
      .filter(([y]) => damga(y) > ESIK)
      .filter(([, sql]) => /not\s+in\s*\(\s*select/i.test(yorumsuz(sql)))
      .map(([y]) => y);
    expect(ihlal).toEqual([]);
  });
});

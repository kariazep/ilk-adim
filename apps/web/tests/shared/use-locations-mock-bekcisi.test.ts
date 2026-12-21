// apps/web/tests/shared/use-locations-mock-bekcisi.test.ts
// G60 D9 / G62 F — hook mock kalıbı bekçisi. `vi.mock` çağrısına verilen,
// gerçek modülü hiç yaymayan (yalnız `useLocations: vi.fn()` dönen) çıplak
// fabrika fonksiyonu, hook modülünün diğer dışa aktarımını (adı aşağıdaki
// sabitte: src/hooks/use-locations.tsx'teki `activeLocationStorageKey`) KORUMAZ — onu içe aktaran bir
// bileşen test altında sessizce `undefined` çağırır (latent hata). Doğru
// kalıp `...(await importOriginal())` yayılımıyla gerçek modülün diğer
// üyelerini korur, yalnız `useLocations`'ı değiştirir; storage-anahtarı
// üreticisi gerçek modülden gelmeye devam eder.
//
// Tarama mekanizması BİLEREK `node:fs` DEĞİL `import.meta.glob` (design-
// guard.test.ts / bulut-bekcisi.test.ts'teki AYNI kalıp): `@types/node` yalnız
// `tsconfig.node.json` programında, ana programın `types` listesinde değil (G117);
// `tests/node-globals.d.ts`'in elle bildirdiği dar `node:fs` yüzeyinde `readdirSync` YOK (yalnız
// GERÇEKTEN kullanılan `existsSync`/`readFileSync`, dosya başı ilkesi orada açık; Y7-7'ye dek
// tarayıcı e2e ağacındaydı). `import.meta.
// glob` Vite derleme-zamanı makrosu olduğundan Node çekirdek tiplerine hiç
// ihtiyaç duymaz.
import { describe, it, expect } from 'vitest';

const KENDI_ANAHTAR = '/tests/shared/use-locations-mock-bekcisi.test.ts';
const TUM_TEST_DOSYALARI = import.meta.glob('/tests/**/*.test.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const TARANACAK = Object.entries(TUM_TEST_DOSYALARI).filter(([yol]) => yol !== KENDI_ANAHTAR);

const CIPLAK_FABRIKA = /use-locations['"]\s*,\s*\(\)\s*=>/;

describe('use-locations mock kalıbı bekçisi (G60 D9 / G62 F)', () => {
  it('kapsama özdenetimi — glob gerçekten dosya buluyor (kör tarama değil)', () => {
    expect(TARANACAK.length).toBeGreaterThan(100);
  });

  it('çıplak `vi.mock(…use-locations, () => ({...}))` fabrikası yok', () => {
    const ihlaller = TARANACAK.filter(([, icerik]) => CIPLAK_FABRIKA.test(icerik)).map(([yol]) => yol);
    expect(ihlaller).toEqual([]);
  });

  // Sigorta: tarama mekanizması boş dönerse (yol kayması, glob deseni
  // kayması) yukarıdaki test yanlışlıkla YEŞİL görünür — bu test kör
  // taramayı yakalar (39 mock'lu dosya + gerçek hook'u test eden
  // tests/hooks/use-locations.test.tsx = 40).
  it('sigorta: `vi.mock(` + `use-locations` içeren dosya sayısı ≥ 40', () => {
    const sayim = TARANACAK.filter(
      ([, icerik]) => icerik.includes('vi.mock(') && icerik.includes('use-locations'),
    ).length;
    expect(sayim).toBeGreaterThanOrEqual(40);
  });
});

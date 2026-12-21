// apps/web/tests/legal-lazy-guard.test.ts — G61 Dalga B; G108'de güncellendi.
// `tests/appshell-lazy-guard.test.ts` kalıbının klonu: kaynak metin taranır
// (dosyalar HİÇ ÇALIŞTIRILMAZ), amaç metin gövdesinin (metinler.ts) YALNIZ
// platform-metin-govdesi.tsx tarafından statik import edildiğini ve hukuki metin
// sayfasının giriş paketine sızmadığını kalıcı sabitlemek (bkz. plan "Bundle"
// küresel kısıtı — check-bundle-budget.mjs 296 KB (G116 K10b kesin bütçe) gzip; betik Y7-8'de silindi,
// yerine kapı konmadı: dosyalar yerel diskten okunur).
// G108: herkese açık /hukuki/* sayfası gövdeyi o bileşenden alır, router sayfayı
// yalnız lazy() ile yükler. Y7-7 — giriş ekranı, giriş kabuğu, hukuki altbilgi,
// onay kutuları ve modal kalktı; onları ölçen K1 – K3 ve desenleri de kalktı.
import { describe, it, expect } from 'vitest';

const KAYNAKLAR = import.meta.glob(
  [
    '../src/features/legal/components/platform-metin-govdesi.tsx',
    '../src/routes/hukuki/metin.tsx',
    '../src/routes/router.tsx',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

function kaynak(dosyaSonu: string): string {
  const eslesen = Object.entries(KAYNAKLAR).find(([yol]) => yol.endsWith(dosyaSonu));
  return eslesen?.[1] ?? '';
}

const GOVDE = kaynak('features/legal/components/platform-metin-govdesi.tsx');
const SAYFA = kaynak('routes/hukuki/metin.tsx');
const ROUTER = kaynak('routes/router.tsx');

const METINLER_IMPORT = /from '\.\.\/metinler'/;
const GOVDE_IMPORT = /from '[^']*platform-metin-govdesi'/;
const METINLER_HERHANGI = /from\s+'[^']*metinler'/;
const LAZY_HUKUKI_METIN = /const HukukiMetinPage = lazy\(\s*\(\)\s*=>\s*import\(\s*'\.\/hukuki\/metin'\s*\)\s*\)/;
const STATIK_HUKUKI_METIN = /^\s*import .*hukuki\/metin/m;

describe('legal-lazy-guard — kapsam özdenetimi (kör-tarama sigortası)', () => {
  it('3 kaynak dosyanın hepsi bulundu ve her biri > 300 karakter', () => {
    for (const [ad, src] of [
      ['platform-metin-govdesi.tsx', GOVDE],
      ['routes/hukuki/metin.tsx', SAYFA],
      ['router.tsx', ROUTER],
    ] as const) {
      expect(src.length, `${ad} bulunamadı ya da çok kısa`).toBeGreaterThan(300);
    }
  });
});

describe('legal-lazy-guard — K4: platform-metin-govdesi.tsx metinler.ts STATİK import EDER', () => {
  it('platform-metin-govdesi.tsx: "from \'../metinler\'" VAR', () => {
    expect(METINLER_IMPORT.test(GOVDE)).toBe(true);
  });
});

describe('legal-lazy-guard — K5: routes/hukuki/metin.tsx gövdeyi govdesi bileşeninden alır, metinler.ts import ETMEZ', () => {
  it('routes/hukuki/metin.tsx: metinler importu YOK', () => {
    expect(METINLER_HERHANGI.test(SAYFA)).toBe(false);
  });
  it('routes/hukuki/metin.tsx: platform-metin-govdesi import edilir', () => {
    expect(GOVDE_IMPORT.test(SAYFA)).toBe(true);
  });
});

describe('legal-lazy-guard — K6: router.tsx hukuki metin sayfasını YALNIZ lazy( ile yükler', () => {
  it('router.tsx: hukuki/metin yalnız lazy( ile yüklenir (statik import satırı YOK)', () => {
    expect(LAZY_HUKUKI_METIN.test(ROUTER)).toBe(true);
    expect(STATIK_HUKUKI_METIN.test(ROUTER)).toBe(false);
  });
});

describe('legal-lazy-guard — öz-test (kalıpların gerçekten yakaladığının kanıtı)', () => {
  it('METINLER_IMPORT deseni doğru import satırını yakalar', () => {
    expect(METINLER_IMPORT.test("import { HUKUKI_METINLER } from '../metinler';")).toBe(true);
    expect(METINLER_IMPORT.test("import { HUKUKI_METINLER } from '../surumler';")).toBe(false);
  });

  it('GOVDE_IMPORT deseni govdesi importunu (göreli yolun hepsinde) yakalar, başka bileşen importunu yakalamaz', () => {
    expect(GOVDE_IMPORT.test("import { PlatformMetinGovdesi } from './platform-metin-govdesi';")).toBe(true);
    expect(
      GOVDE_IMPORT.test("import { PlatformMetinGovdesi } from '../../features/legal/components/platform-metin-govdesi';"),
    ).toBe(true);
    expect(GOVDE_IMPORT.test("import { Baska } from './baska-bilesen';")).toBe(false);
  });

  it('METINLER_HERHANGI deseni her göreli yoldaki metinler importunu yakalar, surumler importunu yakalamaz', () => {
    expect(METINLER_HERHANGI.test("import { HUKUKI_METINLER } from '../../features/legal/metinler';")).toBe(true);
    expect(METINLER_HERHANGI.test("import { HUKUKI_METINLER } from '../metinler';")).toBe(true);
    expect(METINLER_HERHANGI.test("import { HUKUKI_METIN_SURUMLERI } from '../../features/legal/surumler';")).toBe(false);
  });

  it('LAZY_HUKUKI_METIN deseni doğru lazy() çağrısını yakalar, statik importu yakalamaz', () => {
    expect(LAZY_HUKUKI_METIN.test("const HukukiMetinPage = lazy(() => import('./hukuki/metin'));")).toBe(true);
    expect(LAZY_HUKUKI_METIN.test("import HukukiMetinPage from './hukuki/metin';")).toBe(false);
  });

  it('STATIK_HUKUKI_METIN deseni statik import satırını yakalar, lazy satırını yakalamaz', () => {
    expect(STATIK_HUKUKI_METIN.test("import HukukiMetinPage from './hukuki/metin';")).toBe(true);
    expect(STATIK_HUKUKI_METIN.test("const HukukiMetinPage = lazy(() => import('./hukuki/metin'));")).toBe(false);
  });
});

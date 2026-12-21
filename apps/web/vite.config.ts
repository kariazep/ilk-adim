import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

// G65 T2 gerekçesi: jsdom ortamı saf `.test.ts` dosyalarında (DOM kurmayan,
// yalnız fonksiyon/RPC/edge-function mantığı sınayan testlerde) gereksiz DOM
// kurulum maliyeti doğuruyordu — bu dosyalar `node` ortamında da çalışır ama
// jest-dom matcher'ı (`toBeInTheDocument` vb.) veya başka DOM API'si
// kullandıkları için `jsdom` projesinde kalmaları gerekiyor.
// BAKIM KURALI: DOM kullanan `.test.ts` ya bu listeye eklenir ya da dosyanın ilk
// satırında bir `@vitest-environment jsdom` docblock'u taşır (emsal:
// `tests/lib/indir.test.ts`); yeni saf `.test.ts` otomatik `node` projesine
// düşer. `.test.tsx` daima jsdom'dur.
const DOM_TS = [
  'tests/features/bulletins-api.test.ts',
  'tests/features/children-api.test.ts',
  'tests/features/media-api.test.ts',
  'tests/features/staff-api.test.ts',
  'tests/lib/theme.test.ts',
  'tests/print-baslik.test.ts',
];

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@shared': path.resolve(import.meta.dirname, '../../packages/shared/src'),
      // packages/shared'ın zod importu monorepo köküne düşmesin (tsconfig
      // paths'teki eşlemenin build/vitest karşılığı — tek zod örneği):
      zod: path.resolve(import.meta.dirname, 'node_modules/zod'),
    },
  },
  // Bekçi testleri (ör. ef-cors-guard) monorepo kökündeki packages/ + supabase/ kaynaklarını
  // ?raw okur — varsayılan fs izni apps/web köküyle sınırlı olduğundan repo
  // kökü açılır (yalnız dev/test sunucusunu etkiler; vite build etkilenmez).
  server: { fs: { allow: [path.resolve(import.meta.dirname, '../..')] } },
  build: {
    // G117 (2026-10-29) — giriş yükü parçalama kuralı (teknik-mimari §10.4b): react-router 8.5 giriş
    // parçasını 28 küçük ön yüklenen parçaya bölüyordu (G116 K10: ≈ 9,6 KB salt parçalanma). React çekirdeği +
    // yönlendirici tek `react-[hash].js` parçasında: DSN'li ilk yükleme 281,81 → 272,52 KB, modulepreload
    // 50 → 19, tüm JS gzip 1 610 → 1 588 KB (yalıtık kopya ölçümü). `minSize` tek başına etkisiz; `minShareCount`,
    // `experimentalInlineCommonChunks` ve `strictExecutionOrder` varyantları ölçümde kötüleşti. Yeniden
    // değerlendirme: Vite / Rolldown majör geçişi. Yalnız üretim build'i (vitest ve dev sunucusu okumaz).
    rolldownOptions: {
      // Y6-5 kartı A7, G1 — iki HTML girişi: ana uygulama ve masaüstü kapı sayfası (`acilis.html`; veritabanı
      // istemcisi ve yönlendirici ithal etmez). Dev sunucusu ikisini de kendiliğinden sunar.
      input: {
        main: path.resolve(import.meta.dirname, 'index.html'),
        acilis: path.resolve(import.meta.dirname, 'acilis.html'),
      },
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|scheduler|react-router|@remix-run)[\\/]/,
            },
          ],
        },
      },
    },
  },
  test: {
    css: true,
    // G116 K3 — Vitest 5.0.4+ varsayılanı açık; bayat dönüşüm riski (vitest #11575) ve Vite 8.3.5
    // `code.charCodeAt` çakışması (#11682, düzeltme #11709 yayımlanmadı). Önbellek kazancı bu suite'te
    // ölçülmedi; yeniden değerlendirme: Vitest ≥ 5.1.
    fsModuleCache: false,
    // Vitest varsayılanı 5000 ms — süitin en yavaş testi bugün ~4,1 sn
    // (children-form.test.tsx vasi mahkeme fieldset), yani pay yalnız ~1 sn
    // kalıyordu; 10 sn'ye çıkarıldı. Sınır yalnız aşırı kaynak açlığında
    // devreye girer ve o durumda gerçek assertion hatasını genel
    // bir STACK_TRACE_ERROR'ın arkasına gizler (G47 deney 2'de 70 hatanın
    // 62'si buydu). G47'deki yarış durumunu maskelemez çünkü @testing-library
    // findBy zaman aşımları (1000/3000 ms) daha önce ateşlenir.
    // bkz. docs/audit/47-lottery-applications-flake.md §6
    testTimeout: 10_000,
    // Y7-7 kartı G3 — `test.env` kalktı: istemci ortam değişkeni okumaz, köprüsüz testlerde sabit adresle kurulur.
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['tests/**/*.test.ts'],
          // Varsayılan dışlamalar (node_modules, dist, .idea/.git/.cache)
          // korunur — ham DOM_TS bunları eziyordu (Opus Dalga C bulgusu).
          exclude: [...configDefaults.exclude, ...DOM_TS],
          setupFiles: [],
        },
      },
      {
        extends: true,
        test: {
          name: 'jsdom',
          environment: 'jsdom',
          setupFiles: ['tests/setup.ts'],
          include: ['tests/**/*.test.tsx', ...DOM_TS],
        },
      },
    ],
  },
});

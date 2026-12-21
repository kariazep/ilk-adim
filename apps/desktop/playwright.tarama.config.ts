// Masaüstü ekran ve düğme taramaları (Y7-7 kartı P3, G14, A4): olağan e2e'den ayrı yapılandırma. Yalnız
// `tests/e2e/tarama/*.tarama.ts` koşar; olağan `playwright.config.ts` bu dosyaları görmez (varsayılan desen
// `*.spec.ts`). Şablon kökler, test parolası ve bayat derleme denetimi olağan e2e ile aynı `globalSetup`tan gelir.
// Kullanım: `npm run ui:tara` / `npm run ui:dugme` (ortam: `TARAMA_TEMA`, `TARAMA_CIKTI` — tests/e2e/tarama/ortak.ts).
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e/tarama',
  testMatch: '**/*.tarama.ts',
  workers: 1,
  timeout: 7_200_000,
  reporter: 'list',
  outputDir: '.bin/tarama-cikti/_playwright',
  globalSetup: './tests/e2e/yardimci/sablon.ts',
});

// Masaüstü uçtan uca testleri (Y6-3 kartı A7; Y6-4 kartı A11): Playwright `_electron` ile gerçek Electron penceresi
// gerçek arka uçla açılır. Tek işçi: spec'ler aynı derlemeyi ve makinedeki tek örnek kilidini paylaşır.
// `globalSetup` (tests/e2e/yardimci/sablon.ts) bayat derlemeyi reddeder ve iki şablon kök kurar; döndürdüğü işlev
// şablonları siler. Yardımcı: tests/e2e/yardimci/uygulama.ts.
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 120000,
  // Y8-7 (K-Y8-30 (a)): yeniden deneme yalnız CI'da ve bir kez; ikinci denemede geçen test raporda "flaky" sayılır.
  // Yerelde yeniden deneme YOKTUR. CI'da unutulmuş `.only` koşuyu düşürür.
  retries: process.env.CI ? 1 : 0,
  forbidOnly: process.env.CI !== undefined,
  reporter: 'list',
  outputDir: '.bin/e2e-cikti',
  globalSetup: './tests/e2e/yardimci/sablon.ts',
});

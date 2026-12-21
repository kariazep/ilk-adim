import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // apps/web/vite.config.ts'teki `fsModuleCache` satırının G116 K3 gerekçesi: aynı vitest sürümü.
    fsModuleCache: false,
  },
});

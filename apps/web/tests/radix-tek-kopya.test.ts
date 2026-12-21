// G116 K7 — Radix tek kopya bekçisi (D-G116-9; plan Review Focus 4). Radix paketleri iç paketlerini TAM sürümle
// sabitler; 13 doğrudan paketten biri geride kalırsa aynı iç paketin iki sürümü yan yana kurulur. FocusScope ve
// DismissableLayer modül düzeyinde durum tuttuğundan iki kopya Presence / DismissableLayer / FocusScope bağlamlarını
// böler: odak yönetimi sonsuz özyinelemeye girer, vitest / jsdom süiti hata vermeden askıda kalır (upstream #4189).
// Bekçi `apps/web/package-lock.json` `packages` anahtarlarını okur: 11 iç paketin her biri kökte ya da iç içe TEK
// anahtar taşır; Radix 2026-10 hattı `react-use-previous`ı bıraktı (yalnız Select 2.3.7 çekiyordu), anahtar 0 olmalı.
// Radix 2026-12 hattı (ör. `react-dialog` 1.3.3 ve sonrası) `primitive` yerine `utils` iç paketini çeker (Y7-9):
// listede `utils` ölçülür, `primitive` anahtarı 0 olmalı.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TEST_DIZINI = path.dirname(fileURLToPath(import.meta.url));
const KILIT = path.resolve(TEST_DIZINI, '../package-lock.json');
const anahtarlar = Object.keys(
  (JSON.parse(fs.readFileSync(KILIT, 'utf-8')) as { packages: Record<string, unknown> }).packages,
);
const IC_PAKETLER = [
  'react-focus-scope',
  'react-dismissable-layer',
  'react-presence',
  'react-portal',
  'react-primitive',
  'react-context',
  'utils',
  'react-roving-focus',
  'react-collection',
  'react-popper',
  'react-slot',
] as const;

function anahtarSayisi(ad: string): number {
  return anahtarlar.filter((k) => new RegExp('^node_modules/(.*/)?@radix-ui/' + ad + '$').test(k)).length;
}

describe('Radix tek kopya bekçisi (G116 K7)', () => {
  it.each(IC_PAKETLER)('@radix-ui/%s kilitte tek anahtar taşır', (ad) => {
    expect(anahtarSayisi(ad)).toBe(1);
  });

  it('@radix-ui/react-use-previous kilitte yok (Radix 2026-10 hattı bıraktı)', () => {
    expect(anahtarSayisi('react-use-previous')).toBe(0);
  });

  it('@radix-ui/primitive kilitte yok (Radix 2026-12 hattı utils paketine geçti)', () => {
    expect(anahtarSayisi('primitive')).toBe(0);
  });
});

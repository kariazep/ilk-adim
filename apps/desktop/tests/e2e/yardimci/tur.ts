// K-Y6-10 ekran turu (Y6-4 kartı P4; Y6-5 kartı A9): `panel.spec.ts`ten taşındı; `panel.spec.ts` (tohumlu kök) ve
// `ilk-acilis.spec.ts` (sihirbazla yeni kurulmuş kök) aynı işlevi çağırır. İddialar taşımadan önceki gibidir.
import { expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const KOKEN = 'app://ilkadim';
// Hata durumu bileşeni (components/ui/error-state.tsx `ErrorState`): kök `role="alert"`, doğrudan çocuğu tehlike
// renkli ikon. `role="alert"` tek başına yetmez: alan hataları ve uyarı kutusu da bu rolü taşır.
const HATA_DURUMU = '[role="alert"]:has(> svg.text-semantic-danger)';

// Menü: apps/web components/layout/nav-items.ts (`YONETICI_PORTAL_OGELERI` + `YONETICI_KATEGORILER`); grup öğeleri
// kendi `to` adresiyle yazılır (yönlendirme grubun ilk sekmesine götürür).
const MENU_ADRESLERI = [
  '/',
  '/help',
  '/attendance',
  '/reports/new',
  '/children',
  '/guardians',
  '/classes',
  '/health',
  '/documents',
  '/announcements',
  '/daily-flow',
  '/meeting-notes',
  '/gallery',
  '/calendar',
  '/fees',
  '/finance/analytics',
  '/staff',
  '/transport',
  '/lottery/applications',
  '/reports/analytics',
  '/settings',
];
// Ayar sayfaları: apps/web features/settings/ayar-rotalari.ts `AYAR_ROTALARI`.
const AYAR_ADRESLERI = [
  '/settings/okul/bilgiler',
  '/settings/okul/kampusler',
  '/settings/okul/egitim-yili',
  '/settings/okul/yedekleme', // Y8-3 G16
  '/settings/okul/guncelleme', // Y8-5
  '/settings/kayit/evrak',
  '/settings/kayit/kvkk',
  '/settings/isleyis/gunluk-akis',
  '/settings/isleyis/devamsizlik',
  '/settings/hesabim',
];
// 21 menü öğesi Yardım Merkezi'ni (/help) ve Ayarlar kökünü (/settings) zaten içerir: 21 + 10 ayar sayfası = 31
// ayrık adres (Y8-3 Yedekleme sayfasıyla 29 → 30, Y8-5 Güncelleme sayfasıyla 30 → 31).
export const TUR_ADRESLERI = [...MENU_ADRESLERI, ...AYAR_ADRESLERI];
export const TUR_ADRES_SAYISI = 31;
// Turdaki bilinçli yönlendirmeler (adres → beklenen son yol). Ölçümde (2026-12-10) 29 adresin hiçbiri yönlenmedi,
// eşleme boş. Burada olmayan her sapma testi düşürür.
export const BEKLENEN_YONLENDIRMELER: Record<string, string> = {};

type Kayit = { z: string; d: string; o: string; a?: Record<string, unknown> };

function olaySatirlari(veriKoku: string, olay: string): Kayit[] {
  const dosya = path.join(veriKoku, 'gunluk', 'ilkadim.log');
  const metin = fs.existsSync(dosya) ? fs.readFileSync(dosya, 'utf8') : '';
  return metin
    .split('\n')
    .filter((satir) => satir !== '')
    .map((satir) => JSON.parse(satir) as Kayit)
    .filter((s) => s.o === olay);
}

/** Panel kabuğu ve sayfa başlığı görünür. */
async function panelHazir(sayfa: Page): Promise<void> {
  await expect(sayfa.locator('main#icerik h1').first()).toBeVisible({ timeout: 30_000 });
}

async function gezin(sayfa: Page, yol: string): Promise<void> {
  await sayfa.goto(`${KOKEN}${yol}`);
  await panelHazir(sayfa);
}

/**
 * Açık paneldeki sayfada 31 adresi sırayla açar: her adreste başlık var, sapma yok, hata durumu yok, konsol ve sayfa
 * hatası yok; günlükte `gecit-hata` satırı yok.
 */
export async function turuKos(sayfa: Page, veriKoku: string): Promise<void> {
  expect(new Set(TUR_ADRESLERI).size, 'ayrık adres sayısı').toBe(TUR_ADRES_SAYISI);
  expect(TUR_ADRESLERI).toHaveLength(TUR_ADRES_SAYISI);

  const konsolHatalari: string[] = [];
  const sayfaHatalari: string[] = [];
  sayfa.on('console', (ileti) => {
    if (ileti.type() === 'error') konsolHatalari.push(`${new URL(sayfa.url()).pathname}: ${ileti.text()}`);
  });
  sayfa.on('pageerror', (hata) => sayfaHatalari.push(`${new URL(sayfa.url()).pathname}: ${hata.name}`));

  const hataliEkranlar: string[] = [];
  const olcum: Array<{ adres: string; sonYol: string; baslik: string }> = [];
  for (const yol of TUR_ADRESLERI) {
    await gezin(sayfa, yol);
    await sayfa.waitForLoadState('networkidle');
    if ((await sayfa.locator(HATA_DURUMU).count()) > 0) hataliEkranlar.push(yol);
    const baslik = (await sayfa.locator('main#icerik h1').first().textContent())?.trim() ?? '';
    olcum.push({ adres: yol, sonYol: new URL(sayfa.url()).pathname, baslik });
  }
  console.info(`TUR_OLCUM ${JSON.stringify(olcum)}`);

  // Her adres kendi sayfasında kalmalı; bilinçli yönlendirme yalnız `BEKLENEN_YONLENDIRMELER`te adıyla yazılır.
  const sapmalar = olcum
    .filter(({ adres, sonYol }) => sonYol !== (BEKLENEN_YONLENDIRMELER[adres] ?? adres))
    .map(({ adres, sonYol }) => `${adres} -> ${sonYol}`);
  expect(sapmalar).toEqual([]);
  // İki adres aynı sayfaya düşerse tur o kadar az ekran açmış olur.
  expect(new Set(olcum.map((o) => o.sonYol)).size, 'ayrık son yol sayısı').toBe(TUR_ADRES_SAYISI);
  expect(hataliEkranlar).toEqual([]);
  expect(konsolHatalari).toEqual([]);
  expect(sayfaHatalari).toEqual([]);
  expect(olaySatirlari(veriKoku, 'gecit-hata')).toEqual([]);
}

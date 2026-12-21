// Taşınan web akışlarının ortak ekran yardımcısı (Y7-7 kartı A3, G12, G13). Spec düzeni `pdf.spec.ts` ile aynıdır:
// dosya başına tek tohumlu kök `os.tmpdir()` altında `beforeAll`da kurulur, uygulama ilk `ac()` çağrısında bir kez
// açılır, testler sırayla koşar ve `afterAll`da uygulama, kök ve testin kayıt klasörü silinir. Kayıt penceresi,
// iletişim kutuları ve dosya açma her `ac()` çağrısında `taklitKur` ile yeniden kurulur (kayıt sıfırlanır).
// Belirteç, parola ve kişisel değer test çıktısına yazılmaz: `restOku` hata durumunda yalnız HTTP durum kodunu verir.
import { expect, type ElectronApplication, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { WEB_KOKU, kokuTemizle, sablonuKopyala, taklitKur, uygulamayiAc, type AcikUygulama } from './uygulama.ts';

const KOKEN = 'app://ilkadim';

/** Uygulama kabuğunun içerik alanı. */
export function icerik(sayfa: Page): Locator {
  return sayfa.locator('main#icerik');
}

/** Metni taşıyan bildirim (sonner). */
export function toast(sayfa: Page, metin: string): Locator {
  return sayfa.locator('[data-sonner-toast]').filter({ hasText: metin });
}

/** Uygulama içi adrese gider; içerikteki ilk birinci düzey başlık görünene dek bekler. */
export async function gezin(sayfa: Page, yol: string): Promise<void> {
  await sayfa.goto(`${KOKEN}${yol}`);
  await expect(icerik(sayfa).locator('h1').first()).toBeVisible({ timeout: 30_000 });
}

export interface TohumluKok {
  ac(kaydetYolu?: string | null): Promise<{ uygulama: ElectronApplication; sayfa: Page; veriKoku: string }>;
  hedef: () => string; // testin kendi geçici kayıt klasörü
  kapat(): Promise<void>; // uygulama, kök ve hedef temizliği
}

async function sil(yol: string): Promise<void> {
  await fs.promises.rm(yol, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}

/** `tohumlu` şablonu yeni bir geçici köke kopyalar ve testin kayıt klasörünü açar (`beforeAll`da çağrılır). */
export async function tohumluKokKur(onek: string): Promise<TohumluKok> {
  const kok = await fs.promises.mkdtemp(path.join(os.tmpdir(), onek));
  let hedef = '';
  try {
    await fs.promises.rm(kok, { recursive: true, force: true });
    await sablonuKopyala(kok, 'tohumlu');
    hedef = await fs.promises.mkdtemp(path.join(os.tmpdir(), `${onek}hedef-`));
  } catch (hata) {
    await sil(kok);
    throw hata;
  }
  let acik: AcikUygulama | undefined;
  return {
    async ac(kaydetYolu = null) {
      if (acik === undefined) {
        const yeni = await uygulamayiAc({ veriKoku: kok });
        acik = yeni;
        await expect(icerik(yeni.sayfa).locator('h1').first()).toBeVisible({ timeout: 60_000 });
      }
      await taklitKur(acik.uygulama, { kaydetYolu, mesajKutusuSecimi: 1 });
      return { uygulama: acik.uygulama, sayfa: acik.sayfa, veriKoku: kok };
    },
    hedef: () => hedef,
    async kapat() {
      if (acik !== undefined) {
        await taklitKur(acik.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 }).catch(() => undefined);
        await acik.kapat();
        acik = undefined;
      }
      kokuTemizle(kok);
      await sil(kok);
      await sil(hedef);
    },
  };
}

/** PostgREST'ten okuma: pencerenin kendi oturumuyla `/rest/v1/<yol>` (yol sorgu dizgisini de taşır). */
export async function restOku<T>(sayfa: Page, yol: string): Promise<T[]> {
  const sonuc = await sayfa.evaluate(async (y) => {
    const kopru = (
      window as unknown as {
        ilkadim: {
          baglanti: { adres: string; anonAnahtar: string };
          oturumAl(): Promise<{ access_token: string }>;
        };
      }
    ).ilkadim;
    const yanit = await fetch(`${kopru.baglanti.adres}/rest/v1/${y}`, {
      headers: { apikey: kopru.baglanti.anonAnahtar, Authorization: `Bearer ${(await kopru.oturumAl()).access_token}` },
    });
    if (!yanit.ok) return { durum: yanit.status, satirlar: null };
    return { durum: yanit.status, satirlar: (await yanit.json()) as unknown };
  }, yol);
  if (!Array.isArray(sonuc.satirlar)) throw new Error(`/rest/v1 okunamadı (HTTP ${sonuc.durum})`);
  return sonuc.satirlar as T[];
}

// exceljs'in testlerin kullandığı dar yüzeyi (yapısal tip; paketin kendi tipleri masaüstü programına girmez).
export interface ExcelHucresi {
  value: unknown;
  readonly text: string;
}

export interface ExcelSatiri {
  /** 1 tabanlı dizi: 0. öğe kullanılmaz (exceljs sözleşmesi). */
  readonly values: unknown[];
  getCell(sutun: number): ExcelHucresi;
}

export interface ExcelSayfasi {
  readonly name: string;
  readonly rowCount: number;
  readonly actualRowCount: number;
  getRow(satir: number): ExcelSatiri;
  addRow(degerler: unknown[]): ExcelSatiri;
}

export interface ExcelKitabi {
  readonly worksheets: ExcelSayfasi[];
  getWorksheet(ad: string | number): ExcelSayfasi | undefined;
  addWorksheet(ad: string): ExcelSayfasi;
  readonly xlsx: {
    readFile(yol: string): Promise<unknown>;
    load(veri: Buffer | ArrayBuffer): Promise<unknown>;
    writeBuffer(): Promise<Buffer>;
  };
}

export interface ExceljsModulu {
  Workbook: new () => ExcelKitabi;
}

/** exceljs `apps/web/node_modules`ten çözülür (masaüstü paketinde yok; yeni paket eklenmez — G12). */
export function exceljsYukle(): ExceljsModulu {
  const gerektir = createRequire(path.join(WEB_KOKU, 'package.json'));
  return gerektir('exceljs') as ExceljsModulu;
}

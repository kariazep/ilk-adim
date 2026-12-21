// Yedeğin ayarı ve son durumu: `<veri kökü>\yedek.json` (Y8-3 kartı A2, G11; P1 iş 2). Electron ithal ETMEZ.
//
// Dosya yedeğin içine girmez (G11): yeni bilgisayarda olmadığı için klasör yeniden sorulur. Geri yükleme onu yalnız
// `geriYuklemeSonrasi` ile günceller (Y8-4 G11); seçilen klasör aynı kalır.
// Biçim `s: 1`; alan listesi kapalıdır. Okunamayan, bozuk ya da tanınmayan alanlı dosya boş ayar sayılır ve günlüğe
// yalnız `yedek-ayari-bozuk` düşer (yol yazılmaz). Yazım: geçici ad → diske indirme → yeniden adlandırma; geçersiz ayar
// yazılmaz. Seçilen klasörün yolu yalnız burada durur (günlüğe ve işlem kaydına yazılmaz).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { YedekAlmaHatasi } from '../../../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../gunluk.ts';
import { yedekAdiniCoz } from './saklama.ts';

// G1: `islem` yedekten hemen önceki işlem numarası (onluk; null = o anda bitmemiş işlem vardı, "boş iz");
// `anahtar` yedek anahtarının iki sarımının SHA-256 özeti (onaltılık).
export interface YedekIzi {
  islem: string | null;
  anahtar: string;
}

export interface YedekAyari {
  s: 1;
  hedef: string | null; // seçilen klasör (mutlak yol)
  secim: string | null; // klasörün seçildiği an (ISO)
  erteleme: string | null; // "Şimdilik geç" / "30 gün sonra hatırlat" anı (ISO)
  kurulumlar: string[]; // bu kopyanın kurulum kimlikleri (saklama yalnız bunlara dokunur, G8)
  sonYedek: { ad: string; tarih: string; bayt: number; iz: YedekIzi } | null; // günlük havuzun son yedeği
  sonKopya: { ad: string; tarih: string } | null; // klasöre son başarılı kopya
  kopyaDenemesi: { tarih: string; tamam: boolean } | null; // klasöre son kopya denemesi
  sonHata: YedekAlmaHatasi | null; // son yedek denemesi başarısızsa nedeni
  goc: { ad: string; surum: string; bayt: number } | null; // G9: açılış başarılı olana dek ilk göç yedeği
}

const HATALAR: readonly string[] = ['yer-yok', 'klasor-yok', 'dogrulama', 'iptal', 'bilinmeyen'] satisfies readonly YedekAlmaHatasi[];
const KIMLIK = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const TARIH = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const OZET = /^[0-9a-f]{64}$/;
const ISLEM = /^\d{1,20}$/;
const SURUM = /^\d{14}$/;
const YOL_EN_UZUN = 4096;
const ALANLAR = ['erteleme', 'goc', 'hedef', 'kopyaDenemesi', 'kurulumlar', 's', 'secim', 'sonHata', 'sonKopya', 'sonYedek'];

export function bosAyar(): YedekAyari {
  return {
    s: 1,
    hedef: null,
    secim: null,
    erteleme: null,
    kurulumlar: [],
    sonYedek: null,
    sonKopya: null,
    kopyaDenemesi: null,
    sonHata: null,
    goc: null,
  };
}

function nesneMi(d: unknown, alanlar: readonly string[]): d is Record<string, unknown> {
  if (d === null || typeof d !== 'object' || Array.isArray(d)) return false;
  return Object.keys(d).sort().join(',') === [...alanlar].sort().join(',');
}

function tarihMi(d: unknown): d is string {
  return typeof d === 'string' && TARIH.test(d) && !Number.isNaN(Date.parse(d));
}

function baytMi(d: unknown): d is number {
  return typeof d === 'number' && Number.isSafeInteger(d) && d >= 0;
}

function adMi(d: unknown): d is string {
  return typeof d === 'string' && yedekAdiniCoz(d) !== null;
}

function yaNull<T>(d: unknown, dogrula: (d: unknown) => d is T): d is T | null {
  return d === null || dogrula(d);
}

function hedefMi(d: unknown): d is string {
  return typeof d === 'string' && d.length <= YOL_EN_UZUN && path.isAbsolute(d) && !d.includes('\0');
}

function izMi(d: unknown): d is YedekIzi {
  return nesneMi(d, ['anahtar', 'islem']) && typeof d.anahtar === 'string' && OZET.test(d.anahtar) &&
    (d.islem === null || (typeof d.islem === 'string' && ISLEM.test(d.islem)));
}

function sonYedekMi(d: unknown): d is NonNullable<YedekAyari['sonYedek']> {
  return nesneMi(d, ['ad', 'bayt', 'iz', 'tarih']) && adMi(d.ad) && tarihMi(d.tarih) && baytMi(d.bayt) && izMi(d.iz);
}

function sonKopyaMi(d: unknown): d is NonNullable<YedekAyari['sonKopya']> {
  return nesneMi(d, ['ad', 'tarih']) && adMi(d.ad) && tarihMi(d.tarih);
}

function denemeMi(d: unknown): d is NonNullable<YedekAyari['kopyaDenemesi']> {
  return nesneMi(d, ['tamam', 'tarih']) && tarihMi(d.tarih) && typeof d.tamam === 'boolean';
}

function gocMu(d: unknown): d is NonNullable<YedekAyari['goc']> {
  return nesneMi(d, ['ad', 'bayt', 'surum']) && adMi(d.ad) && baytMi(d.bayt) && typeof d.surum === 'string' &&
    SURUM.test(d.surum);
}

function hataMi(d: unknown): d is YedekAlmaHatasi {
  return typeof d === 'string' && HATALAR.includes(d);
}

function kimliklerMi(d: unknown): d is string[] {
  return Array.isArray(d) && d.every((k) => typeof k === 'string' && KIMLIK.test(k));
}

export function ayarGecerliMi(d: unknown): d is YedekAyari {
  return (
    nesneMi(d, ALANLAR) &&
    d.s === 1 &&
    yaNull(d.hedef, hedefMi) &&
    yaNull(d.secim, tarihMi) &&
    yaNull(d.erteleme, tarihMi) &&
    kimliklerMi(d.kurulumlar) &&
    yaNull(d.sonYedek, sonYedekMi) &&
    yaNull(d.sonKopya, sonKopyaMi) &&
    yaNull(d.kopyaDenemesi, denemeMi) &&
    yaNull(d.sonHata, hataMi) &&
    yaNull(d.goc, gocMu)
  );
}

// Dosya yoksa boş ayar (günlüğe yazılmaz); okunamıyor ya da geçersizse boş ayar ve `yedek-ayari-bozuk`.
export function ayarOku(dosya: string, gunluk: Gunluk): YedekAyari {
  let metin: string;
  try {
    metin = fs.readFileSync(dosya, 'utf8');
  } catch (hata) {
    if ((hata as { code?: unknown }).code !== 'ENOENT') gunluk.uyari('yedek-ayari-bozuk');
    return bosAyar();
  }
  try {
    const ayar: unknown = JSON.parse(metin);
    if (ayarGecerliMi(ayar)) return ayar;
  } catch {
    // aşağıda bozuk sayılır
  }
  gunluk.uyari('yedek-ayari-bozuk');
  return bosAyar();
}

// Geçersiz ayar yazılmaz; yazılamazsa false ve var olan dosya olduğu gibi kalır.
export function ayarYaz(dosya: string, ayar: YedekAyari): boolean {
  if (!ayarGecerliMi(ayar)) return false;
  const gecici = `${dosya}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  try {
    fs.writeFileSync(gecici, `${JSON.stringify(ayar, null, 2)}\n`, { encoding: 'utf8', flag: 'wx', flush: true });
    fs.renameSync(gecici, dosya);
    return true;
  } catch {
    fs.rmSync(gecici, { force: true });
    return false;
  }
}

// Açılışta bu kopyanın güncel kurulum kimliği listeye eklenir; değişmediyse aynı nesne döner.
export function kurulumuEkle(ayar: YedekAyari, kimlik: string | null): YedekAyari {
  if (kimlik === null || !KIMLIK.test(kimlik) || ayar.kurulumlar.includes(kimlik)) return ayar;
  return { ...ayar, kurulumlar: [...ayar.kurulumlar, kimlik] };
}

// Y8-4 G11: geri yükleme kesinleşirken. Yedeğin kurulum kimliği bu kopyanınkilere eklenir, son yedeğin izi boşalır (ilk
// tur yeni yedek alır), açılışı bekleyen göç yedeği düşer. Seçilen klasör, seçim ve erteleme değişmez.
export function geriYuklemeSonrasi(ayar: YedekAyari, kurulum: string): YedekAyari {
  const { sonYedek } = ayar;
  return {
    ...kurulumuEkle(ayar, kurulum),
    sonYedek: sonYedek === null ? null : { ...sonYedek, iz: { ...sonYedek.iz, islem: null } },
    goc: null,
  };
}

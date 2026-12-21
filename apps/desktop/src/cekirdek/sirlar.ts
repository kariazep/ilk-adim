// Veritabanı sırlarının üretimi ve saklanması (Y6-4 kartı A2, G4, G5; "parola kuruldu" işareti ve sirlariYaz:
// Y6-6 kartı A3).
//
// Üç sır (vt-sirlari.ts `VeritabaniSirlari`) `{ "s": 1, … }` JSON'u olarak Windows'un koruma deposuyla
// (ana/guvenli-depo.ts `GuvenliDepo`) şifrelenir ve <veriKoku>\sirlar.bin dosyasına yazılır. Yazım atomiktir:
// önce `<dosya>.tmp`, sonra `rename`. Bu modül electron'ı ithal ETMEZ; depo ve "şifreleme anahtarı diske yazıldı mı"
// yoklaması dışarıdan gelir.
//
// Kurallar:
//   depo kullanılamıyor                          → SirHatasi 'depo-yok'
//   dosya çözülüyor ve içerik geçerli            → döner (depo isterse aynı sırlar yeniden şifrelenip yazılır)
//   dosya yok / çözülemiyor / içerik bozuk:
//     kurulum işareti VAR                        → SirHatasi 'eksik' ya da 'cozulemedi' (veri korunur)
//     kurulum işareti YOK                        → yeni sırlar üretilir (yarım küme zaten baştan kurulur)
//   yeni sır dosyası yazıldıktan sonra şifreleme anahtarı 10 sn içinde diske yazılmazsa dosya silinir
//   ve SirHatasi 'kalici-degil' (anahtar yazılmadan kurulan küme sonraki açılışta açılamazdı — kart Kanıt).
//
// Hata mesajı ve günlük sır, şifreli veri, dosya içeriği ya da dosya adı TAŞIMAZ: fs hataları yalnız hata
// koduyla yeniden sarılır.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { GuvenliDepo } from '../ana/guvenli-depo.ts';
import { sirlariDogrula, type VeritabaniSirlari } from './vt-sirlari.ts';

export type SirHataTuru = 'depo-yok' | 'eksik' | 'cozulemedi' | 'kalici-degil';

export class SirHatasi extends Error {
  readonly tur: SirHataTuru;
  constructor(tur: SirHataTuru) {
    super(`Veritabanı sırları kullanılamıyor (${tur})`);
    this.name = 'SirHatasi';
    this.tur = tur;
  }
}

const BICIM_SURUMU = 1;
const YOKLAMA_ARALIGI_MS = 100;
const YOKLAMA_SURESI_MS = 10_000;

type Okuma =
  | { tur: 'tamam'; sirlar: VeritabaniSirlari; kilitKuruldu: boolean; yenidenSifrele: boolean }
  | { tur: 'eksik' }
  | { tur: 'cozulemedi' };

function dosyaHatasi(islem: string, hata: unknown): Error {
  const kod = (hata as NodeJS.ErrnoException | null)?.code ?? 'bilinmiyor';
  return new Error(`Sır dosyası ${islem} (${kod})`);
}

// [A-Za-z0-9_-] alfabesi: base64url tam olarak bu 64 karakterdir; 3 bayt 4 karaktere düşer.
function rastgeleSir(uzunluk: number): string {
  return crypto.randomBytes((uzunluk / 4) * 3).toString('base64url');
}

function uret(): VeritabaniSirlari {
  return {
    postgresParolasi: rastgeleSir(32),
    authenticatorParolasi: rastgeleSir(32),
    jwtGizlisi: rastgeleSir(48),
  };
}

// "kilit": true alanı uygulama parolasının belirlendiğini gösterir (Y6-6 kartı A3); alanı olmayan eski dosya
// kilitKuruldu: false okunur. Biçim sürümü 1 kalır.
function icerigiAyristir(metin: string): { sirlar: VeritabaniSirlari; kilitKuruldu: boolean } | null {
  let veri: unknown;
  try {
    veri = JSON.parse(metin);
  } catch {
    return null;
  }
  if (typeof veri !== 'object' || veri === null || (veri as { s?: unknown }).s !== BICIM_SURUMU) return null;
  const { postgresParolasi, authenticatorParolasi, jwtGizlisi, kilit } = veri as Record<string, unknown>;
  const sirlar = { postgresParolasi, authenticatorParolasi, jwtGizlisi } as VeritabaniSirlari;
  try {
    sirlariDogrula(sirlar);
  } catch {
    return null;
  }
  return { sirlar, kilitKuruldu: kilit === true };
}

async function oku(dosya: string, depo: GuvenliDepo): Promise<Okuma> {
  let veri: Buffer;
  try {
    veri = await fs.promises.readFile(dosya);
  } catch (hata) {
    if ((hata as NodeJS.ErrnoException).code === 'ENOENT') return { tur: 'eksik' };
    throw dosyaHatasi('okunamadı', hata);
  }
  let cozulen: { metin: string; yenidenSifrele: boolean };
  try {
    cozulen = await depo.coz(veri);
  } catch {
    return { tur: 'cozulemedi' };
  }
  const icerik = icerigiAyristir(cozulen.metin);
  return icerik ? { tur: 'tamam', ...icerik, yenidenSifrele: cozulen.yenidenSifrele } : { tur: 'cozulemedi' };
}

async function yaz(dosya: string, depo: GuvenliDepo, sirlar: VeritabaniSirlari, kilitKuruldu: boolean): Promise<void> {
  const { postgresParolasi, authenticatorParolasi, jwtGizlisi } = sirlar;
  const icerik = { s: BICIM_SURUMU, postgresParolasi, authenticatorParolasi, jwtGizlisi, ...(kilitKuruldu ? { kilit: true } : {}) };
  const sifreli = await depo.sifrele(JSON.stringify(icerik));
  const gecici = `${dosya}.tmp`;
  try {
    await fs.promises.mkdir(path.dirname(dosya), { recursive: true });
    await fs.promises.writeFile(gecici, sifreli);
    await fs.promises.rename(gecici, dosya);
  } catch (hata) {
    await fs.promises.rm(gecici, { force: true });
    throw dosyaHatasi('yazılamadı', hata);
  }
}

const varsayilanBekle = (ms: number): Promise<void> => new Promise<void>((coz) => setTimeout(coz, ms));

async function anahtarKalicilasti(anahtarKaliciMi: () => boolean, bekle: (ms: number) => Promise<void>): Promise<boolean> {
  for (let gecen = 0; ; gecen += YOKLAMA_ARALIGI_MS) {
    if (anahtarKaliciMi()) return true;
    if (gecen >= YOKLAMA_SURESI_MS) return false;
    await bekle(YOKLAMA_ARALIGI_MS);
  }
}

export async function sirlariYukleVeyaUret(girdi: {
  dosya: string; // yollar.sirDosyasi
  depo: GuvenliDepo;
  kurulumTamamMi: boolean; // kurulum işareti var mı
  anahtarKaliciMi: () => boolean; // şifreleme anahtarı diske yazıldı mı (G5)
  bekle?: (ms: number) => Promise<void>;
}): Promise<{ sirlar: VeritabaniSirlari; yeniUretildi: boolean; kilitKuruldu: boolean }> {
  const { dosya, depo, kurulumTamamMi, anahtarKaliciMi } = girdi;
  const bekle = girdi.bekle ?? varsayilanBekle;

  if (!(await depo.kullanilabilirMi())) throw new SirHatasi('depo-yok');
  await fs.promises.rm(`${dosya}.tmp`, { force: true }).catch((hata: unknown) => {
    throw dosyaHatasi('temizlenemedi', hata);
  });

  const okuma = await oku(dosya, depo);
  if (okuma.tur === 'tamam') {
    if (okuma.yenidenSifrele) await yaz(dosya, depo, okuma.sirlar, okuma.kilitKuruldu);
    return { sirlar: okuma.sirlar, yeniUretildi: false, kilitKuruldu: okuma.kilitKuruldu };
  }
  if (kurulumTamamMi) throw new SirHatasi(okuma.tur);

  const sirlar = uret();
  await yaz(dosya, depo, sirlar, false);
  if (!(await anahtarKalicilasti(anahtarKaliciMi, bekle))) {
    await fs.promises.rm(dosya, { force: true });
    throw new SirHatasi('kalici-degil');
  }
  return { sirlar, yeniUretildi: true, kilitKuruldu: false };
}

// Bilinen sırları (yeniden) yazar: "parola kuruldu" işaretinin yazımı ve DPAPI kaybından sonra emanetten kurtarılan
// sırların yeni depoyla yazımı (Y6-6 kartı A3, G16). Yazım atomiktir. Şifreleme anahtarı 10 sn içinde diske
// yazılmazsa SirHatasi 'kalici-degil'; yazılan dosya SİLİNMEZ (sırları taşıyan tek kopya olabilir — kurtarma
// emanetten yine yapılabilir).
export async function sirlariYaz(girdi: {
  dosya: string; // yollar.sirDosyasi
  depo: GuvenliDepo;
  sirlar: VeritabaniSirlari;
  kilitKuruldu: boolean;
  anahtarKaliciMi: () => boolean;
  bekle?: (ms: number) => Promise<void>;
}): Promise<void> {
  const { dosya, depo, sirlar, kilitKuruldu, anahtarKaliciMi } = girdi;
  if (!(await depo.kullanilabilirMi())) throw new SirHatasi('depo-yok');
  await yaz(dosya, depo, sirlar, kilitKuruldu);
  if (!(await anahtarKalicilasti(anahtarKaliciMi, girdi.bekle ?? varsayilanBekle))) throw new SirHatasi('kalici-degil');
}

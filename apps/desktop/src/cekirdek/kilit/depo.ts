// Kilit dosyası deposu: <veriKoku>\kilit.json (Y6-6 kartı A1, G3). İç modüldür; kilit yöneticisi ve sır kurtarma
// kullanır.
//
// Dosya düz JSON'dur ve DPAPI ile şifrelenmez (DPAPI kaybında emanete ulaşılabilmeli). İçinde parola, kurtarma
// anahtarı ve sırlar düz metin YOKTUR: parolanın scrypt özeti ve sırların kurtarma anahtarıyla şifrelenmiş emaneti
// durur. Yazım atomiktir (`<dosya>.tmp` + `rename`) ve eşzamanlıdır: yanlış deneme sayısı doğrulama başlamadan diske
// inmiş olur (G8). Okuma katıdır: biçim, tür ve sınırlar denetlenir; uymayan dosya "okunamiyor" sayılır (G2 `bozuk`).
// Bilinmeyen ek alanlar okunan kayda taşınmaz.
//
// Sürüm 2 (Y8-2 kartı A3, G1): kayıt yedek anahtarının üç kopyasını da taşır (`yedek`: Windows korumasıyla şifreli
// kopya, parolayla ve kurtarma anahtarıyla sarılı kopyalar). Üçü tek dosyada, tek yazımda durur; birbirinden ayrı
// düşmez. Sürüm 1 dosya "okunamiyor" sayılır (geçiş kodu yok). Sarımların hesap değerleri burada yalnız sınırlarla
// denetlenir; türün sabitine birebir uyum açarken aranır (yedek/anahtar.ts `sarimGecerliMi`).
//
// Hata mesajı dosya yolu, adı ya da içeriği TAŞIMAZ: fs hataları yalnız hata koduyla yeniden sarılır.
import fs from 'node:fs';
import path from 'node:path';
import type { YedekAnahtariKaydi } from '../yedek/anahtar.ts';
import { bostaDakikaMi, type BostaDakika } from './bosta.ts';
import type { SayacKaydi } from './sayac.ts';

export interface ScryptKaydi {
  tuz: string; // base64
  N: number;
  r: number;
  p: number;
}
export type ParolaKaydi = ScryptKaydi & { ozet: string }; // ozet base64, 32 bayt
export type EmanetKaydi = ScryptKaydi & { iv: string; etiket: string; veri: string }; // AES-256-GCM, base64
export interface KilitKaydi {
  s: 2;
  parola: ParolaKaydi;
  emanet: EmanetKaydi;
  yedek: YedekAnahtariKaydi;
  sayac: SayacKaydi;
  bostaDakika: BostaDakika;
}

export type KilitOkuma = { tur: 'yok' } | { tur: 'okunamiyor' } | { tur: 'tamam'; kayit: KilitKaydi };

export const TUZ_BAYT = 16;
export const OZET_BAYT = 32;
export const IV_BAYT = 12;
export const ETIKET_BAYT = 16;
const EN_COK_N = 1_048_576;
const EN_COK_R = 16;
const EN_COK_P = 4;

function nesneMi(deger: unknown): deger is Record<string, unknown> {
  return typeof deger === 'object' && deger !== null && !Array.isArray(deger);
}

function tamSayiMi(deger: unknown, enAz: number, enCok: number): deger is number {
  return typeof deger === 'number' && Number.isSafeInteger(deger) && deger >= enAz && deger <= enCok;
}

// Katı base64: kodlanmış hâli girdiyle birebir aynı olmalı; uzunluk verilmişse çözülen bayt sayısı ona eşit olmalı.
function base64Mu(deger: unknown, bayt?: number): deger is string {
  if (typeof deger !== 'string' || deger === '') return false;
  const veri = Buffer.from(deger, 'base64');
  if (veri.length === 0 || veri.toString('base64') !== deger) return false;
  return bayt === undefined || veri.length === bayt;
}

function scryptOku(ham: unknown): ScryptKaydi | null {
  if (!nesneMi(ham)) return null;
  const { tuz, N, r, p } = ham;
  if (!base64Mu(tuz, TUZ_BAYT)) return null;
  if (!tamSayiMi(N, 2, EN_COK_N) || (N & (N - 1)) !== 0) return null;
  if (!tamSayiMi(r, 1, EN_COK_R) || !tamSayiMi(p, 1, EN_COK_P)) return null;
  return { tuz, N, r, p };
}

function parolaOku(ham: unknown): ParolaKaydi | null {
  const scrypt = scryptOku(ham);
  if (scrypt === null || !nesneMi(ham) || !base64Mu(ham.ozet, OZET_BAYT)) return null;
  return { ...scrypt, ozet: ham.ozet };
}

function emanetOku(ham: unknown): EmanetKaydi | null {
  const scrypt = scryptOku(ham);
  if (scrypt === null || !nesneMi(ham)) return null;
  const { iv, etiket, veri } = ham;
  if (!base64Mu(iv, IV_BAYT) || !base64Mu(etiket, ETIKET_BAYT) || !base64Mu(veri)) return null;
  return { ...scrypt, iv, etiket, veri };
}

function yedekOku(ham: unknown): YedekAnahtariKaydi | null {
  if (!nesneMi(ham) || !base64Mu(ham.bilgisayar)) return null;
  const parola = emanetOku(ham.parola);
  const kurtarma = emanetOku(ham.kurtarma);
  if (parola === null || kurtarma === null) return null;
  return { bilgisayar: ham.bilgisayar, parola, kurtarma };
}

function sayacOku(ham: unknown): SayacKaydi | null {
  if (!nesneMi(ham)) return null;
  const { yanlis, beklemeMs, baslangic, sonGorulen } = ham;
  const enCok = Number.MAX_SAFE_INTEGER;
  if (!tamSayiMi(yanlis, 0, enCok) || !tamSayiMi(beklemeMs, 0, enCok)) return null;
  if (!tamSayiMi(baslangic, 0, enCok) || !tamSayiMi(sonGorulen, 0, enCok)) return null;
  return { yanlis, beklemeMs, baslangic, sonGorulen };
}

function kayitOku(ham: unknown): KilitKaydi | null {
  if (!nesneMi(ham) || ham.s !== 2 || !bostaDakikaMi(ham.bostaDakika)) return null;
  const parola = parolaOku(ham.parola);
  const emanet = emanetOku(ham.emanet);
  const yedek = yedekOku(ham.yedek);
  const sayac = sayacOku(ham.sayac);
  if (parola === null || emanet === null || yedek === null || sayac === null) return null;
  return { s: 2, parola, emanet, yedek, sayac, bostaDakika: ham.bostaDakika };
}

export function kilitDosyasiniOku(dosya: string): KilitOkuma {
  let metin: string;
  try {
    metin = fs.readFileSync(dosya, 'utf8');
  } catch (hata) {
    return (hata as NodeJS.ErrnoException).code === 'ENOENT' ? { tur: 'yok' } : { tur: 'okunamiyor' };
  }
  let ham: unknown;
  try {
    ham = JSON.parse(metin);
  } catch {
    return { tur: 'okunamiyor' };
  }
  const kayit = kayitOku(ham);
  return kayit === null ? { tur: 'okunamiyor' } : { tur: 'tamam', kayit };
}

export function kilitDosyasiniYaz(dosya: string, kayit: KilitKaydi): void {
  const { s, parola, emanet, sayac, bostaDakika } = kayit;
  const yedek = { bilgisayar: kayit.yedek.bilgisayar, parola: kayit.yedek.parola, kurtarma: kayit.yedek.kurtarma };
  const metin = JSON.stringify({ s, parola, emanet, yedek, sayac, bostaDakika }, null, 2);
  const gecici = `${dosya}.tmp`;
  try {
    fs.mkdirSync(path.dirname(dosya), { recursive: true });
    fs.writeFileSync(gecici, metin, { encoding: 'utf8', flush: true });
    fs.renameSync(gecici, dosya);
  } catch (hata) {
    fs.rmSync(gecici, { force: true });
    throw yazimHatasi(hata);
  }
}

// Özgün hata `cause` olarak TAŞINMAZ: iletisi dosya yolunu içerir.
function yazimHatasi(hata: unknown): Error {
  const kod = (hata as NodeJS.ErrnoException | null)?.code ?? 'bilinmiyor';
  return new Error(`Kilit dosyası yazılamadı (${kod})`);
}

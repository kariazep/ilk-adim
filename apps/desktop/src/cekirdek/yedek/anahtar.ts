// Yedek anahtarı ve üç kopyası (Y8-2 kartı A3, G1, G2). Electron ithal ETMEZ; Windows koruması (DPAPI) dışarıdan
// verilir.
//
// Yedek anahtarı 32 bayt rastgeledir; her yedeğin veri anahtarını o sarar. Kilit dosyasında üç kopyası durur:
// - `bilgisayar`: Windows korumasıyla şifreli, base64 (yalnız bu bilgisayarda, bu kullanıcıyla açılır);
// - `parola`: uygulama parolasıyla sarılı — scrypt N 262 144, r 8, p 2 (G2; Electron'da ≈ 1,1 sn);
// - `kurtarma`: kurtarma anahtarıyla sarılı — scrypt emanetin hesabıyla (N 65 536, r 8, p 1): kurtarma anahtarı 120 bit
//   rastgele olduğundan kaba kuvvete yavaş hesap gerekmez. Kurtarma anahtarı sarılmadan önce düzlenir (küçük harf, boşluk
//   ve tire farkı sonucu değiştirmez).
// Sarım AES-256-GCM'dir; tür (`parola` / `kurtarma`) ek doğrulama verisi olarak şifreye katılır: bir sarım öbürünün
// yerine konamaz. Kayıt biçimi emanetinkiyle aynıdır (`EmanetKaydi`).
//
// Hesap değerleri kayıtta durur ama açarken kayda GÜVENİLMEZ: türün sabitinden farklı N, r ya da p taşıyan kayıt scrypt
// çağrılmadan reddedilir (G2) — kötü niyetli bir dosya programa gigabaytlarca bellek ayırtamaz.
//
// Açma işlevleri her başarısızlıkta `null` döner, hata fırlatmaz. Hiçbir ileti anahtar, sır ya da içerik taşımaz.
import crypto from 'node:crypto';
import type { GuvenliDepo } from '../../ana/guvenli-depo.ts';
import { ETIKET_BAYT, IV_BAYT, TUZ_BAYT, kilitDosyasiniOku, type EmanetKaydi, type ScryptKaydi } from '../kilit/depo.ts';
import { kurtarmaAnahtariniDuzle } from '../kilit/kurtarma-anahtari.ts';
import { SCRYPT_PARAMETRELERI, scryptTuret, varsayilanRastgele, type Rastgele } from '../kilit/parola.ts';

export type SarimKaydi = EmanetKaydi; // scrypt + AES-256-GCM, kilit/depo.ts
export interface YedekAnahtariKaydi {
  bilgisayar: string; // Windows korumasıyla şifreli yedek anahtarı, base64
  parola: SarimKaydi;
  kurtarma: SarimKaydi;
}
export const YEDEK_SCRYPT = { N: 262_144, r: 8, p: 2 } as const;
export type AnahtarDeposu = Pick<GuvenliDepo, 'sifrele' | 'coz'>;

type SarimTuru = 'parola' | 'kurtarma';

const SIFRE = 'aes-256-gcm';
const ANAHTAR_BAYT = 32;
const ALANLAR = ['N', 'etiket', 'iv', 'p', 'r', 'tuz', 'veri'];

function hesap(tur: SarimTuru): { N: number; r: number; p: number } {
  return tur === 'parola' ? YEDEK_SCRYPT : SCRYPT_PARAMETRELERI;
}

function ekVeri(tur: SarimTuru): Buffer {
  return Buffer.from(`ilkadim-yedek-anahtari/${tur}`, 'utf8');
}

// Parola birebir kullanılır (parola kuralı: kırpma ve normalleştirme yok); kurtarma anahtarı düzlenir.
function sirMetni(tur: SarimTuru, sir: unknown): string | null {
  if (tur === 'kurtarma') return kurtarmaAnahtariniDuzle(sir);
  return typeof sir === 'string' && sir !== '' ? sir : null;
}

// Katı base64: kodlanmış hâli girdiyle birebir aynı ve çözülen bayt sayısı verilen uzunlukta olmalı.
function base64Mu(deger: unknown, bayt: number): deger is string {
  if (typeof deger !== 'string' || deger === '') return false;
  const veri = Buffer.from(deger, 'base64');
  return veri.length === bayt && veri.toString('base64') === deger;
}

function anahtarMi(anahtar: unknown): anahtar is Buffer {
  return Buffer.isBuffer(anahtar) && anahtar.length === ANAHTAR_BAYT;
}

export function yedekAnahtariUret(rastgele: Rastgele = varsayilanRastgele): Buffer {
  const anahtar = rastgele(ANAHTAR_BAYT);
  if (!anahtarMi(anahtar)) throw new Error('Yedek anahtarı üretilemedi');
  return anahtar;
}

export async function yedekAnahtariniSar(g: {
  anahtar: Buffer;
  tur: SarimTuru;
  sir: string;
  rastgele?: Rastgele;
}): Promise<SarimKaydi> {
  const { anahtar, tur } = g;
  const rastgele = g.rastgele ?? varsayilanRastgele;
  if (!anahtarMi(anahtar)) throw new Error('Yedek anahtarı 32 bayt olmalı');
  const metin = sirMetni(tur, g.sir);
  if (metin === null) throw new Error('Yedek anahtarı sarılamadı: geçersiz sır');
  const scrypt: ScryptKaydi = { tuz: rastgele(TUZ_BAYT).toString('base64'), ...hesap(tur) };
  const sarimAnahtari = await scryptTuret(metin, scrypt, ANAHTAR_BAYT);
  const iv = rastgele(IV_BAYT);
  const sifreleyici = crypto.createCipheriv(SIFRE, sarimAnahtari, iv, { authTagLength: ETIKET_BAYT });
  sifreleyici.setAAD(ekVeri(tur));
  const veri = Buffer.concat([sifreleyici.update(anahtar), sifreleyici.final()]);
  return {
    ...scrypt,
    iv: iv.toString('base64'),
    etiket: sifreleyici.getAuthTag().toString('base64'),
    veri: veri.toString('base64'),
  };
}

export function sarimGecerliMi(kayit: unknown, tur: SarimTuru): kayit is SarimKaydi {
  if (typeof kayit !== 'object' || kayit === null || Array.isArray(kayit)) return false;
  const k = kayit as Record<string, unknown>;
  if (Object.keys(k).sort().join(',') !== ALANLAR.join(',')) return false;
  const { N, r, p } = hesap(tur);
  if (k.N !== N || k.r !== r || k.p !== p) return false;
  return (
    base64Mu(k.tuz, TUZ_BAYT) && base64Mu(k.iv, IV_BAYT) && base64Mu(k.etiket, ETIKET_BAYT) && base64Mu(k.veri, ANAHTAR_BAYT)
  );
}

export async function yedekSariminiAc(g: { kayit: SarimKaydi; tur: SarimTuru; sir: string }): Promise<Buffer | null> {
  const { kayit, tur } = g;
  if (!sarimGecerliMi(kayit, tur)) return null;
  const metin = sirMetni(tur, g.sir);
  if (metin === null) return null;
  try {
    const sarimAnahtari = await scryptTuret(metin, kayit, ANAHTAR_BAYT);
    const cozucu = crypto.createDecipheriv(SIFRE, sarimAnahtari, Buffer.from(kayit.iv, 'base64'), {
      authTagLength: ETIKET_BAYT,
    });
    cozucu.setAAD(ekVeri(tur));
    cozucu.setAuthTag(Buffer.from(kayit.etiket, 'base64'));
    const anahtar = Buffer.concat([cozucu.update(Buffer.from(kayit.veri, 'base64')), cozucu.final()]);
    return anahtarMi(anahtar) ? anahtar : null;
  } catch {
    return null;
  }
}

export async function bilgisayaraSar(depo: AnahtarDeposu, anahtar: Buffer): Promise<string> {
  if (!anahtarMi(anahtar)) throw new Error('Yedek anahtarı 32 bayt olmalı');
  return (await depo.sifrele(anahtar.toString('base64'))).toString('base64');
}

// Arka uç kapalıyken (geri yükleme) kilit dosyasındaki Windows kopyasını açar; dosya yok, okunamıyor ya da kopya bu
// bilgisayarda çözülemiyorsa `null`.
export async function buBilgisayarinAnahtari(g: { kilitDosyasi: string; depo: AnahtarDeposu }): Promise<Buffer | null> {
  const okuma = kilitDosyasiniOku(g.kilitDosyasi);
  return okuma.tur === 'tamam' ? bilgisayardanAc(g.depo, okuma.kayit.yedek.bilgisayar) : null;
}

export async function bilgisayardanAc(depo: AnahtarDeposu, sarili: string): Promise<Buffer | null> {
  try {
    if (typeof sarili !== 'string' || sarili === '') return null;
    const veri = Buffer.from(sarili, 'base64');
    if (veri.length === 0 || veri.toString('base64') !== sarili) return null;
    const { metin } = await depo.coz(veri);
    return base64Mu(metin, ANAHTAR_BAYT) ? Buffer.from(metin, 'base64') : null;
  } catch {
    return null;
  }
}

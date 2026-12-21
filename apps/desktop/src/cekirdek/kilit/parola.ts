// Uygulama parolasının kuralı ve scrypt özeti (Y6-6 kartı A2, G4, G5).
//
// Kural (K-Y6-2 (a)): 8 – 128 karakter (JavaScript `length`), başka kural yok; boşluk kırpılmaz, Unicode
// normalleştirilmez (parola birebir özetlenir). Özet: scrypt N 65 536, r 8, p 1, tuz 16 bayt, özet 32 bayt. Node'un
// varsayılan bellek sınırı 32 MB'tır; N 65 536 için 64 MB gerekir, `maxmem` açıkça verilir (kart Kanıt K1).
// Parametreler kayıtla saklanır; doğrulama kayıttaki parametrelerle yapılır ve `crypto.timingSafeEqual` ile
// karşılaştırılır. scrypt eşzamansız çağrılır: ana sürecin olay döngüsü ≈ 90 ms tıkanmaz.
import crypto from 'node:crypto';
import { OZET_BAYT, TUZ_BAYT, type ParolaKaydi, type ScryptKaydi } from './depo.ts';

export const PAROLA_EN_AZ = 8;
export const PAROLA_EN_COK = 128;

export const SCRYPT_PARAMETRELERI = { N: 65_536, r: 8, p: 1 } as const;
const EN_AZ_MAXMEM = 128 * 1024 * 1024;

export type Rastgele = (bayt: number) => Buffer;
export const varsayilanRastgele: Rastgele = (bayt) => crypto.randomBytes(bayt);

export function parolaGecerliMi(parola: unknown): parola is string {
  return typeof parola === 'string' && parola.length >= PAROLA_EN_AZ && parola.length <= PAROLA_EN_COK;
}

// scrypt'in bellek gereksinimi ≈ 128 · N · r bayttır; kayıttaki (sınırları depoda denetlenmiş) parametreler için yeter.
export function scryptTuret(metin: string, kayit: ScryptKaydi, uzunluk: number): Promise<Buffer> {
  const { N, r, p } = kayit;
  const maxmem = Math.max(EN_AZ_MAXMEM, 256 * N * r);
  return new Promise((coz, reddet) => {
    crypto.scrypt(Buffer.from(metin, 'utf8'), Buffer.from(kayit.tuz, 'base64'), uzunluk, { N, r, p, maxmem }, (hata, anahtar) => {
      if (hata) reddet(new Error('scrypt türetilemedi'));
      else coz(anahtar);
    });
  });
}

export function yeniScryptKaydi(rastgele: Rastgele = varsayilanRastgele): ScryptKaydi {
  return { tuz: rastgele(TUZ_BAYT).toString('base64'), ...SCRYPT_PARAMETRELERI };
}

export async function parolaOzetle(parola: string, rastgele: Rastgele = varsayilanRastgele): Promise<ParolaKaydi> {
  const scrypt = yeniScryptKaydi(rastgele);
  const ozet = await scryptTuret(parola, scrypt, OZET_BAYT);
  return { ...scrypt, ozet: ozet.toString('base64') };
}

export async function parolaDogrula(parola: string, kayit: ParolaKaydi): Promise<boolean> {
  const beklenen = Buffer.from(kayit.ozet, 'base64');
  if (beklenen.length !== OZET_BAYT) return false;
  try {
    return crypto.timingSafeEqual(await scryptTuret(parola, kayit, OZET_BAYT), beklenen);
  } catch {
    return false;
  }
}

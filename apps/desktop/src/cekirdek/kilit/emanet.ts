// Veritabanı sırlarının kurtarma anahtarıyla emaneti (Y6-6 kartı A1, A2, K-Y6-17 (a)). İç modüldür.
//
// Anahtar = scrypt(düzlenmiş 24 karakterlik kurtarma anahtarı, tuz 16 bayt, N 65 536, r 8, p 1) → 32 bayt.
// Şifre: AES-256-GCM, iv 12 bayt, etiket 16 bayt. Açık metin `{ postgresParolasi, authenticatorParolasi,
// jwtGizlisi }` JSON'udur. Çözme her başarısızlıkta (yanlış anahtar, değiştirilmiş alan, geçersiz içerik) `null`
// döner, hata fırlatmaz. Kurtarma anahtarı 120 bit rastgele olduğundan emanet kaba kuvvetle açılamaz.
import crypto from 'node:crypto';
import { sirlariDogrula, type VeritabaniSirlari } from '../vt-sirlari.ts';
import { ETIKET_BAYT, IV_BAYT, type EmanetKaydi } from './depo.ts';
import { scryptTuret, varsayilanRastgele, yeniScryptKaydi, type Rastgele } from './parola.ts';

const SIFRE = 'aes-256-gcm';
const ANAHTAR_BAYT = 32;

export async function emanetSar(g: {
  sirlar: VeritabaniSirlari;
  anahtar: string; // düzlenmiş kurtarma anahtarı (kurtarmaAnahtariniDuzle)
  rastgele?: Rastgele;
}): Promise<EmanetKaydi> {
  const rastgele = g.rastgele ?? varsayilanRastgele;
  const scrypt = yeniScryptKaydi(rastgele);
  const anahtar = await scryptTuret(g.anahtar, scrypt, ANAHTAR_BAYT);
  const iv = rastgele(IV_BAYT);
  const { postgresParolasi, authenticatorParolasi, jwtGizlisi } = g.sirlar;
  const sifreleyici = crypto.createCipheriv(SIFRE, anahtar, iv, { authTagLength: ETIKET_BAYT });
  const veri = Buffer.concat([
    sifreleyici.update(JSON.stringify({ postgresParolasi, authenticatorParolasi, jwtGizlisi }), 'utf8'),
    sifreleyici.final(),
  ]);
  return {
    ...scrypt,
    iv: iv.toString('base64'),
    etiket: sifreleyici.getAuthTag().toString('base64'),
    veri: veri.toString('base64'),
  };
}

export async function emanetCoz(kayit: EmanetKaydi, anahtarMetni: string): Promise<VeritabaniSirlari | null> {
  try {
    const anahtar = await scryptTuret(anahtarMetni, kayit, ANAHTAR_BAYT);
    const iv = Buffer.from(kayit.iv, 'base64');
    const etiket = Buffer.from(kayit.etiket, 'base64');
    if (iv.length !== IV_BAYT || etiket.length !== ETIKET_BAYT) return null;
    const cozucu = crypto.createDecipheriv(SIFRE, anahtar, iv, { authTagLength: ETIKET_BAYT });
    cozucu.setAuthTag(etiket);
    const metin = Buffer.concat([cozucu.update(Buffer.from(kayit.veri, 'base64')), cozucu.final()]).toString('utf8');
    const ham = JSON.parse(metin) as Record<string, unknown>;
    const sirlar = {
      postgresParolasi: ham.postgresParolasi,
      authenticatorParolasi: ham.authenticatorParolasi,
      jwtGizlisi: ham.jwtGizlisi,
    } as VeritabaniSirlari;
    sirlariDogrula(sirlar);
    return sirlar;
  } catch {
    return null;
  }
}

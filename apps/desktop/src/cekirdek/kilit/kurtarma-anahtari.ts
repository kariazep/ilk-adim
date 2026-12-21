// Kurtarma anahtarı (Y6-6 kartı A2, G6): 120 bit rastgele → 24 karakter, alfabe `0123456789ABCDEFGHJKMNPQRSTVWXYZ`
// (I, L, O, U yok), gösterim `XXXX-XXXX-XXXX-XXXX-XXXX-XXXX`. Girişte boşluk ve tire atılır, büyük harfe çevrilir,
// `O` → `0`, `I` ve `L` → `1`. Anahtar yalnız `parolaHazirla` yanıtında döner; bu modül onu hiçbir yere yazmaz.
import { varsayilanRastgele, type Rastgele } from './parola.ts';

const ALFABE = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const BAYT = 15;
const KARAKTER = 24;
const GRUP = 4;
const DUZ_KALIP = /^[0-9A-HJKMNP-TV-Z]{24}$/;

export function kurtarmaAnahtariUret(rastgele: Rastgele = varsayilanRastgele): string {
  const veri = rastgele(BAYT);
  let sayi = BigInt(`0x${veri.toString('hex')}`);
  const karakterler: string[] = [];
  for (let i = 0; i < KARAKTER; i += 1) {
    karakterler.unshift(ALFABE[Number(sayi & 31n)]);
    sayi >>= 5n;
  }
  const gruplar: string[] = [];
  for (let i = 0; i < KARAKTER; i += GRUP) gruplar.push(karakterler.slice(i, i + GRUP).join(''));
  return gruplar.join('-');
}

export function kurtarmaAnahtariniDuzle(girdi: unknown): string | null {
  if (typeof girdi !== 'string') return null;
  const duz = girdi
    .replace(/[\s-]/g, '')
    .toUpperCase()
    .replaceAll('O', '0')
    .replace(/[IL]/g, '1');
  return DUZ_KALIP.test(duz) ? duz : null;
}

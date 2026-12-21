// Çocuk süreç betiği (Y6-2 kartı P3): verilen kök ve migration klasörüyle veritabaniniHazirla'yı çağırır ve her
// ilerleme olayını standart çıktıya tek satır JSON olarak yazar. Kesilme testleri bu süreci göç sırasında öldürür;
// geride yetim bir PostgreSQL sunucusu ve yarıda kalmış bir psql kalır.
// Girdi standart girdiden JSON gelir ({ yollar, sirlar }; migration klasörü yollar.gocDizini'dir): sırlar komut
// satırına ve ortama yazılmaz. Öldürülmezse sunucuyu durdurur ve son satır olarak {"bitti":true} yazar.
import fs from 'node:fs';
import { veritabaniniHazirla } from '../../../src/cekirdek/goc.ts';
import type { VeritabaniSirlari } from '../../../src/cekirdek/vt-sirlari.ts';
import type { Yollar } from '../../../src/cekirdek/yollar.ts';

const girdi = JSON.parse(fs.readFileSync(0, 'utf8')) as { yollar: Yollar; sirlar: VeritabaniSirlari };
const { postgres } = await veritabaniniHazirla({
  ...girdi,
  ilerleme: (olay) => {
    process.stdout.write(`${JSON.stringify(olay)}\n`);
  },
});
await postgres.durdur();
process.stdout.write(`${JSON.stringify({ bitti: true })}\n`, () => process.exit(0));

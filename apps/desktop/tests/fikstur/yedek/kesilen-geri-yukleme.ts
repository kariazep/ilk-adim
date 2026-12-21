// Çocuk süreç betiği (Y8-2 kartı P4, GY-6): verilen köke geri yükleme yapar; her adım kancasında standart çıktıya
// {"n":sıra,"ad":adım} satırı yazar. `oldur` sıradaki kancaya gelince durur ve bekler (test süreci öldürür).
// Girdi standart girdiden JSON gelir ({ yollar, dosya, anahtar, oldur }): parola komut satırına ve ortama yazılmaz.
// Sahte güvenli depo testlerinkiyle aynıdır (ters çevrilmiş base64). Öldürülmezse son satır {"sonuc":…} olur.
import fs from 'node:fs';
import type { GuvenliDepo } from '../../../src/ana/guvenli-depo.ts';
import { gunlukAc } from '../../../src/cekirdek/gunluk.ts';
import { geriYukle, type GeriYukleAnahtari } from '../../../src/cekirdek/yedek/geri-yukle.ts';
import type { Yollar } from '../../../src/cekirdek/yollar.ts';

const girdi = JSON.parse(fs.readFileSync(0, 'utf8')) as {
  yollar: Yollar;
  dosya: string;
  anahtar: GeriYukleAnahtari;
  oldur: number;
};

const depo: GuvenliDepo = {
  kullanilabilirMi: async () => true,
  sifrele: async (metin) => Buffer.from(Buffer.from(metin, 'utf8').toString('base64').split('').reverse().join('')),
  coz: async (veri) => ({
    metin: Buffer.from(veri.toString().split('').reverse().join(''), 'base64').toString('utf8'),
    yenidenSifrele: false,
  }),
};

let n = 0;
const sonuc = await geriYukle({
  yollar: girdi.yollar,
  depo,
  anahtarKaliciMi: () => true,
  gunluk: gunlukAc({ dizin: girdi.yollar.gunlukDizini }),
  dosya: girdi.dosya,
  anahtar: girdi.anahtar,
  eskiyiSakla: false,
  adimda: async (ad) => {
    n += 1;
    await new Promise<void>((coz) => process.stdout.write(`${JSON.stringify({ n, ad })}\n`, () => coz()));
    if (n === girdi.oldur) {
      setInterval(() => undefined, 1000);
      await new Promise<never>(() => undefined);
    }
  },
});
process.stdout.write(`${JSON.stringify({ sonuc })}\n`, () => process.exit(0));

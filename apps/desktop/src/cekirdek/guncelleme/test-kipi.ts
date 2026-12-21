// Güncelleme test kipi (Y8-5 kartı A3, G13; K-Y8-24 (a), K-Y6-9 emsali). Güncelleme paketsiz çalıştırmada kapalıdır;
// uçtan uca testler gerçek kütüphaneyi sınayabilsin diye yalnız PAKETLENMEMİŞ çalıştırmada bu ortam değişkeniyle bu
// bilgisayardaki sahte beslemenin adresi verilebilir. Yalnız `http://127.0.0.1:<kapı>/…` biçimi kabul edilir; paketliyken
// değişken HİÇ okunmaz (ortam nesnesine dokunulmaz). Bu ad `src` ağacında yalnız bu dosyada geçer (bekçi:
// tests/ana-bekcisi.test.ts).

export const GUNCELLEME_TEST_DEGISKENI = 'ILKADIM_GUNCELLEME_ADRESI';

// Ham metin denetlenir (URL ayrıştırıcısı `2130706433` gibi yazımları 127.0.0.1'e çevirirdi); yol boşluksuzdur.
const BICIM = /^http:\/\/127\.0\.0\.1:(\d{1,5})(?:\/\S*)?$/;

export function guncellemeTestAdresi(girdi: { paketli: boolean; ortam: NodeJS.ProcessEnv }): string | null {
  if (girdi.paketli !== false) return null;
  const deger = girdi.ortam[GUNCELLEME_TEST_DEGISKENI];
  if (deger === undefined) return null;
  const eslesme = BICIM.exec(deger);
  if (eslesme === null) return null;
  const kapi = Number(eslesme[1]);
  return kapi >= 1 && kapi <= 65_535 ? deger : null;
}

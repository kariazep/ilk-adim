// Veritabanı sırları: biçim denetimi ve çıktı maskeleme (Y6-2 kartı A2, G3).
//
// Sırlar bu katmana girdi olarak gelir; üretim ve saklama Y6-5'in işidir. Değerler yalnız [A-Za-z0-9_-]
// karakterlerinden oluşur: SQL metnine ve bağlantı adresine kaçışsız, hatasız girer. Hata mesajları yalnız
// alanın ADINI taşır, değeri asla.

export interface VeritabaniSirlari {
  postgresParolasi: string;
  authenticatorParolasi: string;
  jwtGizlisi: string;
}

const ALFABE = /^[A-Za-z0-9_-]+$/;

const KURALLAR: ReadonlyArray<{ alan: keyof VeritabaniSirlari; enAz: number }> = [
  { alan: 'postgresParolasi', enAz: 24 },
  { alan: 'authenticatorParolasi', enAz: 24 },
  { alan: 'jwtGizlisi', enAz: 32 },
];

export function sirlariDogrula(sirlar: VeritabaniSirlari): void {
  for (const { alan, enAz } of KURALLAR) {
    const deger: unknown = sirlar[alan];
    if (typeof deger !== 'string') throw new Error(`Veritabanı sırrı geçersiz: ${alan} metin değil`);
    if (deger.length < enAz) throw new Error(`Veritabanı sırrı geçersiz: ${alan} en az ${enAz} karakter olmalı`);
    if (!ALFABE.test(deger)) {
      throw new Error(`Veritabanı sırrı geçersiz: ${alan} yalnız A-Z, a-z, 0-9, _ ve - karakterlerinden oluşmalı`);
    }
  }
}

// Üç değerin her geçişi "***" olur. Uzun değer önce değiştirilir: biri ötekinin parçasıysa kalıntı kalmaz.
export function maskele(metin: string, sirlar: VeritabaniSirlari): string {
  const degerler = [sirlar.postgresParolasi, sirlar.authenticatorParolasi, sirlar.jwtGizlisi]
    .filter((d) => typeof d === 'string' && d !== '')
    .sort((a, b) => b.length - a.length);
  let sonuc = metin;
  for (const deger of degerler) sonuc = sonuc.split(deger).join('***');
  return sonuc;
}

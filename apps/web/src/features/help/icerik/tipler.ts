// Yardım tek katalogdur (Y4-9b): uygulamaya yalnız kurucu ve yönetici girer, kayıtlar rol alanı taşımaz.
export interface YardimEkran {
  etiket: string; // menüdeki ad, ör. 'Öğrenciler'
  yol: string; // uygulama içi yol, ör. '/children'
}

export interface YardimKonu {
  id: string; // kebab-case, tekil; 'yonetici-…' önekli
  grup: string; // görünen grup başlığı
  baslik: string;
  ozet: string; // ≤ 160 karakter
  adimlar: readonly string[]; // 1–6 adım, her biri ≤ 200 karakter
  ekran: YardimEkran;
  etiketler: readonly string[]; // adımlarda AYNEN geçen arayüz etiketleri (düğme, sekme, menü adı); en az 1
  anahtarlar: readonly string[]; // arama sözcükleri, küçük harf; en az 2
}

export interface SikSorulan {
  id: string;
  soru: string;
  konuId: string;
}

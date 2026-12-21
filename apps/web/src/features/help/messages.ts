// features/help/messages.ts — Yardım Merkezi ekranının TÜM görünür metinleri
// burada (CLAUDE.md "Kod" — koda gömülü Türkçe YASAK). Sayfa tek görünümdür:
// konu listesi (arama dahil) ve sık sorulanlar. Dosya
// hiçbir şey ithal etmez.
export const YARDIM_METIN = {
  baslik: 'Yardım Merkezi',
  aciklama: 'İşlerin nasıl yapılacağını adım adım anlatan konular ve sık sorulanlar.',
  sss: {
    baslik: 'Sık sorulanlar',
  },
  konular: {
    baslik: 'Konular',
    ara: 'Konularda ara',
    bos: 'Aramanıza uyan konu yok. Başka bir sözcük deneyin.',
    varis: 'Varış',
    ekraniAc: (etiket: string) => `${etiket} ekranını aç`,
  },
} as const;

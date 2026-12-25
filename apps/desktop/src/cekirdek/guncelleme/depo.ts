// Güncellemelerin yayımlandığı depo (Y8-5 kartı A2; Y9-1b kartı, K-Y9-24 (a)): herkese açık kaynak deponun kendisi. Kurucu
// dosyaları onun sürümler sayfasındadır. electron-builder.yml'deki publish bloğunun sahibi ve deposu bu değerle aynı olmak
// zorundadır (tests/paket-yerlesim-bekcisi.test.ts); güncelleme isteklerinin ağ kuralı da izinli adresi buradan türetir.
export const GUNCELLEME_DEPOSU = { sahip: 'kariazep', depo: 'ilk-adim' } as const;

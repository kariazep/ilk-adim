// Güncellemelerin yayımlandığı dağıtım deposu (Y8-5 kartı A2, K-Y8-23 (a)). Depo herkese açıktır ve içinde yalnız kurucu
// dosyaları durur. electron-builder.yml'deki publish bloğunun sahibi ve deposu bu değerle aynı olmak zorundadır
// (tests/paket-yerlesim-bekcisi.test.ts); güncelleme isteklerinin ağ kuralı da izinli adresi buradan türetir.
export const GUNCELLEME_DEPOSU = { sahip: 'kariazep', depo: 'ilk-adim-kurulum' } as const;

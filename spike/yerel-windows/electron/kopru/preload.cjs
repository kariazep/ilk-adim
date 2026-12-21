// Köprü denemesi preload betiği. Sandbox'lı preload CommonJS olmak zorundadır (ESM olamaz).
// Sayfaya yalnız iki işlev açılır: sonuç bildirme ve ana süreçten komut dinleme.
// Her iki işlev de değer döndürmez (ipcRenderer nesnesi sayfaya sızmaz).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kopru', {
  bildir: (ad, sonuc) => {
    ipcRenderer.send('kopru:sonuc', ad, sonuc);
  },
  komutta: (cb) => {
    ipcRenderer.on('kopru:komut', (_olay, ad) => {
      cb(ad);
    });
  },
});

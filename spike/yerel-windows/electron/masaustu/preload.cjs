// D4a-B masaüstü denemesi preload betiği. Sandbox'lı preload CommonJS olmak zorundadır (ESM olamaz).
// Ürün kodu preload gerektirmez; sayfaya yalnız Electron sürümü (salt okunur bir dize) açılır ve
// böylece contextBridge köprüsünün sandbox altında çalıştığı görülür. ipcRenderer sayfaya sızmaz.
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('masaustu', { surum: process.versions.electron });

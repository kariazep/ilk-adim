// D5a-B kurulabilir deneme uygulamasının preload betiği. Sandbox'lı preload CommonJS olmak zorundadır (ESM olamaz).
// Sayfaya yalnız Electron sürümü (salt okunur bir dize) açılır; ipcRenderer sayfaya SIZMAZ.
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('masaustu', { surum: process.versions.electron });

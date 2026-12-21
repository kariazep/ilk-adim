// Kurulabilir deneme uygulamasının yolları ve sabitleri (D5a-B). Electron ana sürecinden içe aktarılır;
// içe aktarmak hiçbir yan etki üretmez: dosya yazılmaz, süreç başlatılmaz. Bu klasördeki modüller
// (surec, gizli, veritabani, postgrest, oturum, gecit-ince, olcum-kipi) yalnız Electron ana süreci içinde,
// paketlenmiş uygulamanın kendi kaynaklarıyla çalışır; arac/ klasöründeki deneme araçlarını İÇE AKTARMAZ
// (o araçlar yolları kendi modül konumundan kurar ve paket içinde yanlış yolu işaret ederdi).
//
// kaynakKoku  paketliyse <kurulum>\resources\kaynak (electron-builder extraResources), değilse dist-kaynak.
// veriKoku    ILKADIM_VERI (mutlak yol) ya da %ProgramData%\IlkAdim (K-YW-20: ürün yolları ASCII).
//             Paketlenmemiş çalıştırmada ILKADIM_VERI ZORUNLUDUR: ana makinede C:\ProgramData\IlkAdim
//             kendiliğinden oluşmasın diye varsayılana düşülmez.
import path from 'node:path';

export const HOST = '127.0.0.1';
export const PORTLAR = Object.freeze({ pg: 54480, postgrest: 54481, gecit: 54403 });

// Vite build'ine gömülü Supabase adresi (http://127.0.0.1:54403): ağ geçidi bu portta dinler.
export const KOK_ADRES = 'app://ilkadim';
export const API_KOKENI = `http://${HOST}:${PORTLAR.gecit}`;
export const API_WS_KOKENI = `ws://${HOST}:${PORTLAR.gecit}`;

export function yollariCoz({ paketli, ortam = process.env }) {
  const denemeKoku = path.join(import.meta.dirname, '..');
  const kaynakKoku = paketli ? path.join(process.resourcesPath, 'kaynak') : path.join(denemeKoku, 'dist-kaynak');

  const verilen = String(ortam.ILKADIM_VERI ?? '').trim();
  let veriKoku;
  if (verilen !== '') {
    if (!path.isAbsolute(verilen)) throw new Error('ILKADIM_VERI mutlak bir yol olmalı');
    veriKoku = path.resolve(verilen);
  } else if (paketli) {
    const ortakVeri = ortam.ProgramData ?? ortam.ALLUSERSPROFILE;
    if (typeof ortakVeri !== 'string' || ortakVeri === '') throw new Error('ProgramData klasörü bulunamadı');
    veriKoku = path.join(ortakVeri, 'IlkAdim');
  } else {
    throw new Error('Paketlenmemiş çalıştırmada ILKADIM_VERI gerekli (varsayılan veri kökü kullanılmaz)');
  }

  const calismaDizini = path.join(veriKoku, 'calisma');
  return {
    paketli,
    kaynakKoku,
    veriKoku,
    pgKumesi: path.join(veriKoku, 'pg'),
    gizliDizini: path.join(veriKoku, 'gizli'),
    gunlukDizini: path.join(veriKoku, 'gunluk'),
    userData: path.join(veriKoku, 'electron'),
    calismaDizini,
    isaretDosyasi: path.join(calismaDizini, 'ilk-calistirma-bitti.json'),
    paylasilanGeciciDizin: path.join(calismaDizini, 'pgshare'),
    postgrestPidDosyasi: path.join(calismaDizini, 'postgrest.pid'),
    pgBin: path.join(kaynakKoku, 'pg', 'bin'),
    pgPaylasilan: path.join(kaynakKoku, 'pg', 'share'),
    postgrestDizini: path.join(kaynakKoku, 'postgrest'),
    postgrestExe: path.join(kaynakKoku, 'postgrest', 'postgrest.exe'),
    sqlDizini: path.join(kaynakKoku, 'sql'),
    webDizini: path.join(kaynakKoku, 'web'),
    olcumKipiDosyasi: path.join(kaynakKoku, 'olcum-kipi.json'),
  };
}

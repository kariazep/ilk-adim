// app:// şemasının dosya kuralı (Y6-3 kartı A4). Saf işlevdir: diske yalnız çağıranın verdiği `dosyaVarMi` ile
// bakar; electron'ı ithal etmez. Kabuk (`uygulama-semasi.ts`) her isteği bu karara göre yanıtlar.
//
// Güvenlik sınırı: hiçbir girdi `webDizini` dışındaki bir dosyayı göstermez. Yol, adresin HAM metninden okunur
// (URL ayrıştırıcısının `..` temizliğine güvenilmez); kaçışı çözülmüş her parça tek tek denetlenir, sonra çözülen
// yolun kökün altında kaldığı ayrıca ölçülür.
import path from 'node:path';

export const UYGULAMA_KOKENI = 'app://ilkadim';

export type SemaYaniti = { tur: 'dosya'; yol: string; icerikTuru: string; html: boolean } | { tur: 'yok' };

const YOK: SemaYaniti = { tur: 'yok' };
const INDEX = 'index.html';

const ICERIK_TURLERI: Readonly<Record<string, string>> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  ico: 'image/x-icon',
  woff2: 'font/woff2',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  txt: 'text/plain; charset=utf-8',
};
const VARSAYILAN_ICERIK_TURU = 'application/octet-stream';

// Windows aygıt adları: klasörde dosya gibi görünür (`CON`, `nul.txt` …); hiçbir parça bu adla sunulmaz.
const AYGIT_ADI = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
// Parçada izin verilmeyen karakterler: ters bölü, iki nokta (sürücü harfi, alternatif veri akışı), denetim karakterleri.
const YASAK_KARAKTER = /[\\:\p{Cc}]/u;

function uzanti(parca: string): string {
  return path.extname(parca).slice(1).toLowerCase();
}

function dosyaYaniti(yol: string, ext: string): SemaYaniti {
  return { tur: 'dosya', yol, icerikTuru: ICERIK_TURLERI[ext] ?? VARSAYILAN_ICERIK_TURU, html: ext === 'html' };
}

// Ayrıştırıcının kökene dair kararı (şema, sunucu adı, port, kullanıcı bilgisi) + adresin ham yol metni.
function hamYol(url: string): string | null {
  let ayrik: URL;
  try {
    ayrik = new URL(url);
  } catch {
    return null;
  }
  if (ayrik.protocol !== 'app:' || ayrik.hostname !== 'ilkadim') return null;
  if (ayrik.port !== '' || ayrik.username !== '' || ayrik.password !== '') return null;
  const eslesme = /^app:\/\/[^/?#]*([^?#]*)/i.exec(url);
  return eslesme ? eslesme[1] : null;
}

// Ham yolu güvenli göreli parçalara çevirir; tek bir şüpheli parça bütün yolu reddeder.
function parcalar(ham: string): string[] | null {
  const sonuc: string[] = [];
  for (const kacisli of ham.split('/')) {
    if (kacisli === '') continue;
    let parca: string;
    try {
      parca = decodeURIComponent(kacisli);
    } catch {
      return null;
    }
    if (parca.includes('/') || YASAK_KARAKTER.test(parca)) return null;
    // Windows sondaki nokta ve boşluğu yok sayar ("favicon.ico." → "favicon.ico"); `.` ve `..` de bu kuralla düşer.
    if (/[. ]$/.test(parca)) return null;
    // 8.3 kısa adları ("INDEX~1.HTM" → "index.html") aynı dosyaya ikinci bir ad verir; derleme çıktısında "~" yoktur.
    if (/~\d/.test(parca)) return null;
    if (AYGIT_ADI.test(parca)) return null;
    sonuc.push(parca);
  }
  return sonuc;
}

function kokunAltindaMi(kok: string, yol: string): boolean {
  const goreli = path.relative(kok, yol);
  return goreli !== '' && !goreli.startsWith('..') && !path.isAbsolute(goreli);
}

// `dosyaVarMi` yalnız düzenli dosya için true dönmelidir (klasör için false).
export function semaYolunuCoz(girdi: {
  webDizini: string;
  url: string;
  dosyaVarMi: (yol: string) => boolean;
}): SemaYaniti {
  const ham = typeof girdi.url === 'string' ? hamYol(girdi.url) : null;
  if (ham === null) return YOK;
  const liste = parcalar(ham);
  if (liste === null) return YOK;

  const kok = path.resolve(girdi.webDizini);
  const index = path.join(kok, INDEX);
  const indexYaniti = (): SemaYaniti => (girdi.dosyaVarMi(index) ? dosyaYaniti(index, 'html') : YOK);
  if (liste.length === 0) return indexYaniti();

  const yol = path.resolve(kok, ...liste);
  if (!kokunAltindaMi(kok, yol)) return YOK;
  const ext = uzanti(liste[liste.length - 1]);
  if (girdi.dosyaVarMi(yol)) return dosyaYaniti(yol, ext);
  // Uzantısız yol arayüzün kendi yönlendiricisine aittir (ör. /children/123): sayfa index.html'den çizilir.
  return ext === '' ? indexYaniti() : YOK;
}

export function baslangicDenetimi(girdi: {
  webDizini: string;
  dosyaVarMi: (yol: string) => boolean;
}): 'tamam' | 'arayuz-yok' {
  return girdi.dosyaVarMi(path.join(path.resolve(girdi.webDizini), INDEX)) ? 'tamam' : 'arayuz-yok';
}

// Tanılama paketi (Y7-5 kartı A3, G3): günlük dizini ve ortam bilgisi parametre olarak gelir, düz metin döner.
// Electron ithal etmez (birim testinde geçici klasörle koşar); dosyayı köprü (`ana/kopruler/tanilama.ts`) yazar.
// Dönüş: metin ve içindeki günlük satırı sayısı (köprü günlüğe yalnız bu sayıyı yazar).
//   - günlük dosyaları `ilkadim.log`, `ilkadim.log.1` … (gunluk.ts döndürme düzeni) en eskiden en yeniye okunur;
//   - her satır `satiriAyikla` ile süzülür (atılan satır sayılır), zamana göre sıralanır, son 1 000 satır kalır;
//   - başlık A3'teki sekiz satırdır; disk şifrelemesi ya da dosya klasörü okunamazsa o satıra "okunamadı" yazılır
//     (dosya klasörü henüz yoksa — ilk yüklemede yaratılır — "0 dosya, 0 bayt" yazılır);
//   - bütün metin `sonSuzgec`ten geçer. Bilgisayar adı, Windows kullanıcı adı, veri kökü yolu ve okul adı yazılmaz.
import fs from 'node:fs';
import path from 'node:path';
import type { VeritabaniSirlari } from '../vt-sirlari.ts';
import { satiriAyikla, sonSuzgec } from './ayikla.ts';

export interface TanilamaOrtami {
  olusturulma: Date;
  uygulamaSurumu: string;
  paketli: boolean;
  electron: string;
  chrome: string;
  node: string;
  windows: string; // işletim sistemi sürümü (os.release())
  mimari: string; // os.arch()
  bellekBayt: number; // os.totalmem()
  diskSifreleme: string | null; // durum kodu (`acik`, `kilitli:<neden>`); okunamadıysa null
}

const AZAMI_SATIR = 1000;
const GUNLUK_DOSYASI = /^ilkadim\.log(?:\.(\d+))?$/;
const OKUNAMADI = 'okunamadı';
const AYRAC = '--- günlük ---';

/** Varsayılan dosya adı: yerel tarihle `IlkAdim-Tanilama-<YYYY-AA-GG>.txt`. */
export function tanilamaDosyaAdi(tarih: Date): string {
  const iki = (sayi: number): string => String(sayi).padStart(2, '0');
  return `IlkAdim-Tanilama-${tarih.getFullYear()}-${iki(tarih.getMonth() + 1)}-${iki(tarih.getDate())}.txt`;
}

// Günlük dosyaları, en eskiden (en büyük sonek) en yeniye (soneksiz) doğru.
function gunlukDosyalari(dizin: string): string[] {
  let adlar: string[];
  try {
    adlar = fs.readdirSync(dizin);
  } catch {
    return [];
  }
  return adlar
    .map((ad) => ({ ad, eslesme: GUNLUK_DOSYASI.exec(ad) }))
    .filter((g): g is { ad: string; eslesme: RegExpExecArray } => g.eslesme !== null)
    .map(({ ad, eslesme }) => ({ ad, sira: eslesme[1] === undefined ? 0 : Number(eslesme[1]) }))
    .sort((a, b) => b.sira - a.sira)
    .map(({ ad }) => path.join(dizin, ad));
}

function gunluguOku(dizin: string): { dosya: number; satirlar: string[]; atilan: number } {
  let dosya = 0;
  let atilan = 0;
  const kayitlar: Array<{ z: string; satir: string }> = [];
  for (const yol of gunlukDosyalari(dizin)) {
    let icerik: string;
    try {
      icerik = fs.readFileSync(yol, 'utf8');
    } catch {
      continue;
    }
    dosya++;
    for (const ham of icerik.split('\n')) {
      if (ham.trim() === '') continue;
      const satir = satiriAyikla(ham);
      if (satir === null) {
        atilan++;
        continue;
      }
      kayitlar.push({ z: satir.slice(0, satir.indexOf(' ')), satir });
    }
  }
  // Kararlı sıralama: aynı zamandaki satırlar dosyadaki sırasını korur.
  kayitlar.sort((a, b) => (a.z < b.z ? -1 : a.z > b.z ? 1 : 0));
  return { dosya, satirlar: kayitlar.slice(-AZAMI_SATIR).map((k) => k.satir), atilan };
}

function klasorOzeti(dizin: string): string {
  try {
    let sayi = 0;
    let bayt = 0;
    for (const giris of fs.readdirSync(dizin, { recursive: true, withFileTypes: true })) {
      if (!giris.isFile()) continue;
      sayi++;
      bayt += fs.statSync(path.join(giris.parentPath, giris.name)).size;
    }
    return `${sayi} dosya, ${bayt} bayt`;
  } catch (hata) {
    // Klasör ilk dosya yüklenene dek yaratılmaz: yokluğu olağan durumdur, arıza değil.
    return (hata as { code?: unknown }).code === 'ENOENT' ? '0 dosya, 0 bayt' : OKUNAMADI;
  }
}

export function tanilamaMetni(girdi: {
  gunlukDizini: string;
  dosyalarDizini: string;
  ortam: TanilamaOrtami;
  sirlar?: VeritabaniSirlari | null;
}): { metin: string; satir: number } {
  const { ortam } = girdi;
  const gunluk = gunluguOku(girdi.gunlukDizini);
  const satirlar = [
    'İLK ADIM tanılama dosyası',
    `Oluşturulma: ${ortam.olusturulma.toISOString()}`,
    `Uygulama sürümü: ${ortam.uygulamaSurumu} (paketli: ${ortam.paketli ? 'evet' : 'hayır'})`,
    `Electron ${ortam.electron} · Chrome ${ortam.chrome} · Node ${ortam.node}`,
    `Windows ${ortam.windows} (${ortam.mimari}) · bellek ${(ortam.bellekBayt / 1024 ** 3).toFixed(1)} GB`,
    `Disk şifrelemesi: ${ortam.diskSifreleme ?? OKUNAMADI}`,
    `Dosya klasörü: ${klasorOzeti(girdi.dosyalarDizini)}`,
    `Günlük: ${gunluk.dosya} dosya, son ${gunluk.satirlar.length} satır, atılan ${gunluk.atilan} satır`,
    AYRAC,
    ...gunluk.satirlar,
  ];
  return { metin: sonSuzgec(`${satirlar.join('\n')}\n`, girdi.sirlar), satir: gunluk.satirlar.length };
}

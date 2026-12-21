import type { MediaItemWithUrl } from './api';
import { MEDIA_METIN } from './messages';

// features/media/klasore-kaydet.ts — Y4-5b F7: galerinin listelenen öğelerini
// kullanıcının seçtiği klasöre yazar (tarayıcının klasör seçme penceresi; yeni
// paket yok). Hedef ortam Electron / Chromium; pencereyi desteklemeyen
// tarayıcıda düğme hiç görünmez (galeri-sekmesi.tsx).
//
// Dar yerel tipler — TypeScript'in DOM kitaplığı `showDirectoryPicker`ı
// tanımıyor; yalnız burada kullanılan üyeler bildirilir.
export interface YazilabilirDosya {
  write(veri: Blob): Promise<void>;
  close(): Promise<void>;
}

export interface DosyaTanitici {
  createWritable(): Promise<YazilabilirDosya>;
}

export interface KlasorTanitici {
  getFileHandle(ad: string, secenek: { create: boolean }): Promise<DosyaTanitici>;
}

type KlasorSecici = () => Promise<KlasorTanitici>;

export function klasorSeciciVar(): boolean {
  return 'showDirectoryPicker' in window;
}

export function klasorSec(): Promise<KlasorTanitici> {
  // Çağıran önce `klasorSeciciVar()` ile varlığı denetler (düğme yalnız o zaman görünür).
  return (window as unknown as { showDirectoryPicker: KlasorSecici }).showDirectoryPicker();
}

// Windows'ta dosya adına girmeyen karakterler + denetim karakterleri.
// eslint-disable-next-line no-control-regex
const YASAK_KARAKTER = /[/\\:*?"<>|\u0000-\u001f\u007f]/g;

const TARIH_BICIMI = new Intl.DateTimeFormat('tr-TR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Europe/Istanbul',
});

// `<başlık>-<gg.aa.yyyy>.<uzantı>`; ad `kullanilanlar`da varsa (büyük / küçük
// harf ayrımı yok — Windows klasörü) `-2`, `-3` … eklenir. Seçilen adı
// kullanılanlara eklemek çağıranın işidir.
export function dosyaAdiUret(
  baslik: string,
  tarih: string,
  uzanti: string,
  kullanilanlar: ReadonlySet<string>,
): string {
  const temiz = baslik.replace(YASAK_KARAKTER, '').trim().replace(/[.\s]+$/, '');
  const kok = `${temiz || MEDIA_METIN.klasoreKaydet.yedekAd}-${TARIH_BICIMI.format(new Date(tarih))}`;
  const dolu = new Set([...kullanilanlar].map((ad) => ad.toLocaleLowerCase('tr')));
  let aday = `${kok}.${uzanti}`;
  for (let sira = 2; dolu.has(aday.toLocaleLowerCase('tr')); sira += 1) {
    aday = `${kok}-${sira}.${uzanti}`;
  }
  return aday;
}

// Uzantı depolama yolundan (manage-media EF'i yolu `<uuid>.<uzantı>` üretir);
// yolda uzantı yoksa içerik türünden.
function uzantiBul(oge: MediaItemWithUrl): string {
  const nokta = oge.storagePath.lastIndexOf('.');
  const yolUzantisi = nokta > oge.storagePath.lastIndexOf('/') ? oge.storagePath.slice(nokta + 1).toLowerCase() : '';
  if (/^[a-z0-9]+$/.test(yolUzantisi)) return yolUzantisi;
  return oge.contentType === 'video' ? 'mp4' : 'jpg';
}

export interface KaydetSonucu {
  toplam: number;
  kaydedilen: number;
}

// Her öğe: imzalı adresten indir → klasöre yaz. Başarısız öğe sayılmaz ama
// döngüyü durdurmaz; `ilerleme` her öğeden sonra (tamamlanan, toplam) ile çağrılır.
export async function klasoreKaydet(
  ogeler: readonly MediaItemWithUrl[],
  klasor: KlasorTanitici,
  ilerleme: (tamamlanan: number, toplam: number) => void,
): Promise<KaydetSonucu> {
  const toplam = ogeler.length;
  const kullanilanlar = new Set<string>();
  let kaydedilen = 0;

  for (const [sira, oge] of ogeler.entries()) {
    try {
      if (!oge.url) throw new Error('adres_yok');
      const yanit = await fetch(oge.url);
      if (!yanit.ok) throw new Error(`indirilemedi_${yanit.status}`);
      const veri = await yanit.blob();
      const ad = dosyaAdiUret(oge.title, oge.createdAt, uzantiBul(oge), kullanilanlar);
      const dosya = await klasor.getFileHandle(ad, { create: true });
      const yazici = await dosya.createWritable();
      await yazici.write(veri);
      await yazici.close();
      kullanilanlar.add(ad);
      kaydedilen += 1;
    } catch {
      // Başarısız öğe sonuç iletisindeki farkta görünür; döngü sürer.
    } finally {
      ilerleme(sira + 1, toplam);
    }
  }

  return { toplam, kaydedilen };
}

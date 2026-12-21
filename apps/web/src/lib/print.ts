import type { KaydetSonucu } from '@shared/masaustu-kopru';
import { masaustuKoprusu } from './masaustu';

// Yazdırma sırasında document.title'ı anlamlı bir belge adına çevirir —
// tarayıcının "PDF olarak kaydet" önerisi bu addan türer (06 raporu A4/B7).
// afterprint'te orijinal başlık GERİ YÜKLENİR (sekme adı kalıcı bozulmaz).
//
// Düzeltme turu 1 (Ö1) — arada afterprint OLMADAN iki çağrı yapılırsa (ör.
// kullanıcı hızlıca iki farklı "Yazdır" tetikler) önceki bekleyen
// listener'ı TEMİZLEMEDEN yeni bir tane eklemek iki listener'ın
// BİRİKMESİNE yol açardı: tek afterprint tetiklendiğinde yalnız SON eklenen
// (once:true) çalışırdı, ama asıl hata restore edilen başlığın İLK
// çağrının GEÇİCİ başlığı OLABİLMESİYDİ — sekme başlığı kalıcı bozulurdu.
// Modül düzeyinde tek bir "bekleyen temizleme" referansı tutulur: yeni
// çağrı önce varsa eskisini `removeEventListener` eder + EN BAŞTAKİ
// orijinal başlığı geri yükler, sonra kendi listener'ını kurar (aynı anda
// yalnız TEK bekleyen print-başlığı olabilir — document.title zaten
// sekme-genelinde tekildir).
let bekleyenTemizle: (() => void) | null = null;

// Yazdırma başlığı ve PDF dosya adı önerisi aynı kuralla: `<belge adı> — gg.aa.yyyy`.
function tarihliBelgeAdi(belgeAdi: string): string {
  return `${belgeAdi} — ${new Intl.DateTimeFormat('tr-TR').format(new Date())}`;
}

export function belgeAdiylaYazdir(belgeAdi: string): void {
  if (bekleyenTemizle) {
    bekleyenTemizle();
  }

  const oncekiBaslik = document.title;
  document.title = tarihliBelgeAdi(belgeAdi);

  const geriYukle = () => {
    document.title = oncekiBaslik;
    bekleyenTemizle = null;
  };
  window.addEventListener('afterprint', geriYukle, { once: true });
  bekleyenTemizle = () => {
    window.removeEventListener('afterprint', geriYukle);
    geriYukle();
  };

  window.print();
}

// Y7-2 kartı A4 — masaüstünde sayfayı PDF dosyasına kaydeder (kayıt penceresini köprü açar). `window.print()`in
// aksine EŞZAMANSIZDIR: çağıran, yazdırma alanını söz çözülene dek belgede tutar.
export async function belgeyiPdfKaydet(belgeAdi: string): Promise<KaydetSonucu> {
  const kopru = masaustuKoprusu();
  if (kopru === null) return { durum: 'hata' };
  return kopru.pdfKaydet({ onerilenAd: tarihliBelgeAdi(belgeAdi) });
}

// Veritabanı sırlarının emanetten kurtarılması (Y6-6 kartı A2, G16, K-Y6-17 (a)). Windows'un koruma deposu
// `sirlar.bin`i çözemediğinde, arka uç başlamadan ve sırlar bilinmeden çalışır: kilit dosyasındaki emanet kurtarma
// anahtarıyla çözülür. Kilit yöneticisiyle AYNI yanlış sayacını kullanır (G8): deneme doğrulanmadan önce sayılıp diske
// yazılır, bekleme sürerken deneme doğrulanmaz ve sayılmaz, doğru anahtar sayacı sıfırlar. Kilit dosyası yazılamazsa
// hata fırlar (mesajda dosya yolu yoktur). Modül günlük yazmaz; dönen nesne anahtar ya da yol taşımaz.
//
// Y8-2 kartı A3: Windows koruması değiştiyse yedek anahtarının Windows kopyası da açılmaz. Kurtarma anahtarı doğruysa
// anahtar kurtarma kopyasından alınır ve Windows kopyası verilen (yeni) depoyla yeniden yazılır — sayacın
// sıfırlanmasıyla aynı yazımda. Kopya açılmazsa ya da depo kullanılamıyorsa sırlar yine döner, kopya değişmez.
import type { VeritabaniSirlari } from '../vt-sirlari.ts';
import { bilgisayaraSar, yedekSariminiAc, type AnahtarDeposu } from '../yedek/anahtar.ts';
import { kilitDosyasiniOku, kilitDosyasiniYaz } from './depo.ts';
import { emanetCoz } from './emanet.ts';
import { kurtarmaAnahtariniDuzle } from './kurtarma-anahtari.ts';
import { kalanBekleme, sayaciSifirla, saniyeye, yanlisIsle } from './sayac.ts';

export function emanetVarMi(dosya: string): boolean {
  return kilitDosyasiniOku(dosya).tur === 'tamam';
}

export function emanetBeklemeSn(dosya: string, simdi: () => number = Date.now): number {
  const okuma = kilitDosyasiniOku(dosya);
  return okuma.tur === 'tamam' ? saniyeye(kalanBekleme(okuma.kayit.sayac, simdi()).kalanMs) : 0;
}

export async function emanettenKurtar(g: {
  dosya: string;
  anahtar: unknown;
  depo: AnahtarDeposu;
  simdi?: () => number;
}): Promise<
  | { tamam: true; sirlar: VeritabaniSirlari }
  | { tamam: false; hata: 'yanlis' | 'bekle' | 'emanet-yok'; beklemeSn: number }
> {
  const { dosya } = g;
  const simdi = g.simdi ?? Date.now;
  const okuma = kilitDosyasiniOku(dosya);
  if (okuma.tur !== 'tamam') return { tamam: false, hata: 'emanet-yok', beklemeSn: 0 };
  const kayit = okuma.kayit;

  const bekleme = kalanBekleme(kayit.sayac, simdi());
  if (bekleme.kalanMs > 0) {
    if (bekleme.kayit.baslangic !== kayit.sayac.baslangic) kilitDosyasiniYaz(dosya, { ...kayit, sayac: bekleme.kayit });
    return { tamam: false, hata: 'bekle', beklemeSn: saniyeye(bekleme.kalanMs) };
  }

  const sayilmis = { ...kayit, sayac: yanlisIsle(bekleme.kayit, simdi()) };
  kilitDosyasiniYaz(dosya, sayilmis);
  const duz = kurtarmaAnahtariniDuzle(g.anahtar);
  const sirlar = duz === null ? null : await emanetCoz(kayit.emanet, duz);
  if (sirlar === null || duz === null) return { tamam: false, hata: 'yanlis', beklemeSn: saniyeye(sayilmis.sayac.beklemeMs) };

  let yedek = kayit.yedek;
  const yedekAnahtari = await yedekSariminiAc({ kayit: yedek.kurtarma, tur: 'kurtarma', sir: duz });
  if (yedekAnahtari !== null) {
    try {
      yedek = { ...yedek, bilgisayar: await bilgisayaraSar(g.depo, yedekAnahtari) };
    } catch {
      // Windows koruması kullanılamıyor: kopya değişmez.
    } finally {
      yedekAnahtari.fill(0);
    }
  }

  try {
    kilitDosyasiniYaz(dosya, { ...sayilmis, yedek, sayac: sayaciSifirla(simdi()) });
  } catch {
    // Sırlar kurtarıldı; yazılamadıysa bir yanlış fazla sayılmış kalır (zararsız) ve Windows kopyası bir sonraki
    // kurtarmada ya da parola değişiminde yenilenir.
  }
  return { tamam: true, sirlar };
}

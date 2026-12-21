// supabase/functions/_shared/hata-gunlugu.ts — yerel hata günlüğü (Y3-5b; teknik-mimari.md §8.8).
//
// Edge Function'ların beklenmeyen (dış catch'e düşen) istisnaları buraya yazılır: işlev TEK satır
// `[hata] {json}` üretir ve bu satır programın kendi günlük çıktısına gider. Hata bilgisi uygulamanın
// dışına HİÇBİR yoldan gönderilmez: ağ çağrısı yoktur, ortam değişkeni okunmaz.
//
// Sözleşme (apps/web/tests/functions/hata-gunlugu.test.ts bunu sınar):
//   - Eşzamanlıdır (söz döndürmez) ve HİÇBİR koşulda fırlatmaz: tüm gövde tek `try` içindedir; günlük
//     yazımının kendisi patlarsa yalnız sabit bir yedek satır yazılır (veri taşımaz).
//   - Kayıt alanları ve sırası: function, action (yalnız dizgeyse), tur, mesaj, yigin.
//   - Bağlamdan yalnız `function` ve `action` alınır; başka her anahtar yok sayılır. Bu bir çalışma
//     zamanı izin listesidir: tip sistemi `as` dönüşümleriyle atlatılabilir, bu iki alan atlatılamaz.
//   - İleti kişisel veri maskelemesinden (`redakteEt`) geçer ve ilk 500 karakterde kesilir; yığın izinin
//     yalnız çerçeve satırları (`at ` ile başlayanlar, en çok 8) yazılır — ileti satırı yığına girmez.
import { redakteEt } from './redaksiyon.ts';

export interface HataBaglami {
  function: string;
  action?: string;
}

// Adlandırılmış sınırlar (sihirli sayı gömülmez): ileti uzunluğu ve yazılan yığın çerçevesi sayısı.
const MESAJ_UZUNLUK_SINIRI = 500;
const YIGIN_SATIR_SINIRI = 8;

// Yalnız `at ` ile başlayan çerçeve satırları, kırpılmış hâlde; Error değilse ya da yığın dizge değilse boş dizi.
function yiginCerceveleri(hata: unknown): string[] {
  if (!(hata instanceof Error) || typeof hata.stack !== 'string') return [];
  return hata.stack
    .split('\n')
    .map((satir) => satir.trim())
    .filter((satir) => satir.startsWith('at '))
    .slice(0, YIGIN_SATIR_SINIRI);
}

export function hataGunlugeYaz(baglam: HataBaglami, hata: unknown): void {
  try {
    const kayit: Record<string, unknown> = {
      function: typeof baglam?.function === 'string' ? baglam.function : 'bilinmiyor',
    };
    if (typeof baglam?.action === 'string') kayit.action = baglam.action;
    kayit.tur = hata instanceof Error ? hata.name : 'Error';
    const ham = hata instanceof Error ? hata.message : String(hata);
    kayit.mesaj = redakteEt(ham).slice(0, MESAJ_UZUNLUK_SINIRI);
    kayit.yigin = yiginCerceveleri(hata);
    console.error('[hata] ' + JSON.stringify(kayit));
  } catch {
    console.error('[hata] günlüğe yazılamadı');
  }
}

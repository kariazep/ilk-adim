import type { DocumentBelgeHucresi } from './api';

// features/documents/gecikme.ts — G45 Faz 2 Görev 6. Gecikme gün sayısı
// SQL'de HESAPLANMIYOR: get_document_compliance yalnız `geciken: boolean`
// döndürür (son tarih ile bugünü karşılaştırıp bayrağı üretir, Faz 1 Görev 4
// sözleşmesi). Gün sayısı gösterim katmanının işidir ve TEK yerde durur —
// Excel çıktısı (bu görev), tebligat metni (Görev 8) ve matris rozeti
// (Görev 7) buradan okur (KK6 dersi: formülü iki yere kopyalamak Faz 1'in
// tek-kaynak ilkesine aykırı).

// Bugünün İstanbul takvim gününü gece yarısına (UTC) sabitlenmiş olarak
// döner. drivers/api.ts:bugunTarihIstanbul / bulletins/api.ts:aynı ad /
// reminders/api.ts:aynı ad / development/messages.ts:aynı ad İLE AYNI YEREL
// KOPYA kalıbı — repo genelinde "features NÖTR" kuralı gereği (cross-feature
// import YOK) her feature Europe/Istanbul-bugün hesabının kendi kopyasını
// taşır; burada da AYNI ilke izlenir, `documents` başka bir feature'dan
// import ETMEZ.
//
// `Intl.DateTimeFormat(...).formatToParts(...)` kalıbı BİLİNÇLİ tercih: bu
// dosyanın ilk taslağındaki "yerel tarih dizesi üreten Date metodu + 'en-CA'
// locale" önerisi turkce-yerel-guard.test.ts'in DOĞRUDAN-GÖSTERİM kuralına
// çarpar — bekçi o metodu, locale 'en-' ile başlıyorsa HER ZAMAN ihlal sayar
// ("formatToParts eşdeğeri yok"), amacın gösterim olup olmadığına bakmaz
// (kaynak METNİ tarar — bu açıklama YORUM içinde bile literal yazılırsa
// yine yakalanır, bu yüzden burada isim AÇIKÇA yazılmıyor). `Intl.
// DateTimeFormat` + `.formatToParts(` bekçinin MUAF tuttuğu tek yoldur
// (bkz. drivers/api.ts, bulletins/api.ts, reminders/api.ts ve
// development/messages.ts'teki bugunTarihIstanbul — hepsi AYNI kalıp).
export function istanbulBugun(): Date {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return new Date(`${get('year')}-${get('month')}-${get('day')}T00:00:00Z`);
}

export function gecikmeGunSayisi(sonTarih: string, bugun: Date = istanbulBugun()): number {
  const fark = bugun.getTime() - new Date(`${sonTarih}T00:00:00Z`).getTime();
  return Math.max(0, Math.floor(fark / 86_400_000));
}

// Bir öğrencinin eksik belgeleri arasından EN YAKIN son tarihi seçer — rapor
// satırı öğrenci başınadır, belge başına DEĞİL; "en acil olan" en yakın olandır.
export function enYakinSonTarih(eksikler: DocumentBelgeHucresi[]): string | null {
  const tarihler = eksikler.map((d) => d.sonTarih).filter((t): t is string => t !== null).sort();
  return tarihler[0] ?? null;
}

// Yalnız SQL'in ZATEN `geciken: true` işaretlediği belgeler sayılır — bu
// fonksiyon "acaba gecikmiş mi" diye tarihi YENİDEN yorumlamaz (tek doğru
// bayrak kaynağı RPC'dir); `sonTarih` geçmişte olsa bile `geciken=false` bir
// belge (SQL'in "henüz gecikmedi" dediği bir durum) hesaba KATILMAZ.
export function enBuyukGecikmeGun(eksikler: DocumentBelgeHucresi[]): number {
  const bugun = istanbulBugun();
  return eksikler.reduce((enBuyuk, d) => {
    if (!d.geciken || !d.sonTarih) return enBuyuk;
    return Math.max(enBuyuk, gecikmeGunSayisi(d.sonTarih, bugun));
  }, 0);
}

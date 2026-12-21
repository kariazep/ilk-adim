import { FINANCE_METIN } from './messages';

// features/finance/donem.ts — G99 Koşu B (B4): Gelir-Gider ekranının dönem
// seçicisinin SAF yardımcıları. Dönem hesabı bileşende değil burada yaşar
// (donemAraligi), böylece sabit bir `bugun` ile birim testlenir (tests/features/
// finance-donem.test.ts) ve sistem saati hiçbir iddiaya girmez.
//
// SAFLIK: veri tabanı istemcisi, tarih kitaplığı ve ortak paket (paylaşılan
// şema) importu YOK. Tek içe aktarma messages.ts'ten FINANCE_METIN'dir ve
// YALNIZ donemOzeti'nin ayırıcısı içindir (ekran ve Excel başlığı aynı biçimi
// paylaşsın). messages.ts → donem.ts yönü yalnız `import type` olduğundan
// çalışma zamanında döngü OLUŞMAZ.
//
// Tarih metni yerel takvim bileşenleriyle kurulur (getFullYear/getMonth/getDate,
// `new Date(y, m, d)`) — date-utils.ts'teki "saat dilimi kayması YOK" ilkesi;
// UTC'ye çeviren bir tarih-metni dönüşümü KULLANILMAZ (günü bir geri
// kaydırabilir). Çıktı 'YYYY-MM-DD' dizesidir (get_finance_summary'nin
// p_start/p_end'i ve expenses/incomes tarih kolonlarının `gte`/`lte` sınırları).
export const DONEM_SECENEKLERI = ['bu-ay', 'gecen-ay', 'son-3-ay', 'son-12-ay', 'egitim-yili', 'ozel'] as const;

export type DonemSecimi = (typeof DONEM_SECENEKLERI)[number];

// Ekranın bugünkü davranışı (son 12 ay) varsayılan kalır.
export const VARSAYILAN_DONEM: DonemSecimi = 'son-12-ay';

export interface FinansDonemi {
  start: string;
  end: string;
}

function ikiHane(sayi: number): string {
  return String(sayi).padStart(2, '0');
}

// Yerel takvim günü → 'YYYY-MM-DD'.
function takvimGunu(tarih: Date): string {
  return `${tarih.getFullYear()}-${ikiHane(tarih.getMonth() + 1)}-${ikiHane(tarih.getDate())}`;
}

// G99 — api.ts'ten TAŞINDI (gövde AYNEN; api.ts yeniden dışa aktarır, dashboard
// ve /finance/analytics rotası onu oradan almaya devam eder). Aşağıdaki not
// TARİHÇEDİR: ilk ekranda dönem seçici yoktu; seçici artık VAR (donemAraligi)
// ve 'son-12-ay' onun varsayılanıdır.
//
// Varsayılan dönem: SON 12 AY (brief Adım 2 AYNEN "kaynaktaki davranışa
// bak; yoksa varsayılan son-12-ay" — AidatPanel.tsx'te BİR dönem seçici
// YOKTU: MONTHS sabiti hep sabit Eylül-Mayıs 9 ayını üretiyordu, kullanıcı
// dönem SEÇEMİYORDU. Burada rolün-uygun karşılığı "son 12 ay"dır, seçici
// YOK). Yerel takvim ayı matematiği (date-utils.ts'teki AYNI "saat dilimi
// kayması YOK" ilkesi — toISOString() KULLANILMAZ, `new Date(y, m, 1)`
// yerel bileşenlerle kurulur).
export function sonOnIkiAyAraligi(bugun: Date = new Date()): FinansDonemi {
  const yil = bugun.getFullYear();
  const ay = bugun.getMonth();
  const baslangic = new Date(yil, ay - 11, 1);
  const bugunGun = String(bugun.getDate()).padStart(2, '0');
  const bugunAy = String(ay + 1).padStart(2, '0');
  return {
    start: `${baslangic.getFullYear()}-${String(baslangic.getMonth() + 1).padStart(2, '0')}-01`,
    end: `${yil}-${bugunAy}-${bugunGun}`,
  };
}

// Eğitim yılı: okulun cari yılından ('YYYY-YYYY+1', organization_settings /
// useCariYil) 1 Ağustos .. 31 Temmuz. Cari yıl biçim dışıysa (dört rakam-tire-
// dört rakam değil ya da ikinci yıl birincinin ardılı değil) bugünden türetilir:
// Ağustos ve sonrası (ay indeksi ≥ 7) bu yılın Ağustos'u, öncesi geçen yılın
// Ağustos'u — onboarding'in defaultAcademicYear kuralı ile AYNI (o modül burada
// İÇE AKTARILMAZ; saf modül yalnız mesaj sözlüğüne bağlıdır).
const CARI_YIL_DESENI = /^([0-9]{4})-([0-9]{4})$/;

function yilMetni(yil: number): string {
  return String(yil).padStart(4, '0');
}

export function egitimYiliAraligi(cariYil: string, bugun: Date = new Date()): FinansDonemi {
  const eslesme = CARI_YIL_DESENI.exec(cariYil);
  let baslangicYili: number;
  if (eslesme && Number(eslesme[2]) === Number(eslesme[1]) + 1) {
    baslangicYili = Number(eslesme[1]);
  } else {
    baslangicYili = bugun.getMonth() >= 7 ? bugun.getFullYear() : bugun.getFullYear() - 1;
  }
  return { start: `${yilMetni(baslangicYili)}-08-01`, end: `${yilMetni(baslangicYili + 1)}-07-31` };
}

// Seçilen dönemin tarih aralığı. `bugun` DIŞARIDAN verilir (test sabit tarih
// geçer; ekran `new Date()`). `ozel` yalnız 'ozel' seçiminde kullanılır:
//  - bu-ay: ayın 1'i .. bugün
//  - gecen-ay: önceki ayın 1'i .. önceki ayın son günü (`new Date(y, m, 0)` —
//    ayın "0. günü" bir önceki ayın son gününü verir; artık yıl Şubat'ı dahil)
//  - son-3-ay: (ay-2)'nin 1'i .. bugün (cari ay dahil üç takvim ayı)
//  - son-12-ay: sonOnIkiAyAraligi
//  - egitim-yili: egitimYiliAraligi (okulun cari yılı)
//  - ozel: aralık verilmediyse son-12-ay; start > end ise YER DEĞİŞTİRİR
//    ('YYYY-MM-DD' dizeleri sözlük sırasıyla takvim sırasındadır).
export function donemAraligi(secim: DonemSecimi, bugun: Date, cariYil: string, ozel?: FinansDonemi): FinansDonemi {
  const yil = bugun.getFullYear();
  const ay = bugun.getMonth();
  switch (secim) {
    case 'bu-ay':
      return { start: takvimGunu(new Date(yil, ay, 1)), end: takvimGunu(bugun) };
    case 'gecen-ay':
      return { start: takvimGunu(new Date(yil, ay - 1, 1)), end: takvimGunu(new Date(yil, ay, 0)) };
    case 'son-3-ay':
      return { start: takvimGunu(new Date(yil, ay - 2, 1)), end: takvimGunu(bugun) };
    case 'son-12-ay':
      return sonOnIkiAyAraligi(bugun);
    case 'egitim-yili':
      return egitimYiliAraligi(cariYil, bugun);
    case 'ozel':
      if (!ozel) return sonOnIkiAyAraligi(bugun);
      return ozel.start > ozel.end ? { start: ozel.end, end: ozel.start } : { start: ozel.start, end: ozel.end };
  }
}

// 'YYYY-MM-DD' → 'GG.AA.YYYY'. Date KULLANILMAZ: dize bölünür (saat dilimi
// kayması ihtimali baştan yok).
function gunAyYil(tarih: string): string {
  const [yil, ay, gun] = tarih.split('-');
  return `${gun}.${ay}.${yil}`;
}

// Ekran ve Excel başlığı için 'GG.AA.YYYY – GG.AA.YYYY'; ayırıcı metni
// FINANCE_METIN.donem.ozet'tedir (tek kaynak).
export function donemOzeti(aralik: FinansDonemi): string {
  return FINANCE_METIN.donem.ozet(gunAyYil(aralik.start), gunAyYil(aralik.end));
}

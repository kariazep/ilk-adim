// Aşama 12 Görev 9 — ortak yerel-takvim tarihi yardımcısı. Aşama 11 finalinde not
// edilen teknik borç: `isValidCalendarDate` fees.ts/children.ts/attendance.ts/
// reports.ts'te BİREBİR AYNI gövdeyle 4 kez kopyalanmıştı (her biri kendi
// DATE_PATTERN'iyle) — kura şeması 5. kopyayı gerektirdiğinde buraya çıkarıldı.
// Diğer tarih yardımcıları (isBeyondTomorrow, isFutureDate, isBeyondTwoYears vb.)
// BİLEREK burada DEĞİL — her biri farklı bir SQL sözleşmesinin (+1 gün, +2 yıl,
// -10 yıl...) eşiğini kodluyor, gerçek kopya DEĞİL, burada birleştirilmezler.

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * `'YYYY-AA-GG'` metninin GERÇEK bir yerel takvim günü olduğunu doğrular
 * (ör. `'2026-02-30'` reddedilir). Yerel bileşenlerle (`new Date(y, m-1, d)`)
 * kurar/karşılaştırır — `new Date(string)` ISO girdisini UTC'ye yorumladığından
 * saat dilimine göre bir gün kayabilir; bu yüzden DatePicker'ın ürettiği yerel
 * takvim günü değeriyle çalışan HER şema bu yardımcıyı kullanmalı.
 */
export function isValidCalendarDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

/**
 * "Şimdi"yi (varsayılan `new Date()`) İstanbul takvim gününün UTC gece
 * yarısına (00:00:00.000) çevirir. Türkiye 2016'dan beri SABİT UTC+3'te —
 * yaz saati uygulaması YOK — bu yüzden sabit +3 saatlik kaydırma güvenlidir,
 * `Intl` gerekmez.
 *
 * Dönen Date'in UTC bileşenleri (`getUTCFullYear`/`getUTCMonth`/
 * `getUTCDate`) İSTANBUL takvim gününü verir — bu, `packages/shared/src/
 * analytics.ts` dosya başı notundaki `donemAraligi`
 * sözleşmesinin ("çağıran İstanbul-çapalı bir Date geçirir; bu modül yalnız
 * UTC bileşenlerini okur") tam karşılığıdır.
 *
 * G87-D1 kök neden notu: her gün 00:00-03:00 İstanbul (21:00-24:00 UTC)
 * aralığında ham `new Date()` ile istemcinin "bugün"ü bir gün geride
 * kalıyordu, beş `analytics_*` RPC'si ise `(timezone('Europe/Istanbul', …))
 * ::date between p_from and p_to` ile süzüyor — bu yardımcı çağrı yerinde
 * (`features/analytics/donem.ts`) bu kaymayı kapatır.
 */
export function istanbulBugun(now: Date = new Date()): Date {
  const kaydirilmis = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return new Date(Date.UTC(kaydirilmis.getUTCFullYear(), kaydirilmis.getUTCMonth(), kaydirilmis.getUTCDate()));
}

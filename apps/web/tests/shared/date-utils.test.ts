import { describe, it, expect, vi, afterEach } from 'vitest';
import { isValidCalendarDate, istanbulBugun } from '@shared/date-utils';

// Aşama 12 Görev 9 — Aşama 11 finalinde not edilen teknik borç: isValidCalendarDate
// fees.ts/children.ts/attendance.ts/reports.ts'te BİREBİR AYNI gövdeyle 4 kez
// kopyalanmıştı; bu görevde @shared/date-utils'e çıkarıldı, dört dosya da BURADAN
// import eder. Bu test dosyası tek doğruluk kaynağının davranışını doğrudan sınar
// (dört tüketici dosyanın kendi test dosyaları zaten dolaylı olarak — kendi
// dueDate/birthDate/date şemaları üzerinden — aynı davranışı sınıyor, burada
// yardımcının KENDİSİ izole test edilir).

describe('@shared/date-utils — isValidCalendarDate', () => {
  it('geçerli bir takvim tarihini kabul eder', () => {
    expect(isValidCalendarDate('2026-08-03')).toBe(true);
  });

  it('artık yıl 29 Şubatını kabul eder (2024 artık yıl)', () => {
    expect(isValidCalendarDate('2024-02-29')).toBe(true);
  });

  it('artık olmayan yılda 29 Şubatı reddeder (2026 artık yıl değil)', () => {
    expect(isValidCalendarDate('2026-02-29')).toBe(false);
  });

  it('var olmayan 30 Şubatı reddeder', () => {
    expect(isValidCalendarDate('2026-02-30')).toBe(false);
  });

  it('ay 00 olduğunda reddeder', () => {
    expect(isValidCalendarDate('2026-00-10')).toBe(false);
  });

  it('ay 13 olduğunda reddeder', () => {
    expect(isValidCalendarDate('2026-13-01')).toBe(false);
  });

  it('gün 00 olduğunda reddeder', () => {
    expect(isValidCalendarDate('2026-01-00')).toBe(false);
  });

  it('gün 32 olduğunda reddeder', () => {
    expect(isValidCalendarDate('2026-01-32')).toBe(false);
  });

  it('yanlış biçimi (gg-aa-yyyy) reddeder', () => {
    expect(isValidCalendarDate('03-08-2026')).toBe(false);
  });

  it('yıl 2 haneli olduğunda reddeder', () => {
    expect(isValidCalendarDate('26-08-03')).toBe(false);
  });

  it('boş string reddeder', () => {
    expect(isValidCalendarDate('')).toBe(false);
  });

  it('tarih-saat damgası (ISO datetime) reddeder — yalnız YYYY-AA-GG kabul eder', () => {
    expect(isValidCalendarDate('2026-08-03T10:00:00Z')).toBe(false);
  });
});

// G87-D1 — ham `new Date()` 00:00-03:00 İstanbul (21:00-24:00 UTC)
// aralığında "bugün"ü bir gün geride bırakıyordu (`features/analytics/
// donem.ts` kök neden notu). Bu yardımcı +3 sabit kaydırmayla İstanbul
// takvim gününü UTC gece yarısına çevirir; assert'ler UTC getter'larıyla
// yazılır (yerel getter test makinesinin TZ'sine göre kayar).
describe('@shared/date-utils — istanbulBugun', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('22.09.2026 22:30 UTC (23 Eyl 01:30 İstanbul) → İstanbul günü 23 Eylül', () => {
    const sonuc = istanbulBugun(new Date('2026-09-22T22:30:00Z'));
    expect(sonuc.getUTCFullYear()).toBe(2026);
    expect(sonuc.getUTCMonth()).toBe(8);
    expect(sonuc.getUTCDate()).toBe(23);
  });

  it('22.09.2026 20:59:59 UTC (22 Eyl 23:59:59 İstanbul) → İstanbul günü hâlâ 22 Eylül', () => {
    const sonuc = istanbulBugun(new Date('2026-09-22T20:59:59Z'));
    expect(sonuc.getUTCFullYear()).toBe(2026);
    expect(sonuc.getUTCMonth()).toBe(8);
    expect(sonuc.getUTCDate()).toBe(22);
  });

  it('yıl sınırı — 31.12.2026 21:30 UTC (1 Ocak 2027 00:30 İstanbul) → 2027-01-01', () => {
    const sonuc = istanbulBugun(new Date('2026-12-31T21:30:00Z'));
    expect(sonuc.getUTCFullYear()).toBe(2027);
    expect(sonuc.getUTCMonth()).toBe(0);
    expect(sonuc.getUTCDate()).toBe(1);
  });

  it('argümansız çağrı sistem saatini kullanır ve UTC saat/dakika/saniye/ms 0 döner', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-22T22:30:00Z'));
    const sonuc = istanbulBugun();
    expect(sonuc.getUTCHours()).toBe(0);
    expect(sonuc.getUTCMinutes()).toBe(0);
    expect(sonuc.getUTCSeconds()).toBe(0);
    expect(sonuc.getUTCMilliseconds()).toBe(0);
  });
});

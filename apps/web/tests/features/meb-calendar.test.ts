// apps/web/tests/features/meb-calendar.test.ts
// @shared/meb-calendar şema testi — Dalga 2 (iletişim) Görev 10. Kaynak:
// .superpowers/sdd/2026-08-05-dalga-2-iletisim/gorev-10-brief.md Adım 3
// ("MEB sabiti şema testi: ... kayıt, tarihler ISO, type geçerli").
//
// KAYIT SAYISI NOTU (öz-inceleme bulgusu): brief/tasarım spec'i (§4) "13
// kayıt" der; kaynak commit'te (git show 4ff0a4c:src/components/
// CalendarPanel.tsx, MEB_OFFICIAL_CALENDAR) GERÇEKTE 14 kayıt var — bkz.
// meb-calendar.ts başlık yorumu. Bu test GERÇEK veriyi (14) doğrular.
import { describe, it, expect } from 'vitest';
import { EVENT_TYPES, MEB_TAKVIMI_2026_2027, eventFormSchema, type EventType } from '@shared/meb-calendar';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

describe('@shared/meb-calendar — EVENT_TYPES', () => {
  it('events.type CHECK kısıtındaki tam kümeyi içerir (20260805130000_takvim_sema.sql ile senkron)', () => {
    expect(EVENT_TYPES).toEqual(['veli_toplantisi', 'kayit_yenileme', 'okul_etkinligi', 'resmi_tatil', 'diger']);
  });
});

describe('@shared/meb-calendar — MEB_TAKVIMI_2026_2027', () => {
  it('kaynak committeki (4ff0a4c) gerçek kayıt sayısını taşır (14 — bkz. dosya başlığı notu)', () => {
    expect(MEB_TAKVIMI_2026_2027).toHaveLength(14);
  });

  it('her kayıt title/date/type/key alanlarını taşır ve boş değildir', () => {
    for (const entry of MEB_TAKVIMI_2026_2027) {
      expect(entry.key.length).toBeGreaterThan(0);
      expect(entry.title.length).toBeGreaterThan(0);
      expect(entry.date.length).toBeGreaterThan(0);
      expect(entry.type.length).toBeGreaterThan(0);
    }
  });

  it('tüm tarihler geçerli ISO (YYYY-MM-DD) biçiminde', () => {
    for (const entry of MEB_TAKVIMI_2026_2027) {
      expect(entry.date).toMatch(ISO_DATE_RE);
      expect(Number.isNaN(new Date(entry.date).getTime())).toBe(false);
    }
  });

  it('tüm type değerleri EVENT_TYPES kümesinde geçerli', () => {
    for (const entry of MEB_TAKVIMI_2026_2027) {
      expect(EVENT_TYPES).toContain(entry.type);
    }
  });

  it('tüm key değerleri tekil (import_meb_event unique(organization_id, meb_key) hedefi)', () => {
    const keys = MEB_TAKVIMI_2026_2027.map((entry) => entry.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('her key tarih-önekiyle başlar (brief kalıbı: tarih+slug, ör. 2026-09-01-...)', () => {
    for (const entry of MEB_TAKVIMI_2026_2027) {
      expect(entry.key.startsWith(entry.date)).toBe(true);
    }
  });

  it('2026-2027 eğitim yılı aralığında (2026-09-01 .. 2027-06-25) — takvim dışı tarih yok', () => {
    for (const entry of MEB_TAKVIMI_2026_2027) {
      expect(entry.date >= '2026-09-01').toBe(true);
      expect(entry.date <= '2027-06-25').toBe(true);
    }
  });

  it('yalnız okul_etkinligi/resmi_tatil tipleri kullanılıyor (bu listede veli_toplantisi/kayit_yenileme/diger YOK)', () => {
    const usedTypes = new Set<EventType>(MEB_TAKVIMI_2026_2027.map((entry) => entry.type));
    expect(usedTypes).toEqual(new Set<EventType>(['okul_etkinligi', 'resmi_tatil']));
  });

  it("ilk kayıt (seed.sql'in aktardığı MEB satırıyla senkron) MEB Sene Başı Öğretmen Seminerleri", () => {
    expect(MEB_TAKVIMI_2026_2027[0]).toEqual({
      key: '2026-09-01-sene-basi-ogretmen-seminerleri',
      title: 'MEB Sene Başı Öğretmen Seminerleri',
      date: '2026-09-01',
      type: 'okul_etkinligi',
    });
  });
});

// Görev 11 — /calendar etkinlik modalının zod şeması (brief AYNEN: "başlık
// zorunlu ≤120, tarih zorunlu").
describe('@shared/meb-calendar — eventFormSchema', () => {
  function gecerliGirdi(overrides: Partial<Record<string, unknown>> = {}) {
    return {
      title: 'Veli Toplantısı',
      eventDate: '2026-09-05',
      type: 'veli_toplantisi',
      description: '',
      location: '',
      ...overrides,
    };
  }

  it('geçerli girdiyi kabul eder', () => {
    const sonuc = eventFormSchema.safeParse(gecerliGirdi());
    expect(sonuc.success).toBe(true);
  });

  it('boş başlığı reddeder — "Başlık gerekli"', () => {
    const sonuc = eventFormSchema.safeParse(gecerliGirdi({ title: '' }));
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) expect(sonuc.error.issues[0].message).toBe('Başlık gerekli');
  });

  it('120 karakterden uzun başlığı reddeder', () => {
    const sonuc = eventFormSchema.safeParse(gecerliGirdi({ title: 'a'.repeat(121) }));
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) expect(sonuc.error.issues[0].message).toBe('Başlık en fazla 120 karakter olabilir');
  });

  it('tam 120 karakterlik başlığı kabul eder (sınır değer)', () => {
    const sonuc = eventFormSchema.safeParse(gecerliGirdi({ title: 'a'.repeat(120) }));
    expect(sonuc.success).toBe(true);
  });

  it('boş/geçersiz tarihi reddeder — "Tarih gerekli"', () => {
    expect(eventFormSchema.safeParse(gecerliGirdi({ eventDate: '' })).success).toBe(false);
    expect(eventFormSchema.safeParse(gecerliGirdi({ eventDate: '05/09/2026' })).success).toBe(false);
  });

  it('events.type CHECK kümesi dışında bir türü reddeder', () => {
    const sonuc = eventFormSchema.safeParse(gecerliGirdi({ type: 'bilinmeyen_tur' }));
    expect(sonuc.success).toBe(false);
  });

  it('description/location OPSİYONELDİR — hiç gönderilmese de geçerli', () => {
    const zorunlular = { title: 'Veli Toplantısı', eventDate: '2026-09-05', type: 'veli_toplantisi' };
    expect(eventFormSchema.safeParse(zorunlular).success).toBe(true);
  });
});

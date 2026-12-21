// apps/web/tests/shared/bulletins.test.ts
// G23 Faz 5 — @shared/bulletins (bultenSchema/bulletinContentSchema/
// bulletinChildNoteSchema/bulletinSettingsSchema) birim testi. Kalıp:
// tests/shared/drivers.test.ts (sınır değeri testleri + uuid/tarih regex
// paylaşımı). Sınırlar task-5-brief.md §6.3'ün (save_daily_bulletin girdi
// kapısı) BİREBİR aynasıdır.
import { describe, it, expect } from 'vitest';
import {
  bultenSchema,
  bulletinContentSchema,
  bulletinChildNoteSchema,
  bulletinSettingsSchema,
} from '@shared/bulletins';

const UUID_1 = '123e4567-e89b-12d3-a456-426614174000';
const UUID_2 = '123e4567-e89b-12d3-a456-426614174001';

const GECERLI_GIRDI = {
  classId: UUID_1,
  bulletinDate: '2026-08-15',
  title: 'Bugünkü Akış',
  content: {},
  childNotes: [] as { childId: string; note: string }[],
};

describe('@shared/bulletins — bultenSchema — childNotes ZORUNLU (kart §3.1)', () => {
  it('childNotes alanı GÖNDERİLMEZSE reddedilir', () => {
    const girdiSiz = {
      classId: GECERLI_GIRDI.classId,
      bulletinDate: GECERLI_GIRDI.bulletinDate,
      title: GECERLI_GIRDI.title,
      content: GECERLI_GIRDI.content,
    };
    const r = bultenSchema.safeParse(girdiSiz);
    expect(r.success).toBe(false);
  });

  it('childNotes: [] AÇIKÇA verilirse geçer', () => {
    const r = bultenSchema.safeParse(GECERLI_GIRDI);
    expect(r.success).toBe(true);
  });
});

describe('@shared/bulletins — bultenSchema — title', () => {
  it('boş başlık reddedilir', () => {
    const r = bultenSchema.safeParse({ ...GECERLI_GIRDI, title: '' });
    expect(r.success).toBe(false);
  });

  it('120 karakter kabul edilir', () => {
    const r = bultenSchema.safeParse({ ...GECERLI_GIRDI, title: 'a'.repeat(120) });
    expect(r.success).toBe(true);
  });

  it('121 karakter reddedilir', () => {
    const r = bultenSchema.safeParse({ ...GECERLI_GIRDI, title: 'a'.repeat(121) });
    expect(r.success).toBe(false);
  });
});

describe('@shared/bulletins — bultenSchema — bulletinDate', () => {
  it("'2026-02-30' (geçersiz takvim günü) reddedilir", () => {
    const r = bultenSchema.safeParse({ ...GECERLI_GIRDI, bulletinDate: '2026-02-30' });
    expect(r.success).toBe(false);
  });

  it('geçerli tarih kabul edilir', () => {
    const r = bultenSchema.safeParse({ ...GECERLI_GIRDI, bulletinDate: '2026-08-16' });
    expect(r.success).toBe(true);
  });
});

describe('@shared/bulletins — bultenSchema — childNotes tekrarlı childId', () => {
  it('aynı childId iki kez → reddedilir (not boş olsa bile)', () => {
    const r = bultenSchema.safeParse({
      ...GECERLI_GIRDI,
      childNotes: [
        { childId: UUID_1, note: '' },
        { childId: UUID_1, note: '' },
      ],
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      const issue = r.error.issues.find((i) => i.message === 'Aynı öğrenci için birden fazla not eklenemez');
      expect(issue).toBeDefined();
      expect(issue?.path).toEqual(['childNotes']);
    }
  });

  it('farklı childId ile iki not kabul edilir', () => {
    const r = bultenSchema.safeParse({
      ...GECERLI_GIRDI,
      childNotes: [
        { childId: UUID_1, note: 'İyi bir gündü' },
        { childId: UUID_2, note: 'Biraz yorgundu' },
      ],
    });
    expect(r.success).toBe(true);
  });
});

describe('@shared/bulletins — bulletinContentSchema — bilinmeyen anahtar (.strict() kanıtı)', () => {
  it('bilinmeyen bir content anahtarı reddedilir', () => {
    const r = bulletinContentSchema.safeParse({ bilinmeyenAlan: 'x' });
    expect(r.success).toBe(false);
  });

  it("'fotograflar' bir İÇERİK anahtarı DEĞİLDİR — content'te reddedilir", () => {
    const r = bulletinContentSchema.safeParse({ fotograflar: 'x' });
    expect(r.success).toBe(false);
  });

  it('boş obje ({}) geçerlidir — tüm bölümler opsiyonel', () => {
    const r = bulletinContentSchema.safeParse({});
    expect(r.success).toBe(true);
  });
});

describe('@shared/bulletins — bulletinContentSchema — metin bölümleri (etkinlikler/ruh_hali/yarin_notlari)', () => {
  it.each(['etkinlikler', 'ruh_hali', 'yarin_notlari'] as const)('%s — 2000 karakter kabul, 2001 red', (alan) => {
    const kabul = bulletinContentSchema.safeParse({ [alan]: 'a'.repeat(2000) });
    expect(kabul.success).toBe(true);
    const red = bulletinContentSchema.safeParse({ [alan]: 'a'.repeat(2001) });
    expect(red.success).toBe(false);
  });
});

describe('@shared/bulletins — bulletinContentSchema — beslenme', () => {
  it.each(['all', 'some', 'none'] as const)('kahvalti=%s kabul edilir', (deger) => {
    const r = bulletinContentSchema.safeParse({ beslenme: { kahvalti: deger } });
    expect(r.success).toBe(true);
  });

  it("geçersiz porsiyon değeri ('hepsi') reddedilir", () => {
    const r = bulletinContentSchema.safeParse({ beslenme: { kahvalti: 'hepsi' } });
    expect(r.success).toBe(false);
  });

  it('bilinmeyen öğün anahtarı reddedilir', () => {
    const r = bulletinContentSchema.safeParse({ beslenme: { aksam: 'all' } });
    expect(r.success).toBe(false);
  });

  it('kısmi nesne ({ kahvalti: "all" }) kabul edilir — diğer öğünler opsiyonel', () => {
    const r = bulletinContentSchema.safeParse({ beslenme: { kahvalti: 'all' } });
    expect(r.success).toBe(true);
  });
});

describe('@shared/bulletins — bulletinContentSchema — uyku', () => {
  it('uyudu alanı yoksa reddedilir', () => {
    const r = bulletinContentSchema.safeParse({ uyku: { sure_dakika: 30 } });
    expect(r.success).toBe(false);
  });

  it('sure_dakika 0 ve 600 kabul edilir', () => {
    expect(bulletinContentSchema.safeParse({ uyku: { uyudu: true, sure_dakika: 0 } }).success).toBe(true);
    expect(bulletinContentSchema.safeParse({ uyku: { uyudu: true, sure_dakika: 600 } }).success).toBe(true);
  });

  it('sure_dakika 601 ve -1 reddedilir', () => {
    expect(bulletinContentSchema.safeParse({ uyku: { uyudu: true, sure_dakika: 601 } }).success).toBe(false);
    expect(bulletinContentSchema.safeParse({ uyku: { uyudu: true, sure_dakika: -1 } }).success).toBe(false);
  });

  it('ondalık sure_dakika reddedilir', () => {
    const r = bulletinContentSchema.safeParse({ uyku: { uyudu: true, sure_dakika: 30.5 } });
    expect(r.success).toBe(false);
  });

  it('uyudu=false iken sure_dakika GÖNDERİLİRSE reddedilir (RPC dalının aynası)', () => {
    const r = bulletinContentSchema.safeParse({ uyku: { uyudu: false, sure_dakika: 30 } });
    expect(r.success).toBe(false);
  });

  it('uyudu=false iken sure_dakika gönderilmezse kabul edilir', () => {
    const r = bulletinContentSchema.safeParse({ uyku: { uyudu: false } });
    expect(r.success).toBe(true);
  });
});

describe('@shared/bulletins — bulletinChildNoteSchema', () => {
  it('note 500 karakter kabul, 501 red', () => {
    expect(bulletinChildNoteSchema.safeParse({ childId: UUID_1, note: 'a'.repeat(500) }).success).toBe(true);
    expect(bulletinChildNoteSchema.safeParse({ childId: UUID_1, note: 'a'.repeat(501) }).success).toBe(false);
  });

  it('childId uuid biçiminde değilse reddedilir', () => {
    const r = bulletinChildNoteSchema.safeParse({ childId: 'gecersiz-id', note: 'not' });
    expect(r.success).toBe(false);
  });
});

describe('@shared/bulletins — bulletinSettingsSchema — altı bayrak ZORUNLU (PUT kanıtı)', () => {
  const TAM = {
    bolumEtkinlikler: true,
    bolumBeslenme: true,
    bolumUyku: true,
    bolumRuhHali: true,
    bolumYarinNotlari: true,
    bolumFotograflar: true,
  };

  it('altı bayrak da verilirse geçer', () => {
    expect(bulletinSettingsSchema.safeParse(TAM).success).toBe(true);
  });

  it.each(Object.keys(TAM))('%s eksikse reddedilir', (eksikAlan) => {
    const eksik = Object.fromEntries(Object.entries(TAM).filter(([alan]) => alan !== eksikAlan));
    expect(bulletinSettingsSchema.safeParse(eksik).success).toBe(false);
  });
});

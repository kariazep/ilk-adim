// apps/web/tests/shared/medication.test.ts
// Dalga 3 (sağlık & kayıt) Görev 5 devir notu (AÇIK, Görev 6'da kapatılıyor):
// @shared/medication zod şeması için minimal unit test. Kalıp: tests/shared/
// health.test.ts (boş/geçersiz/sınır senaryoları, safeParse doğrulamaları) —
// bu şemada slug-benzeri sabit liste YOK (yalnız iki metin alanı), bu yüzden
// health.test.ts'in ilk describe bloğu (sabit slug listeleri) burada YOK.
import { describe, it, expect } from 'vitest';
import { ilacKaydiSchema } from '@shared/medication';

describe('@shared/medication — ilacKaydiSchema', () => {
  it('geçerli tam payload (medication + note) geçer', () => {
    const r = ilacKaydiSchema.safeParse({ medication: 'Parasetamol 5ml', note: 'Öğleden sonra verildi.' });
    expect(r.success).toBe(true);
  });

  it('medication zorunlu — boş string reddedilir', () => {
    const r = ilacKaydiSchema.safeParse({ medication: '' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('İlaç adı gerekli');
  });

  it('medication yalnızca boşluklardan oluşuyorsa (trim sonrası boş) reddedilir', () => {
    const r = ilacKaydiSchema.safeParse({ medication: '   ' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('İlaç adı gerekli');
  });

  it('medication 200 karakteri aşarsa Türkçe mesajla reddedilir (log_medication RPC CHECK ile hizalı sınır)', () => {
    const r = ilacKaydiSchema.safeParse({ medication: 'a'.repeat(201) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('İlaç adı en fazla 200 karakter olabilir');
  });

  it('medication tam 200 karakterse geçer (sınır dahil)', () => {
    const r = ilacKaydiSchema.safeParse({ medication: 'a'.repeat(200) });
    expect(r.success).toBe(true);
  });

  it('medication baştaki/sondaki boşluklar trim edilir', () => {
    const r = ilacKaydiSchema.safeParse({ medication: '  Ventolin  ' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.medication).toBe('Ventolin');
  });

  it('note opsiyonel — hiç gönderilmezse geçer', () => {
    const r = ilacKaydiSchema.safeParse({ medication: 'Ventolin' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.note).toBeUndefined();
  });

  it('note null gönderilirse kabul edilir', () => {
    const r = ilacKaydiSchema.safeParse({ medication: 'Ventolin', note: null });
    expect(r.success).toBe(true);
  });

  it('note 500 karakteri aşarsa Türkçe mesajla reddedilir', () => {
    const r = ilacKaydiSchema.safeParse({ medication: 'Ventolin', note: 'a'.repeat(501) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Not en fazla 500 karakter olabilir');
  });

  it('note tam 500 karakterse geçer (sınır dahil)', () => {
    const r = ilacKaydiSchema.safeParse({ medication: 'Ventolin', note: 'a'.repeat(500) });
    expect(r.success).toBe(true);
  });
});

// Y5-6 (K-Y5-18 (a)) — "İlacı veren" serbest metin alanı: isteğe bağlı,
// kırpılır, en çok 120 karakter (log_medication girdi kapısının aynası).
describe('@shared/medication — ilacKaydiSchema.givenByName (Y5-6)', () => {
  it('120 karakter geçer', () => {
    const r = ilacKaydiSchema.safeParse({ medication: 'Ventolin', givenByName: 'a'.repeat(120) });
    expect(r.success).toBe(true);
  });

  it('121 karakter K-Y5-18 (a) iletisiyle reddedilir', () => {
    const r = ilacKaydiSchema.safeParse({ medication: 'Ventolin', givenByName: 'a'.repeat(121) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Ad en fazla 120 karakter olabilir');
  });

  it('boş dize ve yalnız boşluk kabul edilir (kırpılınca boş)', () => {
    const bos = ilacKaydiSchema.safeParse({ medication: 'Ventolin', givenByName: '' });
    expect(bos.success).toBe(true);
    const bosluk = ilacKaydiSchema.safeParse({ medication: 'Ventolin', givenByName: '   ' });
    expect(bosluk.success).toBe(true);
    if (bosluk.success) expect(bosluk.data.givenByName).toBe('');
  });

  it('baştaki / sondaki boşluk kırpılır; gönderilmezse de geçer', () => {
    const r = ilacKaydiSchema.safeParse({ medication: 'Ventolin', givenByName: '  Ayşe Öğretmen  ' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.givenByName).toBe('Ayşe Öğretmen');
    expect(ilacKaydiSchema.safeParse({ medication: 'Ventolin' }).success).toBe(true);
  });
});

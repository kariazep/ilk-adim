// G85-B (Sonnet-A) — @shared/staff-import birim testleri (görev kartı adım
// 11). zod mesajları KOD'dur; her kod için burada bir kırmızı/yeşil çift
// vardır (children-import.test.ts İLE AYNI stil).
import { describe, it, expect } from 'vitest';
import {
  staffImportRowSchema,
  staffImportRowToRpc,
  dosyaIciMukerrerIndeksleri,
  STAFF_IMPORT_ALANLAR,
  STAFF_IMPORT_SATIR_TAVAN,
  type StaffImportRowInput,
} from '@shared/staff-import';

const gecerliSatir = {
  adSoyad: 'Kemal Sonnet',
  rol: 'Öğretmen',
  telefon: '0500 000 00 01',
  eposta: '',
  vardiya: '',
};

describe('staffImportRowSchema', () => {
  it('geçerli satırı kabul eder ve rol etiketini slug\'a çevirir', () => {
    const r = staffImportRowSchema.safeParse(gecerliSatir);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.rol).toBe('ogretmen');
    }
  });

  it('ad boş → adBos', () => {
    const r = staffImportRowSchema.safeParse({ ...gecerliSatir, adSoyad: '  ' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('adBos');
  });

  it('ad 120 karakterden uzun → adUzun', () => {
    const r = staffImportRowSchema.safeParse({ ...gecerliSatir, adSoyad: 'A'.repeat(121) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('adUzun');
  });

  it('slug doğrudan da kabul edilir (ör. "ogretmen")', () => {
    const r = staffImportRowSchema.safeParse({ ...gecerliSatir, rol: 'ogretmen' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.rol).toBe('ogretmen');
  });

  it('tanımsız rol ("Bakıcı") → rolTanimsiz', () => {
    const r = staffImportRowSchema.safeParse({ ...gecerliSatir, rol: 'Bakıcı' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('rolTanimsiz');
  });

  it('vardiya boş → sabah (sunucu varsayılanıyla AYNI)', () => {
    const r = staffImportRowSchema.safeParse({ ...gecerliSatir, vardiya: '' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.vardiya).toBe('sabah');
  });

  it('vardiya "Tam Gün" → tam-gun', () => {
    const r = staffImportRowSchema.safeParse({ ...gecerliSatir, vardiya: 'Tam Gün' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.vardiya).toBe('tam-gun');
  });

  it('tanımsız vardiya → vardiyaTanimsiz', () => {
    const r = staffImportRowSchema.safeParse({ ...gecerliSatir, vardiya: 'gece' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('vardiyaTanimsiz');
  });

  it('telefon "0500 000 00 01" → yalnız rakam "05000000001"', () => {
    const r = staffImportRowSchema.safeParse({ ...gecerliSatir, telefon: '0500 000 00 01' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.telefon).toBe('05000000001');
  });

  it('9 haneli telefon → telefonGecersiz', () => {
    const r = staffImportRowSchema.safeParse({ ...gecerliSatir, telefon: '123456789' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('telefonGecersiz');
  });

  it('telefon boş → geçerli (opsiyonel alan)', () => {
    const r = staffImportRowSchema.safeParse({ ...gecerliSatir, telefon: '' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.telefon).toBe('');
  });

  it('geçersiz e-posta → epostaGecersiz', () => {
    const r = staffImportRowSchema.safeParse({ ...gecerliSatir, eposta: 'gecersiz' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('epostaGecersiz');
  });

  it('e-posta boş → geçerli (opsiyonel alan)', () => {
    const r = staffImportRowSchema.safeParse({ ...gecerliSatir, eposta: '' });
    expect(r.success).toBe(true);
  });
});

describe('staffImportRowToRpc', () => {
  it('boş telefon/eposta alanı RPC satırına HİÇ eklenmez', () => {
    const parsed = staffImportRowSchema.parse({ ...gecerliSatir, telefon: '', eposta: '' }) as StaffImportRowInput;
    const rpc = staffImportRowToRpc(parsed);
    expect(rpc).toEqual({ ad: 'Kemal Sonnet', rol: 'ogretmen', vardiya: 'sabah' });
    expect('telefon' in rpc).toBe(false);
    expect('eposta' in rpc).toBe(false);
  });

  it('dolu telefon/eposta RPC satırına eklenir', () => {
    const parsed = staffImportRowSchema.parse({
      ...gecerliSatir,
      telefon: '0500 000 00 01',
      eposta: 'kemal@test.local',
    }) as StaffImportRowInput;
    const rpc = staffImportRowToRpc(parsed);
    expect(rpc.telefon).toBe('05000000001');
    expect(rpc.eposta).toBe('kemal@test.local');
  });
});

describe('dosyaIciMukerrerIndeksleri', () => {
  it('aynı ad + aynı telefon iki satırda → {0,1}', () => {
    const rows = [
      { adSoyad: 'Ali Veli', telefon: '05001112201', eposta: '' },
      { adSoyad: 'ali veli', telefon: '05001112201', eposta: '' },
    ];
    expect(dosyaIciMukerrerIndeksleri(rows)).toEqual(new Set([0, 1]));
  });

  it('aynı ad + aynı eposta iki satırda → {0,1}', () => {
    const rows = [
      { adSoyad: 'Ali Veli', telefon: '', eposta: 'ali@test.local' },
      { adSoyad: 'Ali Veli', telefon: '', eposta: 'ALI@test.local' },
    ];
    expect(dosyaIciMukerrerIndeksleri(rows)).toEqual(new Set([0, 1]));
  });

  it('ad aynı ama telefon/eposta farklı → boş küme', () => {
    const rows = [
      { adSoyad: 'Ali Veli', telefon: '05001112201', eposta: '' },
      { adSoyad: 'Ali Veli', telefon: '05001112202', eposta: '' },
    ];
    expect(dosyaIciMukerrerIndeksleri(rows).size).toBe(0);
  });
});

describe('sabitler', () => {
  it('STAFF_IMPORT_SATIR_TAVAN 500', () => {
    expect(STAFF_IMPORT_SATIR_TAVAN).toBe(500);
  });

  it('STAFF_IMPORT_ALANLAR 5 alan, sırası sabit', () => {
    expect(STAFF_IMPORT_ALANLAR).toEqual(['adSoyad', 'rol', 'telefon', 'eposta', 'vardiya']);
  });
});

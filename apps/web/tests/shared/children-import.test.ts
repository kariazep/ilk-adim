// G64 Dalga B — @shared/children-import birim testleri (görev kartı B1).
// zod mesajları KOD'dur; her kod için burada bir kırmızı/yeşil çift vardır —
// metin karşılığı ayrı bir parite testinde (ice-aktar-metin-paritesi.test.ts).
import { describe, it, expect } from 'vitest';
import {
  importRowSchema,
  normalizeImportDate,
  dosyaIciMukerrerIndeksleri,
  importRowToRpc,
  IMPORT_SATIR_TAVAN,
  IMPORT_DOSYA_TAVAN_BYTE,
  IMPORT_DOSYA_SATIR_TAVAN,
  IMPORT_ALANLAR,
  type ImportRowInput,
} from '@shared/children-import';
import type {
  ImportDenemeSonucu,
  ImportSatirDurumu,
  ImportSatirKodu,
  ImportYazmaSonucu,
} from '@shared/children-import';

const veli = {
  fullName: 'Zeynep Demir',
  phone: '0500 000 11 21',
  email: '',
  relation: 'anne' as const,
  isLegalRepresentative: true,
};
const satir: ImportRowInput = {
  index: 2,
  firstName: 'Ali',
  lastName: 'Kaya',
  birthDate: '2022-05-06',
  gender: 'male' as const,
  classRef: 'Lale',
  guardians: [veli],
  primaryGuardian: 1 as const,
};

describe('importRowSchema', () => {
  it('geçerli satırı kabul eder', () => {
    expect(importRowSchema.safeParse(satir).success).toBe(true);
  });

  it('ad 1 harf → adKisa', () => {
    const r = importRowSchema.safeParse({ ...satir, firstName: 'A' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('adKisa');
  });

  it('soyad 1 harf → soyadKisa', () => {
    const r = importRowSchema.safeParse({ ...satir, lastName: 'K' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('soyadKisa');
  });

  it('doğum tarihi gelecekte → dogumTarihiGelecek', () => {
    const r = importRowSchema.safeParse({ ...satir, birthDate: '2999-01-01' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('dogumTarihiGelecek');
  });

  it('geçersiz takvim günü → dogumTarihiGecersiz', () => {
    const r = importRowSchema.safeParse({ ...satir, birthDate: '2022-02-30' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('dogumTarihiGecersiz');
  });

  it('yakınlık vasi → veliVasi (mahkeme kararıyla çocuk formundan eklenir)', () => {
    const r = importRowSchema.safeParse({
      ...satir,
      guardians: [{ ...veli, relation: 'vasi' as never }],
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('veliVasi');
  });

  it('birincil 2 ama tek veli → birincil2VeliYok', () => {
    const r = importRowSchema.safeParse({ ...satir, primaryGuardian: 2 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('birincil2VeliYok');
  });

  it('iki veli aynı telefon → veli2AyniTelefon', () => {
    const r = importRowSchema.safeParse({
      ...satir,
      guardians: [veli, { ...veli, fullName: 'Kerem Demir' }],
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('veli2AyniTelefon');
  });

  it('iki veli de yasal temsilci değil → yasalTemsilciYok', () => {
    const r = importRowSchema.safeParse({
      ...satir,
      guardians: [
        { ...veli, isLegalRepresentative: false },
        { ...veli, fullName: 'Kerem Demir', phone: '0500 000 11 22', isLegalRepresentative: false },
      ],
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('yasalTemsilciYok');
  });

  it('telefon 9 rakam → veliTelefon', () => {
    const r = importRowSchema.safeParse({
      ...satir,
      guardians: [{ ...veli, phone: '512345678' }],
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('veliTelefon');
  });

  it('e-posta bozuk → veliEposta', () => {
    const r = importRowSchema.safeParse({
      ...satir,
      guardians: [{ ...veli, email: 'bozuk' }],
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('veliEposta');
  });

  it('IMPORT_SATIR_TAVAN 500', () => {
    expect(IMPORT_SATIR_TAVAN).toBe(500);
  });

  it('IMPORT_DOSYA_TAVAN_BYTE 5 MB', () => {
    expect(IMPORT_DOSYA_TAVAN_BYTE).toBe(5 * 1024 * 1024);
  });
});

describe('normalizeImportDate', () => {
  it("'06.05.2022' → '2022-05-06'", () => {
    expect(normalizeImportDate('06.05.2022')).toBe('2022-05-06');
  });

  it("'2022-05-06' aynen", () => {
    expect(normalizeImportDate('2022-05-06')).toBe('2022-05-06');
  });

  it('Date nesnesi (yerel) → YYYY-MM-DD', () => {
    expect(normalizeImportDate(new Date(2022, 4, 6))).toBe('2022-05-06');
  });

  it('Excel seri 44687 → 2022-05-06', () => {
    expect(normalizeImportDate(44687)).toBe('2022-05-06');
  });

  it("'31.02.2022' → null (geçersiz takvim günü)", () => {
    expect(normalizeImportDate('31.02.2022')).toBeNull();
  });

  it('boş/undefined/null → null', () => {
    expect(normalizeImportDate('')).toBeNull();
    expect(normalizeImportDate(undefined)).toBeNull();
    expect(normalizeImportDate(null)).toBeNull();
  });
});

describe('dosyaIciMukerrerIndeksleri', () => {
  it('aynı ad+soyad+tarih (harf duyarsız) iki satır → ikisinin indeksi', () => {
    expect([
      ...dosyaIciMukerrerIndeksleri([
        { firstName: 'Ali', lastName: 'Kaya', birthDate: '2022-05-06' },
        { firstName: 'Ayşe', lastName: 'Kaya', birthDate: '2022-05-06' },
        { firstName: 'ali', lastName: 'KAYA', birthDate: '2022-05-06' },
      ]),
    ]).toEqual([0, 2]);
  });

  it('mükerrer yoksa boş küme', () => {
    expect(
      dosyaIciMukerrerIndeksleri([{ firstName: 'Ali', lastName: 'Kaya', birthDate: '2022-05-06' }]).size,
    ).toBe(0);
  });
});

describe('importRowToRpc', () => {
  it('camelCase → snake_case; birincil işareti; boş e-posta null; telefon trim', () => {
    const rpc = importRowToRpc(satir);
    expect(rpc.child).toEqual({
      first_name: 'Ali',
      last_name: 'Kaya',
      birth_date: '2022-05-06',
      gender: 'male',
      class_ref: 'Lale',
      servis_ref: null,
      aidat_plani_ref: null,
    });
    expect(rpc.guardians[0]).toEqual({
      full_name: 'Zeynep Demir',
      phone: '0500 000 11 21',
      email: null,
      relation: 'anne',
      is_primary: true,
      is_legal_representative: true,
    });
  });

  it('gender yoksa null; classRef boşsa class_ref null', () => {
    const gevsek: ImportRowInput = {
      index: 3,
      firstName: 'Deniz',
      lastName: 'Demir',
      birthDate: '2021-09-01',
      guardians: [veli],
      primaryGuardian: 1 as const,
    };
    const rpc = importRowToRpc(gevsek);
    expect(rpc.child.gender).toBeNull();
    expect(rpc.child.class_ref).toBeNull();
  });

  // G88-A (K1) — servis/aidatPlani boş dize/trim → null; değer varsa trim'lenir.
  it('servis/aidatPlani boş dize → null; değer varsa trim edilir', () => {
    const bosla: ImportRowInput = { ...satir, servis: '', aidatPlani: '' };
    expect(importRowToRpc(bosla).child).toMatchObject({ servis_ref: null, aidat_plani_ref: null });

    const doldur: ImportRowInput = { ...satir, servis: '  Servis A  ', aidatPlani: ' Plan B ' };
    expect(importRowToRpc(doldur).child).toMatchObject({ servis_ref: 'Servis A', aidat_plani_ref: 'Plan B' });
  });

  it('servis/aidatPlani hiç verilmemişse (undefined) yine null döner', () => {
    expect(importRowToRpc(satir).child).toMatchObject({ servis_ref: null, aidat_plani_ref: null });
  });
});

// G88-A (K1) — importRowSchema'ya eklenen iki isteğe bağlı sütun.
describe('importRowSchema — servis/aidatPlani (G88-A)', () => {
  it('alan hiç verilmemişse parse geçer', () => {
    expect(importRowSchema.safeParse(satir).success).toBe(true);
  });

  it('80 karakter kabul edilir', () => {
    const r = importRowSchema.safeParse({ ...satir, servis: 'a'.repeat(80), aidatPlani: 'b'.repeat(80) });
    expect(r.success).toBe(true);
  });

  it('81 karakter reddedilir (servis)', () => {
    const r = importRowSchema.safeParse({ ...satir, servis: 'a'.repeat(81) });
    expect(r.success).toBe(false);
  });

  it('81 karakter reddedilir (aidatPlani)', () => {
    const r = importRowSchema.safeParse({ ...satir, aidatPlani: 'a'.repeat(81) });
    expect(r.success).toBe(false);
  });
});

// G88-B — IMPORT_ALANLAR 18 alan (16 → 18), 'servis'/'aidatPlani' SONDA;
// ImportSatirKodu iki yeni kod içerir (tip düzeyi).
describe('G88-B — IMPORT_ALANLAR 18 alan + ImportSatirKodu ekleri', () => {
  it('IMPORT_ALANLAR 18 elemanlı, son ikisi servis/aidatPlani', () => {
    expect(IMPORT_ALANLAR).toHaveLength(18);
    expect(IMPORT_ALANLAR[16]).toBe('servis');
    expect(IMPORT_ALANLAR[17]).toBe('aidatPlani');
  });

  it('ImportSatirKodu iki yeni değeri de tip-geçerlidir', () => {
    const kodlar: ImportSatirKodu[] = ['gecersiz_servis', 'gecersiz_aidat_plani'];
    expect(kodlar).toEqual(['gecersiz_servis', 'gecersiz_aidat_plani']);
  });
});

describe('G85-A — dosya/parti tavanları', () => {
  it('IMPORT_DOSYA_SATIR_TAVAN, parti tavanından (IMPORT_SATIR_TAVAN) büyüktür', () => {
    expect(IMPORT_DOSYA_SATIR_TAVAN).toBeGreaterThan(IMPORT_SATIR_TAVAN);
  });

  it('IMPORT_DOSYA_TAVAN_BYTE artık 5 MB (2 MB\'dan yükseltildi — K3)', () => {
    expect(IMPORT_DOSYA_TAVAN_BYTE).toBe(5 * 1024 * 1024);
  });
});

describe('G85-A — yeni durum/sayaç şekilleri', () => {
  it("'guncellenecek', ImportSatirDurumu union'ının bir üyesidir", () => {
    const durum: ImportSatirDurumu = 'guncellenecek';
    expect(durum).toBe('guncellenecek');
  });

  it('ImportDenemeSonucu.guncellenecek ve ImportYazmaSonucu.guncellenen tip-geçerli VE opsiyoneldir', () => {
    const guncellenecekli: ImportDenemeSonucu = {
      dry_run: true,
      yeni: 0,
      guncellenecek: 2,
      atlanan: 0,
      hatali: 0,
      kota: { limit: null, aktif: 0, kalan: null },
      cok_kampuslu: false,
      satirlar: [],
    };
    // Alan verilmeden de tip-geçerli (OPSİYONEL) — eski çağıranların/
    // testlerin kırılmaması bu satıra bağlı.
    const guncellenecekSiz: ImportDenemeSonucu = {
      dry_run: true,
      yeni: 1,
      atlanan: 0,
      hatali: 0,
      kota: { limit: null, aktif: 0, kalan: null },
      cok_kampuslu: false,
      satirlar: [],
    };
    const yazmaGuncellenenli: ImportYazmaSonucu = { dry_run: false, eklenen: 1, guncellenen: 2, atlanan: 0 };
    const yazmaGuncellenensiz: ImportYazmaSonucu = { dry_run: false, eklenen: 1, atlanan: 0 };

    expect(guncellenecekli.guncellenecek).toBe(2);
    expect(guncellenecekSiz.guncellenecek).toBeUndefined();
    expect(yazmaGuncellenenli.guncellenen).toBe(2);
    expect(yazmaGuncellenensiz.guncellenen).toBeUndefined();
  });
});

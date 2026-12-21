import { describe, it, expect } from 'vitest';
import {
  RELATIONS,
  CHILD_STATUSES,
  normalizePhone,
  guardianItemSchema,
  childFormSchema,
  CHILD_PHOTO_MAX_BYTES,
  formatPhoneTR,
} from '@shared/children';

// Yerel takvim gününe göre biçimlendirir (toISOString() UTC kullanır — saat dilimine
// göre yanlış günü döndürebilir; şema da doğrulamayı yerel bileşenlerle yapıyor).
function toDateInputValue(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function tomorrow(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toDateInputValue(d);
}

// G22 Faz 4 — isLegalRepresentative: true (childFormSchema'nın YENİ "en az
// bir yasal temsilci" kapısını KARŞILAMAK için varsayılan fikstürde en az
// bir satırda gerekli — brief'in "fikstürlere isLegalRepresentative: true
// en az bir satıra" talimatı AYNEN).
const validGuardian = {
  fullName: 'Ayşe Yılmaz',
  phone: '0532 123 45 67',
  email: '',
  relation: 'anne' as const,
  isPrimary: true,
  canPickup: true,
  isEmergencyContact: true,
  isLegalRepresentative: true,
  receivesNotifications: true,
};

const validChild = {
  firstName: 'Elif',
  lastName: 'Yılmaz',
  birthDate: '2021-05-10',
  status: 'active' as const,
  photoConsent: true,
  // G45 Faz 3 Görev 3 düzeltme turu 1 (K-G45-13) — childFormSchema'nın YENİ
  // zorunlu alanı (photoConsent İLE AYNI kalıp, `.default()` YOK).
  specialEducation: false,
  guardians: [validGuardian],
};

describe('@shared/children — RELATIONS / CHILD_STATUSES', () => {
  it('G1 sözleşmesindeki tam kümeleri içerir (G22 Faz 4 — babaanne eklendi)', () => {
    expect(RELATIONS).toEqual(['anne', 'baba', 'anneanne', 'babaanne', 'dede', 'vasi', 'diger']);
    expect(CHILD_STATUSES).toEqual(['active', 'on_leave', 'graduated', 'left']);
  });
});

// G65 Dalga B (T6) — tek kaynak: features/children/api.ts ve
// features/reports/api.ts BURADAN türer, features/children/messages.ts
// "en fazla N MB" cümlesi de BURADAN hesaplanır.
describe('@shared/children — CHILD_PHOTO_MAX_BYTES', () => {
  it('2 MB (tek kaynak)', () => {
    expect(CHILD_PHOTO_MAX_BYTES).toBe(2 * 1024 * 1024);
  });
});

describe('@shared/children — normalizePhone', () => {
  it('rakam-dışı karakterleri atar', () => {
    expect(normalizePhone('0532 123 45 67')).toBe('05321234567');
    expect(normalizePhone('+90 (532) 123-45-67')).toBe('905321234567');
  });

  it('yalnız rakam-dışı karakter içeren girdi boş döner', () => {
    expect(normalizePhone('()- ')).toBe('');
    expect(normalizePhone('')).toBe('');
  });
});

// G68 Dalga F1 — `formatPhoneTR` yalnız GÖRÜNTÜLEME biçimi (`0XXX XXX XX XX`);
// `@shared/children`in yeniden dışa açtığı `./children-sabitler`ten gelir
// (`@shared/children` üzerinden import edilmesi, taşımanın dış API'yi
// DEĞİŞTİRMEDİĞİNİN kanıtıdır).
describe('@shared/children — formatPhoneTR', () => {
  it("'05551114455' → '0555 111 44 55'", () => {
    expect(formatPhoneTR('05551114455')).toBe('0555 111 44 55');
  });

  it("'+90 555 111 44 55' → '0555 111 44 55' (90 öneki 0'a çevrilir)", () => {
    expect(formatPhoneTR('+90 555 111 44 55')).toBe('0555 111 44 55');
  });

  it("'0555 111 44 55' → AYNEN '0555 111 44 55' (biçimlenmiş girdi idempotent)", () => {
    expect(formatPhoneTR('0555 111 44 55')).toBe('0555 111 44 55');
  });

  it('10 haneli, boş ve harf içeren ham değerler biçimlenemez — raw.trim() AYNEN döner', () => {
    expect(formatPhoneTR('5551114455')).toBe('5551114455');
    expect(formatPhoneTR('')).toBe('');
    expect(formatPhoneTR(' abc ')).toBe('abc');
  });
});

describe('@shared/children — guardianItemSchema', () => {
  it('geçerli veli geçer', () => {
    const r = guardianItemSchema.safeParse(validGuardian);
    expect(r.success).toBe(true);
  });

  it('telefon normalize sonrası 10 haneden kısaysa Türkçe mesajla düşer', () => {
    const r = guardianItemSchema.safeParse({ ...validGuardian, phone: '123456789' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir telefon girin');
  });

  it('telefon biçimlendirilmiş ama normalize sonrası ≥10 haneyse geçer', () => {
    const r = guardianItemSchema.safeParse({ ...validGuardian, phone: '(0532) 123-45-67' });
    expect(r.success).toBe(true);
  });

  it('email boş string kabul edilir', () => {
    const r = guardianItemSchema.safeParse({ ...validGuardian, email: '' });
    expect(r.success).toBe(true);
  });

  it('email alanı hiç gönderilmezse de geçer', () => {
    const rest: Record<string, unknown> = { ...validGuardian };
    delete rest.email;
    const r = guardianItemSchema.safeParse(rest);
    expect(r.success).toBe(true);
  });

  it('bozuk email Türkçe mesajla düşer', () => {
    const r = guardianItemSchema.safeParse({ ...validGuardian, email: 'bozuk' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir e-posta adresi girin');
  });

  it('geçersiz yakınlık Türkçe mesajla düşer', () => {
    const r = guardianItemSchema.safeParse({ ...validGuardian, relation: 'komsu' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Yakınlık seç');
  });

  it('fullName 3 karakterden kısaysa düşer', () => {
    const r = guardianItemSchema.safeParse({ ...validGuardian, fullName: 'Al' });
    expect(r.success).toBe(false);
  });

  it('geçersiz guardianId (uuid değil) düşer', () => {
    const r = guardianItemSchema.safeParse({ ...validGuardian, guardianId: 'gecersiz-id' });
    expect(r.success).toBe(false);
  });

  // Dalga 4 Görev 15 Fix Turu 2 (incelemeci bulgusu) — supabase/seed.sql
  // tarzı elle kurulmuş bir veli id'si (Demo Veli) artık KABUL edilir;
  // mevcut-veli DÜZENLEME (prefill) formu demo org'da KESİN kırıktı
  // (@shared/uuid:UUID_BICIM_REGEX gerekçesi).
  it('seed.sql tarzı elle kurulmuş veli id\'si (Demo Veli) artık kabul edilir', () => {
    const r = guardianItemSchema.safeParse({
      ...validGuardian,
      guardianId: '90000000-9999-0000-0000-000000000201',
    });
    expect(r.success).toBe(true);
  });
});

describe('@shared/children — childFormSchema', () => {
  it('geçerli tam form (yalnız zorunlu alanlar) geçer', () => {
    const r = childFormSchema.safeParse(validChild);
    expect(r.success).toBe(true);
  });

  it('geçerli tam form (tüm opsiyonel alanlar doluyken) geçer', () => {
    const r = childFormSchema.safeParse({
      ...validChild,
      gender: 'female',
      classId: '123e4567-e89b-12d3-a456-426614174000',
      guardians: [
        validGuardian,
        // G22 Faz 4 — FARKLI telefon (mükerrer-telefon superRefine kuralı
        // (d) ile çakışmasın diye; validGuardian'ın phone'unu miras alsaydı
        // bu test kendi yeni kuralına takılırdı).
        { ...validGuardian, fullName: 'Ahmet Yılmaz', phone: '0533 987 65 43', relation: 'baba', isPrimary: false },
      ],
    });
    expect(r.success).toBe(true);
  });

  it('classId boş string olarak geçer', () => {
    const r = childFormSchema.safeParse({ ...validChild, classId: '' });
    expect(r.success).toBe(true);
  });

  it('classId geçersiz uuid ise düşer', () => {
    const r = childFormSchema.safeParse({ ...validChild, classId: 'gecersiz-id' });
    expect(r.success).toBe(false);
  });

  // Dalga 4 Görev 15 Fix Turu 2 (incelemeci bulgusu) — supabase/seed.sql
  // tarzı elle kurulmuş bir sınıf id'si (ör. Papatya) artık KABUL edilir;
  // çocuk-DÜZENLEME modunun mevcut sınıf prefill'i demo org'da KESİN kırıktı
  // (@shared/uuid:UUID_BICIM_REGEX gerekçesi).
  it('seed.sql tarzı elle kurulmuş sınıf id\'si (ör. Papatya) artık kabul edilir', () => {
    const r = childFormSchema.safeParse({
      ...validChild,
      classId: '90000000-9999-0000-0000-000000000101',
    });
    expect(r.success).toBe(true);
  });

  it('hiç birincil veli yoksa guardians alanına Türkçe mesajla düşer', () => {
    const r = childFormSchema.safeParse({
      ...validChild,
      guardians: [{ ...validGuardian, isPrimary: false }],
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.path).toEqual(['guardians']);
      expect(r.error.issues[0]?.message).toBe('Tam olarak bir birincil veli seçilmeli');
    }
  });

  it('iki birincil veli varsa guardians alanına Türkçe mesajla düşer', () => {
    const r = childFormSchema.safeParse({
      ...validChild,
      guardians: [
        validGuardian,
        { ...validGuardian, fullName: 'Ahmet Yılmaz', relation: 'baba', isPrimary: true },
      ],
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.path).toEqual(['guardians']);
      expect(r.error.issues[0]?.message).toBe('Tam olarak bir birincil veli seçilmeli');
    }
  });

  it('veli listesi boşsa hem min(1) hem primary kuralına düşer', () => {
    const r = childFormSchema.safeParse({ ...validChild, guardians: [] });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.message === 'En az bir veli gerekli')).toBe(true);
    }
  });

  it('geçersiz durum Türkçe mesajla düşer', () => {
    const r = childFormSchema.safeParse({ ...validChild, status: 'unknown' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Durum seç');
  });

  it('doğum tarihi geçersiz takvim tarihiyse Türkçe mesajla düşer', () => {
    const r = childFormSchema.safeParse({ ...validChild, birthDate: '2021-02-30' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir doğum tarihi girin');
  });

  it('doğum tarihi gelecekteyse Türkçe mesajla düşer', () => {
    const r = childFormSchema.safeParse({ ...validChild, birthDate: tomorrow() });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Doğum tarihi gelecekte olamaz');
  });

  it('doğum tarihi bugünse geçerli kabul edilir (gelecek sayılmaz)', () => {
    const today = toDateInputValue(new Date());
    const r = childFormSchema.safeParse({ ...validChild, birthDate: today });
    expect(r.success).toBe(true);
  });

  it('firstName/lastName 2 karakterden kısaysa düşer', () => {
    const r = childFormSchema.safeParse({ ...validChild, firstName: 'A' });
    expect(r.success).toBe(false);
  });
});

// G22 Faz 4 — childFormSchema.superRefine'ın YENİ dalları (b/c/d/e), her biri
// pozitif (geçer) + negatif (Türkçe mesajla düşer) senaryolarla.
describe('@shared/children — childFormSchema superRefine (G22 b/c/d/e)', () => {
  it('(b, negatif) hiçbir veli yasal temsilci değilse guardians alanına Türkçe mesajla düşer', () => {
    const r = childFormSchema.safeParse({
      ...validChild,
      guardians: [{ ...validGuardian, isLegalRepresentative: false }],
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(
        r.error.issues.some(
          (i) =>
            JSON.stringify(i.path) === JSON.stringify(['guardians']) &&
            i.message === 'En az bir veli yasal temsilci olarak işaretlenmeli',
        ),
      ).toBe(true);
    }
  });

  it('(b, pozitif) en az bir veli yasal temsilciyse geçer', () => {
    const r = childFormSchema.safeParse({
      ...validChild,
      guardians: [{ ...validGuardian, isLegalRepresentative: true }],
    });
    expect(r.success).toBe(true);
  });

  it('(c, negatif) relation="vasi" satırında mahkeme üçlüsü eksikse alan hatalarıyla düşer', () => {
    const r = childFormSchema.safeParse({
      ...validChild,
      guardians: [{ ...validGuardian, relation: 'vasi', courtDecisionDate: '', courtDecisionNo: '', courtName: '' }],
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      const paths = r.error.issues.map((i) => i.path.join('.'));
      expect(paths).toContain('guardians.0.courtDecisionDate');
      expect(paths).toContain('guardians.0.courtDecisionNo');
      expect(paths).toContain('guardians.0.courtName');
    }
  });

  // G22 Faz 5 (task-5-brief §0-a bulgu 5 — "ucuz regresyon kilidi") —
  // whitespace-YALNIZ courtDecisionDate ("   ") .trim() sonrası boş sayılır
  // ve "gerekli" mesajıyla düşer (BİÇİM hatası "Geçerli bir mahkeme kararı
  // tarihi girin" DEĞİL — refine `v === '' || isValidCalendarDate(v)` trim
  // SONRASI değeri kontrol ettiğinden whitespace ASLA format-hatasına
  // DÜŞMEZ, doğrudan superRefine (c) dalının "gerekli" mesajına gider).
  it('(c, regresyon) whitespace-yalnız courtDecisionDate ("   ") → "gerekli" hatası (biçim hatası DEĞİL)', () => {
    const r = childFormSchema.safeParse({
      ...validChild,
      guardians: [
        { ...validGuardian, relation: 'vasi', courtDecisionDate: '   ', courtDecisionNo: '2026/1', courtName: 'X' },
      ],
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      const hata = r.error.issues.find((i) => i.path.join('.') === 'guardians.0.courtDecisionDate');
      expect(hata?.message).toBe('Vasi için mahkeme kararı tarihi gerekli');
    }
  });

  it('(c, pozitif) relation="vasi" satırında mahkeme üçlüsü doluysa geçer', () => {
    const r = childFormSchema.safeParse({
      ...validChild,
      guardians: [
        {
          ...validGuardian,
          relation: 'vasi',
          courtDecisionDate: '2026-01-15',
          courtDecisionNo: '2026/123',
          courtName: 'İstanbul 4. Aile Mahkemesi',
        },
      ],
    });
    expect(r.success).toBe(true);
  });

  it('(d, negatif) aynı normalize telefonla iki satır varsa her iki satıra da alan hatası düşer', () => {
    const r = childFormSchema.safeParse({
      ...validChild,
      guardians: [
        validGuardian,
        // Biçimlendirme farklı ama normalize sonrası AYNI numara.
        { ...validGuardian, fullName: 'Ahmet Yılmaz', phone: '(0532) 123-45-67', relation: 'baba', isPrimary: false },
      ],
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      const paths = r.error.issues.map((i) => i.path.join('.'));
      expect(paths).toContain('guardians.0.phone');
      expect(paths).toContain('guardians.1.phone');
    }
  });

  it('(d, pozitif) farklı normalize telefonlu iki satır geçer', () => {
    const r = childFormSchema.safeParse({
      ...validChild,
      guardians: [
        validGuardian,
        { ...validGuardian, fullName: 'Ahmet Yılmaz', phone: '0533 987 65 43', relation: 'baba', isPrimary: false },
      ],
    });
    expect(r.success).toBe(true);
  });

  // Opus incelemesi (fix turu 1, minor 4) — girdi (d)'nin GİRDİSİNDEN İZOLE:
  // telefonlar KASITLI FARKLI (rule (d) TETİKLENMEMELİ) ki tek başına
  // guardianId dalını (e) sınasın; ek assert'ler bunu KANITLAR (phone
  // path'inde HİÇ issue yok — yalnız guardianId path'i var).
  it('(e, negatif) aynı guardianId iki satırda kullanılırsa (farklı telefonlarla, (d) İLE ÇAKIŞMAZ) her iki satıra da guardianId alan hatası düşer', () => {
    const sameId = '90000000-9999-0000-0000-000000000201';
    const r = childFormSchema.safeParse({
      ...validChild,
      guardians: [
        { ...validGuardian, guardianId: sameId, phone: '0532 111 22 33' },
        {
          ...validGuardian,
          guardianId: sameId,
          fullName: 'Ahmet Yılmaz',
          phone: '0533 987 65 43',
          relation: 'baba',
          isPrimary: false,
        },
      ],
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      const paths = r.error.issues.map((i) => i.path.join('.'));
      // Guardian-özel hata TAM OLARAK guardianId alanına düşer (path'in
      // KENDİSİ, yalnız 'içerir' değil) — (d)'nin phone hatasıyla KARIŞMAZ.
      expect(paths.filter((p) => p === 'guardians.0.guardianId')).toHaveLength(1);
      expect(paths.filter((p) => p === 'guardians.1.guardianId')).toHaveLength(1);
      expect(paths).not.toContain('guardians.0.phone');
      expect(paths).not.toContain('guardians.1.phone');
    }
  });

  // İKİDEN FAZLA guardianId'siz (create modu) satırın BİRBİRİNE "aynı"
  // SAYILMADIĞININ kanıtı — (d, pozitif) testinin GİRDİSİYLE BİREBİR AYNI
  // OLMAYAN, guardianId dalına ÖZGÜ bir senaryo (Opus fix turu 1, minor 4:
  // önceki hâli (d, pozitif) ile aynı girdiyi TEKRARLIYORDU, guardianId
  // dalını GERÇEKTEN sınamıyordu — üç satır + hepsi guardianId'siz, Map
  // gruplamasının undefined'ı "aynı anahtar" SAYMADIĞının kanıtı).
  it('(e, pozitif) guardianId hiç verilmeyen (create modu) ÜÇ satır birbirine "aynı" sayılmaz', () => {
    const r = childFormSchema.safeParse({
      ...validChild,
      guardians: [
        validGuardian,
        { ...validGuardian, guardianId: undefined, fullName: 'Ahmet Yılmaz', phone: '0533 987 65 43', relation: 'baba', isPrimary: false },
        {
          ...validGuardian,
          guardianId: undefined,
          fullName: 'Zeynep Yılmaz',
          phone: '0533 111 22 33',
          relation: 'anneanne',
          isPrimary: false,
          isEmergencyContact: false,
        },
      ],
    });
    expect(r.success).toBe(true);
  });
});

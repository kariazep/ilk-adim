import { describe, it, expect } from 'vitest';
import { AUDIENCES, announcementSchema } from '@shared/announcements';

const validClassId = '123e4567-e89b-12d3-a456-426614174000';

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Duyuru başlığı',
    body: 'Duyuru içeriği',
    audience: 'all' as const,
    ...overrides,
  };
}

describe('@shared/announcements — AUDIENCES', () => {
  it('duyuru hedef kitlesi tam kümesini içerir', () => {
    expect(AUDIENCES).toEqual(['all', 'classes', 'staff']);
  });
});

describe('@shared/announcements — announcementSchema', () => {
  it('geçerli minimal payload (audience=all) kabul edilir ve classIds varsayılanı [] olur', () => {
    const r = announcementSchema.safeParse(validPayload());
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.classIds).toEqual([]);
  });

  it('title boşsa Türkçe mesajla düşer', () => {
    const r = announcementSchema.safeParse(validPayload({ title: '' }));
    expect(r.success).toBe(false);
  });

  it('title baştaki/sondaki boşluklar kırpıldıktan sonra boşsa düşer', () => {
    const r = announcementSchema.safeParse(validPayload({ title: '   ' }));
    expect(r.success).toBe(false);
  });

  it('title 120 karakter olduğunda geçer', () => {
    const r = announcementSchema.safeParse(validPayload({ title: 'a'.repeat(120) }));
    expect(r.success).toBe(true);
  });

  it('title 121 karakter olduğunda düşer', () => {
    const r = announcementSchema.safeParse(validPayload({ title: 'a'.repeat(121) }));
    expect(r.success).toBe(false);
  });

  it('body boşsa düşer', () => {
    const r = announcementSchema.safeParse(validPayload({ body: '' }));
    expect(r.success).toBe(false);
  });

  it('body 5000 karakter olduğunda geçer', () => {
    const r = announcementSchema.safeParse(validPayload({ body: 'a'.repeat(5000) }));
    expect(r.success).toBe(true);
  });

  it('body 5001 karakter olduğunda düşer', () => {
    const r = announcementSchema.safeParse(validPayload({ body: 'a'.repeat(5001) }));
    expect(r.success).toBe(false);
  });

  it("audience 'genel' gibi geçersiz bir değer düşer", () => {
    const r = announcementSchema.safeParse(validPayload({ audience: 'genel' }));
    expect(r.success).toBe(false);
  });

  it('audience classes + boş classIds Türkçe mesajla düşer', () => {
    const r = announcementSchema.safeParse(validPayload({ audience: 'classes', classIds: [] }));
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.path).toEqual(['classIds']);
      expect(r.error.issues[0]?.message).toBe('En az bir sınıf seç');
    }
  });

  it('audience classes + en az bir classId kabul edilir', () => {
    const r = announcementSchema.safeParse(
      validPayload({ audience: 'classes', classIds: [validClassId] }),
    );
    expect(r.success).toBe(true);
  });

  it('audience all + boş classIds kabul edilir', () => {
    const r = announcementSchema.safeParse(validPayload({ audience: 'all', classIds: [] }));
    expect(r.success).toBe(true);
  });

  it('audience staff + boş classIds kabul edilir', () => {
    const r = announcementSchema.safeParse(validPayload({ audience: 'staff', classIds: [] }));
    expect(r.success).toBe(true);
  });

  it('classIds içinde geçersiz bir uuid varsa düşer', () => {
    const r = announcementSchema.safeParse(
      validPayload({ audience: 'classes', classIds: ['gecersiz-id'] }),
    );
    expect(r.success).toBe(false);
  });

  // Dalga 4 Görev 15 Fix Turu 1 (incelemeci bulgusu) — supabase/seed.sql
  // tarzı elle kurulmuş bir sınıf id'si (ör. Papatya) artık KABUL edilir;
  // zod'un eski katı `.uuid()`si bunu reddedip sınıf-hedefli duyuruyu demo
  // org'da SESSİZCE kırardı (@shared/uuid:UUID_BICIM_REGEX gerekçesi).
  it('seed.sql tarzı elle kurulmuş sınıf id\'si (ör. Papatya) artık kabul edilir', () => {
    const r = announcementSchema.safeParse(
      validPayload({ audience: 'classes', classIds: ['90000000-9999-0000-0000-000000000101'] }),
    );
    expect(r.success).toBe(true);
  });
});

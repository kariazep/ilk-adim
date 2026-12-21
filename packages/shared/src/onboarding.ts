import { z } from 'zod';
import { TAM_SAYI_HATA, trSayi } from './sayi';

export const organizationStepSchema = z.object({
  name: z.string().trim().min(3, 'Okul adı en az 3 karakter olmalı'),
  city: z.string().trim().min(2, 'Şehir gerekli'),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
});

export const classItemSchema = z.object({
  name: z.string().trim().min(1, 'Sınıf adı gerekli'),
  ageGroup: z.string().trim().optional(),
  capacity: trSayi(z.number({ error: TAM_SAYI_HATA }).int().positive('Kapasite pozitif olmalı')).optional(),
});

const ACADEMIC_YEAR_PATTERN = /^\d{4}-\d{4}$/;
const ACADEMIC_YEAR_MESSAGE = 'Eğitim yılı 2026-2027 biçiminde olmalı';

// academicYear alanı z.object seviyesinde regex ile zorunlu KILINMAZ — aksi halde
// sınıf listesi boşken bile biçim doğrulaması koşar. Zorunluluk yalnız classes
// doluyken superRefine ile devreye girer (davranış: classes boşken academicYear
// boş da dolu da geçerli; classes doluyken 'YYYY-YYYY' biçimi zorunlu).
export const classesStepSchema = z
  .object({
    academicYear: z.string().trim(),
    classes: z.array(classItemSchema),
  })
  .superRefine((v, ctx) => {
    if (v.classes.length > 0 && !ACADEMIC_YEAR_PATTERN.test(v.academicYear)) {
      ctx.addIssue({ code: 'custom', path: ['academicYear'], message: ACADEMIC_YEAR_MESSAGE });
    }
  });

export type OrganizationStepInput = z.infer<typeof organizationStepSchema>;
export type ClassItemInput = z.infer<typeof classItemSchema>;
export type ClassesStepInput = z.infer<typeof classesStepSchema>;

// teknik-mimari.md onboarding sihirbazı — eğitim yılı varsayılanı: Ağustos (ay
// index 7, 0-tabanlı) ve sonrasında cari-gelecek yıl aralığı, öncesinde geçen-cari.
export function defaultAcademicYear(today: Date): string {
  const year = today.getFullYear();
  const month = today.getMonth();
  if (month >= 7) return `${year}-${year + 1}`;
  return `${year - 1}-${year}`;
}

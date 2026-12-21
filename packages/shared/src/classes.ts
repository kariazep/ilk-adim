import { z } from 'zod';
import { TAM_SAYI_HATA, trSayi } from './sayi';

// @shared/onboarding classItemSchema alanlarıyla tutarlı, tam form — academicYear
// burada koşulsuz zorunlu (onboarding'deki superRefine farklı olarak, /classes
// formu her zaman tek bir sınıfa ait ve eğitim yılı her zaman gerekli).
export const classFormSchema = z.object({
  name: z.string().trim().min(1, 'Sınıf adı gerekli'),
  ageGroup: z.string().trim().optional(),
  capacity: trSayi(z.number({ error: TAM_SAYI_HATA }).int().positive('Kapasite pozitif olmalı')).optional(),
  academicYear: z.string().regex(/^\d{4}-\d{4}$/, 'Eğitim yılı 2026-2027 biçiminde olmalı'),
  // Sabah/Öğle grubu (İlkadım klonu, Dalga 0.5 Görev 4) — üst panel
  // sayaçlarının veri temeli (classes.shift). null = belirtilmemiş.
  // .default(null): mevcut çağıranlar (classes-api/classes-detail testleri)
  // alanı hiç göndermeden ÇALIŞMAYA devam eder — onboarding classes-step
  // AYRI classesStepSchema kullanır, bu şemayı çağırmaz —
  // attendance.ts/reports.ts'teki AYNI nullable+default(null) kalıbı;
  // z.infer çıktısı yine de daralan 'sabah'|'ogle'|null olur (undefined YOK).
  shift: z.enum(['sabah', 'ogle']).nullable().default(null),
  // G20 Faz 4C — kampüs alanı. Şema seviyesinde HER ZAMAN opsiyonel
  // (nullable, .default(null) shift İLE AYNI kalıp — RHF alanı asla
  // undefined olmasın diye); "2+ kampüslü okulda zorunlu" kuralı ŞEMADA
  // DEĞİL, UI'da (class-form-dialog.tsx onSubmit) uygulanır — zorunluluk
  // org'un o ANKİ kampüs sayısına bağlı, statik şemanın bilemeyeceği bir
  // çalışma-zamanı gerçeği.
  locationId: z.string().uuid().nullable().default(null),
});

export type ClassFormInput = z.infer<typeof classFormSchema>;

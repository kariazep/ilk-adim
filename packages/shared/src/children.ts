import { z } from 'zod';
import { emailSchema } from './auth';
import { isValidCalendarDate } from './date-utils';
import { TAM_SAYI_HATA, trSayi } from './sayi';
import { UUID_BICIM_REGEX } from './uuid';

// G68 Dalga F1 — RELATIONS/CHILD_STATUSES/normalizePhone/CHILD_PHOTO_MAX_BYTES/
// formatPhoneTR artık `./children-sabitler`te (o modül HİÇBİR ŞEY ithal
// etmez — YAPRAK modül). Burada
// AYNI adlarla yeniden dışa açılır (dış API DEĞİŞMEZ) + dosya içi kullanım
// için ayrıca import edilir (isolatedModules: re-export tek başına dosya
// içi kullanımı sağlamaz).
export { RELATIONS, CHILD_STATUSES, normalizePhone, CHILD_PHOTO_MAX_BYTES, formatPhoneTR } from './children-sabitler';
export type { Relation, ChildStatus } from './children-sabitler';
import { RELATIONS, CHILD_STATUSES, normalizePhone } from './children-sabitler';

function isFutureDate(value: string): boolean {
  const [year, month, day] = value.split('-').map(Number);
  const inputDate = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return inputDate.getTime() > today.getTime();
}

const birthDateSchema = z
  .string()
  .refine(isValidCalendarDate, 'Geçerli bir doğum tarihi girin')
  // Biçim zaten geçersizse ikinci kez hata eklememek için o durumda true (geç) döner —
  // asıl hata yukarıdaki refine'dan gelir.
  .refine(
    (value) => !isValidCalendarDate(value) || !isFutureDate(value),
    'Doğum tarihi gelecekte olamaz',
  );

export const guardianItemSchema = z.object({
  // BULGU (Dalga 4 Görev 15 Fix Turu 2, incelemeci bulgusu — @shared/uuid:
  // UUID_BICIM_REGEX gerekçesi): zod `.uuid()` RFC4122-katı, seed.sql'in
  // elle kurulmuş guardians.id'si (Demo Veli) bu kalıba uymaz — mevcut-veli
  // DÜZENLEME (prefill) formu demo org'da KESİN kırıktı.
  guardianId: z.string().regex(UUID_BICIM_REGEX).optional(),
  fullName: z.string().trim().min(3, 'Ad Soyad en az 3 karakter olmalı'),
  phone: z
    .string()
    .trim()
    .refine((v) => normalizePhone(v).length >= 10, 'Geçerli bir telefon girin'),
  email: emailSchema.optional().or(z.literal('')),
  relation: z.enum(RELATIONS, 'Yakınlık seç'),
  isPrimary: z.boolean(),
  canPickup: z.boolean(),
  isEmergencyContact: z.boolean(),
  // G22 Faz 2/4 — vasi/veli mevzuat alanları (upsert_child_with_guardians'ın
  // YENİ girdi alanlarının istemci aynası, 20260814130000_g22_vasi_rpc.sql).
  // `.default()` KULLANIMI BİLİNÇLİ: RPC'nin `coalesce(...,false/true)`
  // sunucu-taraflı varsayılanlarıyla BİREBİR — ama bu iki alan `z.infer`
  // (OUTPUT) tipinde ZORUNLU/non-optional hale gelir (zod'un bilinen
  // default()-required-output davranışı, tsc ile doğrulandı); bu yüzden
  // `GuardianItemInput` inşa eden HER yer (guardians-form.tsx:bosVeli,
  // routes/children/form.tsx'in iki veli-satırı kurucusu) bu iki alanı
  // AÇIKÇA vermek zorunda kaldı — task-4-report.md'de "mekanik zorunlu
  // dokunuş" olarak ayrıca not edildi (components/routes YASAK kuralının
  // TEK istisnası, salt bu iki alanı eklemekle sınırlı, davranış DEĞİŞMEDİ).
  isLegalRepresentative: z.boolean().default(false),
  receivesNotifications: z.boolean().default(true),
  // classFormSchema/guzergahSchema İLE AYNI kalıp (trSayi(z.number(…).int().
  // positive()).optional()) — opsiyonel pozitif tam sayı, RPC'nin kendi
  // `<=0 ise gecersiz_girdi` kapısının (20260814130000_g22_vasi_rpc.sql:218-220) istemci aynası.
  emergencyPriority: trSayi(
    z
      .number({ error: TAM_SAYI_HATA })
      .int('Acil durum sırası tam sayı olmalı')
      .positive('Acil durum sırası pozitif olmalı'),
  ).optional(),
  // notes/address/mahkeme üçlüsü — SÖZLEŞME NOTU 1 (task-4-brief): boş/
  // whitespace-yalnız değer istemci api.ts'inde anahtar OLARAK gönderilmez
  // (bkz. features/children/api.ts upsertChild) — burada yalnız uzunluk/
  // biçim doğrulanır, "boşsa gönderme" kuralı ŞEMANIN değil PAYLOAD
  // KURUCUSUNUN işi (RPC'nin `v_g ? 'address'` anahtar-varlık kontrolü
  // şema seviyesinde TAKLİT EDİLEMEZ, zod saf değer doğrular, anahtar
  // varlığını bilmez).
  notes: z.string().trim().max(500, 'Not en fazla 500 karakter olabilir').optional().or(z.literal('')),
  address: z.string().trim().max(300, 'Adres en fazla 300 karakter olabilir').optional().or(z.literal('')),
  // Opus incelemesi (fix turu 1, minor 2) — `.trim()` kardeş metin alanlarıyla
  // (notes/address/courtDecisionNo/courtName) TUTARLI eklendi: whitespace-
  // yalnız bir değer (ör. "   ") "boş" sayılmalı, biçim HATASI DEĞİL. trim()
  // ÖNCE çalışır (raw "   " → ""), refine `v === '' || isValidCalendarDate(v)`
  // ile boş-sonrası değeri KABUL eder — `.or(z.literal(''))` (classId/
  // guardianId kalıbı AYNEN, raw '' girdisi için) artık teknik olarak
  // gereksiz (branch 1 zaten '' kabul ediyor) ama stilistik tutarlılık için
  // KORUNDU.
  courtDecisionDate: z
    .string()
    .trim()
    .refine((v) => v === '' || isValidCalendarDate(v), 'Geçerli bir mahkeme kararı tarihi girin')
    .optional()
    .or(z.literal('')),
  courtDecisionNo: z
    .string()
    .trim()
    .max(60, 'Mahkeme karar no en fazla 60 karakter olabilir')
    .optional()
    .or(z.literal('')),
  courtName: z
    .string()
    .trim()
    .max(120, 'Mahkeme adı en fazla 120 karakter olabilir')
    .optional()
    .or(z.literal('')),
});

export const childFormSchema = z
  .object({
    firstName: z.string().trim().min(2, 'Ad en az 2 karakter olmalı'),
    lastName: z.string().trim().min(2, 'Soyad en az 2 karakter olmalı'),
    birthDate: birthDateSchema,
    gender: z.enum(['female', 'male', 'unspecified']).optional(),
    // BULGU (Dalga 4 Görev 15 Fix Turu 2 — guardianItemSchema.guardianId İLE
    // AYNI bulgu/gerekçe): seed.sql'in elle kurulmuş classes.id'leri (ör.
    // Papatya/Lale) zod `.uuid()`ye uymaz — çocuk-DÜZENLEME modunda mevcut
    // sınıf prefill'i demo org'da KESİN kırıktı.
    classId: z.string().regex(UUID_BICIM_REGEX).optional().or(z.literal('')),
    // Dalga 3 Görev 1 — bloodType/allergies/medicalNotes/specialNotes BURADAN
    // ÇIKARILDI: children.blood_type/allergies/medical_notes/special_notes
    // kolonları child_health_profiles'a göçtü (20260805160000_saglik_sema.sql),
    // upsert_child_with_guardians artık bu alanları KABUL ETMİYOR. Sağlık
    // verisi düzenleme @shared/health (saglikProfiliSchema) + G2'nin
    // save_health_profile RPC'sine taşınacak (ayrı ekran/form, G3-G4 işi).
    // G1 devir notu: UI edit formu status'u HER ZAMAN gönderir → zorunlu, default YOK
    // (form defaultValues seviyesinde 'active' verilir, şema seviyesinde değil).
    status: z.enum(CHILD_STATUSES, 'Durum seç'),
    photoConsent: z.boolean(),
    // G45 Faz 3 Görev 3 düzeltme turu 1 (K-G45-13) — RAM-koşul beyanının
    // istemci aynası; sunucu tarafı upsert_child_with_guardians'ın UPDATE
    // dalındaki health_data rıza kapısıdır (20260905110000_g45_ozel_egitim_
    // riza_kapisi.sql). `photoConsent` İLE AYNI kalıp: `.default()` YOK,
    // varsayılan false RHF `defaultValues` seviyesinde verilir (child-form.tsx).
    // Form HER ZAMAN bu anahtarı gönderir — sunucunun "anahtar yoksa KORU"
    // dalı (Faz 1 C1) bu istemci için artık tetiklenmez, ama RPC'nin kendi
    // sözleşmesi olarak (başka jsonb çağıranlar için) GEÇERLİ kalır; pgTAP
    // assert 7 onu ayrıca kilitliyor.
    specialEducation: z.boolean(),
    guardians: z.array(guardianItemSchema).min(1, 'En az bir veli gerekli'),
  })
  .superRefine((values, ctx) => {
    // (a) mevcut tam-1-birincil AYNEN (G22 öncesi davranış — DOKUNULMADI).
    const primaryCount = values.guardians.filter((g) => g.isPrimary).length;
    if (primaryCount !== 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['guardians'],
        message: 'Tam olarak bir birincil veli seçilmeli',
      });
    }

    // (b) G22 — sunucunun "en az bir yasal temsilci" kapısının istemci
    // aynası (upsert_child_with_guardians, 20260814130000_g22_vasi_rpc.sql:156-164
    // — v_legal_count = 0 ise gecersiz_girdi).
    const legalCount = values.guardians.filter((g) => g.isLegalRepresentative).length;
    if (legalCount < 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['guardians'],
        message: 'En az bir veli yasal temsilci olarak işaretlenmeli',
      });
    }

    // (c) relation==='vasi' satırında mahkeme üçlüsü ZORUNLU — AYNI RPC'nin
    // vasi kapısı (20260814130000_g22_vasi_rpc.sql:231-247). Alan-bazlı hata (o satırın
    // kendi court alanına) — RHF FormField'ı doğrudan satır içinde
    // gösterebilsin diye path guardians[index]'in genel gövdesi DEĞİL,
    // eksik olan SPESİFİK alt-alan(lar)ı hedefler.
    values.guardians.forEach((g, index) => {
      if (g.relation !== 'vasi') return;
      if (!g.courtDecisionDate?.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['guardians', index, 'courtDecisionDate'],
          message: 'Vasi için mahkeme kararı tarihi gerekli',
        });
      }
      if (!g.courtDecisionNo?.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['guardians', index, 'courtDecisionNo'],
          message: 'Vasi için mahkeme karar no gerekli',
        });
      }
      if (!g.courtName?.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['guardians', index, 'courtName'],
          message: 'Vasi için mahkeme adı gerekli',
        });
      }
    });

    // (d) Aynı normalize telefonla iki (veya daha fazla) satır — RPC'nin
    // mükerrer-telefon kapısının (20260814130000_g22_vasi_rpc.sql:187-196) istemci aynası;
    // sunucuya gitmeden ÖNCE, ilgili SATIRLARIN HER BİRİNE alan hatası.
    const phoneRows = new Map<string, number[]>();
    values.guardians.forEach((g, index) => {
      const norm = normalizePhone(g.phone);
      const list = phoneRows.get(norm) ?? [];
      list.push(index);
      phoneRows.set(norm, list);
    });
    for (const indexes of phoneRows.values()) {
      if (indexes.length < 2) continue;
      for (const index of indexes) {
        ctx.addIssue({
          code: 'custom',
          path: ['guardians', index, 'phone'],
          message: 'Bu telefon numarası başka bir velide de kullanılıyor',
        });
      }
    }

    // (e) Aynı guardianId iki satırda — RPC'nin mükerrer-guardian_id kapısının
    // (20260814130000_g22_vasi_rpc.sql:175-185) istemci aynası. Yalnız DOLU guardianId'ler
    // karşılaştırılır (create modunda guardianId'siz satırlar birbirine
    // "aynı" SAYILMAZ — normalizePhone'daki kalıptan FARKLI, burada boş
    // değer gruplama dışı bırakılır).
    const idRows = new Map<string, number[]>();
    values.guardians.forEach((g, index) => {
      if (!g.guardianId) return;
      const list = idRows.get(g.guardianId) ?? [];
      list.push(index);
      idRows.set(g.guardianId, list);
    });
    for (const indexes of idRows.values()) {
      if (indexes.length < 2) continue;
      for (const index of indexes) {
        ctx.addIssue({
          code: 'custom',
          path: ['guardians', index, 'guardianId'],
          message: 'Aynı veli birden fazla satırda seçilemez',
        });
      }
    }
  });

export type GuardianItemInput = z.infer<typeof guardianItemSchema>;
export type ChildFormInput = z.infer<typeof childFormSchema>;

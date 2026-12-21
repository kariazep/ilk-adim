import { z } from 'zod';
import { emailSchema } from './auth';
import { isValidCalendarDate } from './date-utils';
import { normalizePhone } from './children-sabitler';

// packages/shared/src/children-import.ts — G64 Dalga B. Excel içe aktarma satır
// şeması (spec §2). zod MESAJLARI KOD'dur ('adKisa' …): UI metni features/children/
// messages.ts CHILDREN_METIN.iceAktar.hatalar[kod] — parite testi
// tests/features/children/ice-aktar-metin-paritesi.test.ts. Sunucu aynası
// 20260917100000_g64_import_children.sql (a) bloğu; buradaki kurallar onun
// istemci ön-kontrolüdür (UX), güvenlik değil — sunucu her kuralı yeniden koşar.

// G68 Dalga F1 — IMPORT_* sabitleri/tipleri artık `./children-import-sabitler`te
// (o modül HİÇBİR ŞEY ithal etmez — yaprak kuralı, bkz. children-sabitler.ts
// dosya başı yorumu). Burada AYNI adlarla yeniden dışa açılır (dış API
// DEĞİŞMEZ) + dosya içi kullanım için ayrıca import edilir.
export {
  IMPORT_SATIR_TAVAN,
  IMPORT_DOSYA_TAVAN_BYTE,
  IMPORT_DOSYA_SATIR_TAVAN,
  IMPORT_ALANLAR,
  IMPORT_GENDERS,
  IMPORT_RELATIONS,
  ICE_AKTAR_HATA_KODLARI,
} from './children-import-sabitler';
export type {
  ImportAlan,
  ImportGender,
  ImportRelation,
  IceAktarHataKodu,
  ImportSatirDurumu,
  ImportSatirKodu,
} from './children-import-sabitler';
import { IMPORT_GENDERS, IMPORT_RELATIONS } from './children-import-sabitler';
import type { ImportGender, ImportRelation, ImportSatirDurumu, ImportSatirKodu } from './children-import-sabitler';

// birthDateSchema (@shared/children) İLE AYNI iki-refine kalıbı: biçim zaten
// geçersizse ikinci kez hata eklenmez (asıl hata ilk refine'dan gelir).
function gelecekteMi(v: string): boolean {
  const [y, m, d] = v.split('-').map(Number);
  const t = new Date(y, m - 1, d);
  const bugun = new Date();
  bugun.setHours(0, 0, 0, 0);
  return t.getTime() > bugun.getTime();
}

export const importGuardianSchema = z.object({
  fullName: z.string().trim().min(3, 'veliAdKisa'),
  phone: z.string().trim().refine((v) => normalizePhone(v).length >= 10, 'veliTelefon'),
  // Biçim hatası KOD'dur ('veliEposta') — emailSchema'nın kendi Türkçe mesajı
  // burada SIZDIRILMAZ (dosya başı yorumu: zod mesajları KOD). Doğrulama
  // MANTIĞI emailSchema.safeParse ile YENİDEN KULLANILIR (regex kopyalanmaz).
  email: z
    .string()
    .trim()
    .refine((v) => v === '' || emailSchema.safeParse(v).success, 'veliEposta')
    .optional(),
  // 'vasi' AYRI kod alır ('veliVasi' — vasi mahkeme kararıyla çocuk formundan
  // eklenir, toplu içe aktarmadan eklenemez); listede olmayan başka her değer
  // 'veliYakinlik'. z.enum tek sabit mesaj döndürdüğünden (iki ayrı kod
  // gerektiğinden) burada elle superRefine kullanılır; parse başarılıysa
  // değer IMPORT_RELATIONS'ın bir üyesidir — transform bunu tipe yansıtır.
  relation: z
    .string()
    .superRefine((v, ctx) => {
      if (v === 'vasi') {
        ctx.addIssue({ code: 'custom', message: 'veliVasi' });
        return;
      }
      if (!(IMPORT_RELATIONS as readonly string[]).includes(v)) {
        ctx.addIssue({ code: 'custom', message: 'veliYakinlik' });
      }
    })
    .transform((v) => v as ImportRelation),
  isLegalRepresentative: z.boolean(),
});
export type ImportGuardianInput = z.infer<typeof importGuardianSchema>;

export const importRowSchema = z
  .object({
    index: z.number().int().positive(),
    firstName: z.string().trim().min(2, 'adKisa'),
    lastName: z.string().trim().min(2, 'soyadKisa'),
    birthDate: z
      .string()
      .refine(isValidCalendarDate, 'dogumTarihiGecersiz')
      .refine((v) => !isValidCalendarDate(v) || !gelecekteMi(v), 'dogumTarihiGelecek'),
    gender: z.enum(IMPORT_GENDERS, 'cinsiyetTanimsiz').optional(),
    classRef: z.string().trim().max(120, 'sinifUzun').optional(),
    guardians: z.array(importGuardianSchema).min(1).max(2),
    primaryGuardian: z.union([z.literal(1), z.literal(2)], 'birincilGecersiz'),
    // G88-A (K1) — servis güzergâhı/aidat planı ADI (Excel sütunu). Ad çözümü
    // org içinde RPC'de yapılır (dry_run'da 'gecersiz_servis'/
    // 'gecersiz_aidat_plani' satır hatası döner — sunucu kodu, zod issue
    // DEĞİL); burada yalnız KOD-DIŞI biçim sınırı (80 karakter, varsayılan
    // zod mesajı — kod sözlüğü genişletmesi Dalga B'ye ait, adım (0)).
    servis: z.string().trim().max(80).optional(),
    aidatPlani: z.string().trim().max(80).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.primaryGuardian === 2 && v.guardians.length < 2) {
      ctx.addIssue({ code: 'custom', path: ['primaryGuardian'], message: 'birincil2VeliYok' });
    }
    if (!v.guardians.some((g) => g.isLegalRepresentative)) {
      ctx.addIssue({ code: 'custom', path: ['guardians'], message: 'yasalTemsilciYok' });
    }
    if (
      v.guardians.length === 2 &&
      normalizePhone(v.guardians[0].phone) === normalizePhone(v.guardians[1].phone)
    ) {
      ctx.addIssue({ code: 'custom', path: ['guardians', 1, 'phone'], message: 'veli2AyniTelefon' });
    }
  });
export type ImportRowInput = z.infer<typeof importRowSchema>;

// Excel'in sahte 1900 artık yılı yüzünden fiili epoch 1899-12-30'dur (Excel/
// Lotus uyumluluğu — sektör standardı seri-tarih düzeltmesi).
const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);
function ikiHane(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * `'gg.aa.yyyy'` / `'yyyy-aa-gg'` metni, Excel tarih hücresi (`Date`) ya da
 * Excel seri sayısı → `'YYYY-MM-DD'`. Geçersiz/tanınmayan/boş girdi → `null`
 * (dosya düzeyinde hangi hata koduna dönüşeceğine çağıran karar verir).
 */
export function normalizeImportDate(raw: string | number | Date | null | undefined): string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  let y: number;
  let m: number;
  let d: number;
  if (raw instanceof Date) {
    y = raw.getFullYear();
    m = raw.getMonth() + 1;
    d = raw.getDate();
  } else if (typeof raw === 'number') {
    const t = new Date(EXCEL_EPOCH_MS + Math.round(raw) * 86_400_000);
    y = t.getUTCFullYear();
    m = t.getUTCMonth() + 1;
    d = t.getUTCDate();
  } else {
    const s = raw.trim();
    const tr = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(s);
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (tr) {
      d = Number(tr[1]);
      m = Number(tr[2]);
      y = Number(tr[3]);
    } else if (iso) {
      y = Number(iso[1]);
      m = Number(iso[2]);
      d = Number(iso[3]);
    } else {
      return null;
    }
  }
  const out = `${y}-${ikiHane(m)}-${ikiHane(d)}`;
  return isValidCalendarDate(out) ? out : null;
}

/**
 * Aynı ad + soyad + doğum tarihi (Türkçe harf duyarsız) iki ya da daha fazla
 * satırda görülüyorsa, o satırların TAMAMININ dizi indekslerini döner (K2'nin
 * dosya-içi ikinci savunması — sunucu aynı kontrolü parse edilmiş tarihle
 * yeniden koşar).
 */
export function dosyaIciMukerrerIndeksleri(
  rows: { firstName: string; lastName: string; birthDate: string }[],
): Set<number> {
  const gruplar = new Map<string, number[]>();
  rows.forEach((row, index) => {
    const anahtar = `${row.firstName.trim().toLocaleLowerCase('tr')}|${row.lastName
      .trim()
      .toLocaleLowerCase('tr')}|${row.birthDate}`;
    const liste = gruplar.get(anahtar) ?? [];
    liste.push(index);
    gruplar.set(anahtar, liste);
  });
  const sonuc = new Set<number>();
  for (const liste of gruplar.values()) {
    if (liste.length < 2) continue;
    for (const index of liste) sonuc.add(index);
  }
  return sonuc;
}

// Sunucu RPC'sine giden satır şekli — spec §3 "rows[i]" ile BİREBİR.
export interface ImportRpcGuardian {
  full_name: string;
  phone: string;
  email: string | null;
  relation: ImportRelation;
  is_primary: boolean;
  is_legal_representative: boolean;
}
export interface ImportRpcRow {
  index: number;
  child: {
    first_name: string;
    last_name: string;
    birth_date: string;
    gender: ImportGender | null;
    class_ref: string | null;
    // G88-A (K1/K2) — OPSİYONEL (guncellenecek?: emsali): eski çağıranlar/
    // testler (features/children/import/use-ice-aktar.test.tsx, tests/
    // routes/children-import.test.tsx) `OnizlemeSatiri` fikstürünü elle kurar
    // ve bu iki alanı bilmez; zorunlu yapılırsa o KAPSAM DIŞI dosyalarda
    // tsc kırılır.
    servis_ref?: string | null;
    aidat_plani_ref?: string | null;
  };
  guardians: ImportRpcGuardian[];
}

/** `ImportRowInput` (camelCase, UI şekli) → `ImportRpcRow` (snake_case, RPC şekli). */
export function importRowToRpc(row: ImportRowInput): ImportRpcRow {
  return {
    index: row.index,
    child: {
      first_name: row.firstName,
      last_name: row.lastName,
      birth_date: row.birthDate,
      gender: row.gender ?? null,
      class_ref: row.classRef?.trim() || null,
      // G88-A (K1) — class_ref İLE AYNI kalıp: boş dize → null. İki anahtar
      // HER ZAMAN üretilir (undefined DEĞİL) — sunucu ad çözümünü kendisi yapar.
      servis_ref: row.servis?.trim() || null,
      aidat_plani_ref: row.aidatPlani?.trim() || null,
    },
    guardians: row.guardians.map((guardian, i) => ({
      full_name: guardian.fullName,
      phone: guardian.phone,
      email: guardian.email ? guardian.email : null,
      relation: guardian.relation,
      is_primary: row.primaryGuardian === i + 1,
      is_legal_representative: guardian.isLegalRepresentative,
    })),
  };
}

export interface ImportDenemeSatiri {
  index: number;
  durum: ImportSatirDurumu;
  kod?: ImportSatirKodu;
  class_id?: string;
  uyari?: 'veli_adi_farkli';
  mevcut_veli_adi?: string;
}
export interface ImportDenemeSonucu {
  dry_run: true;
  yeni: number;
  // G85-A (K1, T1) — yalnız p.guncelle=true iken sunucu bu sayacı doldurur;
  // OPSİYONEL (eski çağıranlar/testler bu alanı hiç bilmez, `?? 0` ile okunur).
  guncellenecek?: number;
  atlanan: number;
  hatali: number;
  kota: { limit: number | null; aktif: number; kalan: number | null };
  cok_kampuslu: boolean;
  satirlar: ImportDenemeSatiri[];
  // G88-A (K3) — yalnız p.rows'ta aidatPlani eşleşen YENİ satır varsa sunucu
  // bu iki alanı doldurur; OPSİYONEL (eski çağıranlar/testler bu alanları hiç
  // bilmez — guncellenecek İLE AYNI gerekçe). aidat_fatura: plan eşleşen yeni
  // satır sayısı. aidat_ozellik_kapali: fatura özelliği (`fees`) kapalıysa
  // true — yazmada aidat sütunu satır hatası VERMEDEN yok sayılır (K3).
  aidat_fatura?: number;
  aidat_ozellik_kapali?: boolean;
}
export interface ImportYazmaSonucu {
  dry_run: false;
  eklenen: number;
  // G85-A (K1, T1) — ImportDenemeSonucu.guncellenecek İLE AYNI gerekçe.
  guncellenen?: number;
  atlanan: number;
  // G88-A (K3/K4) — servis/aidat ataması yalnız YENİ çocuklarda uygulanır;
  // OPSİYONEL (guncellenecek İLE AYNI gerekçe — eski çağıranlar/testler bu
  // alanları hiç bilmez). fatura_uretilen: generate_invoices'in ürettiği
  // fatura sayısı. servis_atanan: children.service_route_id yazılan çocuk
  // sayısı.
  fatura_uretilen?: number;
  servis_atanan?: number;
}

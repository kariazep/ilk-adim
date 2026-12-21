import { z } from 'zod';
import { emailSchema } from './auth';
import { normalizePhone } from './children-sabitler';
import { STAFF_MEMBER_ROLE_SLUGS, STAFF_MEMBER_ROLES, SHIFT_VALUE_SLUGS, SHIFT_VALUES } from './staff-members';
import type { StaffMemberRole, ShiftValue } from './staff-members';

// packages/shared/src/staff-import.ts — G85 Dalga B (G85-B görev kartı,
// Arayüzler bölümü). Personel Excel/CSV içe aktarma satır şeması. zod
// MESAJLARI KOD'dur ('adBos' …): UI metni features/staff-members/
// messages.ts STAFF_MEMBERS_METIN.iceAktar.hatalar[kod] (Sonnet-B — AYRI
// koşuda eklenir). Sunucu aynası 20260923220000_g85_import_staff.sql
// (satır çözümü (a)-(e) blokları) — buradaki kurallar onun istemci
// ön-kontrolüdür (UX), güvenlik değil; sunucu her kuralı yeniden koşar
// (children-import.ts başlık yorumuyla AYNI ilke). Saf modül: yalnız
// `@shared/staff-members`ten okur, başka bağımlılık YOK.

export const STAFF_IMPORT_ALANLAR = ['adSoyad', 'rol', 'telefon', 'eposta', 'vardiya'] as const;
export type StaffImportAlan = (typeof STAFF_IMPORT_ALANLAR)[number];

export const STAFF_IMPORT_SATIR_TAVAN = 500;

export type StaffImportHataKodu =
  | 'adBos'
  | 'adUzun'
  | 'rolTanimsiz'
  | 'vardiyaTanimsiz'
  | 'telefonGecersiz'
  | 'epostaGecersiz';

// Girdide Türkçe etiket ('Öğretmen') ya da slug ('ogretmen') kabul edilir —
// karşılaştırma tr locale'de küçük harfe çevrilerek yapılır (case-insensitive).
// Eşleşmezse null (superRefine bunu 'rolTanimsiz' issue'suna çevirir).
function rolCoz(raw: string): StaffMemberRole | null {
  const v = raw.trim().toLocaleLowerCase('tr');
  if ((STAFF_MEMBER_ROLE_SLUGS as readonly string[]).includes(v)) return v as StaffMemberRole;
  const etiketli = STAFF_MEMBER_ROLES.find((r) => r.etiket.toLocaleLowerCase('tr') === v);
  return etiketli ? etiketli.slug : null;
}

// Boş/eksik → 'sabah' (sunucuyla AYNI varsayılan, import_staff (c) bloğu).
// Aksi hâlde slug/etiket eşlemesi — rolCoz İLE AYNI desen.
function vardiyaCoz(raw: string): ShiftValue | null {
  const v = raw.trim().toLocaleLowerCase('tr');
  if (v === '') return 'sabah';
  if ((SHIFT_VALUE_SLUGS as readonly string[]).includes(v)) return v as ShiftValue;
  const etiketli = SHIFT_VALUES.find((s) => s.etiket.toLocaleLowerCase('tr') === v);
  return etiketli ? etiketli.slug : null;
}

export const staffImportRowSchema = z.object({
  adSoyad: z.string().trim().min(1, 'adBos').max(120, 'adUzun'),
  rol: z
    .string()
    .superRefine((v, ctx) => {
      if (rolCoz(v) === null) {
        ctx.addIssue({ code: 'custom', message: 'rolTanimsiz' });
      }
    })
    .transform((v) => rolCoz(v) as StaffMemberRole),
  // normalizePhone yalnız rakam bırakır (@shared/children-sabitler) — sunucunun
  // save_staff_member regex'i (`^\+?[0-9 ]{10,17}$`) yalnız-rakam dizeyi KABUL EDER.
  telefon: z
    .string()
    .transform((v) => normalizePhone(v))
    .refine((v) => v === '' || (v.length >= 10 && v.length <= 17), 'telefonGecersiz'),
  // Biçim hatası KOD'dur ('epostaGecersiz') — emailSchema'nın kendi Türkçe
  // mesajı burada SIZDIRILMAZ (dosya başı yorumu: zod mesajları KOD).
  // Doğrulama MANTIĞI emailSchema.safeParse ile YENİDEN KULLANILIR
  // (children-import.ts importGuardianSchema.email İLE AYNI desen).
  eposta: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => v === '' || emailSchema.safeParse(v).success, 'epostaGecersiz'),
  vardiya: z
    .string()
    .superRefine((v, ctx) => {
      if (vardiyaCoz(v) === null) {
        ctx.addIssue({ code: 'custom', message: 'vardiyaTanimsiz' });
      }
    })
    .transform((v) => vardiyaCoz(v) as ShiftValue),
});
export type StaffImportRowInput = z.infer<typeof staffImportRowSchema>;

// Sunucu RPC'sine giden satır şekli — 20260923220000_g85_import_staff.sql
// "SQL SÖZLEŞMESİ"ndeki rows[i] ile BİREBİR.
export interface StaffImportRpcRow {
  ad: string;
  rol: StaffMemberRole;
  telefon?: string;
  eposta?: string;
  vardiya: ShiftValue;
}

/** `StaffImportRowInput` → `StaffImportRpcRow`; boş telefon/eposta alanı HİÇ eklenmez. */
export function staffImportRowToRpc(row: StaffImportRowInput): StaffImportRpcRow {
  const rpc: StaffImportRpcRow = { ad: row.adSoyad, rol: row.rol, vardiya: row.vardiya };
  if (row.telefon !== '') rpc.telefon = row.telefon;
  if (row.eposta !== '') rpc.eposta = row.eposta;
  return rpc;
}

/**
 * Aynı ad + (aynı telefon YA DA aynı e-posta) iki ya da daha fazla satırda
 * görülüyorsa, o satırların TAMAMININ dizi indekslerini döner — sunucunun
 * kapı 6'sının (dosya-içi mükerrer) istemci ön-kontrolü. Kaynak deseni:
 * `@shared/children-import:dosyaIciMukerrerIndeksleri` (Map ile gruplama);
 * burada OR koşulu yüzünden İKİ AYRI harita (telefon/eposta) kullanılır.
 */
export function dosyaIciMukerrerIndeksleri(
  rows: { adSoyad: string; telefon: string; eposta: string }[],
): Set<number> {
  const adNorm = (s: string) => s.trim().toLocaleLowerCase('tr');
  const telefonGruplari = new Map<string, number[]>();
  const epostaGruplari = new Map<string, number[]>();
  rows.forEach((row, index) => {
    const ad = adNorm(row.adSoyad);
    if (row.telefon !== '') {
      const anahtar = `${ad}|${row.telefon}`;
      const liste = telefonGruplari.get(anahtar) ?? [];
      liste.push(index);
      telefonGruplari.set(anahtar, liste);
    }
    if (row.eposta !== '') {
      // E-posta ASCII-tabanlıdır — Türkçe locale (toLocaleLowerCase('tr'))
      // 'I' harfini 'ı' (noktasız) yapar, e-posta karşılaştırmasını BOZAR
      // (Türkçe locale tuzağı); eposta alanı BURADA plain toLowerCase() ile
      // normalize edilir (zod şemasının .toLowerCase() adımı İLE AYNI).
      const anahtar = `${ad}|${row.eposta.toLowerCase()}`;
      const liste = epostaGruplari.get(anahtar) ?? [];
      liste.push(index);
      epostaGruplari.set(anahtar, liste);
    }
  });
  const sonuc = new Set<number>();
  for (const liste of [...telefonGruplari.values(), ...epostaGruplari.values()]) {
    if (liste.length < 2) continue;
    for (const index of liste) sonuc.add(index);
  }
  return sonuc;
}

export type StaffImportSatirDurumu = 'yeni' | 'zaten_kayitli' | 'hata';
export type StaffImportSatirKodu =
  | 'ad_bos'
  | 'gecersiz_rol'
  | 'gecersiz_vardiya'
  | 'gecersiz_telefon'
  | 'gecersiz_eposta';

export interface StaffImportDenemeSatiri {
  satir: number;
  durum: StaffImportSatirDurumu;
  kod?: StaffImportSatirKodu;
  uyari?: string;
}
export interface StaffImportDenemeSonucu {
  dry_run: true;
  yeni: number;
  atlanan: number;
  hatali: number;
  kota: { kalan: number | null };
  satirlar: StaffImportDenemeSatiri[];
}
export interface StaffImportYazmaSonucu {
  dry_run: false;
  eklenen: number;
  atlanan: number;
}

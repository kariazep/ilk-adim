import { format, subDays } from 'date-fns';
import type { Mood, MealKey, MealLevel, SaveDailyReportsInput } from '@shared/reports';
// G65 Dalga B (T6) — tek kaynak: `REPORT_PHOTO_MAX_BYTES` artık @shared/
// children'daki `CHILD_PHOTO_MAX_BYTES`ten türer (features/children/api.ts
// AYNI kaynağı re-export eder).
import { CHILD_PHOTO_MAX_BYTES } from '@shared/children';
import { supabase } from '../../lib/supabase';

// features/reports/api.ts — günlük rapor yazma sayfasının (Görev 6, `/reports/new`),
// görüntüleme ekranının (Görev 7, `/reports/:childId/:date`) ve çocuk detayındaki
// "Günlük Raporlar" sekmesinin (Görev 8) supabase katmanı. İskelet: Aşama 9
// features/attendance/api.ts AYNEN — yazma tek yoldan gider: SECURITY INVOKER
// `save_daily_reports(p jsonb)` RPC'si (supabase/migrations/
// 20260731100000_daily_reports.sql, Görev 2) — RLS erişim kontrolü olarak
// devrede, iş kuralı (doğrulama + upsert + yayın kuralı) RPC'nin içinde. Okuma
// (fetchReportSheet/fetchChildReport/fetchChildReportList) doğrudan PostgREST —
// RLS zaten teacher'ı kendi sınıfına, guardian'ı kendi çocuğuna daraltıyor
// (A7/A8/A9 kalıbı) — taslak (published_at is null) veliye GÖRÜNMEZ (RLS,
// Görev 3'te canlı kanıtlandı, burada AYRICA süzülmez).

export const reportKeys = {
  sheet: (orgId: string, classId: string, date: string) =>
    ['org', orgId, 'reports', 'sheet', classId, date] as const,
  childReport: (orgId: string, childId: string, date: string) =>
    ['org', orgId, 'reports', 'child', childId, date] as const,
  childList: (orgId: string, childId: string) =>
    ['org', orgId, 'reports', 'child-list', childId] as const,
};

export interface ReportSheetRow {
  childId: string;
  firstName: string;
  lastName: string;
  mood: Mood | null;
  meals: Partial<Record<MealKey, MealLevel>>;
  napStart: string | null; // "HH:MM" | null
  napEnd: string | null; // "HH:MM" | null
  toiletCount: number | null;
  toiletNotes: string | null;
  activities: string | null;
  teacherNote: string | null;
  photoUrls: string[];
  publishedAt: string | null;
  hasReport: boolean; // satır DB'de var mı
}

interface ReportSheetChildRow {
  id: string;
  first_name: string;
  last_name: string;
}

interface DailyReportQueryRow {
  child_id: string;
  mood: Mood | null;
  meals: Partial<Record<MealKey, MealLevel>>;
  nap_start: string | null;
  nap_end: string | null;
  toilet: { count?: number | null; notes?: string | null } | null;
  activities: string | null;
  teacher_note: string | null;
  photo_urls: string[];
  published_at: string | null;
}

// daily_reports.nap_start/nap_end Postgres `time` kolonu — PostgREST bunu
// "HH:MM:SS" (bazen kesirli saniyeyle "HH:MM:SS.ffffff") metin olarak döner.
// ReportSheetRow/ChildReportDetail sözleşmesi "HH:MM" (task-5-brief context
// notu) — ilk 5 karaktere kırpmak biçimi normalize eder; null zaten null kalır.
function normalizeTime(value: string | null): string | null {
  return value === null ? null : value.slice(0, 5);
}

const DAILY_REPORT_SELECT =
  'child_id,mood,meals,nap_start,nap_end,toilet,activities,teacher_note,photo_urls,published_at';

function toReportSheetRow(child: ReportSheetChildRow, record: DailyReportQueryRow | undefined): ReportSheetRow {
  if (!record) {
    return {
      childId: child.id,
      firstName: child.first_name,
      lastName: child.last_name,
      mood: null,
      meals: {},
      napStart: null,
      napEnd: null,
      toiletCount: null,
      toiletNotes: null,
      activities: null,
      teacherNote: null,
      photoUrls: [],
      publishedAt: null,
      hasReport: false,
    };
  }
  return {
    childId: child.id,
    firstName: child.first_name,
    lastName: child.last_name,
    mood: record.mood,
    meals: record.meals ?? {},
    napStart: normalizeTime(record.nap_start),
    napEnd: normalizeTime(record.nap_end),
    toiletCount: record.toilet?.count ?? null,
    toiletNotes: record.toilet?.notes ?? null,
    activities: record.activities,
    teacherNote: record.teacher_note,
    photoUrls: record.photo_urls ?? [],
    publishedAt: record.published_at,
    hasReport: true,
  };
}

// attendance/api.ts'teki fetchDailySheet İLE AYNI iki-sorgu + istemci-birleşim
// kalıbı — TEK farkı: `daily_reports` tablosunda (attendance'ın aksine)
// doğrudan bir `class_id` kolonu YOK (yalnız organization_id/child_id/date),
// bu yüzden ikinci sorgu sınıfı `child_id in (ilk sorgudan gelen id'ler)`
// üzerinden daraltır. Sınıfta hiç çocuk yoksa ikinci sorgu TAMAMEN atlanır
// (fetchGuardianNames'teki "boş id listesiyle sorgu atma" optimizasyonunun
// AYNISI — sonuç zaten [] olacağından gereksiz bir istek).
export async function fetchReportSheet(orgId: string, classId: string, date: string): Promise<ReportSheetRow[]> {
  const { data: children, error: childrenError } = await supabase
    .from('children')
    .select('id,first_name,last_name')
    .eq('organization_id', orgId)
    .eq('class_id', classId)
    .is('deleted_at', null)
    .in('status', ['active', 'on_leave'])
    .order('first_name');
  if (childrenError) throw new Error(childrenError.message);

  const childRows = children as ReportSheetChildRow[];
  if (childRows.length === 0) return [];

  const childIds = childRows.map((child) => child.id);

  const { data: reports, error: reportsError } = await supabase
    .from('daily_reports')
    .select(DAILY_REPORT_SELECT)
    .eq('organization_id', orgId)
    .eq('date', date)
    .in('child_id', childIds);
  if (reportsError) throw new Error(reportsError.message);

  const byChild = new Map(
    (reports as DailyReportQueryRow[]).map((row) => [row.child_id, row] as const),
  );

  return childRows.map((child) => toReportSheetRow(child, byChild.get(child.id)));
}

// save_daily_reports RPC'si — Global Kısıtlar AYNEN: jsonb anahtarları
// snake_case'e çevrilir (`organization_id`/`class_id`/`date`/`entries[].
// child_id`/`nap_start`/`nap_end`/`toilet{count,notes}`/`teacher_note`/
// `photo_urls`/`publish`). meals/toilet İÇ anahtarları zaten SQL'in beklediği
// biçimde (breakfast/lunch/snack, count/notes) — obje olarak AYNEN geçer,
// ekstra dönüşüm GEREKMEZ. Dönüş (SQL: `returns integer`) supabase-js'te
// SKALER değer olarak gelir — `data as number` (save_attendance ile AYNI).
export async function saveDailyReports(input: SaveDailyReportsInput): Promise<number> {
  const { data, error } = await supabase.rpc('save_daily_reports', {
    p: {
      organization_id: input.organizationId,
      class_id: input.classId,
      date: input.date,
      entries: input.entries.map((entry) => ({
        child_id: entry.childId,
        mood: entry.mood,
        meals: entry.meals,
        nap_start: entry.napStart,
        nap_end: entry.napEnd,
        toilet: { count: entry.toiletCount, notes: entry.toiletNotes },
        activities: entry.activities,
        teacher_note: entry.teacherNote,
        photo_urls: entry.photoUrls,
        publish: entry.publish,
      })),
    },
  });
  if (error) throw new Error(error.message);
  return data as number;
}

export interface ChildReportDetail extends Omit<ReportSheetRow, 'hasReport'> {
  date: string;
}

interface ChildReportQueryRow extends Omit<DailyReportQueryRow, 'child_id'> {
  children: { first_name: string; last_name: string } | null;
}

// daily_reports.child_id → children(id) İLERİ yönlü FK — attendance/api.ts'teki
// fetchPickupGuardians'ın child_guardians.guardian_id → guardians(full_name)
// embed'iyle AYNI yön/kardinalite (many→one), A8'de canlı doğrulanan kalıp.
// children.class_id → classes(id)'nin embed'i GÜVENİLİR olduğu gibi (children/
// api.ts notu) BU yön de güvenilir — attendance/api.ts'teki children→attendance
// (TERS yönlü, embed garantisi OLMAYAN) durumdan FARKLI. Bu yüzden tek sorguda
// çocuk adı da gömülür — fetchReportSheet'teki iki-sorgu kalıbı BURADA
// gerekmez (rapor yoksa zaten null dönülüyor, isim İHTİYACI o durumda YOK).
const CHILD_REPORT_SELECT = `${DAILY_REPORT_SELECT.replace('child_id,', '')},children(first_name,last_name)`;

// Rapor yoksa (PGRST116 — "0 satır") HATA DEĞİL, null döner: `.maybeSingle()`
// bu durumda `{ data: null, error: null }` verir (0 satır İLE >1 satır
// arasındaki farkı `.single()`'ın aksine hataya çevirmez) — (child_id,date)
// UNIQUE kısıtı zaten >1 satırı SQL seviyesinde imkansız kılıyor.
export async function fetchChildReport(orgId: string, childId: string, date: string): Promise<ChildReportDetail | null> {
  const { data, error } = await supabase
    .from('daily_reports')
    .select(CHILD_REPORT_SELECT)
    .eq('organization_id', orgId)
    .eq('child_id', childId)
    .eq('date', date)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;

  // `unknown` köprüsü — children/api.ts'teki AYNI gerekçe (Database generic'i
  // olmadan kurulu istemci, to-one gömmeyi dizi sanar; gerçek PostgREST yanıtı
  // tekil nesne döner).
  const row = data as unknown as ChildReportQueryRow;
  return {
    childId,
    // children FK NOT NULL (daily_reports.child_id references children(id),
    // hard-delete yok) — normalde her zaman dolu gelir; yine de savunmacı
    // boş-string düşüşü (children/api.ts'teki toGuardianDetail'in null-süzme
    // ihtiyatının AYNISI, burada TEKİL satır olduğundan süzmek yerine düşüş).
    firstName: row.children?.first_name ?? '',
    lastName: row.children?.last_name ?? '',
    mood: row.mood,
    meals: row.meals ?? {},
    napStart: normalizeTime(row.nap_start),
    napEnd: normalizeTime(row.nap_end),
    toiletCount: row.toilet?.count ?? null,
    toiletNotes: row.toilet?.notes ?? null,
    activities: row.activities,
    teacherNote: row.teacher_note,
    photoUrls: row.photo_urls ?? [],
    publishedAt: row.published_at,
    date,
  };
}

export interface ChildReportListItem {
  date: string;
  mood: Mood | null;
  publishedAt: string | null;
}

interface ChildReportListQueryRow {
  date: string;
  mood: Mood | null;
  published_at: string | null;
}

const DEFAULT_REPORT_LIST_DAYS = 30;

// attendance/api.ts'teki fetchChildHistory İLE AYNI "son N gün" kalıbı — yerel
// bugünden geriye `date >=` alt sınırı, `order date desc`. Bu bir KAYIT LİMİTİ
// DEĞİL bir GÜN PENCERESİDİR (task-5-brief context notu) — "Son 30 günde
// günlük rapor yok" boş metniyle TUTARLI olması için days parametresi kayıt
// SAYISINI değil GÜN sayısını sınırlar.
export async function fetchChildReportList(
  orgId: string,
  childId: string,
  days: number = DEFAULT_REPORT_LIST_DAYS,
): Promise<ChildReportListItem[]> {
  const cutoff = format(subDays(new Date(), days), 'yyyy-MM-dd');

  const { data, error } = await supabase
    .from('daily_reports')
    .select('date,mood,published_at')
    .eq('organization_id', orgId)
    .eq('child_id', childId)
    .gte('date', cutoff)
    .order('date', { ascending: false });
  if (error) throw new Error(error.message);

  return (data as ChildReportListQueryRow[]).map((row) => ({
    date: row.date,
    mood: row.mood,
    publishedAt: row.published_at,
  }));
}

// G65 Dalga B (T6) — değer artık @shared/children tek kaynağından gelir
// (eskiden burada AYRI bir sabitti); ayrı bir EXPORT ADINDA tutulur çünkü
// report-photos child-photos'tan FARKLI bir bucket (çoklu fotoğraf, tekil-
// dosya-üzerine-yazma YOK) — yalnız DEĞER paylaşılır, ad DEĞİŞMEZ.
export const REPORT_PHOTO_MAX_BYTES = CHILD_PHOTO_MAX_BYTES;
export const REPORT_PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

const REPORT_PHOTO_EXTENSIONS: Record<(typeof REPORT_PHOTO_TYPES)[number], string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

function isReportPhotoType(type: string): type is (typeof REPORT_PHOTO_TYPES)[number] {
  return (REPORT_PHOTO_TYPES as readonly string[]).includes(type);
}

// children/api.ts'teki uploadChildPhoto'dan FARKI: bir günlük rapora BİRDEN
// FAZLA fotoğraf eklenebilir (reportEntrySchema.photoUrls ≤3), bu yüzden yol
// sabit "foto.<ext>" DEĞİL, her yüklemede YENİ bir `crypto.randomUUID()`
// dosya adı alır (`upsert` GEREKMEZ — üzerine yazma senaryosu yok). Yol
// (`{org}/{child}/{uuid}.<ext>`) save_daily_reports SQL'inin `starts_with`
// önek doğrulamasıyla (Görev 2) BİREBİR uyumlu. child-photos'un aksine
// (yalnız manage-child EF'i çocuk tablosuna yazar) burada rapor fotoğrafı
// hiçbir DB kolonuna doğrudan YAZILMAZ — dönen path, çağıran tarafından
// (Görev 6 formu) reportEntrySchema.photoUrls dizisine eklenir, gerçek yazım
// saveDailyReports RPC'siyle olur.
export async function uploadReportPhoto(orgId: string, childId: string, file: File): Promise<string> {
  if (!isReportPhotoType(file.type)) throw new Error('gecersiz_tip');
  if (file.size > REPORT_PHOTO_MAX_BYTES) throw new Error('boyut_asimi');

  const extension = REPORT_PHOTO_EXTENSIONS[file.type];
  const path = `${orgId}/${childId}/${crypto.randomUUID()}.${extension}`;

  const { error } = await supabase.storage.from('report-photos').upload(path, file);
  if (error) throw new Error(error.message);

  return path;
}

// PRIVATE bucket — publicUrl YOK, gösterim createSignedUrl(3600) (§8.5).
// children/api.ts'teki getChildPhotoUrl İLE AYNI ihtiyat: hata durumunda
// THROW ETMEZ (null döner) — görüntüleme ekranı fotoğraf çözülemediğinde
// sessizce eksik-fotoğraf durumuna düşer, ekranı KIRMAZ.
export async function getReportPhotoUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from('report-photos').createSignedUrl(path, 3600);
  if (error || !data) return null;
  return data.signedUrl;
}

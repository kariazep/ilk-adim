import { format, subDays } from 'date-fns';
import type { AttendanceStatus, SaveAttendanceInput } from '@shared/attendance';
import { supabase } from '../../lib/supabase';

// features/attendance/api.ts — günlük yoklama sayfasının (Görev 5), çocuk
// seçim/detay panelinin (Görev 6) ve çocuk detayındaki "Devam" sekmesinin
// (Görev 7/8) supabase katmanı. Yazma tek yoldan gider: SECURITY INVOKER
// `save_attendance(p jsonb)` RPC'si (supabase/migrations/
// 20260730200000_attendance.sql, Görev 2) — RLS erişim kontrolü olarak
// devrede, iş kuralı (doğrulama + upsert) RPC'nin içinde. Okuma
// (fetchDailySheet/fetchPickupGuardians/fetchChildHistory/fetchGuardianNames)
// doğrudan PostgREST — RLS zaten teacher'ı kendi sınıfına, guardian'ı kendi
// çocuğuna daraltıyor (A7/A8 kalıbı).

export const attendanceKeys = {
  daily: (orgId: string, classId: string, date: string) =>
    ['org', orgId, 'attendance', 'daily', classId, date] as const,
  childHistory: (orgId: string, childId: string) =>
    ['org', orgId, 'attendance', 'child', childId] as const,
};

export interface DailySheetRow {
  childId: string;
  firstName: string;
  lastName: string;
  status: AttendanceStatus | null;
  checkInAt: string | null;
  checkOutAt: string | null;
  pickedUpBy: string | null;
  // G22 Faz 5 fix turu 1 (Opus incelemesi CRITICAL 1) — ÖNCEDEN select'te
  // YOKTU: bir satır "onaylı kişi"ye teslim edilmiş olarak kaydedilmişse
  // Detay paneli tekrar açıldığında Select "Seçilmedi"ye dönüyordu VE daha
  // kötüsü, o "boş" görünen durumdan yapılan HER yeniden-kayıt (Detay'ın
  // kendi Kaydet'i, satır durumu toggle'ı, "Tümünü Geldi İşaretle")
  // `picked_up_by_contact`ı SESSİZCE null'a ÇEKİYORDU (anahtar HER ZAMAN
  // gönderilir, RPC'nin "anahtar var → değeri yaz" davranışı — SÖZLEŞME
  // NOTU 1'in "boşsa anahtar gönderme" kapsamı DIŞINDA, bu iki alan zaten
  // HER ZAMAN gönderiliyordu). attendance.picked_up_by_contact artık
  // okunuyor; attendance-detail-sheet.tsx/attendance-row.tsx/routes/
  // attendance/index.tsx ÜÇÜ de bu alanı OKUYUP yeniden gönderir.
  pickedUpByContact: string | null;
  note: string | null;
}

interface DailySheetChildRow {
  id: string;
  first_name: string;
  last_name: string;
}

interface DailySheetAttendanceRow {
  child_id: string;
  status: AttendanceStatus;
  check_in_at: string | null;
  check_out_at: string | null;
  picked_up_by: string | null;
  picked_up_by_contact: string | null;
  note: string | null;
}

// children.class_id→classes(id) benzeri doğrudan bir FK children→attendance
// YÖNÜNDE YOK (attendance.child_id→children(id) TERS yönlü) — bir PostgREST
// embed (`children?select=...,attendance(...)`) burada garanti bir
// left-join VERMEZ (children/api.ts'teki DOĞRU yönlü embed'ten FARKLI durum,
// bkz. o dosyanın PostgREST gömme notu). Bu yüzden classes/staff'taki İKİ
// SORGU + istemci-birleşim kalıbı kullanılır: her aktif/izinli çocuk için
// (silinmiş/mezun/ayrılmış hariç) bir satır üretilir, o günün attendance
// kaydı varsa doldurulur, yoksa status:null ("işaretsiz") kalır.
export async function fetchDailySheet(orgId: string, classId: string, date: string): Promise<DailySheetRow[]> {
  const { data: children, error: childrenError } = await supabase
    .from('children')
    .select('id,first_name,last_name')
    .eq('organization_id', orgId)
    .eq('class_id', classId)
    .is('deleted_at', null)
    .in('status', ['active', 'on_leave'])
    .order('first_name');
  if (childrenError) throw new Error(childrenError.message);

  const { data: attendance, error: attendanceError } = await supabase
    .from('attendance')
    .select('child_id,status,check_in_at,check_out_at,picked_up_by,picked_up_by_contact,note')
    .eq('organization_id', orgId)
    .eq('class_id', classId)
    .eq('date', date);
  if (attendanceError) throw new Error(attendanceError.message);

  const byChild = new Map(
    (attendance as DailySheetAttendanceRow[]).map((row) => [row.child_id, row] as const),
  );

  return (children as DailySheetChildRow[]).map((child) => {
    const record = byChild.get(child.id);
    return {
      childId: child.id,
      firstName: child.first_name,
      lastName: child.last_name,
      status: record?.status ?? null,
      checkInAt: record?.check_in_at ?? null,
      checkOutAt: record?.check_out_at ?? null,
      pickedUpBy: record?.picked_up_by ?? null,
      pickedUpByContact: record?.picked_up_by_contact ?? null,
      note: record?.note ?? null,
    };
  });
}

// G22 Faz 2/4 — save_attendance RPC'sinin YENİ opsiyonel `picked_up_by_contact`
// anahtarı (child_contacts köprüsü, 20260814130000_g22_vasi_rpc.sql:
// "save_attendance" bölümü, entry-seviyeli, picked_up_by İLE KARŞILIKLI
// DIŞLAMALI). Paylaşılan `attendanceEntrySchema` (packages/shared/src/
// attendance.ts) bu alanı TAŞIMIYOR — bu görevin dosya hedefleri PAYLAŞILAN
// şemayı KAPSAMIYOR (task-4-brief §"Yapılacaklar" yalnız packages/shared/
// src/children.ts'i listeler; Faz 5'in UI zod-doğrulama işi ayrı). Bu yüzden
// istemci API katmanı `SaveAttendanceInput`'u LOKAL OLARAK genişletir —
// children/api.ts:UpsertChildPayload'ın ChildFormInput'u genişletmesiyle
// AYNI kalıp (extends/Omit&intersection). Alan OPSİYONEL kalır (tip
// düzeyinde) ama Faz 5 fix turu 1'den (Opus incelemesi CRITICAL 1) İTİBAREN
// TÜM üç üretim çağıranı (attendance-detail-sheet.tsx/attendance-row.tsx/
// routes/attendance/index.tsx) bu alanı AÇIKÇA gönderiyor — `row.
// pickedUpByContact`ı KORUYARAK yeniden yollamazlarsa RPC'nin "anahtar var
// → değeri yaz" davranışı mevcut bir contact seçimini SESSİZCE null'a
// çeker (bu tam olarak bulunan kırıktı). Opsiyonellik yalnız GEÇMİŞ/harici
// bir çağıranın (varsa) bu alanı hiç bilmeden derlenebilmesi içindir.
export type SaveAttendanceEntryInput = SaveAttendanceInput['entries'][number] & {
  pickedUpByContact?: string | null;
};

export interface SaveAttendanceInputWithContact extends Omit<SaveAttendanceInput, 'entries'> {
  entries: SaveAttendanceEntryInput[];
}

// save_attendance RPC'si — Global Kısıtlar AYNEN: jsonb anahtarları
// snake_case'e çevrilir (`organization_id`/`class_id`/`date`/`entries[].
// child_id`/`check_in_at`/`check_out_at`/`picked_up_by`/`note`). Dönüş
// (SQL: `returns integer`) supabase-js'te SKALER değer olarak gelir —
// `data as number`.
//
// `picked_up_by_contact` — SÖZLEŞME NOTU 1'in (task-4-brief) AYNI "boşsa
// anahtar gönderme" ilkesi: contact'sız çağrılarda entry payload'ı BİREBİR
// eski (anahtar HİÇ eklenmez) — transport/api.ts'teki `driverId` koşullu-spread kalıbı.
export async function saveAttendance(input: SaveAttendanceInputWithContact): Promise<number> {
  const { data, error } = await supabase.rpc('save_attendance', {
    p: {
      organization_id: input.organizationId,
      class_id: input.classId,
      date: input.date,
      entries: input.entries.map((entry) => ({
        child_id: entry.childId,
        status: entry.status,
        check_in_at: entry.checkInAt,
        check_out_at: entry.checkOutAt,
        picked_up_by: entry.pickedUpBy,
        ...(entry.pickedUpByContact === undefined ? {} : { picked_up_by_contact: entry.pickedUpByContact }),
        note: entry.note,
      })),
    },
  });
  if (error) throw new Error(error.message);
  return data as number;
}

export interface PickupGuardianOption {
  guardianId: string;
  fullName: string;
}

interface PickupGuardianQueryRow {
  guardian_id: string;
  guardians: { full_name: string } | null;
}

// child_guardians→guardians(full_name) FK-embed — children/api.ts'teki
// child_guardians(is_primary,guardians(full_name,phone)) embed'iyle AYNI
// yönde çalıştığı A8'de canlı kanıtlandı. can_pickup=true filtresi teslim
// alabilecek velilerle sınırlar (§Global Constraints).
export async function fetchPickupGuardians(orgId: string, childId: string): Promise<PickupGuardianOption[]> {
  const { data, error } = await supabase
    .from('child_guardians')
    .select('guardian_id,guardians(full_name)')
    .eq('organization_id', orgId)
    .eq('child_id', childId)
    .eq('can_pickup', true);
  if (error) throw new Error(error.message);

  // `unknown` köprüsü — children/api.ts'teki AYNI gerekçe (Database generic'i
  // olmadan kurulu istemci, to-one gömmeyi dizi sanar; gerçek PostgREST
  // yanıtı tekil nesne döner).
  const rows = data as unknown as PickupGuardianQueryRow[];
  // guardians FK NOT NULL olduğundan normalde olmamalı — yine de savunmacı:
  // null gelen satır süzülür (children/api.ts'teki toGuardianDetail kalıbı).
  return rows
    .filter((row): row is PickupGuardianQueryRow & { guardians: { full_name: string } } => row.guardians !== null)
    .map((row) => ({ guardianId: row.guardian_id, fullName: row.guardians.full_name }));
}

// G22 Faz 4 — child_contacts (acil-kişi/teslim-yetkisi kaydı) tarafından
// "kim teslim aldı" seçiminin İKİNCİ kaynağı (fetchPickupGuardians'ın veli
// tarafındaki AYNI rolü — Faz 5'in birleşik seçicisi iki grubu ayrı ayrı
// bu iki fonksiyondan besler, ATTENDANCE_METIN.detay.teslimGrubu
// başlıklarıyla: "Veliler" / "Onaylı Kişiler"). save_attendance RPC'nin
// contact guard'ıyla BİREBİR aynı üç koşul (status='approved' + can_pickup=
// true + AYNI çocuk) — RLS zaten org/rol daraltmasını uygular (child_
// contacts_teacher_select/staff_select/guardian_select kalıbı).
export interface PickupContactOption {
  contactId: string;
  name: string;
  relationship: string;
  phone: string;
}

interface PickupContactQueryRow {
  id: string;
  name: string;
  relationship: string;
  phone: string;
}

export async function fetchPickupContacts(orgId: string, childId: string): Promise<PickupContactOption[]> {
  const { data, error } = await supabase
    .from('child_contacts')
    .select('id,name,relationship,phone')
    .eq('organization_id', orgId)
    .eq('child_id', childId)
    .eq('status', 'approved')
    .eq('can_pickup', true);
  if (error) throw new Error(error.message);

  return (data as PickupContactQueryRow[]).map((row) => ({
    contactId: row.id,
    name: row.name,
    relationship: row.relationship,
    phone: row.phone,
  }));
}

export interface ChildAttendanceRow {
  date: string;
  status: AttendanceStatus;
  checkInAt: string | null;
  note: string | null;
}

interface ChildHistoryQueryRow {
  date: string;
  status: AttendanceStatus;
  check_in_at: string | null;
  note: string | null;
}

const DEFAULT_HISTORY_DAYS = 30;

// Son N gün (varsayılan 30) — yerel bugünden geriye `date >=` alt sınırı,
// `order date desc`. children/api.ts'teki childAge yorumundaki gerekçeyle
// AYNI: `new Date()` burada bir ISO string PARSE ETMİYOR (gerçek "şimdi"),
// bu yüzden saat dilimi kayması riski YOK — date-fns subDays/format yerel
// bileşenler üzerinden çalışır (children/messages.ts'teki formatTarih ile
// aynı yerel-takvim yaklaşımı).
export async function fetchChildHistory(
  orgId: string,
  childId: string,
  days: number = DEFAULT_HISTORY_DAYS,
): Promise<ChildAttendanceRow[]> {
  const cutoff = format(subDays(new Date(), days), 'yyyy-MM-dd');

  const { data, error } = await supabase
    .from('attendance')
    .select('date,status,check_in_at,note')
    .eq('organization_id', orgId)
    .eq('child_id', childId)
    .gte('date', cutoff)
    .order('date', { ascending: false });
  if (error) throw new Error(error.message);

  return (data as ChildHistoryQueryRow[]).map((row) => ({
    date: row.date,
    status: row.status,
    checkInAt: row.check_in_at,
    note: row.note,
  }));
}

// Toplu veli adı çözümü — kimlik listesini tek `.in('id', …)` sorgusuyla
// ada çevirir. Boş dizi PostgREST'e `.in('id', [])` olarak GİTMEZ — istek tamamen
// atlanır (test kanıtı: mockedFrom hiç çağrılmaz).
export async function fetchGuardianNames(orgId: string, ids: string[]): Promise<Record<string, string>> {
  const uniqueIds = Array.from(new Set(ids));
  if (uniqueIds.length === 0) return {};

  const { data, error } = await supabase
    .from('guardians')
    .select('id,full_name')
    .eq('organization_id', orgId)
    .in('id', uniqueIds);
  if (error) throw new Error(error.message);

  const result: Record<string, string> = {};
  for (const row of data as { id: string; full_name: string }[]) {
    result[row.id] = row.full_name;
  }
  return result;
}

// G22 Faz 5 fix turu 2 (bulgu 1) — fetchGuardianNames'in "onaylı kişi"
// (child_contacts) KARŞILIĞI. Görev 6/8'in geçmiş sayfası ÖNCEDEN yalnız
// `pickedUpBy` (veli) için toplu ad çözümü yapıyordu; `picked_up_by_contact`
// İLE kaydedilmiş teslimler (Faz 4'ün onaylı-kişi teslim seçeneği) '—' olarak
// GÖRÜNÜYORDU — devir tutanağı KİMİN aldığını EKSİK bildiriyordu. Aynı
// "boşsa sorgu atma" sözleşmesi (fetchGuardianNames İLE AYNI kalıp).
export async function fetchContactNames(orgId: string, ids: string[]): Promise<Record<string, string>> {
  const uniqueIds = Array.from(new Set(ids));
  if (uniqueIds.length === 0) return {};

  const { data, error } = await supabase
    .from('child_contacts')
    .select('id,name')
    .eq('organization_id', orgId)
    .in('id', uniqueIds);
  if (error) throw new Error(error.message);

  const result: Record<string, string> = {};
  for (const row of data as { id: string; name: string }[]) {
    result[row.id] = row.name;
  }
  return result;
}

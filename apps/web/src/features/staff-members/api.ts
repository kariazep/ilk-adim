import { supabase } from '../../lib/supabase';
import {
  STAFF_MEMBER_ROLE_SLUGS,
  WEEKDAY_KEYS,
  type StaffMemberRole,
  type ShiftValue,
  type WeeklyShifts,
  type WeekdayKey,
  type PersonelInput,
} from '@shared/staff-members';
// G85-B — import_staff RPC'sinin girdi/çıktı sözleşmesi (TİP-yalnız import,
// features/staff-members/import/ sihirbazının kullandığı AYNI şekil).
import type { StaffImportRpcRow, StaffImportDenemeSonucu, StaffImportYazmaSonucu } from '@shared/staff-import';

// features/staff-members/api.ts — Dalga 4 (operasyon) Görev 3: /staff
// (Personel & Vardiya, StaffSection klonu 4ff0a4c). G1'in `staff_members`
// tablosu (yalnız SELECT RLS, owner/admin org-geneli; öğretmen dalı Y5-3'te
// kalktı) + G2'nin
// `save_staff_member`/`archive_staff_member` SECURITY DEFINER RPC'leri
// (personel_rpc.sql) TÜKETİLİR — bu dosya YENİ bir
// yazma yolu AÇMAZ.
//
// DİZİN ADI: BU dosya personel kaydını (6 rol, hesapsız personel dahil)
// tutar. Hesap üyeliklerini taşıyan ayrı `features/staff/` modülü Y5-4'te,
// davet rollerini taşıyan ortak modül Y4-10'da silindi. G5 (/leave) ve G7
// (/transport şoför seçimi) BU modülü (staffKeys/fetchStaffMembers) tüketir.
//
// api MODÜLÜ NÖTR (brief AYNEN): başka bir feature'dan import EDİLMEZ, kendi
// başına staff_members'ın okuma/yazma sözleşmesini taşır.

export const staffKeys = {
  // G20 Faz 5A — `kampus` OPSİYONEL VE koşullu eklenir (verilmezse anahtara
  // HİÇ girmez) — classKeys.list İLE AYNI gerekçe: invalidateQueries
  // çağrıları (personel-form.tsx/personel-listesi.tsx) `staffKeys.list(orgId)`
  // bare çağırır, sabit bir varsayılan GÖMÜLSEYDİ bu ÖNEK/prefix eşleşmesini
  // bozardı.
  list: (orgId: string, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'staff-members', 'list'] as const)
      : (['org', orgId, 'staff-members', 'list', kampus] as const),
};

export interface StaffMemberRow {
  id: string;
  name: string;
  role: StaffMemberRole;
  phone: string | null;
  email: string | null;
  defaultShift: ShiftValue;
  weeklyShifts: WeeklyShifts;
  active: boolean;
  // G20 Faz 5A — liste kolonu (yalnız "Tüm kampüsler" + 2+ kampüste
  // görünür). Opsiyonel — ClassSummary.locationId İLE AYNI G20 Faz 4C kararı
  // (Partial<StaffMemberRow> tabanlı yerel test fabrikaları — leave.test.tsx/
  // staff.test.tsx/transport.test.tsx, konu dışı — locationId'siz çalışır).
  locationId?: string;
}

interface StaffMemberQueryRow {
  id: string;
  name: string;
  role: StaffMemberRole;
  phone: string | null;
  email: string | null;
  default_shift: ShiftValue;
  weekly_shifts: WeeklyShifts;
  active: boolean;
  location_id: string;
}

const STAFF_MEMBER_SELECT = 'id,name,role,phone,email,default_shift,weekly_shifts,active,location_id';

function toStaffMemberRow(row: StaffMemberQueryRow): StaffMemberRow {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    phone: row.phone,
    email: row.email,
    defaultShift: row.default_shift,
    weeklyShifts: row.weekly_shifts ?? {},
    active: row.active,
    locationId: row.location_id,
  };
}

// RLS zaten owner/admin+teacher'ı org-geneli görünürlüğe daraltıyor (G1 §2
// TASARIM KARARI 3 — veli policy'si HİÇ YOK). Ad-soyada göre sıralanır
// (kaynağın filteredStaff'ı sırasız bir gerçek-zamanlı abonelik akışıydı —
// Türkçe alfabetik sıralama burada bilinçli bir netleştirme).
// G20 Faz 5A — `locationId` opsiyonel (features/locations/filter.ts:
// kampusFiltresi).
export async function fetchStaffMembers(orgId: string, locationId?: string): Promise<StaffMemberRow[]> {
  let query = supabase.from('staff_members').select(STAFF_MEMBER_SELECT).eq('organization_id', orgId);
  if (locationId) query = query.eq('location_id', locationId);

  const { data, error } = await query.order('name', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as StaffMemberQueryRow[]).map(toStaffMemberRow);
}

// save_staff_member RPC — p_staff null→create, doluysa→update (org-korelasyonlu,
// TAM-NESNE/FULL-REPLACE: p_profile'ın personelSchema anahtarlarıyla BİREBİR
// olması ZORUNLU, G2 migration başlığı TASARIM KARARI 1). Dönüş: personelin id'si.
export async function saveStaffMember(
  orgId: string,
  staffId: string | null,
  input: PersonelInput,
): Promise<string> {
  const { data, error } = await supabase.rpc('save_staff_member', {
    p_org: orgId,
    p_staff: staffId,
    p_profile: {
      name: input.name,
      role: input.role,
      phone: input.phone,
      email: input.email,
      defaultShift: input.defaultShift,
      weeklyShifts: input.weeklyShifts,
      active: input.active,
      // G114 Koşu D (C15 / KK17) — boş dize = kampüs verilmedi (sunucu null sayar: ekleme
      // tek kampüsü trigger ile damgalar, güncelleme mevcut kampüsü coalesce ile korur).
      locationId: input.locationId || '',
    },
  });
  if (error) throw new Error(error.message);
  return data as string;
}

// archive_staff_member RPC — owner/admin, yalnız pasifleştirir (HARD-DELETE
// YOLU YOK, G2 migration TASARIM KARARI 4); zaten pasifse gecersiz_durum.
export async function archiveStaffMember(orgId: string, staffId: string): Promise<void> {
  const { error } = await supabase.rpc('archive_staff_member', { p_org: orgId, p_staff: staffId });
  if (error) throw new Error(error.message);
}

// ── Türetilmiş yardımcılar (StaffSection.tsx :120-138,244-272 İLE AYNI iş; eski uygulama, silindi) ──

// Türkçe alfabetik ad araması (kaynağın toLocaleLowerCase('tr') AYNEN).
export function filterStaffRows(rows: StaffMemberRow[], search: string): StaffMemberRow[] {
  const q = search.trim().toLocaleLowerCase('tr');
  if (q === '') return rows;
  return rows.filter((row) => row.name.toLocaleLowerCase('tr').includes(q));
}

// fullWeeklyShifts (kaynak utils/staff.ts) — accordion açılırken tanımsız
// günler defaultShift'le doldurulur; grid HER ZAMAN 5 günün TAMAMINI gösterir.
export function fullWeeklyShifts(row: StaffMemberRow): Record<WeekdayKey, ShiftValue> {
  const draft = {} as Record<WeekdayKey, ShiftValue>;
  for (const wd of WEEKDAY_KEYS) {
    draft[wd] = row.weeklyShifts[wd] ?? row.defaultShift;
  }
  return draft;
}

// handleSaveShift (kaynak :253-260, eski uygulama, silindi) İLE AYNI optimizasyon — yalnız
// defaultShift'ten FARKLI günler weeklyShifts'e yazılır; draft varsayılanla
// birebir aynıysa `{}` döner (personelSchema weeklyShiftsSchema'nın .default({})
// varsayımıyla UYUMLU, yalnız-istisna-kaydet testinin doğruladığı davranış).
export function diffWeeklyShifts(draft: Record<WeekdayKey, ShiftValue>, defaultShift: ShiftValue): WeeklyShifts {
  const diff: WeeklyShifts = {};
  for (const wd of WEEKDAY_KEYS) {
    if (draft[wd] !== defaultShift) diff[wd] = draft[wd];
  }
  return diff;
}

// FULL-REPLACE payload'ı bir mevcut satırdan yeniden kurmak için (vardiya-
// kaydet VE "Aktif Et" ikisi de bunu kullanır — save_staff_member PARÇALI
// güncelleme kabul ETMEZ, personelSchema'nın TÜM alanları her çağrıda
// gönderilir). null alanlar personelSchema'nın '' varsayımına eşlenir.
// G114 Koşu D (C15 / KK17) — `locationId` de satırdan taşınır: vardiya kaydı ve "Aktif Et"
// güncellemeleri personelin mevcut kampüsünü AYNEN yollar (düzenleme ön-dolumu budur; kampüs
// alanını çizen PersonelForm yalnız ekleme formudur).
export function toPersonelInput(row: StaffMemberRow, overrides: Partial<PersonelInput> = {}): PersonelInput {
  return {
    name: row.name,
    role: row.role,
    phone: row.phone ?? '',
    email: row.email ?? '',
    defaultShift: row.defaultShift,
    weeklyShifts: row.weeklyShifts,
    active: row.active,
    locationId: row.locationId ?? '',
    ...overrides,
  };
}

// G85-B — import_staff RPC (Excel/CSV'den personel toplu içe aktarma,
// `features/staff-members/import/`); dry_run=true iken StaffImportDenemeSonucu,
// false iken StaffImportYazmaSonucu döner (RPC'nin kendi ayrımı, ortak dönüş
// tipi burada birleşim olarak taşınır — çağıran taraf `dryRun`a göre daraltır).
// G114 Koşu D (C15 / KK17) — `locationId` isteğe bağlı: yalnız çok kampüslü okulda seçilen
// kampüs gider (`p.location_id`, hem dry_run hem yazma); tek kampüste anahtar HİÇ konmaz.
export async function importStaff(
  orgId: string,
  payload: { dryRun: boolean; rows: StaffImportRpcRow[]; locationId?: string },
): Promise<StaffImportDenemeSonucu | StaffImportYazmaSonucu> {
  const { data, error } = await supabase.rpc('import_staff', {
    p: {
      organization_id: orgId,
      dry_run: payload.dryRun,
      rows: payload.rows,
      ...(payload.locationId ? { location_id: payload.locationId } : {}),
    },
  });
  if (error) throw new Error(error.message);
  return data as StaffImportDenemeSonucu | StaffImportYazmaSonucu;
}

export function emptyPersonelInput(): PersonelInput {
  return {
    name: '',
    role: STAFF_MEMBER_ROLE_SLUGS[0],
    phone: '',
    email: '',
    defaultShift: 'sabah',
    weeklyShifts: {},
    active: true,
    locationId: '',
  };
}

import { supabase } from '../../lib/supabase';

// features/summaries/api.ts — G30 Faz 6: /ozet/ogretmen + /ozet/veli veri
// katmanı. `supabase/**` bu fazda DOKUNULMAZ (kart §"Bu faz veritabanına
// DOKUNMAZ") — TÜMÜ doğrudan PostgREST okuma (RLS zaten kapı, kart §5:
// "yeni sızıntı yüzeyi YOK — okunan her tablo için owner/admin'in SELECT
// hakkı ZATEN var"). Yazma/RPC/EF YOK.
//
// K-E3 (≤5 istek/ekran) — burada "istek" DIŞA AKTARILAN fetch fonksiyonu
// (=ekrandaki useQuery sayısı) olarak sayılır; birden fazla ilişkili ham
// PostgREST çağrısını TEK bir amaçlı fonksiyonda toplamak (ör.
// fetchOgretmenOzetiKadro'nun İKİ tabloyu birlikte okuması) normal API
// tasarımıdır, K-E3'ü DELMEZ — INVOKER view'un çözeceği sorun N AYRI
// EKRAN SORGUSU olurdu, bir fonksiyonun İÇİNDEKİ ilişkili okumalar değil.
// Rapor bu sayımı AÇIKÇA madde madde gösterir (kart §11).
//
// Kampüs filtresi — G58 B1 (yol haritası Faz 3, 3.3, karar D2a): beş fetch
// fonksiyonu opsiyonel `locationId` alır (`features/staff-members/api.ts` `fetchStaffMembers`
// kalıbı — `let q = …; if (locationId) q = q.eq('location_id', locationId);`).
// `staff_members`/`attendance`/`daily_reports`/`absence_notices`/`children`/
// `invoices`'ta `location_id` VAR → doğrudan `.eq()`.
// `guardians`/`child_guardians`/`staff_leaves`'te `location_id`
// YOK: `staff_leaves` istemcide
// `staff_members(role,location_id)` gömmesiyle süzülür (ek sorgu
// AÇILMAZ); `child_guardians`
// süzülmüş çocuk kümesine (`cocukIds`) daraltılır; `guardians` rota
// katmanında (features/summaries/hesaplar.ts) çocuk bağıyla daraltılır —
// bu dosyada DOKUNULMAZ.

// ════════════════════════════════════════════════════════════════════
// /ozet/ogretmen
// ════════════════════════════════════════════════════════════════════

export const summaryKeys = {
  ogretmenKadro: (orgId: string, kampus: string) => ['org', orgId, 'ozet', 'ogretmen', 'kadro', kampus] as const,
  bugunkuYoklama: (orgId: string, kampus: string) => ['org', orgId, 'ozet', 'ogretmen', 'yoklama', kampus] as const,
  bugunkuRaporlar: (orgId: string, kampus: string) => ['org', orgId, 'ozet', 'ogretmen', 'raporlar', kampus] as const,
  bekleyenMazeret: (orgId: string, kampus: string) => ['org', orgId, 'ozet', 'ogretmen', 'mazeret', kampus] as const,
  // guardians kampüssüz — DEĞİŞMEZ (G58 B1)
  veliKayit: (orgId: string) => ['org', orgId, 'ozet', 'veli', 'kayit'] as const,
  veliFinansalRiza: (orgId: string, kampus: string) => ['org', orgId, 'ozet', 'veli', 'finansal-riza', kampus] as const,
};

// İstanbul takvim günü (YYYY-MM-DD) — attendance/absence-notices/staff-leaves
// gibi `date` sütunlarına karşı `.eq()`/`.lte()`/`.gte()` için. Yerel
// tarayıcı saatiyle DEĞİL (fees/attendance ekranlarındaki AYNI ilke) —
// ancak bu ekran YALNIZ OKUMA yaptığından (yazma RPC'si yok, sunucu saati
// dayatılamaz) tarayıcının Europe/Istanbul kabul edilmesi (repo TEK bölge
// hedefliyor, teknik-mimari.md §1) yeterli — attendance/api.ts'in kendi
// "bugün" tanımıyla AYNI basitlik düzeyi.
function bugunTarihi(): string {
  const d = new Date();
  const yil = d.getFullYear();
  const ay = String(d.getMonth() + 1).padStart(2, '0');
  const gun = String(d.getDate()).padStart(2, '0');
  return `${yil}-${ay}-${gun}`;
}

export interface OgretmenKadroSonucu {
  gorevdeSayisi: number;
  izinliStaffIds: string[];
}

interface StaffLeaveKadroRow {
  staff_id: string;
  staff_members: { role: string; location_id: string | null } | null;
}

// Kadro bloğu — "N görevde · M izinli" (kart §4). İKİ ham çağrı TEK
// fonksiyonda: (1) role='ogretmen' aktif personel SAYISI, (2) bugün
// approved izinli personelin `staff_id`si + staff_members(role,location_id)
// gömmesi (staff_leaves.staff_id → staff_members(id) GERÇEK FK, embed
// GÜVENİLİR). Y4-7: izinli öğretmen personel kimliğiyle döner (hesap bağı
// `staff_members.user_id` Y5-3b'de kalktı); sınıf eşlemesi
// `class_teachers.staff_member_id` üzerinden. `staff_leaves`'te
// `location_id` KOLONU YOK — izinli listesi gömme üzerinden İSTEMCİDE
// kampüse süzülür (G58 B1, ek sorgu AÇILMAZ).
export async function fetchOgretmenOzetiKadro(
  orgId: string,
  locationId?: string,
): Promise<OgretmenKadroSonucu> {
  const bugun = bugunTarihi();

  let gorevdeQuery = supabase
    .from('staff_members')
    .select('id', { count: 'exact', head: true })
    .eq('organization_id', orgId)
    .eq('role', 'ogretmen')
    .eq('active', true);
  if (locationId) gorevdeQuery = gorevdeQuery.eq('location_id', locationId);

  const izinliQuery = supabase
    .from('staff_leaves')
    .select('staff_id,staff_members(role,location_id)')
    .eq('organization_id', orgId)
    .eq('status', 'approved')
    .lte('start_date', bugun)
    .gte('end_date', bugun);

  const [gorevdeResult, izinliResult] = await Promise.all([gorevdeQuery, izinliQuery]);
  if (gorevdeResult.error) throw new Error(gorevdeResult.error.message);
  if (izinliResult.error) throw new Error(izinliResult.error.message);

  const izinliRows = izinliResult.data as unknown as StaffLeaveKadroRow[];
  const izinliStaffIds = izinliRows
    .filter(
      (row) =>
        row.staff_members?.role === 'ogretmen' &&
        (!locationId || row.staff_members.location_id === locationId),
    )
    .map((row) => row.staff_id);

  return { gorevdeSayisi: gorevdeResult.count ?? 0, izinliStaffIds };
}

export interface BugunkuYoklamaRow {
  classId: string;
  status: 'present' | 'absent' | 'late' | 'excused';
}

interface AttendanceQueryRow {
  class_id: string;
  status: string;
}

export async function fetchBugunkuYoklama(orgId: string, locationId?: string): Promise<BugunkuYoklamaRow[]> {
  const bugun = bugunTarihi();
  let query = supabase
    .from('attendance')
    .select('class_id,status')
    .eq('organization_id', orgId)
    .eq('date', bugun);
  if (locationId) query = query.eq('location_id', locationId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data as AttendanceQueryRow[]).map((row) => ({
    classId: row.class_id,
    status: row.status as BugunkuYoklamaRow['status'],
  }));
}

export interface BugunkuRaporRow {
  classId: string | null;
}

interface DailyReportQueryRow {
  children: { class_id: string | null } | null;
}

// `daily_reports`'ta `class_id` YOK (yalnız `child_id`) — `children(class_id)`
// GÖMMESİ ile sınıf bilgisine ULAŞILIR (child_id → children(id) GERÇEK FK,
// attendance-alerts/api.ts'in AYNI embed kalıbı).
export async function fetchBugunkuRaporlar(orgId: string, locationId?: string): Promise<BugunkuRaporRow[]> {
  const bugun = bugunTarihi();
  let query = supabase
    .from('daily_reports')
    .select('children(class_id)')
    .eq('organization_id', orgId)
    .eq('date', bugun);
  if (locationId) query = query.eq('location_id', locationId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data as unknown as DailyReportQueryRow[]).map((row) => ({ classId: row.children?.class_id ?? null }));
}

export async function fetchBekleyenMazeretSayisi(orgId: string, locationId?: string): Promise<number> {
  let query = supabase
    .from('absence_notices')
    .select('id', { count: 'exact', head: true })
    .eq('organization_id', orgId)
    .eq('status', 'pending');
  if (locationId) query = query.eq('location_id', locationId);
  const { count, error } = await query;
  if (error) throw new Error(error.message);
  return count ?? 0;
}

// ════════════════════════════════════════════════════════════════════
// /ozet/veli
// ════════════════════════════════════════════════════════════════════

export interface VeliRow {
  id: string;
  fullName: string;
}

export interface VeliOzetiKayitSonucu {
  guardians: VeliRow[];
}

interface GuardianQueryRow {
  id: string;
  full_name: string;
}

// Kayıtlı Veli — "N veli". Y4-8 F11: davet sayısı kalktı; `invitations`
// tablosu da Y5-1'de silindi.
export async function fetchVeliOzetiKayit(orgId: string): Promise<VeliOzetiKayitSonucu> {
  const guardiansResult = await supabase
    .from('guardians')
    .select('id,full_name')
    .eq('organization_id', orgId)
    .is('deleted_at', null);
  if (guardiansResult.error) throw new Error(guardiansResult.error.message);

  const guardians = (guardiansResult.data as GuardianQueryRow[]).map((row) => ({
    id: row.id,
    fullName: row.full_name,
  }));
  return { guardians };
}

export interface VeliFinansalRizaSonucu {
  cocukVeliBaglantilari: { childId: string; guardianId: string }[];
  cocuklar: { id: string; classId: string | null; photoConsent: boolean }[];
  faturalar: { childId: string; status: string }[];
}

interface ChildGuardianQueryRow {
  child_id: string;
  guardian_id: string;
}
interface ChildKvkkQueryRow {
  id: string;
  class_id: string | null;
  photo_consent: boolean;
}
interface InvoiceStatusQueryRow {
  child_id: string;
  status: string;
}

// Finansal + KVKK bloğu (Aidatı Güncel + KVKK Onayı + İlgi Gerektiren
// Veliler'in ①②'si) — ÜÇ ham çağrı TEK fonksiyonda (K-E3 başlık yorumu
// AYNEN): child_guardians (veli↔çocuk köprüsü) + children (photo_consent,
// senkron kopya) + invoices (status). `deleted_at`/`status='active'`
// filtreleri: yalnız AKTİF çocuklar sayılır (mezun/ayrılmış çocuk KVKK/aidat
// istatistiğini kirletmesin).
export async function fetchVeliOzetiFinansalVeRiza(
  orgId: string,
  locationId?: string,
): Promise<VeliFinansalRizaSonucu> {
  // `child_guardians`'ta `location_id` KOLONU YOK — kampüse süzülmüş
  // çocuk kümesine (`cocukIds`) daraltılarak dolaylı süzülür (G58 B1).
  const baglantiQuery = supabase.from('child_guardians').select('child_id,guardian_id').eq('organization_id', orgId);
  let cocukQuery = supabase
    .from('children')
    .select('id,class_id,photo_consent')
    .eq('organization_id', orgId)
    .eq('status', 'active')
    .is('deleted_at', null);
  if (locationId) cocukQuery = cocukQuery.eq('location_id', locationId);
  let faturaQuery = supabase
    .from('invoices')
    .select('child_id,status')
    .eq('organization_id', orgId)
    .is('deleted_at', null);
  if (locationId) faturaQuery = faturaQuery.eq('location_id', locationId);

  const [baglantiResult, cocukResult, faturaResult] = await Promise.all([baglantiQuery, cocukQuery, faturaQuery]);
  if (baglantiResult.error) throw new Error(baglantiResult.error.message);
  if (cocukResult.error) throw new Error(cocukResult.error.message);
  if (faturaResult.error) throw new Error(faturaResult.error.message);

  const cocuklar = (cocukResult.data as ChildKvkkQueryRow[]).map((r) => ({
    id: r.id,
    classId: r.class_id,
    photoConsent: r.photo_consent,
  }));
  // locationId olsun olmasın uygulanır: org-genelinde de yalnız aktif
  // çocukların bağı sayılır (mevcut hesaplar zaten çocuk kümesiyle
  // kesiştiğinden davranış değişmez).
  const cocukIds = new Set(cocuklar.map((c) => c.id));
  const cocukVeliBaglantilari = (baglantiResult.data as ChildGuardianQueryRow[])
    .map((r) => ({ childId: r.child_id, guardianId: r.guardian_id }))
    .filter((b) => cocukIds.has(b.childId));

  return {
    cocukVeliBaglantilari,
    cocuklar,
    faturalar: (faturaResult.data as InvoiceStatusQueryRow[]).map((r) => ({ childId: r.child_id, status: r.status })),
  };
}

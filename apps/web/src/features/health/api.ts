import { supabase } from '../../lib/supabase';
import type { SaglikProfili, HealthAllergySlug, HealthIllnessSlug } from '@shared/health';
import { HEALTH_ALLERGIES } from '@shared/health';
import { trIcerir } from '@shared/turkish-search';
import type { ClassColorIndex } from '../../components/ui/class-badge';

// features/health/api.ts — Dalga 3 (sağlık & kayıt) Görev 3: child_health_
// profiles'ın supabase katmanı. G2'nin RPC'lerini (supabase/migrations/
// 20260805170000_saglik_rpc.sql) TÜKETİR — okuma (fetchHealthProfile)
// doğrudan PostgREST (RLS: owner/admin org-tümü + teacher kendi sınıfı,
// 20260805160000_saglik_sema.sql §2 — veli policy'si HİÇ YOK, bu yüzden bu
// fonksiyon YALNIZ personel ekranlarında (çocuk formu/detayı) kullanılır);
// yazma (saveHealthProfile) ve rol-dallı özet (fetchHealthSummary) SECURITY
// DEFINER RPC'lerinden (child_health_profiles'a yalnız `grant select`
// verildi, INSERT/UPDATE grant'ı hiç YOK — RLS seviyesinde bile değil,
// GRANT seviyesinde kilit). /health ekranı (İlaç Kayıtları dahil), çocuk
// formunun sağlık kartı, resmî yazı penceresi ve veri dışa aktarma bu modülü tüketir.

export const healthKeys = {
  profile: (orgId: string, childId: string) => ['org', orgId, 'health', 'profile', childId] as const,
  summary: (orgId: string, childId: string) => ['org', orgId, 'health', 'summary', childId] as const,
  // Görev 4 — /health listesi (org-tüm profiller, tek query anahtarı — filtre
  // istemci tarafında olduğundan childrenKeys.list'in filtre-parametreli
  // anahtarının AKSİNE burada filtre YOK, yalnız orgId). kampus — G20 Faz 5B:
  // opsiyonel SON parça, koşullu atlama. YALNIZ routes/health/index.tsx
  // geçirir; medication/components/ilac-kayitlari.tsx'in öğrenci listesi
  // BİLEREK filtresiz kalır (saglik-duzenle-modal.tsx invalidateQueries
  // çağrısı bare orgId ile çağırıyor).
  list: (orgId: string, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'health', 'list'] as const)
      : (['org', orgId, 'health', 'list', kampus] as const),
};

export interface HealthProfileRow {
  bloodType: string | null;
  allergies: HealthAllergySlug[] | null;
  allergyNotes: string | null;
  illnesses: HealthIllnessSlug[] | null;
  dietNotes: string | null;
  medicationNotes: string | null;
  emergencyNotes: string | null;
  specialCondition: string | null;
}

// Profil hiç oluşturulmamış (save_health_profile hiç çağrılmamış) bir çocuk
// için — form/detay BOŞ açılır, bu bir HATA değildir (fetchHealthProfile
// aşağıda `.maybeSingle()` ile bunu ayırt eder).
export const EMPTY_HEALTH_PROFILE: HealthProfileRow = {
  bloodType: null,
  allergies: null,
  allergyNotes: null,
  illnesses: null,
  dietNotes: null,
  medicationNotes: null,
  emergencyNotes: null,
  specialCondition: null,
};

interface HealthProfileQueryRow {
  blood_type: string | null;
  allergies: HealthAllergySlug[] | null;
  allergy_notes: string | null;
  illnesses: HealthIllnessSlug[] | null;
  diet_notes: string | null;
  medication_notes: string | null;
  emergency_notes: string | null;
  special_condition: string | null;
}

const HEALTH_PROFILE_SELECT =
  'blood_type,allergies,allergy_notes,illnesses,diet_notes,medication_notes,emergency_notes,special_condition';

function toHealthProfileRow(row: HealthProfileQueryRow): HealthProfileRow {
  return {
    bloodType: row.blood_type,
    allergies: row.allergies,
    allergyNotes: row.allergy_notes,
    illnesses: row.illnesses,
    dietNotes: row.diet_notes,
    medicationNotes: row.medication_notes,
    emergencyNotes: row.emergency_notes,
    specialCondition: row.special_condition,
  };
}

// Personel okuma yolu (owner/admin/teacher — RLS zaten daraltıyor, burada
// AYRICA org/child filtresi savunmacı çift-kapı kalıbı, diğer feature'ların
// tümündeki AYNI ilke). `.maybeSingle()` — profil hiç YOKSA (0 satır) NORMAL
// bir durumdur (hata DEĞİL), EMPTY_HEALTH_PROFILE döner.
export async function fetchHealthProfile(orgId: string, childId: string): Promise<HealthProfileRow> {
  const { data, error } = await supabase
    .from('child_health_profiles')
    .select(HEALTH_PROFILE_SELECT)
    .eq('organization_id', orgId)
    .eq('child_id', childId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return EMPTY_HEALTH_PROFILE;
  return toHealthProfileRow(data as HealthProfileQueryRow);
}

// save_health_profile RPC (G2) — FULL-REPLACE semantiği: SaglikProfili'nin
// SEKİZ alanının TÜMÜ HER ZAMAN gönderilir (gönderilmeyen/undefined bir
// anahtar NULL'a çekilir — G2 devir notu AYNEN: "form her kaydetmede 8
// alanın TAMAMINI göndermeli, eksik gönderim = sessiz veri kaybı"). Bu
// yüzden her alan burada AÇIKÇA `?? null` ile jsonb'ye yazılır — hiçbir
// anahtar `undefined` bırakılarak RPC'den ATLANMAZ.
export async function saveHealthProfile(orgId: string, childId: string, profil: SaglikProfili): Promise<void> {
  const { error } = await supabase.rpc('save_health_profile', {
    p_org: orgId,
    p_child: childId,
    p_profile: {
      blood_type: profil.bloodType ?? null,
      allergies: profil.allergies ?? null,
      allergy_notes: profil.allergyNotes ?? null,
      illnesses: profil.illnesses ?? null,
      diet_notes: profil.dietNotes ?? null,
      medication_notes: profil.medicationNotes ?? null,
      emergency_notes: profil.emergencyNotes ?? null,
      special_condition: profil.specialCondition ?? null,
    },
  });
  if (error) throw new Error(error.message);
}

export interface HealthSummary {
  specialCondition: string | null;
  rizaVar: boolean;
}

interface HealthSummaryQueryResult {
  special_condition: string | null;
  riza_var: boolean;
}

// get_child_health_summary RPC (G2) — rol-dallı maskeleme SQL tarafında
// çözülür: owner/admin/teacher-of-child TAM veri (riza_var yalnız bilgi
// amaçlı); guardian yalnız rıza VARSA gerçek veri, aksi halde
// {null, false} (fail-closed). Resmî yazı penceresi
// (resmi-yazi-modal.tsx) ve veri dışa aktarma (data-export/api.ts) BU TEK
// fonksiyonu tüketir — istemci kendi rolüne göre dallanmaz, RPC zaten
// çağıranın rolüne göre doğru şekli döner.
export async function fetchHealthSummary(orgId: string, childId: string): Promise<HealthSummary> {
  const { data, error } = await supabase.rpc('get_child_health_summary', {
    p_org: orgId,
    p_child: childId,
  });
  if (error) throw new Error(error.message);
  const result = data as HealthSummaryQueryResult;
  return { specialCondition: result.special_condition, rizaVar: result.riza_var };
}

// ══════════════════════════════════════════════════════════════════════
// v1.1 sertleştirme paketi Görev 11 — /health listesi TEK round-trip'e indi.
// Görev 4'ün (4ff0a4c HealthPanel klonu) ÜÇ paralel isteği (children +
// child_health_profiles + get_org_health_consent_status — "iki sorgu +
// istemci-birleşim" + AYRI bir rıza RPC'si) TEK bir SECURITY DEFINER RPC'ye
// (get_org_health_roster, 20260807160000_saglik_roster_rpc.sql) indirildi:
// rol-kapısı (owner/admin org-tümü, teacher kendi sınıfı) + status daraltması
// (active/on_leave) + rıza EXISTS'i ARTIK SUNUCUDA, tek sorguda. Kaynak:
// task-11-brief.md.
export interface HealthProfileListRow {
  childId: string;
  firstName: string;
  lastName: string;
  classId: string | null;
  className: string | null;
  classColorIndex: ClassColorIndex | null;
  shift: 'sabah' | 'ogle' | null;
  bloodType: string | null;
  allergies: HealthAllergySlug[] | null;
  allergyNotes: string | null;
  illnesses: HealthIllnessSlug[] | null;
  dietNotes: string | null;
  medicationNotes: string | null;
  emergencyNotes: string | null;
  specialCondition: string | null;
  rizaVar: boolean;
}

interface HealthRosterQueryRow {
  child_id: string;
  first_name: string;
  last_name: string;
  class_id: string | null;
  class_name: string | null;
  class_color: string | null;
  class_shift: 'sabah' | 'ogle' | null;
  blood_type: string | null;
  allergies: HealthAllergySlug[] | null;
  allergy_notes: string | null;
  illnesses: HealthIllnessSlug[] | null;
  diet_notes: string | null;
  medication_notes: string | null;
  emergency_notes: string | null;
  special_condition: string | null;
  riza_var: boolean;
}

// `color` kolonu `class-${colorIndex}` biçimli token adı taşır — children/
// api.ts'teki toColorIndex'in AYNI kopyası (o dosyanın başlık yorumundaki
// AYNI gerekçeyle: export edilmiyor, tekrar tekrar YAZILIR).
function toColorIndex(color: string | null): ClassColorIndex {
  const match = color ? /^class-([1-6])$/.exec(color) : null;
  return (match ? Number(match[1]) : 1) as ClassColorIndex;
}

// G69 Dalga F-1 (rapor 70 §5 #2) — üçüncü `signal` parametresi: verilirse
// RPC zincirine `.abortSignal(signal)` uygulanır (okuTablo'nun aynı
// koşullu-zincir kalıbı, api.ts:okuTablo İLE AYNI ilke); verilmezse zincire
// HİÇ DOKUNULMAZ (data-export/okul veri paketi'nin roster okuması İPTAL
// edilebilir olsun diye eklendi — /health ekranının kendi çağrıları signal
// GEÇMEZ, davranışları DEĞİŞMEZ).
export async function fetchHealthProfiles(
  orgId: string,
  locationId?: string,
  signal?: AbortSignal,
): Promise<HealthProfileListRow[]> {
  let sorgu = supabase.rpc('get_org_health_roster', {
    p_org: orgId,
    p_location: locationId ?? null,
  });
  if (signal) sorgu = sorgu.abortSignal(signal);
  const { data, error } = await sorgu;
  if (error) throw new Error(error.message);

  const rows = data as HealthRosterQueryRow[];
  return rows.map((row) => ({
    childId: row.child_id,
    firstName: row.first_name,
    lastName: row.last_name,
    classId: row.class_id,
    className: row.class_name,
    classColorIndex: row.class_id ? toColorIndex(row.class_color) : null,
    shift: row.class_shift,
    bloodType: row.blood_type,
    allergies: row.allergies,
    allergyNotes: row.allergy_notes,
    illnesses: row.illnesses,
    dietNotes: row.diet_notes,
    medicationNotes: row.medication_notes,
    emergencyNotes: row.emergency_notes,
    specialCondition: row.special_condition,
    rizaVar: row.riza_var,
  }));
}

// hasAnyHealthIssue (4ff0a4c HealthPanel.tsx) İLE AYNI beş koşul — "Hassasiyeti
// Olmayan Öğrenciler" filtresi ve istatistik/şube-özeti sayımlarının TEK
// kaynağı.
export function hasHealthIssue(row: HealthProfileListRow): boolean {
  return Boolean(
    (row.allergies && row.allergies.length > 0) ||
      (row.illnesses && row.illnesses.length > 0) ||
      (row.dietNotes && row.dietNotes.trim() !== '') ||
      (row.medicationNotes && row.medicationNotes.trim() !== '') ||
      (row.specialCondition && row.specialCondition.trim() !== ''),
  );
}

// G114 T6 (E1) — mutfak çıktısının (Listeyi Yazdır ve Excel İndir) TEK satır kümesi: sağlık verisi
// rızası olan çocuklardan yalnız gıda alerjisi ya da diyet notu bulunanlar. Kronik hastalık, ilaç ve
// özel durum mutfağa gitmez; rızası olmayan çocuğun hiçbir alanı çıktıya girmez (KVKK özel nitelikli
// veri). `hasHealthIssue` (ekran süzgeci ve sayımlar) bu kuraldan AYRIDIR ve DEĞİŞMEZ.
export function yemekhaneSatiri(row: HealthProfileListRow): boolean {
  return row.rizaVar && ((row.allergies?.length ?? 0) > 0 || Boolean(row.dietNotes?.trim()));
}

// log_health_export RPC (G114 T6, E1) — mutfak çıktısının erişim kaydı. Çıktı alınmadan ÖNCE çağrılır;
// reddedilirse çağıran (saglik-istatistik.tsx) çıktıyı VERMEZ, bu yüzden hata sessizce yutulmaz.
// `satir` çıktıya giren satır sayısıdır: sunucu yalnız kaynağı ('excel' | 'yazdir') ve sayıyı saklar,
// çocuk adı ya da sağlık değeri sunucuya GİTMEZ (logPiiView ile AYNI sarmalayıcı kalıbı).
export async function logHealthExport(orgId: string, kaynak: 'excel' | 'yazdir', satir: number): Promise<void> {
  const { error } = await supabase.rpc('log_health_export', {
    p_org: orgId,
    p_kaynak: kaynak,
    p_satir: satir,
  });
  if (error) throw new Error(error.message);
}

export type HealthConditionFilter = 'tumu' | 'alerji' | 'hastalik' | 'ozel' | 'yok';

export interface HealthListFilters {
  search: string;
  classId: string | null;
  shift: 'sabah' | 'ogle' | null;
  condition: HealthConditionFilter;
}

// filteredStudents (4ff0a4c HealthPanel.tsx) İLE AYNI dört-koşullu daraltma —
// arama TAM roster üzerinde İSTEMCİ tarafında ve Türkçe İ/ı duyarlıdır (G113 T10): ad-soyad ve
// şube adı ortak trIcerir yardımcısıyla eşleşir, bu yüzden "ipek" araması "İpek" kaydını, "ırmak"
// araması "Irmak" kaydını bulur; sorgu ve alanlar önceden küçültülmez, normalleştirme yalnız
// trIcerir içinde yapılır. Sunucu tarafındaki .or() sorguları (turkishSearchVariants,
// PostgREST kaçışı) ayrı bir iştir ve BURADA yoktur; children/index.tsx'in AKSİNE bu ekran
// TÜM roster'ı tek seferde yükler, sayfalama/sunucu-arama YOK.
export function filterHealthRows(rows: HealthProfileListRow[], filters: HealthListFilters): HealthProfileListRow[] {
  return rows.filter((row) => {
    const matchesSearch =
      trIcerir(`${row.firstName} ${row.lastName}`, filters.search) || trIcerir(row.className ?? '', filters.search);
    const matchesClass = !filters.classId || row.classId === filters.classId;
    const matchesShift = !filters.shift || row.shift === filters.shift;

    let matchesCondition = true;
    if (filters.condition === 'alerji') matchesCondition = Boolean(row.allergies && row.allergies.length > 0);
    else if (filters.condition === 'hastalik') matchesCondition = Boolean(row.illnesses && row.illnesses.length > 0);
    else if (filters.condition === 'ozel')
      matchesCondition = Boolean(row.specialCondition && row.specialCondition.trim() !== '');
    else if (filters.condition === 'yok') matchesCondition = !hasHealthIssue(row);

    return matchesSearch && matchesClass && matchesShift && matchesCondition;
  });
}

// classSummaryList (4ff0a4c HealthPanel.tsx) İLE AYNI şube-bazlı yoğunluk
// özeti — yalnız `classId` dolu satırlar guruplanır (atanmamış öğrenciler
// özet kartlarında YER ALMAZ, kaynakla AYNI davranış).
export interface HealthClassSummary {
  classId: string;
  className: string;
  classColorIndex: ClassColorIndex;
  shift: 'sabah' | 'ogle' | null;
  total: number;
  withIssue: number;
  allergySlugs: HealthAllergySlug[];
}

export function summarizeHealthByClass(rows: HealthProfileListRow[]): HealthClassSummary[] {
  const byClass = new Map<string, HealthProfileListRow[]>();
  for (const row of rows) {
    if (!row.classId) continue;
    const list = byClass.get(row.classId) ?? [];
    list.push(row);
    byClass.set(row.classId, list);
  }

  return Array.from(byClass.entries()).map(([classId, classRows]) => {
    const first = classRows[0] as HealthProfileListRow;
    const withIssueRows = classRows.filter(hasHealthIssue);
    const allergySlugSet = new Set<HealthAllergySlug>();
    withIssueRows.forEach((row) => row.allergies?.forEach((slug) => allergySlugSet.add(slug)));
    // HEALTH_ALLERGIES'in tanım sırasıyla AYNI (Set ekleme sırası değil) —
    // rozetlerin her render'da KARARLI bir sırada görünmesi için.
    const orderedSlugs = HEALTH_ALLERGIES.map((a) => a.slug).filter((slug) => allergySlugSet.has(slug));

    return {
      classId,
      className: first.className ?? '',
      classColorIndex: first.classColorIndex ?? 1,
      shift: first.shift,
      total: classRows.length,
      withIssue: withIssueRows.length,
      allergySlugs: orderedSlugs,
    };
  });
}

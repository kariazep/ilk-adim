import { supabase } from '../../lib/supabase';

// features/medication/api.ts — Dalga 3 (sağlık & kayıt) Görev 6: medication_logs'un
// (supabase/migrations/20260805190000_ilac_sema.sql, Görev 5) supabase katmanı.
// NÖTR modül: başka bir feature'a HİÇBİR import bağımlılığı taşımaz —
// tüketicisi İlaç Kayıtları bileşenidir
// (features/medication/components/ilac-kayitlari.tsx; Y4-1). (D2 final dersi: "sidebar-eager
// tuzağı" — lazy-feature api'leri eager tüketicilere sızmaz, bu modülün kendisi
// yalnız lazy rotalarca tüketildiğinden bu kısıt burada zaten sağlanıyor).
//
// Okuma (fetchMedicationLogs) doğrudan PostgREST — RLS
// medication_logs_staff_select owner/admin'e org-tümünü açar (öğretmen ve
// veli politikaları Y5-2 / Y5-3'te kalktı). Yazma TEK yoldan: log_medication SECURITY DEFINER RPC'si (INSERT
// policy'si hiç YOK — tabloya doğrudan insert GRANT seviyesinde kilitli, G5
// TASARIM KARARI 2).
//
// Y5-6 — "İlacı veren" adı hesabın profilinden DEĞİL, kayıtta elle yazılan
// `given_by_name` kolonundan okunur (boş olabilir; K-Y5-3 (a)).

export const medicationKeys = {
  // Tek çocuğun kronolojik kaydı. Anahtarı kullanan veli mini-kartı Y4-9a'da
  // kalktı; bugün tüketicisi yoktur.
  list: (orgId: string, childId: string) => ['org', orgId, 'medication', 'list', childId] as const,
  // RLS'in izin verdiği TÜM kayıtlar (org/sınıf-geniş) — İlaç Kayıtları
  // bileşeni; "Bugünkü"/"Geçmiş" ayrımı İSTEMCİ
  // tarafında yapılır (kaynak MedicationTracker'ın `useMemo` filtrelemesiyle AYNI).
  // kampus opsiyonel SON parça — G20 Faz 5A koşullu atlama kalıbı (ilac-
  // kayitlari.tsx invalidateQueries çağrısı bare orgId ile çağırıyor).
  today: (orgId: string, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'medication', 'today'] as const)
      : (['org', orgId, 'medication', 'today', kampus] as const),
};

export interface MedicationLogRow {
  id: string;
  childId: string;
  medication: string;
  note: string | null;
  givenByName: string | null;
  givenAt: string;
}

interface MedicationLogQueryRow {
  id: string;
  child_id: string;
  medication: string;
  note: string | null;
  given_by_name: string | null;
  given_at: string;
}

const MEDICATION_LOG_SELECT = 'id,child_id,medication,note,given_by_name,given_at';

// Güvenlik sınırı (bir
// sınıfın/organizasyonun gerçekçi ilaç kaydı hacmi için üst sınır; brief'in
// "geçmiş kayıtlar son 30" kuralı İSTEMCİ tarafında uygulanır, bu yalnız en
// kötü durum payload boyutunu sınırlar).
const MEDICATION_LOG_LIMIT = 300;

// childId verilirse TEK çocuğun, verilmezse RLS'in izin verdiği TÜM
// kayıtların `given_at desc` listesi. Tek çağıran ilac-kayitlari.tsx childId
// geçirmez (childId geçiren veli mini-kartı Y4-9a'da kalktı); locationId'yi
// (G20 Faz 5A, kampüs seçiciye bağlı) o geçirir.
export async function fetchMedicationLogs(
  orgId: string,
  childId?: string,
  locationId?: string,
): Promise<MedicationLogRow[]> {
  let query = supabase
    .from('medication_logs')
    .select(MEDICATION_LOG_SELECT)
    .eq('organization_id', orgId)
    .order('given_at', { ascending: false })
    .limit(MEDICATION_LOG_LIMIT);
  if (childId) query = query.eq('child_id', childId);
  if (locationId) query = query.eq('location_id', locationId);

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const rows = data as MedicationLogQueryRow[];

  return rows.map((row) => ({
    id: row.id,
    childId: row.child_id,
    medication: row.medication,
    note: row.note,
    givenByName: row.given_by_name,
    givenAt: row.given_at,
  }));
}

// log_medication RPC (G5) — İKİ KAPI (rol `health.manage` + girdi) +
// health_data rıza kapısı fail-closed (`riza_yok`). Dönüş yeni kaydın id'si.
// Y5-6 — beşinci parametre `p_given_by_name` ("İlacı veren"; boşken null).
export async function logMedication(
  orgId: string,
  childId: string,
  medication: string,
  note: string | null,
  givenByName: string | null,
): Promise<string> {
  const { data, error } = await supabase.rpc('log_medication', {
    p_org: orgId,
    p_child: childId,
    p_medication: medication,
    p_note: note,
    p_given_by_name: givenByName,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

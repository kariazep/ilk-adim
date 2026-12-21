import { supabase } from '../../lib/supabase';
import { edgeErrorCode } from '../shared/edge-error';
import type {
  AlertDurum,
  AlertKanal,
  SayimTipi,
  SablonTip,
  CancelAlertInput,
  AlertRulesPayloadInput,
  AlertTemplateInput,
} from '@shared/attendance-alerts';

// features/attendance-alerts/api.ts — G24 Faz 3 Görev 3b: devamsızlık uyarı
// katmanının İNCE istemci sarmalayıcısı. bulletins/api.ts kalıbı AYNEN:
//   - okuma yolu: `attendance_alerts`/`attendance_alert_rules`/`attendance_
//     alert_templates` doğrudan PostgREST — RLS zaten kapı (owner/admin
//     `SELECT`, üçünde de yazma policy'si YOK — istemci hiçbir tabloya
//     doğrudan INSERT/UPDATE/DELETE YAZAMAZ).
//   - iptal/ayar yolu: `cancel_attendance_alert`/`save_alert_rules`/
//     `save_alert_template` RPC'leri (Görev 3a,
//     20260816120000_g24_uyari_rpc.sql; iki kaydetme işlevinin son tanımı
//     20261112185000_y3_sms.sql) — hata `new Error(error.message)`
//     (RPC literalleri kapalı sözlük, `messages.ts:mapAttendanceAlertError`
//     tarafından tüketilir).
//   - gönderim yolu: `manage-attendance-alerts` Edge Function'ı (Görev 3b) —
//     hata `edgeErrorCode` (features/shared/edge-error.ts, DEĞİŞTİRİLMEZ)
//     ile okunur; G23'ün `bultenEdgeHatasi`sı gibi YENİ bir yerel varyant
//     YAZILMAZ (bu EF'in hata gövdesinde `missing_child_ids` gibi ek bir
//     alan YOK — kapalı kod tek başına yeterli).
//
// Bu dosyada HİÇBİR React bileşeni/hook'u YOKTUR (Faz 4-5'in işi) —
// `useQuery` sarmalayıcısı da BİLEREK YAZILMAZ (kart §3.B.3).

// ════════════════════════════════════════════════════════════════════
// Query key fabrikası — bulletins/api.ts:bulletinKeys kalıbı.
// ════════════════════════════════════════════════════════════════════
export const attendanceAlertKeys = {
  list: (orgId: string, durum?: AlertDurum) =>
    durum === undefined ? (['org', orgId, 'attendance-alerts'] as const) : (['org', orgId, 'attendance-alerts', durum] as const),
  rules: (orgId: string) => ['org', orgId, 'attendance-alert-rules'] as const,
  templates: (orgId: string) => ['org', orgId, 'attendance-alert-templates'] as const,
  // Görev 5 — yönetici uyarı ekranının zenginleştirilmiş liste sorgusu.
  // `durumlar` diziyi TAŞIYICI kararlı bir anahtar parçası olsun diye
  // AYNEN (kopya değil, referans) query key'e girer — çağıran (routes/
  // attendance/alerts.tsx) sekme başına SABİT bir dizi literali geçirir,
  // aynı sekmede her render'da AYNI referans YENİDEN oluşmaz sorununu
  // react-query zaten queryKey'in İÇERİK eşitliğiyle (deep compare) çözer.
  detay: (orgId: string, durumlar: AlertDurum[]) => ['org', orgId, 'attendance-alerts', 'detay', ...durumlar] as const,
  child: (orgId: string, childId: string) => ['org', orgId, 'attendance-alerts', 'child', childId] as const,
  // childId YETERLİ — devamsizlik_sayisi() RPC'si organization_id ALMAZ
  // (RLS zaten attendance tablosunun kendi org izolasyonuyla kapı), bu
  // yüzden anahtara orgId EKLENMEZ (kart §3.1 madde 4 AYNEN).
  sayim: (childId: string) => ['attendance-alerts', 'sayim', childId] as const,
};

// ════════════════════════════════════════════════════════════════════
// Satır tipleri + mapper'lar — media/api.ts kalıbı (snake_case sorgu tipi +
// camelCase dış tip + `to…Row` fonksiyonu + `…_SELECT` sabiti).
// ════════════════════════════════════════════════════════════════════

export interface AttendanceAlertRow {
  id: string;
  organizationId: string;
  childId: string;
  ruleId: string;
  donem: string;
  tetiklenmeTarihi: string;
  devamsizlikGunSayisi: number;
  aliciGuardianId: string | null;
  kanal: AlertKanal;
  durum: AlertDurum;
  gonderimTarihi: string | null;
  hataMesaji: string | null;
  belgePath: string | null;
  iptalNotu: string | null;
  createdAt: string;
}

interface AttendanceAlertQueryRow {
  id: string;
  organization_id: string;
  child_id: string;
  rule_id: string;
  donem: string;
  tetiklenme_tarihi: string;
  devamsizlik_gun_sayisi: number;
  alici_guardian_id: string | null;
  kanal: AlertKanal;
  durum: AlertDurum;
  gonderim_tarihi: string | null;
  hata_mesaji: string | null;
  belge_path: string | null;
  iptal_notu: string | null;
  created_at: string;
}

const ATTENDANCE_ALERT_SELECT =
  'id,organization_id,child_id,rule_id,donem,tetiklenme_tarihi,devamsizlik_gun_sayisi,alici_guardian_id,kanal,durum,gonderim_tarihi,hata_mesaji,belge_path,iptal_notu,created_at';

function toAttendanceAlertRow(row: AttendanceAlertQueryRow): AttendanceAlertRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    childId: row.child_id,
    ruleId: row.rule_id,
    donem: row.donem,
    tetiklenmeTarihi: row.tetiklenme_tarihi,
    devamsizlikGunSayisi: row.devamsizlik_gun_sayisi,
    aliciGuardianId: row.alici_guardian_id,
    kanal: row.kanal,
    durum: row.durum,
    gonderimTarihi: row.gonderim_tarihi,
    hataMesaji: row.hata_mesaji,
    belgePath: row.belge_path,
    iptalNotu: row.iptal_notu,
    createdAt: row.created_at,
  };
}

export interface AlertRuleRow {
  id: string;
  organizationId: string;
  locationId: string | null;
  esikGunSayisi: number;
  sayimTipi: SayimTipi;
  bildirimTipi: AlertKanal;
  sablonId: string;
  sablonTip: SablonTip | null;
  aktif: boolean;
  createdAt: string;
  updatedAt: string;
}

interface AlertRuleQueryRow {
  id: string;
  organization_id: string;
  location_id: string | null;
  esik_gun_sayisi: number;
  sayim_tipi: SayimTipi;
  bildirim_tipi: AlertKanal;
  sablon_id: string;
  sablon_tip: SablonTip | null;
  aktif: boolean;
  created_at: string;
  updated_at: string;
}

const ALERT_RULE_SELECT =
  'id,organization_id,location_id,esik_gun_sayisi,sayim_tipi,bildirim_tipi,sablon_id,sablon_tip,aktif,created_at,updated_at';

function toAlertRuleRow(row: AlertRuleQueryRow): AlertRuleRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    locationId: row.location_id,
    esikGunSayisi: row.esik_gun_sayisi,
    sayimTipi: row.sayim_tipi,
    bildirimTipi: row.bildirim_tipi,
    sablonId: row.sablon_id,
    sablonTip: row.sablon_tip,
    aktif: row.aktif,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface AlertTemplateRow {
  id: string;
  organizationId: string;
  tip: SablonTip;
  icerik: string;
  createdAt: string;
  updatedAt: string;
}

interface AlertTemplateQueryRow {
  id: string;
  organization_id: string;
  tip: SablonTip;
  icerik: string;
  created_at: string;
  updated_at: string;
}

const ALERT_TEMPLATE_SELECT = 'id,organization_id,tip,icerik,created_at,updated_at';

function toAlertTemplateRow(row: AlertTemplateQueryRow): AlertTemplateRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    tip: row.tip,
    icerik: row.icerik,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ════════════════════════════════════════════════════════════════════
// Okuma — düz PostgREST select'ler (RLS zaten kapı).
// ════════════════════════════════════════════════════════════════════

export async function fetchAttendanceAlerts(orgId: string, durum?: AlertDurum): Promise<AttendanceAlertRow[]> {
  let query = supabase
    .from('attendance_alerts')
    .select(ATTENDANCE_ALERT_SELECT)
    .eq('organization_id', orgId)
    .order('created_at', { ascending: false });
  if (durum !== undefined) query = query.eq('durum', durum);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data as AttendanceAlertQueryRow[]).map(toAttendanceAlertRow);
}

// ════════════════════════════════════════════════════════════════════
// Görev 5 — zenginleştirilmiş liste sorgusu (yönetici uyarı ekranı +
// öğrenci detayı bölümü). `fetchAttendanceAlerts` (yukarıda) BOZULMAZ —
// bu ayrı bir fonksiyon ailesidir. Embed yönü PostgREST'in FK'yı takip
// ettiği doğal yöndür (attendance_alerts.child_id → children.id vb.,
// hepsi ÇOKA-BİR — tekil nesne döner, dizi DEĞİL).
//
// G94 — `attendance_alerts`in hem `children`e hem `attendance_alert_rules`e
// İKİŞER FK'sı var: basit (kısıt adları `attendance_alerts_child_id_fkey` /
// `attendance_alerts_rule_id_fkey`) + org izolasyonu için BİLİNÇLİ bileşik
// (`attendance_alerts_organization_id_child_id_fkey` / `attendance_alerts_
// organization_id_rule_id_fkey`, 20260816100000_g24_uyari_sema.sql). İpucusuz
// embed'de PostgREST hangi FK'nın izleneceğini seçemez → HTTP 300 (PGRST201)
// döner; bu yüzden aşağıdaki ATTENDANCE_ALERT_DETAY_SELECT'te `!kisit_adi`
// ipucu ZORUNLUDUR. Emsal: features/data-export/paketler.ts'teki `YOKLAMA_ATTENDANCE_ALERTS` sorgusu.
// ════════════════════════════════════════════════════════════════════
export interface AttendanceAlertDetayRow extends AttendanceAlertRow {
  cocukAdi: string;
  cocukSoyadi: string;
  kuralEsik: number;
  kuralSayimTipi: SayimTipi;
  kuralKanal: AlertKanal;
  kuralLocationId: string | null;
  aliciAdi: string | null;
  // Oturum 3 Opus Ö3-3 — resmî yazı önizlemesindeki [Sınıf]/[Kampüs Adı]
  // belirteçlerini GERÇEK değerle doldurmak için eklendi (yazi-onizleme-
  // dialog.tsx). `null` = çocuğun sınıfı/kampüsü YOK ya da RLS'in
  // erişimindeki embed sonucu boş döndü (savunmacı — aşağıdaki mapper notu).
  sinifAdi: string | null;
  kampusAdi: string | null;
}

interface AttendanceAlertDetayQueryRow extends AttendanceAlertQueryRow {
  // Ö3-3 (Oturum 3 Opus): `class_id`/`location_id` HAM FK'lar zaten
  // embed'deydi (kart §3.1 madde 1) — `classes(name)`/`locations(name)`
  // şimdi EKLENDİ (children İKİ FK'yı da doğrudan taşır, G20 lokasyon
  // kolonları backfill'i — 20260812100000_g20_lokasyon_kolonlar.sql:208-270).
  // manage-attendance-alerts/index.ts'teki `handleGenerateLetter` AYNI
  // embed'i yapar — istemci önizlemesi artık EF'in ürettiği GERÇEK belgeyle
  // aynı kaynaktan besleniyor, EK bir sorgu AÇILMADI.
  children: {
    first_name: string;
    last_name: string;
    class_id: string | null;
    classes: { name: string } | null;
    location_id: string | null;
    locations: { name: string } | null;
  } | null;
  attendance_alert_rules: {
    esik_gun_sayisi: number;
    sayim_tipi: SayimTipi;
    bildirim_tipi: AlertKanal;
    location_id: string | null;
  } | null;
  guardians: { full_name: string; phone: string } | null;
}

const ATTENDANCE_ALERT_DETAY_SELECT =
  `${ATTENDANCE_ALERT_SELECT},children!attendance_alerts_child_id_fkey(first_name,last_name,class_id,classes(name),location_id,locations(name)),` +
  `attendance_alert_rules!attendance_alerts_rule_id_fkey(esik_gun_sayisi,sayim_tipi,bildirim_tipi,location_id),` +
  `guardians(full_name,phone)`;

// ⚠ Embed'li satırlarda ilişki `null` gelebilir (silinmiş çocuk/veli —
// kural silinmez ama teorik savunma AYNI ilkeyle kapsanır) — mapper HER
// alanı savunmacı okur, çağıran (uyari-listesi.tsx) `null`/boş durumda
// yedek metin gösterir.
function toAttendanceAlertDetayRow(row: AttendanceAlertDetayQueryRow): AttendanceAlertDetayRow {
  return {
    ...toAttendanceAlertRow(row),
    cocukAdi: row.children?.first_name ?? '',
    cocukSoyadi: row.children?.last_name ?? '',
    kuralEsik: row.attendance_alert_rules?.esik_gun_sayisi ?? 0,
    kuralSayimTipi: row.attendance_alert_rules?.sayim_tipi ?? 'toplam',
    kuralKanal: row.attendance_alert_rules?.bildirim_tipi ?? row.kanal,
    kuralLocationId: row.attendance_alert_rules?.location_id ?? null,
    aliciAdi: row.guardians?.full_name ?? null,
    sinifAdi: row.children?.classes?.name ?? null,
    kampusAdi: row.children?.locations?.name ?? null,
  };
}

export async function fetchAttendanceAlertDetaylari(orgId: string, durumlar: AlertDurum[]): Promise<AttendanceAlertDetayRow[]> {
  const { data, error } = await supabase
    .from('attendance_alerts')
    .select(ATTENDANCE_ALERT_DETAY_SELECT)
    .eq('organization_id', orgId)
    .in('durum', durumlar)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as unknown as AttendanceAlertDetayQueryRow[]).map(toAttendanceAlertDetayRow);
}

// Öğrenci detayı bölümü (children/detail.tsx) — AYNI embed, `child_id`
// eşitliği, `created_at desc`. Ayrı bir SELECT sabiti AÇILMAZ (yukarıdaki
// ATTENDANCE_ALERT_DETAY_SELECT paylaşılır).
export async function fetchChildAlerts(orgId: string, childId: string): Promise<AttendanceAlertDetayRow[]> {
  const { data, error } = await supabase
    .from('attendance_alerts')
    .select(ATTENDANCE_ALERT_DETAY_SELECT)
    .eq('organization_id', orgId)
    .eq('child_id', childId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as unknown as AttendanceAlertDetayQueryRow[]).map(toAttendanceAlertDetayRow);
}

// devamsizlik_sayisi(p_child, p_tip, p_bugun) — YALNIZ 'toplam' (Ö-1 devri,
// Oturum 1 Opus incelemesi): 'ardisik' dalı ÇAĞIRANIN `attendance` RLS
// görünürlüğüne duyarlıdır (sınıfın TÜM üyelerinin kayıtlarını okuyarak
// "okul-günü kümesi" kurar — 20260816110000_g24_uyari_tarama.sql:81-95).
// Veli rolünün RLS'i yalnız KENDİ çocuğunun satırlarını gösterdiğinden
// ardışık seri veli bağlamında YANLIŞ ŞİŞER/kırılır; öğrenci detayı da
// (owner/admin/teacher) AYNI güvenli daldan geçer — tek bir fonksiyon iki
// yüzeyde de paylaşılır, `'ardisik'` bu dosyada HİÇ ÇAĞRILMAZ.
// `p_bugun: null` → fonksiyon içeride İstanbul takvim gününe düşer.
export async function fetchDevamsizlikSayisi(childId: string): Promise<number> {
  const { data, error } = await supabase.rpc('devamsizlik_sayisi', { p_child: childId, p_tip: 'toplam', p_bugun: null });
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}

export async function fetchAlertRules(orgId: string): Promise<AlertRuleRow[]> {
  const { data, error } = await supabase
    .from('attendance_alert_rules')
    .select(ALERT_RULE_SELECT)
    .eq('organization_id', orgId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as AlertRuleQueryRow[]).map(toAlertRuleRow);
}

export async function fetchAlertTemplates(orgId: string): Promise<AlertTemplateRow[]> {
  const { data, error } = await supabase
    .from('attendance_alert_templates')
    .select(ALERT_TEMPLATE_SELECT)
    .eq('organization_id', orgId)
    .order('tip', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as AlertTemplateQueryRow[]).map(toAlertTemplateRow);
}

// ════════════════════════════════════════════════════════════════════
// Yazma RPC'leri (Görev 3a) — hata `new Error(error.message)` (RPC
// literalleri kapalı sözlük, `mapAttendanceAlertError` tarafından tüketilir).
// ════════════════════════════════════════════════════════════════════

export async function cancelAttendanceAlert(input: CancelAlertInput): Promise<void> {
  const { error } = await supabase.rpc('cancel_attendance_alert', { p: input });
  if (error) throw new Error(error.message);
}

export async function saveAlertRules(input: AlertRulesPayloadInput): Promise<void> {
  const { error } = await supabase.rpc('save_alert_rules', { p: input });
  if (error) throw new Error(error.message);
}

export async function saveAlertTemplate(input: AlertTemplateInput): Promise<void> {
  const { error } = await supabase.rpc('save_alert_template', { p: input });
  if (error) throw new Error(error.message);
}

// ════════════════════════════════════════════════════════════════════
// EF çağrıları (Görev 3b) — `manage-attendance-alerts`. Hata `edgeErrorCode`
// (mevcut ortak yardımcı) — yeni bir yerel varyant YAZILMAZ.
// ════════════════════════════════════════════════════════════════════

// Dönüş: `documents` bucket'taki path (imzalı URL DEĞİL — `signAlertLetterUrl`
// çalışma anında üretir, `lottery-report`/`getLotteryMinutesUrl` doktrini AYNEN).
export async function generateAlertLetter(orgId: string, alertId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-attendance-alerts', {
    body: { action: 'generate-letter', organization_id: orgId, alert_id: alertId },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { path: string }).path;
}

export async function signAlertLetterUrl(orgId: string, alertId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-attendance-alerts', {
    body: { action: 'sign-letter-url', organization_id: orgId, alert_id: alertId },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { url: string }).url;
}

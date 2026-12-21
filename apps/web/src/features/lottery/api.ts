import {
  // G45 Faz 3 Görev 7 (E19) — LOTTERY_POSITIONS/DOGRUDAN_REASON_CODES/
  // HAVUZ_DISI_REASON_CODES artık BURADAN (değer) import edilip aşağıda
  // (§29 civarı) AYNI isimlerle YENİDEN İHRAÇ edilir — bkz. o bloğun kendi
  // yorumu.
  LOTTERY_POSITIONS,
  DOGRUDAN_REASON_CODES,
  HAVUZ_DISI_REASON_CODES,
  type ApplicationInput,
  type ApplicationStatus,
  type CriteriaV2Input,
  type LotteryStatus,
  type LotteryPositionValue,
  type DogrudanReasonCode,
  type HavuzDisiReasonCode,
  type PositionReasonCode,
} from '@shared/lottery';
import { turkishSearchVariants } from '@shared/turkish-search';
import { supabase } from '../../lib/supabase';
import { edgeErrorCode } from '../shared/edge-error';

// features/lottery/api.ts — Görev 10: /lottery/applications ekranının
// supabase katmanı. İş kuralı 5 SECURITY DEFINER RPC'sindedir (bkz.
// supabase/functions/manage-lottery/index.ts + supabase/migrations/
// 20260803140000_kura_islem_rpc.sql) — YAZMA hiç doğrudan applications/
// lotteries tablosuna gitmez, hep manage-lottery EF'ine (RLS bu beş tabloda
// YALNIZ SELECT — 20260803110000_kura_sema.sql §4, yazma policy'si HİÇ YOK).
// Okuma (fetchApplicationsPage/fetchPeriodLockStatus) doğrudan PostgREST —
// RLS zaten owner/admin dışındaki rolleri sıfır satıra daraltıyor
// (applications_select/lotteries_select, current_role in ('owner','admin')).
//
// Özellik (paket) bayrağı okuması bu katmanda YOKTUR: kura ekranları özelliği
// daima açık sayar; erişim yalnız rol/izin kapısına bağlıdır.

// ════════════════════════════════════════════════════════════════════
// G45 Faz 3 Görev 7 (E19) — konum/gerekçe kod sözlükleri (§4.2 CHECK'lerinin
// istemci ikizi) BURADAN packages/shared/src/lottery.ts'e TAŞINDI: G41 Kura
// v2 Görev 14'te "kart kapsamı apps/web yalnız" olduğundan burada
// tanımlanmışlardı, ama applicationV2Schema'nın (Görev 7'de shared'a taşındı)
// BUNLARA doğrudan bağımlı olması tek doğru kaynak ilkesi gereği ikisinin
// AYNI dosyada olmasını gerektirir. Bu satırlar tüketicilerini (application-
// form-dialog.tsx/messages.ts/results.tsx — hepsi '../api'den okur)
// DEĞİŞTİRMEDEN aynı isimleri YENİDEN İHRAÇ eder.
// ════════════════════════════════════════════════════════════════════
export { LOTTERY_POSITIONS, DOGRUDAN_REASON_CODES, HAVUZ_DISI_REASON_CODES };
export type { LotteryPositionValue, DogrudanReasonCode, HavuzDisiReasonCode, PositionReasonCode };

// application_family_groups.class_preference / application_class_requests.kind
// CHECK'lerinin istemci ikizleri.
export const CLASS_PREFERENCES = ['ayni', 'ayri', 'farketmez'] as const;
export type ClassPreferenceValue = (typeof CLASS_PREFERENCES)[number];

export const CLASS_REQUEST_KINDS = ['ayni', 'ayri'] as const;
export type ClassRequestKind = (typeof CLASS_REQUEST_KINDS)[number];

export const CLASS_REQUEST_SOURCES = ['veli', 'okul'] as const;
export type ClassRequestSource = (typeof CLASS_REQUEST_SOURCES)[number];

// ════════════════════════════════════════════════════════════════════
// G41 Kura v2 Görev 15 — kilit/tören kontrol sözlükleri (§3, §5.3 AYNEN
// RPC'lerin `in (...)` kapalı listeleriyle bire bir): unlock/reschedule
// gerekçe kodları (kamuya açık — Kilidi Aç/Ertele dialogları), salon
// entropi yöntemi (yedek tören paneli), tören evresi (`lotteries.
// ceremony_stage`, kamuya açık).
// ════════════════════════════════════════════════════════════════════
export const UNLOCK_REASON_CODES = ['gec_basvuru', 'geri_cekme', 'veri_duzeltme', 'kural_duzeltme', 'diger'] as const;
export type UnlockReasonCode = (typeof UNLOCK_REASON_CODES)[number];

export const RESCHEDULE_REASON_CODES = ['salon_gecikmesi', 'teknik_ariza', 'okul_karari', 'diger'] as const;
export type RescheduleReasonCode = (typeof RESCHEDULE_REASON_CODES)[number];

export const SALON_ENTROPY_METHODS = ['veli_secimi', 'zar', 'diger'] as const;
export type SalonEntropyMethod = (typeof SALON_ENTROPY_METHODS)[number];

export const CEREMONY_STAGES = ['bekliyor', 'baslatildi', 'beacon_bekleniyor', 'salon_girisi', 'cekildi'] as const;
export type CeremonyStage = (typeof CEREMONY_STAGES)[number];

// G20 Faz 5A — kampus HER ZAMAN opsiyonel SON parça, koşullu atlama kalıbı
// (children/classes/staff/fees/finance İLE AYNI ilke). applicationsAll TEK
// İSTİSNA DEĞİL (zaten AYRI/kısa bir "aile" anahtarı — invalidate çağrıları
// bu anahtarı bare kullanmaya devam eder, applications'ın kampus eklenmiş
// hâli bile önek eşleşmesiyle geçersiz kalır).
export const lotteryKeys = {
  all: (orgId: string) => ['org', orgId, 'lottery'] as const,
  applicationsAll: (orgId: string) => [...lotteryKeys.all(orgId), 'applications'] as const,
  applications: (orgId: string, filters: ApplicationFilters, cursor: ApplicationCursor | null, kampus?: string) =>
    kampus === undefined
      ? ([...lotteryKeys.applicationsAll(orgId), filters, cursor] as const)
      : ([...lotteryKeys.applicationsAll(orgId), filters, cursor, kampus] as const),
  // G45 Faz 3 Görev 8 düzeltme turu 1 (Bulgu 4) — tek başvuru (fetchApplication,
  // düzenleme rotası) için TEK anahtar fabrikası; routes/lottery/basvuru-
  // sihirbazi.tsx artık BU fonksiyonu tüketir (önceden elle kurulmuş bir
  // dizi literaliydi — Görev 10'un kayıt-sonrası invalidate'i bu satırı
  // BİREBİR tekrarlamak zorunda kalırdı, sessiz kaçırma riski).
  application: (orgId: string, applicationId: string) => [...lotteryKeys.all(orgId), 'application', applicationId] as const,
  // G45 Faz 3 Görev 11: kilit org geneli (RPC `location_id` yüklemi taşımaz)
  // — kampüs parametresi K-G45-16 ile kaldırıldı.
  lock: (orgId: string, period: string) => [...lotteryKeys.all(orgId), 'lock', period] as const,
  // Görev 11 — çekim/sonuç ekranları: lotteries dönem bazlı liste (draft/
  // drawn/approved hepsi), pool dönemin bekleyen (pending) başvuru SAYISI
  // (önizleme sayacı), results TEK kuranın asil+yedek satırları.
  lotteries: (orgId: string, period: string, kampus?: string) =>
    kampus === undefined
      ? ([...lotteryKeys.all(orgId), 'lotteries', period] as const)
      : ([...lotteryKeys.all(orgId), 'lotteries', period, kampus] as const),
  pool: (orgId: string, period: string, kampus?: string) =>
    kampus === undefined
      ? ([...lotteryKeys.all(orgId), 'pool', period] as const)
      : ([...lotteryKeys.all(orgId), 'pool', period, kampus] as const),
  results: (orgId: string, lotteryId: string) => [...lotteryKeys.all(orgId), 'results', lotteryId] as const,
  // G41 Görev 14 — Başvurular v2: aktif (locked/drawn/approved) kura kaydı
  // (kilit sonrası Aday Kartı/CSV aksiyonlarının verify_code+id kaynağı),
  // aile grubu detayı, bir başvurunun sınıf talepleri, dönemin grup/talep
  // picker'ları için "kısa" başvuru listesi, aday kartı (tekil/toplu).
  activeLottery: (orgId: string, period: string, kampus?: string) =>
    kampus === undefined
      ? ([...lotteryKeys.all(orgId), 'active-lottery', period] as const)
      : ([...lotteryKeys.all(orgId), 'active-lottery', period, kampus] as const),
  familyGroup: (orgId: string, familyGroupId: string) => [...lotteryKeys.all(orgId), 'family-group', familyGroupId] as const,
  classRequests: (orgId: string, applicationId: string) =>
    [...lotteryKeys.all(orgId), 'class-requests', applicationId] as const,
  periodApplicationsBrief: (orgId: string, period: string, kampus?: string) =>
    kampus === undefined
      ? ([...lotteryKeys.all(orgId), 'period-applications-brief', period] as const)
      : ([...lotteryKeys.all(orgId), 'period-applications-brief', period, kampus] as const),
  entryCardApplication: (orgId: string, applicationId: string) =>
    [...lotteryKeys.all(orgId), 'entry-card', 'application', applicationId] as const,
  entryCardLottery: (orgId: string, lotteryId: string) =>
    [...lotteryKeys.all(orgId), 'entry-card', 'lottery', lotteryId] as const,
  // G41 Görev 15 — kilit taahhüt kartının payload_hash'i (`lottery_
  // snapshots`, `lotteries`in KENDİ kolonu DEĞİL — bkz. fetchLotterySnapshotHash
  // yorumu); lock_no anahtara girer (yeniden kilitte AYRI bir kayıt/anahtar).
  lockSnapshot: (orgId: string, lotteryId: string, lockNo: number) =>
    [...lotteryKeys.all(orgId), 'lock-snapshot', lotteryId, lockNo] as const,
};

export interface ApplicationRow {
  id: string;
  period: string;
  childFirstName: string;
  childLastName: string;
  birthDate: string;
  gender: string | null;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string | null;
  priorityFlags: Record<string, boolean>;
  status: ApplicationStatus;
  note: string | null;
  createdAt: string;
  // G20 Faz 5A — kampüs kolonu (yalnız "Tüm kampüsler" + çok kampüste
  // gösterilir). Opsiyonel: mevcut test fixture'ları etkilenmesin.
  locationId?: string;
  // G26 Bölüm 4 Görev 3 (D6) — başvuru anındaki KVKK onayları (düzenleme
  // dialogunda geri gelir). locationId İLE AYNI gerekçeyle opsiyonel: DB
  // kolonu NOT NULL'dur (toApplicationRow HER ZAMAN dolu üretir), tip yalnız
  // mevcut test fixture'ları (APP_ROW_1/applicationRow() vb.) kırılmasın diye
  // gevşek. `consentAt` BİLEREK YOK — ekranda gösterilmiyor, veri
  // minimizasyonu (api.ts başlık yorumu, APPLICATION_LIST_SELECT).
  consentKvkkAydinlatma?: boolean;
  consentPhoto?: boolean;
  consentHealthData?: boolean;
  consentChannel?: 'panel' | 'paper';
  // G41 Görev 14 (§4.2) — v2 alanları. DB kolonu NOT NULL varsayılanlıdır
  // (`lottery_position default 'havuz'` vb.) — locationId İLE AYNI ihtiyatla
  // opsiyonel: mevcut test fixture'ları (applicationRow()) TAMAMI dolu üretir,
  // tip yalnız eski fixture'lar kırılmasın diye gevşek.
  lotteryPosition?: LotteryPositionValue;
  positionReasonCode?: PositionReasonCode | null;
  positionNote?: string | null;
  ageGroupKeyOverride?: string | null;
  specialEducation?: boolean;
  preferredClassIds?: string[];
  familyGroupId?: string | null;
}

interface ApplicationQueryRow {
  id: string;
  period: string;
  child_first_name: string;
  child_last_name: string;
  birth_date: string;
  gender: string | null;
  guardian_name: string;
  guardian_phone: string;
  guardian_email: string | null;
  priority_flags: Record<string, boolean>;
  status: ApplicationStatus;
  note: string | null;
  created_at: string;
  location_id: string;
  consent_kvkk_aydinlatma: boolean;
  consent_photo: boolean;
  consent_health_data: boolean;
  consent_channel: 'panel' | 'paper';
  lottery_position: LotteryPositionValue;
  position_reason_code: PositionReasonCode | null;
  position_note: string | null;
  age_group_key_override: string | null;
  special_education: boolean;
  preferred_class_ids: string[] | null;
  family_group_id: string | null;
}

const APPLICATION_LIST_SELECT =
  'id,period,child_first_name,child_last_name,birth_date,gender,guardian_name,guardian_phone,guardian_email,priority_flags,status,note,created_at,location_id,consent_kvkk_aydinlatma,consent_photo,consent_health_data,consent_channel,' +
  'lottery_position,position_reason_code,position_note,age_group_key_override,special_education,preferred_class_ids,family_group_id';

function toApplicationRow(row: ApplicationQueryRow): ApplicationRow {
  return {
    id: row.id,
    period: row.period,
    childFirstName: row.child_first_name,
    childLastName: row.child_last_name,
    birthDate: row.birth_date,
    gender: row.gender,
    guardianName: row.guardian_name,
    guardianPhone: row.guardian_phone,
    guardianEmail: row.guardian_email,
    priorityFlags: row.priority_flags,
    status: row.status,
    note: row.note,
    createdAt: row.created_at,
    locationId: row.location_id,
    consentKvkkAydinlatma: row.consent_kvkk_aydinlatma,
    consentPhoto: row.consent_photo,
    consentHealthData: row.consent_health_data,
    consentChannel: row.consent_channel,
    lotteryPosition: row.lottery_position,
    positionReasonCode: row.position_reason_code,
    positionNote: row.position_note,
    ageGroupKeyOverride: row.age_group_key_override,
    specialEducation: row.special_education,
    preferredClassIds: row.preferred_class_ids ?? [],
    familyGroupId: row.family_group_id,
  };
}

export interface ApplicationFilters {
  period: string;
  status: ApplicationStatus | null;
  search: string;
}

export interface ApplicationCursor {
  createdAt: string;
  id: string;
}

export interface ApplicationPage {
  rows: ApplicationRow[];
  nextCursor: ApplicationCursor | null;
}

const APPLICATION_PAGE_SIZE = 25;

// children/api.ts'teki escapeOrFilterValue İLE AYNI gerekçe (PostgREST or()
// mantık ağacı virgülü yeni koşul sanır) — o dosya bu yardımcıyı export
// ETMEDİĞİNDEN burada AYNEN kopyalanır (tek tüketicili küçük yardımcılar
// paylaşılan bir modüle taşınmaz).
function escapeOrFilterValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

// turkishSearchVariants — TEK kaynak artık `@shared/turkish-search` (Aşama
// 13 Görev 10; önceden bu dosyada children/api.ts'in AYNI kopyasıydı,
// gerekçe orada).

// Keyset (cursor) sayfalama — children/api.ts'teki fetchChildrenPage İLE
// AYNI kalıp (`order by created_at desc, id desc`). filters.period ZORUNLU
// (dönem seçici her zaman bir değer taşır, route hiçbir zaman period=null
// sorgu atmaz). filters.status opsiyonel eq(); filters.search opsiyonel.
//
// (REVİZYON 2026-08-02, teknik-mimari §10.2) Türkçe İ/ı arama kuralının İLK
// istemci uygulaması: Postgres `ilike` ASCII katlama yapar ("İREM" sunucu
// tarafında "irem" ile HER ZAMAN eşleşmeyebilir) — bu yüzden sunucu `ilike`
// sorgusunun döndürdüğü SAYFA istemcide `toLocaleLowerCase('tr')` ile ikinci
// kez süzülür. (REVİZYON 2026-08-03, Aşama 12 Görev 14a — G10 kurtarma)
// `turkishSearchVariants` sunucu sorgusuna İ/ı varyant desenlerini de OR'lar
// (yukarı bkz.) — ASCII "irem" araması artık "İrem" satırını SUNUCU tarafında
// da bulur; kalan istemci ikincil filtresi yalnız SIRALAMA/gösterim için ek
// bir daraltmadır, artık TEK kurtarma katmanı DEĞİLDİR. Kalıcı/genel çözüm
// (`tr-TR-x-icu` collation, i-ailesi DIŞINDAKİ tüm Türkçe harfleri de kapsar)
// arama hacmi büyüyünce §19 kararıyla hâlâ değerlendirilebilir. `nextCursor`
// HER ZAMAN ham sunucu sayfasından
// (`allRows`) kurulur — ikincil filtre sayfalama İLERLEMESİNİ ETKİLEMEZ,
// yalnız o sayfada GÖSTERİLEN satırları daraltır (bir sayfa 25'ten AZ
// gösterilen satır dönebilir, halbuki nextCursor dolu olabilir — kullanıcı
// "Daha Fazla Yükle"ye basarak devam eder).
export async function fetchApplicationsPage(
  orgId: string,
  filters: ApplicationFilters,
  cursor: ApplicationCursor | null,
  locationId?: string,
): Promise<ApplicationPage> {
  let query = supabase
    .from('applications')
    .select(APPLICATION_LIST_SELECT)
    .eq('organization_id', orgId)
    .is('deleted_at', null)
    .eq('period', filters.period);

  if (locationId) {
    query = query.eq('location_id', locationId);
  }

  if (filters.status) {
    query = query.eq('status', filters.status);
  }

  const search = filters.search.trim();
  if (search) {
    const clauses = turkishSearchVariants(search).flatMap((variant) => {
      const q = escapeOrFilterValue(variant);
      return [`child_first_name.ilike."%${q}%"`, `child_last_name.ilike."%${q}%"`];
    });
    query = query.or(clauses.join(','));
  }

  if (cursor) {
    query = query.or(
      `created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`,
    );
  }

  const { data, error } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(APPLICATION_PAGE_SIZE);
  if (error) throw new Error(error.message);

  // `unknown` köprüsü — children/api.ts'teki AYNI gerekçe (Database generic'i
  // olmadan kurulu istemci, şema bilgisi olmadan kardinaliteyi bilemez).
  const allRows = (data as unknown as ApplicationQueryRow[]).map(toApplicationRow);
  const last = allRows[allRows.length - 1];
  const nextCursor: ApplicationCursor | null =
    allRows.length === APPLICATION_PAGE_SIZE && last ? { createdAt: last.createdAt, id: last.id } : null;

  const rows = search
    ? allRows.filter((row) => {
        const haystack = `${row.childFirstName} ${row.childLastName}`.toLocaleLowerCase('tr');
        return haystack.includes(search.toLocaleLowerCase('tr'));
      })
    : allRows;

  return { rows, nextCursor };
}

// G45 Faz 3 (E20) — düzenleme rotası adresten açıldığında (ya da sayfa
// yenilendiğinde) TEK başvuruyu getirir. Bugüne kadar veri liste satırından
// (routes/lottery/applications.tsx'in dialogDefaultValues eşlemesi) PROP
// olarak geliyordu — `/lottery/applications/:applicationId/duzenle` adresi
// ELLE yazıldığında ya da sayfa YENİLENDİĞİNDE liste satırı henüz BELLEKTE
// olmadığından form BOŞ doğardı. `.is('deleted_at', null)` — applications
// tablosuna değen HER sorgu (yukarıdaki fetchApplicationsPage dahil,
// fetchPendingApplicationsBrief/fetchApplicationPoolCount/fetchHavuzDisi
// Applications) AYNI filtreyi taşır; silinmiş bir başvuru düzenleme
// rotasında da "bulunamadı" (null) dönmeli, listede görünmediği hâlde
// dolaylı yoldan görünür OLMAMALI. `.eq('organization_id', orgId)` RLS'in
// ÜZERİNE AÇIK bir ikinci savunma katmanı (fetchApplicationsPage İLE AYNI
// ihtiyat — RLS arka kapı değildir). `toApplicationRow` — yukarıdaki
// fetchApplicationsPage'in KULLANDIĞI AYNI dosya-yerel eşleyici, KOPYALANMAZ.
export async function fetchApplication(orgId: string, applicationId: string): Promise<ApplicationRow | null> {
  const { data, error } = await supabase
    .from('applications')
    .select(APPLICATION_LIST_SELECT)
    .eq('organization_id', orgId)
    .eq('id', applicationId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toApplicationRow(data as unknown as ApplicationQueryRow) : null;
}

// Kura kilidi UX'i (§7.2b; G41 Görev 14 — 'locked' eklendi): dönemin
// locked/drawn/approved bir lottery'si VARSA başvuru listesi kilitlenir
// (server save_application/save_family_group/save_class_request/withdraw
// RPC'leri ZATEN 'locked' dahil reddeder — spec §3, 20260829140000_
// g41_tanim_rpc.sql'in her kapısı `status in ('locked','drawn','approved')`
// kontrol eder; bu sorgu yalnız EKRANIN ÖNCEDEN söylemesi için, tek kaynak
// DEĞİL). AYNI `locked` bayrağı Aday Kartı/CSV aksiyonlarının da kapısıdır
// (entry'ler TAM BU ÜÇ durumda VAR OLABİLİR — lottery_entries kilit
// artefaktı). `lotteries_select` RLS'i zaten owner/admin dışını sıfır satıra
// daraltıyor.
//
// G45 Faz 3 Görev 11: kilit org geneli (RPC `location_id` yüklemi taşımaz)
// — kampüs parametresi K-G45-16 ile kaldırıldı.
export async function fetchPeriodLockStatus(orgId: string, period: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('lotteries')
    .select('id')
    .eq('organization_id', orgId)
    .eq('period', period)
    .in('status', ['locked', 'drawn', 'approved'])
    .limit(1);
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

// G41 Görev 14 — Aday Kartı/CSV dışa aktarım aksiyonlarının verify_code+id
// kaynağı. fetchPeriodLockStatus İLE AYNI üç durumlu küme ('locked','drawn',
// 'approved') ama AYRI bir sorgu (ayrı endişe: biri boole "kilitli mi",
// diğeri "hangi kura" — birini diğerine dönüştürmek gereksiz bir bağımlılık
// kurardı). Dönem başına en fazla TEK aktif (draft-dışı) kura VARDIR (Aşama
// 12 dersi — lotteries_org_period_active_uq kısmi unique index), `limit(1)`
// bu varsayımı YANSITIR, ZORLAMAZ.
export interface ActiveLotteryRow {
  id: string;
  verifyCode: string | null;
}

interface ActiveLotteryQueryRow {
  id: string;
  verify_code: string | null;
}

export async function fetchActiveLottery(
  orgId: string,
  period: string,
  locationId?: string,
): Promise<ActiveLotteryRow | null> {
  let query = supabase
    .from('lotteries')
    .select('id,verify_code')
    .eq('organization_id', orgId)
    .eq('period', period)
    .in('status', ['locked', 'drawn', 'approved']);
  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  const { data, error } = await query.order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const row = data as unknown as ActiveLotteryQueryRow;
  return { id: row.id, verifyCode: row.verify_code };
}

// manage-lottery EF'i TÜM aksiyonlarda `json(200, { data })` sarmalı döner
// (supabase/functions/manage-lottery/index.ts) — manage-fees İLE AYNI TEK
// sarmal kalıbı.
//
// G41 Görev 14 (§4.2) — v2 form her zaman TAM SET gönderir (RPC'nin "anahtar
// yoksa KORU" semantiği UPDATE'te BAŞKA çağıranlar — ör. ileride veli-taraflı
// bir kısmi güncelleme — için vardır; BU form v1'in "her save tam formu
// yeniden gönderir" alışkanlığını AYNEN sürdürür, kart brief'i AYNEN).
export interface ApplicationInputV2 {
  lotteryPosition: LotteryPositionValue;
  // `PositionReasonCode` (DOGRUDAN_REASON_CODES ∪ HAVUZ_DISI_REASON_CODES)
  // DEĞİL BİLEREK `string` — geçerli küme lotteryPosition'a göre DEĞİŞİR
  // (FINAL düzeltme, Minor #7 — bayat yorum: bu çapraz-alan kuralı artık
  // `packages/shared/src/lottery.ts`'in `refinePositionRules`'ında yaşar,
  // `applicationV2Schema`'nın superRefine'ı ONU çağırır; tek bir statik
  // union burada bu bağımlılığı ifade edemezdi). RPC zaten kendi CHECK'ini
  // bağımsız uygular.
  positionReasonCode: string | null;
  positionNote: string | null;
  ageGroupKeyOverride: string | null;
  specialEducation: boolean;
  preferredClassIds: string[];
  // G114 Koşu D (C15 / KK17) — kampüs: yalnız birden çok AKTİF kampüslü okulda ve dolu iken
  // gönderilir; tek kampüste verilmez, payload'a `location_id` anahtarı HİÇ girmez (sunucu tek
  // kampüsü kendisi damgalar). `@shared/lottery` applicationV2Schema'nın alanı DEĞİL — sihirbaz
  // kampüsü host durumunda ayrıca tutar.
  locationId?: string;
}

// save_application RPC'si TEK fonksiyonda üç davranış taşır (p.action:
// 'save'|'withdraw') — EF'in KENDİ üst-seviye `action`'ı ('save_application')
// HER ZAMAN AYNI kalır (ACTION_RPC eşlemesi save_application→save_application),
// içteki payload.action save/withdraw'ı ayrıştırır. saveApplication/
// withdrawApplication BU YÜZDEN aynı EF action adını paylaşır, yalnız
// payload.action farklıdır.
export async function saveApplication(
  orgId: string,
  input: ApplicationInput & ApplicationInputV2 & { applicationId?: string | null },
): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: {
      action: 'save_application',
      payload: {
        organization_id: orgId,
        action: 'save',
        application_id: input.applicationId ?? null,
        period: input.period,
        child_first_name: input.childFirstName,
        child_last_name: input.childLastName,
        birth_date: input.birthDate,
        gender: input.gender ?? null,
        guardian_name: input.guardianName,
        guardian_phone: input.guardianPhone,
        guardian_email: input.guardianEmail || null,
        priority_flags: input.priorityFlags ?? {},
        note: input.note || null,
        // G26 Bölüm 4 Görev 3 (D6) — başvuru anındaki KVKK onayları.
        // `consent_at` GÖNDERİLMEZ — sunucu damgalar (save_application RPC'si).
        consent_kvkk_aydinlatma: input.consentKvkkAydinlatma ?? false,
        consent_photo: input.consentPhoto ?? false,
        consent_health_data: input.consentHealthData ?? false,
        consent_channel: input.consentChannel ?? 'panel',
        // G41 Görev 14 (§4.2) — v2 alanları, HER ZAMAN gönderilir (TAM SET).
        lottery_position: input.lotteryPosition,
        position_reason_code: input.positionReasonCode,
        position_note: input.positionNote,
        age_group_key_override: input.ageGroupKeyOverride,
        special_education: input.specialEducation,
        preferred_class_ids: input.preferredClassIds,
        // G114 Koşu D (C15 / KK17) — yalnız seçilmişse; save_application `p->>'location_id'`
        // erişim kapısından (current_location_ids) geçirir, güncellemede coalesce uygular.
        ...(input.locationId ? { location_id: input.locationId } : {}),
      },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: string }).data;
}

export async function withdrawApplication(orgId: string, applicationId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: {
      action: 'save_application',
      payload: { organization_id: orgId, action: 'withdraw', application_id: applicationId },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: string }).data;
}

// ════════════════════════════════════════════════════════════════════
// G41 Kura v2 Görev 14 — aile grubu / sınıf talebi / aday kartı katmanı
// (§4.2, §4.6, §6.1). save_family_group/save_class_request/get_entry_card
// AYNI manage-lottery EF sarmalayıcısı üzerinden (saveApplication İLE AYNI
// `json(200,{data})` kalıbı); fetchFamilyGroup/fetchClassRequests/
// fetchPeriodApplicationsBrief DOĞRUDAN PostgREST (RLS zaten `lottery.manage`
// + lokasyon + org daraltır — 20260829100000_g41_basvuru_sema.sql §5).
// ════════════════════════════════════════════════════════════════════

export type FamilyGroupAction = 'create' | 'join' | 'leave' | 'update' | 'delete';

export interface SaveFamilyGroupInput {
  action: FamilyGroupAction;
  // create/join/leave — hedef başvuru.
  applicationId?: string;
  // join/update/delete — hedef grup.
  familyGroupId?: string;
  // create/update — RPC'nin kendi varsayımlarıyla AYNI (draw_together=true,
  // class_preference='ayni') istemci tarafında da varsayılan verilir; diğer
  // aksiyonlarda RPC bu alanları OKUMAZ, göndermek ZARARSIZDIR.
  drawTogether?: boolean;
  classPreference?: ClassPreferenceValue;
  note?: string | null;
}

// Dönüş: application_family_groups.id (create/join/update/delete HEPSİ grup
// id'sini döner — save_family_group RPC'sinin `returns uuid` sözleşmesi).
export async function saveFamilyGroup(orgId: string, input: SaveFamilyGroupInput): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: {
      action: 'save_family_group',
      payload: {
        organization_id: orgId,
        action: input.action,
        ...(input.applicationId ? { application_id: input.applicationId } : {}),
        ...(input.familyGroupId ? { family_group_id: input.familyGroupId } : {}),
        draw_together: input.drawTogether ?? true,
        class_preference: input.classPreference ?? 'ayni',
        note: input.note || null,
      },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: string }).data;
}

export type ClassRequestAction = 'upsert' | 'delete';

export interface SaveClassRequestInput {
  action: ClassRequestAction;
  applicationId: string;
  otherApplicationId: string;
  // upsert ZORUNLU; delete'te RPC okumaz.
  kind?: ClassRequestKind;
  // KONTROLÖR EKİ (task-14-brief) — source HER ZAMAN AÇIKÇA gönderilir:
  // personel ekranından varsayılan 'okul', "veli talebi" işaretlenirse
  // 'veli'. Bu yüzden burada opsiyonel DEĞİL — çağıran (sinif-talebi-dialog)
  // HER ZAMAN bir değer verir, sessiz bir RPC varsayılanına GÜVENİLMEZ.
  source: ClassRequestSource;
  note?: string | null;
}

// Dönüş: application_class_requests.id (upsert) / kanonik-düşük application_id
// (delete — save_class_request RPC'sinin delete dalı `return v_lo` yapar).
export async function saveClassRequest(orgId: string, input: SaveClassRequestInput): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: {
      action: 'save_class_request',
      payload: {
        organization_id: orgId,
        action: input.action,
        application_id: input.applicationId,
        other_application_id: input.otherApplicationId,
        source: input.source,
        note: input.note || null,
        ...(input.action === 'upsert' ? { kind: input.kind } : {}),
      },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: string }).data;
}

export interface EntryCardRow {
  applicationId: string;
  candidateNo: number;
  ageGroupKey: string;
  position: 'havuz' | 'dogrudan';
  nonce: string;
  accessCode: string;
}

interface EntryCardQueryRow {
  application_id: string;
  candidate_no: number;
  age_group_key: string;
  position: 'havuz' | 'dogrudan';
  nonce: string;
  access_code: string;
}

// get_entry_card — tekil (`{applicationId}`) ya da toplu (`{lotteryId}`) mod
// (TAM olarak biri; RPC ikisi de/hiçbiri verilmezse `gecersiz_girdi` fırlatır).
// aal2 kapısı RPC İÇİNDE (§4.6 B3) — bu fonksiyon EK bir kontrol YAPMAZ,
// EF hatasını olduğu gibi `edgeErrorCode` ile taşır ('yetkisiz' aal1
// oturumda döner). TK-I — entries YOKSA hata FIRLAMAZ, boş dizi döner.
export async function getEntryCard(
  orgId: string,
  target: { applicationId: string } | { lotteryId: string },
): Promise<EntryCardRow[]> {
  const payload: Record<string, unknown> = { organization_id: orgId };
  if ('applicationId' in target) {
    payload.application_id = target.applicationId;
  } else {
    payload.lottery_id = target.lotteryId;
  }
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: { action: 'entry_card', payload },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  const entries = (data as { data: { entries: EntryCardQueryRow[] } }).data.entries;
  return entries.map((row) => ({
    applicationId: row.application_id,
    candidateNo: row.candidate_no,
    ageGroupKey: row.age_group_key,
    position: row.position,
    nonce: row.nonce,
    accessCode: row.access_code,
  }));
}

export interface FamilyGroupMember {
  applicationId: string;
  childFirstName: string;
  childLastName: string;
}

export interface FamilyGroupDetail {
  id: string;
  period: string;
  drawTogether: boolean;
  classPreference: ClassPreferenceValue;
  note: string | null;
  members: FamilyGroupMember[];
}

interface FamilyGroupQueryRow {
  id: string;
  period: string;
  draw_together: boolean;
  class_preference: ClassPreferenceValue;
  note: string | null;
}

interface FamilyGroupMemberQueryRow {
  id: string;
  child_first_name: string;
  child_last_name: string;
}

// İKİ ayrı sorgu (grup satırı + üye başvuruları) — application_class_requests
// İLE AYNI gerekçeyle (api.ts başlık yorumu, sinif-talebi bölümü) çok-FK
// embed hint'ine bağımlı KIRILGAN bir PostgREST sorgusu KURULMAZ. Grup
// YOKSA (silinmiş/erişim dışı) `null` döner — çağıran (aile-grubu-dialog)
// "grup yok" durumuna düşer.
export async function fetchFamilyGroup(orgId: string, familyGroupId: string): Promise<FamilyGroupDetail | null> {
  const { data: groupData, error: groupError } = await supabase
    .from('application_family_groups')
    .select('id,period,draw_together,class_preference,note')
    .eq('organization_id', orgId)
    .eq('id', familyGroupId)
    .maybeSingle();
  if (groupError) throw new Error(groupError.message);
  if (!groupData) return null;
  const group = groupData as unknown as FamilyGroupQueryRow;

  const { data: memberData, error: memberError } = await supabase
    .from('applications')
    .select('id,child_first_name,child_last_name')
    .eq('organization_id', orgId)
    .eq('family_group_id', familyGroupId)
    .order('child_first_name', { ascending: true });
  if (memberError) throw new Error(memberError.message);
  const members = (memberData as unknown as FamilyGroupMemberQueryRow[]).map((row) => ({
    applicationId: row.id,
    childFirstName: row.child_first_name,
    childLastName: row.child_last_name,
  }));

  return {
    id: group.id,
    period: group.period,
    drawTogether: group.draw_together,
    classPreference: group.class_preference,
    note: group.note,
    members,
  };
}

export interface ClassRequestRow {
  id: string;
  applicationId: string;
  otherApplicationId: string;
  kind: ClassRequestKind;
  source: ClassRequestSource;
  note: string | null;
}

interface ClassRequestQueryRow {
  id: string;
  application_id: string;
  other_application_id: string;
  kind: ClassRequestKind;
  source: ClassRequestSource;
  note: string | null;
}

// Bir başvurunun TÜM talepleri — kanonik `application_id < other_application_id`
// sırasından BAĞIMSIZ (bu başvuru hangi taraftaysa), `.or()` ile iki yönlü
// arama (sinif-talebi-dialog karşı tarafın adını AYRI bir isim-sorgusuyla,
// fetchApplicationsByIds, çözer — application_class_requests_select RLS'i
// TEK BİR FK yönünü kontrol ettiğinden çift-FK embed hint'i KURULMAZ, yukarı
// fetchFamilyGroup yorumuyla AYNI gerekçe).
export async function fetchClassRequests(orgId: string, applicationId: string): Promise<ClassRequestRow[]> {
  const { data, error } = await supabase
    .from('application_class_requests')
    .select('id,application_id,other_application_id,kind,source,note')
    .eq('organization_id', orgId)
    .or(`application_id.eq.${applicationId},other_application_id.eq.${applicationId}`)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as unknown as ClassRequestQueryRow[]).map((row) => ({
    id: row.id,
    applicationId: row.application_id,
    otherApplicationId: row.other_application_id,
    kind: row.kind,
    source: row.source,
    note: row.note,
  }));
}

export interface ApplicationBriefRow {
  id: string;
  childFirstName: string;
  childLastName: string;
  guardianName: string;
  guardianPhone: string;
  familyGroupId: string | null;
}

interface ApplicationBriefQueryRow {
  id: string;
  child_first_name: string;
  child_last_name: string;
  guardian_name: string;
  guardian_phone: string;
  family_group_id: string | null;
}

// Dönemin BEKLEYEN (pending) başvurularının "kısa" listesi — aile grubu
// picker'ı (aile-grubu-dialog: aday.familyGroupId===null olanlar) VE sınıf
// talebi picker'ı (sinif-talebi-dialog: kendisi HARİÇ tümü) TEK bu sorguyu
// paylaşır, filtre KENDİ bileşeninde uygulanır (iki AYRI sorgu yerine).
export async function fetchPendingApplicationsBrief(
  orgId: string,
  period: string,
  locationId?: string,
): Promise<ApplicationBriefRow[]> {
  let query = supabase
    .from('applications')
    .select('id,child_first_name,child_last_name,guardian_name,guardian_phone,family_group_id')
    .eq('organization_id', orgId)
    .eq('period', period)
    .eq('status', 'pending')
    .is('deleted_at', null);
  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  const { data, error } = await query.order('child_first_name', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as unknown as ApplicationBriefQueryRow[]).map((row) => ({
    id: row.id,
    childFirstName: row.child_first_name,
    childLastName: row.child_last_name,
    guardianName: row.guardian_name,
    guardianPhone: row.guardian_phone,
    familyGroupId: row.family_group_id,
  }));
}

// Belirli id kümesi için ad/telefon — aday-karti'nin TOPLU modu (get_entry_card
// isim döndürmez, TK-I/E2 veri minimizasyonu) VE sinif-talebi-dialog'un karşı
// taraf adları (yukarı fetchClassRequests yorumu) TEK bu sorguyu paylaşır.
// Boş id dizisiyle çağrılırsa sorgu HİÇ atılmaz (gereksiz round-trip yok).
export async function fetchApplicationsByIds(orgId: string, applicationIds: string[]): Promise<ApplicationBriefRow[]> {
  if (applicationIds.length === 0) return [];
  const { data, error } = await supabase
    .from('applications')
    .select('id,child_first_name,child_last_name,guardian_name,guardian_phone,family_group_id')
    .eq('organization_id', orgId)
    .in('id', applicationIds);
  if (error) throw new Error(error.message);
  return (data as unknown as ApplicationBriefQueryRow[]).map((row) => ({
    id: row.id,
    childFirstName: row.child_first_name,
    childLastName: row.child_last_name,
    guardianName: row.guardian_name,
    guardianPhone: row.guardian_phone,
    familyGroupId: row.family_group_id,
  }));
}

// G41 Kura v2 Görev 15 — ceremony_notes'un OPSİYONEL alt-alanları (§4.1'in
// `save_lottery` yorumu AYNEN; criteria İLE AYNI ilke: anahtar adları
// DB/RPC'nin okuduğu snake_case'tir — bu blok saklandığı gibi geçirilir,
// ayrı bir camelCase katmanı YOK). `save_lottery` yalnız GÖNDERİLEN
// anahtarlara dokunur (§3 allowlist) — form BOŞ bırakılan alt-alanları HİÇ
// göndermez (bkz. lottery-form-dialog.tsx ceremonyNotesPayload).
export interface LotteryCeremonyNotesInput {
  kesin_kayit_baslangic?: string;
  kesin_kayit_bitis?: string;
  yedek_cagirma_bitis?: string;
  itiraz_suresi_gun?: number;
  onaylayan_unvan?: string;
}

// save_lottery v2 (§4.1/§3) — `planned_date` İSTEMCİDEN GÖNDERİLEMEZ (sunucu
// `ceremony_at`ten türetir, RPC göndeliyse `gecersiz_girdi` fırlatır);
// `quota`/`reserve_count` de İSTEMCİDEN GELMEZ (criteria.age_groups
// toplamından sunucuda hesaplanır). CREATE modunda title/period/ceremony_at/
// criteria HEPSİ zorunlu (draft'ta tüm alanlar allowlist'te) — bu fonksiyon
// bu görevde YALNIZ CREATE için çağrılır (lottery-form-dialog.tsx); UPDATE
// (locked'ta commission_members/ceremony_notes düzenleme) bu görevin
// kapsamı DIŞI (rapora işlendi — v2.1 iyileştirmesi).
export interface SaveLotteryV2Input {
  title: string;
  period: string;
  // ISO 8601 (`Date.toISOString()`) — sunucu timestamptz'ye cast eder.
  ceremonyAt: string;
  criteria: CriteriaV2Input;
  commissionMembers: string[];
  ceremonyNotes?: LotteryCeremonyNotesInput;
  // G114 Koşu D (C15 / KK17) — kampüs: YALNIZ oluşturmada (saveLottery) ve çok kampüslü okulda
  // kullanılır; updateDraftLottery bu alanı KULLANMAZ (düzenlemede kampüs değişmez), tek
  // kampüste de verilmez.
  locationId?: string;
}

export async function saveLottery(orgId: string, input: SaveLotteryV2Input): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: {
      action: 'save_lottery',
      payload: {
        organization_id: orgId,
        lottery_id: null,
        title: input.title,
        period: input.period,
        ceremony_at: input.ceremonyAt,
        criteria: input.criteria,
        commission_members: input.commissionMembers,
        // G114 Koşu D (C15 / KK17) — save_lottery `p ? 'location_id'` yalnız anahtar VARSA
        // okur; tek kampüste anahtar hiç konmaz (create'te sunucu trigger'ı damgalar).
        ...(input.locationId ? { location_id: input.locationId } : {}),
        ...(input.ceremonyNotes && Object.keys(input.ceremonyNotes).length > 0
          ? { ceremony_notes: input.ceremonyNotes }
          : {}),
      },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: string }).data;
}

// G58 Görev A1 — DRAFT kurada tam-form güncelleme. TK-A
// (20260829140000_g41_tanim_rpc.sql:47-52): draft'ta title/period/ceremony_at/criteria HER
// ÇAĞRIDA ZORUNLU — payload saveLottery ile BİREBİR, yalnız `lottery_id`
// dolu. locked/approved kurada bu fonksiyon ÇAĞRILMAZ (o dallar için
// saveLotteryMeta — TK-A "anahtar yoksa dokunma" semantiği).
export async function updateDraftLottery(orgId: string, lotteryId: string, input: SaveLotteryV2Input): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: {
      action: 'save_lottery',
      payload: {
        organization_id: orgId,
        lottery_id: lotteryId,
        title: input.title,
        period: input.period,
        ceremony_at: input.ceremonyAt,
        criteria: input.criteria,
        commission_members: input.commissionMembers,
        ...(input.ceremonyNotes && Object.keys(input.ceremonyNotes).length > 0
          ? { ceremony_notes: input.ceremonyNotes }
          : {}),
      },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: string }).data;
}

// ════════════════════════════════════════════════════════════════════
// Görev 11 — /lottery/draw + /lottery/results ekranlarının katmanı.
// ════════════════════════════════════════════════════════════════════

// G41 Kura v2 Görev 15 — v1 satırlar (§3 "v1 salt-okunur") criteria.version
// ALANI TAŞIMAZ; bu ekranın YAZDIĞI/OLUŞTURDUĞU her kura v2'dir (criteria
// HER ZAMAN bu şekli taşır) — eski bir v1 taslağı OKUNURSA (kilit/tören
// akışı zaten RPC'de `gecersiz_durum`'la reddeder, TK-B) bu tip yine de
// GENİŞ tutulur ki `toLotteryRow` HİÇBİR ZAMAN throw ETMESİN.
export type LotteryCriteria = CriteriaV2Input | { version?: undefined; tiers: string[][]; tieNote: string | null };

export interface LotteryRow {
  id: string;
  period: string;
  title: string;
  quota: number;
  reserveCount: number;
  criteria: LotteryCriteria;
  status: LotteryStatus;
  seedHash: string | null;
  seed: string | null;
  resultHash: string | null;
  verifyCode: string | null;
  lockedAt: string | null;
  drawnAt: string | null;
  approvedAt: string | null;
  minutesUrl: string | null;
  createdAt: string;
  // G30 Faz 5/D — opsiyonel (NULL = geri sayım gösterilmez). v2'de `ceremony_
  // at`ten SUNUCUDA türetilir (save_lottery yorumu) — hâlâ ayrı bir sütun.
  plannedDate: string | null;
  // G41 Görev 15 (§4.1) — tüm alanlar OPSİYONEL: mevcut test fixture'ları
  // (tests/routes/lottery-results.test.tsx — bu görevin KAPSAMI DIŞI,
  // results.tsx'e dokunulmaz) bu alanları HİÇ set etmez; ApplicationRow'un
  // locationId İLE AYNI ihtiyat (api.ts dosya başı emsali).
  ceremonyAt?: string | null;
  ceremonyStage?: CeremonyStage;
  lockNo?: number;
  unlockCount?: number;
  beaconChain?: string | null;
  beaconRound?: number | null;
  rulesHash?: string | null;
  assignmentHash?: string | null;
  commissionMembers?: string[] | null;
  ceremonyNotes?: LotteryCeremonyNotesInput | null;
  publicUntil?: string | null;
  drawFailedAt?: string | null;
}

interface LotteryQueryRow {
  id: string;
  period: string;
  title: string;
  quota: number;
  reserve_count: number;
  criteria: LotteryCriteria | null;
  status: LotteryStatus;
  seed_hash: string | null;
  seed: string | null;
  result_hash: string | null;
  verify_code: string | null;
  locked_at: string | null;
  drawn_at: string | null;
  approved_at: string | null;
  minutes_url: string | null;
  created_at: string;
  planned_date: string | null;
  ceremony_at: string | null;
  ceremony_stage: CeremonyStage;
  lock_no: number;
  unlock_count: number;
  beacon_chain: string | null;
  beacon_round: number | null;
  rules_hash: string | null;
  assignment_hash: string | null;
  commission_members: string[] | null;
  ceremony_notes: LotteryCeremonyNotesInput | null;
  public_until: string | null;
  draw_failed_at: string | null;
}

const LOTTERY_SELECT =
  'id,period,title,quota,reserve_count,criteria,status,seed_hash,seed,result_hash,verify_code,locked_at,drawn_at,approved_at,minutes_url,created_at,planned_date,' +
  'ceremony_at,ceremony_stage,lock_no,unlock_count,beacon_chain,beacon_round,rules_hash,assignment_hash,commission_members,ceremony_notes,public_until,draw_failed_at';

function toLotteryRow(row: LotteryQueryRow): LotteryRow {
  return {
    id: row.id,
    period: row.period,
    title: row.title,
    quota: row.quota,
    reserveCount: row.reserve_count,
    // G41 Görev 15 — `criteria` artık DOĞRUDAN geçirilir (v2 satırlarda DB'nin
    // kendi jsonb şekli zaten `CriteriaV2Input`'la BİREBİR — save_lottery v2
    // normalize edip AYNEN bu alan adlarıyla yazar, bkz. LotteryCriteria
    // yorumu); yalnız `null` (kuramsal, kolon `not null default '{}'`)
    // v1'in boş kabuğuna düşer.
    criteria: row.criteria ?? { tiers: [], tieNote: null },
    status: row.status,
    seedHash: row.seed_hash,
    seed: row.seed,
    resultHash: row.result_hash,
    verifyCode: row.verify_code,
    lockedAt: row.locked_at,
    drawnAt: row.drawn_at,
    approvedAt: row.approved_at,
    minutesUrl: row.minutes_url,
    createdAt: row.created_at,
    plannedDate: row.planned_date,
    ceremonyAt: row.ceremony_at,
    ceremonyStage: row.ceremony_stage,
    lockNo: row.lock_no,
    unlockCount: row.unlock_count,
    beaconChain: row.beacon_chain,
    beaconRound: row.beacon_round,
    rulesHash: row.rules_hash,
    assignmentHash: row.assignment_hash,
    commissionMembers: row.commission_members,
    ceremonyNotes: row.ceremony_notes,
    publicUntil: row.public_until,
    drawFailedAt: row.draw_failed_at,
  };
}

// Dönemin TÜM kuraları (draft/drawn/approved) — draw.tsx'in liste görünümü
// VE results.tsx'in kura seçicisi AYNI sorgu/anahtarı (lotteryKeys.lotteries)
// paylaşır, iki ekran arasında TanStack cache ORTAK kalır.
export async function fetchLotteries(orgId: string, period: string, locationId?: string): Promise<LotteryRow[]> {
  let query = supabase
    .from('lotteries')
    .select(LOTTERY_SELECT)
    .eq('organization_id', orgId)
    .eq('period', period);
  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as unknown as LotteryQueryRow[]).map(toLotteryRow);
}

// Havuz önizleme sayacı (§11.2 #27 "havuz önizlemesi"): dönemin HENÜZ
// çekilmemiş (pending) başvuru SAYISI — `count:'exact', head:true` ile
// satırların kendisi hiç indirilmez, yalnız sayı. "Kilitle ve Çek"
// ConfirmDialog'unun geri-dönüşsüzlük metninde de AYNI sayı kullanılır.
export async function fetchApplicationPoolCount(orgId: string, period: string, locationId?: string): Promise<number> {
  let query = supabase
    .from('applications')
    .select('id', { count: 'exact', head: true })
    .eq('organization_id', orgId)
    .eq('period', period)
    .eq('status', 'pending')
    .is('deleted_at', null);
  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  const { count, error } = await query;
  if (error) throw new Error(error.message);
  return count ?? 0;
}

// G41 Kura v2 Görev 16 (§4.4/§6.1) — `age_group_key`/`candidate_no`/
// `placement_kind`/`class_id` EKLENDİ (20260829110000_g41_kura_sema.sql §6 —
// v1 satırlar `age_group_key='v1', candidate_no=rank, placement_kind='kura'`
// backfill'i sayesinde HER ZAMAN dolu, NOT NULL). `withdrawnAfterLock`
// applications embed'inden — §5.7 "çekildi gösteriminin garantili kaynağı
// applications.withdrawn_after_lock bayrağıdır" AYNEN.
export interface LotteryResultRow {
  id: string;
  rank: number;
  outcome: 'placed' | 'reserve';
  applicationId: string;
  childFirstName: string;
  childLastName: string;
  applicationStatus: ApplicationStatus;
  ageGroupKey: string;
  candidateNo: number;
  placementKind: 'kura' | 'dogrudan';
  classId: string | null;
  withdrawnAfterLock: boolean;
}

interface LotteryResultQueryRow {
  id: string;
  rank: number;
  outcome: 'placed' | 'reserve';
  application_id: string;
  age_group_key: string;
  candidate_no: number;
  placement_kind: 'kura' | 'dogrudan';
  class_id: string | null;
  applications: {
    child_first_name: string;
    child_last_name: string;
    status: ApplicationStatus;
    withdrawn_after_lock: boolean;
  } | null;
}

const LOTTERY_RESULT_SELECT =
  'id,rank,outcome,application_id,age_group_key,candidate_no,placement_kind,class_id,' +
  'applications(child_first_name,child_last_name,status,withdrawn_after_lock)';

function toLotteryResultRow(row: LotteryResultQueryRow): LotteryResultRow {
  return {
    id: row.id,
    rank: row.rank,
    outcome: row.outcome,
    applicationId: row.application_id,
    // applications İLİŞKİSİ (many-to-one, application_id FK) HER ZAMAN
    // dolu gelir (lottery_results.application_id not null + RLS aynı org) —
    // `?? ''`/`'placed'`/`false` yalnız savunmacı köprü, gerçek akışta
    // tetiklenmez.
    childFirstName: row.applications?.child_first_name ?? '',
    childLastName: row.applications?.child_last_name ?? '',
    applicationStatus: row.applications?.status ?? 'placed',
    ageGroupKey: row.age_group_key,
    candidateNo: row.candidate_no,
    placementKind: row.placement_kind,
    classId: row.class_id,
    withdrawnAfterLock: row.applications?.withdrawn_after_lock ?? false,
  };
}

// TEK kuranın asil (placed) + yedek (reserve) + doğrudan satırları, rank ASC
// (asil VE yedek AYNI sıra düzleminde — §7.2b "tek sıra düzlemi"; ekran
// bunları grup/placement_kind/outcome'a göre KENDİSİ ayırır, bu sorgu HAM
// listeyi döner).
export async function fetchLotteryResults(orgId: string, lotteryId: string): Promise<LotteryResultRow[]> {
  const { data, error } = await supabase
    .from('lottery_results')
    .select(LOTTERY_RESULT_SELECT)
    .eq('organization_id', orgId)
    .eq('lottery_id', lotteryId)
    .order('rank', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as unknown as LotteryResultQueryRow[]).map(toLotteryResultRow);
}

// ════════════════════════════════════════════════════════════════════
// G41 Kura v2 Görev 16 (§5.7/§5.8/§5.9/§6.1, §8) — sonuçlar ekranı v2:
// karşılanamayanlar/gevşetmeler (`lottery_unmet_requests` + `lottery_events`
// kind=constraint_relaxed), yedek çağırma tazeleme kaynağı
// (`lottery_placement_events`), havuz dışı adaylar (`applications`), meta
// düzenleme (`save_lottery` UPDATE allowlist), yedek çağırma
// (`promote_reserve`), kesin kayıt v2 (`enroll_application` sınıf
// override + sapma), kilit-sonrası/onay-sonrası vazgeçme (`save_application`
// withdraw gerekçeli), denetim eki indirme (`lottery-report` annex_path).
// ════════════════════════════════════════════════════════════════════

// `lottery_unmet_requests.kind` — §4.3 CHECK AYNEN (8 değer).
export const UNMET_REQUEST_KINDS = [
  'ayni',
  'ayri',
  'aile_ayri',
  'aile_gruplar_arasi',
  'aile_bolundu',
  'tercih_sinif',
  'kaynastirma_tavani',
  'kapasite_bolme',
] as const;
export type UnmetRequestKind = (typeof UNMET_REQUEST_KINDS)[number];

export interface UnmetRequestRow {
  id: string;
  ageGroupKey: string;
  candidateNo: number;
  otherCandidateNo: number | null;
  kind: UnmetRequestKind;
}

interface UnmetRequestQueryRow {
  id: string;
  age_group_key: string;
  candidate_no: number;
  other_candidate_no: number | null;
  kind: UnmetRequestKind;
}

// Motorun `constraint_relaxed` olayı (`lottery_events`, PII'siz) — dört
// `rule` değeri (20260829130000_g41_motor_dagitim.sql: kapasite_bolme/
// kapasite_asimi/kaynastirma_tavani/aile_ayri), her biri YA `candidate_no`
// YA `family_no` taşır (ikisi ASLA birlikte — motorun kendi ayrımı).
export const CONSTRAINT_RELAXED_RULES = ['kapasite_bolme', 'kapasite_asimi', 'kaynastirma_tavani', 'aile_ayri'] as const;
export type ConstraintRelaxedRule = (typeof CONSTRAINT_RELAXED_RULES)[number];

export interface ConstraintRelaxedRow {
  seq: number;
  group: string;
  rule: ConstraintRelaxedRule;
  candidateNo: number | null;
  familyNo: number | null;
}

interface LotteryEventQueryRow {
  seq: number;
  payload: { group?: string; rule?: string; candidate_no?: number; family_no?: number };
}

export interface LotteryUnmetData {
  requests: UnmetRequestRow[];
  relaxations: ConstraintRelaxedRow[];
}

// `lottery_unmet_summary` olayı BİLEREK AYRI ÇEKİLMEZ — motorun kendi
// üretimi `requests`in (`lottery_unmet_requests`) grup+kind bazında SAYIMIDIR
// (20260829130000_g41_motor_dagitim.sql "unmet_summary" bloğu, `v_unmet`
// dizisinin `count(*) filter` toplamı) — ekran AYNI toplamı `requests`ten
// istemci tarafında türetir (DRY; iki kaynağı SENKRON tutma yükü yok).
export async function fetchUnmetRequests(orgId: string, lotteryId: string): Promise<LotteryUnmetData> {
  const [requestsResult, eventsResult] = await Promise.all([
    supabase
      .from('lottery_unmet_requests')
      .select('id,age_group_key,candidate_no,other_candidate_no,kind')
      .eq('organization_id', orgId)
      .eq('lottery_id', lotteryId)
      .order('age_group_key', { ascending: true })
      .order('candidate_no', { ascending: true }),
    supabase
      .from('lottery_events')
      .select('seq,payload')
      .eq('organization_id', orgId)
      .eq('lottery_id', lotteryId)
      .eq('kind', 'constraint_relaxed')
      .order('seq', { ascending: true }),
  ]);
  if (requestsResult.error) throw new Error(requestsResult.error.message);
  if (eventsResult.error) throw new Error(eventsResult.error.message);

  const requests = (requestsResult.data as unknown as UnmetRequestQueryRow[]).map((row) => ({
    id: row.id,
    ageGroupKey: row.age_group_key,
    candidateNo: row.candidate_no,
    otherCandidateNo: row.other_candidate_no,
    kind: row.kind,
  }));
  const relaxations = (eventsResult.data as unknown as LotteryEventQueryRow[]).map((row) => ({
    seq: row.seq,
    group: row.payload.group ?? '',
    rule: row.payload.rule as ConstraintRelaxedRule,
    candidateNo: row.payload.candidate_no ?? null,
    familyNo: row.payload.family_no ?? null,
  }));
  return { requests, relaxations };
}

// `lottery_placement_events` — §5.7/§5.8 hareketleri. "Yedeği Çağır"
// dialogunun kullanılabilir boşalma hesabı (`vacated` − `reserve_promoted`,
// GRUP bazlı — grup, `fromCandidateNo`nun `fetchLotteryResults`teki
// `ageGroupKey`si üzerinden çözülür, bkz. results.tsx) BU listeyi tüketir.
export interface PlacementEventRow {
  id: string;
  kind: 'vacated' | 'reserve_promoted';
  applicationId: string;
  fromCandidateNo: number | null;
  toCandidateNo: number | null;
  classId: string | null;
  split: boolean;
  note: string | null;
  createdAt: string;
}

interface PlacementEventQueryRow {
  id: string;
  kind: 'vacated' | 'reserve_promoted';
  application_id: string;
  from_candidate_no: number | null;
  to_candidate_no: number | null;
  class_id: string | null;
  split: boolean;
  note: string | null;
  created_at: string;
}

export async function fetchLotteryPlacementEvents(orgId: string, lotteryId: string): Promise<PlacementEventRow[]> {
  const { data, error } = await supabase
    .from('lottery_placement_events')
    .select('id,kind,application_id,from_candidate_no,to_candidate_no,class_id,split,note,created_at')
    .eq('organization_id', orgId)
    .eq('lottery_id', lotteryId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as unknown as PlacementEventQueryRow[]).map((row) => ({
    id: row.id,
    kind: row.kind,
    applicationId: row.application_id,
    fromCandidateNo: row.from_candidate_no,
    toCandidateNo: row.to_candidate_no,
    classId: row.class_id,
    split: row.split,
    note: row.note,
    createdAt: row.created_at,
  }));
}

// Havuz dışı adaylar — §6.1 "Havuz Dışı ayrı bölüm (applications'tan)":
// `lottery_entries` bu adayları HİÇ TAŞIMAZ (position CHECK yalnız
// 'havuz'/'dogrudan' — 20260829110000_g41_kura_sema.sql:215), bu yüzden
// DOĞRUDAN `applications`tan (dönem+lokasyon — sonuçlar ekranının KENDİ
// dönem/kampüs süzgeciyle AYNI, results.tsx besler) okunur.
export interface HavuzDisiRow {
  id: string;
  childFirstName: string;
  childLastName: string;
  positionReasonCode: PositionReasonCode | null;
  positionNote: string | null;
  status: ApplicationStatus;
}

interface HavuzDisiQueryRow {
  id: string;
  child_first_name: string;
  child_last_name: string;
  position_reason_code: PositionReasonCode | null;
  position_note: string | null;
  status: ApplicationStatus;
}

export async function fetchHavuzDisiApplications(
  orgId: string,
  period: string,
  locationId?: string,
): Promise<HavuzDisiRow[]> {
  let query = supabase
    .from('applications')
    .select('id,child_first_name,child_last_name,position_reason_code,position_note,status')
    .eq('organization_id', orgId)
    .eq('period', period)
    .eq('lottery_position', 'havuz_disi')
    .is('deleted_at', null);
  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  const { data, error } = await query.order('child_last_name', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as unknown as HavuzDisiQueryRow[]).map((row) => ({
    id: row.id,
    childFirstName: row.child_first_name,
    childLastName: row.child_last_name,
    positionReasonCode: row.position_reason_code,
    positionNote: row.position_note,
    status: row.status,
  }));
}

// `promote_reserve`/`enroll` (v2) — hem `sinif_dolu` (`{bekleyen_atanmis}`)
// hem `yedek_bilet_sigmaz` (`{family_no,needed,available}`) tek-obje bir
// `detail` taşır (`kilit_dogrulama`nın DİZİ şeklinden FARKLI — bu yüzden
// `LotteryLockError` yerine AYRI bir sınıf).
//
// Görev 16 düzeltme turu 1 (B4, kontrolör kararı) — `manage-lottery/
// sozlesme.ts:errorResult` ÖNCEDEN yalnız `kilit_dogrulama` kodunda
// `details`i yanıt gövdesine taşıyordu (`sinif_dolu`/`yedek_bilet_sigmaz`
// RPC `using detail=` ile dolduruyor olsa da EF bunu SESSİZCE atıyordu —
// bu ayrıştırıcı o zaman ileri-uyumlu bir hazırlıktı). B4 ile `errorResult`
// KOD-BAĞIMSIZ hâle getirildi (`error.details` JSON ise HER KOD için
// taşınır) — `.detail` artık GERÇEKTEN dolu gelir, bu sınıf herhangi bir
// değişiklik GEREKMEDEN bunu tüketir.
export class LotteryDetailError extends Error {
  detail: Record<string, unknown> | null;
  constructor(code: string, detail: Record<string, unknown> | null) {
    super(code);
    this.name = 'LotteryDetailError';
    this.detail = detail;
  }
}

async function edgeErrorWithDetail(error: unknown): Promise<LotteryDetailError> {
  const ctx = (error as { context?: Response }).context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const body = (await ctx.json()) as { error?: string; details?: unknown };
      if (body.error) {
        const detail =
          body.details && typeof body.details === 'object' && !Array.isArray(body.details)
            ? (body.details as Record<string, unknown>)
            : null;
        return new LotteryDetailError(body.error, detail);
      }
    } catch {
      /* gövde json değilse aşağıya düş */
    }
  }
  return new LotteryDetailError('bilinmeyen', null);
}

export interface YedekBiletSigmazDetay {
  family_no: number | null;
  needed: number;
  available: number;
}

export interface SinifDoluDetay {
  bekleyen_atanmis: number;
}

export interface PromoteReserveOptions {
  // O1 (§5.8 düzeltme turu 1) — boşalanın sınıfı yerine personel override'ı;
  // doluysa VE boşalanınkinden farklıysa `deviationNote` ZORUNLU (RPC kapısı).
  classId?: string;
  deviationNote?: string;
  aileBolmeOnayi?: boolean;
}

export interface PromotedMember {
  applicationId: string;
  candidateNo: number;
  classId: string;
}

export interface PromoteReserveResult {
  group: string;
  split: boolean;
  deviation: boolean;
  promoted: PromotedMember[];
}

interface PromoteReserveResponse {
  group: string;
  split: boolean;
  deviation: boolean;
  promoted: { application_id: string; candidate_no: number; class_id: string }[];
}

// promote_reserve (§5.8) — Idempotency-Key ZORUNLU AMA fonksiyon KENDİSİ
// idempotent DEĞİL (manage-lottery/index.ts yorumu AYNEN: "tekrar çağrı
// sıradaki yedeği terfi ettirir") — anahtarın TEK işi ağ tekrarı/çift tıklama
// koruması (`withIdempotency` yalnız BAŞARILI 2xx yanıtı önbelleğe alır).
// Çağıran (yedek-cagir-dialog.tsx) draw-confirm-dialog.tsx İLE AYNI
// mutation-scope `useRef` kalıbıyla dialog AÇIKKEN AYNI anahtarı korur
// (başarısız denemeden SONRA "Yeniden Dene" GÜVENLİDİR — ör.
// `yedek_bilet_sigmaz`den sonra `aileBolmeOnayi:true` ile tekrar deneme AYNI
// anahtarla yapılır, çünkü İLK deneme HİÇ yazmadı); dialog KAPANIP yeniden
// AÇILDIĞINDA (YENİ bir mantıksal "Çağır" niyeti) anahtar sıfırlanır.
export async function promoteReserve(
  orgId: string,
  lotteryId: string,
  idempotencyKey: string,
  options?: PromoteReserveOptions,
): Promise<PromoteReserveResult> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: {
      action: 'promote_reserve',
      payload: {
        organization_id: orgId,
        lottery_id: lotteryId,
        ...(options?.classId ? { class_id: options.classId } : {}),
        ...(options?.deviationNote ? { deviation_note: options.deviationNote } : {}),
        ...(options?.aileBolmeOnayi ? { aile_bolme_onayi: true } : {}),
      },
    },
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  if (error) throw await edgeErrorWithDetail(error);
  const r = (data as { data: PromoteReserveResponse }).data;
  return {
    group: r.group,
    split: r.split,
    deviation: r.deviation,
    promoted: r.promoted.map((p) => ({ applicationId: p.application_id, candidateNo: p.candidate_no, classId: p.class_id })),
  };
}

// save_application(withdraw) — drawn/approved'da YALNIZ `placed` için
// muaf (§5.7): `withdraw_note` ZORUNLU (≤500). `withdrawApplication`
// (Görev 10, applications.tsx'in pending-satır geri çekmesi — NOT'suz)
// DEĞİŞMEDEN kalır; bu AYRI bir fonksiyondur (results.tsx'in "Vazgeçti
// İşaretle" eylemi, drawn/approved+placed satırlarına ÖZGÜ).
export async function withdrawPlacedApplication(
  orgId: string,
  applicationId: string,
  withdrawNote: string,
): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: {
      action: 'save_application',
      payload: { organization_id: orgId, action: 'withdraw', application_id: applicationId, withdraw_note: withdrawNote },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: string }).data;
}

// save_lottery UPDATE — meta düzenleme mini-formu (§3 allowlist, TK-C):
// locked'ta commission_members + ceremony_notes SERBEST; approved'ta
// ceremony_notes YALNIZ onaylayan_unvan (diğer alt-alanlara DOKUNULMAZ —
// çağıran o alanları HİÇ göndermez). Bu
// fonksiyon `title/period/ceremony_at/criteria`e HİÇ DOKUNMAZ (RPC'nin
// "anahtar yoksa mevcut değeri koru" semantiği, TK-A) — yalnız GERÇEKTEN
// verilen alanlar payload'a girer (Idempotency-Key GEREKMEZ, §4.6 tablosu).
export interface SaveLotteryMetaInput {
  commissionMembers?: string[];
  ceremonyNotes?: LotteryCeremonyNotesInput;
}

export async function saveLotteryMeta(orgId: string, lotteryId: string, input: SaveLotteryMetaInput): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: {
      action: 'save_lottery',
      payload: {
        organization_id: orgId,
        lottery_id: lotteryId,
        ...(input.commissionMembers !== undefined ? { commission_members: input.commissionMembers } : {}),
        ...(input.ceremonyNotes !== undefined ? { ceremony_notes: input.ceremonyNotes } : {}),
      },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: string }).data;
}

// ════════════════════════════════════════════════════════════════════
// G41 Kura v2 Görev 15 (§4.6/§4.7/§5.2/§5.3/§5.6) — `lock_draw`/`lockDraw`
// KALDIRILDI (spec §9 "TEST/KANIT" listesi AYNEN): kilit ve tören artık İKİ
// AYRI, GERİ ALINABİLİR (kilit açma) aksiyondur. `validateLottery` bir dry-
// run'dır (yazmaz, hiçbir zaman throw ETMEZ — `gecerli:false` normal bir
// BAŞARILI yanıttır); `lockLottery`/`unlockLottery`/`rescheduleLottery`/
// `drawLottery` Idempotency-Key TAŞIR (§4.6 tablosu) — anahtar üretimi YİNE
// ÇAĞIRANIN işidir (routes/lottery/draw.tsx mutation-scope useRef kalıbı,
// v1'in lockDraw'ıyla AYNI ilke).
// ════════════════════════════════════════════════════════════════════

// `kilit_dogrulama.details[]` VE `lottery_validate`nin `hatalar`/`uyarilar`
// dizileri AYNI şekli taşır (§4.7 tablosu) — motorun/RPC'nin `jsonb_build_
// object('code', ..., 'group'|'class_id'|'family_no'|'candidate_ids', ...)`
// çıktısı, alan kümesi koda göre DEĞİŞİR. İstemci burada TEK bir geniş tip
// kullanır (messages.ts:kilitDetayEtiketle her `code`i Türkçeye çevirir,
// varsa `group`/`class_id`/`family_no` bağlamı iletisine ekler).
export interface KilitDogrulamaDetay {
  code: string;
  group?: string;
  class_id?: string;
  family_no?: string;
  candidate_ids?: string[];
}

// EF'in `kilit_dogrulama` (409) yanıtı `{error:'kilit_dogrulama', details:[...]}`
// gövdesi taşır (sozlesme.ts:errorResult) — `edgeErrorCode` bu `details`i
// ATAR (yalnız `error` alanını okur). `lockLottery` bu YÜZDEN kendi hata
// ayrıştırıcısını kullanır; dönen Error'un `.details`i doluysa (yalnız
// `kilit_dogrulama` kodunda) çağıran AYNI detay-listesi dialogunu (Doğrula
// akışıyla PAYLAŞILAN) açabilir.
export class LotteryLockError extends Error {
  details: KilitDogrulamaDetay[] | null;
  constructor(code: string, details: KilitDogrulamaDetay[] | null) {
    super(code);
    this.name = 'LotteryLockError';
    this.details = details;
  }
}

async function edgeErrorWithDetails(error: unknown): Promise<LotteryLockError> {
  const ctx = (error as { context?: Response }).context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const body = (await ctx.json()) as { error?: string; details?: KilitDogrulamaDetay[] };
      if (body.error) return new LotteryLockError(body.error, Array.isArray(body.details) ? body.details : null);
    } catch {
      /* gövde json değilse aşağıya düş */
    }
  }
  return new LotteryLockError('bilinmeyen', null);
}

export interface ValidateLotteryGroupSummary {
  key: string;
  count: number;
  direct: number;
  seCount: number;
}

export interface ValidateLotteryResult {
  gecerli: boolean;
  hatalar: KilitDogrulamaDetay[];
  uyarilar: KilitDogrulamaDetay[];
  gruplar: ValidateLotteryGroupSummary[];
}

interface ValidateLotteryResponse {
  gecerli: boolean;
  hatalar: KilitDogrulamaDetay[];
  uyarilar: KilitDogrulamaDetay[];
  gruplar: { key: string; count: number; direct: number; se_count: number }[];
}

// lottery_validate — dry-run (§5.2 md.1-2 AYNEN yazmadan): "Doğrula" butonu.
// Yalnız YETKİ/ABONELİK/ÖZELLİK kapıları + kura bulunamadı hâlâ THROW eder;
// kural ihlalleri (`hatalar`) normal 200 yanıtın İÇİNDEDİR (raise ETMEZ).
export async function validateLottery(orgId: string, lotteryId: string): Promise<ValidateLotteryResult> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: { action: 'validate', payload: { organization_id: orgId, lottery_id: lotteryId } },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  const result = (data as { data: ValidateLotteryResponse }).data;
  return {
    gecerli: result.gecerli,
    hatalar: result.hatalar,
    uyarilar: result.uyarilar,
    gruplar: result.gruplar.map((g) => ({ key: g.key, count: g.count, direct: g.direct, seCount: g.se_count })),
  };
}

export interface LockLotteryResult {
  lockNo: number;
  entryCount: number;
  payloadHash: string;
  seedHash: string;
  beaconRound: number;
  verifyCode: string;
  uyarilar: KilitDogrulamaDetay[];
}

interface LockLotteryResponse {
  lock_no: number;
  entry_count: number;
  payload_hash: string;
  seed_hash: string;
  beacon_round: number;
  verify_code: string;
  uyarilar: KilitDogrulamaDetay[];
}

// lottery_lock (§5.2) — Idempotency-Key ZORUNLU; saklama anahtarı sunucuda
// (`${key}:${lock_no}`) türetilir (EF, düzeltme turu 1 B1) — istemci HAM
// `idempotencyKey`i AYNEN gönderir, `lock_no` göndermez (ARTIK GEREKMİYOR —
// görev kartı AYNEN).
export async function lockLottery(orgId: string, lotteryId: string, idempotencyKey: string): Promise<LockLotteryResult> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: { action: 'lock', payload: { organization_id: orgId, lottery_id: lotteryId } },
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  if (error) throw await edgeErrorWithDetails(error);
  const r = (data as { data: LockLotteryResponse }).data;
  return {
    lockNo: r.lock_no,
    entryCount: r.entry_count,
    payloadHash: r.payload_hash,
    seedHash: r.seed_hash,
    beaconRound: r.beacon_round,
    verifyCode: r.verify_code,
    uyarilar: r.uyarilar,
  };
}

// lottery_unlock (§5.6) — `unlock_reason_code` KAMUYA açık (kapalı liste),
// `unlock_note` ≤500 yalnız `audit_log`a yazılır (kamuya SIZMAZ).
export async function unlockLottery(
  orgId: string,
  lotteryId: string,
  idempotencyKey: string,
  reasonCode: UnlockReasonCode,
  note?: string,
): Promise<{ unlockCount: number }> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: {
      action: 'unlock',
      payload: {
        organization_id: orgId,
        lottery_id: lotteryId,
        unlock_reason_code: reasonCode,
        unlock_note: note || null,
      },
    },
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  const r = (data as { data: { unlock_count: number } }).data;
  return { unlockCount: r.unlock_count };
}

// lottery_reschedule (§3) — `locked → locked`; entries/tohum/hash'ler
// DEĞİŞMEZ, yalnız saat/round/evre. `ceremonyAt` ISO 8601.
export async function rescheduleLottery(
  orgId: string,
  lotteryId: string,
  idempotencyKey: string,
  ceremonyAt: string,
  reasonCode: RescheduleReasonCode,
  note?: string,
): Promise<{ ceremonyAt: string; beaconRound: number }> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: {
      action: 'reschedule',
      payload: {
        organization_id: orgId,
        lottery_id: lotteryId,
        ceremony_at: ceremonyAt,
        reschedule_reason_code: reasonCode,
        reschedule_note: note || null,
      },
    },
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  const r = (data as { data: { ceremony_at: string; beacon_round: number } }).data;
  return { ceremonyAt: r.ceremony_at, beaconRound: r.beacon_round };
}

// lottery_set_stage (§3, service_role — EF `actor_id`'yi JWT'den okur, bu
// fonksiyon hiçbir kimlik BİLGİSİ TAŞIMAZ). Idempotency-Key GEREKMEZ (§4.6
// tablosu — DB tarafı zaten idempotent no-op). KONTROLÖR EKİ (task-15-brief)
// — yedek (salon) paneli AÇILIRKEN çağıran BU FONKSİYONLA `'salon_girisi'`
// yazar (sunucu KENDİLİĞİNDEN yazmaz). Yan-etkili, best-effort bir çağrıdır:
// başarısızlığı akışı KESMEMELİ (çağıran `.catch()` ile SESSİZCE yutabilir —
// evre göstergesi zaten `ceremonyStage` alanının kendisi, bu çağrı yalnız
// Sahne sayfasının doğru evreyi görmesini sağlar).
export async function setStage(orgId: string, lotteryId: string, stage: CeremonyStage): Promise<void> {
  const { error } = await supabase.functions.invoke('manage-lottery', {
    body: { action: 'set_stage', payload: { organization_id: orgId, lottery_id: lotteryId, stage } },
  });
  if (error) throw new Error(await edgeErrorCode(error));
}

export interface DrawLotteryResult {
  placed: number;
  reserve: number;
  waitlisted: number;
  verifyCode: string;
  resultHash: string;
  assignmentHash: string;
  beaconMode: 'drand' | 'salon';
}

export interface DrawLotteryOptions {
  // Salon (yedek) yolu — İKİSİ BİRLİKTE ya da HİÇ (EF ön-doğrulaması).
  salonEntropy?: string;
  salonEntropyMethod?: SalonEntropyMethod;
}

// lottery_draw (§5.3/§5.4) — "Töreni Başlat". `beacon_signature` İSTEMCİDEN
// ASLA GÖNDERİLMEZ (EF iki relay'i KENDİSİ dener, §5.3 md.1) — bu fonksiyon
// yalnız salon (yedek) girdisini taşıyabilir. Idempotency-Key ZORUNLU;
// BAŞARISIZ (409/503/500) yanıtlar ASLA önbelleğe alınmaz (EF yorumu) — AYNI
// anahtarla "Yeniden Dene" güvenlidir (çağıran ref'i sıfırlamaz).
export async function drawLottery(
  orgId: string,
  lotteryId: string,
  idempotencyKey: string,
  options?: DrawLotteryOptions,
): Promise<DrawLotteryResult> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: {
      action: 'draw',
      payload: {
        organization_id: orgId,
        lottery_id: lotteryId,
        ...(options?.salonEntropy !== undefined
          ? { salon_entropy: options.salonEntropy, salon_entropy_method: options.salonEntropyMethod }
          : {}),
      },
    },
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  const r = (
    data as {
      data: {
        placed: number;
        reserve: number;
        waitlisted: number;
        verify_code: string;
        result_hash: string;
        assignment_hash: string;
        beacon_mode: 'drand' | 'salon';
      };
    }
  ).data;
  return {
    placed: r.placed,
    reserve: r.reserve,
    waitlisted: r.waitlisted,
    verifyCode: r.verify_code,
    resultHash: r.result_hash,
    assignmentHash: r.assignment_hash,
    beaconMode: r.beacon_mode,
  };
}

export interface LotterySnapshotInfo {
  payloadHash: string;
  // Düzeltme turu 1 (B5, kontrolör kararı) — taahhüt kartının "aday sayısı"
  // ÖNCEDEN yalnız `lastLockResult` (oturum-içi mutation sonucu) İDİ; sayfa
  // yenilenince kayboluyordu. Kalıcı kaynak: `payload.entries` dizisinin
  // uzunluğu (§5.2 md.5 payload şeması — `entries:[{no,group,...}]`).
  entryCount: number;
}

interface LotterySnapshotQueryRow {
  payload_hash: string;
  payload: { entries?: unknown[] } | null;
}

// Taahhüt kartının kalıcı kaynağı — `payload_hash`/aday sayısı `lotteries`in
// KENDİ kolonu DEĞİLDİR (yalnız `lottery_snapshots`, unlock RPC'sinin yorumu
// AYNEN, §5.5 kanıt zinciri). `lockLottery`nin ANLIK dönüşü bu değerleri
// ZATEN taşır (routes/lottery/draw.tsx kilit SONRASI bu sorguyu HİÇ atmaz —
// mutation sonucundan okur); bu fonksiyon yalnız SAYFA YENİLENDİĞİNDE (lock
// mutation sonucu bellekte YOKKEN) devreye girer. `lottery_snapshots_select`
// RLS'i owner/admin'e daraltır (v1 policy KORUNDU, §4.4).
export async function fetchLotterySnapshot(
  orgId: string,
  lotteryId: string,
  lockNo: number,
): Promise<LotterySnapshotInfo | null> {
  const { data, error } = await supabase
    .from('lottery_snapshots')
    .select('payload_hash,payload')
    .eq('organization_id', orgId)
    .eq('lottery_id', lotteryId)
    .eq('lock_no', lockNo)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const row = data as unknown as LotterySnapshotQueryRow;
  return { payloadHash: row.payload_hash, entryCount: row.payload?.entries?.length ?? 0 };
}

export interface ApproveLotteryResult {
  status: 'approved';
  approvedAt: string;
}

// Görev 12 — minutesUrl OPSİYONEL üçüncü parametre (approve_lottery RPC'sinin
// kendisi de opsiyonel kabul ediyor — 20260803140000_kura_islem_rpc.sql §3,
// verilmezse mevcut minutes_url korunur). routes/lottery/results.tsx'in İKİ
// ADIMLI onay akışı ÖNCE generateLotteryReport'u çağırıp storage yolunu alır,
// SONRA bu fonksiyonu o yolla çağırır — approveLottery'nin KENDİSİ tutanak
// ÜRETMEZ, yalnız RPC'ye iletir.
export async function approveLottery(
  orgId: string,
  lotteryId: string,
  minutesUrl?: string,
): Promise<ApproveLotteryResult> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: {
      action: 'approve',
      payload: {
        organization_id: orgId,
        lottery_id: lotteryId,
        ...(minutesUrl ? { minutes_url: minutesUrl } : {}),
      },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  const result = (data as { data: { status: string; approved_at: string } }).data;
  return { status: 'approved', approvedAt: result.approved_at };
}

// ════════════════════════════════════════════════════════════════════
// Görev 12 — kura tutanağı PDF'i. lottery-report EF'i (supabase/functions/
// lottery-report/index.ts) pdf-lib'le tutanağı üretir, `documents` bucket'ına
// yazar (service_role, upsert:true — idempotent yeniden üretim) ve storage
// yolunu döner; BU FONKSİYON approve_lottery RPC'sini ÇAĞIRMAZ (iki adımlı
// onay akışının İLK adımı — çağıran, dönen path'i approveLottery'ye iletir).
// EF'in KENDİ ERROR_STATUS'ü (yetkisiz/gecersiz_girdi/kura_bulunamadi/
// gecersiz_durum) manage-lottery'ninkiyle ÇAKIŞMAZ — mapLotteryError'ın
// mevcut anahtar kümesi zaten bu dördünü de kapsıyor.
// G41 Kura v2 Görev 16 (§8) — v2 kuralarda (`criteria.version===2`) EF ARTIK
// İKİ PDF üretir: tutanak (`path`) + denetim eki (`annex_path`, yalnız
// `lottery.manage` erişebilir — RLS gate'i `lotteries_select`in kendisi,
// EF başlık yorumu); v1 (eski kayıtlar) hâlâ YALNIZ `path` döner. Dönüş
// tipi bu yüzden `annexPath` OPSİYONEL — "Onayla" akışı (yalnız `path`
// tüketir) ve "Denetim Eki İndir" akışı (`annexPath` bekler, v1'de YOK
// sayar) AYNI çağrıyı paylaşır.
export interface LotteryReportResult {
  path: string;
  annexPath?: string;
}

export async function generateLotteryReport(orgId: string, lotteryId: string): Promise<LotteryReportResult> {
  const { data, error } = await supabase.functions.invoke('lottery-report', {
    body: { organization_id: orgId, lottery_id: lotteryId },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  const r = data as { path: string; annex_path?: string };
  return { path: r.path, ...(r.annex_path ? { annexPath: r.annex_path } : {}) };
}

// minutesUrl (documents bucket'taki path) → 60 dakikalık imzalı URL.
// children/api.ts'teki getChildPhotoUrl İLE AYNI ihtiyat: PRIVATE bucket,
// publicUrl YOK (§8.5); hata durumunda THROW ETMEZ, null döner — "Tutanağı
// İndir" butonu bu durumda Türkçe toast'la sessizce başarısız olur, ekranı KIRMAZ.
//
// G19 Görev 7 (C1) — `indirmeAdi` PARAMETRESİ EKLENDİ: createSignedUrl'ün
// `download` seçeneği tarayıcıya bu adla indirmesini SÖYLER (Content-
// Disposition), önceden URL'in ham storage path'inden türeyen anlamsız bir ad
// (ör. "lot-1.pdf") iniyordu — çağıran (results.tsx) artık
// `kura-tutanagi-{dönem-slug}.pdf` geçirir.
export async function getLotteryMinutesUrl(path: string, indirmeAdi: string): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from('documents')
    .createSignedUrl(path, 3600, { download: indirmeAdi });
  if (error || !data) return null;
  return data.signedUrl;
}

// G41 Kura v2 Görev 16 (§5.9) — v2: `classId` ARTIK OPSİYONEL (sunucu
// coalesce zinciriyle atanan sınıfı türetir — `g41_atanan_sinif`); veli
// AÇIKÇA farklı bir sınıf seçerse `deviationNote` ZORUNLU (RPC kapısı,
// `sinif_bulunamadi`den SONRA denetlenir). v1 salt-okunur kuralarda
// (kilit-öncesi backfill'i olmayan eski satırlar) `classId` HÂLÂ ZORUNLUDUR
// — bu fonksiyon o ayrımı YAPMAZ (RPC kendi `gecersiz_girdi`sini fırlatır),
// enroll-dialog.tsx v2 sonuçlar ekranının artık HER ZAMAN v2 kura ürettiği
// varsayımıyla çalışır (Görev 15 dosya başı yorumu AYNEN). Dönüş: yeni
// children.id (enroll_application RPC'sinin return uuid'i).
export async function enrollApplication(
  orgId: string,
  applicationId: string,
  classId?: string,
  deviationNote?: string,
): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-lottery', {
    body: {
      action: 'enroll',
      payload: {
        organization_id: orgId,
        application_id: applicationId,
        ...(classId ? { class_id: classId } : {}),
        ...(deviationNote ? { deviation_note: deviationNote } : {}),
      },
    },
  });
  if (error) throw await edgeErrorWithDetail(error);
  return (data as { data: string }).data;
}

// İstanbul yerel yılına göre dönem üretimi (kontrolör netleştirmesi #3):
// varsayılan dönem GELECEK kayıt yılıdır (ör. bugün 2026 içindeyse
// "2027-2028") — okullar kurayı bir sonraki eğitim-öğretim yılı için çeker.
// `Intl.DateTimeFormat` ile İstanbul saat dilimindeki yıl okunur (sunucu/
// istemci yerel saat dilimi FARKLI olsa bile UTC yıl kaymasına karşı
// save_application SQL'indeki `(now() at time zone 'Europe/Istanbul')::date`
// İLE AYNI ihtiyat).
// G30 Faz 7 (A8) — `.format()` yerine `formatToParts`: doğruluk artık
// SABİT LOCALE seçimine değil, okunan `part.type`'a bağlı (kod tabanındaki
// diğer 20 saat-dilimi ayrıştırmasıyla AYNI kalıp). Davranış DEĞİŞMEZ.
export function istanbulYear(date: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
  }).formatToParts(date);
  return Number(parts.find((p) => p.type === 'year')?.value ?? '');
}

// G67-B Görev 2 (spec §4/F7) — ikinci, OPSİYONEL parametre: org'un cari
// eğitim yılı verilirse (`useCariYil(orgId).yil`, "YYYY-YYYY" biçiminde)
// kura dönemi varsayılanı artık ondan türetilir (`cari + 1`) — İstanbul
// takvim yılından BAĞIMSIZ, okulun kendi kaydettiği/türettiği eğitim yılına
// dayanır. `cariYil` verilmezse ya da beklenen "YYYY-YYYY" desenine
// uymuyorsa (savunmacı — bozuk/yabancı bir değer sessizce yok sayılır)
// davranış AYNEN eskisi gibi kalır (İstanbul takvim yılı + 1). G111 Koşu A'dan
// beri çağrı yerleri (applications, basvuru-sihirbazi, results, draw,
// dashboard) `cariYil` geçer; parametresiz davranış yalnız geriye
// uyumluluk için kalır.
const ACADEMIC_YEAR_PATTERN = /^\d{4}-\d{4}$/;

export function defaultApplicationPeriod(date: Date = new Date(), cariYil?: string): string {
  if (cariYil !== undefined && ACADEMIC_YEAR_PATTERN.test(cariYil)) {
    const ilkYil = Number(cariYil.slice(0, 4));
    return `${ilkYil + 1}-${ilkYil + 2}`;
  }
  const yil = istanbulYear(date);
  return `${yil + 1}-${yil + 2}`;
}

// Dönem seçici seçenekleri. İkinci, OPSİYONEL parametre (G111 Koşu A, D11):
// org'un cari eğitim yılı ("YYYY-YYYY") verilirse pencere ondan türer —
// [cari, cari+1, cari+2]; takvim varsayılanı (`defaultApplicationPeriod(date)`)
// bu pencerede YOKSA (yıl devri yapılmamış, ayar iki yıl bayat) listeye
// eklenir ve sonuç ilk yıla göre artan sıralanır. Yani cari penceresi + takvim
// güvenlik ağı = 3 ya da 4 seçenek. `cariYil` verilmezse ya da desene
// uymuyorsa eski takvim üçlüsü AYNEN döner: önceki + mevcut (varsayılan) +
// sonraki — TAM 3 dönem (kontrolör netleştirmesi #3 AYNEN
// "mevcut+önceki+sonraki 3 dönem").
export function applicationPeriodOptions(date: Date = new Date(), cariYil?: string): string[] {
  if (cariYil !== undefined && ACADEMIC_YEAR_PATTERN.test(cariYil)) {
    const ilkYil = Number(cariYil.slice(0, 4));
    const secenekler = [`${ilkYil}-${ilkYil + 1}`, `${ilkYil + 1}-${ilkYil + 2}`, `${ilkYil + 2}-${ilkYil + 3}`];
    const takvim = defaultApplicationPeriod(date);
    if (!secenekler.includes(takvim)) secenekler.push(takvim);
    return secenekler.sort((a, b) => Number(a.slice(0, 4)) - Number(b.slice(0, 4)));
  }
  const yil = istanbulYear(date);
  return [`${yil}-${yil + 1}`, `${yil + 1}-${yil + 2}`, `${yil + 2}-${yil + 3}`];
}

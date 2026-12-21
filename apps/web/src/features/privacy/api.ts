import { useQuery } from '@tanstack/react-query';
import type { Role } from '@shared/roles';
import type { AuditAction } from '@shared/audit-actions';
import { supabase } from '../../lib/supabase';
import { useOrganization } from '../../hooks/use-organization';
import { edgeErrorCode } from '../shared/edge-error';

// features/privacy/api.ts — /settings/kayit/kvkk (Aşama 13 Görev 8, §11.1 #36).
// Görev 1'in `consents` tablosu + `set_consent` DEFINER RPC'sini DOĞRUDAN
// tüketir (brief AYNEN: "EF YOK, doğrudan supabase.rpc"). Okuma da doğrudan
// PostgREST (`consents` SELECT RLS'i owner/admin'e açık — 20260804110000_
// consents.sql §2). Bu ekran YALNIZ subject_type='child' (guardian rızaları
// MVP'de ekran-dışı — brief AYNEN).
//
// AKTİF METİN SÜRÜMÜ — G26 Bölüm 4 Görev 2'den itibaren istemci sabiti YOK:
// aktif sürüm artık sunucuda `legal_texts`'ten okunur (20260819110000_g26_
// riza_rpc.sql). İstemci text_version GÖNDERMEZ; set_consent kapalı bir
// açık satırın sürümü aktif sürümden farklıysa AYNI transaction'da yeniden
// onay akışını kendisi yürütür.

export type ConsentSubjectType = 'child' | 'guardian';
export const CONSENT_TYPES = ['photo', 'health_data', 'kvkk_aydinlatma'] as const;
export type ConsentType = (typeof CONSENT_TYPES)[number];
export type ConsentChannel = 'panel' | 'paper';

export const privacyKeys = {
  children: (orgId: string) => ['org', orgId, 'privacy', 'children'] as const,
  consents: (orgId: string, childId: string) => ['org', orgId, 'privacy', 'consents', childId] as const,
  // Görev 9 (Dalga 1) — "Veli Talepleri" bölümü (kvkk_requests, org-geneli —
  // childId'ye BÖLÜNMEZ, tek liste her bekleyen/işlenmiş talebi taşır).
  kvkkTalepleri: (orgId: string) => ['org', orgId, 'privacy', 'kvkk-talepleri'] as const,
  // G26 Bölüm 4 Görev 5 — hukuki metin yönetimi + gösterim. legalTexts
  // org-geneli TEK liste (consent_type'a göre BÖLÜNMEZ — istemci üç tipi
  // aynı listeden gruplar, aktifLegalText aşağıda). staleConsents de
  // org-geneli (get_stale_consents RPC'si zaten org bazında döner).
  legalTexts: (orgId: string) => ['org', orgId, 'privacy', 'legal-texts'] as const,
  staleConsents: (orgId: string) => ['org', orgId, 'privacy', 'stale-consents'] as const,
  // G26 Bölüm 5 Görev 4 — "Saklama ve İmha" kartı: retention_policies +
  // get_retention_summary. Org-geneli TEK anahtar — G26 Bölüm 7 Görev 4'ten
  // itibaren TEK çağrı 'ayrilan_cocuk' + 'islem_kaydi' kategorilerinin
  // İKİSİNİ birden döner (get_retention_summary hâlâ TEK satır), anahtar
  // kategoriye BÖLÜNMEZ.
  retentionSummary: (orgId: string) => ['org', orgId, 'privacy', 'retention-summary'] as const,
  // G26 Bölüm 6 Görev 5 — "Sistemdeki Verilerim" bölümü (personel kendi-
  // verisi, D5). KULLANICI-özel veri (org-geneli DEĞİL) — kvkkTalepleri/
  // legalTexts'ten FARKLI olarak anahtar `userId` de taşır (fetchChildConsents
  // İLE AYNI "sorgunun kapsamı neyse anahtar onu taşır" ilkesi).
  sistemdekiVerilerim: (orgId: string, userId: string) =>
    ['org', orgId, 'privacy', 'sistemdeki-verilerim', userId] as const,
  // G26 Bölüm 7 Görev 3 — "İşlem ve Erişim Kayıtları" kartı. `filtre` çağıranın
  // ürettiği DÜZ bir anahtar (baslangic+bitis+islem'i tek string'e sıkıştırır)
  // — imleç (sayfalama) anahtarın PARÇASI DEĞİLDİR: "Daha eski kayıtlar"
  // düğmesi react-query'nin ÖNBELLEĞİNDEN geçmez, bileşen kendi biriktirdiği
  // satır listesine EKLER (erisim-kayitlari.tsx başlık yorumu).
  auditEntries: (orgId: string, filtre: string) =>
    ['org', orgId, 'privacy', 'audit-entries', filtre] as const,
  // Y4-3 F6 — "Talep kaydet" penceresindeki veli araması.
  veliAra: (orgId: string, aranan: string) => ['org', orgId, 'privacy', 'veli-ara', aranan] as const,
};

export interface ConsentChildOption {
  id: string;
  firstName: string;
  lastName: string;
}

interface ChildOptionRow {
  id: string;
  first_name: string;
  last_name: string;
}

// Çocuk seçici — brief AYNEN "mevcut çocuk listesinden" ama İ/ı arama YOK
// (liste kısa): features/children/api.ts'in sayfalı fetchChildrenPage'i
// BİLEREK KULLANILMAZ (cursor/filtre karmaşası bu ekranın ihtiyacı değil),
// TEK basit sorgu — ad soyad sıralı, TÜM aktif çocuklar.
export async function fetchConsentChildren(orgId: string): Promise<ConsentChildOption[]> {
  const { data, error } = await supabase
    .from('children')
    .select('id,first_name,last_name')
    .eq('organization_id', orgId)
    .is('deleted_at', null)
    .order('first_name', { ascending: true })
    .order('last_name', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as ChildOptionRow[]).map((row) => ({
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
  }));
}

export interface ConsentRow {
  id: string;
  consentType: ConsentType;
  granted: boolean;
  textVersion: string;
  channel: ConsentChannel;
  grantedAt: string;
  revokedAt: string | null;
}

interface ConsentQueryRow {
  id: string;
  consent_type: ConsentType;
  granted: boolean;
  text_version: string;
  channel: ConsentChannel;
  granted_at: string;
  revoked_at: string | null;
}

// Seçili çocuğun TÜM rıza tarihçesi (üç tür birlikte, `granted_at` DESC) —
// hem "güncel durum" (consentStatusFor aşağıda) hem tarihçe tablosu BU TEK
// sorgudan türer (brief: "tarihçe listesi" — ayrı bir "güncel durum" RPC'si
// YOK, consents_tek_acik_uq değişmezi (migration) üzerinden istemci
// tarafında hesaplanır).
export async function fetchChildConsents(orgId: string, childId: string): Promise<ConsentRow[]> {
  const { data, error } = await supabase
    .from('consents')
    .select('id,consent_type,granted,text_version,channel,granted_at,revoked_at')
    .eq('organization_id', orgId)
    .eq('subject_type', 'child')
    .eq('subject_id', childId)
    .order('granted_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as ConsentQueryRow[]).map((row) => ({
    id: row.id,
    consentType: row.consent_type,
    granted: row.granted,
    textVersion: row.text_version,
    channel: row.channel,
    grantedAt: row.granted_at,
    revokedAt: row.revoked_at,
  }));
}

export interface ConsentStatus {
  granted: boolean;
  revokedAt: string | null;
}

// Bir tür için "güncel durum" — consents_tek_acik_uq DB değişmezi (migration
// yorumu: "aynı dörtlü için EN FAZLA TEK açık satır") sayesinde bu tür için
// AÇIK (revoked_at is null) bir satır varsa o TEK olabilir VE her zaman en
// yeni granted_at'e sahiptir (yeni bir satır YALNIZ açık satır yokken
// eklenebilir — set_consent migration §3 GRANT bloğu). `rows` zaten
// grantedAt DESC geldiğinden (fetchChildConsents) bu türün satırları
// arasında İLK bulunan AÇIKSA güncel durum "verildi", DEĞİLSE (rows[0]
// varsa ama kapalıysa) "geri çekildi", HİÇ satır yoksa "hiç verilmedi".
export function consentStatusFor(rows: ConsentRow[], type: ConsentType): ConsentStatus {
  const forType = rows.filter((row) => row.consentType === type);
  const latest = forType[0];
  if (!latest) return { granted: false, revokedAt: null };
  if (latest.revokedAt === null) return { granted: true, revokedAt: null };
  return { granted: false, revokedAt: latest.revokedAt };
}

export interface SetConsentInput {
  organizationId: string;
  childId: string;
  consentType: ConsentType;
}

// set_consent RPC — G26 Bölüm 4 Görev 2 imzası (p_ önekli 5 parametre;
// p_text_version KALKTI — sürüm sunucuda okunur). channel PARAMETRE DEĞİL:
// Y4-3 F3'ten beri INSERT'te sabit 'paper' (yönetici ıslak imzalı formdan
// kaydeder; eski 'panel' satırları değişmez).
export async function grantConsent(input: SetConsentInput): Promise<string> {
  const { data, error } = await supabase.rpc('set_consent', {
    p_organization_id: input.organizationId,
    p_subject_type: 'child' satisfies ConsentSubjectType,
    p_subject_id: input.childId,
    p_consent_type: input.consentType,
    p_granted: true,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function revokeConsent(input: SetConsentInput): Promise<string> {
  const { data, error } = await supabase.rpc('set_consent', {
    p_organization_id: input.organizationId,
    p_subject_type: 'child' satisfies ConsentSubjectType,
    p_subject_id: input.childId,
    p_consent_type: input.consentType,
    p_granted: false,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

// ════════════════════════════════════════════════════════════════════
// Görev 9 (Dalga 1) — "Veli Talepleri" bölümü: yöneticinin
// `recordKvkkRequest` (aşağıda) ile kaydettiği silme/düzeltme taleplerinin
// owner/admin tarafından görüntülenip işlenmesi.
// kvkk_requests tablosu + RLS (kvkk_requests_staff_select: owner/admin org
// taleplerini görür) + resolve_kvkk_request DEFINER RPC'si Görev 1/2'den
// hazır (supabase/migrations/20260805102000_veli_portali_sema.sql,
// 20260805110000_veli_portali_rpc.sql) — burada yalnız TÜKETİLİR.
// ════════════════════════════════════════════════════════════════════

export type KvkkRequestType = 'silme' | 'duzeltme';
export type KvkkRequestStatus = 'bekliyor' | 'islendi' | 'reddedildi';
// G26 Bölüm 6 Görev 2 (D7) — kvkk_requests.topic'in kapalı listesi
// (20260821110000_g26_haklar_talep.sql CHECK'inin aynası).
export type KvkkRequestKonusu = 'iletisim' | 'kimlik' | 'saglik' | 'diger';

export interface KvkkRequestRow {
  id: string;
  // G26 Bölüm 6 Görev 2 (D6) — `null` = talep velinin KENDİSİ hakkında.
  childId: string | null;
  childFirstName: string;
  childLastName: string;
  // G26 Bölüm 6 Görev 2 (D6) — kendi-veri talebinde ekranın özneyi
  // gösterebilmesi için veli adı da çekilir.
  guardianFullName: string;
  // G57 Dalga C Görev C1 (2.4, D4) — "Veli kaydını sil" düğmesinin
  // `softDeleteGuardian`'a geçtiği hedef. kvkk_requests.guardian_id NOT NULL
  // (her satırda dolu gelir — kendi-veri satırlarda da).
  guardianId: string;
  requestType: KvkkRequestType;
  note: string | null;
  status: KvkkRequestStatus;
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
  topic: KvkkRequestKonusu | null;
}

interface KvkkRequestQueryRow {
  id: string;
  child_id: string | null;
  // G57 Dalga C Görev C1 — guardian_id NOT NULL (softDeleteGuardian hedefi).
  guardian_id: string;
  request_type: KvkkRequestType;
  note: string | null;
  status: KvkkRequestStatus;
  resolution_note: string | null;
  created_at: string;
  resolved_at: string | null;
  topic: KvkkRequestKonusu | null;
  // reports/api.ts'teki CHILD_REPORT_SELECT ile AYNI gömme yönü
  // (kvkk_requests.child_id → children(id) İLERİ FK, many→one) — o dosyanın
  // başlık yorumundaki gerekçeyle AYNI, güvenilir tekil embed. `!inner`
  // DEĞİL — child_id null satırlar düşmez, `children: null` gelir.
  children: { first_name: string; last_name: string } | null;
  // G26 Bölüm 6 Görev 2 — guardian_id NOT NULL olduğundan bu gömme HER
  // satırda dolu gelir (kendi-veri satırlarda da). guardians_select
  // politikası org.admin dalını taşır (20260808110000_merkez_policyler_a.
  // sql:83-91).
  guardians: { full_name: string } | null;
}

const KVKK_REQUEST_SELECT =
  'id,child_id,guardian_id,request_type,note,status,resolution_note,created_at,resolved_at,topic,children(first_name,last_name),guardians(full_name)';

// `status` metin sütunu alfabetik sırada TESADÜFEN doğru öncelik verir:
// 'bekliyor' < 'islendi' < 'reddedildi' (b < i < r) — brief'in "bekleyenler
// üstte" koşulu bu yüzden ayrı bir CASE/expression GEREKMEDEN tek
// `.order('status')` çağrısıyla sağlanır; her durum grubu İÇİNDE en yeni
// talep üstte (`created_at` desc, settings-privacy.test.tsx'teki tarihçe
// sıralama kalıbıyla AYNI).
export async function fetchKvkkTalepleri(orgId: string): Promise<KvkkRequestRow[]> {
  const { data, error } = await supabase
    .from('kvkk_requests')
    .select(KVKK_REQUEST_SELECT)
    .eq('organization_id', orgId)
    .order('status', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  // `unknown` köprüsü — reports/api.ts'teki fetchChildReport İLE AYNI gerekçe.
  const rows = data as unknown as KvkkRequestQueryRow[];
  return rows.map((row) => ({
    id: row.id,
    childId: row.child_id,
    childFirstName: row.children?.first_name ?? '',
    childLastName: row.children?.last_name ?? '',
    guardianFullName: row.guardians?.full_name ?? '',
    guardianId: row.guardian_id,
    requestType: row.request_type,
    note: row.note,
    status: row.status,
    resolutionNote: row.resolution_note,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at,
    topic: row.topic,
  }));
}

export interface KvkkTalepleriResult {
  talepler: KvkkRequestRow[];
  status: 'loading' | 'ready' | 'error';
  refetch: () => void;
}

// media/api.ts'teki useMedyaListesi gibi §10.2'nin "hook" istisnası.
export function useKvkkTalepleri(): KvkkTalepleriResult {
  const { organization } = useOrganization();
  const orgId = organization?.organizationId;

  const query = useQuery({
    queryKey: privacyKeys.kvkkTalepleri(orgId ?? 'yok'),
    queryFn: () => fetchKvkkTalepleri(orgId as string),
    enabled: Boolean(orgId),
  });

  const status: KvkkTalepleriResult['status'] = query.isPending ? 'loading' : query.isError ? 'error' : 'ready';
  return { talepler: query.data ?? [], status, refetch: () => void query.refetch() };
}

export interface ResolveKvkkRequestInput {
  organizationId: string;
  requestId: string;
  status: Exclude<KvkkRequestStatus, 'bekliyor'>;
  resolutionNote: string;
}

// resolve_kvkk_request RPC — Görev 2 imzası AYNEN (p_org/p_request/p_status/
// p_resolution_note). Sonuç notu RPC İÇİNDE zorunlu kılınır (boşsa
// gecersiz_girdi) — UI AYRICA gönder butonunu devre dışı bırakır (brief:
// "ZORUNLU sonuç notu, boşken buton disabled") — istemci tarafı UX kolaylığı,
// gerçek kapı sunucuda.
export async function resolveKvkkRequest(input: ResolveKvkkRequestInput): Promise<void> {
  const { error } = await supabase.rpc('resolve_kvkk_request', {
    p_org: input.organizationId,
    p_request: input.requestId,
    p_status: input.status,
    p_resolution_note: input.resolutionNote,
  });
  if (error) throw new Error(error.message);
}

// Y4-3 F6 — record_kvkk_request RPC: yönetici, velinin ilettiği silme / düzeltme
// talebini kaydeder; kayıt "bekliyor" doğar ve mevcut İşle / Reddet akışıyla
// sonuçlanır. Hata kodu düz `Error(kod)` olarak taşınır (mapKvkkTalepKaydiError).
export const KVKK_TALEP_NOT_EN_FAZLA = 1000;

export interface RecordKvkkRequestInput {
  organizationId: string;
  guardianId: string;
  childId: string | null;
  requestType: KvkkRequestType;
  note: string | null;
  topic: KvkkRequestKonusu | null;
}

export async function recordKvkkRequest(input: RecordKvkkRequestInput): Promise<string> {
  const { data, error } = await supabase.rpc('record_kvkk_request', {
    p_org: input.organizationId,
    p_guardian: input.guardianId,
    p_child: input.childId,
    p_type: input.requestType,
    p_note: input.note,
    p_topic: input.topic,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

// G57 Dalga C Görev C1 (2.4, D4) — soft_delete_guardian RPC. KVKK talep
// satırındaki "Veli kaydını sil" düğmesi (yalnız `silme` + `childId===null`
// talepler) BAĞSIZ bir veli kaydını soft-delete eder — resolveKvkkRequest
// İLE AYNI düz `Error(kod)` kalıbı (kod: yetkisiz | bulunamadi | veli_bagli).
export async function softDeleteGuardian(orgId: string, guardianId: string): Promise<void> {
  const { error } = await supabase.rpc('soft_delete_guardian', {
    p_org: orgId,
    p_guardian_id: guardianId,
  });
  if (error) throw new Error(error.message);
}

// ════════════════════════════════════════════════════════════════════
// G26 Bölüm 4 Görev 5 — hukuki metin yönetimi + gösterim. Kaynak:
// 20260819100000_g26_riza_sema.sql (legal_texts şeması + save_legal_text
// imzası) + 20260819140000_g26_riza_ui_rpc.sql (get_stale_consents R7
// süzgeci). `legal_texts` okuma için AYRI bir RPC YOK — Görev 1 tabloya
// org-kapsamlı SELECT policy'si + `authenticated`'a `select` grant'ı
// verdi (20260819100000_g26_riza_sema.sql:109-110,153); owner/admin/teacher/accounting/
// parent hepsi doğrudan PostgREST ile okuyabilir.
// ════════════════════════════════════════════════════════════════════

export interface LegalTextRow {
  id: string;
  consentType: ConsentType;
  surum: string;
  icerik: string;
  yayinlandiAt: string;
}

interface LegalTextQueryRow {
  id: string;
  consent_type: ConsentType;
  surum: string;
  icerik: string;
  yayinlandi_at: string;
}

// `created_by` BİLEREK çekilmez (veri minimizasyonu — ekranda gösterilmiyor,
// save_legal_text'in KENDİ audit_log kaydı zaten "kim yayımladı"yı taşır).
// Sıralama `yayinlandi_at desc, id desc` — Görev 2'nin tie-break gerekçesiyle
// AYNI (created_at DEĞİL: ikisi de default now(), aynı transaction'da eşitlenir).
export async function fetchLegalTexts(orgId: string): Promise<LegalTextRow[]> {
  const { data, error } = await supabase
    .from('legal_texts')
    .select('id,consent_type,surum,icerik,yayinlandi_at')
    .eq('organization_id', orgId)
    .order('yayinlandi_at', { ascending: false })
    .order('id', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as LegalTextQueryRow[]).map((row) => ({
    id: row.id,
    consentType: row.consent_type,
    surum: row.surum,
    icerik: row.icerik,
    yayinlandiAt: row.yayinlandi_at,
  }));
}

// Saf yardımcı (React Query'siz) — listeden bir tip için AKTİF (en güncel)
// sürümü bulur. `list` `yayinlandi_at desc, id desc` sıralı GELDİĞİ için
// (fetchLegalTexts) o tip için İLK eşleşen = aktif.
export function aktifLegalText(list: LegalTextRow[], consentType: ConsentType): LegalTextRow | null {
  return list.find((row) => row.consentType === consentType) ?? null;
}

export interface SaveLegalTextInput {
  organizationId: string;
  consentType: ConsentType;
  surum: string;
  icerik: string;
}

// save_legal_text RPC — jsonb TEK parametre (Görev 1 imzası, `p`). Anahtarlar
// camelCase (RPC gövdesi `p->>'organizationId'` vb. okur).
export async function saveLegalText(input: SaveLegalTextInput): Promise<string> {
  const { data, error } = await supabase.rpc('save_legal_text', {
    p: {
      organizationId: input.organizationId,
      consentType: input.consentType,
      surum: input.surum,
      icerik: input.icerik,
    },
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export interface StaleConsentRow {
  consentId: string;
  subjectType: ConsentSubjectType;
  subjectId: string;
  consentType: ConsentType;
  textVersion: string;
  aktifSurum: string;
  grantedAt: string;
}

interface StaleConsentQueryRow {
  consent_id: string;
  subject_type: ConsentSubjectType;
  subject_id: string;
  consent_type: ConsentType;
  text_version: string;
  aktif_surum: string;
  granted_at: string;
}

// get_stale_consents RPC — org.admin kapılı (owner/admin). Yalnız id'ler
// döner (ad/soyad YOK, veri minimizasyonu — Görev 2 kararı); istemci isim
// ÇÖZMEZ (kart §3.6 yasağı — bu bir sayaç/çalışma listesidir).
export async function fetchStaleConsents(orgId: string): Promise<StaleConsentRow[]> {
  const { data, error } = await supabase.rpc('get_stale_consents', { p_organization_id: orgId });
  if (error) throw new Error(error.message);
  return (data as StaleConsentQueryRow[]).map((row) => ({
    consentId: row.consent_id,
    subjectType: row.subject_type,
    subjectId: row.subject_id,
    consentType: row.consent_type,
    textVersion: row.text_version,
    aktifSurum: row.aktif_surum,
    grantedAt: row.granted_at,
  }));
}

// ════════════════════════════════════════════════════════════════════
// G26 Bölüm 5 Görev 4 — "Saklama ve İmha" kartı: `retention_policies`
// upsert'i (save_retention_policy) + salt-okunur özet (get_retention_
// summary). Kaynak: 20260820120000_g26_saklama_rpc.sql (Görev 3, dalda
// hazır). Veri minimizasyonu — özet ad/soyad/çocuk id'si DÖNDÜRMEZ, yalnız
// sayılar + iki zaman damgası (migration başlık yorumu §3).
// ════════════════════════════════════════════════════════════════════

export interface RetentionSummary {
  retentionMonths: number | null;
  politikaGuncellendi: string | null;
  imhaBekleyen: number;
  yaklasan: number;
  ayrilmisSilinmemis: number;
  kuyrukBekleyen: number;
  sonImhaAt: string | null;
  // G26 Bölüm 7 Görev 4 (D6) — "İşlem günlüğü (audit)" kategorisinin
  // saklama özeti. `sonImhaAt` (üsttekiler) YALNIZ çocuk imhasını gösterir
  // (entity_type='children' ile daraltıldı, RPC gövdesi) — bu dört alan
  // TAMAMEN AYRI bir "son imha" taşır (entity_type='audit_log').
  islemKaydiAy: number | null;
  islemKaydiSatir: number;
  islemKaydiImhaBekleyen: number;
  islemKaydiSonImhaAt: string | null;
}

interface RetentionSummaryQueryRow {
  retention_months: number | null;
  politika_guncellendi: string | null;
  imha_bekleyen: number;
  yaklasan: number;
  ayrilmis_silinmemis: number;
  kuyruk_bekleyen: number;
  son_imha_at: string | null;
  islem_kaydi_ay: number | null;
  islem_kaydi_satir: number;
  islem_kaydi_imha_bekleyen: number;
  islem_kaydi_son_imha_at: string | null;
}

// İnceleme turu 1 (Minor) — savunma derinliği: `[0]`'ı çıplak okumak yerine
// güvenli bir varsayılan tanımlı (RPC boş dönerse TypeError yerine tanımlı
// davranış). "politika yok" durumuyla AYNI şekle sahip — retentionMonths
// null, sayılar 0.
const RETENTION_SUMMARY_VARSAYILAN: RetentionSummary = {
  retentionMonths: null,
  politikaGuncellendi: null,
  imhaBekleyen: 0,
  yaklasan: 0,
  ayrilmisSilinmemis: 0,
  kuyrukBekleyen: 0,
  sonImhaAt: null,
  islemKaydiAy: null,
  islemKaydiSatir: 0,
  islemKaydiImhaBekleyen: 0,
  islemKaydiSonImhaAt: null,
};

// get_retention_summary TEK satır döner — gövde `return query select ...`
// (tek SELECT, agregat/count(*) alt sorguları BİRLEŞTİRİR, bir tablodan
// FROM edilmez) — politika satırı hiç olmasa BİLE her zaman tam satır
// üretir (20260820120000_g26_saklama_rpc.sql:273-306). Bu bugün her zaman
// doğru olsa da (Görev 1-3 teyitli) istemci tarafında `[0]`'ı çıplak
// okumak yerine `?? RETENTION_SUMMARY_VARSAYILAN` sigortası eklendi
// (inceleme turu 1, Minor) — RPC gövdesi ileride değişirse TypeError yerine
// tanımlı davranış.
export async function fetchRetentionSummary(orgId: string): Promise<RetentionSummary> {
  const { data, error } = await supabase.rpc('get_retention_summary', { p_organization_id: orgId });
  if (error) throw new Error(error.message);
  const row = (data as RetentionSummaryQueryRow[] | null)?.[0];
  if (!row) return RETENTION_SUMMARY_VARSAYILAN;
  return {
    retentionMonths: row.retention_months,
    politikaGuncellendi: row.politika_guncellendi,
    imhaBekleyen: row.imha_bekleyen,
    yaklasan: row.yaklasan,
    ayrilmisSilinmemis: row.ayrilmis_silinmemis,
    kuyrukBekleyen: row.kuyruk_bekleyen,
    sonImhaAt: row.son_imha_at,
    islemKaydiAy: row.islem_kaydi_ay,
    islemKaydiSatir: row.islem_kaydi_satir,
    islemKaydiImhaBekleyen: row.islem_kaydi_imha_bekleyen,
    islemKaydiSonImhaAt: row.islem_kaydi_son_imha_at,
  };
}

// G26 Bölüm 7 Görev 4 (D6) — `retention_policies.data_category` kapalı
// listesi 'islem_kaydi' ile genişledi (20260822130000_g26_erisim_log_
// saklama.sql). İkisi de aynı RPC'yi (save_retention_policy) paylaşır —
// ekran İKİ AYRI mutation/RPC YAZMAZ, tek çağrının parametresi değişir.
export type RetentionDataCategory = 'ayrilan_cocuk' | 'islem_kaydi';

export interface SaveRetentionPolicyInput {
  organizationId: string;
  retentionMonths: number | null; // null = imhayı KAPAT
  dataCategory: RetentionDataCategory;
}

// save_retention_policy RPC — jsonb TEK parametre (`p`), snake_case
// anahtarlar (RPC gövdesi `p->>'organization_id'` / `p->>'data_category'` /
// `p->>'retention_months'` okur — save_legal_text'in camelCase
// anahtarlarından FARKLI, 20260820120000_g26_saklama_rpc.sql:169,179,189
// AYNEN). `data_category` artık ÇAĞIRANDAN gelir — G26 Bölüm 7 Görev 4'ten
// önce bu ekranın TEK kategorisi 'ayrilan_cocuk' SABİT gönderilirdi, kart
// §3.1'in "Saklama ve İmha" kartı artık iki kategoriyi de yönetir.
export async function saveRetentionPolicy(input: SaveRetentionPolicyInput): Promise<void> {
  const { error } = await supabase.rpc('save_retention_policy', {
    p: {
      organization_id: input.organizationId,
      data_category: input.dataCategory,
      retention_months: input.retentionMonths,
    },
  });
  if (error) throw new Error(error.message);
}

// G57 Dalga D Görev D3 (2.1, D1) — "Bekleyen dosyaları sil" düğmesi: imha
// kuyruğunu (`purge_queue`) storage'da fiilen işleyen `purge-storage` Edge
// Function'ını yönetici tetikler (cron/pg_net YOK — D1 kararı, plan §"Dalga
// D"). İstemci kalıbı features/children/api.ts:upsertChild İLE AYNI
// (`supabase.functions.invoke` + hata kodunu `edgeErrorCode` ile çöz —
// features/shared/edge-error.ts, children/auth/onboarding'in ZATEN
// paylaştığı ortak yardımcı). Parti büyüklüğü (200 satır/çağrı) EF'te sabit
// — `kalan > 0` ise ekran kullanıcıyı yeniden tıklamaya yönlendirir
// (messages.ts:saklama.kuyruk.sonuc).
export async function processPurgeQueue(
  orgId: string,
): Promise<{ secilen: number; silinen: number; kalan: number }> {
  const { data, error } = await supabase.functions.invoke('purge-storage', {
    body: { action: 'process', organization_id: orgId },
  });
  const row = data as { ok?: boolean; secilen?: number; silinen?: number; kalan?: number } | null;
  if (error || row?.ok !== true) throw new Error(error ? await edgeErrorCode(error) : 'bilinmeyen');
  return { secilen: row.secilen ?? 0, silinen: row.silinen ?? 0, kalan: row.kalan ?? 0 };
}

// ════════════════════════════════════════════════════════════════════
// G26 Bölüm 6 Görev 5 — "Sistemdeki Verilerim" bölümü (personel kendi-
// verisi, D5). routes/settings/hesabim/profil.tsx'te TÜM roller için render edilen
// salt-okunur bölüm — kaynak iki tablo: `profiles` (ad soyad — e-posta
// BİLEREK BURADAN GELMEZ, çağıran component `useSession()`'dan okur, aynı
// hesabim/profil.tsx email (session) kalıbı) ve `organization_members` (rol/durum/katılma —
// `profiles_select`/`org_members_select` HER rol için açık,
// 20260727214711_platform.sql:185-196). Y5-3b: hesabı personel kaydına bağlayan
// kolon kalktığı için personel kaydı ve izin tarihçesi kısımları kalktı.
// DB enum değerleri (role/status) HAM taşınır — gösterim etiketi
// messages.ts'teki label map'lerden üretilir (Global Kısıtlar).
// ════════════════════════════════════════════════════════════════════

export interface SistemdekiVerilerim {
  profil: { fullName: string | null };
  uyelik: { role: Role; status: 'active' | 'suspended'; joinedAt: string } | null;
}

interface SistemdekiVerilerimProfilRow {
  full_name: string | null;
}

interface SistemdekiVerilerimUyelikRow {
  role: Role;
  status: 'active' | 'suspended';
  joined_at: string;
}

// profil/üyelik PARALEL (Promise.all — birbirinden bağımsız iki sorgu).
export async function fetchSistemdekiVerilerim(orgId: string, userId: string): Promise<SistemdekiVerilerim> {
  const [profilResult, uyelikResult] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', userId).maybeSingle(),
    supabase
      .from('organization_members')
      .select('role,status,joined_at')
      .eq('organization_id', orgId)
      .eq('user_id', userId)
      .maybeSingle(),
  ]);
  if (profilResult.error) throw new Error(profilResult.error.message);
  if (uyelikResult.error) throw new Error(uyelikResult.error.message);

  const profilRow = profilResult.data as SistemdekiVerilerimProfilRow | null;
  const uyelikRow = uyelikResult.data as SistemdekiVerilerimUyelikRow | null;

  return {
    profil: { fullName: profilRow?.full_name ?? null },
    uyelik: uyelikRow ? { role: uyelikRow.role, status: uyelikRow.status, joinedAt: uyelikRow.joined_at } : null,
  };
}

// ════════════════════════════════════════════════════════════════════
// G26 Bölüm 7 Görev 3 — "İşlem ve Erişim Kayıtları" kartı: `get_audit_entries`
// DEFINER RPC'sinin (org.audit — yalnız owner; G55 KARAR-022) salt-okunur,
// sayfalanmış listesi. Kaynak: 20260822120000_g26_erisim_log_ekran.sql. `audit_log`'a
// UI'dan DOĞRUDAN PostgREST select YASAK (kart §6.13) — bu ekran YALNIZ bu
// RPC'den beslenir. Ham `actor_id`/`diff` istemciye HİÇ gelmez (D5 veri
// minimizasyonu, RPC seviyesinde zaten dışarıda bırakılır).
// ════════════════════════════════════════════════════════════════════

export interface AuditEntryRow {
  id: number;
  createdAt: string;
  action: AuditAction;
  entityType: string | null;
  aktorAd: string | null;
  aktorVar: boolean;
  ip: string | null;
}

interface AuditEntriesQueryRow {
  id: number;
  created_at: string;
  action: AuditAction;
  entity_type: string | null;
  aktor_ad: string | null;
  aktor_var: boolean;
  ip: string | null;
  daha_var: boolean;
}

export interface FetchAuditEntriesInput {
  organizationId: string;
  baslangic: string | null;
  bitis: string | null;
  islem: string | null;
  imlec: number | null;
}

export interface AuditEntriesPage {
  rows: AuditEntryRow[];
  dahaVar: boolean;
}

// snake_case anahtarlar (RPC gövdesi p->>'organization_id'/'baslangic'/
// 'bitis'/'islem'/'imlec' okur — save_retention_policy AYNEN). Dönen dizi
// boşsa dahaVar = false (savunma derinliği — RETENTION_SUMMARY_VARSAYILAN
// sigortası — fetchRetentionSummary kalıbı AYNEN); dolu iken her satırın daha_var'ı EŞİT (RPC gövdesi
// sabit bir alt-sorgu değeri döner) — son satırdan okumak yeterli.
export async function fetchAuditEntries(input: FetchAuditEntriesInput): Promise<AuditEntriesPage> {
  const { data, error } = await supabase.rpc('get_audit_entries', {
    p: {
      organization_id: input.organizationId,
      baslangic: input.baslangic,
      bitis: input.bitis,
      islem: input.islem,
      imlec: input.imlec,
    },
  });
  if (error) throw new Error(error.message);
  const rows = (data as AuditEntriesQueryRow[] | null) ?? [];
  if (rows.length === 0) return { rows: [], dahaVar: false };
  return {
    rows: rows.map((row) => ({
      id: row.id,
      createdAt: row.created_at,
      action: row.action,
      entityType: row.entity_type,
      aktorAd: row.aktor_ad,
      aktorVar: row.aktor_var,
      ip: row.ip,
    })),
    dahaVar: rows[rows.length - 1].daha_var,
  };
}

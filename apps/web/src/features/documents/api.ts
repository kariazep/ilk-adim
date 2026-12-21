import { supabase } from '../../lib/supabase';
import { edgeErrorCode } from '../shared/edge-error';
import { incelemeBekliyor } from './filtreler';
import type {
  BelgeDurumInput,
  DocumentDurum,
  DocumentZorunluluk,
  DocumentYenileme,
  KatalogInput,
  KayitFormuSlug,
  UretilenBelgeTuru,
} from '@shared/documents';
import { trIcerir } from '@shared/turkish-search';

// features/documents/api.ts — G45 E13: belge etiketleri koddan veritabanına
// taşındı (document_catalog, Görev 1-9). Bu dosya artık ÜÇ RPC ailesini
// sarmalar (Görev 4/5/6'nın rapor ettiği KESİN sözleşmeler — tahmin edilmedi,
// uygulayıcı raporları okunarak birebir uygulandı; veli salt-okunur
// get_guardian_documents sarmalayıcısı Y4-9a'da kalktı):
//   - get_document_compliance  → fetchDocumentCompliance (personel roster)
//   - save/delete_document_catalog + (Görev 1'in) katalog okuması → katalog CRUD
// Checkbox-dosya BAĞIMSIZLIĞI (G12/G13 devir notu) HÂLÂ geçerli: yükleme
// üçlüsü (requestDocumentUpload/finalizeDocument/signDocumentView) ve
// uploadChildDocumentFile bu görevin KAPSAMI DIŞINDA — AYNEN kalır.

export const documentKeys = {
  all: (orgId: string) => ['org', orgId, 'documents'] as const,
  compliance: (orgId: string, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'documents', 'compliance'] as const)
      : (['org', orgId, 'documents', 'compliance', kampus] as const),
  // Bilinçli ek (brief'in "Produces" listesinin ÖTESİNDE) — /documents
  // ekranının R2 gereği uyarlanması için gerekli: fetchDocumentMatrix'in
  // (aşağıda) sorgu anahtarı. Faz 2/3'ün TÜKETTİĞİ imza `compliance`dir;
  // `matrix` yalnız bu ekranın kendi iç birleşimi.
  matrix: (orgId: string, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'documents', 'matrix'] as const)
      : (['org', orgId, 'documents', 'matrix', kampus] as const),
  catalog: (orgId: string) => ['org', orgId, 'documents', 'catalog'] as const,
  guardian: (orgId: string, childId: string) => ['org', orgId, 'documents', 'guardian', childId] as const,
  // G89-D — `document-pdf` EF'inin ürettiği/kaydettiği belgeler (generated_
  // documents). documentKeys.all(orgId)'in ÖNEKİ altında (['org', orgId,
  // 'documents', …]) — bilinçli: `all` invalidasyonu bu anahtarı da kapsar,
  // ayrı bir bare-invalidate GEREKMEZ.
  generated: (orgId: string, childId: string) => ['org', orgId, 'documents', 'generated', childId] as const,
};

// ── get_document_compliance (Görev 4) — personel roster + uyum ────────────

export interface DocumentBelgeHucresi {
  docType: string;
  etiket: string;
  kisaEtiket: string;
  aciklama: string | null;
  zorunluluk: DocumentZorunluluk;
  yenileme: DocumentYenileme;
  dosyaIzinli: boolean;
  sira: number;
  gerekli: boolean;
  durum: DocumentDurum;
  eksik: boolean;
  geciken: boolean;
  yenilenmeli: boolean;
  sonTarih: string | null;
  teslimTarihi: string | null;
  notMetni: string | null;
  dosyaVar: boolean;
}

export interface DocumentChildRow {
  childId: string;
  ad: string;
  soyad: string;
  classId: string | null;
  sinif: string | null;
  // İnceleme düzeltmesi (Important #2) — classes.color DB'de `text` (ör.
  // 'class-3' token adı, 20260727221226_domain_core.sql:18); `sinif_renk`
  // SQL'de bu değeri OLDUĞU GİBİ (metin) döner, sayı DEĞİL. `number | null`
  // yanlış bir tip beyanıydı ("as" çalışma zamanında dönüşüm yapmaz — alanda
  // hâlâ "class-3" string'i kalırdı). Faz 2 rozet çizerken eski documents/
  // api.ts:toColorIndex İLE AYNI regex'i (`class-([1-6])`) KENDİSİ uygular —
  // dönüşüm TÜKETEN yerin sorumluluğu, veri katmanı ham metni olduğu gibi taşır.
  sinifRenk: string | null;
  specialEducation: boolean;
  gerekliSayisi: number;
  tamamSayisi: number;
  eksikSayisi: number;
  gecikenSayisi: number;
  belgeler: DocumentBelgeHucresi[];
}

export interface DocumentComplianceOzet {
  toplam: number;
  eksiksiz: number;
  eksik: number;
  geciken: number;
  oran: number;
}

export interface DocumentCompliance {
  satirlar: DocumentChildRow[];
  ozet: DocumentComplianceOzet;
}

export async function fetchDocumentCompliance(
  orgId: string,
  locationId?: string | null,
): Promise<DocumentCompliance> {
  const { data, error } = await supabase.rpc('get_document_compliance', {
    p: { organization_id: orgId, ...(locationId ? { location_id: locationId } : {}) },
  });
  if (error) throw new Error(error.message);
  const ham = data as {
    satirlar: Record<string, unknown>[];
    ozet: DocumentComplianceOzet;
  };
  return {
    ozet: ham.ozet,
    satirlar: ham.satirlar.map((s) => ({
      childId: s.child_id as string,
      ad: s.ad as string,
      soyad: s.soyad as string,
      classId: (s.class_id as string | null) ?? null,
      sinif: (s.sinif as string | null) ?? null,
      sinifRenk: (s.sinif_renk as string | null) ?? null,
      specialEducation: Boolean(s.special_education),
      gerekliSayisi: Number(s.gerekli_sayisi ?? 0),
      tamamSayisi: Number(s.tamam_sayisi ?? 0),
      eksikSayisi: Number(s.eksik_sayisi ?? 0),
      gecikenSayisi: Number(s.geciken_sayisi ?? 0),
      belgeler: ((s.belgeler as Record<string, unknown>[]) ?? []).map((b) => ({
        docType: b.doc_type as string,
        etiket: b.etiket as string,
        kisaEtiket: b.kisa_etiket as string,
        aciklama: (b.aciklama as string | null) ?? null,
        zorunluluk: b.zorunluluk as DocumentZorunluluk,
        yenileme: b.yenileme as DocumentYenileme,
        dosyaIzinli: Boolean(b.dosya_izinli),
        sira: Number(b.sira ?? 0),
        gerekli: Boolean(b.gerekli),
        durum: b.durum as DocumentDurum,
        eksik: Boolean(b.eksik),
        geciken: Boolean(b.geciken),
        yenilenmeli: Boolean(b.yenilenmeli),
        sonTarih: (b.son_tarih as string | null) ?? null,
        teslimTarihi: (b.teslim_tarihi as string | null) ?? null,
        notMetni: (b.not_metni as string | null) ?? null,
        dosyaVar: Boolean(b.dosya_var),
      })),
    })),
  };
}

export async function setChildDocument(orgId: string, childId: string, input: BelgeDurumInput): Promise<void> {
  const { error } = await supabase.rpc('set_child_document', {
    p: {
      organization_id: orgId,
      child_id: childId,
      doc_type: input.docType,
      durum: input.durum,
      ...(input.notMetni ? { not_metni: input.notMetni } : {}),
    },
  });
  if (error) throw new Error(error.message);
}

// ── Katalog CRUD (Görev 6) — save/delete_document_catalog ─────────────────

export interface DocumentCatalogRow {
  organizationId: string;
  docType: string;
  etiket: string;
  kisaEtiket: string;
  aciklama: string | null;
  zorunluluk: DocumentZorunluluk;
  kosul: 'ozel_egitim' | null;
  yenileme: DocumentYenileme;
  sonTarihGun: number;
  dosyaIzinli: boolean;
  sistemTuru: boolean;
  aktif: boolean;
  sira: number;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

function mapKatalogRow(r: Record<string, unknown>): DocumentCatalogRow {
  return {
    organizationId: r.organization_id as string,
    docType: r.doc_type as string,
    etiket: r.etiket as string,
    kisaEtiket: r.kisa_etiket as string,
    aciklama: (r.aciklama as string | null) ?? null,
    zorunluluk: r.zorunluluk as DocumentZorunluluk,
    kosul: (r.kosul as 'ozel_egitim' | null) ?? null,
    yenileme: r.yenileme as DocumentYenileme,
    sonTarihGun: Number(r.son_tarih_gun ?? 0),
    dosyaIzinli: Boolean(r.dosya_izinli),
    sistemTuru: Boolean(r.sistem_turu),
    aktif: Boolean(r.aktif),
    sira: Number(r.sira ?? 0),
    updatedBy: (r.updated_by as string | null) ?? null,
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
  };
}

// Görev 1'in tohumladığı document_catalog tablosunun düz okuması (RLS zaten
// org-izole eder) — Faz 2'nin /settings/evrak (bugün /settings/kayit/evrak) listesi bunu tüketecek.
export async function fetchDocumentCatalog(orgId: string): Promise<DocumentCatalogRow[]> {
  const { data, error } = await supabase
    .from('document_catalog')
    .select(
      'organization_id,doc_type,etiket,kisa_etiket,aciklama,zorunluluk,kosul,yenileme,son_tarih_gun,dosya_izinli,sistem_turu,aktif,sira,updated_by,created_at,updated_at',
    )
    .eq('organization_id', orgId)
    .order('sira', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as Record<string, unknown>[]).map(mapKatalogRow);
}

export async function saveDocumentCatalog(orgId: string, input: KatalogInput): Promise<DocumentCatalogRow> {
  const { data, error } = await supabase.rpc('save_document_catalog', {
    p: {
      organization_id: orgId,
      ...(input.docType ? { doc_type: input.docType } : {}),
      etiket: input.etiket,
      kisa_etiket: input.kisaEtiket,
      ...(input.aciklama ? { aciklama: input.aciklama } : {}),
      zorunluluk: input.zorunluluk,
      ...(input.kosul ? { kosul: input.kosul } : {}),
      yenileme: input.yenileme,
      son_tarih_gun: input.sonTarihGun,
      dosya_izinli: input.dosyaIzinli,
      aktif: input.aktif,
      sira: input.sira,
    },
  });
  if (error) throw new Error(error.message);
  return mapKatalogRow(data as Record<string, unknown>);
}

export async function deleteDocumentCatalog(orgId: string, docType: string): Promise<void> {
  const { error } = await supabase.rpc('delete_document_catalog', {
    p: { organization_id: orgId, doc_type: docType },
  });
  if (error) throw new Error(error.message);
}

// ── /documents ekranı için birleşim katmanı (R2) ───────────────────────────
// get_document_compliance (Görev 4) veli iletişim bilgisi TAŞIMAZ (yalnız
// roster+uyum) — kaynak yalnızca ad/soyad/sınıf/belge durumu döner. Ekranın
// BUGÜNKÜ davranışı (tebligat modalı, satırdaki "Veli:" etiketi) veli
// adı/telefonuna ihtiyaç duyduğundan, `children`/`child_guardians` üzerinden
// AYRI ve HAFİF bir tamamlayıcı sorgu (RLS zaten org-izole eder, SQL/RLS'e
// DOKUNULMADI) eklenir — eski fetchChildDocuments'ın veli-seçim zincirinin
// (selectTebligatGuardian) BİREBİR aynısı, yalnız artık `child_documents`
// sorgusu YOK (o veri artık RPC'den geliyor). documentKeys.compliance
// (Faz 2/3'ün tükettiği kanonik anahtar) BURADA DEĞİŞMEZ; bu birleşim yalnız
// documentKeys.matrix altında yaşar.

export interface DocumentGuardianContact {
  guardianName: string | null;
  guardianPhone: string | null;
}

export interface DocumentMatrixRow extends DocumentChildRow, DocumentGuardianContact {}

export interface DocumentMatrix {
  satirlar: DocumentMatrixRow[];
  ozet: DocumentComplianceOzet;
}

interface DocumentGuardianQueryRow {
  id: string;
  child_guardians: {
    is_primary: boolean;
    is_legal_representative: boolean;
    guardians: { full_name: string; phone: string } | null;
  }[];
}

const DOCUMENT_GUARDIAN_SELECT = 'id,child_guardians(is_primary,is_legal_representative,guardians(full_name,phone))';

// G22 Faz 4 — tebligat alıcı seçim zinciri: yasal temsilci (birincil
// öncelikli) → birincil → yok — eski documents/api.ts:selectTebligatGuardian
// İLE AYNI mantık (kopyalandı, kaynak sorgu şekli değişmedi).
function selectTebligatGuardian(
  rows: DocumentGuardianQueryRow['child_guardians'],
): { full_name: string; phone: string } | null {
  const legalReps = rows.filter((row) => row.is_legal_representative && row.guardians !== null);
  const legalPrimary = legalReps.find((row) => row.is_primary);
  const chosen = legalPrimary ?? legalReps[0] ?? rows.find((row) => row.is_primary && row.guardians !== null);
  return chosen?.guardians ?? null;
}

export async function fetchDocumentGuardianContacts(orgId: string): Promise<Record<string, DocumentGuardianContact>> {
  const { data, error } = await supabase
    .from('children')
    .select(DOCUMENT_GUARDIAN_SELECT)
    .eq('organization_id', orgId)
    .is('deleted_at', null);
  if (error) throw new Error(error.message);
  const rows = data as unknown as DocumentGuardianQueryRow[];
  const result: Record<string, DocumentGuardianContact> = {};
  for (const row of rows) {
    const guardian = selectTebligatGuardian(row.child_guardians);
    result[row.id] = { guardianName: guardian?.full_name ?? null, guardianPhone: guardian?.phone ?? null };
  }
  return result;
}

export async function fetchDocumentMatrix(orgId: string, locationId?: string | null): Promise<DocumentMatrix> {
  const [compliance, contacts] = await Promise.all([
    fetchDocumentCompliance(orgId, locationId),
    fetchDocumentGuardianContacts(orgId),
  ]);
  return {
    ozet: compliance.ozet,
    satirlar: compliance.satirlar.map((row) => ({
      ...row,
      ...(contacts[row.childId] ?? { guardianName: null, guardianPhone: null }),
    })),
  };
}

// ── Filtreler (arama, Eksik-Belge, Uyum, Sınıf) ─────────────────────────────
// G20 Faz 5A'nın "Grup" (sabah/öğle) filtresi KALDIRILDI — get_document_
// compliance dönüşü `shift` alanı TAŞIMAZ (Görev 4 sözleşmesi, roster artık
// katalog-kesişimli; eski documents/api.ts:DocumentChildRow'un `shift` alanı
// hiçbir zaman gösterilen bir kolon DEĞİLDİ — yalnız bu filtrenin veri
// kaynağıydı). K-G45-9 (kullanıcı kararı 2026-09-04) — Faz 2 Görev 5 kaybolan
// vardiya filtresinin YERİNE bir sınıf filtresi ekledi (`classId`); veri
// kaynağı `sinif`/`classId` zaten satırda mevcuttu, migration GEREKMEDİ.
// `tumu`/`tam`/`eksik`e ek olarak `geciken` (gecikenSayisi>0) ve `inceleme`
// (en az bir gerekli belge `teslim_edildi` — onay bekliyor) eklendi.

export type DocumentComplianceFilter = 'tumu' | 'tam' | 'eksik' | 'geciken' | 'inceleme';

export interface DocumentFilters {
  search: string;
  docType: string | null;
  compliance: DocumentComplianceFilter;
  // K-G45-9 (kullanıcı kararı 2026-09-04) — kaybolan vardiya filtresinin
  // YERİNE sınıf filtresi. `classId` get_document_compliance dönüşünde ZATEN
  // var; `shift` RPC'ye EKLENMEDİ (migration gerekmedi).
  classId: string | null;
}

// missingDocs — eski documents/api.ts'in aynı adlı yardımcısının YERİNE
// geçer: "eksik" artık istemcide `!isSubmitted` HESAPLANMAZ (eski istemci
// modeli; is_submitted kolonu G59'da düşürüldü), SQL'in ürettiği
// `eksik` bayrağı doğrudan okunur (yalnız GEREKLİ ve eksik belgeler —
// isteğe bağlı/koşulu sağlanmayan türler tebligat/rapor listesine hiç girmez).
export function missingDocs(row: DocumentMatrixRow): DocumentBelgeHucresi[] {
  return row.belgeler.filter((b) => b.gerekli && b.eksik);
}

export function filterDocumentRows(rows: DocumentMatrixRow[], filters: DocumentFilters): DocumentMatrixRow[] {
  return rows.filter((row) => {
    // G113 T10 — arama Türkçe İ/ı duyarlıdır (trIcerir: "ipek" araması "İpek" kaydını bulur); sorgu ve ad
    // önceden küçültülmez, normalleştirme yalnız trIcerir içinde yapılır. Boş sorgu her satırı geçirir.
    const matchesSearch =
      trIcerir(`${row.ad} ${row.soyad}`, filters.search) || trIcerir(row.guardianName ?? '', filters.search);
    const matchesDoc = !filters.docType || row.belgeler.some((b) => b.docType === filters.docType && b.eksik);
    const matchesClass = !filters.classId || row.classId === filters.classId;
    const compliant = row.eksikSayisi === 0;
    // M-2 düzeltmesi (final bütün-dal incelemesi) — TEK kaynak artık
    // filtreler.ts:incelemeBekliyor (sortDocumentRows AYNI yardımcıyı okur).
    const matchesCompliance =
      filters.compliance === 'tumu' ||
      (filters.compliance === 'tam' && compliant) ||
      (filters.compliance === 'eksik' && !compliant) ||
      (filters.compliance === 'geciken' && row.gecikenSayisi > 0) ||
      (filters.compliance === 'inceleme' && incelemeBekliyor(row));
    return matchesSearch && matchesDoc && matchesClass && matchesCompliance;
  });
}

// ── Dosya yükleme akışı — manage-child-documents EF (G13, scope=child-document) ─
// media/api.ts:yukle İLE AYNI üç-adımlı akış (request-upload→
// uploadToSignedUrl→finalize), G13'ün sözleşmesi path-tabanlı (id DEĞİL):
// finalize/sign-view yalnız `{path}` alır. Bu üç sarmalayıcı + uploadChild-
// DocumentFile G45 Görev 10 kapsamı DIŞINDA — AYNEN kalır (brief AYNEN).

const DOCUMENT_BUCKET = 'documents';

const CONTENT_TYPE_WHITELIST = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const DOCUMENT_ACCEPT_TYPES = CONTENT_TYPE_WHITELIST;
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024; // EF MAX_UPLOAD_BYTES aynası.

interface RequestUploadResponse {
  path: string;
  token: string;
  upload_sig: string;
}

export async function requestDocumentUpload(
  orgId: string,
  childId: string,
  docType: string,
  file: File,
): Promise<RequestUploadResponse> {
  const { data, error } = await supabase.functions.invoke('manage-child-documents', {
    body: {
      action: 'request-upload',
      scope: 'child-document',
      organization_id: orgId,
      child_id: childId,
      doc_type: docType,
      file_name: file.name,
      content_type: file.type,
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return data as RequestUploadResponse;
}

export async function finalizeDocument(path: string, uploadSig: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-child-documents', {
    body: { action: 'finalize', path, upload_sig: uploadSig },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { path: string }).path;
}

export async function signDocumentView(path: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-child-documents', {
    body: { action: 'sign-view', path },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { url: string }).url;
}

// ── Dosya görüntüleme (E16) — dar kapsamlı, tıklama anında ────────────────
// get_document_compliance `file_path` DÖNDÜRMEZ (roster ölçekli bir RPC'ye
// PII eklemek tüm listeye yayardı). Personelin `child_documents` üzerinde
// zaten `select` yetkisi var (RLS child_documents_staff_select) — yol TEK
// SATIR olarak, yalnız kullanıcı "Görüntüle"ye bastığında çekilir.

export async function fetchDocumentFilePath(
  orgId: string,
  childId: string,
  docType: string,
): Promise<{ id: string; filePath: string | null } | null> {
  const { data, error } = await supabase
    .from('child_documents')
    .select('id,file_path')
    .eq('organization_id', orgId)
    .eq('child_id', childId)
    .eq('doc_type', docType)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const row = data as { id: string; file_path: string | null };
  return { id: row.id, filePath: row.file_path };
}

// spec §9 — her dosya görüntülemesi bir `pii.viewed` denetim kaydı üretir.
// Kayıt imzalı URL'den ÖNCE yazılır: imza başarısız olsa bile "görüntülemeye
// teşebbüs edildi" izi kalır, tersi sırada iz kaybolurdu.
export async function acDocumentDosyasi(orgId: string, childId: string, docType: string): Promise<string> {
  const kayit = await fetchDocumentFilePath(orgId, childId, docType);
  if (!kayit || !kayit.filePath) throw new Error('bulunamadi');
  const { error } = await supabase.rpc('log_pii_view', {
    p_org: orgId,
    p_entity_type: 'child_document',
    p_entity_id: kayit.id,
    p_field: 'file_path',
  });
  if (error) throw new Error(error.message);
  return signDocumentView(kayit.filePath);
}

export async function uploadChildDocumentFile(
  orgId: string,
  childId: string,
  docType: string,
  file: File,
): Promise<string> {
  if (!CONTENT_TYPE_WHITELIST.includes(file.type)) throw new Error('gecersiz_girdi');
  if (file.size > DOCUMENT_MAX_BYTES) throw new Error('gecersiz_girdi');
  const { path, token, upload_sig: uploadSig } = await requestDocumentUpload(orgId, childId, docType, file);
  const { error: uploadError } = await supabase.storage.from(DOCUMENT_BUCKET).uploadToSignedUrl(path, token, file);
  if (uploadError) throw new Error(uploadError.message || 'bilinmeyen');
  return finalizeDocument(path, uploadSig);
}

// ── Üretilen belgeler (G89-D) — sunucu tarafında `document-pdf` EF'inin
// ürettiği/kaydettiği PDF'ler (`generated_documents` tablosu, G89-C). Üç EF
// eylemi `fees/api.ts:recordPayment` kalıbının AYNISI
// (`supabase.functions.invoke('document-pdf', {body})`, gövde zarfı
// `{data:…}`, hata `edgeErrorCode`'dan Error mesajına). Katalog CRUD/roster
// RPC'lerinden (yukarıdaki bölümler) BAĞIMSIZ — `generated_documents`in
// yazma yüzeyi PostgREST'te YOK, yalnız EF üzerinden üretilir.

export interface GeneratedDocument {
  id: string;
  childId: string;
  tur: UretilenBelgeTuru;
  paymentId: string | null;
  surum: string;
  byteSize: number;
  createdAt: string;
}

interface GeneratedDocumentQueryRow {
  id: string;
  child_id: string;
  tur: UretilenBelgeTuru;
  payment_id: string | null;
  surum: string;
  byte_size: number | string;
  created_at: string;
}

export async function fetchGeneratedDocuments(orgId: string, childId: string): Promise<GeneratedDocument[]> {
  const { data, error } = await supabase
    .from('generated_documents')
    .select('id,child_id,tur,payment_id,surum,byte_size,created_at')
    .eq('organization_id', orgId)
    .eq('child_id', childId)
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as GeneratedDocumentQueryRow[];
  return rows.map((r) => ({
    id: r.id,
    childId: r.child_id,
    tur: r.tur,
    paymentId: r.payment_id,
    surum: r.surum,
    byteSize: Number(r.byte_size),
    createdAt: r.created_at,
  }));
}

export async function generateDocumentPdf(
  orgId: string,
  childId: string,
  form: KayitFormuSlug,
): Promise<{ id: string; byteSize: number }> {
  const { data, error } = await supabase.functions.invoke('document-pdf', {
    body: { action: 'generate', organization_id: orgId, child_id: childId, form },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  const sonuc = (data as { data: { id: string; byte_size: number } }).data;
  return { id: sonuc.id, byteSize: Number(sonuc.byte_size) };
}

export async function generateReceiptPdf(
  orgId: string,
  paymentId: string,
): Promise<{ id: string; byteSize: number; mevcut: boolean }> {
  const { data, error } = await supabase.functions.invoke('document-pdf', {
    body: { action: 'receipt', organization_id: orgId, payment_id: paymentId },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  const sonuc = (data as { data: { id: string; byte_size: number; mevcut: boolean } }).data;
  return { id: sonuc.id, byteSize: Number(sonuc.byte_size), mevcut: sonuc.mevcut };
}

export async function signGeneratedDocumentView(orgId: string, id: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('document-pdf', {
    body: { action: 'sign-view', organization_id: orgId, id },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: { url: string } }).data.url;
}

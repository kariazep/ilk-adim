import { differenceInYears } from 'date-fns';
import type { ChildFormInput, ChildStatus, Relation } from '@shared/children';
// G65 Dalga B (T6) — tek kaynak: `CHILD_PHOTO_MAX_BYTES` artık @shared/
// children'da tanımlı (features/reports/api.ts de AYNI kaynağı kullanır).
import { CHILD_PHOTO_MAX_BYTES } from '@shared/children';
import { turkishSearchVariants } from '@shared/turkish-search';
import type { ImportRpcRow, ImportDenemeSonucu, ImportYazmaSonucu } from '@shared/children-import';
import type { ClassColorIndex } from '../../components/ui/class-badge';
import { supabase } from '../../lib/supabase';
import { edgeErrorCode } from '../shared/edge-error';

// features/children/api.ts — /children (Görev 5), çocuk formu (Görev 6/7),
// /children/:childId detayı (Görev 8) ve sınıf detayındaki "Sınıfın
// Çocukları" bölümünün (Görev 9) supabase katmanı. İş kuralı 3 SECURITY
// DEFINER RPC'sinde (bkz. supabase/functions/manage-child/index.ts +
// supabase/migrations/20260730100000_children.sql) — çocuk YAZMA burada
// HİÇ doğrudan `children` tablosuna gitmez, hep manage-child EF'ine (RLS
// yalnız OKUMAYA açık, owner/admin dahil yazma RPC üzerinden). Okuma
// (fetchChildrenPage/fetchChildDetail) doğrudan PostgREST — RLS zaten
// teacher'ı kendi sınıfına, guardian'ı kendi çocuğuna daraltıyor (G1).
//
// PostgREST gömme notu (bu görevde CANLI DOĞRULANDI — G4-A7'deki PGRST200
// sorunundan FARKLI): o sorun yalnız auth.users üzerinden geçen profil
// bağları (organization_members→profiles) için geçerliydi; Y4-7'den beri sınıf
// öğretmeni de doğrudan FK'lı (class_teachers.staff_member_id→staff_members).
// children.class_id→classes(id) VE
// child_guardians.{child_id,guardian_id}→{children,guardians}(id) DOĞRUDAN
// FK'lı — yerel yığına karşı service_role ile curl doğrulandı:
// `children?select=id,classes(name,color),child_guardians(is_primary,
// guardians(full_name,phone))` 200 döndü, gömme dolu geldi (geçici test
// verisiyle: guardian + child_guardians satırı ekleyip embed'in dolu
// döndüğü görüldü, sonra temizlendi). Bu yüzden fetchChildrenPage/
// fetchChildDetail TEK sorguda gömme kullanır — classes/staff'taki
// iki-sorgu + istemci-birleşim deseni BURADA GEREKMEZ.

export const childrenKeys = {
  // G64 — içe aktarma sonrası kök invalidation; list/detail/emergency-list
  // bu önekin altındadır.
  all: (orgId: string) => ['org', orgId, 'children'] as const,
  // G20 Faz 5A — `kampus` SON parça (kampusAnahtari(activeLocationId));
  // mevcut parametrelerin sırası korunur. OPSİYONEL VE koşullu eklenir
  // (verilmezse anahtara HİÇ girmez) — ['org',orgId,'children','list',filters]
  // hâlâ geçerli bir ÖNEK (prefix) kalır ki ileride bu factory'yle invalidate
  // edilirse TÜM kampüs varyantlarını yakalasın (classKeys.list/staffKeys.list
  // İLE AYNI "baked-in default PREFIX invalidation'ı bozar" dersi — sınıf/
  // çocuk bağlamında ÖNCEDEN tek kampüse daralan çağıranlar — classes/
  // detail.tsx "Sınıfın Çocukları", generate-invoices-dialog.tsx — kampüs
  // parçası hiç GEÇİRMEZ).
  list: (orgId: string, filters: ChildListFilters, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'children', 'list', filters] as const)
      : (['org', orgId, 'children', 'list', filters, kampus] as const),
  detail: (orgId: string, childId: string) => ['org', orgId, 'children', 'detail', childId] as const,
  // G22 Faz 5 — "Acil Durum Listesi" yazdırma aracı (routes/children/index.tsx).
  // `list`in AYNI opsiyonel-kampüs-sonek kalıbı (kampus verilmezse anahtara
  // HİÇ girmez) — filtrelere (araç çubuğuna) DUYARLI olmalı (brief AYNEN),
  // bu yüzden aynı `ChildListFilters` nesnesini taşır; sayfalama YOK (tam
  // liste, print).
  emergencyList: (orgId: string, filters: ChildListFilters, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'children', 'emergency-list', filters] as const)
      : (['org', orgId, 'children', 'emergency-list', filters, kampus] as const),
};

export interface ChildListFilters {
  search: string;
  classId: string | null;
  status: ChildStatus | null;
}

export interface ChildRow {
  id: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  status: ChildStatus;
  photoUrl: string | null;
  // Görev 8 (§11.1 #36, ConsentBadge devri) — foto-rıza hızlı-erişim
  // kopyası (children.photo_consent, §7.2c). Kanonik kaynak `consents`
  // tablosudur (set_consent RPC) — bu kolon YALNIZ liste/kart hızlı gösterim
  // içindir, tarihçe/detay için features/privacy/api.ts kullanılır.
  photoConsent: boolean;
  classId: string | null;
  className: string | null;
  classColorIndex: ClassColorIndex | null;
  primaryGuardian: { fullName: string; phone: string } | null;
  createdAt: string;
  // G20 Faz 5A — liste ekranının kampüs kolonu (yalnız "Tüm kampüsler" +
  // 2+ kampüste görünür, bkz. features/locations/filter.ts:kampusKolonuGorunur).
  // Opsiyonel: toChildRow DAİMA gerçek değer verir; repo genelinde
  // `Partial<ChildRow>` tabanlı yerel test fabrikaları (classes-detail/
  // children-list/fees-index — konu dışı) locationId'siz çalışmaya devam
  // eder (ClassSummary.locationId İLE AYNI G20 Faz 4C kararı).
  locationId?: string;
}

export interface ChildCursor {
  createdAt: string;
  id: string;
}

export interface ChildPage {
  rows: ChildRow[];
  nextCursor: ChildCursor | null;
}

// G22 Faz 4 — vasi mahkeme kararı belgesinin ChildGuardianDetail üzerindeki
// karşılığı (guardian_court_orders embed'i). Yalnız relation='vasi' bağlarda
// dolu bir satır BEKLENİR (RPC vasi öğede yazar/siler,
// 20260814130000_g22_vasi_rpc.sql:401-421) — diğer relation'larda null. documentPath EF'in
// (manage-guardian-documents) finalize ETTİĞİ yol, null = henüz yüklenmedi
// ("Mahkeme kararı eksik" rozeti bu alana bakar, Faz 5).
export interface GuardianCourtOrderDetail {
  courtDecisionDate: string;
  courtDecisionNo: string;
  courtName: string;
  documentPath: string | null;
}

export interface ChildGuardianDetail {
  guardianId: string;
  // G22 Faz 5 (task-5-brief §0-a bulgu 4 kapanışı) — child_guardians tablosunun
  // KENDİ satır id'si (guardian_id DEĞİL — o guardians tablosuna işaret eder).
  // Belge yükleme üçlüsünün (manage-guardian-documents EF, features/children/
  // api.ts alt bölümü) TEK girdisi budur — ÖNCEDEN select'te YOKTU, vasi belge
  // adımı/detay widget'ı bu alan olmadan hiç çağrı yapamazdı.
  childGuardianId: string;
  fullName: string;
  phone: string;
  email: string | null;
  relation: Relation;
  isPrimary: boolean;
  canPickup: boolean;
  isEmergencyContact: boolean;
  // G22 Faz 4 — vasi/veli mevzuat alanları (child_guardians'ın YENİ kolonları,
  // 20260814100000_g22_vasi_sema.sql). emergencyPriority/notes NULLABLE
  // (opsiyonel form alanları — girilmediyse DB'de NULL); courtOrder yalnız
  // relation='vasi' bağlarda dolu.
  isLegalRepresentative: boolean;
  receivesNotifications: boolean;
  emergencyPriority: number | null;
  notes: string | null;
  // G22 Faz 5 (task-5-brief §0-a bulgu 4 kapanışı) — `guardians.address`
  // Faz 2/4'te YALNIZ YAZILIYORDU (upsertChild → RPC), okuma tarafı hiç
  // YOKTU. Bu görevin ürün kararı: veli kartında gösterilir (KVKK: bu ekran
  // zaten yalnız personele açık — routes/children/detail.tsx yetkisiz kapısı).
  address: string | null;
  courtOrder: GuardianCourtOrderDetail | null;
}

export interface ChildDetail {
  id: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  gender: string | null;
  photoUrl: string | null;
  photoConsent: boolean;
  // G45 Faz 3 Görev 3 düzeltme turu 1 (K-G45-13) — RAM koşulunun okuma tarafı.
  // form.tsx'in defaultValues'ı BUNDAN besleniyor; eksik kalırsa DÜZENLEME
  // formu her zaman false'la açılır ve HER kayıtta mevcut true bayrağını
  // sessizce false'a çeker (C1 sınıfı regresyon) — bkz. children-form.test.tsx.
  specialEducation: boolean;
  enrollmentDate: string;
  status: ChildStatus;
  classId: string | null;
  className: string | null;
  classColorIndex: ClassColorIndex | null;
  // Y4-7 F8 — sınıf öğretmeni personel adları (künye "Sınıf öğretmeni" satırı). Opsiyonel:
  // fetchChildDetail DAİMA doldurur (sınıfsızsa boş dizi); liste dışı test fikstürleri kırılmasın.
  classTeacherNames?: string[];
  createdAt: string;
  guardians: ChildGuardianDetail[];
}

// G3 (@shared/children) ChildFormInput'un (guardians dahil) organizationId +
// opsiyonel childId (UPDATE modu) ile genişletilmişi — upsertChild TEK bir
// payload alır, EF'e camelCase→snake_case çevirip iletir (G1 jsonb
// sözleşmesi). Telefon HAM gider — normalize SQL tarafında (upsert_child_
// with_guardians, regexp_replace) yapılır, burada DOKUNULMAZ (G3 devir notu).
export interface UpsertChildPayload extends ChildFormInput {
  organizationId: string;
  childId?: string;
}

// `color` kolonu `class-${colorIndex}` biçimli token adı taşır — classes/
// api.ts'teki toColorIndex'in AYNI kalıbı (kopyalanamaz, orada export
// edilmiyor). Boş/geçersiz biçim → 1 (varsayılan).
function toColorIndex(color: string | null): ClassColorIndex {
  const match = color ? /^class-([1-6])$/.exec(color) : null;
  return (match ? Number(match[1]) : 1) as ClassColorIndex;
}

const PAGE_SIZE = 25;

const CHILD_LIST_SELECT =
  'id,first_name,last_name,birth_date,status,photo_url,photo_consent,class_id,created_at,location_id,classes(name,color),child_guardians(is_primary,guardians(full_name,phone))';

interface ChildListQueryRow {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string;
  status: ChildStatus;
  photo_url: string | null;
  photo_consent: boolean;
  class_id: string | null;
  created_at: string;
  location_id: string;
  classes: { name: string; color: string | null } | null;
  child_guardians: { is_primary: boolean; guardians: { full_name: string; phone: string } | null }[];
}

function toChildRow(row: ChildListQueryRow): ChildRow {
  const primary = row.child_guardians.find((g) => g.is_primary && g.guardians !== null);
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    birthDate: row.birth_date,
    status: row.status,
    photoUrl: row.photo_url,
    photoConsent: row.photo_consent,
    classId: row.class_id,
    className: row.classes?.name ?? null,
    classColorIndex: row.classes ? toColorIndex(row.classes.color) : null,
    primaryGuardian: primary?.guardians
      ? { fullName: primary.guardians.full_name, phone: primary.guardians.phone }
      : null,
    createdAt: row.created_at,
    locationId: row.location_id,
  };
}

// PostgREST or()/and() ifadeleri değerleri VİRGÜLLE ayrılmış bir "mantık
// ağacı" olarak parse eder — arama girdisi HAM gömülürse (`first_name.ilike.
// %a,b%`) değer içindeki virgül YENİ bir koşul başlangıcı sanılır ve
// PGRST100 ("failed to parse logic tree") ile 400 döner (canlı curl'le
// kanıtlandı: incelemeci bulgusu — DÜZELTME turu). PostgREST'in kaçış
// kuralı: değer ÇİFT TIRNAĞA alınır, tırnak içindeki `\` → `\\`, `"` → `\"`
// olarak öncelikle (SIRAYLA — önce ters bölü, sonra tırnak, aksi halde
// tırnak kaçışının eklediği `\` da kaçırılmış olurdu) kaçırılır. Canlı
// curl'le doğrulandı: virgüllü/tırnaklı/ters-bölülü değerler tırnaklı
// biçimde 200 dönüyor (`"%a\"b\\c,d%"` gibi).
function escapeOrFilterValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

// turkishSearchVariants — TEK kaynak artık `@shared/turkish-search` (Aşama
// 13 Görev 10; önceden bu dosyada AYNEN kopyaydı, gerekçe orada).

// Keyset (cursor) sayfalama — §11.2 #7/Global Constraints AYNEN: `order by
// created_at desc, id desc` + cursor varsa `or(created_at.lt.X,
// and(created_at.eq.X, id.lt.Y))`. limit 25; TAM 25 satır dönerse bir
// sonraki sayfa VAR sayılır (son satırdan yeni cursor kurulur) — 25'ten AZ
// dönerse liste bitmiştir (nextCursor null). filters.search TRIM edilir;
// boşsa arama or() HİÇ ÇAĞRILMAZ (classes/staff'taki "boş .in() atlanır"
// ihtiyatının arama karşılığı — burada PostgREST hata VERMEZ ama gereksiz
// bir `or()` çağrısı hiçbir satırı elemez, yine de temiz sorgu için atlanır).
export async function fetchChildrenPage(
  orgId: string,
  filters: ChildListFilters,
  cursor: ChildCursor | null,
  // G20 Faz 5A — seçili kampüs ('all' ise çağıran undefined geçer,
  // features/locations/filter.ts:kampusFiltresi). Sınıf filtresinin
  // (filters.classId) YANINA ayrı bir `.eq()` olarak AND'lenir — G04 sınıf
  // filtresi BOZULMAZ.
  locationId?: string,
): Promise<ChildPage> {
  let query = supabase.from('children').select(CHILD_LIST_SELECT).eq('organization_id', orgId).is('deleted_at', null);

  const search = filters.search.trim();
  if (search) {
    const clauses = turkishSearchVariants(search).flatMap((variant) => {
      const q = escapeOrFilterValue(variant);
      return [`first_name.ilike."%${q}%"`, `last_name.ilike."%${q}%"`];
    });
    query = query.or(clauses.join(','));
  }
  if (filters.classId) {
    query = query.eq('class_id', filters.classId);
  }
  if (filters.status) {
    query = query.eq('status', filters.status);
  }
  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  if (cursor) {
    query = query.or(
      `created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`,
    );
  }

  const { data, error } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(PAGE_SIZE);
  if (error) throw new Error(error.message);

  // `unknown` köprüsü GEREKLİ: bu proje supabase client'ı Database generic'i
  // OLMADAN kuruluyor (lib/supabase.ts) — bu durumda supabase-js'in select-
  // string tabanlı tip çıkarımı TÜM gömmeleri (to-one dahil) dizi sayar
  // (şema bilgisi olmadan kardinaliteyi bilemez). Gerçek PostgREST yanıtı
  // (curl'le doğrulandı) `classes` için TEKİL nesne döner — çıkarılan tip
  // ile gerçek çalışma-zamanı biçimi burada BİLİNÇLİ olarak ayrışıyor.
  const rows = (data as unknown as ChildListQueryRow[]).map(toChildRow);
  const last = rows[rows.length - 1];
  const nextCursor: ChildCursor | null =
    rows.length === PAGE_SIZE && last ? { createdAt: last.createdAt, id: last.id } : null;

  return { rows, nextCursor };
}

// G22 Faz 4 — child_guardians'ın YENİ kolonları (is_legal_representative/
// receives_notifications/emergency_priority/notes) + guardian_court_orders
// TERS-yönlü gömme (child_guardian_id UNIQUE — PostgREST'in "one-to-one
// relationship" kuralı: UNIQUE kısıtlı FK, HER İKİ yönde de TEKİL nesne
// döner, dizi DEĞİL — bkz. PostgREST dokümantasyonu "one-to-one"; bu proje
// Database generic'i olmadan kurulu bir istemci kullandığından çalışma-
// zamanı biçimi CANLI curl İLE DOĞRULANMADI, dosyanın üstündeki PostgREST
// gömme notundaki diğer embed'lerin AKSİNE — rapora AÇIKÇA not düşüldü,
// 🔒 canlı doğrulama önerilir). RLS (guardian_court_orders_select yalnız
// org.admin) veli/öğretmen için bu embed'i BOŞ döndürür — null-güvenli
// (aşağıdaki toGuardianDetail hiçbir alanda non-null assertion KULLANMAZ).
const CHILD_DETAIL_SELECT =
  'id,first_name,last_name,birth_date,gender,photo_url,photo_consent,special_education,enrollment_date,status,class_id,created_at,classes(name,color,class_teachers(staff_members(name))),child_guardians(id,relation,is_primary,can_pickup,is_emergency_contact,is_legal_representative,receives_notifications,emergency_priority,notes,guardian_court_orders(court_decision_date,court_decision_no,court_name,document_path),guardians(id,full_name,phone,email,address))';

interface ChildDetailQueryRow {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string;
  gender: string | null;
  photo_url: string | null;
  photo_consent: boolean;
  // G45 Faz 3 Görev 3 düzeltme turu 1 — ChildDetail.specialEducation yorumu AYNEN.
  special_education: boolean;
  enrollment_date: string;
  status: ChildStatus;
  class_id: string | null;
  created_at: string;
  // Y4-7 F8 — gömülü staff_members RLS nedeniyle null gelebilir; o satır atlanır.
  classes: {
    name: string;
    color: string | null;
    class_teachers: { staff_members: { name: string } | null }[];
  } | null;
  child_guardians: {
    // G22 Faz 5 — child_guardians'ın KENDİ id'si (yukarıdaki ChildGuardianDetail.
    // childGuardianId yorumu AYNEN).
    id: string;
    relation: Relation;
    is_primary: boolean;
    can_pickup: boolean;
    is_emergency_contact: boolean;
    is_legal_representative: boolean;
    receives_notifications: boolean;
    emergency_priority: number | null;
    notes: string | null;
    // Opus incelemesi (fix turu 1, IMPORTANT 1) — PostgREST'in "one-to-one"
    // tekil-nesne tespiti composite FK + tek-kolonlu UNIQUE kombinasyonunda
    // GARANTİ DEĞİL (repodaki diğer TÜM embed'ler ileri-yönlü, bu TERS-yönlü
    // embed için bir emsal YOK — bkz. CHILD_DETAIL_SELECT'in üstündeki not).
    // Şekil-BAĞIMSIZ ele alınır: nesne, dizi VEYA null gelebilir — normalize
    // aşağıdaki toGuardianDetail'de yapılır (courtOrderFromEmbed).
    guardian_court_orders:
      | { court_decision_date: string; court_decision_no: string; court_name: string; document_path: string | null }
      | { court_decision_date: string; court_decision_no: string; court_name: string; document_path: string | null }[]
      | null;
    guardians: {
      id: string;
      full_name: string;
      phone: string;
      email: string | null;
      // G22 Faz 5 — yalnız-yazma alanının okuma tarafı (üstteki ChildGuardianDetail.
      // address yorumu AYNEN).
      address: string | null;
    } | null;
  }[];
}

// Opus incelemesi (fix turu 1, IMPORTANT 1) — ChildDetailQueryRow'daki
// guardian_court_orders şekil-bağımsız normalize edilir: PostgREST tekil
// nesne (beklenen "one-to-one" durumu), boş dizi (`[]` — JS'te TRUTHY, eski
// kod `row.guardian_court_orders ?` kontrolüyle bunu YANLIŞLIKLA dolu
// sayardı, her veli undefined alanlı bir courtOrder nesnesi ALIRDI) veya
// dolu dizi (`[{...}]`) döndürebilir. Üç şekli de TEK noktadan çözer.
function courtOrderFromEmbed(
  embed: ChildDetailQueryRow['child_guardians'][number]['guardian_court_orders'],
): GuardianCourtOrderDetail | null {
  const row = Array.isArray(embed) ? (embed[0] ?? null) : embed;
  if (!row) return null;
  return {
    courtDecisionDate: row.court_decision_date,
    courtDecisionNo: row.court_decision_no,
    courtName: row.court_name,
    documentPath: row.document_path,
  };
}

// child_guardians satırının guardians'ı NULL olması normalde OLMAMALI
// (FK zorunlu, guardian hard-delete edilmiyor) — yine de savunmacı: böyle
// bir satır varsa sonuçtan SÜZÜLÜR (non-null assertion KULLANILMAZ).
function toGuardianDetail(
  row: ChildDetailQueryRow['child_guardians'][number],
): ChildGuardianDetail | null {
  if (!row.guardians) return null;
  return {
    guardianId: row.guardians.id,
    childGuardianId: row.id,
    fullName: row.guardians.full_name,
    phone: row.guardians.phone,
    email: row.guardians.email,
    relation: row.relation,
    isPrimary: row.is_primary,
    canPickup: row.can_pickup,
    isEmergencyContact: row.is_emergency_contact,
    isLegalRepresentative: row.is_legal_representative,
    receivesNotifications: row.receives_notifications,
    emergencyPriority: row.emergency_priority,
    notes: row.notes,
    address: row.guardians.address,
    courtOrder: courtOrderFromEmbed(row.guardian_court_orders),
  };
}

export async function fetchChildDetail(orgId: string, childId: string): Promise<ChildDetail> {
  const { data, error } = await supabase
    .from('children')
    .select(CHILD_DETAIL_SELECT)
    .eq('organization_id', orgId)
    .eq('id', childId)
    .is('deleted_at', null)
    .single();
  if (error) throw new Error(error.message);

  // `unknown` köprüsü — yukarıdaki fetchChildrenPage yorumuyla AYNI sebep.
  const row = data as unknown as ChildDetailQueryRow;
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    birthDate: row.birth_date,
    gender: row.gender,
    photoUrl: row.photo_url,
    photoConsent: row.photo_consent,
    specialEducation: row.special_education,
    enrollmentDate: row.enrollment_date,
    status: row.status,
    classId: row.class_id,
    className: row.classes?.name ?? null,
    classColorIndex: row.classes ? toColorIndex(row.classes.color) : null,
    classTeacherNames: (row.classes?.class_teachers ?? []).flatMap((t) => (t.staff_members ? [t.staff_members.name] : [])),
    createdAt: row.created_at,
    guardians: row.child_guardians
      .map(toGuardianDetail)
      .filter((g): g is ChildGuardianDetail => g !== null),
  };
}

// SÖZLEŞME NOTU 1 (task-4-brief, Task 2 re-review devri) — address/notes/
// mahkeme üçlüsü BOŞ/whitespace-yalnız İSE anahtar HİÇ GÖNDERİLMEZ (`?? null`
// KALIBI YASAK): RPC bunu "gönderilmedi → mevcut paylaşılan değeri KORU" ile
// "gönderildi ama boş → SİL" arasında `v_g ? 'address'` (jsonb anahtar-varlık
// operatörü) ile ayırt eder (20260814130000_g22_vasi_rpc.sql:355).
// transport/api.ts'teki "CAPACITY LANDMINE" yorumunun AYNI ailesi — ama oradan farklı olarak
// `undefined` ATAMAK YETERLİ DEĞİL (supabase.functions.invoke gövdesi bir
// `body` nesnesidir, RPC'nin jsonb `p_data` parametresi DEĞİL — invoke'un iç
// serileştirmesine bel bağlamak yerine anahtarın KENDİSİ objeden ÇIKARILIR,
// transport/api.ts'teki `...(driverId === undefined ? {} : { driverId })`
// koşullu-spread kalıbı AYNEN).
function doluMetin(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

// EF 'upsert' — G1 jsonb sözleşmesi (organization_id/child_id/child{...}/
// guardians[{...}]) camelCase→snake_case. child_id YOKSA (create modu) NULL
// gider (`nullif(p->>'child_id','')::uuid` zaten NULL'u NULL bırakır).
export async function upsertChild(payload: UpsertChildPayload): Promise<string> {
  const { organizationId, childId, guardians, ...child } = payload;

  const { data, error } = await supabase.functions.invoke('manage-child', {
    body: {
      action: 'upsert',
      payload: {
        organization_id: organizationId,
        child_id: childId ?? null,
        child: {
          first_name: child.firstName,
          last_name: child.lastName,
          birth_date: child.birthDate,
          gender: child.gender,
          class_id: child.classId,
          status: child.status,
          photo_consent: child.photoConsent,
          // G45 Faz 3 Görev 3 düzeltme turu 1 (K-G45-13) — is_legal_
          // representative İLE AYNI gerekçeyle HER ZAMAN gönderilir (RPC'nin
          // `v_child ? 'special_education'` anahtar-varlık kapısı bu istemci
          // için artık ölü kod — form KENDİ bildiği gerçek değeri, ChildDetail'
          // den yüklenmiş mevcut değer DAHİL, her zaman açıkça yollar).
          special_education: child.specialEducation,
        },
        // G22 Faz 4 — is_legal_representative/receives_notifications HER
        // ZAMAN gönderilir (RPC'nin ≥1-yasal-temsilci SAYIM kapısı istemcinin
        // anahtarı hiç göndermediği bir satırı da `coalesce(...,false)` ile
        // sayar — ama sayımın DOĞRU olması için istemci KENDİ bildiği gerçek
        // değeri her zaman açıkça yollar, sunucu varsayılanına GÜVENMEZ).
        // emergency_priority/notes/mahkeme üçlüsü SÖZLEŞME NOTU 1'e uyar:
        // boşsa anahtar HİÇ EKLENMEZ. `address` — G22 Faz 5 fix turu 1 (Opus
        // incelemesi IMPORTANT 2, kontrolör kararı) — BU KURALDAN BİLEREK
        // AYRILIR, aşağıdaki yorum.
        guardians: guardians.map((g) => {
          const notes = doluMetin(g.notes);
          const address = doluMetin(g.address);
          const courtDecisionDate = doluMetin(g.courtDecisionDate);
          const courtDecisionNo = doluMetin(g.courtDecisionNo);
          const courtName = doluMetin(g.courtName);
          return {
            guardian_id: g.guardianId ?? null,
            full_name: g.fullName,
            phone: g.phone,
            email: g.email,
            relation: g.relation,
            is_primary: g.isPrimary,
            can_pickup: g.canPickup,
            is_emergency_contact: g.isEmergencyContact,
            is_legal_representative: g.isLegalRepresentative,
            receives_notifications: g.receivesNotifications,
            ...(g.emergencyPriority === undefined ? {} : { emergency_priority: g.emergencyPriority }),
            ...(notes === undefined ? {} : { notes }),
            // `address` SÖZLEŞME NOTU 1'DEN AYRILIR (kontrolör kararı,
            // task-5-report.md fix turu 1 IMPORTANT 2): `guardianId` TAŞIYAN
            // (var olan) satırlarda anahtar HER ZAMAN gönderilir — doluysa
            // trim'lenmiş metin, boşsa BİLİNÇLİ `null` (RPC'nin `v_g ?
            // 'address'` anahtar-varlık kontrolü null DEĞERİ de "gönderildi"
            // sayar, `nullif(trim(coalesce(v_g->>'address','')),'')` json
            // null'u zaten SQL NULL'a çözer — bu "temizle" isteğidir).
            // AKSİ HALDE bir kullanıcı var olan bir adresi ASLA temizleyemezdi
            // (boş bırakıp kaydetmek anahtarı omit ederdi, RPC "gönderilmedi
            // → koru" dalına düşerdi). YENİ veli satırlarında (guardianId
            // YOK) SÖZLEŞME NOTU 1 AYNEN geçerli kalır: boşsa anahtar hiç
            // eklenmez (henüz var olan bir adres YOK, temizlenecek bir şey
            // de yok).
            ...(g.guardianId ? { address: address ?? null } : address === undefined ? {} : { address }),
            ...(courtDecisionDate === undefined ? {} : { court_decision_date: courtDecisionDate }),
            ...(courtDecisionNo === undefined ? {} : { court_decision_no: courtDecisionNo }),
            ...(courtName === undefined ? {} : { court_name: courtName }),
          };
        }),
      },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { childId: string }).childId;
}

export async function setChildPhoto(childId: string, photoUrl: string | null): Promise<void> {
  const { error } = await supabase.functions.invoke('manage-child', {
    body: { action: 'set-photo', childId, photoUrl },
  });
  if (error) throw new Error(await edgeErrorCode(error));
}

export async function deleteChild(childId: string): Promise<void> {
  const { error } = await supabase.functions.invoke('manage-child', {
    body: { action: 'delete', childId },
  });
  if (error) throw new Error(await edgeErrorCode(error));
}

// G64 Dalga B — manage-child EF 'import' eylemi (spec §4). G85-A (T1/T4) —
// `guncelle`/`locationId` OPSİYONEL: tanımsızken EF gövdesine anahtar HİÇ
// EKLENMEZ (madde 0/d) — kapsam dışı tests/features/children/api-import.
// test.ts bu iki alanı hiç geçirmeden çağırır ve gövdenin TAM olarak eski
// 3 alanlı (`organization_id, dry_run, rows`) şekilde kaldığını `toEqual`
// ile ölçer.
export interface ImportChildrenPayload {
  organizationId: string;
  dryRun: boolean;
  rows: ImportRpcRow[];
  guncelle?: boolean;
  locationId?: string | null;
  // G88-B (K3) — aidat planı atanan satır varsa ZORUNLU ('YYYY-MM-DD');
  // guncelle/locationId İLE AYNI madde 0/d kalıbı: YALNIZ doluyken gövdeye
  // eklenir (aşağıda), dry_run çağrısına HİÇ geçilmez (use-ice-aktar.ts).
  aidatVade?: string | null;
}

// dryRun=true önizleme (Idempotency-Key YOK); dryRun=false yazma:
// opts.idempotencyKey ZORUNLU (çıplak UUID; hook her önizleme için bir kez
// üretir, yeniden denemelerde AYNI kalır) — yoksa invoke HİÇ ÇAĞRILMADAN
// 'gecersiz_idempotency_key' fırlatılır (EF'e boşuna gidilmez).
export async function importChildren(
  payload: ImportChildrenPayload,
  opts: { idempotencyKey?: string } = {},
): Promise<ImportDenemeSonucu | ImportYazmaSonucu> {
  const headers: Record<string, string> = {};
  if (!payload.dryRun) {
    if (!opts.idempotencyKey) throw new Error('gecersiz_idempotency_key');
    headers['Idempotency-Key'] = opts.idempotencyKey;
  }
  const { data, error } = await supabase.functions.invoke('manage-child', {
    headers,
    body: {
      action: 'import',
      payload: {
        organization_id: payload.organizationId,
        dry_run: payload.dryRun,
        rows: payload.rows,
        // Madde 0/d — YALNIZ tanımlıyken eklenir; `guncelle: false` da
        // AÇIKÇA gönderilen bir değerdir (checkbox işaretliyken üretilir),
        // `undefined` (hiç dokunulmamış) İLE AYNI ŞEY DEĞİLDİR.
        ...(payload.guncelle !== undefined ? { guncelle: payload.guncelle } : {}),
        ...(payload.locationId ? { location_id: payload.locationId } : {}),
        // G88-B (K3) — YALNIZ doluyken eklenir (madde 0/d) — kapsam dışı
        // api-import.test.ts'in aidatVade'siz `toEqual` beklentileri BİREBİR korunur.
        ...(payload.aidatVade ? { aidat_vade: payload.aidatVade } : {}),
      },
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return data as ImportDenemeSonucu | ImportYazmaSonucu;
}

// Fotoğraf — settings/api.ts'teki uploadOrganizationLogo kalıbı (tip/boyut
// doğrula → storage.upload), ama child-photos PRIVATE: getPublicUrl YOK,
// dönen PATH children.photo_url'e YAZILMAZ burada — çocuk tablosu yalnız
// manage-child EF'i üzerinden yazılabildiği için upload sonrası setChildPhoto
// (EF) çağrılır (organizations.update ile doğrudan yazan logo akışından
// FARKLI). KVKK: consent yoksa set_child_photo SQL'de kvkk_onayi_yok fırlatır
// — burada AYRICA doğrulanmaz (tek doğru kaynak SQL, çifte kural YOK).
// G65 Dalga B (T6) — mevcut tüketiciler (tests/features/children-api.test.ts,
// photo-section.tsx) BU addan içe aktarmaya devam eder; gerçek değer
// @shared/children'da (tek kaynak).
export { CHILD_PHOTO_MAX_BYTES };
export const CHILD_PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

const CHILD_PHOTO_EXTENSIONS: Record<(typeof CHILD_PHOTO_TYPES)[number], string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

function isChildPhotoType(type: string): type is (typeof CHILD_PHOTO_TYPES)[number] {
  return (CHILD_PHOTO_TYPES as readonly string[]).includes(type);
}

export async function uploadChildPhoto(orgId: string, childId: string, file: File): Promise<string> {
  if (!isChildPhotoType(file.type)) throw new Error('gecersiz_tip');
  if (file.size > CHILD_PHOTO_MAX_BYTES) throw new Error('boyut_asimi');

  const uzanti = CHILD_PHOTO_EXTENSIONS[file.type];
  const path = `${orgId}/${childId}/foto.${uzanti}`;

  const { error } = await supabase.storage.from('child-photos').upload(path, file, { upsert: true });
  if (error) throw new Error(error.message);

  await setChildPhoto(childId, path);
  return path;
}

// PRIVATE bucket — publicUrl YOK, gösterim createSignedUrl(3600) (§8.5).
// Hata durumunda THROW ETMEZ (null döner): Avatar bileşeni foto
// çözülemediğinde sessizce baş-harf fallback'ine düşer, ekranı KIRMAZ.
export async function getChildPhotoUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from('child-photos').createSignedUrl(path, 3600);
  if (error || !data) return null;
  return data.signedUrl;
}

// Yaş — birth_date'ten yıl (Global Constraints AYNEN: date-fns
// differenceInYears). @shared/children'daki birthDateSchema'nın AYNI
// yerel-takvim-bileşeni yaklaşımı (`new Date(y,m-1,d)`, UTC PARSE YOK) —
// saat dilimi kaymasından kaçınmak için birth_date string'i ELLE parse
// edilir (`new Date(isoString)` KULLANILMAZ).
export function childAge(birthDate: string, today: Date = new Date()): number {
  const [year, month, day] = birthDate.split('-').map(Number);
  const birth = new Date(year, month - 1, day);
  return differenceInYears(today, birth);
}

// ── "Acil Durum Listesi" yazdırma aracı (G22 Faz 5) ─────────────────────────
// routes/children/index.tsx'in mevcut araç çubuğuna (arama/sınıf/durum
// filtreleri + kampüs) duyarlı, tam-liste (sayfalamasız) bir sorgu — task-5-
// brief §6: fetchChildrenPage'in `fetchPickupContacts benzeri ek sorgu`
// izniyle BURAYA eklendi (bileşen İÇİNE sorgu yazılmaz kuralı AYNEN).

export interface EmergencyContactEntry {
  id: string;
  name: string;
  phone: string;
}

export interface EmergencyContactChildRow {
  childId: string;
  fullName: string;
  className: string | null;
  // Sıralı: önce is_emergency_contact veli bağları (emergency_priority
  // artan, null'lar sona — brief AYNEN), sonra onaylı child_contacts.
  contacts: EmergencyContactEntry[];
}

interface EmergencyChildQueryRow {
  id: string;
  first_name: string;
  last_name: string;
  classes: { name: string } | null;
  child_guardians: {
    is_emergency_contact: boolean;
    emergency_priority: number | null;
    guardians: { id: string; full_name: string; phone: string } | null;
  }[];
}

interface EmergencyContactQueryRow {
  id: string;
  child_id: string;
  name: string;
  phone: string;
}

// child_guardians embed'inden acil-kişi işaretli, guardian'ı NULL OLMAYAN
// satırları çıkarır (toGuardianDetail'in AYNI savunmacı non-null-assertion-
// SIZ filtre kalıbı).
function toEmergencyGuardianEntries(
  rows: EmergencyChildQueryRow['child_guardians'],
): { priority: number | null; entry: EmergencyContactEntry }[] {
  return rows
    .filter(
      (g): g is typeof g & { guardians: { id: string; full_name: string; phone: string } } =>
        g.is_emergency_contact && g.guardians !== null,
    )
    .map((g) => ({
      priority: g.emergency_priority,
      entry: { id: g.guardians.id, name: g.guardians.full_name, phone: g.guardians.phone },
    }));
}

// emergency_priority ARTAN sıra, null'lar SONA (brief AYNEN) — Array.sort
// ES2019'dan beri KARARLI (stable), eşit öncelikli/null-null satırlar arası
// sıra bu yüzden GİRDİ SIRASINI korur (ekstra bir ikincil anahtar gerekmez).
function sortByPriority(
  entries: { priority: number | null; entry: EmergencyContactEntry }[],
): EmergencyContactEntry[] {
  return [...entries]
    .sort((a, b) => {
      if (a.priority === b.priority) return 0;
      if (a.priority === null) return 1;
      if (b.priority === null) return -1;
      return a.priority - b.priority;
    })
    .map((x) => x.entry);
}

export async function fetchEmergencyContactsList(
  orgId: string,
  filters: ChildListFilters,
  locationId?: string,
): Promise<EmergencyContactChildRow[]> {
  let query = supabase
    .from('children')
    .select('id,first_name,last_name,classes(name),child_guardians(is_emergency_contact,emergency_priority,guardians(id,full_name,phone))')
    .eq('organization_id', orgId)
    .is('deleted_at', null);

  // fetchChildrenPage İLE AYNI filtre uygulama kalıbı (arama/sınıf/durum/
  // kampüs) — "mevcut araç çubuğuna duyarlı" (brief AYNEN).
  const search = filters.search.trim();
  if (search) {
    const clauses = turkishSearchVariants(search).flatMap((variant) => {
      const q = escapeOrFilterValue(variant);
      return [`first_name.ilike."%${q}%"`, `last_name.ilike."%${q}%"`];
    });
    query = query.or(clauses.join(','));
  }
  if (filters.classId) {
    query = query.eq('class_id', filters.classId);
  }
  if (filters.status) {
    query = query.eq('status', filters.status);
  }
  if (locationId) {
    query = query.eq('location_id', locationId);
  }

  const { data, error } = await query.order('first_name', { ascending: true }).order('last_name', { ascending: true });
  if (error) throw new Error(error.message);

  // `unknown` köprüsü — fetchChildrenPage İLE AYNI gerekçe.
  const rows = data as unknown as EmergencyChildQueryRow[];
  const childIds = rows.map((row) => row.id);

  // Onaylı child_contacts — fetchPickupContacts İLE AYNI RLS/filtre kalıbı,
  // yalnız TÜM seçili çocuklar için TOPLU (fetchGuardianNames'teki `.in()`
  // + "boşsa sorgu hiç atılmaz" savunması AYNEN).
  const contactsByChild = new Map<string, EmergencyContactEntry[]>();
  if (childIds.length > 0) {
    const { data: contactRows, error: contactError } = await supabase
      .from('child_contacts')
      .select('id,child_id,name,phone')
      .eq('organization_id', orgId)
      .in('child_id', childIds)
      .eq('status', 'approved')
      .order('name', { ascending: true });
    if (contactError) throw new Error(contactError.message);
    for (const row of contactRows as EmergencyContactQueryRow[]) {
      const list = contactsByChild.get(row.child_id) ?? [];
      list.push({ id: row.id, name: row.name, phone: row.phone });
      contactsByChild.set(row.child_id, list);
    }
  }

  return rows.map((row) => ({
    childId: row.id,
    fullName: `${row.first_name} ${row.last_name}`,
    className: row.classes?.name ?? null,
    contacts: [
      ...sortByPriority(toEmergencyGuardianEntries(row.child_guardians)),
      ...(contactsByChild.get(row.id) ?? []),
    ],
  }));
}

// ── Vasi mahkeme kararı belgesi — manage-guardian-documents EF (G22 Faz 3,
// scope tek: dört fiil) ────────────────────────────────────────────────────
// documents/api.ts'teki "Dosya yükleme akışı — manage-child-documents EF" bölümünün KLONU — üç-adımlı
// akış (request-upload→uploadToSignedUrl→finalize) + ayrı sign-view/delete
// sarmalayıcıları AYNI kalıp; TEK FARK hedef EF/scope: bu EF'in path şeması
// TEK segment (`{org}/child-guardians/{childGuardianId}/mahkeme-karari/
// {uuid}.{ext}`, supabase/functions/manage-guardian-documents/index.ts'teki "1) YOL ŞEMASI" maddesi),
// scope alanı YOK (documents/api.ts'in `scope: 'child-document'`sinin AKSİNE
// — bu EF'te tek bir scope zaten var, gövdede AYRICA belirtilmez).
// documents/api.ts'teki `const DOCUMENT_BUCKET = 'documents';` İLE AYNI
// kalıp — Opus incelemesi (fix turu 1, minor 3): storage bucket adı ham
// string yerine adlandırılmış sabitten okunur (klon kaynağının kendi
// üslubu, features NÖTR ilkesi gereği DOĞRUDAN import EDİLMEZ — burada
// LOKAL bir kopya).
const DOCUMENT_BUCKET = 'documents';

const GUARDIAN_DOCUMENT_CONTENT_TYPE_WHITELIST = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const GUARDIAN_DOCUMENT_ACCEPT_TYPES = GUARDIAN_DOCUMENT_CONTENT_TYPE_WHITELIST;
export const GUARDIAN_DOCUMENT_MAX_BYTES = 10 * 1024 * 1024; // EF MAX_UPLOAD_BYTES aynası.

interface RequestGuardianDocumentUploadResponse {
  path: string;
  token: string;
  upload_sig: string;
}

export async function requestGuardianDocumentUpload(
  orgId: string,
  childGuardianId: string,
  file: File,
): Promise<RequestGuardianDocumentUploadResponse> {
  const { data, error } = await supabase.functions.invoke('manage-guardian-documents', {
    body: {
      action: 'request-upload',
      organization_id: orgId,
      child_guardian_id: childGuardianId,
      file_name: file.name,
      content_type: file.type,
    },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return data as RequestGuardianDocumentUploadResponse;
}

export async function finalizeGuardianDocument(path: string, uploadSig: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-guardian-documents', {
    body: { action: 'finalize', path, upload_sig: uploadSig },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { path: string }).path;
}

export async function signGuardianDocumentView(path: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-guardian-documents', {
    body: { action: 'sign-view', path },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { url: string }).url;
}

export async function deleteGuardianDocument(path: string): Promise<void> {
  const { error } = await supabase.functions.invoke('manage-guardian-documents', {
    body: { action: 'delete', path },
  });
  if (error) throw new Error(await edgeErrorCode(error));
}

// Bilinçli ek (documents/api.ts:uploadChildDocumentFile İLE AYNI kompozisyon
// ilkesi — brief'in "Interfaces/Produces" listesinin ÖTESİNDE, üç ayrı çağrıyı
// bileşende TEKRARLAMAMAK için) — evrak yükleme widget'ı (Faz 5) BUNU çağırır.
export async function uploadGuardianDocumentFile(
  orgId: string,
  childGuardianId: string,
  file: File,
): Promise<string> {
  if (!GUARDIAN_DOCUMENT_CONTENT_TYPE_WHITELIST.includes(file.type)) throw new Error('gecersiz_girdi');
  const { path, token, upload_sig: uploadSig } = await requestGuardianDocumentUpload(orgId, childGuardianId, file);
  const { error: uploadError } = await supabase.storage
    .from(DOCUMENT_BUCKET)
    .uploadToSignedUrl(path, token, file);
  if (uploadError) throw new Error(uploadError.message || 'bilinmeyen');
  return finalizeGuardianDocument(path, uploadSig);
}

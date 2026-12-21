import type { ExcelKolon } from '../../lib/excel';
import type { CocukSayfaKimligi, PaketKimligi, PaketTanimi, Satir, SayfaTanimi } from './tipler';
import { DATA_EXPORT_METIN, sutunBaslik } from './messages';

// ── Enum → Türkçe etiket kaynakları (MEVCUT `*_METIN` sözlükleri/`@shared`
// slug+etiket dizileri — aşağıdaki "Enum → Türkçe etiket sözlükleri"
// başlığında Record'a çevrilir; hiçbiri BURADA yeniden TANIMLANMAZ).
import { CHILDREN_METIN } from '../children/messages';
import { CONTACTS_METIN } from '../contacts/messages';
import { ATTENDANCE_METIN } from '../attendance/messages';
import { ATTENDANCE_ALERT_METIN } from '../attendance-alerts/messages';
import { ABSENCE_METIN } from '../absence/messages';
import { LEAVE_METIN } from '../leave/messages';
import { FEES_METIN } from '../fees/messages';
import { BELGE_DURUM_ETIKETLERI } from '../documents/messages';
import { PRIVACY_METIN } from '../privacy/messages';
import { LOTTERY_METIN } from '../lottery/messages';
import { REPORTS_METIN } from '../reports/messages';
import { STAFF_MEMBER_ROLES, SHIFT_VALUES } from '@shared/staff-members';
import { LEAVE_TYPES } from '@shared/leave';
import { ABSENCE_REASON_TYPES } from '@shared/absence';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, DOCUMENT_TYPES } from '@shared/finance';
import { FEE_STATUS_LABEL, PAYMENT_METHOD_LABEL } from '@shared/fees';

// features/data-export/paketler.ts — G69 Dalga B Görev 2 (Sonnet-B; spec
// docs/superpowers/specs/2026-09-18-g69-veri-disa-aktarma-design.md §2b PAKET
// KATALOĞU TABLOSU + §3). `select` dizeleri supabase/migrations/*.sql'deki
// GERÇEK `create table` bloklarından okunarak yazıldı (tahmin YASAK — görev
// kartı adım listesi) — kaynak dosyalar aşağıda her paket başlığında anılır.
// Bu dosya YALNIZ TANIM taşır (yan etkisiz, saf veri) — okuma/üretim uret.ts
// ve api.ts'te.
//
// ── Sütun başlıkları ──────────────────────────────────────────────────
// TÜM `ExcelKolon.baslik` değerleri `sutunBaslik(anahtar)` ÇAĞRISIDIR — ham
// Türkçe dize BURADA YAZILMAZ (CLAUDE.md "arayüzde görünen metin i18n
// anahtarı üzerinden gelmeli"; messages.ts dosya başı yorumu bu kararı
// gerekçelendirir: turkce-yerel-guard.test.ts konuma bakmaksızın TÜM
// src/**/*.ts'i tarar ama yalnız toUpperCase()/locale kodunu ölçer — genel
// CLAUDE.md kuralı yine de bağlayıcı kalır, bu yüzden başlıklar A'nın
// `DATA_EXPORT_METIN.sutunlar` sözlüğünden okunur). `anahtar` her zaman ya
// gerçek DB sütun adı (ör. 'name', 'created_at') ya da gömme sütunlarında
// tam nokta'lı biçimdir (ör. 'children.first_name') — `sutunBaslik`in kendi
// geri-düşüş sırası (tam anahtar → son nokta parçası → anahtarın kendisi)
// bu ikisini de çözer.
//
// ── Enum → Türkçe etiket ─────────────────────────────────────────────
// Her enum sütunu MEVCUT bir feature'ın `*_METIN` sözlüğünden (ya da
// `@shared/*`teki slug+etiket dizisinden yerel bir `Record`e çevrilerek)
// okunur — YENİ bir Türkçe etiket haritası bu dosyada TANIMLANMAZ. Hiçbir
// mevcut sözlüğü OLMAYAN enum (ör. payment_receipts.status,
// lottery_results.outcome/placement_kind,
// events.type, child_documents.doc_type — bu SONUNCUSU zaten dinamik bir
// `document_catalog` tablosundan geliyor, statik sözlüğü YOK) BİLİNÇLİ HAM
// bırakılır (görev kartı "bilinmeyen değer HAM döner" ilkesinin genellemesi —
// yeni bir yerel Türkçe literal ÜRETMEK yerine tutarlı geri-düşüş).
//
// ── Veri minimizasyonu (KAPSAM İÇİ karar, Fable'a bildirilir) ────────
// `national_id`/`occupation` YASAĞINA ek olarak iki KENDİ
// KARARIM (spec §5 "mesaj içerikleri ve medya dosyaları" kapsam dışı +
// KVKK m.11 veri minimizasyonu genel ilkesi ışığında, RPC/migration'a
// DOKUNULMADI — yalnız istemci `select` seçimi):
//   (1) `children.blood_type/allergies/medical_notes` (+ `special_notes`,
//       SUTUNLAR'da karşılığı yok) HİÇ SEÇİLMEZ — bu üç sütun `hassas.saglik`
//       kapısının KAPSAMI DIŞINDA kalan (yalnız get_org_health_roster +
//       medication_logs gated) ham sağlık verisidir; "Öğrenciler" temel
//       sayfasına hassas.saglik kapalıyken sızmasın diye dışlandı.
//   (2) Medya/dosya sütunları (`photo_url`, `photo_path`, `file_path`,
//       `document_path`, `belge_path`, `minutes_url`) ve mesaj İÇERİĞİ
//       (`announcements.body`, `announcements.attachment_urls`,
//       `daily_bulletins.content`) spec §5 "mesaj içerikleri ve medya
//       dosyaları kapsam dışı" maddesiyle BİREBİR. G99 (Gelir-Gider):
//       gelir/gider kaydının tek kanıt belgesi için yalnız dosya ADI
//       (`file_name`) seçilir; `file_path` ve `file_mime` SEÇİLMEZ (aynı ilke —
//       dosyanın kendisi ve depolama yolu pakete girmez).
// jsonb SÜTUNLARI (`priority_flags`, `criteria`,
// `weekly_shifts`) da SEÇİLMEZ — `okuTablo`nun düzleştirme sözleşmesi
// (embed nesne → `ust.alt`, dizi → `', '`) SKALER jsonb nesneleri
// KAPSAMAZ; `Satir`in `HucreDegeri` tipiyle (string|number|boolean|null)
// UYUMSUZ bir çalışma-zamanı değeri riske edilmez.

type Deger = ExcelKolon<Satir>['deger'];

const EVET = DATA_EXPORT_METIN.okulPaketi.kapak.evet;
const HAYIR = DATA_EXPORT_METIN.okulPaketi.kapak.hayir;

// ── Ham değer okuyucular ──────────────────────────────────────────────
function ham(kolon: string): Deger {
  return (s) => {
    const v = s[kolon];
    if (v === null || v === undefined) return null;
    if (typeof v === 'string' || typeof v === 'number') return v;
    // Savunma: metin sütunu için boolean gelmemeli (A'nın düzleştirmesi
    // HucreDegeri'ni garanti eder) — yine de tip güvenliği için dizgeye çevrilir.
    return String(v);
  };
}

function sayi(kolon: string): Deger {
  return (s) => {
    const v = s[kolon];
    if (v === null || v === undefined) return null;
    if (typeof v === 'number') return v;
    const n = Number(v);
    return Number.isNaN(n) ? null : n;
  };
}

function tarih(kolon: string): Deger {
  return (s) => {
    const v = s[kolon];
    if (typeof v !== 'string' || v === '') return null;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  };
}

function bool(kolon: string): Deger {
  return (s) => {
    const v = s[kolon];
    if (v === null || v === undefined) return null;
    return v ? EVET : HAYIR;
  };
}

function enumEt(kolon: string, sozluk: Record<string, string>): Deger {
  return (s) => {
    const v = s[kolon];
    if (v === null || v === undefined) return null;
    const anahtar = String(v);
    return sozluk[anahtar] ?? anahtar; // bilinmeyen değer HAM döner
  };
}

function K(anahtar: string, deger: Deger, tip: ExcelKolon<Satir>['tip'] = 'metin', genislik?: number): ExcelKolon<Satir> {
  return { baslik: sutunBaslik(anahtar), deger, tip, genislik };
}

// `id`/`organization_id` HER sayfanın kolon dizisinin SONUNDA (görev kartı
// kabul ölçütü). `id` sütunu OLMAYAN iki tablo var: `retention_policies`
// (bileşik anahtar: organization_id + data_category) ve G99 `finance_items`
// (bileşik anahtar: organization_id + slug) — `idVarMi=false` bu iki istisna içindir.
function idKolonlari(idVarMi = true): ExcelKolon<Satir>[] {
  const kolonlar: ExcelKolon<Satir>[] = [];
  if (idVarMi) kolonlar.push(K('id', ham('id')));
  kolonlar.push(K('organization_id', ham('organization_id')));
  return kolonlar;
}

// G69 Dalga D-1 (F-3) — 6. (opsiyonel) parametre `silinmisSutunu`: soft-delete
// kolonu TAŞIYAN tablolarda `okuTablo`nun `.is(sütun, null)` filtresi
// eklemesi için tipler.ts:SayfaTanimi.silinmisSutunu'ya AYNEN taşınır.
function sayfa(
  id: string,
  tablo: string,
  select: string,
  sira: string,
  kolonlar: ExcelKolon<Satir>[],
  silinmisSutunu?: string,
): SayfaTanimi {
  return { id, ad: DATA_EXPORT_METIN.sayfaAdlari[id] ?? id, tablo, select, sira, kolonlar, silinmisSutunu };
}

// ════════════════════════════════════════════════════════════════════
// Enum → Türkçe etiket sözlükleri — MEVCUT `*_METIN` haritalarının/`@shared`
// slug+etiket dizilerinin yeniden kullanımı (bu dosyada YENİ bir Türkçe
// literal ÜRETİLMEZ). Doğrudan `Record<Slug,string>` dönen `*_METIN`
// alanları AYNEN import edilir; yalnız `@shared/*`teki `{slug,etiket}[]`
// biçimindekiler (staff-members/leave/absence/finance) yerel bir
// `Object.fromEntries` ile `Record<string,string>`e çevrilir — AYNI kalıp
// `features/privacy/messages.ts`te (STAFF_MEMBER_ROLES/LEAVE_TYPES için)
// ZATEN kullanılıyor, burada TEKRARLANIR.
// ════════════════════════════════════════════════════════════════════
const ROL_ETIKETLERI: Record<string, string> = Object.fromEntries(STAFF_MEMBER_ROLES.map((r) => [r.slug, r.etiket]));
const VARDIYA_ETIKETLERI: Record<string, string> = Object.fromEntries(SHIFT_VALUES.map((s) => [s.slug, s.etiket]));
const IZIN_TUR_ETIKETLERI: Record<string, string> = Object.fromEntries(LEAVE_TYPES.map((t) => [t.slug, t.etiket]));
const MAZERET_TUR_ETIKETLERI: Record<string, string> = Object.fromEntries(
  ABSENCE_REASON_TYPES.map((t) => [t.slug, t.etiket]),
);
const GIDER_KATEGORI_ETIKETLERI: Record<string, string> = Object.fromEntries(
  EXPENSE_CATEGORIES.map((c) => [c.slug, c.etiket]),
);
const GELIR_KATEGORI_ETIKETLERI: Record<string, string> = Object.fromEntries(
  INCOME_CATEGORIES.map((c) => [c.slug, c.etiket]),
);
const BELGE_TURU_ETIKETLERI: Record<string, string> = Object.fromEntries(
  DOCUMENT_TYPES.map((d) => [d.slug, d.etiket]),
);
// G99: gelir/gider kaydının ödeme yöntemi (cash/transfer/card) — etiketlerin TEK kaynağı
// @shared/fees:PAYMENT_METHOD_LABEL (burada yeni Türkçe literal üretilmez).
const ODEME_YONTEMI_ETIKETLERI: Record<string, string> = PAYMENT_METHOD_LABEL;

// ════════════════════════════════════════════════════════════════════
// 1. ogrenciler — kaynak: 20260727221226_domain_core.sql (children,
//    child_guardians), 20260806120000_kisiler_sema.sql (child_contacts),
//    20260804110000_consents.sql (consents), 20260805210000_evrak_sema.sql
//    (child_documents).
// ════════════════════════════════════════════════════════════════════

const OGRENCILER_CHILDREN = sayfa(
  'ogrenciler.children',
  'children',
  'id,class_id,classes(name),first_name,last_name,birth_date,gender,photo_consent,enrollment_date,status,created_at,updated_at,organization_id',
  'created_at',
  [
    K('first_name', ham('first_name')),
    K('last_name', ham('last_name')),
    K('birth_date', tarih('birth_date'), 'tarih'),
    K('gender', enumEt('gender', CHILDREN_METIN.form.cinsiyetSecenekleri)),
    K('classes.name', ham('classes.name')),
    K('status', enumEt('status', CHILDREN_METIN.durum)),
    K('photo_consent', bool('photo_consent')),
    K('enrollment_date', tarih('enrollment_date'), 'tarih'),
    K('class_id', ham('class_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
  'deleted_at',
);

const OGRENCILER_CHILD_GUARDIANS = sayfa(
  'ogrenciler.child_guardians',
  'child_guardians',
  'id,child_id,children(first_name,last_name),guardian_id,guardians(full_name),relation,is_primary,can_pickup,is_emergency_contact,organization_id',
  'id',
  [
    K('children.first_name', ham('children.first_name')),
    K('children.last_name', ham('children.last_name')),
    K('guardians.full_name', ham('guardians.full_name')),
    K('relation', enumEt('relation', CHILDREN_METIN.yakinlik)),
    K('is_primary', bool('is_primary')),
    K('can_pickup', bool('can_pickup')),
    K('is_emergency_contact', bool('is_emergency_contact')),
    K('child_id', ham('child_id')),
    K('guardian_id', ham('guardian_id')),
    ...idKolonlari(),
  ],
);

const OGRENCILER_CHILD_CONTACTS = sayfa(
  'ogrenciler.child_contacts',
  'child_contacts',
  'id,child_id,children(first_name,last_name),name,relationship,phone,can_pickup,status,requested_by,resolved_by,resolved_at,resolution_note,created_at,updated_at,organization_id',
  'created_at',
  [
    K('children.first_name', ham('children.first_name')),
    K('children.last_name', ham('children.last_name')),
    K('name', ham('name')),
    K('relationship', ham('relationship')), // serbest metin (CHECK yalnız uzunluk) — enum DEĞİL
    K('phone', ham('phone')),
    K('can_pickup', bool('can_pickup')),
    K('status', enumEt('status', CONTACTS_METIN.durum)),
    K('requested_by', ham('requested_by')),
    K('resolved_by', ham('resolved_by')),
    K('resolved_at', tarih('resolved_at'), 'tarih'),
    K('resolution_note', ham('resolution_note')),
    K('child_id', ham('child_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

const OGRENCILER_CONSENTS = sayfa(
  'ogrenciler.consents',
  'consents',
  'id,subject_type,subject_id,consent_type,text_version,granted,granted_by,channel,granted_at,revoked_at,organization_id',
  'granted_at',
  [
    K('subject_type', ham('subject_type')), // child | guardian — dar kapalı küme, sözlüksüz HAM
    K('subject_id', ham('subject_id')), // polimorfik FK (child_id ya da guardian_id) — gömme YOK
    K('consent_type', enumEt('consent_type', PRIVACY_METIN.turler)),
    K('granted', bool('granted')),
    K('channel', enumEt('channel', PRIVACY_METIN.kanal)),
    K('text_version', ham('text_version')),
    K('granted_by', ham('granted_by')),
    K('granted_at', tarih('granted_at'), 'tarih'),
    K('revoked_at', tarih('revoked_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

// DÜZELTME TURU 1 (Opus bulgusu): `is_submitted` G45 evrak takibiyle (Faz 1
// Görev 2, 20260903110000_g45_child_documents_v2.sql) DÖRT-DURUMLU bir yaşam
// döngüsüne genişletildi (`durum`/`teslim_tarihi`/`son_tarih`/`not_metni`/
// `donem`/`onaylayan`/`onay_tarihi`), sonra G59'da
// (20260911100000_g59_is_submitted_dusurme.sql:158) kolonun KENDİSİ düşürüldü — gerçek şema BU
// yedi sütunu taşır. `durum` MEVCUT `BELGE_DURUM_ETIKETLERI` (features/
// documents/messages.ts — DocumentDurum'un dört değeri: bekleniyor/teslim_
// edildi/onaylandi/duzeltme_istendi) ile Türkçe etikete çevrilir — YENİ bir
// sözlük İCAT EDİLMEDİ (dosya başı yorumu ilkesi).
const OGRENCILER_CHILD_DOCUMENTS = sayfa(
  'ogrenciler.child_documents',
  'child_documents',
  'id,child_id,children(first_name,last_name),doc_type,durum,teslim_tarihi,son_tarih,not_metni,donem,onaylayan,onay_tarihi,updated_by,created_at,updated_at,organization_id',
  'created_at',
  [
    K('children.first_name', ham('children.first_name')),
    K('children.last_name', ham('children.last_name')),
    K('doc_type', ham('doc_type')), // document_catalog (dinamik, org-özel) — statik sözlük YOK, HAM
    K('durum', enumEt('durum', BELGE_DURUM_ETIKETLERI)),
    K('teslim_tarihi', tarih('teslim_tarihi'), 'tarih'),
    K('son_tarih', tarih('son_tarih'), 'tarih'),
    K('not_metni', ham('not_metni')),
    K('donem', ham('donem')),
    K('onaylayan', ham('onaylayan')),
    K('onay_tarihi', tarih('onay_tarihi'), 'tarih'),
    K('updated_by', ham('updated_by')),
    K('child_id', ham('child_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

// Y4-2 — veliyle görüşme notları (20261118100000_y4_gorusme_notlari.sql). Silme
// kalıcıdır (soft-delete YOK) → silinmisSutunu VERİLMEZ. `channel` etiketi
// `DATA_EXPORT_METIN.gorusmeKanallari`ndan (lider kararı F2).
const OGRENCILER_GUARDIAN_MEETING_NOTES = sayfa(
  'ogrenciler.guardian_meeting_notes',
  'guardian_meeting_notes',
  'id,child_id,children(first_name,last_name),meeting_date,channel,summary,follow_up_date,follow_up_done_at,created_by,created_at,updated_at,organization_id',
  'created_at',
  [
    K('meeting_date', tarih('meeting_date'), 'tarih'),
    K('children.first_name', ham('children.first_name')),
    K('children.last_name', ham('children.last_name')),
    K('channel', enumEt('channel', DATA_EXPORT_METIN.gorusmeKanallari)),
    K('summary', ham('summary')),
    K('follow_up_date', tarih('follow_up_date'), 'tarih'),
    K('follow_up_done_at', tarih('follow_up_done_at'), 'tarih'),
    K('created_by', ham('created_by')),
    K('child_id', ham('child_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

// ════════════════════════════════════════════════════════════════════
// 2. veliler — kaynak: 20260727221226_domain_core.sql (guardians).
//    `national_id`/`occupation` YASAK (hassas.tckn ile uret.ts BİRLEŞTİRİR).
// ════════════════════════════════════════════════════════════════════

const VELILER_GUARDIANS = sayfa(
  'veliler.guardians',
  'guardians',
  'id,full_name,phone,email,address,created_at,updated_at,organization_id',
  'created_at',
  [
    K('full_name', ham('full_name')),
    K('phone', ham('phone')),
    K('email', ham('email')),
    K('address', ham('address')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
  'deleted_at',
);

// ════════════════════════════════════════════════════════════════════
// 3. siniflar — kaynak: 20260727221226_domain_core.sql (classes,
//    class_teachers), 20260815100000_g23_sinif_uyelik.sql (class_memberships).
// ════════════════════════════════════════════════════════════════════

const SINIFLAR_CLASSES = sayfa(
  'siniflar.classes',
  'classes',
  'id,name,age_group,capacity,academic_year,color,created_at,updated_at,organization_id',
  'created_at',
  [
    K('name', ham('name')),
    K('age_group', ham('age_group')),
    K('capacity', sayi('capacity'), 'sayi'),
    K('academic_year', ham('academic_year')),
    K('color', ham('color')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
  'deleted_at',
);

const SINIFLAR_CLASS_TEACHERS = sayfa(
  'siniflar.class_teachers',
  'class_teachers',
  'id,class_id,classes(name),staff_member_id,staff_members(name),is_lead,organization_id',
  'id', // class_teachers'ta zaman damgası YOK (şema gerçeği)
  [
    K('classes.name', ham('classes.name')),
    // Y4-7: sınıf öğretmeni personel kaydıdır — başlık "Öğretmen" (`ogretmen` sözlük anahtarı),
    // değer personel adı gömmesinden. Hesap bağı kolonu Y5-3b'de kalktı.
    K('ogretmen', ham('staff_members.name')),
    K('is_lead', bool('is_lead')),
    K('class_id', ham('class_id')),
    ...idKolonlari(),
  ],
);

// DÜZELTME TURU 1 (Opus bulgusu): `class_memberships` hem `children` hem
// `classes`e İKİ FK taşır — basit (`class_memberships_child_id_fkey`/
// `class_memberships_class_id_fkey`, 20260815100000_g23_sinif_uyelik.sql) +
// bileşik org-FK (`class_memberships_organization_id_child_id_fkey`/
// `class_memberships_organization_id_class_id_fkey`,
// 20260815110000_g23_bilesik_fk_ve_nakil.sql) — PostgREST PGRST201 ile
// belirsizlik hatası verir, `!kisit_adi` ile ayrıştırma ZORUNLU (basit FK
// seçildi, bileşik org-FK'nin KOŞULU zaten aynı satırı garanti eder).
const SINIFLAR_CLASS_MEMBERSHIPS = sayfa(
  'siniflar.class_memberships',
  'class_memberships',
  'id,child_id,children!class_memberships_child_id_fkey(first_name,last_name),class_id,classes!class_memberships_class_id_fkey(name,academic_year),started_on,ended_on,created_at,created_by,organization_id',
  'created_at',
  [
    K('children.first_name', ham('children.first_name')),
    K('children.last_name', ham('children.last_name')),
    K('classes.name', ham('classes.name')),
    K('classes.academic_year', ham('classes.academic_year')),
    K('started_on', tarih('started_on'), 'tarih'),
    K('ended_on', tarih('ended_on'), 'tarih'),
    K('created_by', ham('created_by')),
    K('child_id', ham('child_id')),
    K('class_id', ham('class_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

// ════════════════════════════════════════════════════════════════════
// 4. personel (okul paketi — toplu sayfalar) — kaynak:
//    20260806130000_personel_sema.sql (staff_members),
//    20260806150000_izin_sema.sql (staff_leaves). `weekly_shifts` (jsonb)
//    SEÇİLMEZ (dosya başı yorumu).
// ════════════════════════════════════════════════════════════════════

const PERSONEL_STAFF_MEMBERS = sayfa(
  'personel.staff_members',
  'staff_members',
  'id,name,role,phone,email,default_shift,active,created_at,updated_at,organization_id',
  'created_at',
  [
    K('name', ham('name')),
    K('role', enumEt('role', ROL_ETIKETLERI)),
    K('phone', ham('phone')),
    K('email', ham('email')),
    K('default_shift', enumEt('default_shift', VARDIYA_ETIKETLERI)),
    K('active', bool('active')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

const PERSONEL_STAFF_LEAVES = sayfa(
  'personel.staff_leaves',
  'staff_leaves',
  'id,staff_id,staff_members(name),type,start_date,end_date,note,status,requested_by,resolved_by,resolved_at,resolution_note,created_at,updated_at,organization_id',
  'created_at',
  [
    K('staff_members.name', ham('staff_members.name')),
    K('type', enumEt('type', IZIN_TUR_ETIKETLERI)),
    K('start_date', tarih('start_date'), 'tarih'),
    K('end_date', tarih('end_date'), 'tarih'),
    K('note', ham('note')),
    K('status', enumEt('status', LEAVE_METIN.durum)),
    K('requested_by', ham('requested_by')),
    K('resolved_by', ham('resolved_by')),
    K('resolved_at', tarih('resolved_at'), 'tarih'),
    K('resolution_note', ham('resolution_note')),
    K('staff_id', ham('staff_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

// ════════════════════════════════════════════════════════════════════
// 5. yoklama — kaynak: 20260727223254_operations.sql (attendance),
//    20260806110000_mazeret_sema.sql (absence_notices),
//    20260816100000_g24_uyari_sema.sql (attendance_alerts — gerçek tablo
//    `attendance_alerts`, `attendance_alert_templates` DEĞİL).
//    `document_path`/`belge_path` (medya) SEÇİLMEZ.
// ════════════════════════════════════════════════════════════════════

const YOKLAMA_ATTENDANCE = sayfa(
  'yoklama.attendance',
  'attendance',
  'id,child_id,children(first_name,last_name),class_id,classes(name),date,status,check_in_at,check_out_at,picked_up_by,note,recorded_by,created_at,updated_at,organization_id',
  'created_at',
  [
    K('children.first_name', ham('children.first_name')),
    K('children.last_name', ham('children.last_name')),
    K('classes.name', ham('classes.name')),
    K('date', tarih('date'), 'tarih'),
    K('status', enumEt('status', ATTENDANCE_METIN.durum)),
    K('check_in_at', tarih('check_in_at'), 'tarih'),
    K('check_out_at', tarih('check_out_at'), 'tarih'),
    K('picked_up_by', ham('picked_up_by')),
    K('note', ham('note')),
    K('recorded_by', ham('recorded_by')),
    K('child_id', ham('child_id')),
    K('class_id', ham('class_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

const YOKLAMA_ABSENCE_NOTICES = sayfa(
  'yoklama.absence_notices',
  'absence_notices',
  'id,child_id,children(first_name,last_name),date_from,date_to,reason_type,description,status,requested_by,resolved_by,resolved_at,resolution_note,created_at,updated_at,organization_id',
  'created_at',
  [
    K('children.first_name', ham('children.first_name')),
    K('children.last_name', ham('children.last_name')),
    K('date_from', tarih('date_from'), 'tarih'),
    K('date_to', tarih('date_to'), 'tarih'),
    K('reason_type', enumEt('reason_type', MAZERET_TUR_ETIKETLERI)),
    K('description', ham('description')),
    K('status', enumEt('status', ABSENCE_METIN.durum)),
    K('requested_by', ham('requested_by')),
    K('resolved_by', ham('resolved_by')),
    K('resolved_at', tarih('resolved_at'), 'tarih'),
    K('resolution_note', ham('resolution_note')),
    K('child_id', ham('child_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

// DÜZELTME TURU 1 (Opus bulgusu): `attendance_alerts` → `children`e İKİ FK
// (`attendance_alerts_child_id_fkey` basit + `attendance_alerts_
// organization_id_child_id_fkey` bileşik, 20260816100000_g24_uyari_sema.sql)
// — PGRST201, `!kisit_adi` ZORUNLU (finding #4 AYNEN).
const YOKLAMA_ATTENDANCE_ALERTS = sayfa(
  'yoklama.attendance_alerts',
  'attendance_alerts',
  'id,child_id,children!attendance_alerts_child_id_fkey(first_name,last_name),rule_id,donem,tetiklenme_tarihi,devamsizlik_gun_sayisi,alici_guardian_id,kanal,durum,test_modu,gonderim_tarihi,saglayici_yanit,hata_mesaji,iptal_notu,created_at,organization_id',
  'created_at',
  [
    K('children.first_name', ham('children.first_name')),
    K('children.last_name', ham('children.last_name')),
    K('donem', ham('donem')),
    K('tetiklenme_tarihi', tarih('tetiklenme_tarihi'), 'tarih'),
    K('devamsizlik_gun_sayisi', sayi('devamsizlik_gun_sayisi'), 'sayi'),
    K('kanal', enumEt('kanal', ATTENDANCE_ALERT_METIN.kanalEtiketleri)),
    K('durum', enumEt('durum', ATTENDANCE_ALERT_METIN.durumEtiketleri)),
    K('test_modu', bool('test_modu')),
    K('gonderim_tarihi', tarih('gonderim_tarihi'), 'tarih'),
    K('saglayici_yanit', ham('saglayici_yanit')),
    K('hata_mesaji', ham('hata_mesaji')),
    K('iptal_notu', ham('iptal_notu')),
    K('rule_id', ham('rule_id')),
    K('alici_guardian_id', ham('alici_guardian_id')),
    K('child_id', ham('child_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

// ════════════════════════════════════════════════════════════════════
// 6. mali — kaynak: 20260727224120_fees.sql (fee_plans, invoices, payments),
//    20260825130000_g30_dekont_sema.sql (payment_receipts),
//    20260825110000_g30_gelir_sema.sql (incomes),
//    20260806180000_gider_sema.sql (expenses; document_type/document_no:
//    20260825120000_g30_gider_belge.sql, location_id:
//    20260812100000_g20_lokasyon_kolonlar.sql),
//    20261001100000_g99_finans_kalem_katalogu.sql (finance_items — Gelir-Gider
//    kalem kataloğu), 20261001110000_g99_gelir_gider_kolonlar.sql (incomes ve
//    expenses G99 kolonları: kalem, payment_method, counterparty, file_name).
// ════════════════════════════════════════════════════════════════════

const MALI_FEE_PLANS = sayfa(
  'mali.fee_plans',
  'fee_plans',
  'id,name,amount,currency,period,academic_year,is_active,created_at,updated_at,organization_id',
  'created_at',
  [
    K('name', ham('name')),
    K('amount', sayi('amount'), 'sayi'),
    K('currency', ham('currency')),
    K('period', enumEt('period', FEES_METIN.planlar.form.donemSecenekleri)),
    K('academic_year', ham('academic_year')),
    K('is_active', bool('is_active')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

const MALI_INVOICES = sayfa(
  'mali.invoices',
  'invoices',
  'id,child_id,children(first_name,last_name),fee_plan_id,fee_plans(name),due_date,amount,status,note,created_at,updated_at,organization_id',
  'created_at',
  [
    K('children.first_name', ham('children.first_name')),
    K('children.last_name', ham('children.last_name')),
    K('fee_plans.name', ham('fee_plans.name')),
    K('due_date', tarih('due_date'), 'tarih'),
    K('amount', sayi('amount'), 'sayi'),
    // G69 Dalga B Görev 2 düşük yaması (Opus denetimi) — veri katmanı bir UI
    // bileşeninden (`components/ui/fee-status-badge.tsx`) etiket ithal ETMEZ.
    // G69 Dalga F-1 (rapor 70 §5 #5) — önceki `messages.ts:FEE_DURUM_
    // ETIKETLERI` yerel kopyası SİLİNDİ; "aidat DURUMDUR" ilkesinin TEK
    // kaynağı artık `@shared/fees:FEE_STATUS_LABEL` (DEĞERLER DEĞİŞMEDİ).
    K('status', enumEt('status', FEE_STATUS_LABEL)),
    K('note', ham('note')),
    K('child_id', ham('child_id')),
    K('fee_plan_id', ham('fee_plan_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
  'deleted_at',
);

// DÜZELTME TURU 1 (Opus bulgusu): `received_by`/`note` 20260818120000_g26_
// kolon_sigortalari.sql ile `authenticated` rolünden KOLON-SEVİYESİNDE geri
// alınmış (revoke select on payments + grant select yalnız id/organization_
// id/invoice_id/amount/paid_at/method/location_id/created_at) — bu ikisi
// select'te olursa ham 42501 (permission denied) döner. `location_id` İSE
// granted OLDUĞU hâlde önceki sürümde EKSİKTİ — eklendi.
const MALI_PAYMENTS = sayfa(
  'mali.payments',
  'payments',
  'id,invoice_id,amount,paid_at,method,received_by_name,location_id,created_at,organization_id',
  'created_at',
  [
    K('amount', sayi('amount'), 'sayi'),
    K('paid_at', tarih('paid_at'), 'tarih'),
    K('method', enumEt('method', FEES_METIN.faturalar.tahsilat.yontemSecenekleri)),
    K('received_by_name', ham('received_by_name')),
    K('location_id', ham('location_id')),
    K('invoice_id', ham('invoice_id')),
    K('created_at', tarih('created_at'), 'tarih'), // payments'ta updated_at YOK (şema gerçeği)
    ...idKolonlari(),
  ],
);

const MALI_PAYMENT_RECEIPTS = sayfa(
  'mali.payment_receipts',
  'payment_receipts',
  'id,location_id,invoice_id,child_id,children(first_name,last_name),submitted_by,file_mime,status,declared_amount,resolution_note,resolved_by,resolved_at,payment_id,created_at,updated_at,organization_id',
  'created_at',
  [
    K('children.first_name', ham('children.first_name')),
    K('children.last_name', ham('children.last_name')),
    K('status', ham('status')), // bekliyor|onaylandi|reddedildi — mevcut sözlük yok, HAM
    K('declared_amount', sayi('declared_amount'), 'sayi'),
    K('file_mime', ham('file_mime')),
    K('submitted_by', ham('submitted_by')),
    K('resolution_note', ham('resolution_note')),
    K('resolved_by', ham('resolved_by')),
    K('resolved_at', tarih('resolved_at'), 'tarih'),
    K('location_id', ham('location_id')),
    K('invoice_id', ham('invoice_id')),
    K('payment_id', ham('payment_id')),
    K('child_id', ham('child_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
  'deleted_at',
);

const MALI_INCOMES = sayfa(
  'mali.incomes',
  'incomes',
  'id,location_id,description,amount,category,income_date,document_type,document_no,kalem,payment_method,counterparty,file_name,created_at,updated_at,organization_id',
  'created_at',
  [
    K('description', ham('description')),
    K('amount', sayi('amount'), 'sayi'),
    K('category', enumEt('category', GELIR_KATEGORI_ETIKETLERI)),
    K('income_date', tarih('income_date'), 'tarih'),
    K('document_type', enumEt('document_type', BELGE_TURU_ETIKETLERI)),
    K('document_no', ham('document_no')),
    K('kalem', ham('kalem')),
    K('payment_method', enumEt('payment_method', ODEME_YONTEMI_ETIKETLERI)),
    K('counterparty', ham('counterparty')),
    K('file_name', ham('file_name')),
    K('location_id', ham('location_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
  'deleted_at',
);

const MALI_EXPENSES = sayfa(
  'mali.expenses',
  'expenses',
  'id,location_id,description,amount,category,expense_date,document_type,document_no,kalem,payment_method,counterparty,file_name,created_at,updated_at,organization_id',
  'created_at',
  [
    K('description', ham('description')),
    K('amount', sayi('amount'), 'sayi'),
    K('category', enumEt('category', GIDER_KATEGORI_ETIKETLERI)),
    K('expense_date', tarih('expense_date'), 'tarih'),
    K('document_type', enumEt('document_type', BELGE_TURU_ETIKETLERI)),
    K('document_no', ham('document_no')),
    K('kalem', ham('kalem')),
    K('payment_method', enumEt('payment_method', ODEME_YONTEMI_ETIKETLERI)),
    K('counterparty', ham('counterparty')),
    K('file_name', ham('file_name')),
    K('location_id', ham('location_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
  'deleted_at',
);

// G99 — Gelir-Gider kalem kataloğu (okul düzeyinde). Bileşik birincil anahtar
// (organization_id + slug): `id` kolonu YOK → select dizesinde `id` yok ve
// `idKolonlari(false)`; sıralama anahtarı `slug` (okul içinde tek). Soft-delete YOK
// (kalem silinmez, pasife alınır) → silinmisSutunu VERİLMEZ. `sistem_turu` ve `aktif`
// boolean'dır: `bool()` ile Evet/Hayır (`ham()` 'true'/'false' yazardı). `grup` kodu gider ve
// gelir grup sözlüklerinin birleşiminden etikete çevrilir (`etkinlik` ve `diger` iki listede
// AYNI etiketi taşır); bilinmeyen kod ham döner.
const MALI_FINANCE_ITEMS = sayfa(
  'mali.finance_items',
  'finance_items',
  'slug,tur,grup,etiket,aciklama,varsayilan_belge_turu,thp_kodu,sistem_turu,aktif,sira,created_at,updated_at,organization_id',
  'slug',
  [
    K('slug', ham('slug')),
    K('tur', ham('tur')),
    K('grup', enumEt('grup', { ...GIDER_KATEGORI_ETIKETLERI, ...GELIR_KATEGORI_ETIKETLERI })),
    K('etiket', ham('etiket')),
    K('aciklama', ham('aciklama')),
    K('varsayilan_belge_turu', enumEt('varsayilan_belge_turu', BELGE_TURU_ETIKETLERI)),
    K('thp_kodu', ham('thp_kodu')),
    K('sistem_turu', bool('sistem_turu')),
    K('aktif', bool('aktif')),
    K('sira', sayi('sira'), 'sayi'),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(false), // id YOK (bileşik anahtar)
  ],
);

// ════════════════════════════════════════════════════════════════════
// 7. servis — kaynak: 20260806160000_servis_sema.sql (service_routes),
//    20260813100000_g21_sofor_sema.sql (drivers, driver_route_assignments).
//    `national_id` YASAK (hassas.tckn ile uret.ts BİRLEŞTİRİR), `photo_path`
//    (medya) SEÇİLMEZ.
// ════════════════════════════════════════════════════════════════════

// DÜZELTME TURU 1 (Opus bulgusu): `drivers` → `staff_members`e İKİ FK
// (`drivers_staff_id_fkey` basit + `drivers_organization_id_staff_id_fkey`
// bileşik, 20260813150000_g21_sofor_staff_bilesik_fk.sql) — PGRST201,
// `!kisit_adi` ZORUNLU.
const SERVIS_DRIVERS = sayfa(
  'servis.drivers',
  'drivers',
  'id,location_id,staff_id,staff_members!drivers_staff_id_fkey(name),name,birth_date,phone,address,license_class,license_no,license_expires_at,src_no,src_expires_at,psycho_expires_at,health_report_date,criminal_record_date,company,contract_start,contract_end,status,notes,created_by,updated_by,created_at,updated_at,organization_id',
  'created_at',
  [
    K('name', ham('name')),
    K('staff_members.name', ham('staff_members.name')),
    K('birth_date', tarih('birth_date'), 'tarih'),
    K('phone', ham('phone')),
    K('address', ham('address')),
    K('status', ham('status')), // active|inactive|on_leave — mevcut sözlük yok, HAM
    K('license_class', ham('license_class')),
    K('license_no', ham('license_no')),
    K('license_expires_at', tarih('license_expires_at'), 'tarih'),
    K('src_no', ham('src_no')),
    K('src_expires_at', tarih('src_expires_at'), 'tarih'),
    K('psycho_expires_at', tarih('psycho_expires_at'), 'tarih'),
    K('health_report_date', tarih('health_report_date'), 'tarih'),
    K('criminal_record_date', tarih('criminal_record_date'), 'tarih'),
    K('company', ham('company')),
    K('contract_start', tarih('contract_start'), 'tarih'),
    K('contract_end', tarih('contract_end'), 'tarih'),
    K('notes', ham('notes')),
    K('location_id', ham('location_id')),
    K('staff_id', ham('staff_id')),
    K('created_by', ham('created_by')),
    K('updated_by', ham('updated_by')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

// DÜZELTME TURU 1 (Opus bulgusu): `driver_staff_id` (→staff_members) G34
// Görev D3 ile (20260827160000_g34_sofor_eski_kopru_sokum.sql:338) KALICI
// SİLİNDİ — eski köprü artık `driver_id` (→drivers, G21 Faz 2-B). Şoför adı
// artık `drivers.name` gömmesiyle okunur (drivers.name zaten 10 donmuş gömme
// anahtarından biri). `service_routes`↔`drivers` arasında TEK FK var
// (bileşik org-FK YOK) — `!kisit_adi` GEREKMEZ. `location_id` G20 Faz 2'nin
// 19-tablo toplu eklemesiyle (20260812100000_g20_lokasyon_kolonlar.sql) VARDI
// ama önceki sürümde select'te EKSİKTİ — eklendi.
const SERVIS_SERVICE_ROUTES = sayfa(
  'servis.service_routes',
  'service_routes',
  'id,location_id,name,plate,driver_id,drivers(name),phone,capacity,active,created_at,updated_at,organization_id',
  'created_at',
  [
    K('name', ham('name')),
    K('plate', ham('plate')),
    K('drivers.name', ham('drivers.name')),
    K('phone', ham('phone')),
    K('capacity', sayi('capacity'), 'sayi'),
    K('active', bool('active')),
    K('driver_id', ham('driver_id')),
    K('location_id', ham('location_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

const SERVIS_DRIVER_ROUTE_ASSIGNMENTS = sayfa(
  'servis.driver_route_assignments',
  'driver_route_assignments',
  'id,route_id,service_routes(name),driver_id,drivers(name),role,assigned_at,unassigned_at,assigned_by,created_at,organization_id',
  'created_at',
  [
    K('service_routes.name', ham('service_routes.name')),
    K('drivers.name', ham('drivers.name')),
    K('role', ham('role')), // asil|yedek — mevcut sözlük yok, HAM
    K('assigned_at', tarih('assigned_at'), 'tarih'),
    K('unassigned_at', tarih('unassigned_at'), 'tarih'),
    K('assigned_by', ham('assigned_by')),
    K('route_id', ham('route_id')),
    K('driver_id', ham('driver_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

// ════════════════════════════════════════════════════════════════════
// 8. kayit_kura — kaynak: 20260727225357_lottery.sql (applications),
//    20260803110000_kura_sema.sql (lotteries), 20260803110000_kura_sema.sql +
//    20260829110000_g41_kura_sema.sql (lottery_results — age_group_key/
//    candidate_no/placement_kind/class_id G41'de eklendi). `priority_flags`/
//    `criteria` (jsonb) veri minimizasyonu gereği SEÇİLMEZ. (Y3-3: ön kayıt
//    sayfası ve TCKN eşlemesi silindi.)
// ════════════════════════════════════════════════════════════════════

const KAYIT_KURA_APPLICATIONS = sayfa(
  'kayit_kura.applications',
  'applications',
  'id,period,child_first_name,child_last_name,birth_date,gender,guardian_name,guardian_phone,guardian_email,status,note,created_at,updated_at,organization_id',
  'created_at',
  [
    K('period', ham('period')),
    K('child_first_name', ham('child_first_name')),
    K('child_last_name', ham('child_last_name')),
    K('birth_date', tarih('birth_date'), 'tarih'),
    K('gender', enumEt('gender', CHILDREN_METIN.form.cinsiyetSecenekleri)),
    K('guardian_name', ham('guardian_name')),
    K('guardian_phone', ham('guardian_phone')),
    K('guardian_email', ham('guardian_email')),
    K('status', enumEt('status', LOTTERY_METIN.basvurular.durum)),
    K('note', ham('note')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
  'deleted_at',
);

const KAYIT_KURA_LOTTERIES = sayfa(
  'kayit_kura.lotteries',
  'lotteries',
  'id,period,title,quota,reserve_count,status,seed_hash,seed,result_hash,verify_code,locked_at,drawn_at,approved_at,created_by,created_at,updated_at,organization_id',
  'created_at',
  [
    K('period', ham('period')),
    K('title', ham('title')),
    K('quota', sayi('quota'), 'sayi'),
    K('reserve_count', sayi('reserve_count'), 'sayi'),
    K('status', enumEt('status', LOTTERY_METIN.cekim.durum)),
    K('seed_hash', ham('seed_hash')),
    K('seed', ham('seed')),
    K('result_hash', ham('result_hash')),
    K('verify_code', ham('verify_code')),
    K('locked_at', tarih('locked_at'), 'tarih'),
    K('drawn_at', tarih('drawn_at'), 'tarih'),
    K('approved_at', tarih('approved_at'), 'tarih'),
    K('created_by', ham('created_by')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

const KAYIT_KURA_LOTTERY_RESULTS = sayfa(
  'kayit_kura.lottery_results',
  'lottery_results',
  'id,lottery_id,lotteries(title),application_id,outcome,rank,age_group_key,candidate_no,placement_kind,class_id,classes(name),created_at,organization_id',
  'created_at',
  [
    K('lotteries.title', ham('lotteries.title')),
    K('outcome', ham('outcome')), // placed|reserve — mevcut sözlük anlamca eşleşmiyor (waitlist≠reserve), HAM
    K('rank', sayi('rank'), 'sayi'),
    K('age_group_key', ham('age_group_key')),
    K('candidate_no', sayi('candidate_no'), 'sayi'),
    K('placement_kind', ham('placement_kind')), // kura|dogrudan — mevcut sözlük yok, HAM
    K('classes.name', ham('classes.name')),
    K('application_id', ham('application_id')),
    K('lottery_id', ham('lottery_id')),
    K('class_id', ham('class_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

// ════════════════════════════════════════════════════════════════════
// 9. iletisim — kaynak: 20260727223254_operations.sql (announcements),
//    20260815120000_g23_bulten_sema.sql (daily_bulletins),
//    20260805130000_takvim_sema.sql (events). Spec §5 "mesaj içerikleri ve
//    medya dosyaları kapsam dışı": `announcements.body`/`attachment_urls`,
//    `daily_bulletins.content` SEÇİLMEZ — `title`/`class_ids`/`published_at`
//    gibi KİMLİK/META veri kalır (asıl duyuru/bülten METNİ DEĞİL).
// ════════════════════════════════════════════════════════════════════

const ILETISIM_ANNOUNCEMENTS = sayfa(
  'iletisim.announcements',
  'announcements',
  'id,title,audience,class_ids,published_at,created_by,created_at,updated_at,organization_id',
  'created_at',
  [
    K('title', ham('title')),
    K('audience', ham('audience')), // all|classes|staff — mevcut sözlük yok, HAM
    K('class_ids', ham('class_ids')), // uuid[] — gerçek FK YOK (embed edilemez), A'nın dizi-birleştirmesiyle gelir
    K('published_at', tarih('published_at'), 'tarih'),
    K('created_by', ham('created_by')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
  'deleted_at',
);

// DÜZELTME TURU 1 (Opus bulgusu): `daily_bulletins` → `classes`e İKİ FK
// (`daily_bulletins_class_id_fkey` basit + `daily_bulletins_organization_id_
// class_id_fkey` bileşik, 20260815120000_g23_bulten_sema.sql) — PGRST201,
// `!kisit_adi` ZORUNLU.
const ILETISIM_DAILY_BULLETINS = sayfa(
  'iletisim.daily_bulletins',
  'daily_bulletins',
  'id,location_id,class_id,classes!daily_bulletins_class_id_fkey(name),created_by,bulletin_date,status,title,published_at,created_at,updated_at,organization_id',
  'created_at',
  [
    K('title', ham('title')),
    K('classes.name', ham('classes.name')),
    K('bulletin_date', tarih('bulletin_date'), 'tarih'),
    K('status', ham('status')), // draft|published — mevcut sözlük yok, HAM
    K('published_at', tarih('published_at'), 'tarih'),
    K('location_id', ham('location_id')),
    K('class_id', ham('class_id')),
    K('created_by', ham('created_by')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

const ILETISIM_EVENTS = sayfa(
  'iletisim.events',
  'events',
  'id,title,event_date,type,description,location,source,meb_key,created_by,created_at,updated_at,organization_id',
  'created_at',
  [
    K('title', ham('title')),
    K('event_date', tarih('event_date'), 'tarih'),
    K('type', ham('type')), // veli_toplantisi|kayit_yenileme|... — mevcut sözlük yok, HAM
    K('description', ham('description')),
    K('location', ham('location')),
    K('source', ham('source')), // school|meb
    K('meb_key', ham('meb_key')),
    K('created_by', ham('created_by')),
    K('created_at', tarih('created_at'), 'tarih'),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

// ════════════════════════════════════════════════════════════════════
// 10. kvkk — kaynak: 20260805102000_veli_portali_sema.sql (kvkk_requests),
//     20260820100000_g26_saklama_sema.sql (retention_policies — `id`
//     SÜTUNU YOK, bileşik birincil anahtar organization_id+data_category).
//     Denetim kaydı (audit_log) DAHİL DEĞİL (spec §2b — kendi ekranı).
// ════════════════════════════════════════════════════════════════════

const KVKK_KVKK_REQUESTS = sayfa(
  'kvkk.kvkk_requests',
  'kvkk_requests',
  'id,guardian_id,guardians(full_name),child_id,children(first_name,last_name),request_type,note,status,resolution_note,created_at,resolved_at,resolved_by,organization_id',
  'created_at',
  [
    K('guardians.full_name', ham('guardians.full_name')),
    K('children.first_name', ham('children.first_name')),
    K('children.last_name', ham('children.last_name')),
    K('request_type', enumEt('request_type', PRIVACY_METIN.veliTalepleri.turler)),
    K('status', enumEt('status', PRIVACY_METIN.veliTalepleri.durum)),
    K('note', ham('note')),
    K('resolution_note', ham('resolution_note')),
    K('resolved_by', ham('resolved_by')),
    K('resolved_at', tarih('resolved_at'), 'tarih'),
    K('guardian_id', ham('guardian_id')),
    K('child_id', ham('child_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

const KVKK_RETENTION_POLICIES = sayfa(
  'kvkk.retention_policies',
  'retention_policies',
  'data_category,retention_months,updated_by,updated_at,organization_id',
  'updated_at', // `id`/`created_at` YOK (bileşik anahtar, şema gerçeği)
  [
    K('data_category', ham('data_category')), // kapalı küme (CHECK'te üç değer; bugün 'ayrilan_cocuk' ve 'islem_kaydi' yazılır), sözlüksüz HAM
    K('retention_months', sayi('retention_months'), 'sayi'),
    K('updated_by', ham('updated_by')),
    K('updated_at', tarih('updated_at'), 'tarih'),
    ...idKolonlari(false), // id YOK
  ],
);

// ════════════════════════════════════════════════════════════════════
// Paket kataloğu — §2b sırasıyla (10 paket, 33 katalog sayfası).
// ════════════════════════════════════════════════════════════════════

export const PAKET_KIMLIKLERI: readonly PaketKimligi[] = [
  'ogrenciler',
  'veliler',
  'siniflar',
  'personel',
  'yoklama',
  'mali',
  'servis',
  'kayit_kura',
  'iletisim',
  'kvkk',
];

function paket(kimlik: PaketKimligi, sayfalar: SayfaTanimi[]): PaketTanimi {
  return { kimlik, etiket: DATA_EXPORT_METIN.okulPaketi.paketler[kimlik], sayfalar };
}

export const PAKETLER: PaketTanimi[] = [
  paket('ogrenciler', [
    OGRENCILER_CHILDREN,
    OGRENCILER_CHILD_GUARDIANS,
    OGRENCILER_CHILD_CONTACTS,
    OGRENCILER_CONSENTS,
    OGRENCILER_CHILD_DOCUMENTS,
    OGRENCILER_GUARDIAN_MEETING_NOTES,
  ]),
  paket('veliler', [VELILER_GUARDIANS]),
  paket('siniflar', [SINIFLAR_CLASSES, SINIFLAR_CLASS_TEACHERS, SINIFLAR_CLASS_MEMBERSHIPS]),
  paket('personel', [PERSONEL_STAFF_MEMBERS, PERSONEL_STAFF_LEAVES]),
  paket('yoklama', [YOKLAMA_ATTENDANCE, YOKLAMA_ABSENCE_NOTICES, YOKLAMA_ATTENDANCE_ALERTS]),
  paket('mali', [
    MALI_FEE_PLANS,
    MALI_INVOICES,
    MALI_PAYMENTS,
    MALI_PAYMENT_RECEIPTS,
    MALI_INCOMES,
    MALI_EXPENSES,
    MALI_FINANCE_ITEMS,
  ]),
  paket('servis', [SERVIS_DRIVERS, SERVIS_SERVICE_ROUTES, SERVIS_DRIVER_ROUTE_ASSIGNMENTS]),
  paket('kayit_kura', [
    KAYIT_KURA_APPLICATIONS,
    KAYIT_KURA_LOTTERIES,
    KAYIT_KURA_LOTTERY_RESULTS,
  ]),
  paket('iletisim', [ILETISIM_ANNOUNCEMENTS, ILETISIM_DAILY_BULLETINS, ILETISIM_EVENTS]),
  paket('kvkk', [KVKK_KVKK_REQUESTS, KVKK_RETENTION_POLICIES]),
];

// ════════════════════════════════════════════════════════════════════
// Sağlık (hassas.saglik) — kaynak: `get_org_health_roster` (A'nın
// `okuSaglikRoster`si SABİT 10 anahtarla döner — bu sayfanın `tablo`/
// `select`/`sira` alanları ANLAMSIZ, boş dize; veri `uret.ts`e doğrudan
// `PaketVerisi.saglik`den gelir) ve 20260805190000_ilac_sema.sql
// (medication_logs — GERÇEK tablo + `children(first_name,last_name)`
// gömmesi, görev kartı adım 4 AYNEN).
// ════════════════════════════════════════════════════════════════════

const SAGLIK_ROSTER = sayfa('saglik.roster', '', '', '', [
  K('ad', ham('ad')),
  K('soyad', ham('soyad')),
  K('sinif', ham('sinif')),
  K('kan_grubu', ham('kan_grubu')),
  K('alerjiler', ham('alerjiler')),
  K('alerji_notu', ham('alerji_notu')),
  K('hastaliklar', ham('hastaliklar')),
  K('diyet_notu', ham('diyet_notu')),
  K('ilac_notu', ham('ilac_notu')),
  K('cocuk_id', ham('cocuk_id')),
]);

const SAGLIK_MEDICATION_LOGS = sayfa(
  'saglik.medication_logs',
  'medication_logs',
  'id,child_id,children(first_name,last_name),medication,note,given_by,given_by_name,given_at,created_at,organization_id',
  'created_at',
  [
    K('children.first_name', ham('children.first_name')),
    K('children.last_name', ham('children.last_name')),
    K('medication', ham('medication')),
    K('note', ham('note')),
    K('given_by', ham('given_by')),
    K('given_by_name', ham('given_by_name')),
    K('given_at', tarih('given_at'), 'tarih'),
    K('child_id', ham('child_id')),
    K('created_at', tarih('created_at'), 'tarih'),
    ...idKolonlari(),
  ],
);

export const SAGLIK_SAYFALARI: SayfaTanimi[] = [SAGLIK_ROSTER, SAGLIK_MEDICATION_LOGS];

// ════════════════════════════════════════════════════════════════════
// Personel veri paketi (kişisel — `okuPersonelVerisi`nin dört parçası
// tüketir). `tablo`/`select`/`sira` ANLAMSIZ (Sağlık roster'ıyla AYNI
// gerekçe) — `personelPaketiUret` yalnız `kolonlar`/`ad` OKUR.
// ════════════════════════════════════════════════════════════════════

const PERSONEL_SAYFA_KIMLIK = sayfa('personel.kimlik', '', '', '', [
  K('name', ham('name')),
  K('role', enumEt('role', ROL_ETIKETLERI)),
  K('phone', ham('phone')),
  K('email', ham('email')),
  K('default_shift', enumEt('default_shift', VARDIYA_ETIKETLERI)),
  K('active', bool('active')),
  K('created_at', tarih('created_at'), 'tarih'),
  K('id', ham('id')),
]);

// `gun`/`vardiya` A'nın `okuPersonelVerisi`sinde ZATEN Türkçe etikete
// çevrilmiş gelir (api.ts:vardiyaSatirlariOlustur — G69 Dalga F-1'den
// itibaren `features/staff-members/messages.ts:GUN_ETIKETLERI`/
// `vardiyaEtiket()` + `@shared/staff-members:SHIFT_VALUE_SLUGS` ORADA
// uygulanır, önceki yerel gün/vardiya etiket kopyası kaldırıldı) — burada
// İKİNCİ bir `enumEt` çağrısı YANLIŞ olurdu (zaten-Türkçe bir değeri slug
// sözlüğünde arar, bulamaz, ham geri düşüşle YİNE doğru sonucu verir ama
// KAVRAMSAL OLARAK YANLIŞTIR) — bu yüzden bilinçli olarak `ham()`.
const PERSONEL_SAYFA_VARDIYA = sayfa('personel.vardiya', '', '', '', [
  K('gun', ham('gun')),
  K('vardiya', ham('vardiya')),
]);

const PERSONEL_SAYFA_IZINLER = sayfa('personel.izinler', '', '', '', [
  K('type', enumEt('type', IZIN_TUR_ETIKETLERI)),
  K('start_date', tarih('start_date'), 'tarih'),
  K('end_date', tarih('end_date'), 'tarih'),
  K('status', enumEt('status', LEAVE_METIN.durum)),
  K('note', ham('note')),
  K('resolution_note', ham('resolution_note')),
  K('created_at', tarih('created_at'), 'tarih'),
]);

const PERSONEL_SAYFA_SINIF_ATAMALARI = sayfa('personel.sinifAtamalari', '', '', '', [
  K('sinif', ham('sinif')),
  K('egitim_yili', ham('egitim_yili')),
  K('is_lead', bool('is_lead')),
]);

// `ad` alanları `DATA_EXPORT_METIN.personelPaketi.sayfalar`dan (kendi kimlik
// üzerinden, `sayfaAdlari`dan DEĞİL — bu dört sayfa 35 donmuş id kümesinin
// DIŞINDA, kişisel pakete özgü).
export const PERSONEL_SAYFALARI: SayfaTanimi[] = [
  { ...PERSONEL_SAYFA_KIMLIK, ad: DATA_EXPORT_METIN.personelPaketi.sayfalar.kimlik },
  { ...PERSONEL_SAYFA_VARDIYA, ad: DATA_EXPORT_METIN.personelPaketi.sayfalar.vardiya },
  { ...PERSONEL_SAYFA_IZINLER, ad: DATA_EXPORT_METIN.personelPaketi.sayfalar.izinler },
  { ...PERSONEL_SAYFA_SINIF_ATAMALARI, ad: DATA_EXPORT_METIN.personelPaketi.sayfalar.sinifAtamalari },
];

// ════════════════════════════════════════════════════════════════════
// Çocuk veri paketi (Y4-1 — yönetici, çocuk detayındaki "Veri paketi (KVKK)").
// `okuCocukVerisi` (api.ts) her sayfayı `tablo` / `select` / `sira` ile ve
// çocuk süzgeciyle okur; okul paketi sayfasıyla AYNI içerik taşıyan sayfalar
// o tanımın kopyasıdır (yalnız `id` / `ad` değişir). İki sayfa sentetiktir
// (`tablo` boş): "Veliler ve Acil Kişiler" (child_guardians + child_contacts
// tek sayfada) ve "Sağlık" (rıza kapılı profil). Medya sayfası yalnız başlık /
// açıklama / tür / tarih seçer — `storage_path` ve imzalı adres pakete GİRMEZ.
// Mesajlar ve gelişim raporları pakette YOK (lider kararı F2).
// ════════════════════════════════════════════════════════════════════

const CP = DATA_EXPORT_METIN.cocukPaketi;
const RAPOR = REPORTS_METIN.alanlar;

function cocukSayfa(
  kimlik: CocukSayfaKimligi,
  tablo: string,
  select: string,
  sira: string,
  kolonlar: ExcelKolon<Satir>[],
  silinmisSutunu?: string,
): SayfaTanimi {
  return { id: `cocuk.${kimlik}`, ad: CP.sayfalar[kimlik], tablo, select, sira, kolonlar, silinmisSutunu };
}

// Y5-6 — `cikarilan` hesap numarası kolonlarını hem kolon dizisinden (başlığıyla) hem seçim
// metninden çıkarır. Kopya yeni dizi ve yeni dize üretir; okul paketinin kaynak sayfası DEĞİŞMEZ.
function cocukSayfaKopya(
  kimlik: CocukSayfaKimligi,
  kaynak: SayfaTanimi,
  cikarilan: readonly string[] = [],
): SayfaTanimi {
  const cikarilanBasliklar = new Set(cikarilan.map(sutunBaslik));
  return {
    ...kaynak,
    id: `cocuk.${kimlik}`,
    ad: CP.sayfalar[kimlik],
    select: kaynak.select
      .split(',')
      .filter((parca) => !cikarilan.includes(parca))
      .join(','),
    kolonlar: kaynak.kolonlar.filter((kolon) => !cikarilanBasliklar.has(kolon.baslik)),
  };
}

export const COCUK_SAYFA: Record<CocukSayfaKimligi, SayfaTanimi> = {
  // `service_route_id` yalnız Servis sayfasının okunması için seçilir (kolon değil).
  ogrenci: cocukSayfa(
    'ogrenci',
    OGRENCILER_CHILDREN.tablo,
    `${OGRENCILER_CHILDREN.select},service_route_id`,
    OGRENCILER_CHILDREN.sira,
    OGRENCILER_CHILDREN.kolonlar,
    OGRENCILER_CHILDREN.silinmisSutunu,
  ),
  // Sentetik: veli bağları (`kisi_turu` = veli) + diğer kişiler (`diger_kisi`).
  // `yakinlik` veli için enum (sözlükle etikete döner), diğer kişi için serbest
  // metin (sözlükte yoksa HAM kalır).
  veliler: cocukSayfa('veliler', '', '', '', [
    K('kisi_turu', enumEt('kisi_turu', CP.kisiTurleri)),
    K('full_name', ham('full_name')),
    K('yakinlik', enumEt('yakinlik', CHILDREN_METIN.yakinlik)),
    K('phone', ham('phone')),
    K('email', ham('email')),
    K('can_pickup', bool('can_pickup')),
    K('is_primary', bool('is_primary')),
    K('is_emergency_contact', bool('is_emergency_contact')),
    K('status', enumEt('status', CONTACTS_METIN.durum)),
  ]),
  yoklama: cocukSayfa(
    'yoklama',
    'attendance',
    'id,date,status,check_in_at,check_out_at,note,class_id,classes(name),created_at,organization_id',
    'date',
    [
      K('date', tarih('date'), 'tarih'),
      K('status', enumEt('status', ATTENDANCE_METIN.durum)),
      K('check_in_at', tarih('check_in_at'), 'tarih'),
      K('check_out_at', tarih('check_out_at'), 'tarih'),
      K('note', ham('note')),
      K('classes.name', ham('classes.name')),
      K('class_id', ham('class_id')),
      K('created_at', tarih('created_at'), 'tarih'),
      ...idKolonlari(),
    ],
  ),
  // `photo_urls` (medya) SEÇİLMEZ.
  gunlukRaporlar: cocukSayfa(
    'gunlukRaporlar',
    'daily_reports',
    'id,date,mood,meals,nap_start,nap_end,toilet,activities,teacher_note,published_at,created_at,organization_id',
    'date',
    [
      K('date', tarih('date'), 'tarih'),
      K('mood', enumEt('mood', RAPOR.ruhHaliSecenekleri)),
      K('meals.breakfast', enumEt('meals.breakfast', RAPOR.ogunler.seviyeler)),
      K('meals.lunch', enumEt('meals.lunch', RAPOR.ogunler.seviyeler)),
      K('meals.snack', enumEt('meals.snack', RAPOR.ogunler.seviyeler)),
      K('nap_start', ham('nap_start')),
      K('nap_end', ham('nap_end')),
      K('toilet.count', sayi('toilet.count'), 'sayi'),
      K('toilet.notes', ham('toilet.notes')),
      K('activities', ham('activities')),
      K('teacher_note', ham('teacher_note')),
      K('published_at', tarih('published_at'), 'tarih'),
      K('created_at', tarih('created_at'), 'tarih'),
      ...idKolonlari(),
    ],
  ),
  faturalar: cocukSayfaKopya('faturalar', MALI_INVOICES),
  rizalar: cocukSayfaKopya('rizalar', OGRENCILER_CONSENTS, ['granted_by']),
  kvkkTalepleri: cocukSayfaKopya('kvkkTalepleri', KVKK_KVKK_REQUESTS, ['resolved_by']),
  gorusmeNotlari: cocukSayfaKopya('gorusmeNotlari', OGRENCILER_GUARDIAN_MEETING_NOTES, ['created_by']),
  // Sentetik: `okuCocukVerisi` rıza VARSA `fetchHealthProfile` sonucundan tek
  // satır kurar (alerji / hastalık etiketleri orada çevrilir).
  saglik: cocukSayfa('saglik', '', '', '', [
    K('kan_grubu', ham('kan_grubu')),
    K('alerjiler', ham('alerjiler')),
    K('alerji_notu', ham('alerji_notu')),
    K('hastaliklar', ham('hastaliklar')),
    K('diyet_notu', ham('diyet_notu')),
    K('ilac_notu', ham('ilac_notu')),
    K('acil_notu', ham('acil_notu')),
    K('ozel_durum', ham('ozel_durum')),
  ]),
  ilacKayitlari: cocukSayfaKopya('ilacKayitlari', SAGLIK_MEDICATION_LOGS, ['given_by']),
  mazeretler: cocukSayfaKopya('mazeretler', YOKLAMA_ABSENCE_NOTICES, ['requested_by', 'resolved_by']),
  evraklar: cocukSayfaKopya('evraklar', OGRENCILER_CHILD_DOCUMENTS, ['onaylayan', 'updated_by']),
  servis: cocukSayfaKopya('servis', SERVIS_SERVICE_ROUTES),
  medya: cocukSayfa('medya', 'media_items', 'title,description,content_type,created_at', 'created_at', [
    K('title', ham('title')),
    K('description', ham('description')),
    K('content_type', ham('content_type')),
    K('created_at', tarih('created_at'), 'tarih'),
  ]),
};

export const COCUK_SAYFA_SIRASI: readonly CocukSayfaKimligi[] = [
  'ogrenci',
  'veliler',
  'yoklama',
  'gunlukRaporlar',
  'faturalar',
  'rizalar',
  'kvkkTalepleri',
  'gorusmeNotlari',
  'saglik',
  'ilacKayitlari',
  'mazeretler',
  'evraklar',
  'servis',
  'medya',
];

export const COCUK_SAYFALARI: SayfaTanimi[] = COCUK_SAYFA_SIRASI.map((kimlik) => COCUK_SAYFA[kimlik]);

// ════════════════════════════════════════════════════════════════════
// TCKN kolonu — yalnız `hassas.tckn` açıkken `uret.ts` tarafından Veliler
// (`veliler.guardians`) ve Şoförler (`servis.drivers`) sayfalarına EKLENİR.
// G69 Dalga D-1 (F-5) — başlık artık `DATA_EXPORT_METIN.okulPaketi.hassas.
// tckn` ("TCKN (veli, şoför)", hassas-kutu ONAY metni — bir Excel sütun
// başlığı İÇİN uygun DEĞİL) DEĞİL, `sutunBaslik('national_id')` ("TCKN",
// messages.ts:SUTUNLAR'a EKLENDİ) — select dizelerinde `national_id` YİNE
// SEÇİLMEZ (veri minimizasyonu SÜRÜYOR, yalnız BAŞLIK sözlüğü genişledi).
// ════════════════════════════════════════════════════════════════════
export function tcknKolonu(): ExcelKolon<Satir> {
  return {
    baslik: sutunBaslik('national_id'),
    tip: 'metin',
    deger: (s) => (s['national_id'] as string | null) ?? null,
  };
}

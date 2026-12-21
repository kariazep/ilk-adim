-- Geliştirme seed'i — YALNIZ lokal/dev. Test dosyaları kendi verisini kurar; buradaki
-- UUID'ler (9000 serisi) test UUID'leriyle çakışmaz.

-- Demo giriş (Y5-4'ten beri tek hesap — kurucu): demo-mudur@ornek.local — şifre: DemoOkul2026!
-- GoTrue, token kolonlarında NULL ve eksik identities kaydında 500 döner ("converting NULL
-- to string is unsupported") — tüm string kolonlar '' ve identities satırı ZORUNLU.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, confirmation_token, recovery_token, email_change,
  email_change_token_new, email_change_token_current,
  raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-0000-0000-000000000000','90000000-0000-0000-0000-000000000001',
   'authenticated','authenticated','demo-mudur@ornek.local',
   extensions.crypt('DemoOkul2026!', extensions.gen_salt('bf')), now(), now(), now(),
   '', '', '', '', '',
   '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Demo Müdür","legal_kanal":"register","legal_aydinlatma_surum":"v0.3-2026-10","legal_kosullar_surum":"v0.3-2026-10"}'::jsonb)
on conflict (id) do nothing;

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.id = '90000000-0000-0000-0000-000000000001'
on conflict (provider_id, provider) do nothing;

insert into organizations (id, name, slug, city) values
  ('90000000-9999-0000-0000-000000000000','Demo Anaokulu','demo-anaokulu','İstanbul')
on conflict (id) do nothing;

insert into organization_members (organization_id, user_id, role) values
  ('90000000-9999-0000-0000-000000000000','90000000-0000-0000-0000-000000000001','owner')
on conflict (organization_id, user_id) do nothing;

insert into classes (id, organization_id, name, age_group, capacity, academic_year, shift) values
  ('90000000-9999-0000-0000-000000000101','90000000-9999-0000-0000-000000000000','Papatya','3-4 yaş',15,'2026-2027','sabah'),
  ('90000000-9999-0000-0000-000000000102','90000000-9999-0000-0000-000000000000','Lale','5-6 yaş',20,'2026-2027','ogle')
on conflict (id) do nothing;

insert into children (organization_id, class_id, first_name, last_name, birth_date, gender) values
  ('90000000-9999-0000-0000-000000000000','90000000-9999-0000-0000-000000000101','Elif','Demir','2022-04-12','female'),
  ('90000000-9999-0000-0000-000000000000','90000000-9999-0000-0000-000000000101','Can','Yılmaz','2022-08-30','male'),
  ('90000000-9999-0000-0000-000000000000','90000000-9999-0000-0000-000000000102','Zeynep','Kaya','2020-11-05','female');

-- ════════════════════════════════════════════════════════════════════
-- Dalga 1 (veli portalı) Görev 3 — demo veli KAYDI + guardian bağı + portal örnek
-- verisi (demo veli HESABI Y5-4'te tohumdan çıktı; kayıt hesaba bağlı değildir).
-- Çocuk id'leri sabit değil (children insert'i id kolonu vermiyor) — ad/soyad
-- üzerinden alt sorguyla çözülür (org içinde tekil).
-- ════════════════════════════════════════════════════════════════════

insert into guardians (id, organization_id, full_name, phone, email) values
  ('90000000-9999-0000-0000-000000000201','90000000-9999-0000-0000-000000000000',
   'Demo Veli','0555 234 56 78','demo-veli@ornek.local')
on conflict (id) do nothing;

-- Elif + Can (ikinci çocuk, çoklu-çocuk seçicisi yerelde görünsün) + Zeynep
-- (G22 Faz 1 — vasi/veli mevzuat kuralları): üçünün de bu guardian'a olan
-- bağı TEK bağı, dolayısıyla is_primary=true OLMAK ZORUNDA (tek-birincil
-- unique index'i child_id başınadır — üç FARKLI çocuğun aynı anda is_primary
-- olması çakışmaz). is_legal_representative=true AÇIKÇA yazılır — G22'nin
-- backfill'i (20260814110000) yerelde seed'DEN ÖNCE koştuğu için seed kendi
-- başına yeni kurala (her bağı olan çocukta ≥1 birincil + ≥1 yasal temsilci
-- şart) uymalıdır, backfill'e güvenilmez.
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative)
select '90000000-9999-0000-0000-000000000000', c.id, '90000000-9999-0000-0000-000000000201',
       'anne', true, true
from children c
where c.organization_id = '90000000-9999-0000-0000-000000000000'
  and c.first_name in ('Elif','Can','Zeynep')
on conflict (child_id, guardian_id) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- Dalga 3 (sağlık & kayıt) Görev 1 — Elif'in sağlık profili. Göç yolunu
-- KANITLAMAK için (eski children.blood_type/allergies/medical_notes/
-- special_notes kolonları bu migration'da zaten DROP edildi) doğrudan YENİ
-- tabloya insert edilir — eski kolonlar seed'de HİÇ KULLANILMAZ.
-- ════════════════════════════════════════════════════════════════════
with elif as (
  select id, organization_id from children
  where organization_id = '90000000-9999-0000-0000-000000000000' and first_name = 'Elif'
  limit 1
)
insert into child_health_profiles (organization_id, child_id, blood_type, allergies, special_condition, updated_by)
select elif.organization_id, elif.id, 'A Rh+', array['fistik']::text[],
       'Kalabalık ortamlarda kısa süreli kaygı yaşayabiliyor, sakinleştirmek için yanında sevdiği oyuncağı bulundurun.',
       '90000000-0000-0000-0000-000000000001'
from elif
where not exists (select 1 from child_health_profiles where child_id = elif.id);

-- Elif: bugün tarihli YAYIMLANMIŞ günlük rapor (created_by demo-mudur — Y5-4'e dek
-- demo-ogretmen hesabıydı; tohumda tek hesap kaldı).
insert into daily_reports (
  organization_id, child_id, date, mood, meals, nap_start, nap_end,
  activities, teacher_note, created_by, published_at
)
select '90000000-9999-0000-0000-000000000000', c.id, current_date, 'happy',
       '{"breakfast":"all","lunch":"some","snack":"all"}'::jsonb,
       '13:00', '14:30',
       'Resim atölyesinde arkadaşlarıyla birlikte boyama yaptı.',
       'Bugün çok mutlu ve enerjikti, gün boyu keyifliydi.',
       '90000000-0000-0000-0000-000000000001', now()
from children c
where c.organization_id = '90000000-9999-0000-0000-000000000000' and c.first_name = 'Elif'
on conflict (child_id, date) do nothing;

-- Elif: bugünkü yoklama (present, recorded_by demo-mudur).
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by)
select '90000000-9999-0000-0000-000000000000', c.id, '90000000-9999-0000-0000-000000000101',
       current_date, 'present', '90000000-0000-0000-0000-000000000001'
from children c
where c.organization_id = '90000000-9999-0000-0000-000000000000' and c.first_name = 'Elif'
on conflict (child_id, date) do nothing;

-- Elif: 3 fatura, farklı aylar (2026-2027 akademik yılı). …301 (Eylül) ve
-- …302 (Ekim) vadeleri SABİT (now() tabanlı oynaklık YOK); durumları elle
-- yazılıdır: …301 'overdue' ödemesiz, …302 'paid' (ödeme aşağıda). …303
-- (bekleyen taksit) vadesi GÖRELİ: İstanbul-bugün + 30 gün (pgTAP
-- fikstürleriyle aynı tarih kaynağı, İstanbul-fikstür dersi); durumu
-- 'pending', tohum yüklendiği anda vadesi her zaman gelecektedir.
-- G97 B4 (rapor 96 bulgu 10): gecikmiş fatura GEÇMİŞ vadeli olmalı — eski
-- düzende Kasım faturası (…303) 'overdue' işaretliydi ama vadesi
-- gelecekteydi, arayüz "0 gün gecikti" gösteriyordu; G97 gecikmiş durumu
-- …301'e taşıdı.
-- K-YW-24 (2026-11-11): …303'ün sabit vadesi (2026-11-05) geçince
-- mark_overdue_invoices() (cron işlevi; yalnız status IN ('pending',
-- 'partial') VE due_date < İstanbul-bugün olan faturaya dokunur —
-- supabase/migrations/20260801110000_payments_overdue.sql) …303'ü de
-- 'overdue'ya çevirir; tohum faturasını da sayan iki pgTAP iddiası düştü
-- (14_payments_overdue 36. iddia, 73_g26_haklar 39. iddia). Vade bu yüzden
-- göreli; …301'in durumu elle 'overdue' yazıldığından cron ona dokunmaz.
with elif as (
  select id from children
  where organization_id = '90000000-9999-0000-0000-000000000000' and first_name = 'Elif'
  limit 1
)
insert into invoices (id, organization_id, child_id, due_date, amount, status)
select '90000000-9999-0000-0000-000000000301'::uuid, '90000000-9999-0000-0000-000000000000'::uuid, elif.id, '2026-09-05'::date, 5000.00, 'overdue' from elif
union all
select '90000000-9999-0000-0000-000000000302'::uuid, '90000000-9999-0000-0000-000000000000'::uuid, elif.id, '2026-10-05'::date, 5000.00, 'paid' from elif
union all
select '90000000-9999-0000-0000-000000000303'::uuid, '90000000-9999-0000-0000-000000000000'::uuid, elif.id, ((now() at time zone 'Europe/Istanbul')::date + 30), 5000.00, 'pending' from elif
on conflict (id) do nothing;

-- Ekim faturasına tam ödeme (received_by demo-mudur).
insert into payments (id, organization_id, invoice_id, amount, paid_at, method, received_by) values
  ('90000000-9999-0000-0000-000000000401','90000000-9999-0000-0000-000000000000',
   '90000000-9999-0000-0000-000000000302',5000.00,'2026-09-28','transfer',
   '90000000-0000-0000-0000-000000000001')
on conflict (id) do nothing;

-- Elif: rızalar (photo panelden, kvkk_aydinlatma kağıttan — granted_by
-- demo-mudur, KVKK/rıza kayıtları personel tarafında owner/admin işi).
-- Doğrudan tabloya (seed superuser'la koşar, RLS bypass — set_consent RPC'si
-- owner bağlamı gerektirir, seed'de kullanılmaz).
-- G45 Faz 2 Görev 4B — text_version aşağıda demo org'un aktif legal_texts
-- sürümüyle ELLE hizalı tutulur (bu INSERT, aşağıdaki `upgrade_legal_texts_v4`
-- çağrısından ÖNCE koşar; legal_texts o anda boştur, alt sorgu kullanılamaz).
-- photo E14 gereği 'v2.0-2026-08'de KALIR (metni değişmedi); health_data
-- 'v3.0-2026-09'da KALIR (metni değişmedi); kvkk_aydinlatma 'v4.0-2026-09'a
-- taşındı (G96 Koşu E, Yardım Merkezi + Gemma geçişi artık metinde).
with elif as (
  select id from children
  where organization_id = '90000000-9999-0000-0000-000000000000' and first_name = 'Elif'
  limit 1
)
insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted, granted_by, channel)
select '90000000-9999-0000-0000-000000000000'::uuid, 'child', elif.id, 'photo', 'v2.0-2026-08', true,
       '90000000-0000-0000-0000-000000000001'::uuid, 'panel'
from elif
where not exists (
  select 1 from consents
  where organization_id = '90000000-9999-0000-0000-000000000000'
    and subject_type = 'child' and subject_id = elif.id and consent_type = 'photo'
)
union all
select '90000000-9999-0000-0000-000000000000'::uuid, 'child', elif.id, 'kvkk_aydinlatma', 'v4.0-2026-09', true,
       '90000000-0000-0000-0000-000000000001'::uuid, 'paper'
from elif
where not exists (
  select 1 from consents
  where organization_id = '90000000-9999-0000-0000-000000000000'
    and subject_type = 'child' and subject_id = elif.id and consent_type = 'kvkk_aydinlatma'
);

-- photo rızası verildiğinden children.photo_consent senkron (set_consent
-- RPC'nin gerçek davranışıyla AYNI — seed doğrudan insert ettiğinden elle
-- yansıtılır; UPDATE idempotent, guard'a gerek yok).
update children set photo_consent = true
where organization_id = '90000000-9999-0000-0000-000000000000' and first_name = 'Elif';

-- ════════════════════════════════════════════════════════════════════
-- Dalga 2 (iletişim) Görev 10 — eğitim takvimi: 3 okul-kaynaklı etkinlik +
-- 1 MEB aktarımı. Doğrudan tabloya (seed superuser'la koşar, RLS bypass —
-- import_meb_event RPC'si owner bağlamı gerektirir (current_role/auth.uid()
-- JWT talebine bakar), seed'de KULLANILMAZ — consents seed'indeki set_consent
-- gerekçesiyle AYNI). MEB satırı, import_meb_event'in gerçek insert'inin
-- üreteceği ŞEKLİ birebir yansıtır (source='meb' + gerçek @shared/meb-
-- calendar anahtarı) — audit_log satırı EKLENMEDİ (RPC çağrılmadığından
-- gerçek bir "aktarım" olayı YOK; seed yalnız son-durumu taklit eder).
-- ════════════════════════════════════════════════════════════════════
insert into events (id, organization_id, title, event_date, type, description, location, source, meb_key, created_by) values
  ('90000000-9999-0000-0000-000000000601','90000000-9999-0000-0000-000000000000',
   'Veli Toplantısı - Ekim Dönemi','2026-10-15','veli_toplantisi',
   'Sınıf öğretmenleriyle birebir görüşme ve dönem değerlendirmesi.','Anaokulu Toplantı Salonu',
   'school',null,'90000000-0000-0000-0000-000000000001'),
  ('90000000-9999-0000-0000-000000000602','90000000-9999-0000-0000-000000000000',
   '2027-2028 Kayıt Yenileme Son Gün','2027-05-15','kayit_yenileme',
   'Devam eden öğrenciler için bir sonraki eğitim yılı kayıt yenileme son günü.','İdari Ofis',
   'school',null,'90000000-0000-0000-0000-000000000001'),
  ('90000000-9999-0000-0000-000000000603','90000000-9999-0000-0000-000000000000',
   'Sonbahar Şenliği','2026-11-05','okul_etkinligi',
   'Veliler ve çocuklarla birlikte sonbahar temalı okul şenliği.','Okul Bahçesi',
   'school',null,'90000000-0000-0000-0000-000000000001')
on conflict (id) do nothing;

-- MEB aktarımı örneği: @shared/meb-calendar MEB_TAKVIMI_2026_2027'nin ilk
-- kaydı (2026-09-01-sene-basi-ogretmen-seminerleri) — import_meb_event'in
-- üreteceği satırla AYNI alan değerleri (packages/shared/src/meb-calendar.ts
-- ile senkron tutulmalı — anahtar orada değişirse burası da güncellenir).
insert into events (id, organization_id, title, event_date, type, source, meb_key, created_by) values
  ('90000000-9999-0000-0000-000000000604','90000000-9999-0000-0000-000000000000',
   'MEB Sene Başı Öğretmen Seminerleri','2026-09-01','okul_etkinligi',
   'meb','2026-09-01-sene-basi-ogretmen-seminerleri','90000000-0000-0000-0000-000000000001')
on conflict (id) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- Dalga 2 (iletişim) Görev 12 — kayıtlı duyuru şablonları: personelin
-- KAYDETTİĞİ 2 örnek şablon (8 hazır statik şablondan FARKLI — onlar
-- @shared/announcement-templates.ts'te sabit, DB'ye hiç yazılmaz; bunlar
-- "sık kullanılan, elle kaydedilmiş" özel şablon örneğidir). İkisi de demo-mudur
-- (owner) tarafından kaydedilmiş (Y5-4'e dek biri demo-ogretmen hesabındaydı;
-- tohumda tek hesap kaldı).
-- ════════════════════════════════════════════════════════════════════
-- ════════════════════════════════════════════════════════════════════
-- Dalga 3 (sağlık & kayıt) Görev 5 — Elif için health_data rızası (EKLENTİ,
-- brief bunu talep etmedi ama gerekçesi bağlayıcı): log_medication RPC'si
-- rıza-kapılıdır (fail-closed) — bu rıza olmadan G6-G7 ekranlarındaki demo
-- öğretmen oturumu YENİ bir ilaç kaydı EKLEYEMEZ (mevcut 'photo'/'kvkk_
-- aydinlatma' rızalarının yanına üçüncü tür — Elif'in sağlık profili zaten
-- G1'de migrasyonla doldurulduğundan health_data rızasının da açık olması
-- demo tutarlılığı için gerekli). Doğrudan tabloya (seed superuser'la koşar,
-- RLS bypass — consents seed'indeki AYNI gerekçe, set_consent RPC'si owner
-- bağlamı gerektirir).
-- G45 Faz 2 Görev 4B — 'v3.0-2026-09'a taşındı (G45 Görev 2: aşı kartı/RAM
-- raporu taraması artık BU metinde açıkça sayılıyor). manage-child-documents
-- EF'inin sağlık rızası kapısı artık text_version'ı aktif legal_texts
-- sürümüyle KIYASLAR (saglikRizasiDurumu) — eski sürümde kalsaydı demo
-- çocuğun aşı/RAM yüklemesi riza_bayat ile bloklanırdı.
-- ════════════════════════════════════════════════════════════════════
with elif as (
  select id from children
  where organization_id = '90000000-9999-0000-0000-000000000000' and first_name = 'Elif'
  limit 1
)
insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted, granted_by, channel)
select '90000000-9999-0000-0000-000000000000'::uuid, 'child', elif.id, 'health_data', 'v3.0-2026-09', true,
       '90000000-0000-0000-0000-000000000001'::uuid, 'panel'
from elif
where not exists (
  select 1 from consents
  where organization_id = '90000000-9999-0000-0000-000000000000'
    and subject_type = 'child' and subject_id = elif.id and consent_type = 'health_data'
);

-- ════════════════════════════════════════════════════════════════════
-- Dalga 3 (sağlık & kayıt) Görev 5 — Elif'e demo-mudur'dan 2 ilaç kaydı (Y5-4'e dek demo-ogretmen)
-- (biri bugün, biri dün — G6-G7'nin "Bugün" rozetini besler). Doğrudan
-- tabloya (seed superuser'la koşar, RLS bypass — log_medication RPC'si
-- teacher bağlamı + health_data rızası gerektirir, consents seed'indeki
-- AYNI gerekçeyle seed'de KULLANILMAZ). given_at değerleri now()'a göre
-- SABİT ofsetlerle (deterministik, brief talimatı AYNEN) — gerekçe
-- 08_staff_classes.sql pgTAP dersi: gerçek saat ilerlemesine güvenilmez.
-- ════════════════════════════════════════════════════════════════════
with elif as (
  select id, organization_id from children
  where organization_id = '90000000-9999-0000-0000-000000000000' and first_name = 'Elif'
  limit 1
)
insert into medication_logs (id, organization_id, child_id, medication, note, given_by, given_at)
select '90000000-9999-0000-0000-000000000801'::uuid, elif.organization_id, elif.id,
       'Parol Şurup 5ml', 'Ateşi 38.2 idi, doktor önerisiyle verildi.',
       '90000000-0000-0000-0000-000000000001'::uuid, now() - interval '3 hours'
from elif
union all
select '90000000-9999-0000-0000-000000000802'::uuid, elif.organization_id, elif.id,
       'Alerji ilacı (Aerius) 1 ölçek', null,
       '90000000-0000-0000-0000-000000000001'::uuid, now() - interval '1 day'
from elif
on conflict (id) do nothing;

insert into announcement_templates (id, organization_id, name, category, title, body, created_by) values
  ('90000000-9999-0000-0000-000000000701','90000000-9999-0000-0000-000000000000',
   'Aylık Aidat Hatırlatma','Mali İşler','Aylık Aidat ve Eğitim Ücreti Ödeme Hatırlatması',
   'Sayın Velimiz, ayın ilk 5 günü içinde ödenmesi gereken aidat bedelinin yatırılması rica olunur.',
   '90000000-0000-0000-0000-000000000001'),
  ('90000000-9999-0000-0000-000000000702','90000000-9999-0000-0000-000000000000',
   'Sınıf Etkinlik Duyurusu','Toplantı & Etkinlik','Sınıf İçi Etkinlik Bilgilendirmesi',
   'Sayın Velimiz, bu hafta sınıf içinde gerçekleştireceğimiz etkinlik hakkında bilgilendirme.',
   '90000000-0000-0000-0000-000000000001')
on conflict (id) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- Dalga 3 (sağlık & kayıt) Görev 12 — Elif'e 3 belge işareti (deterministik,
-- brief talimatı AYNEN: "2-3 belge"). Doğrudan tabloya (seed superuser'la
-- koşar, RLS bypass — set_child_document RPC'si teacher/owner bağlamı
-- gerektirir, medication_logs seed'indeki AYNI
-- gerekçeyle seed'de KULLANILMAZ). Rıza kapısı YOKTUR (evrak işareti sağlık
-- verisi değil) — consents seed'ine bağımlılık yok.
-- ════════════════════════════════════════════════════════════════════
with elif as (
  select id, organization_id from children
  where organization_id = '90000000-9999-0000-0000-000000000000' and first_name = 'Elif'
  limit 1
)
insert into child_documents (id, organization_id, child_id, doc_type, durum, updated_by)
select '90000000-9999-0000-0000-000000000a01'::uuid, elif.organization_id, elif.id, 'anne-foto',
       'teslim_edildi', '90000000-0000-0000-0000-000000000001'::uuid
from elif
union all
select '90000000-9999-0000-0000-000000000a02'::uuid, elif.organization_id, elif.id, 'asi-karti',
       'teslim_edildi', '90000000-0000-0000-0000-000000000001'::uuid
from elif
union all
select '90000000-9999-0000-0000-000000000a03'::uuid, elif.organization_id, elif.id, 'kvkk-onayi',
       'teslim_edildi', '90000000-0000-0000-0000-000000000001'::uuid
from elif
on conflict (id) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- Dalga 3 (sağlık & kayıt) Görev 15 — Elif'e 1 BEKLEYEN (pending) mazeret
-- talebi (deterministik, brief talimatı AYNEN: "Elif'e 1 pending talep").
-- Doğrudan tabloya (seed superuser'la koşar, RLS bypass — create_absence_
-- notice RPC'si parent bağlamı gerektirir, child_documents/development_
-- reports seed'lerindeki AYNI gerekçeyle seed'de KULLANILMAZ). requested_by
-- demo-mudur (Y5-4'e dek demo-veli hesabıydı) — henüz işlenmemiş, G16 "Bekleyen
-- Mazeretler" panelinin/veli kartının demo verisini besler.
--
-- v1.1 EK-FIX (kök-neden: sorusturma-cift-mazeret.md) — tarihler ÇIPLAK
-- Postgres `current_date` (konteyner UTC) yerine İstanbul-TZ'ye bağlandı
-- (20260807130000_mazeret_tz.sql'in create_absence_notice içinde zaten
-- yerleşik kıldığı AYNI kalıp): TR saatiyle 00:00-03:00 penceresinde UTC
-- "bugünü" İstanbul "bugününden" bir gün geride kalır, bu da bu fikstürün
-- [bugün+2, bugün+3] aralığını `saglik-kayit.spec.ts`'in Node/yerel-saat
-- "bugün"ünden türettiği [yarın, yarın+1] ile birebir çakıştırıp DB'de iki
-- eş "pending" mazeret satırına (seed fikstürü + testin gerçek talebi) yol
-- açıyordu.
-- ════════════════════════════════════════════════════════════════════
with elif as (
  select id, organization_id from children
  where organization_id = '90000000-9999-0000-0000-000000000000' and first_name = 'Elif'
  limit 1
)
insert into absence_notices (id, organization_id, child_id, date_from, date_to, reason_type, description, status, requested_by)
select '90000000-9999-0000-0000-000000000c01'::uuid, elif.organization_id, elif.id,
       ((now() at time zone 'Europe/Istanbul')::date + 2),
       ((now() at time zone 'Europe/Istanbul')::date + 3), 'hastalik',
       'Elif''in doktor kontrolü var, iki gün okula gelemeyecek.', 'pending',
       '90000000-0000-0000-0000-000000000001'::uuid
from elif
on conflict (id) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- Dalga 3 (sağlık & kayıt) Görev 17 — Elif'e 1 ONAYLI acil-kişi/teslim-
-- yetkisi kaydı + 1 BEKLEYEN (pending) kişi talebi (deterministik, brief
-- talimatı AYNEN: "Elif'e 1 onaylı kişi + 1 pending talep"). Doğrudan tabloya
-- (seed superuser'la koşar, RLS bypass — add_child_contact RPC'si
-- personel bağlamı gerektirir, absence_notices/child_
-- documents seed'lerindeki AYNI gerekçeyle seed'de KULLANILMAZ). d01: personel
-- eklemiş gibi (requested_by=NULL, status=approved). d02: requested_by=demo-
-- mudur (Y5-4'e dek demo-veli hesabıydı), henüz işlenmemiş — G18 "Bekleyen Kişi
-- Talepleri" panelinin demo verisini besler.
-- ════════════════════════════════════════════════════════════════════
with elif as (
  select id, organization_id from children
  where organization_id = '90000000-9999-0000-0000-000000000000' and first_name = 'Elif'
  limit 1
)
insert into child_contacts (id, organization_id, child_id, name, relationship, phone, can_pickup, status, requested_by)
select '90000000-9999-0000-0000-000000000d01'::uuid, elif.organization_id, elif.id,
       'Ayşe Demir', 'Teyze', '05551112233', true, 'approved', null
from elif
on conflict (id) do nothing;

with elif as (
  select id, organization_id from children
  where organization_id = '90000000-9999-0000-0000-000000000000' and first_name = 'Elif'
  limit 1
)
insert into child_contacts (id, organization_id, child_id, name, relationship, phone, can_pickup, status, requested_by)
select '90000000-9999-0000-0000-000000000d02'::uuid, elif.organization_id, elif.id,
       'Mehmet Demir', 'Amca', '05551114455', false, 'pending',
       '90000000-0000-0000-0000-000000000001'::uuid
from elif
on conflict (id) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- Dalga 4 (operasyon) Görev 1 — demo org'a 3 personel (deterministik id'ler,
-- brief talimatı AYNEN: "demo-ogretmen user_id-köprülü + hesapsız 1 aşçı + 1
-- servis şoförü"). e01: Demo Öğretmen'in personel kaydı (role=ogretmen,
-- default sabah; hesap bağı staff_members.user_id Y5-3b'de kalktı — kayıt
-- hesaba bağlı değildir). e02: hesapsız aşçı (İlkadım'ın hesapsız personel
-- kavramı). e03: hesapsız servis şoförü
-- (telefon dolu — G34 Görev D3 sonrası `drivers.staff_id` üzerinden BU
-- KAYDA bağlanır, aşağıdaki "G21 Faz 5-B" bloğuna bkz.; ServiceSection.tsx (eski uygulama, silindi)
-- şoför-telefon-otomatiği emsali).
-- ════════════════════════════════════════════════════════════════════
insert into staff_members (id, organization_id, name, role, phone, email, default_shift, active) values
  ('90000000-9999-0000-0000-000000000e01','90000000-9999-0000-0000-000000000000',
   'Demo Öğretmen','ogretmen','0555 234 56 78','demo-ogretmen@ornek.local','sabah',true),
  ('90000000-9999-0000-0000-000000000e02','90000000-9999-0000-0000-000000000000',
   'Fatma Şahin','asci',null,null,'tam-gun',true),
  ('90000000-9999-0000-0000-000000000e03','90000000-9999-0000-0000-000000000000',
   'Hasan Koç','servis','0555 887 66 55',null,'tam-gun',true)
on conflict (id) do nothing;

-- Y4-7 (F1) / Y5-3b (F6) — Papatya'nın öğretmen ataması Demo Öğretmen'in personel
-- kaydına (e01) bağlıdır; personel satırı ancak burada var olduğu için atama bu
-- noktada eklenir.
insert into class_teachers (organization_id, class_id, staff_member_id)
select '90000000-9999-0000-0000-000000000000','90000000-9999-0000-0000-000000000101','90000000-9999-0000-0000-000000000e01'
where not exists (select 1 from class_teachers where class_id='90000000-9999-0000-0000-000000000101');

-- ════════════════════════════════════════════════════════════════════
-- Dalga 4 (operasyon) Görev 4 — servis şoförüne (e03, hesapsız; user_id
-- kolonu Y5-3b'de kalktı) demo owner (Demo Müdür) adına açılmış 1 pending izin talebi
-- (deterministik, GEÇMİŞ tarihli — G15'in E2E "bugünü kapsayan" senaryosu
-- KENDİ talebini üretecek, brief AYNEN "seed'inki geçmiş-tarihli olabilir").
-- ════════════════════════════════════════════════════════════════════
insert into staff_leaves (id, organization_id, staff_id, type, start_date, end_date, note, status, requested_by) values
  ('90000000-9999-0000-0000-000000000f01','90000000-9999-0000-0000-000000000000',
   '90000000-9999-0000-0000-000000000e03','yillik','2026-07-20','2026-07-24',
   'Yıllık izin talebi.','pending','90000000-0000-0000-0000-000000000001')
on conflict (id) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- Dalga 4 (operasyon) Görev 6 — 1 servis güzergahı (deterministik id;
-- ServiceSection.tsx (eski uygulama, silindi) şoför-telefon otomatiği emsali: phone şoförün
-- telefonuyla AYNI) + Elif'in bu güzergaha atanması (devir notu AYNEN:
-- "G8 veli kartı ve G15 e2e bunu kullanacak"). G34 Görev D3 (F16) — eski
-- `driver_staff_id` köprüsü SÖKÜLDÜ; şoför köprüsü BURADA henüz KURULMAZ
-- (`drivers` satırı aşağıdaki "G21 Faz 5-B" bloğunda migration'lardan SONRA
-- oluşur) — `driver_id` o blok sonundaki UPDATE'le bağlanır.
-- ════════════════════════════════════════════════════════════════════
insert into service_routes (id, organization_id, name, plate, phone, capacity, active) values
  ('90000000-9999-0000-0000-000000000b01','90000000-9999-0000-0000-000000000000',
   'Sabah Hattı 1','34 ABC 123','0555 887 66 55',12,true)
on conflict (id) do nothing;

with elif as (
  select id from children
  where organization_id = '90000000-9999-0000-0000-000000000000' and first_name = 'Elif'
  limit 1
)
update children set service_route_id = '90000000-9999-0000-0000-000000000b01'::uuid
from elif
where children.id = elif.id;

-- ════════════════════════════════════════════════════════════════════
-- G21 Faz 5-B — demo şoför: seed'in servis personeli e03 (Hasan Koç) için
-- `drivers` köprüsü. Migration'lar seed'den ÖNCE koştuğu için Faz 1
-- backfill'i (20260813110000_g21_sofor_backfill.sql) bu satırı ÜRETEMEZ —
-- backfill yalnız migration ANINDA var olan `service_routes.driver_staff_id`
-- köprülerini taşır, seed'in kendisi migration'lardan SONRA çalışır. Bu
-- yüzden yerel demo verisinde Şoförler sekmesi boş kalmasın diye şoför
-- satırı burada AYRICA kurulur. Lokasyon sabit bir uuid ile YAZILMAZ (§Kod
-- kuralı: okul id'si/sabiti kodda yazılmaz emsali burada da geçerli) —
-- org'un TEK aktif kampüsü alt sorguyla çözülür (limit 1, çok-kampüslü bir
-- gelecekte seed genişlerse en eski kampüse düşer).
insert into drivers (id, organization_id, location_id, staff_id, name, phone, status)
select '90000000-9999-0000-0000-000000000d01', l.organization_id, l.id,
       '90000000-9999-0000-0000-000000000e03', 'Hasan Koç', '0555 887 66 55', 'active'
from locations l
where l.organization_id = '90000000-9999-0000-0000-000000000000' and l.is_active
order by l.created_at, l.id
limit 1
on conflict (id) do nothing;

-- Rota b01'in `drivers` köprüsü (driver_id) demo şoförüne bağlanır — G34
-- Görev D3 (F16) sonrası TEK köprü budur (eski `driver_staff_id` kolonu
-- SİLİNDİ). `driver_id is null` koşulu — seed ikinci kez çalıştırılırsa
-- (idempotent) elle değiştirilmiş bir değeri EZMEZ.
update service_routes set driver_id = '90000000-9999-0000-0000-000000000d01'
 where id = '90000000-9999-0000-0000-000000000b01' and driver_id is null;

-- ════════════════════════════════════════════════════════════════════
-- Dalga 4 (operasyon) Görev 9 — 3 farklı-kategori gider (deterministik,
-- brief AYNEN: "bu ay + geçen ay dağılımlı — G10 grafiğini ve G15 e2e'sini
-- besler"). Tarihler `current_date`'e GÖRELİ kurulur (a01-f03 serisinin
-- SABİT geçmiş tarihlerinden BİLİNÇLİ FARKLI) — bu seed HANGİ tarihte
-- çalıştırılırsa çalıştırılsın G10'un aylık grafiği HER ZAMAN "bu ay" ve
-- "geçen ay" için en az bir veri noktası bulur (id'ler kullanılmış a-f
-- harflerinden AYRIŞTIRMAK için 4. grup '0001' — UUID hex kuralına uyar).
-- G99 (Gelir-Gider muhasebe): demo okulun kalem kataloğu (finance_items) okul eklenirken
-- org tetikleyicisiyle kurulur; aşağıdaki satırlar kalemlerini (organization_id, kalem)
-- bileşik FK'siyle bağlar ve kategori her satırda kalemin grubuyla AYNI kalır. Belge
-- türü/no, ödeme yöntemi ve karşı taraf demo verisidir.
-- Bu ayın iki gider satırı bugünü AŞMAZ: varsayılan Son 12 ay ile Bu ay ve Son 3 ay dönemleri
-- bugünde biter; ayın ilk günlerinde "ay başı + N gün" bugünden ileri tarihli kalır ve bu
-- dönemlerde görünmezdi. least() ile bugüne kıstırılan tarih yine bu ay içinde kalır
-- (en erken ayın 1'i); satırın düştüğü ay değişmez. Geçen ay satırı olduğu gibi kalır.
insert into expenses (id, organization_id, description, amount, category, expense_date, kalem, document_type, document_no, payment_method, counterparty) values
  ('90000000-9999-0000-0001-000000000001','90000000-9999-0000-0000-000000000000',
   'Haftalık mutfak ve gıda alışverişi','3200.00','mutfak-gida',
   least(current_date, (date_trunc('month', current_date) + interval '4 days')::date),
   'gida-alimi','fatura','DEMO-G-001','transfer','Demo Market'),
  ('90000000-9999-0000-0001-000000000002','90000000-9999-0000-0000-000000000000',
   'Elektrik ve su faturası','5400.00','fatura-kira',
   least(current_date, (date_trunc('month', current_date) + interval '17 days')::date),
   'elektrik','fatura','DEMO-G-002','transfer','Demo Enerji'),
  ('90000000-9999-0000-0001-000000000003','90000000-9999-0000-0000-000000000000',
   'Eğitim materyalleri ve kırtasiye alımı','1800.00','kirtasiye-egitim',
   (date_trunc('month', current_date) - interval '1 month' + interval '10 days')::date,
   'kirtasiye','fatura','DEMO-G-003','card','Demo Kırtasiye')
on conflict (id) do nothing;

-- G99: iki demo gelir (bu ay + geçen ay) — Gelir-Gider ekranının gelir defterini, dönem
-- seçicisini ve Excel defterini besler. Gelirler save_income RPC'si yerine doğrudan insert
-- edilir (RPC oturum ister); location_id VERİLMEZ, set_location_default tetikleyicisi
-- okulun tek aktif kampüsünü yazar. Tarihler current_date'e göre kurulur (gider serisiyle
-- AYNI gerekçe). id'lerin 4. grubu '0002' (gider serisi '0001'; UUID hex kuralına uyar).
-- Bu ayın gelir satırı da gider serisi gibi bugünü AŞMAZ (yukarıdaki nota bakın).
insert into incomes (id, organization_id, description, amount, category, income_date, kalem, document_type, document_no, payment_method, counterparty) values
  ('90000000-9999-0000-0002-000000000001','90000000-9999-0000-0000-000000000000',
   'Veli derneği nakdi bağışı','2500.00','bagis',
   least(current_date, (date_trunc('month', current_date) + interval '5 days')::date),
   'nakdi-bagis','makbuz','DEMO-B-001','cash','Demo Veli Derneği'),
  ('90000000-9999-0000-0002-000000000002','90000000-9999-0000-0000-000000000000',
   'Bahar kermesi geliri','4200.00','kermes-oab',
   (date_trunc('month', current_date) - interval '1 month' + interval '11 days')::date,
   'kermes-geliri','makbuz','DEMO-K-001','cash','Demo Kermes')
on conflict (id) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- G33 P-5 (K6) — demo org'un hukuki metinleri G31 v2.0 paketinden gelir.
-- ÖNCEDEN burada legal/aydinlatma.md + legal/acik-riza.md TASLAKLARI
-- (surum='v0-taslak') GÖMÜLÜ duruyordu. O iki dosya repoda ARTIK YOK
-- (legal/ = incident.md + kvkk-basvuru.md) ve yorumun andığı
-- ACTIVE_TEXT_VERSION sabiti G26'da kaldırıldı — atıfların üçü de ölüydü.
-- G96 Koşu E (2026-09-28) — bu çağrı upgrade_legal_texts_v3'ten
-- upgrade_legal_texts_v4'e TAŞINDI (20260928100000_g96_hukuki_metin_v4.sql):
-- kvkk_aydinlatma DOĞRUDAN 'v4.0-2026-09' alır (Yardım Merkezi + Gemma
-- geçişi artık metinde), health_data 'v3.0-2026-09'de KALIR (metni
-- değişmedi), photo E14 gereği 'v2.0-2026-08'de KALIR (metni değişmedi, o
-- fonksiyondaki AYRI dal — aktif sürüm NULL iken çalışır).
-- İDEMPOTENT: guard hem "aktif sürüm NULL ya da v1.0/v2.0/v3.0-2026-09" hem
-- de "bu (org,tip) için v4.0 satırı henüz yok" koşulunu arar; tekrar
-- `db reset` güvenle koşar.
-- ⚠ Migration'ın Bölüm 2 geri-dolumu bu org'a ULAŞMAZ: migration'lar
-- seed'den ÖNCE koşar, demo org o anda henüz YOKTUR — çağrı bu yüzden
-- BURADA, elle yapılır.
-- ⚠ Yukarıdaki consents satırları bu çağrıdan ÖNCE
-- koşar; text_version orada SABİT yazılıdır (alt sorgu kullanılamaz,
-- legal_texts o anda boştur) — photo 'v2.0-2026-08', health_data
-- 'v3.0-2026-09', kvkk_aydinlatma 'v4.0-2026-09'. Üçü elle hizalı tutulur.
-- ════════════════════════════════════════════════════════════════════
select public.upgrade_legal_texts_v4(
  '90000000-9999-0000-0000-000000000000'::uuid,  -- Demo Anaokulu (organizations satırı, dosya başı)
  '90000000-0000-0000-0000-000000000001'::uuid   -- demo-mudur / owner (organization_members satırı, dosya başı)
);

-- ════════════════════════════════════════════════════════════════════
-- G46 Dalga A Görev A2 (E16) — kayıt belgeleri için demo zenginleştirme.
-- Aylık aidat planı + Elif'in üç faturasının plana bağlanması (sözleşme ödeme planı),
-- Demo Veli adres/meslek/test TCKN (10000000146 — algoritmik geçerli TEST değeri), Elif'e
-- ikinci veli (baba), sözleşme ek maddeleri (contract_terms) tek sürüm.
-- ════════════════════════════════════════════════════════════════════
insert into fee_plans (id, organization_id, name, amount, currency, period, academic_year, is_active) values
  ('90000000-9999-0000-0000-000000000501','90000000-9999-0000-0000-000000000000',
   'Aylık Aidat 2026-2027', 5000.00, 'TRY', 'monthly', '2026-2027', true)
on conflict (id) do nothing;

update invoices set fee_plan_id = '90000000-9999-0000-0000-000000000501'
where id in ('90000000-9999-0000-0000-000000000301',
             '90000000-9999-0000-0000-000000000302',
             '90000000-9999-0000-0000-000000000303')
  and fee_plan_id is null;

update guardians
   set address = coalesce(address, 'Çiçek Sk. No: 12 D: 4 Kadıköy / İstanbul'),
       occupation = coalesce(occupation, 'Öğretmen'),
       national_id = coalesce(national_id, '10000000146')
 where id = '90000000-9999-0000-0000-000000000201';

insert into guardians (id, organization_id, full_name, phone, email, occupation, address) values
  ('90000000-9999-0000-0000-000000000202','90000000-9999-0000-0000-000000000000',
   'Murat Demir','0555 345 67 89','murat.demir@ornek.local','Mühendis',
   'Çiçek Sk. No: 12 D: 4 Kadıköy / İstanbul')
on conflict (id) do nothing;

with elif as (
  select id from children
  where organization_id = '90000000-9999-0000-0000-000000000000' and first_name = 'Elif'
  limit 1
)
insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_emergency_contact, emergency_priority)
select '90000000-9999-0000-0000-000000000000', elif.id, '90000000-9999-0000-0000-000000000202',
       'baba', false, true, 1
from elif
where not exists (select 1 from child_guardians
                  where child_id = elif.id and guardian_id = '90000000-9999-0000-0000-000000000202');

insert into contract_terms (id, organization_id, surum, icerik, created_by) values
  ('90000000-9999-0000-0000-000000000601','90000000-9999-0000-0000-000000000000','2026-2027 v1',
   E'Okul, eğitim yılı içinde iki kez veli bilgilendirme toplantısı düzenler.\nVeli, iletişim bilgilerindeki değişikliği bir hafta içinde okula bildirir.',
   '90000000-0000-0000-0000-000000000001')
on conflict (id) do nothing;

-- ════════════════════════════════════════════════════════════════════
-- Y5-6 "Hazırlayan" alanı (kart docs/superpowers/plans/y5-kartlar/y5-6-hazirlayan-alani.md, F9): demo
-- veride ad alanlarının dolu ve boş durumu birlikte görünsün. Okul müdürü dolu; ilaç kayıtlarından
-- yalnız biri "ilacı veren" adını taşır, öbürü boş kalır; tahsilat boş kalır (dokunulmaz).
-- Satır eklenmez, silinmez.
-- ════════════════════════════════════════════════════════════════════
update organizations
   set principal_name = 'Demo Müdür'
 where id = '90000000-9999-0000-0000-000000000000';

update medication_logs
   set given_by_name = 'Demo Öğretmen'
 where id = '90000000-9999-0000-0000-000000000801';

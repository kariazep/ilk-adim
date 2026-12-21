begin;
create extension if not exists pgtap with schema extensions;
select plan(180); -- Y3-4a: 186→184 — iki mfa_aal2_kapisi varlık iddiası (#44, #45) düştü: politika katmanı söküldü · Y5-4b: 184→180 — rol dışı üyelik süpürmesi: öğretmen üyeliği, (43), (126), (132), (157) silindi; sigorta#0 (1) beklenen değeri 4→3

-- G26 Bölüm 5 Görev 1 — saklama şemasının VERİ ZEMİNİ: `retention_policies`
-- (org+kategori başına saklama süresi) + `purge_queue` (imha sırasında
-- toplanacak storage yollarının kuyruğu). Kaynak: G26 Bölüm 5 Görev 1 görev
-- kartı (Opus) §3.3. İskelet: 70_g26_riza_sema.sql başlık yorumu (başlık/K4/iki-org
-- fikstürü/plan(N) biçimi), 68_g26_erisim_grant.sql Bölüm C–D (grant/ACL
-- assert biçimi), 70_g26_riza_sema.sql Bölüm B (CHECK negatif/pozitif +
-- satır-sayısı sigorta kalıbı).
--
-- ⚠ K4 (sahte-yeşil) kuralı — BAĞLAYICI: her NEGATİF assert'in AYNI dosyada
-- eşleşen POZİTİFİ var; fikstür kurulduktan HEMEN SONRA ve her senaryo
-- grubundan sonra org-scoped satır-sayısı sigorta assert'i VAR.
--
-- ⚠ Bu dosya Görev 2 ve 3 tarafından GENİŞLETİLECEK (aynı dosyaya assert
-- eklenecek) — fikstür TEK blokta, bölüm başlıkları numaralı (A. Yapı,
-- B. RLS izolasyon, C. ACL/grant); sonraki görevler D./E. ekleyebilir.
--
-- Fikstür: org A72 (owner + admin, ikisi de `status='active'`; Y5-4b: teacher kalktı) + org
-- B72 (owner, çapraz-kiracı hedefi). `retention_policies` satırları BİLEREK
-- fikstür bloğunda AÇILMAZ — CHECK negatif/pozitif senaryo grubunun
-- KENDİSİ org A72'nin kalıcı satırını doğurur (aşağıdaki B bölümü); bu
-- yüzden Sigorta #0 `organization_members` satır sayısını doğrular (fikstür
-- kurulumunun kendisinin başarılı olduğunun kanıtı).
--
-- UUID öneki (dosya no 72): kullanıcılar aaaaaa72…/bbbbbb72…/
-- dddddd72…; org A72 72101010-…-101011 (owner+admin), org B72
-- …101012 (owner, çapraz-kiracı).

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa72-0000-0000-0000-000000000001','authenticated','authenticated','owner-a72@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb72-0000-0000-0000-000000000001','authenticated','authenticated','admin-a72@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd72-0000-0000-0000-000000000001','authenticated','authenticated','owner-b72@test.local', now());

insert into organizations (id, name, slug) values
  ('72101010-1010-1010-1010-101010101011','Okul A72','okul-a72-test'),
  ('72101010-1010-1010-1010-101010101012','Okul B72','okul-b72-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('72101010-1010-1010-1010-101010101011','aaaaaa72-0000-0000-0000-000000000001','owner','active'),
  ('72101010-1010-1010-1010-101010101011','bbbbbb72-0000-0000-0000-000000000001','admin','active'),
  ('72101010-1010-1010-1010-101010101012','dddddd72-0000-0000-0000-000000000001','owner','active');

-- ════════════════════════════════════════════════════════════════════
-- Sigorta #0 — fikstür kurulduktan HEMEN SONRA (K4 gereği). retention_
-- policies BİLEREK henüz boş (yukarıdaki başlık notu) — bu yüzden fikstürün
-- kendisi organization_members satır sayısıyla doğrulanır.
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from organization_members
     where organization_id in ('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010101012')$$,
  array[3], 'sigorta#0: fikstur sonrasi organization_members satir sayisi 3 (Y5-4b: 4->3, teacher uyeligi kalkti)'); -- 1

-- ════════════════════════════════════════════════════════════════════
-- A. Yapı.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','retention_policies','retention_policies tablosu var'); -- 2
select has_table('public','purge_queue','purge_queue tablosu var'); -- 3

select has_column('public','retention_policies','organization_id','retention_policies.organization_id kolonu var'); -- 4
select has_column('public','retention_policies','data_category','retention_policies.data_category kolonu var'); -- 5
select has_column('public','retention_policies','retention_months','retention_policies.retention_months kolonu var'); -- 6
select has_column('public','retention_policies','updated_by','retention_policies.updated_by kolonu var'); -- 7
select has_column('public','retention_policies','updated_at','retention_policies.updated_at kolonu var'); -- 8

select col_type_is('public','retention_policies','data_category','text','retention_policies.data_category tipi text'); -- 9
select col_type_is('public','retention_policies','retention_months','integer','retention_policies.retention_months tipi integer'); -- 10
select col_type_is('public','retention_policies','updated_at','timestamp with time zone','retention_policies.updated_at tipi timestamptz'); -- 11

-- FAIL-SAFE KANITI (bağlayıcı, atlanamaz) — retention_months NULLABLE
-- + DEFAULT YOK: `retention_months is null` VEYA politika satırının hiç
-- olmaması = imha KAPALI, bu DB-seviyesi kanıtıdır.
select col_is_null('public','retention_policies','retention_months','FAIL-SAFE KANITI (1/2): retention_policies.retention_months NULLABLE'); -- 12
select is(
  (select a.atthasdef from pg_attribute a
     join pg_class c on c.oid = a.attrelid
     join pg_namespace n on n.oid = c.relnamespace
    where n.nspname='public' and c.relname='retention_policies' and a.attname='retention_months'),
  false,
  'FAIL-SAFE KANITI (2/2): retention_policies.retention_months DEFAULT YOK (atthasdef=false)'); -- 13

select hasnt_column('public','retention_policies','deleted_at','Yapi (bilincli karar): retention_policies.deleted_at kolonu YOK (politika tablosu, domain verisi degil)'); -- 14

-- Görev 1 incelemesi Minor bulgusu (Görev 2'de düzeltildi): tam-string
-- eşitliği yerine deponun idiomatik kalıbı (62_uyari_sema.sql'deki 'TAM
-- unique - PARTIAL DEGIL' iddiası, 59_class_memberships.sql'deki 'ended_on >=
-- started_on CHECK' iddiası ve 60_bulletins_sema.sql'deki 'status CHECK'
-- iddiasının ilike deseninin pgTAP dizi-PK karşılığı) — col_is_pk assert
-- sayısını DEĞİŞTİRMEZ.
select col_is_pk('public','retention_policies', array['organization_id','data_category'],
  'Yapi: retention_policies PK (organization_id, data_category)'); -- 15

select has_column('public','purge_queue','id','purge_queue.id kolonu var'); -- 16
select has_column('public','purge_queue','organization_id','purge_queue.organization_id kolonu var'); -- 17
select has_column('public','purge_queue','bucket','purge_queue.bucket kolonu var'); -- 18
select has_column('public','purge_queue','object_path','purge_queue.object_path kolonu var'); -- 19
select has_column('public','purge_queue','enqueued_at','purge_queue.enqueued_at kolonu var'); -- 20
select has_column('public','purge_queue','processed_at','purge_queue.processed_at kolonu var'); -- 21

select col_is_pk('public','purge_queue','id','purge_queue.id PK'); -- 22
select col_not_null('public','purge_queue','bucket','NOT NULL: purge_queue.bucket'); -- 23
select col_not_null('public','purge_queue','object_path','NOT NULL: purge_queue.object_path'); -- 24
select col_is_null('public','purge_queue','processed_at','NULLABLE: purge_queue.processed_at (islenmemis kayit NULL kalir)'); -- 25

select ok(
  exists(select 1 from pg_indexes where schemaname='public' and tablename='purge_queue'
          and indexdef ilike '%processed_at IS NULL%'),
  'Yapi: purge_queue (organization_id) where processed_at is null kismi indeksi var'); -- 26

-- CHECK negatif/pozitif — data_category kapalı liste (assert #4 — brief).
-- Bu grup AYNI ZAMANDA org A72'nin KALICI retention_policies satırını
-- doğurur (yukarıdaki başlık notu).
select throws_ok(
  $$insert into retention_policies (organization_id, data_category) values
    ('72101010-1010-1010-1010-101010101011','iletisim')$$,
  '23514', 'new row for relation "retention_policies" violates check constraint "retention_policies_data_category_check"',
  'CHECK (negatif): data_category "iletisim" liste disi -> retention_policies_data_category_check ihlali'); -- 27
select lives_ok(
  $$insert into retention_policies (organization_id, data_category, retention_months) values
    ('72101010-1010-1010-1010-101010101011','ayrilan_cocuk', null)$$,
  'CHECK (K4 pozitif esi): data_category "ayrilan_cocuk" gecerli -> lives_ok (org A72 kalici satiri)'); -- 28
-- Yeni org için OTOMATİK retention_policies satırı AÇILMAZ: organizations
-- üzerindeki ön kayıt saklama tetikleyicisi silindi (Y3-3, 2026-11-14). Org
-- A72'nin ilk ve tek satırı yukarıdaki lives_ok'un açtığı ayrilan_cocuk
-- satırıdır; aşağıdaki A1/A2/A3/izolasyon/final sigortalarının beklenen
-- sayıları bu yüzden 1 (A72) ve 2 (A72 + B72)'dir.
select is(
  (select count(*)::int from retention_policies where organization_id='72101010-1010-1010-1010-101010101011'),
  1, 'sigorta (A1): data_category grubu sonrasi org A72 satir sayisi 1 (ayrilan_cocuk)'); -- 29

-- CHECK negatif/pozitif — retention_months sınırları (assert #5 — brief).
-- PK (organization_id, data_category) tekil oldugundan sinir testleri
-- UPDATE ile yapilir (ikinci bir INSERT PK ihlali dogururdu).
select throws_ok(
  $$update retention_policies set retention_months = 0
     where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk'$$,
  '23514', 'new row for relation "retention_policies" violates check constraint "retention_policies_retention_months_check"',
  'CHECK (negatif): retention_months=0 -> retention_policies_retention_months_check ihlali'); -- 30
select lives_ok(
  $$update retention_policies set retention_months = 1
     where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk'$$,
  'CHECK (K4 pozitif esi): retention_months=1 (alt sinir) gecerli -> lives_ok'); -- 31
select throws_ok(
  $$update retention_policies set retention_months = 121
     where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk'$$,
  '23514', 'new row for relation "retention_policies" violates check constraint "retention_policies_retention_months_check"',
  'CHECK (negatif): retention_months=121 -> retention_policies_retention_months_check ihlali'); -- 32
select lives_ok(
  $$update retention_policies set retention_months = 120
     where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk'$$,
  'CHECK (K4 pozitif esi): retention_months=120 (ust sinir) gecerli -> lives_ok'); -- 33

-- Fail-safe hijyeni: sinir testleri bittikten sonra satir NULL'a
-- SIFIRLANIR — bu gorevde hicbir yere sure DEGERI YAZILMAZ kuralinin
-- pgTAP fikstüründeki karsiligi (asagidaki B/C bolumlerinin okudugu
-- kalici satir NULL tasir).
update retention_policies set retention_months = null
 where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk';
select is(
  (select retention_months from retention_policies
    where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk'),
  null::int,
  'fail-safe hijyeni: sinir testleri sonrasi retention_months NULL a sifirlandi (bu gorevde sure degeri kalici YAZILMAZ)'); -- 34
select is(
  (select count(*)::int from retention_policies where organization_id='72101010-1010-1010-1010-101010101011'),
  1, 'sigorta (A2): retention_months sinir grubu sonrasi org A72 hala 1 satir (yalniz UPDATE, yeni satir dogmadi)'); -- 35

-- org B72 satırı — RLS çapraz-kiracı senaryosunun hedefi.
select lives_ok(
  $$insert into retention_policies (organization_id, data_category, retention_months) values
    ('72101010-1010-1010-1010-101010101012','ayrilan_cocuk', null)$$,
  'org B72 icin retention_policies satiri acilir (RLS capraz-kiracı hedefi)'); -- 36
select is(
  (select count(*)::int from retention_policies
    where organization_id in ('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010101012')),
  2, 'sigorta (A3): org B72 satiri sonrasi toplam retention_policies satir sayisi 2 (1 A72 + 1 B72)'); -- 37

-- ════════════════════════════════════════════════════════════════════
-- B. RLS izolasyon. Veri bu noktadan sonra SABİT: org A72=1, org B72=1.
-- ════════════════════════════════════════════════════════════════════
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='retention_policies'),
  true, 'retention_policies RLS acik'); -- 38
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='purge_queue'),
  true, 'purge_queue RLS acik'); -- 39

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from retention_policies where organization_id='72101010-1010-1010-1010-101010101011'),
  1, 'izolasyon (K4 pozitif): owner A72 kendi org unun retention_policies satirlarini (1) GORUR'); -- 40
select is(
  (select count(*)::int from retention_policies where organization_id='72101010-1010-1010-1010-101010101012'),
  0, 'izolasyon (negatif): owner A72 org B72 ninkini GOREMEZ'); -- 41

select set_config('request.jwt.claims','{"sub":"bbbbbb72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from retention_policies),
  1, 'admin A72 GORUR (org.privacy owner+admin - G55)'); -- 42

-- Y5-4b: (43) teacher izolasyon iddiası silindi.
reset role;

-- (44), (45) iki mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numaralar boş kalır.

-- ════════════════════════════════════════════════════════════════════
-- C. ACL / grant (authenticated/anon/service_role rolünde, postgres
--    katalog sorgularıyla). Kalıp: 70_g26_riza_sema.sql Bölüm C,
--    68_g26_erisim_grant.sql Bölüm C–D.
-- ════════════════════════════════════════════════════════════════════
set local role anon;
select throws_ok(
  $$select count(*) from retention_policies$$,
  '42501', 'permission denied for table retention_policies',
  'anon rolu retention_policies e SELECT dahi DENEYEMEZ (grant yok - RLS e varmadan reddedilir)'); -- 46
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into retention_policies (organization_id, data_category, retention_months) values
    ('72101010-1010-1010-1010-101010101011','ayrilan_cocuk', 12)$$,
  '42501', 'permission denied for table retention_policies',
  'yazma kilidi: owner bile clienttan retention_policies e INSERT edemez (yalniz select grant i var - DEFINER RPC isi)'); -- 47
select lives_ok(
  $$select count(*) from retention_policies where organization_id='72101010-1010-1010-1010-101010101011'$$,
  'ACL (K4 pozitif esi): authenticated owner retention_policies i SELECT edebilir (INSERT reddiyle AYNI oturumda)'); -- 48
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select count(*) from purge_queue$$,
  '42501', 'permission denied for table purge_queue',
  'authenticated purge_queue a SELECT dahi DENEYEMEZ (hicbir grant yok - ekrana yalniz sayi DEFINER RPC ile gider)'); -- 49
reset role;

select is(has_table_privilege('service_role','public.purge_queue','SELECT'), true,
  'ACL (K4 pozitif esi, brief madde 12): service_role purge_queue u SELECT edebilir'); -- 50

select is(has_table_privilege('anon','public.retention_policies','SELECT'), false,
  'ACL: anon retention_policies e SELECT dahi yapamaz'); -- 51
select is(has_table_privilege('authenticated','public.retention_policies','SELECT'), true,
  'ACL (K4 pozitif esi): authenticated retention_policies e SELECT yapabilir'); -- 52
select is(has_table_privilege('authenticated','public.retention_policies','INSERT'), false,
  'ACL: authenticated retention_policies e INSERT yapamaz'); -- 53
select is(has_table_privilege('authenticated','public.retention_policies','UPDATE'), false,
  'ACL: authenticated retention_policies i UPDATE edemez'); -- 54
select is(has_table_privilege('authenticated','public.retention_policies','DELETE'), false,
  'ACL: authenticated retention_policies tan DELETE edemez'); -- 55
select is(has_table_privilege('authenticated','public.retention_policies','TRUNCATE'), false,
  'ACL: authenticated retention_policies i TRUNCATE edemez (68 numarali kor-tarama bekcisiyle ayni sonuc)'); -- 56
select is(has_table_privilege('service_role','public.retention_policies','TRUNCATE'), true,
  'ACL (K4 pozitif esi): service_role retention_policies i TRUNCATE edebilir (G26 Bolum 1 bilincli durusu)'); -- 57

select is(has_table_privilege('anon','public.purge_queue','SELECT'), false,
  'ACL: anon purge_queue a SELECT dahi yapamaz'); -- 58
select is(has_table_privilege('authenticated','public.purge_queue','SELECT'), false,
  'ACL: authenticated purge_queue a SELECT dahi yapamaz (hicbir grant yok)'); -- 59
select is(has_table_privilege('authenticated','public.purge_queue','INSERT'), false,
  'ACL: authenticated purge_queue a INSERT yapamaz'); -- 60
select is(has_table_privilege('authenticated','public.purge_queue','TRUNCATE'), false,
  'ACL: authenticated purge_queue u TRUNCATE edemez (68 numarali kor-tarama bekcisiyle ayni sonuc)'); -- 61
select is(has_table_privilege('service_role','public.purge_queue','INSERT'), true,
  'ACL (K4 pozitif esi): service_role purge_queue a INSERT yapabilir'); -- 62
select is(has_table_privilege('service_role','public.purge_queue','TRUNCATE'), true,
  'ACL (K4 pozitif esi): service_role purge_queue u TRUNCATE edebilir'); -- 63

select is(
  (select count(*)::int from retention_policies
    where organization_id in ('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010101012')),
  2, 'sigorta (final): tum Bolum B/C sonrasi retention_policies toplam satir sayisi 2 (hicbir client-yazma denemesi basarili olmadi)'); -- 64

-- ════════════════════════════════════════════════════════════════════
-- D. İmha davranışı — `purge_departed_children()` + cron (G26 Bölüm 5
--    Görev 2). Kaynak: görev kartı §3.6 (14 zorunlu assert). Fonksiyon
--    yalnız `service_role`'a grant'lı — bu bölümde HER çağrı `set local
--    role service_role` ALTINDA yapılır (22_consents.sql `anonimize_lottery_applications` iddiaları emsali):
--    `postgres` süperuser'ı GRANT/REVOKE'ları zaten bypass eder, ama
--    `service_role`'a AÇIKÇA geçmek pozitif ACL kanıtını da (madde 13)
--    fiilen çağrı anında sınamış olur.
--
--    DÜZELTME TURU 1 NOTU: migration'ın audit/dönüş-değeri hesaplama
--    mekanizması değişti (artık `v_ids` niyet kümesi değil, `delete`/insert
--    statement'larının kendi `returning` çıktısından türüyor — bkz.
--    migration başlığı). Bu bölümdeki 14 senaryo TEK-ÇAĞRILIK (eşzamanlı
--    değil) olduğundan beklenen assert DEĞERLERİ (dönüş sayıları, diff
--    içerikleri) DEĞİŞMEDİ — mekanizma değişikliği yalnız eşzamanlı-çağrı
--    doğruluğunu düzeltiyor, bu pgTAP'in tek-transaction modeliyle
--    doğrudan sınanamıyor (kaygı olarak rapora yazıldı).
--
--    Fikstür — org A72'ye 4 çocuk (c2/c3/c4/c5), org B72'ye 1 çocuk (c1).
--    UUID önek disiplini KORUNDU: yeni satırlar `72101010-…-1020xx`
--    (sınıf/veli) ve `72101010-…-1040xx` (çocuklar) önekleriyle, dosyanın
--    org A72/B72 önekiyle (`…-101011`/`…-101012`) AYNI ailede.
--
--    c1 (B72, politika satırı YOK)      → hiç silinmez (#2, #14)
--    c2 (A72, retention_months NULL)    → hiç silinmez (#3), sonra hijyenle
--                                          geri alınır (D4/D5'i kirletmesin)
--    c3 (A72, süre dolmamış)            → hiç silinmez (#4)
--    c4 (A72, süre DOLMUŞ, zengin fikstür — class_membership/attendance_
--        alerts/attendance/child_documents/daily_reports/media_items/
--        consents/kvkk_requests) → SİLİNİR (#1 R1, #5, #6 R7, #7, #8, #9)
--    c5 (A72, status='left' AMA deleted_at is null) → hiç silinmez (#10)
-- ════════════════════════════════════════════════════════════════════

-- ─── G0: sınıf + veli fikstürü, B72'nin politika satırını SİL (#2/#14
--     için "politika satırı YOK" durumu — Bölüm A'daki NULL satırdan
--     FARKLI: burada satırın KENDİSİ yok), c1 + c2 fikstürü. ─────────────
insert into classes (id, organization_id, name, academic_year, location_id)
select '72101010-1010-1010-1010-101010102001','72101010-1010-1010-1010-101010101011','D Sinifi 72','2026-2027', id
  from locations where organization_id='72101010-1010-1010-1010-101010101011' limit 1;

insert into guardians (id, organization_id, full_name, phone) values
  ('72101010-1010-1010-1010-101010103001','72101010-1010-1010-1010-101010101011','Veli 72','+905000000072');

delete from retention_policies where organization_id='72101010-1010-1010-1010-101010101012';

insert into children (id, organization_id, first_name, last_name, birth_date, deleted_at) values
  ('72101010-1010-1010-1010-101010104001','72101010-1010-1010-1010-101010101012','C1','PolitikasizB72','2020-01-01', now() - interval '5 years');
insert into children (id, organization_id, first_name, last_name, birth_date, deleted_at) values
  ('72101010-1010-1010-1010-101010104002','72101010-1010-1010-1010-101010101011','C2','SuresizAyA72','2020-01-01', now() - interval '5 years');

select is(
  (select count(*)::int from children
    where organization_id in ('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010101012')),
  2, 'sigorta (D0): G0 fikstur sonrasi children satir sayisi 2 (c1+c2)'); -- 65

-- ─── G1: çağrı #1 — HER İKİ fail-safe dalı AYNI koşuda (politika satırı
--     yok + retention_months null). Beklenen: 0 silinir, her ikisi durur. ─
set local role service_role;
select is(public.purge_departed_children(), 0,
  'call#1: politika-satiri-yok (B72) + retention_months-null (A72) -> 0 silinir'); -- 66
reset role;

select is(
  (select count(*)::int from children where id='72101010-1010-1010-1010-101010104001'),
  1, 'assert#2 kaniti: c1 (B72, politika satiri YOK) call#1 sonrasi DURUYOR'); -- 67
select is(
  (select count(*)::int from children where id='72101010-1010-1010-1010-101010104002'),
  1, 'assert#3 kaniti: c2 (A72, retention_months IS NULL) call#1 sonrasi DURUYOR'); -- 68
select is(
  (select count(*)::int from children
    where organization_id in ('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010101012')),
  2, 'sigorta (D1): call#1 sonrasi children satir sayisi hala 2 (hicbiri silinmedi)'); -- 69

-- ─── Hijyen: c2'yi call#1 kanitindan sonra geri al (D4/D5 senaryolarini
--     kirletmesin) + A72'ye gercek bir sure (6 ay) ata. ──────────────────
update children set deleted_at = null where id='72101010-1010-1010-1010-101010104002';
select is(
  (select deleted_at is null from children where id='72101010-1010-1010-1010-101010104002'),
  true, 'fixture hijyeni: c2.deleted_at NULL a geri alindi (bundan sonraki cagrilari etkilemez)'); -- 70

update retention_policies set retention_months = 6
 where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk';
select is(
  (select retention_months from retention_policies
    where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk'),
  6, 'fixture: A72 retention_months=6 ayarlandi (D4/D5 senaryolari icin)'); -- 71

-- ─── G2: c3 (süre henüz DOLMAMIŞ — 30 gün önce silindi, esik 6 ay) +
--     çağrı #2. Beklenen: 0 silinir, c3 durur. ───────────────────────────
insert into children (id, organization_id, first_name, last_name, birth_date, deleted_at) values
  ('72101010-1010-1010-1010-101010104003','72101010-1010-1010-1010-101010101011','C3','SuresiDolmamis','2020-01-01', now() - interval '30 days');

set local role service_role;
select is(public.purge_departed_children(), 0,
  'call#2: c3 sure DOLMAMIS (30 gun < 6 ay esigi) -> 0 silinir'); -- 72
reset role;

select is(
  (select count(*)::int from children where id='72101010-1010-1010-1010-101010104003'),
  1, 'assert#4 kaniti: c3 (sure dolmamis) call#2 sonrasi DURUYOR'); -- 73
select is(
  (select count(*)::int from children
    where organization_id in ('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010101012')),
  3, 'sigorta (D2): call#2 sonrasi children satir sayisi 3 (c1+c2+c3)'); -- 74

-- ─── G3: c4 (süre DOLMUŞ — 2 yıl önce, eşik 6 ay) — zengin fikstür.
--     Önce class_id İLE deleted_at OLMADAN eklenir (sync_class_membership_
--     trg INSERT dalı yalnız deleted_at is null iken üyelik açar), SONRA
--     ayrı bir UPDATE ile deleted_at doldurulur (üyelik ended_on ile
--     KAPANIR ama satır SİLİNMEZ — R1'in "before" durumu budur). ─────────
insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status, photo_url) values
  ('72101010-1010-1010-1010-101010104004','72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010102001',
   'GizliAdC4','GizliSoyadC4','2019-06-15','left','org72/child-c4/foto.jpg');

update children set deleted_at = now() - interval '2 years'
 where id='72101010-1010-1010-1010-101010104004';

insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal, durum, belge_path)
  select '72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010104004', id,
         '2025-2026','2025-11-01', 5, 'sms', 'bekliyor', 'org72/child-c4/uyari-belgesi.pdf'
    from attendance_alert_rules
   where organization_id='72101010-1010-1010-1010-101010101011' and bildirim_tipi='resmi_yazi' limit 1;

insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010104004','72101010-1010-1010-1010-101010102001',
   '2025-10-15','absent','aaaaaa72-0000-0000-0000-000000000001');

insert into child_documents (organization_id, child_id, doc_type, durum, file_path) values
  ('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010104004','asi-karti', 'teslim_edildi', 'org72/child-c4/asi-karti.pdf');

insert into daily_reports (organization_id, child_id, date, created_by, photo_urls) values
  ('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010104004','2025-10-15',
   'aaaaaa72-0000-0000-0000-000000000001', array['org72/child-c4/report1.jpg','org72/child-c4/report2.jpg']);

insert into media_items (organization_id, class_id, uploaded_by, title, target_child_id, storage_path, content_type) values
  ('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010102001','aaaaaa72-0000-0000-0000-000000000001',
   'C4 medyasi','72101010-1010-1010-1010-101010104004','org72/child-c4/media1.jpg','image');

insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted, channel) values
  ('72101010-1010-1010-1010-101010101011','child','72101010-1010-1010-1010-101010104004','photo','v1.0-test72', true, 'panel');

insert into kvkk_requests (organization_id, guardian_id, child_id, request_type) values
  ('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010103001','72101010-1010-1010-1010-101010104004','silme');

select is(
  (select count(*)::int from class_memberships where child_id='72101010-1010-1010-1010-101010104004'),
  1, 'R1 ONCESI: c4 icin class_memberships satiri var (ended_on dolu ama satir SILINMEDI)'); -- 75
select is(
  (select count(*)::int from attendance_alerts where child_id='72101010-1010-1010-1010-101010104004'),
  1, 'R1 ONCESI: c4 icin attendance_alerts satiri var'); -- 76

-- ─── Çağrı #3 — c4 hedeftedir (yalnız c4; c3 hâlâ süresi dolmamış, c1/c2
--     hâlâ fail-safe/hijyen nedeniyle dışarıda). Beklenen: 1 silinir. ────
set local role service_role;
select is(public.purge_departed_children(), 1,
  'call#3: sure DOLMUS c4 silinir -> donus degeri 1'); -- 77
reset role;

-- R1 (normatif kanıt — §3.4): bileşik NO ACTION FK'li İKİ tablo da
-- hatasız gitti.
select is(
  (select count(*)::int from class_memberships where child_id='72101010-1010-1010-1010-101010104004'),
  0, 'R1: class_memberships satiri gitti (bilesik NO ACTION FK imhayi BLOKLAMADI)'); -- 78
select is(
  (select count(*)::int from attendance_alerts where child_id='72101010-1010-1010-1010-101010104004'),
  0, 'R1: attendance_alerts satiri gitti (bilesik NO ACTION FK imhayi BLOKLAMADI)'); -- 79

-- assert#5: çocuk silindi + en az iki cascade tablosu (attendance,
-- child_documents) boşaldı.
select is(
  (select count(*)::int from children where id='72101010-1010-1010-1010-101010104004'),
  0, 'assert#5: c4 (sure dolmus) SILINDI'); -- 80
select is(
  (select count(*)::int from attendance where child_id='72101010-1010-1010-1010-101010104004'),
  0, 'assert#5 cascade: attendance satiri gitti'); -- 81
select is(
  (select count(*)::int from child_documents where child_id='72101010-1010-1010-1010-101010104004'),
  0, 'assert#5 cascade: child_documents satiri gitti'); -- 82

-- assert#6 — R7 SİGORTASI: consents FK'siz olduğundan kendiliğinden korunur.
select is(
  (select count(*)::int from consents where subject_type='child' and subject_id='72101010-1010-1010-1010-101010104004'),
  1, 'R7 SIGORTASI: consents satiri KALDI (FK yok, imha bunu KAZAYLA silmedi)'); -- 83

-- assert#7 — kvkk_requests bilinçli olarak cascade ile gider.
select is(
  (select count(*)::int from kvkk_requests where child_id='72101010-1010-1010-1010-101010104004'),
  0, 'assert#7: kvkk_requests satiri GITTI (cascade, bilincli — guardian_id+serbest metin de kisisel veri)'); -- 84

-- assert#8 — purge_queue beklenen (bucket, object_path) çiftlerini içerir.
select ok(
  exists(select 1 from purge_queue where organization_id='72101010-1010-1010-1010-101010101011'
          and bucket='child-photos' and object_path='org72/child-c4/foto.jpg' and processed_at is null),
  'assert#8a: purge_queue child-photos (children.photo_url) kuyruklandi, processed_at is null'); -- 85
select is(
  (select count(*)::int from purge_queue where organization_id='72101010-1010-1010-1010-101010101011'
    and bucket='report-photos'
    and object_path in ('org72/child-c4/report1.jpg','org72/child-c4/report2.jpg')
    and processed_at is null),
  2, 'assert#8b: purge_queue report-photos (daily_reports.photo_urls dizisinin 2 elemani) kuyruklandi'); -- 86
select ok(
  exists(select 1 from purge_queue where organization_id='72101010-1010-1010-1010-101010101011'
          and bucket='class-media' and object_path='org72/child-c4/media1.jpg' and processed_at is null),
  'assert#8c: purge_queue class-media (media_items.storage_path) kuyruklandi'); -- 87
select ok(
  exists(select 1 from purge_queue where organization_id='72101010-1010-1010-1010-101010101011'
          and bucket='documents' and object_path='org72/child-c4/asi-karti.pdf' and processed_at is null),
  'assert#8d: purge_queue documents (child_documents.file_path) kuyruklandi'); -- 88
select ok(
  exists(select 1 from purge_queue where organization_id='72101010-1010-1010-1010-101010101011'
          and bucket='documents' and object_path='org72/child-c4/uyari-belgesi.pdf' and processed_at is null),
  'assert#8e: purge_queue documents (attendance_alerts.belge_path) kuyruklandi'); -- 89
select is(
  (select count(*)::int from purge_queue where organization_id='72101010-1010-1010-1010-101010101011'),
  6, 'assert#8f sigorta: A72 icin purge_queue toplam 6 satir (1+2+1+1+1)'); -- 90

-- assert#9 — audit_log('data.deleted'): tek satır, PII yok.
select is(
  (select count(*)::int from audit_log
    where organization_id='72101010-1010-1010-1010-101010101011' and action='data.deleted'),
  1, 'assert#9a: audit_log data.deleted icin org A72 basina TEK satir'); -- 91
select is(
  (select actor_id is null from audit_log
    where organization_id='72101010-1010-1010-1010-101010101011' and action='data.deleted'),
  true, 'assert#9b: actor_id NULL (cron, aktor yok)'); -- 92
select is(
  (select entity_type from audit_log
    where organization_id='72101010-1010-1010-1010-101010101011' and action='data.deleted'),
  'children', 'assert#9c: entity_type=children'); -- 93
select is(
  (select entity_id is null from audit_log
    where organization_id='72101010-1010-1010-1010-101010101011' and action='data.deleted'),
  true, 'assert#9d: entity_id NULL (tekil varlik yok)'); -- 94
-- Fable ruling (G26 Bölüm 6 Görev 1, 20260821100000_g26_haklar_kisitlama.sql):
-- purge_departed_children() imha diff'i kisitlanan_fatura/kisitlanan_odeme ile
-- GENİŞLEDİ — kapalı anahtar-kümesi kilidi GEVŞETİLMEDİ, dört anahtara GENİŞLETİLDİ.
select ok(
  (select diff ?& array['silinen_cocuk','kuyruklanan_dosya','kisitlanan_fatura','kisitlanan_odeme']
     and diff - 'silinen_cocuk' - 'kuyruklanan_dosya' - 'kisitlanan_fatura' - 'kisitlanan_odeme' = '{}'::jsonb
     from audit_log where organization_id='72101010-1010-1010-1010-101010101011' and action='data.deleted'),
  'assert#9e: diff anahtar kumesi TAM OLARAK silinen_cocuk+kuyruklanan_dosya+kisitlanan_fatura+kisitlanan_odeme (baska alan yok)'); -- 95
select is(
  (select (diff->>'silinen_cocuk')::int from audit_log
    where organization_id='72101010-1010-1010-1010-101010101011' and action='data.deleted'),
  1, 'assert#9f: diff.silinen_cocuk=1'); -- 96
select is(
  (select (diff->>'kuyruklanan_dosya')::int from audit_log
    where organization_id='72101010-1010-1010-1010-101010101011' and action='data.deleted'),
  6, 'assert#9g: diff.kuyruklanan_dosya=6'); -- 97
select ok(
  (select diff::text not like '%GizliAdC4%' and diff::text not like '%GizliSoyadC4%'
     from audit_log where organization_id='72101010-1010-1010-1010-101010101011' and action='data.deleted'),
  'assert#9h PII YOKLUGU: diff::text icinde c4 nin adi/soyadi GECMIYOR'); -- 98

-- assert#14 — K4 çapraz-org sigortası: A72'nin imhası B72'ye DOKUNMAZ.
select is(
  (select count(*)::int from children where id='72101010-1010-1010-1010-101010104001'),
  1, 'assert#14 K4 CAPRAZ-ORG: B72 nin politikasiz c1 i A72 imhasi sirasinda DOKUNULMADI'); -- 99
select is(
  (select count(*)::int from children where id='72101010-1010-1010-1010-101010104003'),
  1, 'devam: c3 (sure dolmamis) call#3 den de ETKILENMEDI'); -- 100
select is(
  (select count(*)::int from children
    where organization_id in ('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010101012')),
  3, 'sigorta (D3): call#3 sonrasi children satir sayisi 3 (c1+c2+c3, c4 gitti)'); -- 101

-- ─── G4: idempotans (assert#11) — hiçbir fikstür değişikliği olmadan
--     ikinci koşu. ───────────────────────────────────────────────────────
set local role service_role;
select is(public.purge_departed_children(), 0,
  'assert#11 idempotans: ikinci kosu 0 doner (silinen satir bir daha secilemez)'); -- 102
reset role;

select is(
  (select count(*)::int from audit_log
    where organization_id='72101010-1010-1010-1010-101010101011' and action='data.deleted'),
  1, 'idempotans sigortasi: audit_log data.deleted TEKRAR YAZILMADI (hala 1 satir)'); -- 103
select is(
  (select count(*)::int from purge_queue where organization_id='72101010-1010-1010-1010-101010101011'),
  6, 'idempotans sigortasi: purge_queue TEKRAR KUYRUKLANMADI (hala 6 satir)'); -- 104

-- ─── G5: assert#10 — status='left' AMA deleted_at is null olan çocuk
--     HEDEF DEĞİLDİR (D2 sigortası). ─────────────────────────────────────
insert into children (id, organization_id, first_name, last_name, birth_date, status) values
  ('72101010-1010-1010-1010-101010104005','72101010-1010-1010-1010-101010101011','C5','StatusLeftAmaSilinmemis','2020-01-01','left');

set local role service_role;
select is(public.purge_departed_children(), 0,
  'call#5: status=left ama deleted_at is null olan c5 HEDEF DEGIL -> 0 silinir'); -- 105
reset role;

select is(
  (select count(*)::int from children where id='72101010-1010-1010-1010-101010104005'),
  1, 'assert#10 kaniti: c5 (status=left, deleted_at NULL) call#5 sonrasi DURUYOR'); -- 106
select is(
  (select deleted_at is null from children where id='72101010-1010-1010-1010-101010104005'),
  true, 'assert#10 tamamlayici: c5.deleted_at hala NULL (D2 sigortasi bozulmadi)'); -- 107

-- ─── G6: pg_cron kaydı (assert#12) — kalıp 63_uyari_tarama.sql'deki 'pg_cron: scan-attendance-alerts zamanlanmis' iddiaları. ──
select results_eq(
  $$select jobname from cron.job where jobname='purge-departed-children'$$,
  array['purge-departed-children'::text],
  'pg_cron: purge-departed-children zamanlanmis'); -- 108
select results_eq(
  $$select schedule from cron.job where jobname='purge-departed-children'$$,
  array['0 2 * * *'::text],
  'pg_cron: zamanlama 0 2 * * * (Istanbul 05:00)'); -- 109

-- ─── G7: ACL (assert#13). ─────────────────────────────────────────────
select is(has_function_privilege('authenticated','public.purge_departed_children()','execute'), false,
  'ACL (negatif): authenticated purge_departed_children i cagiramaz'); -- 110
select is(has_function_privilege('anon','public.purge_departed_children()','execute'), false,
  'ACL (negatif): anon purge_departed_children i cagiramaz'); -- 111
select is(has_function_privilege('service_role','public.purge_departed_children()','execute'), true,
  'ACL (eslesen pozitif): service_role purge_departed_children i cagirabilir'); -- 112

-- ─── Son sigorta (Bölüm D) — tüm senaryolar sonrası nihai satır sayısı. ──
select is(
  (select count(*)::int from children
    where organization_id in ('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010101012')),
  4, 'sigorta (final D): tum Bolum D sonrasi children satir sayisi 4 (c1+c2+c3+c5, c4 imha edildi)'); -- 113

-- ════════════════════════════════════════════════════════════════════
-- E. Talep kapısı + politika/özet RPC'leri (G26 Bölüm 5 Görev 3). Kaynak:
--    G26 Bölüm 5 Görev 3 görev kartı (Opus) §3.5. Bölüm D'nin fikstürü
--    (children c1-c5, purge_queue 6 satır A72, audit_log data.deleted 1
--    satır A72, retention_policies A72 satırı retention_months=6) SABİT
--    bırakılır — E3 (get_retention_summary) DOĞRUDAN bu veriyle sayı
--    doğrulaması yapar (madde 14), yeni çocuk/purge_queue fikstürü açılmaz.
-- ════════════════════════════════════════════════════════════════════

-- ─── E1. resolve_kvkk_request — silme-doğrulama kapısı. ─────────────────
-- Fikstür: 4 yeni çocuk (105xxx, hepsi A72, deleted_at NULL) + 5 yeni
-- kvkk_requests (106xxx) — guardian Bölüm D'nin '...-103001' satırı
-- yeniden kullanılır. req_e4 KASITLI olarak B72'nin çocuğuna (c1,
-- '...-104001') işaret eder — R4 fail-closed köşesi için "child_id'yi
-- başka org'un çocuğuna işaret ettirerek" yolu seçildi (kart §3.5 R4
-- notu): `kvkk_requests.child_id` yalnız `children(id)`'e FK'lidir (org
-- eşleşmesi FK'de YOK), bu yüzden org A72'nin talebi B72'nin (zaten
-- deleted_at DOLU) çocuğuna işaret edebilir — kapı yine de `ch.
-- organization_id = p_org` eşleşmediği için `cocuk_silinmemis` düşürür
-- (fail-closed: "silinmiş ama BAŞKA org'un çocuğu" senaryosu da kapanır).
insert into children (id, organization_id, first_name, last_name, birth_date) values
  ('72101010-1010-1010-1010-101010105001','72101010-1010-1010-1010-101010101011','CE1','GateR2R3','2021-01-01'),
  ('72101010-1010-1010-1010-101010105002','72101010-1010-1010-1010-101010101011','CE5','GateR5','2021-01-01'),
  ('72101010-1010-1010-1010-101010105003','72101010-1010-1010-1010-101010101011','CE6','GateR6','2021-01-01'),
  ('72101010-1010-1010-1010-101010105004','72101010-1010-1010-1010-101010101011','CE7','GateR7','2021-01-01');

-- G26 Bölüm 6 Görev 2 — `created_at` kolonu EKLENDİ (yalnız bu insert'in
-- kolon listesine): `...106003` (duzeltme talebi) hariç dördü `now()`, o
-- satır AÇIKÇA `now() - interval '1 hour'` alır — gerekçe R5'in HEMEN
-- ÜSTÜNDEKİ yorumda (yeni `duzeltme_yapilmamis` kapısının `now()` tuzağı).
insert into kvkk_requests (id, organization_id, guardian_id, child_id, request_type, created_at) values
  ('72101010-1010-1010-1010-101010106001','72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010103001','72101010-1010-1010-1010-101010105001','silme', now()),
  ('72101010-1010-1010-1010-101010106002','72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010103001','72101010-1010-1010-1010-101010104001','silme', now()),
  ('72101010-1010-1010-1010-101010106003','72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010103001','72101010-1010-1010-1010-101010105002','duzeltme', now() - interval '1 hour'),
  ('72101010-1010-1010-1010-101010106004','72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010103001','72101010-1010-1010-1010-101010105003','silme', now()),
  ('72101010-1010-1010-1010-101010106005','72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010103001','72101010-1010-1010-1010-101010105004','silme', now());

select is(
  (select count(*)::int from kvkk_requests where organization_id='72101010-1010-1010-1010-101010101011' and status='bekliyor'),
  5, 'sigorta (E0): E1 fikstur sonrasi org A72 icin 5 bekleyen kvkk_requests'); -- 114

-- R2 (negatif) — silme talebi, çocuk deleted_at is null iken 'islendi' →
-- cocuk_silinmemis.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.resolve_kvkk_request('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010106001','islendi','Kontrol edildi, silinecek')$$,
  'P0001', 'cocuk_silinmemis',
  'R2 (negatif): silme talebi + islendi, cocuk deleted_at IS NULL -> cocuk_silinmemis'); -- 115
reset role;
select is(
  (select status from kvkk_requests where id='72101010-1010-1010-1010-101010106001'),
  'bekliyor', 'R2 sonrasi: basarisiz denemeden sonra talep hala bekliyor (FOR UPDATE + erken exception, yazma olmadi)'); -- 116

-- Çocuğu FİİLEN sil (soft) — R3 için ön koşul.
update children set deleted_at = now() where id='72101010-1010-1010-1010-101010105001';
select is(
  (select deleted_at is not null from children where id='72101010-1010-1010-1010-101010105001'),
  true, 'fixture: child_e1.deleted_at dolduruldu (R3 on kosulu)'); -- 117

-- R3 (K4 pozitif eşi) — AYNI talep, çocuk deleted_at DOLU → lives_ok, satır
-- islendi oldu.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.resolve_kvkk_request('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010106001','islendi','Kontrol edildi, cocuk silindi')$$,
  'R3 (K4 pozitif esi): AYNI talep, cocuk deleted_at DOLU -> lives_ok'); -- 118
reset role;
select is(
  (select status from kvkk_requests where id='72101010-1010-1010-1010-101010106001'),
  'islendi', 'R3 sonrasi: talep durumu islendi oldu'); -- 119

-- Hijyen: child_e1'in deleted_at'i R3 kanıtından sonra geri alınır (Bölüm
-- D'nin c2 kalıbı AYNEN — bu dosyadaki "Hijyen: c2'yi call#1 kanitindan sonra geri al" bloğu) — aksi halde E3'ün
-- (get_retention_summary) A72 "yaklasan" sayımını KİRLETİR (child_e1
-- deleted_at DOLU kalırsa c3'ün yanında ikinci bir "yaklasan" doğar, E3'ün
-- Bölüm D fikstürüyle sayı doğrulaması bozulur). Bu bir assert DEĞİL —
-- yalnız temizlik (plan sayısını ETKİLEMEZ).
update children set deleted_at = null where id='72101010-1010-1010-1010-101010105001';

-- R4 (fail-closed köşesi) — talebin child_id'si B72'nin (BAŞKA org)
-- çocuğuna işaret ediyor (c1, zaten deleted_at DOLU) → yine de
-- cocuk_silinmemis (org eşleşmesi yok).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.resolve_kvkk_request('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010106002','islendi','Kontrol edildi')$$,
  'P0001', 'cocuk_silinmemis',
  'R4 fail-closed: child_id BASKA orgun (B72) cocuguna isaret ediyor (deleted_at DOLU olsa bile) -> cocuk_silinmemis'); -- 120
reset role;
select is(
  (select status from kvkk_requests where id='72101010-1010-1010-1010-101010106002'),
  'bekliyor', 'R4 sonrasi: talep hala bekliyor (yazma olmadi)'); -- 121

-- R5 — request_type='duzeltme' + islendi, çocuk silinmemiş → geçer (kapı
-- yalnız 'silme' dalında).
--
-- G26 Bölüm 6 Görev 2'nin `duzeltme_yapilmamis` kapısı gereği: talebin
-- child_id'si (CE5/105002) GERÇEKTEN güncellenmiş olmalı, yoksa yeni kapı bu
-- 'duzeltme' talebini de reddeder (R5'in "kapı yalnız silme dalında" iddiası
-- artık YANLIŞ olurdu — 106003'ün `created_at`'i yukarıda AÇIKÇA geçmişe
-- alındı, bu UPDATE tetiklediği `set_updated_at` trigger'ıyla `updated_at`'i
-- şimdi o `created_at`'ten BÜYÜK yapar).
update children set first_name = 'CE5x' where id = '72101010-1010-1010-1010-101010105002';

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.resolve_kvkk_request('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010106003','islendi','Duzeltme yapildi')$$,
  'R5: duzeltme + islendi, cocuk silinmemis -> lives_ok (kapi yalniz silme dalinda)'); -- 122
reset role;
select is(
  (select status from kvkk_requests where id='72101010-1010-1010-1010-101010106003'),
  'islendi', 'R5 sonrasi: duzeltme talebi islendi oldu'); -- 123

-- R6 — request_type='silme' + reddedildi, çocuk silinmemiş → geçer (kapı
-- yalnız p_status='islendi' iken tetiklenir).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.resolve_kvkk_request('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010106004','reddedildi','Talep uygun degil')$$,
  'R6: silme + reddedildi, cocuk silinmemis -> lives_ok (kapi yalniz islendi dalinda)'); -- 124
reset role;
select is(
  (select status from kvkk_requests where id='72101010-1010-1010-1010-101010106004'),
  'reddedildi', 'R6 sonrasi: silme talebi reddedildi oldu'); -- 125

-- R7 (regresyon sigortası) — gecersiz_girdi (boş not) yolu DEĞİŞMEDİ; erken
-- exception fırlattığından satır YAZILMAZ. Y5-4b: (126) teacher yetkisiz
-- iddiası silindi.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.resolve_kvkk_request('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010106005','islendi','')$$,
  'P0001', 'gecersiz_girdi',
  'R7b regresyon: bos p_resolution_note -> gecersiz_girdi (DEGISMEDI, yeni kapidan ONCE)'); -- 127
reset role;
select is(
  (select status from kvkk_requests where id='72101010-1010-1010-1010-101010106005'),
  'bekliyor', 'R7 sonrasi: her iki basarisiz denemeden sonra talep hala bekliyor'); -- 128

select is(
  (select count(*)::int from kvkk_requests
    where organization_id in ('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010101012')),
  5, 'sigorta (E1 final): E1 fikstur toplami 5 kvkk_requests satiri (baska hicbiri dogmadi/gitmedi)'); -- 129
select is(
  (select count(*)::int from kvkk_requests where organization_id='72101010-1010-1010-1010-101010101011' and status='islendi'),
  2, 'sigorta (E1 final): islendi durumundaki talep sayisi 2 (req_e1 R3 + req_e5 R5)'); -- 130

-- ─── E2. save_retention_policy — jsonb upsert. ──────────────────────────
-- Baslangic durumu: org A72 retention_policies satiri retention_months=6
-- (Bolum D fixture'i), org B72 icin satir YOK (Bolum D'de silindi).

-- Rol negatifi: admin/teacher -> yetkisiz. Gecerli govde (retention_months
-- 1..120 icinde) gonderilir ki basarisizlik SADECE rol kapisindan gelsin
-- (kapi sirasi: bicim ONCE, rol SONRA — kart §3.3).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_retention_policy(jsonb_build_object('organization_id','72101010-1010-1010-1010-101010101011','data_category','ayrilan_cocuk','retention_months',12))$$,
  'save_retention_policy: admin -> GECER (org.privacy owner+admin - G55 KARAR-019)'); -- 131
-- Y5-4b: (132) teacher rol kapısı iddiası silindi.
reset role;
-- G55 Dalga 4: admin'in ONCEKI cagrisi (131) ARTIK BASARILI - retention_months
-- 6'dan 12'ye admin tarafindan tasindi. Sonraki
-- owner cagrisi (134) AYNI degeri (12) yazacagi icin gorunur deger DEGISMEZ.
select is(
  (select retention_months from retention_policies where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk'),
  12, 'sigorta: admin basarili (6->12), teacher basarisiz sonrasi retention_months 12 (G55)'); -- 133

-- K4 pozitif eşi: owner geçer.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_retention_policy(jsonb_build_object('organization_id','72101010-1010-1010-1010-101010101011','data_category','ayrilan_cocuk','retention_months',12))$$,
  'save_retention_policy (K4 pozitif esi): owner gecer'); -- 134
reset role;
select is(
  (select retention_months from retention_policies where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk'),
  12, 'owner cagrisi sonrasi retention_months=12'); -- 135

-- retention_months = null -> satir yazilir, retention_months IS NULL (imha
-- KAPALI).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_retention_policy(jsonb_build_object('organization_id','72101010-1010-1010-1010-101010101011','data_category','ayrilan_cocuk','retention_months',null))$$,
  'save_retention_policy: retention_months=null -> lives_ok (imhayi KAPATIR)'); -- 136
reset role;
select is(
  (select retention_months from retention_policies where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk'),
  null::int, 'retention_months NULL yazildi (imha KAPALI)'); -- 137

-- retention_months = 0 ve = 121 -> gecersiz_girdi. Pozitif esi: 1 ve 120
-- gecer.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_retention_policy(jsonb_build_object('organization_id','72101010-1010-1010-1010-101010101011','data_category','ayrilan_cocuk','retention_months',0))$$,
  'P0001', 'gecersiz_girdi',
  'save_retention_policy: retention_months=0 -> gecersiz_girdi'); -- 138
select throws_ok(
  $$select public.save_retention_policy(jsonb_build_object('organization_id','72101010-1010-1010-1010-101010101011','data_category','ayrilan_cocuk','retention_months',121))$$,
  'P0001', 'gecersiz_girdi',
  'save_retention_policy: retention_months=121 -> gecersiz_girdi'); -- 139
reset role;
select is(
  (select retention_months from retention_policies where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk'),
  null::int, 'sigorta: iki sinir-disi denemeden sonra retention_months hala null (yazma olmadi)'); -- 140
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_retention_policy(jsonb_build_object('organization_id','72101010-1010-1010-1010-101010101011','data_category','ayrilan_cocuk','retention_months',1))$$,
  'save_retention_policy (K4 pozitif esi): retention_months=1 (alt sinir) -> lives_ok'); -- 141
reset role;
select is(
  (select retention_months from retention_policies where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk'),
  1, 'retention_months=1 yazildi'); -- 142
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_retention_policy(jsonb_build_object('organization_id','72101010-1010-1010-1010-101010101011','data_category','ayrilan_cocuk','retention_months',120))$$,
  'save_retention_policy (K4 pozitif esi): retention_months=120 (ust sinir) -> lives_ok'); -- 143
reset role;
select is(
  (select retention_months from retention_policies where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk'),
  120, 'retention_months=120 yazildi'); -- 144

-- data_category = 'sacma' -> gecersiz_girdi.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_retention_policy(jsonb_build_object('organization_id','72101010-1010-1010-1010-101010101011','data_category','sacma','retention_months',12))$$,
  'P0001', 'gecersiz_girdi',
  'save_retention_policy: data_category=sacma -> gecersiz_girdi'); -- 145
reset role;
select is(
  (select count(*)::int from retention_policies where data_category='sacma'),
  0, 'sigorta: sacma kategorisiyle HICBIR satir acilmadi (A72 hala ayrilan_cocuk=120)'); -- 146

-- Upsert davranışı: ikinci çağrı satırı GÜNCELLER (satır sayısı 1 kalır),
-- gerçek bir UPDATE olduğu `cmin` sistem kolonuyla kanıtlanır (61_
-- bulletins_rpc.sql:404-412 kalıbı — pgTAP tek-transaction kısıtı: now()
-- transaction başlangıcına sabit, updated_at literal karşılaştırması BU
-- YÜZDEN kullanılmadı).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select set_config('pgtap.cmin_before_upsert',
  (select cmin::text from retention_policies
    where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk'),
  true);
select lives_ok(
  $$select public.save_retention_policy(jsonb_build_object('organization_id','72101010-1010-1010-1010-101010101011','data_category','ayrilan_cocuk','retention_months',24))$$,
  'save_retention_policy: upsert - ikinci basarili cagri (120 -> 24), owner'); -- 147
select is(
  (select count(*)::int from retention_policies where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk'),
  1, 'upsert: PK (org,kategori) tekil kalir - yeni satir DOGMADI'); -- 148
select isnt(
  (select cmin::text from retention_policies where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk'),
  current_setting('pgtap.cmin_before_upsert'),
  'upsert: cmin DEGISTI - satir GERCEKTEN UPDATE edildi'); -- 149
reset role;
select is(
  (select retention_months from retention_policies where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk'),
  24, 'upsert sonrasi retention_months=24 (son basarili deger)'); -- 150

-- audit_log: retention.policy_updated satırı; diff eski_ay/yeni_ay taşır,
-- PII taşımaz. G55 Dalga 4: admin'in basarili cagrisi (131, 6->12) + owner'in
-- BES cagrisi (134 artik 12->12 no-op, 136, 141, 143, 147) = TOPLAM 6 basarili
-- cagri (6->12,12->12,12->null,null->1,1->120,120->24) — her satır KENDİ
-- (eski_ay,yeni_ay) çiftiyle BİRİCİK olduğundan (pgTAP tek-transaction kısıtı:
-- created_at hepsinde AYNI, sıralama İLE değil İÇERİKLE eşleştirilir).
select is(
  (select count(*)::int from audit_log where organization_id='72101010-1010-1010-1010-101010101011' and action='retention.policy_updated'),
  6, 'audit: 6 basarili save_retention_policy cagrisi icin 6 retention.policy_updated satiri (admin+owner - G55)'); -- 151
select is(
  (select count(*)::int from audit_log
    where organization_id='72101010-1010-1010-1010-101010101011' and action='retention.policy_updated'
      and (diff->>'eski_ay')::int = 120 and (diff->>'yeni_ay')::int = 24),
  1, 'audit: son gecis (120->24) diff te BIRICIK sekilde bulunur'); -- 152
select is(
  (select actor_id from audit_log
    where organization_id='72101010-1010-1010-1010-101010101011' and action='retention.policy_updated'
      and (diff->>'eski_ay')::int = 120 and (diff->>'yeni_ay')::int = 24),
  'aaaaaa72-0000-0000-0000-000000000001'::uuid,
  'audit: actor_id owner A72 (auth.uid())'); -- 153
select ok(
  (select diff ?& array['data_category','eski_ay','yeni_ay'] and diff - 'data_category' - 'eski_ay' - 'yeni_ay' = '{}'::jsonb
     from audit_log
    where organization_id='72101010-1010-1010-1010-101010101011' and action='retention.policy_updated'
      and (diff->>'eski_ay')::int = 120 and (diff->>'yeni_ay')::int = 24),
  'audit PII YOKLUGU: diff anahtar kumesi TAM OLARAK data_category+eski_ay+yeni_ay (baska alan yok)'); -- 154
select ok(
  exists(select 1 from audit_log
          where organization_id='72101010-1010-1010-1010-101010101011' and action='retention.policy_updated'
            and (diff->>'eski_ay')::int = 12 and diff ? 'yeni_ay' and diff->>'yeni_ay' is null),
  'audit: eski_ay=12 -> yeni_ay=null gecisinde yeni_ay ANAHTARI VAR (deger null, imhayi KAPATMA dogru kaydedildi)'); -- 155

-- ─── E3. get_retention_summary — fail-open çalışma listesi. ─────────────
-- Baslangic durumu: org A72 retention_months=24 (E2 sonu), org B72 politika
-- satiri YOK. Bolum D fixture'i (c1 B72/c2-c3-c5 A72, purge_queue 6 satir
-- A72, audit_log data.deleted 1 satir A72) SABIT.

-- Rol negatifi: teacher -> yetkisiz. Admin G55 ile ARTIK GECER (org.privacy owner+admin).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select * from public.get_retention_summary('72101010-1010-1010-1010-101010101011')$$,
  'get_retention_summary: admin -> GECER (org.privacy owner+admin - G55 KARAR-019)'); -- 156
-- Y5-4b: (157) teacher rol kapısı iddiası silindi.
reset role;

-- B72 (politika satırı YOK — hepsi 0/null). c1 (B72'nin tek çocuğu)
-- deleted_at DOLU ve status='left' DEĞİL, bu yüzden ayrilmis_silinmemis'e
-- de girmez.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select retention_months from public.get_retention_summary('72101010-1010-1010-1010-101010101012')),
  null::int, 'B72 (K4 pozitif esi, politika yok): retention_months null'); -- 158
select is(
  (select politika_guncellendi from public.get_retention_summary('72101010-1010-1010-1010-101010101012')),
  null::timestamptz, 'B72: politika_guncellendi null (satir yok)'); -- 159
select is(
  (select imha_bekleyen from public.get_retention_summary('72101010-1010-1010-1010-101010101012')),
  0, 'B72: imha_bekleyen 0 (politika yok)'); -- 160
select is(
  (select yaklasan from public.get_retention_summary('72101010-1010-1010-1010-101010101012')),
  0, 'B72: yaklasan 0 (politika yok)'); -- 161
select is(
  (select ayrilmis_silinmemis from public.get_retention_summary('72101010-1010-1010-1010-101010101012')),
  0, 'B72: ayrilmis_silinmemis 0 (c1 deleted_at DOLU, bu sayiya GIRMEZ)'); -- 162
select is(
  (select kuyruk_bekleyen from public.get_retention_summary('72101010-1010-1010-1010-101010101012')),
  0, 'B72: kuyruk_bekleyen 0 (purge_queue satiri yok)'); -- 163
select is(
  (select son_imha_at from public.get_retention_summary('72101010-1010-1010-1010-101010101012')),
  null::timestamptz, 'B72: son_imha_at null (data.deleted audit satiri yok)'); -- 164
reset role;

-- A72 (politika VAR — Görev 2'nin fikstürüyle sayı doğrulaması, kart
-- maddesi 14): retention_months=24; c3 (deleted_at 30 gun once, esik 24 ay)
-- HENUZ dolmadi -> yaklasan=1, imha_bekleyen=0; c5 (status=left, deleted_at
-- null) -> ayrilmis_silinmemis=1; purge_queue Bolum D'nin 6 satiri hala
-- processed_at is null -> kuyruk_bekleyen=6; son_imha_at Bolum D'nin c4
-- imhasindan (audit_log data.deleted) dolu.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select retention_months from public.get_retention_summary('72101010-1010-1010-1010-101010101011')),
  24, 'A72: retention_months=24 (E2 sonu)'); -- 165
select isnt(
  (select politika_guncellendi from public.get_retention_summary('72101010-1010-1010-1010-101010101011')),
  null, 'A72: politika_guncellendi DOLU (E2 de guncellendi)'); -- 166
select is(
  (select imha_bekleyen from public.get_retention_summary('72101010-1010-1010-1010-101010101011')),
  0, 'A72: imha_bekleyen 0 (c3 henuz esigi doldurmadi, c4 zaten imha edildi)'); -- 167
select is(
  (select yaklasan from public.get_retention_summary('72101010-1010-1010-1010-101010101011')),
  1, 'A72: yaklasan 1 (c3 — Gorev 2 esik ifadesiyle BIREBIR)'); -- 168
select is(
  (select ayrilmis_silinmemis from public.get_retention_summary('72101010-1010-1010-1010-101010101011')),
  1, 'A72: ayrilmis_silinmemis 1 (c5 — status=left + deleted_at null)'); -- 169
select is(
  (select kuyruk_bekleyen from public.get_retention_summary('72101010-1010-1010-1010-101010101011')),
  6, 'A72: kuyruk_bekleyen 6 (Gorev 2 fikstürünün kuyrukladigi satir sayisiyla ESLESIR)'); -- 170
select isnt(
  (select son_imha_at from public.get_retention_summary('72101010-1010-1010-1010-101010101011')),
  null, 'A72: son_imha_at DOLU (Bolum D c4 imhasi)'); -- 171
reset role;

-- K4 çapraz-org sigortası: B72'ye YENİ bir "left ama silinmemiş" çocuk
-- eklenir — A72'nin özeti bundan ETKİLENMEMELİ (sızıntı olsaydı A72'nin
-- ayrilmis_silinmemis'i de artardı).
insert into children (id, organization_id, first_name, last_name, birth_date, status) values
  ('72101010-1010-1010-1010-101010105005','72101010-1010-1010-1010-101010101012','CE8','LeftB72','2020-01-01','left');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select ayrilmis_silinmemis from public.get_retention_summary('72101010-1010-1010-1010-101010101012')),
  1, 'K4: B72 ayrilmis_silinmemis 1 e yukseldi (yeni left cocuk)'); -- 172
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select ayrilmis_silinmemis from public.get_retention_summary('72101010-1010-1010-1010-101010101011')),
  1, 'K4 CAPRAZ-ORG: A72 ayrilmis_silinmemis HALA 1 (B72nin yeni cocugundan ETKILENMEDI)'); -- 173
reset role;

-- ─── ACL (madde 18) — anon üç RPC'yi de çağıramaz + authenticated pozitifi. ──
select is(has_function_privilege('anon','public.resolve_kvkk_request(uuid,uuid,text,text)','execute'), false,
  'ACL: anon resolve_kvkk_request i cagiramaz'); -- 174
select is(has_function_privilege('authenticated','public.resolve_kvkk_request(uuid,uuid,text,text)','execute'), true,
  'ACL (K4 pozitif esi): authenticated resolve_kvkk_request i cagirabilir'); -- 175
select is(has_function_privilege('anon','public.save_retention_policy(jsonb)','execute'), false,
  'ACL: anon save_retention_policy i cagiramaz'); -- 176
select is(has_function_privilege('authenticated','public.save_retention_policy(jsonb)','execute'), true,
  'ACL (K4 pozitif esi): authenticated save_retention_policy i cagirabilir'); -- 177
select is(has_function_privilege('anon','public.get_retention_summary(uuid)','execute'), false,
  'ACL: anon get_retention_summary i cagiramaz'); -- 178
select is(has_function_privilege('authenticated','public.get_retention_summary(uuid)','execute'), true,
  'ACL (K4 pozitif esi): authenticated get_retention_summary i cagirabilir'); -- 179

-- ─── E4. G26 Bölüm 7 Görev 4 (D6) — data_category kapalı listesi GENİŞLEDİ
--     ('ayrilan_cocuk','islem_kaydi'). Bu blok bir GEVŞETME DEĞİL, genişlemenin
--     POZİTİF kanıtıdır: kapalılık korunuyor (#145 'sacma' hâlâ reddediliyor,
--     yukarıda) ve yeni kategori GERÇEKTEN kabul ediliyor.
--     Kaynak: 20260822130000_g26_erisim_log_saklama.sql.
select ok(
  exists(select 1 from pg_constraint c
          where c.conname = 'retention_policies_data_category_check'
            and c.conrelid = 'public.retention_policies'::regclass
            and pg_get_constraintdef(c.oid) like '%ayrilan_cocuk%'
            and pg_get_constraintdef(c.oid) like '%islem_kaydi%'),
  'E4: retention_policies_data_category_check tanımı HEM ayrilan_cocuk HEM islem_kaydi içeriyor'); -- 180

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_retention_policy(jsonb_build_object('organization_id','72101010-1010-1010-1010-101010101011','data_category','islem_kaydi','retention_months',6))$$,
  'E4 (K4 pozitif esi): owner ile save_retention_policy islem_kaydi kabul edilir -> lives_ok'); -- 181
reset role;
select set_config('request.jwt.claims','',true);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_retention_policy(jsonb_build_object('organization_id','72101010-1010-1010-1010-101010101011','data_category','sacma','retention_months',12))$$,
  'P0001', 'gecersiz_girdi',
  'E4: kapalılık sigortası — islem_kaydi kabulünden SONRA "sacma" HÂLÂ gecersiz_girdi fırlatıyor'); -- 182
reset role;
select set_config('request.jwt.claims','',true);

-- Satır-sayısı sigortası (A tercih edilen, kart §5) — E4'ün açtığı islem_kaydi
-- satırı burada SİLİNİR; aksi halde aşağıdaki final sigorta (`=1`) KIRILIR
-- (A72'ye ikinci bir retention_policies satırı kalıcı olarak eklenmiş olurdu).
delete from retention_policies
 where organization_id='72101010-1010-1010-1010-101010101011' and data_category='islem_kaydi';

-- ─── Son sigorta (Bölüm E) — tüm senaryolar sonrası nihai satır sayısı. ──
select is(
  (select count(*)::int from children
    where organization_id in ('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010101012')),
  9, 'sigorta (final E): tum Bolum E sonrasi children satir sayisi 9 (Bolum D 4 + E1 4 yeni + E3 B72-left 1)'); -- 183
select is(
  (select count(*)::int from retention_policies
    where organization_id in ('72101010-1010-1010-1010-101010101011','72101010-1010-1010-1010-101010101012')),
  1, 'sigorta (final E): retention_policies toplam 1 satir (yalniz A72 — ayrilan_cocuk; B72 Bolum D de silindi, E4nin islem_kaydi satiri da temizlendi)'); -- 184

-- ════════════════════════════════════════════════════════════════════
-- F. Esik gunu (sinir) — deleted_at TAM esikte olan cocuk hem imha_bekleyen
--    de sayilir hem purge tarafindan SILINIR. Bu bolum mevcut -- 183/-- 184
--    sigortalarindan SONRA geldigi icin hicbir mevcut sayac assert'ini
--    ETKILEMEZ. Esik ifadesi su iki kaynakla BIREBIR AYNI: get_retention_
--    summary (20260820120000_g26_saklama_rpc.sql:284-286) ve
--    purge_departed_children (20260821100000_g26_haklar_kisitlama.sql:
--    149-151): `(ch.deleted_at at time zone 'Europe/Istanbul')::date +
--    (retention_months * interval '1 month') <= (now() at time zone
--    'Europe/Istanbul')::date`.
-- ════════════════════════════════════════════════════════════════════

-- E2 sonu itibariyle A72 nin ayrilan_cocuk politikasi retention_months=24
-- tasir (assert -- 165, yukarida). Bu bolum icin ACIKCA 6 aya cekilir
-- (postgres rolunde, dogrudan UPDATE — amac RPC'nin YAZMA davranisi degil,
-- esik SINIRINI olcmektir).
update retention_policies set retention_months = 6
 where organization_id='72101010-1010-1010-1010-101010101011' and data_category='ayrilan_cocuk';

-- TABAN OLCUMU (assert DEGIL, gerekcelendirme): retention_months=6'ya
-- cekildikten HEMEN SONRA, sinir cocugu EKLENMEDEN ONCE — A72'nin deleted_at
-- DOLU tek cocugu c3'tur (Bolum D G2, 30 gun once silindi), 6 aylik esigi
-- HENUZ doldurmaz; c4 zaten imha edildi (tablodan silindi); c2/c5/CE1/CE5/
-- CE6/CE7 deleted_at NULL tasir (yukaridaki grep dokumante eder). Bu yuzden
-- TABAN=0 — asagidaki -- 185 assert'i TABAN+1=1 degerini bekler; deger
-- sorgudan korlemesine KOPYALANMADI, fikstur enumerasyonundan turetildi ve
-- Sonnet-B tarafindan gecici bir olcumle DOGRULANDI (rapor kanitlari).

insert into children (id, organization_id, first_name, last_name, birth_date, status) values
  ('72101010-1010-1010-1010-101010104010','72101010-1010-1010-1010-101010101011','CSinir','EsikGunu','2019-01-01','left');
update children set deleted_at = (((now() at time zone 'Europe/Istanbul')::date - interval '6 months')::timestamp at time zone 'Europe/Istanbul')
 where id='72101010-1010-1010-1010-101010104010';
-- Yukaridaki ifade Istanbul gununun TAM gece yarisini verir -> (deleted_at
-- at time zone Europe/Istanbul)::date + 6 ay = BUGUN -> RPC'nin `<=`
-- karsilastirmasinin TAM USTUNDE (sinirin kendisi, ne once ne sonra).

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa72-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select imha_bekleyen from public.get_retention_summary('72101010-1010-1010-1010-101010101011')),
  1, 'F (esik gunu): imha_bekleyen sinir cocugunu SAYAR (deleted_at + 6 ay = bugun, <= karsilastirmasinin tam ustu)'); -- 185
reset role;

set local role service_role;
select public.purge_departed_children();
reset role;
select is(
  (select count(*)::int from children where id='72101010-1010-1010-1010-101010104010'),
  0, 'F (esik gunu): purge_departed_children sinir cocugunu SILDI (esik ifadesi <= oldugu icin tam esik gunu imhaya girer)'); -- 186

select * from finish();
rollback;

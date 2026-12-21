-- G79-A (K1) — "NOT IN (select …)" tuzağının bu yardımcılar için tetiklenmediğinin
-- pgTAP kanıtı. Kaynak: teknik-mimari.md §4.3 (Aşama 7 dersi — `not in (select …)`
-- alt sorgu HERHANGİ bir NULL satır üretirse dış NOT IN'i SESSİZCE boş kümeye
-- çevirir, "erişim yok" gibi görünen fail-open bir sızıntı açar) + plan
-- docs/superpowers/plans/2026-09-22-g79-sql-borc.md §0 K1, "Dalga A → Sonnet-A" A3.
--
-- G79 ölçümünde (o tarihte) `not in (select …)` kalıbı 138 kez, 62 migration
-- dosyasında kullanılıyordu — HEPSİ 5 "current_*" yardımcısına karşı (o tarihte:
-- current_location_ids 75, current_teacher_child_ids 18 (Y5-3'te silindi),
-- current_guardian_child_ids 16 (Y5-2'de silindi), current_teacher_class_ids 5
-- (Y5-3'te silindi), current_org_ids 3, diğer 6). Bugün yaşayan iki yardımcı
-- current_org_ids ve current_location_ids'tir. Bu yardımcıların
-- HER BİRİ `returns setof uuid` — gövdeleri ya tablo kolonlarından (hepsi `not
-- null`) ya da `union` ile aynı tip iki NULL-üretmeyen alt sorgudan seçim yapar;
-- dolayısıyla asla NULL satır üretmezler. Bu invariant KANITLANMADAN "62
-- migration'ı yeniden yazmak" riskli bulunup YAPILMADI (G79 K1, bilinçli karar) —
-- bu dosya o kanıtı verir: her yardımcı için (a) fikstürde EN AZ BİR satır
-- döndüğü (boş küme totolojisi kapalı) VE (b) döndürdüğü satırlar arasında
-- NULL OLMADIĞI ayrı ayrı doğrulanır. `tests/migration-not-in-guard.test.ts`
-- (apps/web) YENİ migration'larda deseni zaten engelliyor; bu dosya ESKİ 138
-- kullanımın GÜVENLİ olduğunu kanıtlıyor.
--
-- Fikstür (UUID öneki '123'): org 123 (owner, 'active'; Y5-4b: öğretmen üyesi ve hesabı kalktı),
-- kampüs — AÇIKÇA insert EDİLMEZ, `org_default_location` trigger'ı
-- (20260812100000_g20_lokasyon_kolonlar.sql:60-69) organizations INSERT'inde
-- otomatik "Merkez" lokasyonu açıyor, o KULLANILIR (ayrıntı fikstür bloğunda) —
-- 1 sınıf (class_teachers ataması Y5-3b'de kalktı), 1 çocuk (sınıfa bağlı), 1 veli (Y5-2'ye dek
-- guardians.user_id doluydu + child_guardians is_primary + is_legal_
-- representative true — check_guardian_invariants kısıtını karşılar). Kalıp:
-- org/üye/JWT `set_config('request.jwt.claims', …)`
-- kalıbı + 02_domain_core.sql (org/sınıf/class_teachers/çocuk/veli/child_
-- guardians fikstür şekli, `grep -l class_teachers supabase/tests/database/*.sql
-- | head -1`). current_location_ids(p_org) imzası: 20260811100000_g20_lokasyon_
-- temel.sql:165. current_org_ids kanonik gövdesi (current_teacher_class_ids,
-- current_teacher_child_ids ve current_guardian_child_ids Y5-2 / Y5-3'te
-- silindi; o tarihte aynı migration'larda kuruluyordu): SON yeniden kurulum
-- 20261112170000_y3_kimlik_mfa_eposta.sql'dir (G110 e-posta doğrulama koşulunun LİTERAL
-- SİLME ile kalktığı migration); gövde kaynağı KATALOGDUR (pg_get_functiondef), bir
-- migration metni değil. Önceki tanımlar: 20261015100000_g110_eposta_dogrulama_kapisi.sql
-- (koşulun eklendiği sürüm), 20260920100000_g70_platform_sertlestirme_crud.sql
-- (öğretmen/veli) ve 20260901100000_g43_askiya_alma.sql (current_org_ids).

begin;
create extension if not exists pgtap with schema extensions;
select plan(30); -- Y5-4b: 30→30 — öğretmen üyeliği ve hesabı kalktı; öteki okulun öğretmeni (H2, H3) kurucuya çevrildi (F5) · Y5-3: 39→30 — current_teacher_class_ids ve current_teacher_child_ids düştü: (5)-(6) yokluk iddiasına çevrildi; (7)-(8), askı K3 öğretmen iddiaları (2 askı + 1 sızıntı sigortası + 2 pozitif eş) ve E4–E5 kalktı · Y5-2: 46→39 — current_guardian_child_ids ve get_child_route_info düştü; (9), (10), askı K3 taban / askı / pozitif eş veli iddiaları, get_child_route_info askı iddiası ve E6 kalktı · Y3-1: 10→30 — okul askı süzgeci iddiaları (20: fikstür sigortası + 9 K1 + 10 K3) dosya sonundaki Y3-1 bölümüne taşındı · Y3-2a: 30→28 — askıdaki okulları listeleyen işlevin iki iddiası (K1-A5, K1-A6) çıktı · Y3-4a: 28→48 — Bölüm H (12 iddia, 141_g110_eposta_dogrulama_kapisi.sql silindi (Y3-4a)) taşındı + E1–E6 + M1, M2 (+20) · Y4-10: 48→47 — set_own_consent düştü, askı K3 iddiası kalktı (aynı kapıyı get_child_route_info ölçer) · Y5-1: 47→46 — M1 (mfa_dogrulanmis_faktor_var) kalktı (işlev düştü)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','12300000-0000-0000-0000-000000000001','authenticated','authenticated','owner-123@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','12300000-0000-0000-0000-000000000003','authenticated','authenticated','veli-123@test.local', now());

insert into organizations (id, name, slug) values
  ('12300000-0000-0000-0000-000000000011','Okul 123','okul-123-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('12300000-0000-0000-0000-000000000011','12300000-0000-0000-0000-000000000001','owner','active');

-- Kampüs: AÇIKÇA insert EDİLMEZ — `org_default_location` trigger'ı
-- (20260812100000_g20_lokasyon_kolonlar.sql:60-69) organizations INSERT'inde
-- otomatik olarak org başına TEK "Merkez" lokasyonu açar. Elle ikinci bir
-- lokasyon eklemek `set_location_id_default` trigger'ının org-tek-lokasyon
-- dalını (aynı dosya :121-129) devre dışı bırakır (v_count<>1 → classes.
-- location_id NOT NULL ihlali) — bu yüzden var olan "Merkez" KULLANILIR.

insert into classes (id, organization_id, name, academic_year) values
  ('12300000-0000-0000-0000-000000000031','12300000-0000-0000-0000-000000000011','Sinif 123','2026-2027');

insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('12300000-0000-0000-0000-000000000041','12300000-0000-0000-0000-000000000011','12300000-0000-0000-0000-000000000031','Cocuk123','Bir','2022-01-01');

insert into guardians (id, organization_id, full_name, phone) values
  ('12300000-0000-0000-0000-000000000051','12300000-0000-0000-0000-000000000011','Veli 123','+905000001230');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative) values
  ('12300000-0000-0000-0000-000000000011','12300000-0000-0000-0000-000000000041','12300000-0000-0000-0000-000000000051','anne', true, true);

-- ════════════════════════════════════════════════════════════════════
-- (1)-(2) current_org_ids() — owner JWT.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"12300000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select ok(
  (select count(*) from public.current_org_ids()) >= 1,
  'current_org_ids(): fikstürde EN AZ 1 satır döner (boş küme totolojisi kapalı)'); -- 1

select ok(
  not exists (select 1 from public.current_org_ids() x where x is null),
  'current_org_ids(): dönen satırlar arasında NULL YOK'); -- 2

-- ════════════════════════════════════════════════════════════════════
-- (3)-(4) current_location_ids(org) — owner JWT (owner dalı TÜM lokasyonları
-- döner; user_locations ataması Y5-4'te kalktı).
-- ════════════════════════════════════════════════════════════════════

select ok(
  (select count(*) from public.current_location_ids('12300000-0000-0000-0000-000000000011'::uuid)) >= 1,
  'current_location_ids(org): fikstürde EN AZ 1 satır döner'); -- 3

select ok(
  not exists (select 1 from public.current_location_ids('12300000-0000-0000-0000-000000000011'::uuid) x where x is null),
  'current_location_ids(org): dönen satırlar arasında NULL YOK'); -- 4

-- ════════════════════════════════════════════════════════════════════
-- (5)-(8) current_teacher_class_ids() + current_teacher_child_ids() — Y5-3
-- (20261209100000): iki yardımcı DÜŞTÜ. (5) ve (6) yokluk iddiasına çevrildi;
-- dönen satırları ölçen (7) ve (8) anlamını yitirdiği için kalktı.
-- ════════════════════════════════════════════════════════════════════
select hasnt_function('public', 'current_teacher_class_ids', array[]::text[],
  'current_teacher_class_ids() DÜŞTÜ (Y5-3)'); -- 5

select hasnt_function('public', 'current_teacher_child_ids', array[]::text[],
  'current_teacher_child_ids() DÜŞTÜ (Y5-3)'); -- 6

-- Y5-2: (9)-(10) current_guardian_child_ids() iddiaları işlevle birlikte
-- kalktı.

reset role;

-- ════════════════════════════════════════════════════════════════════
-- Y3-1 — okul askı süzgeci (silinen 92_g43_guvenlik_cekirdegi.sql Bölüm A ve
-- silinen 118_g70_platform_sertlestirme_crud.sql Bölüm A'dan taşındı)
-- Ürün sahibi paneli Y3-1'de söküldü ve okul askısını üreten panel işlevleri düştü;
-- ama `organizations.status` kolonu ve G43 K1 süzgeci (okul 'active' değilse üyelik
-- dalı kapanır: current_org_ids, current_role, ef_rol_baglami) ile G70 K3 kapısı
-- (org-agnostik current_guardian_child_ids / current_teacher_class_ids /
-- current_teacher_child_ids) KALIR (Y3 planı K-Y3-8). Bu süzgecin tüm iddiaları
-- silinen iki dosyadaydı: 92 Bölüm A (A1-A6, A8, A8b, A9) ve 118 Bölüm A (fikstür
-- sigortası + K3, 11 iddia). Bu dosyanın fikstürüne uyarlanarak buraya taşındı;
-- askı `reset role` altında doğrudan `update organizations set status` ile kurulur
-- ve bölüm sonunda okul yeniden 'active' yapılır. Taşınmayanlar: destek oturumu
-- muafiyeti iddiası (A7) ile bayrak / MFA faktörü / destek oturumu fikstürleri
-- (destek yüzeyi silindi (Y3-2a)). Askıdaki okulları listeleyen işlevin iddiaları
-- (K1-A5, K1-A6) işlevle birlikte kalktı (Y3-2a, 2026-11-14).
-- ════════════════════════════════════════════════════════════════════

-- Fikstür eki: askı okul bazlıdır, global değildir — sızıntı sigortası için ikinci
-- okul + kurucusu (Y5-4b: üyelik rolü teacher → owner; H2 ve H3 bu hesapla koşar).
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','12300000-0000-0000-0000-000000000004','authenticated','authenticated','owner-b-123@test.local', now());

insert into organizations (id, name, slug) values
  ('12300000-0000-0000-0000-000000000012','Okul 123 B','okul-123-b-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('12300000-0000-0000-0000-000000000012','12300000-0000-0000-0000-000000000004','owner','active');

insert into classes (id, organization_id, name, academic_year) values
  ('12300000-0000-0000-0000-000000000032','12300000-0000-0000-0000-000000000012','Sinif 123 B','2026-2027');


-- Fikstür sigortası: askıdan önce okul 123'te 1 çocuk var (boş küme totolojisi kapalı).
select results_eq(
  $$select count(*)::int from children where organization_id = '12300000-0000-0000-0000-000000000011'$$,
  array[1], 'askı sigortası: fikstür sonrası okul 123 children satır sayısı 1');

-- ── Okul 'active' iken taban (pozitif eşler) ───────────────────────────
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"12300000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select ok(
  exists(select 1 from public.current_org_ids() x where x = '12300000-0000-0000-0000-000000000011'::uuid),
  'askı K1-A1: okul aktifken üye current_org_ids()''te okulu görür (taban)');

-- Y5-2: "askı K3 (taban)" current_guardian_child_ids iddiası işlevle birlikte kalktı.

-- ── Okulu 'suspended' yap (superuser) ──────────────────────────────────
reset role;
update organizations set status = 'suspended'
  where id = '12300000-0000-0000-0000-000000000011';

-- K1: okul sahibi, okul askıdayken
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"12300000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is_empty(
  $$select x from public.current_org_ids() x where x = '12300000-0000-0000-0000-000000000011'::uuid$$,
  'askı K1-A2: okul askıda -> aynı üyenin current_org_ids() BOŞ');

select is_empty(
  $$select id from children where organization_id = '12300000-0000-0000-0000-000000000011'::uuid$$,
  'askı K1-A3: aynı üyenin children SELECT''i 0 satır (okul askıda -> current_org_ids dışında)');

select is(
  public.current_role('12300000-0000-0000-0000-000000000011'::uuid), null,
  'askı K1-A4: current_role(okul) NULL (okul askıda -> üyelik dalı geçersiz)');

-- K3: öğretmenler, okul askıdayken. Y5-2: veli iddiaları
-- (current_guardian_child_ids 0 satır, get_child_route_info yetkisiz) işlevlerle
-- birlikte kalktı. Y5-3: öğretmen yardımcıları düştüğü için öğretmen iddiaları
-- (askı 0 satır ×2, ikinci okul sızıntı sigortası) da kalktı; ikinci okul
-- fikstürü yerinde durur.

-- ── Okul askıda kalır (superuser) — ef_rol_baglami hedefi ──────────────
reset role;
update organizations set status = 'suspended'
  where id = '12300000-0000-0000-0000-000000000011';

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"12300000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}', true);

select is(
  public.ef_rol_baglami('12300000-0000-0000-0000-000000000011'::uuid),
  '{"role": null, "kaynak": null}'::jsonb,
  'askı K1-A8: ef_rol_baglami(askıdaki okul) üyelik dalı NULL rol döner (aal2 claim taşınır; MFA kapısı sabit açık, okul süzgeci tek belirleyici)');

-- ── Okulu tekrar 'active' yap (superuser) ──────────────────────────────
reset role;
update organizations set status = 'active'
  where id = '12300000-0000-0000-0000-000000000011';

-- K1-A8b (kontrol / ayırt edici): AYNI aal2 claim, AYNI kullanıcı, okul AKTİFKEN.
-- K1-A8'in beklediği `{"role":null,"kaynak":null}` değeri, üyelik dalı BOŞ kalınca
-- dönen değerle birebir aynıdır; K1-A8 tek başına "okul-aktif koşulu üyelik dalını
-- kapattı" ile "başka bir kapı dalı kapattı" senaryolarını AYIRT EDEMEZ. Bu iddia
-- yalnız okul durumunu ACTIVE'e çevirerek kontrol sağlar: üyelik dalı çalışmalı ve
-- kaynak='uyelik' dönmeli. (Y3-4a, 2026-11-14: MFA kapısı sabit açıktır; aal2 claim'i
-- ve iki iddia aynen kalır.)
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"12300000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}', true);

select is(
  public.ef_rol_baglami('12300000-0000-0000-0000-000000000011'::uuid),
  '{"role": "owner", "kaynak": "uyelik"}'::jsonb,
  'askı K1-A8b: aynı aal2 claim + okul AKTİF -> kaynak=uyelik (K1-A8''i ayırt eder: önceki NULL sonuç okul süzgecinden geliyordu)');

select set_config('request.jwt.claims','{"sub":"12300000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select ok(
  exists(select 1 from public.current_org_ids() x where x = '12300000-0000-0000-0000-000000000011'::uuid),
  'askı K1-A9: okul aktife dönünce üyenin current_org_ids()''i okulu tekrar içerir');

-- K3 pozitif eşler: okul yeniden aktif (Y5-2: veli eşi işlevle birlikte kalktı;
-- Y5-3: öğretmen eşleri yardımcılarla birlikte kalktı)

reset role;

-- ════════════════════════════════════════════════════════════════════
-- Y3-4a — e-posta doğrulama kapısı ve MFA politika katmanı söküldü (2026-11-14)
-- Migration: 20261112170000_y3_kimlik_mfa_eposta.sql. Altı üyelik yardımcısından G110 koşulu
-- (doğrulanmamış e-posta üyelikten düşer) LİTERAL SİLME ile kalktı; mfa_dogrulanmis_faktor_var()
-- sabit false döner (Y5 kalıntısı), satır içi MFA kapıları her zaman AÇIKTIR ve 80 tablodaki
-- mfa_aal2_kapisi politikası silindi (Y3-4a). Bölüm H (12 iddia): dosya
-- 141_g110_eposta_dogrulama_kapisi.sql silindi (Y3-4a); yaşayan nesnelere ait iddiaları buraya
-- taşındı. E1-E6: koşulun KALKTIĞININ pozitif kanıtı (e-postası doğrulanmamış hesap yine üyelik /
-- öğretmenlik / velilik alır). Koşulun kalkması bir GENİŞLEMEDİR: E1 (TAM küme eşitliği), E2'nin
-- ikinci yarısı (öteki okulda rol YOK) ve H2 (üyeliği olmayan kullanıcı BOŞ dal) başka okula
-- sızıntı olmadığının negatifidir. M1-M2: MFA yardımcısının ve politika katmanının sökümünün
-- pozitif kanıtı (faktörlü owner aal1'de de okur / üyelik dalını alır).
-- Fikstür: yukarıdaki bölümlerle AYNI hesaplar; doğrulanmamış e-posta ve faktör durumları bölüm
-- içinde kurulur, bölüm sonunda eski haline döner. Sıra kritik: H2 (faktörsüz kullanıcı) M1'den
-- ÖNCE gelir; faktör H8'den sonra silinir.
-- ════════════════════════════════════════════════════════════════════

-- ── E1-E6: iki hesabın e-postası doğrulanmamış (owner, veli; Y5-4b: öğretmen hesabı kalktı); aal claim'i YOK
update auth.users set email_confirmed_at = null
 where id in ('12300000-0000-0000-0000-000000000001',
              '12300000-0000-0000-0000-000000000003');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"12300000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq(
  $$select * from public.current_org_ids()$$,
  $$values ('12300000-0000-0000-0000-000000000011'::uuid)$$,
  'Y3-4a E1: e-postası doğrulanmamış owner current_org_ids() = {yalnız kendi okulu} (öteki okul kümede YOK)');

select is(
  array[public.current_role('12300000-0000-0000-0000-000000000011'::uuid),
        coalesce(public.current_role('12300000-0000-0000-0000-000000000012'::uuid), '(yok)')],
  array['owner', '(yok)'],
  'Y3-4a E2: e-postası doğrulanmamış owner kendi okulunda owner, öteki okulda rol YOK');

select is(
  public.ef_rol_baglami('12300000-0000-0000-0000-000000000011'::uuid),
  '{"role": "owner", "kaynak": "uyelik"}'::jsonb,
  'Y3-4a E3: e-postası doğrulanmamış owner ef_rol_baglami(okul) = ÜYELİK dalı (owner)');

-- Y5-3: E4 ve E5 (öğretmen current_teacher_class_ids / current_teacher_child_ids)
-- yardımcılarla birlikte kalktı.

-- Y5-2: E6 (veli current_guardian_child_ids) işlevle birlikte kalktı.

reset role;
update auth.users set email_confirmed_at = now()
 where id in ('12300000-0000-0000-0000-000000000001',
              '12300000-0000-0000-0000-000000000003');

-- ── H1-H8: ef_rol_baglami yapı, üyelik dalı ve açık aal2 kapısı (141'den taşındı; H7 pozitife döndü) ──
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"12300000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(
  public.ef_rol_baglami('12300000-0000-0000-0000-000000000011'::uuid),
  '{"role":"owner","kaynak":"uyelik"}'::jsonb,
  'Y3-4a H1: owner ef_rol_baglami(okul) = ÜYELİK dalı (owner)');

select set_config('request.jwt.claims','{"sub":"12300000-0000-0000-0000-000000000004","role":"authenticated"}', true);

select is(
  public.ef_rol_baglami('12300000-0000-0000-0000-000000000011'::uuid),
  '{"role":null,"kaynak":null}'::jsonb,
  'Y3-4a H2: okulda üyeliği olmayan kullanıcı (öteki okulun kurucusu) ef_rol_baglami(okul) = BOŞ dal');

select throws_ok($q$select public.ef_rol_baglami(null)$q$,
  'P0001', 'gecersiz_girdi', 'Y3-4a H3: ef_rol_baglami(null) -> gecersiz_girdi');

reset role;
select set_config('request.jwt.claims', '', true);

select ok(
  (select bool_and(p.prosecdef and p.provolatile = 's' and p.proconfig::text like '%search_path=public%')
   from pg_proc p where p.pronamespace = 'public'::regnamespace
     and p.proname in ('current_org_ids','current_role')),
  'Y3-4a H4: current_org_ids / current_role SECURITY DEFINER + STABLE + search_path=public KORUNDU');

select ok(
  (select bool_and(p.prosecdef and p.proconfig::text like '%search_path=public%')
   from pg_proc p where p.pronamespace = 'public'::regnamespace
     and p.proname = 'ef_rol_baglami'),
  'Y3-4a H5: ef_rol_baglami SECURITY DEFINER + search_path=public');

select function_privs_are('public','ef_rol_baglami', array['uuid'],
  'authenticated', array['EXECUTE']::name[],
  'Y3-4a H6: authenticated rolüne ef_rol_baglami için EXECUTE VAR (EF _shared/rol.ts tek round-trip)');

-- Geçici doğrulanmış TOTP faktörü (owner için) — H8'den sonra SİLİNİR.
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values ('12300000-0000-0000-0000-000000000061','12300000-0000-0000-0000-000000000001',
        'Test TOTP 123 owner','totp'::auth.factor_type,'verified'::auth.factor_status, now(), now(), 'GIZLI-123-OWNER');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"12300000-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- Y3-4a M1 (mfa_dogrulanmis_faktor_var() = false) Y5-1'de kalktı: işlev düştü.

select is(
  public.ef_rol_baglami('12300000-0000-0000-0000-000000000011'::uuid),
  '{"role":"owner","kaynak":"uyelik"}'::jsonb,
  'Y3-4a H7: DOĞRULANMIŞ faktörü olan owner aal1''de ÜYELİK dalını alır (MFA kapısı sabit açık)');

select results_eq(
  $$select count(*)::int from children where organization_id = '12300000-0000-0000-0000-000000000011'$$,
  array[1],
  'Y3-4a M2: doğrulanmış faktörlü owner aal1''de children satırlarını okur (sayı 1; MFA politikası yok)');

select set_config('request.jwt.claims','{"sub":"12300000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}', true);

select is(
  public.ef_rol_baglami('12300000-0000-0000-0000-000000000011'::uuid),
  '{"role":"owner","kaynak":"uyelik"}'::jsonb,
  'Y3-4a H8: AYNI owner aal2''de de ÜYELİK dalını alır (iki aal düzeyinde aynı sonuç)');

reset role;
select set_config('request.jwt.claims', '', true);
delete from auth.mfa_factors where id = '12300000-0000-0000-0000-000000000061';

-- ── H9-H12: okul kurucusunun organizations kolon kilidi (141'den taşındı). K4: H9 / H10 negatiflerinin
--    pozitif eşi H11 (izinli kolon yazılabilir). ──────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"12300000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $q$update organizations set status = 'suspended'
      where id = '12300000-0000-0000-0000-000000000011'$q$,
  '42501', null,
  'Y3-4a H9: kolon kilidi — okul owner i organizations.status u YAZAMAZ (askıdaki okul kendini active yapamaz)');

select throws_ok(
  $q$update organizations set slug = 'okul-123-yeni'
      where id = '12300000-0000-0000-0000-000000000011'$q$,
  '42501', null,
  'Y3-4a H10: kolon kilidi — okul owner i organizations.slug u YAZAMAZ (slug negatifi)');

select lives_ok(
  $q$update organizations set city = 'Ankara'
      where id = '12300000-0000-0000-0000-000000000011'$q$,
  'Y3-4a H11: kolon kilidi — okul owner i izinli kolonu (city) YAZABİLİR — regresyon yok');

reset role;
select set_config('request.jwt.claims', '', true);

select is(has_column_privilege('anon', 'public.organizations', 'status', 'UPDATE'), false,
  'Y3-4a H12: kolon kilidi — anon da organizations.status u YAZAMAZ (ACL katmanı)');

select * from finish();
rollback;

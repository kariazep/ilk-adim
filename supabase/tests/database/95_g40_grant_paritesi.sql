-- G40 Task 1 (docs/plans/40-grant-paritesi.md) — kalıcı ACL bekçisi.
-- Kaynak migration: 20260828260000_g40_grant_paritesi.sql.
-- Spec §4.2 (9 iddia grubu) + §9 (kabul kriterleri).
--
-- Dosya numarasi 95: 92-94 araligi G41+ (AP5) icin bilincli olarak bos birakilmisti;
-- REVIZYON (G43, 2026-09-01) — 92 Paket 1'de (92_g43_guvenlik_cekirdegi.sql — silindi (Y3-1)), 93
-- Paket 2'de (93_g43_liste_rpc.sql — silindi (Y3-1)) kullanildi; 94 sonradan kullanildi ve Y3-2a'da silindi. ACL bekcileri
-- 95+ blogunda toplanir (spec §4.2 dosya adi).
--
-- GRUP ↔ ASSERT eslemesi (disaridan atif "assert #N" bicimiyle yapilir; spec
-- §4.2'nin iddia GRUBU numarasi parantez icinde verilir):
--   G1=#1..#4 · G2=#5,#6,#7 · G3=#8..#13 · G4=#14..#18 · G5=#19,#20 ·
--   G6=#21,#22 · G7=#23,#24 · G8=#25,#26 · C1 kaydi=#27 · G10=#28..#30 · G9=#31..#35
--   (Y4-2, 2026-11-18: G10 nokta atisi eklendi; G9 dosya sonunda kalmak zorunda oldugundan
--   G10 ondan ONCE yazildi ve G9'un assert numaralari #28..#32 -> #31..#35 kaydi.)
--
-- ⚠ Katman A YALNIZ `for role postgres` icin yazilabilir; `supabase_admin` sahipli
--   pg_default_acl girdileri (public semasinda UCU DE MEVCUTTUR ve anon/authenticated
--   tam hak tasir) postgres tarafindan DEGISTIRILEMEZ. Bu yuzden Katman A'nin tek
--   on kosulu "public'te supabase_admin sahipli nesne YOK"tur; asagidaki iki assert
--   (#3, #4) o on kosulu KALICI olarak kilitler (spec §2.4 + §7 sahiplik prob'u).
--
-- ⚠ NEDEN pgTAP'ın `function_privs_are`/`table_privs_are` KULLANILMADI:
--   ikisi de ETKİN yetkiyi ölçer (`has_*_privilege`) ve PUBLIC / doğrudan grant
--   / rol üyeliği ayrımını YAPAMAZ. Bu bekçi `aclexplode` + `pg_default_acl`
--   üzerinden KÜME EŞİTLİĞİ kurar; `anon` ve `PUBLIC` iddiaları ayrıca
--   `has_*_privilege` ile ÇİFT ÖLÇÜLÜR (grup içi "cift olcum" assert'leri).
--
-- ⚠ NULL-GÜVENLİ KALIP — BAĞLAYICI: `aclexplode(NULL)` SIFIR satır döner, ama
--   NULL `proacl`/`relacl` "hiç grant yok" DEĞİL "hard-wired varsayılan"
--   demektir ve fonksiyonlarda o varsayılan PUBLIC EXECUTE'tur. Bu yüzden her
--   sorguda `coalesce(p.proacl, acldefault('f'::"char", p.proowner))` /
--   `coalesce(c.relacl, acldefault((case when c.relkind='S' then 's' else 'r'
--   end)::"char", c.relowner))` kullanılır. `"char"` cast'ı `case … end` ifadesinde
--   ZORUNLUDUR (o ifade `text` döner; tek overload `acldefault("char", oid)`'dir).
--   Düz literalde (`acldefault('f', …)`) cast'sız da çalışır; tutarlılık için her
--   yerde yazılır.
--
-- ⚠ KÖR-TARAMA SİGORTALARI (K4 kuralı): katalog tarayan her assert'in yanında
--   taranan kümenin BOŞ OLMADIĞINI kanıtlayan bir eş assert vardır
--   (assert #2, #20, #22, #24) — "vakumsal doğru" yeşil üretilemez.
--
-- ⚠ GRUP 9 (Katman A hassasiyet kanıtı) `public` şemasında GEÇİCİ tablo/
--   sequence/fonksiyon YARATIR. Dosya `begin; … rollback;` sarmalı olduğu için
--   kalıcı şemaya sızmaz; yine de blok sonunda açıkça DROP edilir. Grup 9
--   dosyanın SONUNDA olmak ZORUNDADIR: yeni fonksiyon PUBLIC EXECUTE ile
--   doğduğu için daha önce gelseydi assert #14'ü (spec §4.2 iddia grubu 4) kırardı.
--
-- ⚠ assert #10 sabit 7-tablo listesidir — yeni bir tablo eklendiğinde bilinçli
--   olarak KIRMIZIYA döner; migration'ın açık grant kararıyla liste güncellenir.
--
-- Kalıp/stil emsali: 68_g26_erisim_grant.sql (assert adları ASCII Türkçe,
-- sağ kenarda `-- N` numaralandırması, K4 beyanı).

begin;
create extension if not exists pgtap with schema extensions;
select plan(35); -- Y4-2: 32 -> 35 — GRUP 10 (guardian_meeting_notes + iki RPC nokta atisi, 3 assert)

-- ════════════════════════════════════════════════════════════════════
-- GRUP 1 — pg_default_acl (Katman A'nin katalog kaniti)
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int
     from pg_default_acl d, aclexplode(d.defaclacl) a
    where d.defaclrole = 'postgres'::regrole
      and d.defaclnamespace = 'public'::regnamespace
      and a.grantee in ('anon'::regrole::oid, 'authenticated'::regrole::oid)),
  0,
  'default ACL: pg_default_acl(postgres, public) r/f/S girdilerinde anon/authenticated grantee YOK');   -- 1

select is(
  (select count(*)::int
     from pg_default_acl d
    where d.defaclrole = 'postgres'::regrole
      and d.defaclnamespace = 'public'::regnamespace),
  3,
  'kor-tarama sigortasi: pg_default_acl(postgres, public) r/f/S ucu de VAR (bos kumeden gecmiyor)');    -- 2

select is(
  (select count(*)::int
     from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r','p','v','m','f','S')
      and pg_get_userbyid(c.relowner) <> 'postgres'),
  0,
  'Katman A on kosulu: public semasindaki TUM tablo/view/sequence in sahibi postgres (supabase_admin sahipli nesne YOK)'); -- 3

select is(
  (select count(*)::int
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and pg_get_userbyid(p.proowner) <> 'postgres'),
  0,
  'Katman A on kosulu: public semasindaki TUM fonksiyonlarin sahibi postgres');                        -- 4

-- ════════════════════════════════════════════════════════════════════
-- GRUP 2 — anon: public semasinda tablo hakki YOK (Y2-4)
-- ════════════════════════════════════════════════════════════════════
select is(
  (select coalesce(string_agg(c.relname || ':' || a.privilege_type, ', '
                              order by c.relname, a.privilege_type), '(bos)')
     from pg_class c,
          aclexplode(coalesce(c.relacl,
                     acldefault((case when c.relkind = 'S' then 's' else 'r' end)::"char", c.relowner))) a
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r','p','v','m','f','S')
      and a.grantee = 'anon'::regrole::oid),
  '(bos)',
  'anon: public semasinda TABLO-SEVIYESI tablo/view/sequence hakki YOK (kolon-seviyesi: assert #9)'); -- 5

select is(
  (select count(*)::int
     from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r','p','v','m','f')
      and has_table_privilege('anon', c.oid, 'SELECT')),
  0,
  'cift olcum: anon in SELECT edebildigi public tablo/view YOK');                                       -- 6

select is(
  (select count(*)::int
     from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r','p','v','m','f')
      and (has_table_privilege('anon', c.oid, 'SELECT')
        or has_table_privilege('anon', c.oid, 'INSERT')
        or has_table_privilege('anon', c.oid, 'UPDATE')
        or has_table_privilege('anon', c.oid, 'DELETE'))),
  0,
  'cift olcum (negatif): anon in ETKIN tablo hakki tasidigi public tablo YOK');                         -- 7

-- ════════════════════════════════════════════════════════════════════
-- GRUP 3 — authenticated: yalniz SELECT + 11 kalemlik yazma izin listesi
-- ════════════════════════════════════════════════════════════════════
select is(
  (select coalesce(string_agg(t.satir, ' | ' order by t.satir), '(bos)')
     from (select c.relname || ':' || string_agg(a.privilege_type, ',' order by a.privilege_type) as satir
             from pg_class c,
                  aclexplode(coalesce(c.relacl, acldefault('r'::"char", c.relowner))) a
            where c.relnamespace = 'public'::regnamespace
              and c.relkind in ('r','p','v','m','f')
              and a.grantee = 'authenticated'::regrole::oid
              and a.privilege_type in ('INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN')
            group by c.relname) t),
  'announcement_templates:DELETE,INSERT | announcements:INSERT,UPDATE | attendance:INSERT,UPDATE | class_teachers:DELETE,INSERT | classes:INSERT,UPDATE | daily_reports:INSERT,UPDATE | events:DELETE,INSERT,UPDATE | locations:INSERT,UPDATE',
  'authenticated: tablo-seviyesi yazma haklari TAM OLARAK 8 kalemlik izin listesi (Y5-4: user_locations dustu, 9 -> 8)'); -- 8

select is(
  (select coalesce(string_agg(c.relname || ':' || att.attname || ':' || a.grantee::regrole::text
                              || ':' || a.privilege_type, ', '
                              order by c.relname, att.attname, a.grantee::regrole::text, a.privilege_type), '(bos)')
     from pg_attribute att
     join pg_class c on c.oid = att.attrelid,
          aclexplode(att.attacl) a
    where c.relnamespace = 'public'::regnamespace
      and att.attacl is not null
      -- anon/PUBLIC icin HER ayricalik turu (SELECT DAHIL) taranir: kolon-seviyesi
      -- SELECT grant'i assert #5 (relacl) ve assert #7 (has_table_privilege) tarafindan
      -- GORULMEZ; kapali liste iddiasinin tek kapisi burasidir.
      and ((a.grantee in (0, 'anon'::regrole::oid))
        or (a.grantee = 'authenticated'::regrole::oid
            and a.privilege_type in ('INSERT','UPDATE','DELETE','REFERENCES')))),
  'organizations:address:authenticated:UPDATE, organizations:city:authenticated:UPDATE, organizations:logo_url:authenticated:UPDATE, organizations:name:authenticated:UPDATE, organizations:phone:authenticated:UPDATE, organizations:principal_name:authenticated:UPDATE, profiles:full_name:authenticated:UPDATE',
  'kolon-seviyesi yazma: anon/PUBLIC HIC yok (SELECT DAHIL); authenticated TAM OLARAK organizations(6) + profiles(full_name)'); -- 9

-- Liste tarihcesi: 11 -> 10 (Y2-4), -> 9 (Y3-2a), -> 8 (Y3-3), -> 7 (Y3-4a), -> 6 (Y4-10); dusen tablolar ilgili kosularin migration'larinda.
select is(
  (select coalesce(string_agg(c.relname, ', ' order by c.relname), '(bos)')
     from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r','p','v','m','f')
      and not has_table_privilege('authenticated', c.oid, 'SELECT')),
  'drivers, guardians, lottery_entry_secrets, lottery_secrets, payments, purge_queue',
  'authenticated: tablo-seviyesi SELECT i OLMAYAN 6 tablo (3 kolon-maskeli + 1 tamamen kapali + 2 gizli kura tablosu)'); -- 10

select is(
  has_table_privilege('authenticated', 'public.children', 'INSERT'),
  false,
  'cift olcum (negatif): authenticated children a DOGRUDAN INSERT edemez (yol yalniz DEFINER RPC)');    -- 11

select is(
  has_column_privilege('authenticated', 'public.organizations', 'status', 'UPDATE'),
  false,
  'cift olcum (kolon kilidi): authenticated organizations.status u YAZAMAZ (G38 kilidi korundu)');      -- 12

select is(
  has_column_privilege('authenticated', 'public.organizations', 'name', 'UPDATE'),
  true,
  'cift olcum (kolon kilidi pozitif esi): authenticated organizations.name i YAZABILIR (kunye)');       -- 13

-- ════════════════════════════════════════════════════════════════════
-- GRUP 4 — fonksiyon EXECUTE: PUBLIC 0 + anon TAM OLARAK 2
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int
     from pg_proc p,
          aclexplode(coalesce(p.proacl, acldefault('f'::"char", p.proowner))) a
    where p.pronamespace = 'public'::regnamespace
      and a.grantee = 0
      and a.privilege_type = 'EXECUTE'),
  0,
  'PUBLIC sozde-rolu: public semasinda EXECUTE tasiyan fonksiyon YOK (NULL proacl DAHIL)');             -- 14

select is(
  (select coalesce(string_agg(p.oid::regprocedure::text, ', ' order by p.oid::regprocedure::text), '(bos)')
     from pg_proc p,
          aclexplode(coalesce(p.proacl, acldefault('f'::"char", p.proowner))) a
    where p.pronamespace = 'public'::regnamespace
      and a.grantee = 'anon'::regrole::oid
      and a.privilege_type = 'EXECUTE'),
  'role_can(text,text)',
  'anon: DOGRUDAN EXECUTE TAM OLARAK bir fonksiyonda (policy fonksiyonu - spec §2.1 kasitli, PII yok; Y5-1: davet on izlemesi get_invitation_preview dustu)'); -- 15

select is(
  (select count(*)::int
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and has_function_privilege('anon', p.oid, 'EXECUTE')),
  1,
  'cift olcum: anon in ETKIN EXECUTE tasidigi public fonksiyon sayisi = 1 (Y5-1: get_invitation_preview dustu)'); -- 16

select is(
  has_function_privilege('anon', 'public.role_can(text,text)', 'EXECUTE'),
  true,
  'cift olcum (ISTISNA): anon role_can i cagirabilir - ~44 policy dogrudan cagirir, aksi halde 42501'); -- 17

select is(
  has_function_privilege('anon', 'public.save_daily_reports(jsonb)', 'EXECUTE'),
  false,
  'cift olcum (negatif): anon save_daily_reports i CAGIRAMAZ (56 sizintili fonksiyon kapandi)');        -- 18

-- ════════════════════════════════════════════════════════════════════
-- GRUP 5 — sequence: anon/authenticated/PUBLIC sifir hak
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int
     from pg_class c,
          aclexplode(coalesce(c.relacl, acldefault('s'::"char", c.relowner))) a
    where c.relnamespace = 'public'::regnamespace
      and c.relkind = 'S'
      and a.grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid)),
  0,
  'sequence: public semasindaki sequence larda anon/authenticated/PUBLIC hakki YOK');                   -- 19

select cmp_ok(
  (select count(*)::int from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'S'),
  '>', 0,
  'kor-tarama sigortasi: public semasinda en az bir sequence VAR (bos kumeden gecmiyor)');              -- 20

-- ════════════════════════════════════════════════════════════════════
-- GRUP 6 — service_role nokta atisi (12 RPC-ici yardimci — G41 Gorev 4
-- duzeltme turu 1, B6: 20260829120000_g41_motor.sql'in yedi fonksiyonu
-- BÖLÜM B4'un AYNI "dar durus" kalibina eklendi, 5→12; G41 Gorev 5:
-- 20260829130000_g41_motor_dagitim.sql'in g41_assignment_text'i eklendi,
-- 12→13; Y2-2: effective_feature(uuid,text) düşürüldü, 13→12)
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.oid::regprocedure::text in ('lottery_shuffle(uuid[],bytea)',
                                        'cancel_attendance_alert(jsonb)','save_alert_rules(jsonb)',
                                        'save_alert_template(jsonb)','g41_months(date,date)',
                                        'g41_json_string_encode(text)','g41_canonical_json(jsonb)',
                                        'g41_tier_seed(bytea,text,integer)','g41_payload_text(jsonb)',
                                        'g41_result_text(jsonb)','lottery_engine(jsonb,jsonb,bytea)',
                                        'g41_assignment_text(jsonb)')
      and has_function_privilege('service_role', p.oid, 'EXECUTE')),
  0,
  'service_role: 12 RPC-ici yardimcinin HICBIRINDE EXECUTE yok (dar durus)');                           -- 21

select is(
  (select count(*)::int
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.oid::regprocedure::text in ('lottery_shuffle(uuid[],bytea)',
                                        'cancel_attendance_alert(jsonb)','save_alert_rules(jsonb)',
                                        'save_alert_template(jsonb)','g41_months(date,date)',
                                        'g41_json_string_encode(text)','g41_canonical_json(jsonb)',
                                        'g41_tier_seed(bytea,text,integer)','g41_payload_text(jsonb)',
                                        'g41_result_text(jsonb)','lottery_engine(jsonb,jsonb,bytea)',
                                        'g41_assignment_text(jsonb)')),
  12,
  'kor-tarama sigortasi: 12 yardimci fonksiyonun ONUCU DE var (imza degisirse bu assert kirmizi doner)'); -- 22

-- ════════════════════════════════════════════════════════════════════
-- GRUP 7 — TRUNCATE regresyonu (G26 bekcisinin ACL ikizi)
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int
     from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r','p')
      and (has_table_privilege('anon', c.oid, 'TRUNCATE')
        or has_table_privilege('authenticated', c.oid, 'TRUNCATE'))),
  0,
  'TRUNCATE: hicbir public tabloda anon/authenticated TRUNCATE hakki YOK');                             -- 23

select cmp_ok(
  (select count(*)::int from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')),
  '>', 0,
  'kor-tarama sigortasi: public semasinda en az bir tablo VAR (assert #23 bos kumeden gecmiyor)');      -- 24

-- ════════════════════════════════════════════════════════════════════
-- GRUP 8 — policy fonksiyonlari: authenticated DOGRUDAN EXECUTE kilidi
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int
     from pg_proc p,
          aclexplode(coalesce(p.proacl, acldefault('f'::"char", p.proowner))) a
    where p.pronamespace = 'public'::regnamespace
      and a.grantee = 'authenticated'::regrole::oid
      and a.privilege_type = 'EXECUTE'
      and p.oid::regprocedure::text in ('role_can(text,text)','"current_role"(uuid)','current_org_ids()',
                                        'current_location_ids(uuid)')),
  4,
  'policy fonksiyonlari: 4 unde de authenticated DOGRUDAN EXECUTE u VAR (G40 olcumunde 209 policy bu grantla ayakta; Y3-2a: liste 12 -> 11; Y3-4a: liste 11 -> 10; Y5-2: current_guardian_child_ids, guardian_sees_class_on, current_org_yonetim_ids dustu, liste 10 -> 7; Y5-3: current_teacher_child_ids, current_teacher_class_ids dustu, liste 7 -> 5; Y5-4: user_can_access_location dustu, liste 5 -> 4)'); -- 25

select is(
  has_function_privilege('authenticated', 'public.current_org_ids()', 'EXECUTE'),
  true,
  'cift olcum: authenticated current_org_ids i cagirabilir (politika islevi; Y3-4a: mfa_dogrulanmis_faktor_var politika islevi olmaktan cikti, #25 listesinden dustu)');   -- 26

-- ════════════════════════════════════════════════════════════════════
-- C1 KAYDI — storage {public} policy zincirinin bilincli kenar durumu
-- (inceleme A-C1; teknik-mimari.md §4.6). storage.objects uzerindeki 13
-- {public} rollu policy yalniz role_can'e DEGIL, asagidaki iki public
-- fonksiyonuna ("current_role", current_org_ids) da baglidir (o tarihte dort:
-- current_guardian_child_ids Y5-2'de, current_teacher_child_ids Y5-3'te
-- silindi); bunlar anon'dan alindigi icin anon'un
-- storage.objects sorgusu "bos kume" yerine 42501 ile COKER. Bugun
-- uygulamada anon'un storage sorgusu YOKTUR (getPublicUrl istemci-taraflidir)
-- — bu assert o kabulun KALICI kaydidir; deger 0 degilse istisna genisletilmis
-- demektir ve §4.6 metni ile kabul kriteri (anon EXECUTE = 2) guncellenmelidir.
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.oid::regprocedure::text in ('"current_role"(uuid)','current_org_ids()')
      and has_function_privilege('anon', p.oid, 'EXECUTE')),
  0,
  'C1 KAYDI: storage {public} policy fonksiyonlari anon a KAPALI - anon in storage.objects sorgusu 42501 ile coker (bilincli; teknik-mimari.md 4.6)'); -- 27

-- ════════════════════════════════════════════════════════════════════
-- GRUP 10 — Y4-2 nokta atisi (20261118100000_y4_gorusme_notlari.sql).
-- Yeni tablo guardian_meeting_notes yalniz SELECT grant'i aldigi icin #8
-- (yazma izin listesi) ve #10 (SELECT'siz tablolar) listelerine GIRMEZ; iki
-- yeni RPC uclu revoke + authenticated grant'i aldigi icin #14/#15/#16
-- degismez. Bu grup o kararlarin acik kaydidir: tablo-seviyesi hak TAM OLARAK
-- SELECT, iki RPC'de dogrudan EXECUTE YALNIZ authenticated'da (PUBLIC/anon yok).
-- ════════════════════════════════════════════════════════════════════
select is(
  (select coalesce(string_agg(a.grantee::regrole::text || ':' || a.privilege_type, ', '
                              order by a.grantee::regrole::text, a.privilege_type), '(bos)')
     from pg_class c,
          aclexplode(coalesce(c.relacl, acldefault('r'::"char", c.relowner))) a
    where c.oid = 'public.guardian_meeting_notes'::regclass
      and a.grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid)),
  'authenticated:SELECT',
  'Y4-2 guardian_meeting_notes: anon/authenticated/PUBLIC tablo hakki TAM OLARAK authenticated:SELECT (yazma yalniz RPC)'); -- 28

select is(
  has_table_privilege('authenticated', 'public.guardian_meeting_notes', 'INSERT')
  or has_table_privilege('authenticated', 'public.guardian_meeting_notes', 'UPDATE')
  or has_table_privilege('authenticated', 'public.guardian_meeting_notes', 'DELETE'),
  false,
  'cift olcum (negatif): authenticated guardian_meeting_notes a DOGRUDAN INSERT/UPDATE/DELETE edemez'); -- 29

select is(
  (select coalesce(string_agg(p.oid::regprocedure::text || ':' || coalesce(nullif(a.grantee::regrole::text, '-'), 'PUBLIC'), ', '
                              order by p.oid::regprocedure::text), '(bos)')
     from pg_proc p,
          aclexplode(coalesce(p.proacl, acldefault('f'::"char", p.proowner))) a
    where p.oid in ('public.save_guardian_meeting_note(uuid,jsonb)'::regprocedure,
                    'public.delete_guardian_meeting_note(uuid,uuid)'::regprocedure,
                    -- Y4-3 (20261118110000_y4_mazeret_kvkk_kayit.sql): yeni record_kvkk_request
                    -- ayni kalipla (uclu revoke + authenticated grant) listeye girdi. to_regprocedure:
                    -- islev yokken NULL doner, iddia kirmizi kalir (dosya cokmez).
                    to_regprocedure('public.record_kvkk_request(uuid,uuid,uuid,text,text,text)'))
      and a.grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid)
      and a.privilege_type = 'EXECUTE'),
  'delete_guardian_meeting_note(uuid,uuid):authenticated, record_kvkk_request(uuid,uuid,uuid,text,text,text):authenticated, save_guardian_meeting_note(uuid,jsonb):authenticated',
  'Y4-2 iki RPC + Y4-3 record_kvkk_request: dogrudan EXECUTE YALNIZ authenticated da (PUBLIC/anon YOK — G40 uclu revoke)');        -- 30

-- ════════════════════════════════════════════════════════════════════
-- GRUP 9 — Katman A hassasiyet kaniti (gecici nesneler; rollback ile silinir)
-- ════════════════════════════════════════════════════════════════════
create table public.g40_hassasiyet_tablo (id integer primary key);
create sequence public.g40_hassasiyet_seq;
create function public.g40_hassasiyet_fn() returns integer
  language sql immutable
  set search_path = ''
  as $g40$ select 40 $g40$;

select is(
  (select count(*)::int
     from pg_class c, aclexplode(coalesce(c.relacl, acldefault('r'::"char", c.relowner))) a
    where c.oid = 'public.g40_hassasiyet_tablo'::regclass
      and a.grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid)),
  0,
  'Katman A: YENI dogan tabloda anon/authenticated/PUBLIC hakki YOK (kimse erisemez dogar)');           -- 31

select is(
  has_table_privilege('authenticated', 'public.g40_hassasiyet_tablo', 'SELECT'),
  false,
  'cift olcum: YENI dogan tabloyu authenticated SELECT EDEMEZ (acik grant zorunlu)');                   -- 32

select is(
  (select count(*)::int
     from pg_class c, aclexplode(coalesce(c.relacl, acldefault('s'::"char", c.relowner))) a
    where c.oid = 'public.g40_hassasiyet_seq'::regclass
      and a.grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid)),
  0,
  'Katman A: YENI dogan sequence de anon/authenticated/PUBLIC hakki YOK');                              -- 33

select is(
  (select count(*)::int
     from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f'::"char", p.proowner))) a
    where p.oid = 'public.g40_hassasiyet_fn()'::regprocedure
      and a.grantee = 0 and a.privilege_type = 'EXECUTE'),
  1,
  'Katman A NO-OP kaniti: YENI fonksiyon PUBLIC EXECUTE ile dogar (default privileges kaldiramaz)');    -- 34

select is(
  has_function_privilege('anon', 'public.g40_hassasiyet_fn()', 'EXECUTE'),
  true,
  'Katman A NO-OP sonucu: YENI fonksiyonu anon PUBLIC uzerinden cagirir - assert #14 bunu kirmizi yapar'); -- 35

drop function public.g40_hassasiyet_fn();
drop sequence public.g40_hassasiyet_seq;
drop table public.g40_hassasiyet_tablo;

select * from finish();
rollback;

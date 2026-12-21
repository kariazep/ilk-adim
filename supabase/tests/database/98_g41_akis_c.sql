-- G41 Görev 9 — tören RPC'si `lottery_draw`. Kaynak: docs/superpowers/specs/
-- 2026-08-27-kura-v2-design.md §3, §4.1, §4.6, §4.7, §5.0, §5.4;
-- .superpowers/sdd/2026-08-27-g41-kura-v2/task-9-brief.md.
--
-- "_a"/"_b"/"_c" adlandırması AYNEN (96_g41_sema_a/b, 98_g41_akis_a/b emsali)
-- — bu dosya AYRI, kendi fikstürleriyle (org C1, prefix 'c1…') izole bir
-- dosyadır (98_g41_akis_a '98…', 98_g41_akis_b '99…' kullanıyor — çakışma
-- YOK).
--
-- Kapsam: aktör kapı negatifleri (rol/lokasyon/uydurma actor — actor_id
-- parametreli g41_actor_role/g41_actor_location_ids ikizleri) + org kapıları
-- (abonelik_yok/ozellik_yok/kura_bulunamadi ×2/gecersiz_girdi — düzeltme
-- turu 1, B1), durum makinesi ×3 (draft/drawn/approved → gecersiz_durum/
-- kura_kilitli/kura_onaylandi), toren_saati_gelmedi, beacon dalları
-- (geçersiz hex, beacon_suresi_dolmadi, salon_gerekli, entropi biçim hatası,
-- entropisiz salon_entropy_method — düzeltme turu 1, B4), drand mutlu yolu
-- (sabit 96-hex imza — gerçek drand quicknet round 1000000), drand+entropi
-- BİRLİKTE (düzeltme turu 1, B7a), salon mutlu yolu (entropi+yöntem+
-- beacon_error alanı — düzeltme turu 1, B5), ÇOK-GRUPLU çekim (düzeltme
-- turu 1, B7b), sonuç satırları (rank sürekliliği/dogrudan/havuz karışımı/
-- reserve class_id NULL — B7e, applications.status senkronu), reveal
-- kolonları (seed/beacon_randomness/mix_seed formülü/public_until/stage/
-- draw_failed_at sıfırlama — düzeltme turu 1, B8 — bağımsız yeniden hesap),
-- result_hash/assignment_hash'in `lottery_engine`in KENDİSİYLE bağımsız
-- yeniden üretimi, payload↔lottery_entries bütünlük denetimi (düzeltme turu
-- 1, B2), motorun gecersiz_payload'ının yüzeye çıkışı (düzeltme turu 1,
-- B7c), constraint_relaxed/kapasite_bolme yazım yolu (düzeltme turu 1,
-- B7d), olay dizisi alan-bazlı + seq devamlılığı (LİTERAL karşılaştırma —
-- düzeltme turu 1, B6 totoloji düzeltmesi), unmet satırı (tercih_sinif —
-- deterministik kurgu, aşağıdaki başlık notu), drawn kurada ikinci draw →
-- kura_kilitli, audit_log, ACL (yalnız service_role), PII kapısı (dosya
-- sonunda, 98b BÖLÜM M kalıbı AYNEN).
--
-- "happy" kurgu notu (deterministik unmet — shuffle'dan BAĞIMSIZ): iki sınıf
-- (cA kapasite 1, cB kapasite 20; class_ids sırası [cA, cB]). A1 (dogrudan,
-- tercihsiz) HER ZAMAN rank 1 (dağıtımda İLK işlenir) → skor eşitliğinde
-- `class_ids` sırası kazanır → cA'yı TEK BAŞINA doldurur (kapasite 1). A2
-- (havuz, sibling+SE, cA'yı TERCİH EDER) ve A3 (havuz, sibling, tercihsiz)
-- tier1'de (priority_tiers[0]="sibling") ikisi de asıl çekilir (kalan_asil=
-- quota3-direct1=2, iki tekil bilet tam sığar) — HANGİSİ rank2/rank3 olursa
-- olsun, cA A1 sonrası ZATEN DOLU olduğundan A2 ZORUNLU cB'ye düşer →
-- `tercih_sinif` unmet'i shuffle SIRASINDAN BAĞIMSIZ garantilenir (A3'ün
-- tercihi yok, unmet üretmez). A4/A5 (havuz, tercihsiz, sibling YOK) rest
-- tier'de (tier2); kalan_asil=0 olduğundan ikisi de yedek kuyruğuna düşer,
-- reserve_count=1 → biri reserve, diğeri waitlisted (SET düzeyinde, hangisi
-- şuffle'a bağlı — mühür tekniği 17_kura_rpc.sql'in (artık sökülen v1
-- dosyası) "küme üyeliği" ilkesinin AYNEN devamı).

begin;
create extension if not exists pgtap with schema extensions;
select plan(101); -- Y5-4b: 101→101 — yalnız fikstür (teacher T üyeliği kalktı; 5 üyeliksiz T ile kalır) · Y2-2: 103→101 — "org C1x (abonelik yok) owner'i draw cagiramaz" (abonelik_yok) ve "org C1y (starter, lottery:false) owner'i draw cagiramaz" (ozellik_yok) iddiaları kalktı (abonelik ve özellik kapıları söküldü)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum — Org C1 (pro, active, lottery:true): owner O, admin K (Y5-4'ten
-- beri iki kampüsü de görür), üyeliksiz hesap T (Y5-4b: teacher üyeliği kalktı).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaacc1-0000-0000-0000-000000000001','authenticated','authenticated','owner-c1@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbcc1-0000-0000-0000-000000000001','authenticated','authenticated','admin-c1@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','ccccccc1-0000-0000-0000-000000000001','authenticated','authenticated','teacher-c1@test.local', now()),
  -- B1 (düzeltme turu 1, kontrolör kararı) — abonelik_yok/ozellik_yok
  -- kapılarının draw'ın KENDİ actor_id yolunda da (98_g41_akis_a.sql'in
  -- save_lottery için kurduğu B/C org kalıbı AYNEN) sınanması için.
  ('00000000-0000-0000-0000-000000000000','dddddcc1-0000-0000-0000-000000000001','authenticated','authenticated','owner-c1x@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeeeecc1-0000-0000-0000-000000000001','authenticated','authenticated','owner-c1y@test.local', now());

insert into organizations (id, name, slug) values
  ('c1101010-1010-1010-1010-101010101011','Okul C1','okul-c1-test'),
  ('c1101010-1010-1010-1010-101010101012','Okul C1x','okul-c1x-test'),
  ('c1101010-1010-1010-1010-101010101013','Okul C1y (starter)','okul-c1y-test');

create temporary table t_c1_loc (name text primary key, id uuid);
insert into t_c1_loc values ('merkez', (select id from locations where organization_id = 'c1101010-1010-1010-1010-101010101011' limit 1));

insert into locations (id, organization_id, name) values
  ('c1201010-1010-1010-1010-101010101012','c1101010-1010-1010-1010-101010101011','Kampus2 C1');
insert into t_c1_loc values ('kampus2', 'c1201010-1010-1010-1010-101010101012');
grant select on t_c1_loc to authenticated;

insert into organization_members (organization_id, user_id, role, status) values
  ('c1101010-1010-1010-1010-101010101011','aaaaacc1-0000-0000-0000-000000000001','owner','active'),
  ('c1101010-1010-1010-1010-101010101011','bbbbbcc1-0000-0000-0000-000000000001','admin','active'),
  ('c1101010-1010-1010-1010-101010101012','dddddcc1-0000-0000-0000-000000000001','owner','active'),
  ('c1101010-1010-1010-1010-101010101013','eeeeecc1-0000-0000-0000-000000000001','owner','active');

-- Y5-4: T ve K için kampüs atama satırları (user_locations) kalktı — tablo
-- yok. K okulun BÜTÜN kampüslerini görür. Y5-4b: T'nin teacher üyeliği kalktı;
-- T hesabı üyeliksiz kalır (yalnız 5'teki actor_id kapısında kullanılır).

-- ── Sınıflar (Merkez) ────────────────────────────────────────────────
insert into classes (id, organization_id, name, academic_year, capacity, location_id) values
  ('c1301010-0000-0000-0000-000000000001','c1101010-1010-1010-1010-101010101011','C1 cA','2088-2089',1,(select id from t_c1_loc where name='merkez')),
  ('c1301010-0000-0000-0000-000000000002','c1101010-1010-1010-1010-101010101011','C1 cB','2088-2089',20,(select id from t_c1_loc where name='merkez')),
  ('c1301010-0000-0000-0000-000000000003','c1101010-1010-1010-1010-101010101011','C1 cSalon','2089-2090',20,(select id from t_c1_loc where name='merkez'));

-- ── Başvurular — "happy" havuzu (2088-2089) ────────────────────────────
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, lottery_position, position_reason_code, age_group_key_override, special_education,
  consent_health_data, preferred_class_ids, priority_flags
) values
  ('c1401010-0000-0000-0000-000000000001','c1101010-1010-1010-1010-101010101011','2088-2089','C1','Bir','2083-01-01','VeliC1B','05559911',(select id from t_c1_loc where name='merkez'),'male','dogrudan','sehit_gazi','genel',false,false,'{}','{}'),
  ('c1401010-0000-0000-0000-000000000002','c1101010-1010-1010-1010-101010101011','2088-2089','C1','Iki','2083-01-02','VeliC1I','05559912',(select id from t_c1_loc where name='merkez'),'female','havuz',null,null,true,true,array['c1301010-0000-0000-0000-000000000001']::uuid[],'{"sibling":true}'),
  ('c1401010-0000-0000-0000-000000000003','c1101010-1010-1010-1010-101010101011','2088-2089','C1','Uc','2083-01-03','VeliC1U','05559913',(select id from t_c1_loc where name='merkez'),'male','havuz',null,null,false,false,'{}','{"sibling":true}'),
  ('c1401010-0000-0000-0000-000000000004','c1101010-1010-1010-1010-101010101011','2088-2089','C1','Dort','2083-01-04','VeliC1D','05559914',(select id from t_c1_loc where name='merkez'),'female','havuz',null,null,false,false,'{}','{}'),
  ('c1401010-0000-0000-0000-000000000005','c1101010-1010-1010-1010-101010101011','2088-2089','C1','Bes','2083-01-05','VeliC1Be','05559915',(select id from t_c1_loc where name='merkez'),'male','havuz',null,null,false,false,'{}','{}');

-- ── Başvuru — "salon" havuzu (2089-2090, tek aday) ──────────────────────
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, lottery_position
) values
  ('c1401010-0000-0000-0000-000000000006','c1101010-1010-1010-1010-101010101011','2089-2090','C1','Salon','2083-06-01','VeliC1S','05559916',(select id from t_c1_loc where name='merkez'),'unspecified','havuz');

-- B1 (düzeltme turu 1) — org C1x'te (abonelik yok) TEK bir minimal kura;
-- "kura_bulunamadi (çapraz-org)" testinin GERÇEK VAR OLAN ama BAŞKA org'a
-- ait satırı (C1'in kendi owner'ı organization_id=C1 diyerek bu id'yi
-- hedefler — bulunamaz, bilgi sızdırmadan AYNI hata).
insert into lotteries (id, organization_id, period, title, quota, status, created_by) values
  ('c1901010-0000-0000-0000-00000000000f','c1101010-1010-1010-1010-101010101012','2095-2099','C1x Kura',1,'draft','dddddcc1-0000-0000-0000-000000000001');

reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaacc1-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM A — save_lottery + lottery_lock ile "happy"/"salon" kuralarının
-- kurulması. Fonksiyon varlığı: lottery_draw VAR, lottery_lock_draw YOK.
-- ════════════════════════════════════════════════════════════════════

select has_function('public','lottery_draw', array['jsonb'], 'lottery_draw fonksiyonu var');                                     -- 1
select hasnt_function('public','lottery_lock_draw', array['jsonb'], 'lottery_lock_draw fonksiyonu ARTIK YOK (v1 uyumluluk yaması sökülmüş)'); -- 2

create temporary table t_c1_lot (name text primary key, id uuid);

insert into t_c1_lot values ('happy', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','c1101010-1010-1010-1010-101010101011',
    'title','Happy','period','2088-2089','location_id',(select id from t_c1_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2088-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','genel','label','Genel','min_months',0,'max_months',120,
          'quota',3,'reserve_count',1,'class_ids', jsonb_build_array(
            'c1301010-0000-0000-0000-000000000001','c1301010-0000-0000-0000-000000000002'))
      ),
      'priority_tiers', jsonb_build_array(jsonb_build_array('sibling')), 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20))
)));

insert into t_c1_lot values ('salon', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','c1101010-1010-1010-1010-101010101011',
    'title','Salon','period','2089-2090','location_id',(select id from t_c1_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2089-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','tek','label','Tek','min_months',0,'max_months',120,
          'quota',1,'reserve_count',0,'class_ids', jsonb_build_array('c1301010-0000-0000-0000-000000000003'))
      ),
      'priority_tiers', '[]'::jsonb, 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t_c1_lot where name='happy')));
select public.lottery_lock(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t_c1_lot where name='salon')));

select is(
  (select status from lotteries where id = (select id from t_c1_lot where name='happy')),
  'locked', 'happy: kilit basarili (status=locked)');                                                                            -- 3
select is(
  (select status from lotteries where id = (select id from t_c1_lot where name='salon')),
  'locked', 'salon: kilit basarili (status=locked)');                                                                            -- 4

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM B — aktör kapı negatifleri (rol/lokasyon/uydurma actor). Location
-- kapısı status kapısından ÖNCE işletildiğinden "happy" locked hâldeyken
-- de sınanabilir (§5.4 md.1 sırası — actor kapıları status'tan ÖNCE).
-- ════════════════════════════════════════════════════════════════════
reset role;

select throws_ok(
  format($$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','ccccccc1-0000-0000-0000-000000000001',
      'lottery_id','%s','beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'))$$,
    (select id::text from t_c1_lot where name='happy')),
  'P0001','yetkisiz','aktor kapisi: uyeligi olmayan T (lottery.manage YOK) actor_id ile draw CAGIRAMAZ');                        -- 5

-- Y5-4: K okulun BÜTÜN kampüslerini görür; happy kurasında olumlu çekiliş,
-- dosyanın ileride happy'yi çektiği mutlu yol bölümünü önceden tüketirdi.
-- Negatif BAŞKA
-- OKULUN (C1x) kurasıyla sınanır: org-korelasyonu kura_bulunamadi verir.
select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','bbbbbcc1-0000-0000-0000-000000000001',
      'lottery_id','c1901010-0000-0000-0000-00000000000f','beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'))$$,
  'P0001','kura_bulunamadi','Y5-4 kampus: admin K actor_id ile BASKA OKULUN (C1x) kurasini CEKEMEZ (kura_bulunamadi)');          -- 6

select throws_ok(
  format($$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id', gen_random_uuid()::text,
      'lottery_id','%s'))$$,
    (select id::text from t_c1_lot where name='happy')),
  'P0001','yetkisiz','uydurma actor_id (hic uyeligi olmayan) -> yetkisiz (fail-closed, g41_actor_role NULL)');                    -- 7

select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id', gen_random_uuid()::text, 'actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id', gen_random_uuid()::text))$$,
  'P0001','yetkisiz','uydurma organization_id -> yetkisiz (fail-closed)');                                                        -- 8

-- B1 (düzeltme turu 1, kontrolör kararı) — kura_bulunamadi (yok + çapraz-org) + gecersiz_girdi
-- (bozuk lottery_id) — 17_kura_rpc.sql'in v1'de sınadığı, v2'de HENÜZ kanıtlanmamış madde.
-- Y2-2: org-seviyesi iki kapı iddiası — "org C1x (abonelik yok) owner'i draw cagiramaz" (9, abonelik_yok) ve
-- "org C1y (starter, lottery:false) owner'i draw cagiramaz" (10, ozellik_yok) — kalktı (abonelik ve özellik
-- kapıları söküldü); numaralar yeniden yazılmaz.
select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id', gen_random_uuid()::text))$$,
  'P0001','kura_bulunamadi','var olmayan lottery_id -> kura_bulunamadi');                                                         -- 11
select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','c1901010-0000-0000-0000-00000000000f'))$$,
  'P0001','kura_bulunamadi','org C1x''in kurasina org C1 kimligiyle -> kura_bulunamadi (org uyusmazligi da AYNI hata, bilgi sizdirmaz)'); -- 12
select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','not-a-uuid'))$$,
  'P0001','gecersiz_girdi','bozuk bicimli lottery_id -> gecersiz_girdi');                                                         -- 13

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM C — durum makinesi ×3 (draft/drawn/approved). Minimal fikstürler
-- (superuser INSERT — status kapısı entries/snapshot/secrets'e HİÇ
-- erişmeden RAISE eder, bkz. migration md.1 sırası).
-- ════════════════════════════════════════════════════════════════════

insert into lotteries (id, organization_id, period, title, quota, status, created_by, location_id, ceremony_at) values
  ('c1901010-0000-0000-0000-000000000001','c1101010-1010-1010-1010-101010101011','2090-2091','C1 Draft',5,'draft','aaaaacc1-0000-0000-0000-000000000001',(select id from t_c1_loc where name='merkez'), now() - interval '1 hour'),
  ('c1901010-0000-0000-0000-000000000002','c1101010-1010-1010-1010-101010101011','2091-2092','C1 Drawn',5,'drawn','aaaaacc1-0000-0000-0000-000000000001',(select id from t_c1_loc where name='merkez'), now() - interval '1 hour'),
  ('c1901010-0000-0000-0000-000000000003','c1101010-1010-1010-1010-101010101011','2092-2093','C1 Approved',5,'approved','aaaaacc1-0000-0000-0000-000000000001',(select id from t_c1_loc where name='merkez'), now() - interval '1 hour');

select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','c1901010-0000-0000-0000-000000000001'))$$,
  'P0001','gecersiz_durum','durum kapisi: draft -> gecersiz_durum');                                                              -- 14
select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','c1901010-0000-0000-0000-000000000002'))$$,
  'P0001','kura_kilitli','durum kapisi: drawn -> kura_kilitli (ikinci cekim engeli)');                                            -- 15
select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','c1901010-0000-0000-0000-000000000003'))$$,
  'P0001','kura_onaylandi','durum kapisi: approved -> kura_onaylandi');                                                           -- 16

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM D — toren_saati_gelmedi (locked, ceremony_at gelecekte).
-- ════════════════════════════════════════════════════════════════════

insert into lotteries (id, organization_id, period, title, quota, status, created_by, location_id, ceremony_at) values
  ('c1901010-0000-0000-0000-000000000004','c1101010-1010-1010-1010-101010101011','2093-2094','C1 Gelecek',5,'locked','aaaaacc1-0000-0000-0000-000000000001',(select id from t_c1_loc where name='merkez'), now() + interval '1 hour');

select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','c1901010-0000-0000-0000-000000000004'))$$,
  'P0001','toren_saati_gelmedi','saat kapisi: ceremony_at gelecekte -> toren_saati_gelmedi');                                     -- 17

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM E — beacon/salon dalları (negatifler). Minimal locked fikstür,
-- entries/snapshot/secrets'e HİÇ ihtiyaç YOK (bu dallar motor çağrısından
-- ÖNCE raise eder).
-- ════════════════════════════════════════════════════════════════════

insert into lotteries (id, organization_id, period, title, quota, status, created_by, location_id, ceremony_at) values
  ('c1901010-0000-0000-0000-000000000005','c1101010-1010-1010-1010-101010101011','2094-2095','C1 Beacon',5,'locked','aaaaacc1-0000-0000-0000-000000000001',(select id from t_c1_loc where name='merkez'), now() - interval '2 minutes');

select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','c1901010-0000-0000-0000-000000000005','beacon_signature',repeat('g',96)))$$,
  'P0001','gecersiz_girdi','beacon: gecersiz hex (regex disi karakter) -> gecersiz_girdi');                                       -- 18
select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','c1901010-0000-0000-0000-000000000005','beacon_signature',repeat('ab',47)))$$,
  'P0001','gecersiz_girdi','beacon: gecersiz uzunluk (94 hex) -> gecersiz_girdi');                                                -- 19
select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','c1901010-0000-0000-0000-000000000005'))$$,
  'P0001','beacon_suresi_dolmadi','beacon: imzasiz + 10dk ONCE (2dk gecti) -> beacon_suresi_dolmadi');                            -- 20

update lotteries set ceremony_at = now() - interval '15 minutes' where id = 'c1901010-0000-0000-0000-000000000005';

select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','c1901010-0000-0000-0000-000000000005'))$$,
  'P0001','salon_gerekli','beacon: imzasiz + 10dk SONRA (15dk gecti) + entropisiz -> salon_gerekli');                             -- 21
select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','c1901010-0000-0000-0000-000000000005','salon_entropy','12345'))$$,
  'P0001','gecersiz_girdi','salon: entropi 5 hane (bicim ihlali) -> gecersiz_girdi');                                             -- 22
select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','c1901010-0000-0000-0000-000000000005','salon_entropy','482913','salon_entropy_method','gecersiz'))$$,
  'P0001','gecersiz_girdi','salon: gecersiz salon_entropy_method -> gecersiz_girdi');                                             -- 23
-- B4 (düzeltme turu 1, kontrolör kararı) — salon_entropy_method entropi
-- OLMADAN tek başına gönderilirse (drand modunda BİLE) gecersiz_girdi;
-- imza GEÇERLİ olsa bile bu denetim sig dalından ÖNCE işler.
select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','c1901010-0000-0000-0000-000000000005',
      'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72',
      'salon_entropy_method','zar'))$$,
  'P0001','gecersiz_girdi','B4: drand + entropisiz salon_entropy_method -> gecersiz_girdi (ham 23514 sizmadan)'); -- 24

select is(
  (select status from lotteries where id = 'c1901010-0000-0000-0000-000000000005'),
  'locked', 'BOLUM E: fikstur BASARISIZ denemelerden hicbiriyle DEGISMEDI (status hala locked)');                                 -- 25

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM F — "happy": drand mutlu yolu (sabit 96-hex imza).
-- ════════════════════════════════════════════════════════════════════

-- B8 (düzeltme turu 1, kontrolör kararı): ÖNCEKİ başarısız/yarım bir tören
-- denemesinin izini (`lottery_set_stage {failed:true}`) simüle etmek için
-- `draw_failed_at` superuser'la DOLDURULUR — başarılı draw'ın bunu
-- SIFIRLADIĞI aşağıda (BÖLÜM G) GERÇEKTEN kanıtlanabilsin diye (baştan NULL
-- olsaydı "hâlâ null" testi hiçbir şey KANITLAMAZDI).
update lotteries set ceremony_at = now() - interval '1 minute', draw_failed_at = now() - interval '5 minutes'
  where id = (select id from t_c1_lot where name='happy');

create temporary table t_c1_draw as
select public.lottery_draw(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
  'lottery_id', (select id from t_c1_lot where name='happy'),
  'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72',
  'relays', jsonb_build_array('api.drand.sh','drand.cloudflare.com')
)) as r;

select is((select (r->>'placed')::int from t_c1_draw), 3, 'donus: placed=3 (dogrudan1 + kura2)');                                 -- 26
select is((select (r->>'reserve')::int from t_c1_draw), 1, 'donus: reserve=1');                                                   -- 27
select is((select (r->>'waitlisted')::int from t_c1_draw), 1, 'donus: waitlisted=1');                                             -- 28
select is((select r->>'beacon_mode' from t_c1_draw), 'drand', 'donus: beacon_mode=drand');                                        -- 29
select is(
  (select r->>'verify_code' from t_c1_draw),
  (select verify_code from lotteries where id = (select id from t_c1_lot where name='happy')),
  'donus: verify_code lotteries.verify_code ile AYNI');                                                                            -- 30
select ok((select (r->>'result_hash') is not null from t_c1_draw), 'donus: result_hash dolu');                                    -- 31
select ok((select (r->>'assignment_hash') is not null from t_c1_draw), 'donus: assignment_hash dolu');                            -- 32

select is(
  (select status from lotteries where id = (select id from t_c1_lot where name='happy')),
  'drawn', 'happy: lotteries.status=drawn');                                                                                       -- 33

-- ── sonuç satırları: rank sürekliligi + dogrudan + kume uyeligi ─────────
select is(
  (select array_agg(rank order by rank) from lottery_results where lottery_id = (select id from t_c1_lot where name='happy')),
  array[1,2,3,4],
  'happy: rank 1..4 surekli (bosluksuz; placed3+reserve1=4 satir, waitlisted satirsiz)');                                          -- 34
select is(
  (select candidate_no from lottery_results where lottery_id = (select id from t_c1_lot where name='happy') and rank = 1),
  (select candidate_no from lottery_entries where lottery_id = (select id from t_c1_lot where name='happy') and application_id = 'c1401010-0000-0000-0000-000000000001'),
  'happy: rank1 = A1 (dogrudan, HER ZAMAN ilk)');                                                                                   -- 35
select is(
  (select placement_kind from lottery_results where lottery_id = (select id from t_c1_lot where name='happy') and rank = 1),
  'dogrudan', 'happy: rank1 placement_kind=dogrudan');                                                                             -- 36
select is(
  (select class_id from lottery_results where lottery_id = (select id from t_c1_lot where name='happy') and rank = 1),
  'c1301010-0000-0000-0000-000000000001', 'happy: A1 sinif cA''ya atandi (skor esitliginde class_ids sirasi)');                    -- 37
select results_eq(
  $$select candidate_no from lottery_results where lottery_id = (select id from t_c1_lot where name='happy') and rank in (2,3) order by candidate_no$$,
  $$select candidate_no from lottery_entries where lottery_id = (select id from t_c1_lot where name='happy')
      and application_id in ('c1401010-0000-0000-0000-000000000002','c1401010-0000-0000-0000-000000000003') order by candidate_no$$,
  'happy: rank{2,3} kumesi TAM OLARAK A2/A3 (sibling tier) kumesi (shuffle SIRASINDAN bagimsiz)');                                 -- 38

select is(
  (select outcome from lottery_results where lottery_id = (select id from t_c1_lot where name='happy') and rank = 4),
  'reserve', 'happy: rank4 outcome=reserve');                                                                                      -- 39
-- B7(e) (düzeltme turu 1, kontrolör kararı) — reserve satırı class_id
-- TAŞIMAZ (motor yalnız placed adaylara class_id yazar, §5.4 md.6).
select is(
  (select class_id from lottery_results where lottery_id = (select id from t_c1_lot where name='happy') and rank = 4),
  null, 'happy: rank4 (reserve) class_id NULL (yalniz placed sinif atamasi alir)');                                                -- 40
select is(
  (select count(*)::int from lottery_results where lottery_id = (select id from t_c1_lot where name='happy')
     and rank in (2,3) and class_id = 'c1301010-0000-0000-0000-000000000002'),
  2, 'happy: A2 ve A3 IKISI de cB''ye dustu (cA A1 sonrasi DOLU, A tercihinden BAGIMSIZ)');                                        -- 41

select is(
  (select count(*)::int from applications where id in ('c1401010-0000-0000-0000-000000000002','c1401010-0000-0000-0000-000000000003') and status = 'placed'),
  2, 'happy: A2+A3 applications.status=placed');                                                                                   -- 42
select is(
  (select status from applications where id = 'c1401010-0000-0000-0000-000000000001'),
  'placed', 'happy: A1 (dogrudan) applications.status=placed');                                                                    -- 43
select is(
  (select count(*)::int from applications where id in ('c1401010-0000-0000-0000-000000000004','c1401010-0000-0000-0000-000000000005') and status = 'waitlisted'),
  2, 'happy: A4+A5 IKISI de waitlisted (biri reserve biri kuyruksuz, ikisi de applications.status=waitlisted)');                   -- 44

-- ── unmet satırı: tercih_sinif (deterministik, A2) ──────────────────────
select is(
  (select count(*)::int from lottery_unmet_requests where lottery_id = (select id from t_c1_lot where name='happy') and kind = 'tercih_sinif'),
  1, 'unmet: TAM 1 tercih_sinif satiri');                                                                                          -- 45
select is(
  (select candidate_no from lottery_unmet_requests where lottery_id = (select id from t_c1_lot where name='happy') and kind = 'tercih_sinif'),
  (select candidate_no from lottery_entries where lottery_id = (select id from t_c1_lot where name='happy') and application_id = 'c1401010-0000-0000-0000-000000000002'),
  'unmet: tercih_sinif satiri A2''ye ait (cA tercih etti, cB aldi)');                                                              -- 46

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM G — reveal kolonları (bağımsız yeniden hesap).
-- ════════════════════════════════════════════════════════════════════

select is(
  (select seed from lotteries where id = (select id from t_c1_lot where name='happy')),
  (select encode(school_seed,'hex') from lottery_secrets where lottery_id = (select id from t_c1_lot where name='happy')),
  'reveal: seed = hex(school_seed) (lottery_secrets''tan dogrulandi)');                                                            -- 47
select is(
  (select beacon_randomness from lotteries where id = (select id from t_c1_lot where name='happy')),
  encode(digest(decode('83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72','hex'),'sha256'),'hex'),
  'reveal: beacon_randomness = sha256(decode(signature,hex)) yeniden hesabiyla eslesiyor');                                        -- 48
select is(
  (select mix_seed from lotteries where id = (select id from t_c1_lot where name='happy')),
  encode(digest(
    (select school_seed from lottery_secrets where lottery_id = (select id from t_c1_lot where name='happy'))
    || digest(decode('83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72','hex'),'sha256')
    || ''::bytea, 'sha256'), 'hex'),
  'reveal: mix_seed = sha256(school_seed || randomness_bytes || 0B) formulu yeniden hesabiyla eslesiyor (entropisiz)');            -- 49
select is(
  (select public_until from lotteries where id = (select id from t_c1_lot where name='happy')),
  (select drawn_at + interval '12 months' from lotteries where id = (select id from t_c1_lot where name='happy')),
  'reveal: public_until = drawn_at + 12 ay');                                                                                      -- 50
select is(
  (select ceremony_stage from lotteries where id = (select id from t_c1_lot where name='happy')),
  'cekildi', 'reveal: ceremony_stage=cekildi');                                                                                    -- 51
select is(
  (select draw_failed_at from lotteries where id = (select id from t_c1_lot where name='happy')),
  null, 'reveal: draw_failed_at = null (BOLUM F basinda DOLU idi, basarili draw SIFIRLADI)');                                      -- 52

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM H — result_hash/assignment_hash: lottery_engine ile BAĞIMSIZ
-- yeniden üretim (aynı payload+secrets+mix_seed).
-- ════════════════════════════════════════════════════════════════════

create temporary table t_c1_reengine as
select public.lottery_engine(
  (select payload from lottery_snapshots where lottery_id = (select id from t_c1_lot where name='happy')
     and lock_no = (select lock_no from lotteries where id = (select id from t_c1_lot where name='happy'))),
  (select jsonb_build_object('se', coalesce(jsonb_object_agg(e.candidate_no::text, s.special_education), '{}'::jsonb))
    from lottery_entries e join lottery_entry_secrets s on s.entry_id = e.id
    where e.lottery_id = (select id from t_c1_lot where name='happy')),
  decode((select mix_seed from lotteries where id = (select id from t_c1_lot where name='happy')), 'hex')
) as r;

select is(
  (select r->>'result_hash' from t_c1_reengine),
  (select result_hash from lotteries where id = (select id from t_c1_lot where name='happy')),
  'lottery_engine bagimsiz yeniden cagrisi: result_hash AYNI (aynı payload+secrets+mix_seed)');                                    -- 53
select is(
  (select r->>'assignment_hash' from t_c1_reengine),
  (select assignment_hash from lotteries where id = (select id from t_c1_lot where name='happy')),
  'lottery_engine bagimsiz yeniden cagrisi: assignment_hash AYNI');                                                                -- 54

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM I — olay dizisi (alan-bazlı) + seq devamlılığı.
-- ════════════════════════════════════════════════════════════════════

select is(
  (select array_agg(seq order by seq) from lottery_events where lottery_id = (select id from t_c1_lot where name='happy')),
  (select array_agg(g) from generate_series(1, (select max(seq) from lottery_events where lottery_id = (select id from t_c1_lot where name='happy'))) g),
  'happy: seq 1..max BOSLUKSUZ (lock''un 1-2''sinden draw devam ediyor)');                                                         -- 55
select is(
  (select kind from lottery_events where lottery_id = (select id from t_c1_lot where name='happy') and seq = 1),
  'locked', 'happy: seq1=locked (lottery_lock)');                                                                                  -- 56
select is(
  (select kind from lottery_events where lottery_id = (select id from t_c1_lot where name='happy') and seq = 3),
  'ceremony_started', 'happy: seq3=ceremony_started (draw''un ilk olayi)');                                                        -- 57
select ok(
  exists (select 1 from lottery_events where lottery_id = (select id from t_c1_lot where name='happy') and kind = 'beacon_fetched'
    and payload = jsonb_build_object('round', (select beacon_round from lotteries where id = (select id from t_c1_lot where name='happy')),
      'signature', '83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72',
      'relays', jsonb_build_array('api.drand.sh','drand.cloudflare.com'))),
  'happy: beacon_fetched {round,signature,relays} ALAN-BAZLI dogru');                                                              -- 58
select ok(
  exists (select 1 from lottery_events where lottery_id = (select id from t_c1_lot where name='happy') and kind = 'seed_revealed'
    and payload = jsonb_build_object('seed', (select seed from lotteries where id = (select id from t_c1_lot where name='happy')))),
  'happy: seed_revealed {seed} ALAN-BAZLI dogru');                                                                                 -- 59
-- B6 (düzeltme turu 1, kontrolör kararı — TOTOLOJİ düzeltmesi): önceki
-- sürüm `'tiers', payload->'tiers'` ile payload'ı KENDİSİYLE
-- karşılaştırıyordu (HER ZAMAN doğru, hiçbir şey sınamıyordu). Artık
-- `payload - 'tiers'` ile `tiers` alanı DIŞARIDA bırakılıp yalnız skaler
-- alanlar LİTERAL karşılaştırılıyor; `tiers` içeriği aşağıda (index=0 boş,
-- index=1/2 üyelik kümesi) AYRI ve GERÇEK assert'lerle sınanıyor.
select is(
  (select payload - 'tiers' from lottery_events
    where lottery_id = (select id from t_c1_lot where name='happy') and kind = 'group_drawn'),
  jsonb_build_object('key','genel','direct',1,'placed',3,'reserve',1,'waitlisted',1),
  'happy: group_drawn skaler alanlari (key/direct/placed/reserve/waitlisted) LITERAL karsilastirmayla dogru (tiers HARIC)'); -- 60
select is(
  (select t->'tickets' from lottery_events, jsonb_array_elements(payload->'tiers') t
    where lottery_id = (select id from t_c1_lot where name='happy') and kind = 'group_drawn' and (t->>'index')::int = 0),
  '[]'::jsonb, 'happy: group_drawn.tiers[index=0] (kader) BOS (ilk grupta kader-baglama YOK)'); -- 61
select results_eq(
  $$select m #>> '{}' from lottery_events, jsonb_array_elements(payload->'tiers') t, jsonb_array_elements(t->'tickets') tk, jsonb_array_elements(tk) m
    where lottery_id = (select id from t_c1_lot where name='happy') and kind = 'group_drawn' and (t->>'index')::int = 2
    order by 1$$,
  $$select candidate_no::text from lottery_entries where lottery_id = (select id from t_c1_lot where name='happy')
      and application_id in ('c1401010-0000-0000-0000-000000000004','c1401010-0000-0000-0000-000000000005')
    order by 1$$,
  'happy: group_drawn.tiers[index=2] uyeleri TAM OLARAK {A4,A5} (rest katmani)'); -- 62
select is(
  (select jsonb_array_length(payload->'tiers') from lottery_events
    where lottery_id = (select id from t_c1_lot where name='happy') and kind = 'group_drawn'),
  3, 'happy: group_drawn.tiers 3 eleman (kader0 + sibling1 + rest2)');                                                             -- 63
select results_eq(
  $$select m #>> '{}' from lottery_events, jsonb_array_elements(payload->'tiers') t, jsonb_array_elements(t->'tickets') tk, jsonb_array_elements(tk) m
    where lottery_id = (select id from t_c1_lot where name='happy') and kind = 'group_drawn' and (t->>'index')::int = 1
    order by 1$$,
  $$select candidate_no::text from lottery_entries where lottery_id = (select id from t_c1_lot where name='happy')
      and application_id in ('c1401010-0000-0000-0000-000000000002','c1401010-0000-0000-0000-000000000003')
    order by 1$$,
  'happy: group_drawn.tiers[index=1] uyeleri TAM OLARAK {A2,A3} (sibling katmani)');                                               -- 64
select ok(
  exists (select 1 from lottery_events where lottery_id = (select id from t_c1_lot where name='happy') and kind = 'assigned'
    and payload = jsonb_build_object('group','genel','classes', jsonb_build_array(
      jsonb_build_object('class_id','c1301010-0000-0000-0000-000000000001','count',1,'se_count',0),
      jsonb_build_object('class_id','c1301010-0000-0000-0000-000000000002','count',2,'se_count',1)))),
  'happy: assigned {group,classes:[{cA count1 se0},{cB count2 se1}]} ALAN-BAZLI dogru (A2 SE cB''de)');                            -- 65
select ok(
  exists (select 1 from lottery_events where lottery_id = (select id from t_c1_lot where name='happy') and kind = 'unmet_summary'
    and payload = jsonb_build_object('group','genel','ayni',0,'ayri',0,'aile_ayri',0,'aile_gruplar_arasi',0,
      'aile_bolundu',0,'tercih_sinif',1,'kaynastirma_tavani',0,'kapasite_bolme',0)),
  'happy: unmet_summary {tercih_sinif:1, digerleri:0} ALAN-BAZLI dogru');                                                          -- 66
select ok(
  exists (select 1 from lottery_events where lottery_id = (select id from t_c1_lot where name='happy') and kind = 'drawn'
    and payload = jsonb_build_object('result_hash', (select result_hash from lotteries where id = (select id from t_c1_lot where name='happy')),
      'assignment_hash', (select assignment_hash from lotteries where id = (select id from t_c1_lot where name='happy')))),
  'happy: drawn {result_hash,assignment_hash} lotteries koloniyla AYNI');                                                          -- 67
select is(
  (select kind from lottery_events where lottery_id = (select id from t_c1_lot where name='happy')
    order by seq desc limit 1),
  'drawn', 'happy: SON olay drawn (terminal)');                                                                                    -- 68
select is(
  (select count(*)::int from lottery_events where lottery_id = (select id from t_c1_lot where name='happy') and kind = 'constraint_relaxed'),
  0, 'happy: constraint_relaxed satiri YOK (kurgu bunu tetiklemiyor — inclusion_max=2 >= se_count=1)');                            -- 69

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM J — audit_log.
-- ════════════════════════════════════════════════════════════════════

select isnt_empty(
  format($$select 1 from audit_log where action='lottery.drawn' and entity_type='lottery'
    and entity_id='%s' and actor_id='aaaaacc1-0000-0000-0000-000000000001'
    and (diff->>'placed')::int=3 and (diff->>'reserve')::int=1 and (diff->>'waitlisted')::int=1 and diff->>'beacon_mode'='drand'$$,
    (select id::text from t_c1_lot where name='happy')),
  'audit_log: lottery.drawn dogru actor_id + sayaclarla + beacon_mode ile yazildi');                                               -- 70

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM K — ikinci draw çağrısı → kura_kilitli (drawn kurada draw).
-- ════════════════════════════════════════════════════════════════════

select throws_ok(
  format($$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','%s','beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'))$$,
    (select id::text from t_c1_lot where name='happy')),
  'P0001','kura_kilitli','happy: IKINCI draw cagrisi -> kura_kilitli');                                                            -- 71

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM L — "salon": salon mutlu yolu (entropi + yöntem).
-- ════════════════════════════════════════════════════════════════════

update lotteries set ceremony_at = now() - interval '15 minutes' where id = (select id from t_c1_lot where name='salon');

-- B5 (düzeltme turu 1, kontrolör kararı) — EF'in relay katmanından yakaladığı
-- ham hata metni `beacon_error` olarak iletiliyor; `beacon_fallback`
-- olayında ALAN-BAZLI dogrulanacak (aşağıda).
create temporary table t_c1_draw_salon as
select public.lottery_draw(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
  'lottery_id', (select id from t_c1_lot where name='salon'),
  'salon_entropy','482913','salon_entropy_method','zar',
  'beacon_error','iki relay de zaman asimina ugradi (ECONNABORTED)'
)) as r;

select is((select (r->>'placed')::int from t_c1_draw_salon), 1, 'salon: placed=1');                                               -- 72
select is((select r->>'beacon_mode' from t_c1_draw_salon), 'salon', 'salon: donus beacon_mode=salon');                            -- 73
select is(
  (select beacon_mode from lotteries where id = (select id from t_c1_lot where name='salon')),
  'salon', 'salon: lotteries.beacon_mode=salon');                                                                                  -- 74
select is(
  (select beacon_signature from lotteries where id = (select id from t_c1_lot where name='salon')),
  null, 'salon: beacon_signature NULL (hic imza gelmedi)');                                                                        -- 75
select is(
  (select beacon_randomness from lotteries where id = (select id from t_c1_lot where name='salon')),
  null, 'salon: beacon_randomness NULL (randomness_bytes 0B, turetilmedi)');                                                       -- 76
select is(
  (select salon_entropy from lotteries where id = (select id from t_c1_lot where name='salon')),
  '482913', 'salon: salon_entropy yazildi');                                                                                       -- 77
select is(
  (select salon_entropy_method from lotteries where id = (select id from t_c1_lot where name='salon')),
  'zar', 'salon: salon_entropy_method yazildi');                                                                                   -- 78
select is(
  (select mix_seed from lotteries where id = (select id from t_c1_lot where name='salon')),
  encode(digest(
    (select school_seed from lottery_secrets where lottery_id = (select id from t_c1_lot where name='salon'))
    || ''::bytea || convert_to('482913','UTF8'), 'sha256'), 'hex'),
  'salon: mix_seed = sha256(school_seed || 0B || entropy) formulu yeniden hesabiyla eslesiyor');                                   -- 79
select ok(
  exists (select 1 from lottery_events where lottery_id = (select id from t_c1_lot where name='salon') and kind = 'beacon_fallback'
    and payload = jsonb_build_object('method','zar','relays_tried','[]'::jsonb,
      'error','iki relay de zaman asimina ugradi (ECONNABORTED)')),
  'salon: beacon_fallback {method,relays_tried,error} ALAN-BAZLI dogru (B5 — relays gonderilmedi -> bos dizi, error alani dolu)'); -- 80

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM M — B2 (düzeltme turu 1, kontrolör kararı): payload↔lottery_
-- entries bütünlük denetimi. Bir entry satırı kilitten SONRA (elle/
-- superuser) silinirse, snapshot'ın DONDURULMUŞ payload'ı ile CANLI
-- tablo arasında sayaç kayması oluşur — motor bunu KENDİSİ fark
-- edemeyeceğinden (tablo okumaz, E1) RPC motor çağrısından ÖNCE denetler.
-- ════════════════════════════════════════════════════════════════════

insert into classes (id, organization_id, name, academic_year, capacity, location_id) values
  ('c1301010-0000-0000-0000-000000000004','c1101010-1010-1010-1010-101010101011','C1 cCorrupt','2095-2096',5,(select id from t_c1_loc where name='merkez'));
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, lottery_position
) values
  ('c1401010-0000-0000-0000-000000000101','c1101010-1010-1010-1010-101010101011','2095-2096','C1','Corrupt1','2090-01-01','VeliCorrupt1','05559931',(select id from t_c1_loc where name='merkez'),'male','havuz'),
  ('c1401010-0000-0000-0000-000000000102','c1101010-1010-1010-1010-101010101011','2095-2096','C1','Corrupt2','2090-01-02','VeliCorrupt2','05559932',(select id from t_c1_loc where name='merkez'),'female','havuz');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaacc1-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t_c1_lot values ('corrupt_entries', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','c1101010-1010-1010-1010-101010101011',
    'title','CorruptEntries','period','2095-2096','location_id',(select id from t_c1_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2095-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(jsonb_build_object(
        'key','genel','label','Genel','min_months',0,'max_months',120,
        'quota',2,'reserve_count',0,'class_ids', jsonb_build_array('c1301010-0000-0000-0000-000000000004'))),
      'priority_tiers', '[]'::jsonb, 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t_c1_lot where name='corrupt_entries')));

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_c1_lot where name='corrupt_entries');
delete from lottery_entries where lottery_id = (select id from t_c1_lot where name='corrupt_entries')
  and application_id = 'c1401010-0000-0000-0000-000000000102';

select throws_ok(
  format($$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','%s','beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'))$$,
    (select id::text from t_c1_lot where name='corrupt_entries')),
  'P0001','gecersiz_durum','B2: entry satiri silinmis (payload.entries=2, lottery_entries=1) -> gecersiz_durum'); -- 81
select is(
  (select status from lotteries where id = (select id from t_c1_lot where name='corrupt_entries')),
  'locked', 'B2: basarisiz denemeden SONRA status hala locked (yari-yazim YOK)'); -- 82

-- Düzeltme turu 2 (kontrolör kararı) — B2 UCUNCU AYRISMA SINIFI: sayi EŞİT
-- + kimlik FARKLI (bir entry'nin candidate_no'su superuser'la
-- DEĞİŞTİRİLMİŞ, toplam satır sayısı SABİT). Eski count-tabanlı denetim
-- bunu YAKALAMAZDI; şimdiki KÜME (çift yönlü except) denetimi yakalar.
-- Ayrı, TEMİZ bir fikstür (identity swap ÖNCESİ count uyumlu olmalı —
-- 'corrupt_entries' zaten bir satırı SİLİNMİŞ durumda, tekrar KULLANILAMAZ).

insert into classes (id, organization_id, name, academic_year, capacity, location_id) values
  ('c1301010-0000-0000-0000-000000000011','c1101010-1010-1010-1010-101010101011','C1 cCorruptIdentity','2100-2101',5,(select id from t_c1_loc where name='merkez'));
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, lottery_position
) values
  ('c1401010-0000-0000-0000-000000000114','c1101010-1010-1010-1010-101010101011','2100-2101','C1','CorruptId1','2095-01-01','VeliCorruptId1','05559940',(select id from t_c1_loc where name='merkez'),'male','havuz'),
  ('c1401010-0000-0000-0000-000000000115','c1101010-1010-1010-1010-101010101011','2100-2101','C1','CorruptId2','2095-01-02','VeliCorruptId2','05559941',(select id from t_c1_loc where name='merkez'),'female','havuz');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaacc1-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t_c1_lot values ('corrupt_identity', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','c1101010-1010-1010-1010-101010101011',
    'title','CorruptIdentity','period','2100-2101','location_id',(select id from t_c1_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2100-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(jsonb_build_object(
        'key','genel','label','Genel','min_months',0,'max_months',120,
        'quota',2,'reserve_count',0,'class_ids', jsonb_build_array('c1301010-0000-0000-0000-000000000011'))),
      'priority_tiers', '[]'::jsonb, 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t_c1_lot where name='corrupt_identity')));

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_c1_lot where name='corrupt_identity');
-- sayi (row count) SABİT — yalnız İKİNCİ entry'nin candidate_no'su
-- payload'da hiç GEÇMEYEN uydurma bir değere (9999) değiştirilir.
update lottery_entries set candidate_no = 9999
  where lottery_id = (select id from t_c1_lot where name='corrupt_identity')
    and application_id = 'c1401010-0000-0000-0000-000000000115';

select throws_ok(
  format($$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','%s','beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'))$$,
    (select id::text from t_c1_lot where name='corrupt_identity')),
  'P0001','gecersiz_durum','B2 (duzeltme turu 2): sayi ESIT + kimlik FARKLI (candidate_no degistirilmis) -> gecersiz_durum'); -- 83
select is(
  (select status from lotteries where id = (select id from t_c1_lot where name='corrupt_identity')),
  'locked', 'B2 (duzeltme turu 2): basarisiz denemeden SONRA status hala locked (yari-yazim YOK)'); -- 84

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM N — B7(a): drand BAŞARILI + salon_entropy BİRLİKTE gönderilirse
-- (§5.3 md.2 "entropi verilmişse yalnız ek girdi olarak geçer") mod HÂLÂ
-- drand, ama entropi mix_seed'e GİRER ve kolona YAZILIR.
-- ════════════════════════════════════════════════════════════════════

insert into classes (id, organization_id, name, academic_year, capacity, location_id) values
  ('c1301010-0000-0000-0000-000000000005','c1101010-1010-1010-1010-101010101011','C1 cDrandEntropy','2096-2097',5,(select id from t_c1_loc where name='merkez'));
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, lottery_position
) values
  ('c1401010-0000-0000-0000-000000000103','c1101010-1010-1010-1010-101010101011','2096-2097','C1','DrandEntropy','2091-01-01','VeliDrandEntropy','05559933',(select id from t_c1_loc where name='merkez'),'male','havuz');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaacc1-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t_c1_lot values ('drand_entropy', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','c1101010-1010-1010-1010-101010101011',
    'title','DrandEntropy','period','2096-2097','location_id',(select id from t_c1_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2096-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(jsonb_build_object(
        'key','genel','label','Genel','min_months',0,'max_months',120,
        'quota',1,'reserve_count',0,'class_ids', jsonb_build_array('c1301010-0000-0000-0000-000000000005'))),
      'priority_tiers', '[]'::jsonb, 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t_c1_lot where name='drand_entropy')));

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_c1_lot where name='drand_entropy');

create temporary table t_c1_draw_de as
select public.lottery_draw(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
  'lottery_id', (select id from t_c1_lot where name='drand_entropy'),
  'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72',
  'salon_entropy','123456','salon_entropy_method','veli_secimi'
)) as r;

select is((select r->>'beacon_mode' from t_c1_draw_de), 'drand', 'B7a: drand imza + entropi BIRLIKTE -> mod HALA drand'); -- 85
select is(
  (select salon_entropy from lotteries where id = (select id from t_c1_lot where name='drand_entropy')),
  '123456', 'B7a: salon_entropy drand modunda BILE kolona YAZILDI'); -- 86
select is(
  (select mix_seed from lotteries where id = (select id from t_c1_lot where name='drand_entropy')),
  encode(digest(
    (select school_seed from lottery_secrets where lottery_id = (select id from t_c1_lot where name='drand_entropy'))
    || digest(decode('83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72','hex'),'sha256')
    || convert_to('123456','UTF8'), 'sha256'), 'hex'),
  'B7a: mix_seed = sha256(school_seed || randomness_bytes || entropy) — IKISI DE mix_seed''e girdi'); -- 87

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM O — B7(b): ÇOK-GRUPLU çekim — grup başına rank 1'den başlar
-- (unique(lottery_id, age_group_key, rank) fiilen İKİ farklı grupta AYNI
-- rank değerini barındırabildiğini kanıtlar), iki ayrı group_drawn olayı.
-- ════════════════════════════════════════════════════════════════════

insert into classes (id, organization_id, name, academic_year, capacity, location_id) values
  ('c1301010-0000-0000-0000-000000000006','c1101010-1010-1010-1010-101010101011','C1 cMultiG1','2097-2098',5,(select id from t_c1_loc where name='merkez')),
  ('c1301010-0000-0000-0000-000000000007','c1101010-1010-1010-1010-101010101011','C1 cMultiG2','2097-2098',5,(select id from t_c1_loc where name='merkez'));
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, lottery_position
) values
  ('c1401010-0000-0000-0000-000000000104','c1101010-1010-1010-1010-101010101011','2097-2098','C1','Kucuk','2093-01-01','VeliKucuk','05559934',(select id from t_c1_loc where name='merkez'),'male','havuz'),
  ('c1401010-0000-0000-0000-000000000105','c1101010-1010-1010-1010-101010101011','2097-2098','C1','Buyuk','2089-01-01','VeliBuyuk','05559935',(select id from t_c1_loc where name='merkez'),'female','havuz');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaacc1-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t_c1_lot values ('multi_group', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','c1101010-1010-1010-1010-101010101011',
    'title','MultiGroup','period','2097-2098','location_id',(select id from t_c1_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2097-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','buyuk_g','label','Buyuk','min_months',61,'max_months',120,
          'quota',1,'reserve_count',0,'class_ids', jsonb_build_array('c1301010-0000-0000-0000-000000000007')),
        jsonb_build_object('key','kucuk_g','label','Kucuk','min_months',0,'max_months',60,
          'quota',1,'reserve_count',0,'class_ids', jsonb_build_array('c1301010-0000-0000-0000-000000000006'))
      ),
      'priority_tiers', '[]'::jsonb, 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t_c1_lot where name='multi_group')));

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_c1_lot where name='multi_group');

select public.lottery_draw(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
  'lottery_id', (select id from t_c1_lot where name='multi_group'),
  'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'
));

select is(
  (select count(*)::int from lottery_results where lottery_id = (select id from t_c1_lot where name='multi_group') and age_group_key = 'buyuk_g' and rank = 1),
  1, 'B7b: buyuk_g grubunda rank=1 satiri VAR'); -- 88
select is(
  (select count(*)::int from lottery_results where lottery_id = (select id from t_c1_lot where name='multi_group') and age_group_key = 'kucuk_g' and rank = 1),
  1, 'B7b: kucuk_g grubunda DA rank=1 satiri VAR (grup basina BAGIMSIZ sira — global degil)'); -- 89
select is(
  (select count(*)::int from lottery_events where lottery_id = (select id from t_c1_lot where name='multi_group') and kind = 'group_drawn'),
  2, 'B7b: IKI ayri group_drawn olayi (grup basina bir)'); -- 90

-- Düzeltme turu 2 (kontrolör kararı) — İKİ group_drawn olayının payload'ları
-- ALAN-BAZLI (98b kalıbı, B6'nın 'happy' için kurduğu AYNI teknik: `payload
-- - 'tiers'` ile skaler alanlar LİTERAL, `tiers[index=1]` üyeleri AYRI).
-- Her grupta 1 aday + 1 sınıf + priority_tiers YOK -> direct=0, placed=1,
-- reserve=0, waitlisted=0, tek üye rest tier'inde (index=1).
select is(
  (select payload - 'tiers' from lottery_events
    where lottery_id = (select id from t_c1_lot where name='multi_group') and kind = 'group_drawn' and payload->>'key' = 'buyuk_g'),
  jsonb_build_object('key','buyuk_g','direct',0,'placed',1,'reserve',0,'waitlisted',0),
  'B7b: buyuk_g group_drawn skaler alanlari LITERAL dogru (tiers HARIC)'); -- 91
select results_eq(
  $$select m #>> '{}' from lottery_events, jsonb_array_elements(payload->'tiers') t, jsonb_array_elements(t->'tickets') tk, jsonb_array_elements(tk) m
    where lottery_id = (select id from t_c1_lot where name='multi_group') and kind = 'group_drawn' and payload->>'key' = 'buyuk_g' and (t->>'index')::int = 1
    order by 1$$,
  $$select candidate_no::text from lottery_entries where lottery_id = (select id from t_c1_lot where name='multi_group')
      and application_id = 'c1401010-0000-0000-0000-000000000105'
    order by 1$$,
  'B7b: buyuk_g group_drawn.tiers[index=1] uyesi TAM OLARAK Buyuk adayi'); -- 92
select is(
  (select payload - 'tiers' from lottery_events
    where lottery_id = (select id from t_c1_lot where name='multi_group') and kind = 'group_drawn' and payload->>'key' = 'kucuk_g'),
  jsonb_build_object('key','kucuk_g','direct',0,'placed',1,'reserve',0,'waitlisted',0),
  'B7b: kucuk_g group_drawn skaler alanlari LITERAL dogru (tiers HARIC)'); -- 93
select results_eq(
  $$select m #>> '{}' from lottery_events, jsonb_array_elements(payload->'tiers') t, jsonb_array_elements(t->'tickets') tk, jsonb_array_elements(tk) m
    where lottery_id = (select id from t_c1_lot where name='multi_group') and kind = 'group_drawn' and payload->>'key' = 'kucuk_g' and (t->>'index')::int = 1
    order by 1$$,
  $$select candidate_no::text from lottery_entries where lottery_id = (select id from t_c1_lot where name='multi_group')
      and application_id = 'c1401010-0000-0000-0000-000000000104'
    order by 1$$,
  'B7b: kucuk_g group_drawn.tiers[index=1] uyesi TAM OLARAK Kucuk adayi'); -- 94

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM P — B7(c): motorun `gecersiz_payload` istisnasi RPC'de
-- YUTULMADAN yüzeye çıkar (kontrolör (d)) — snapshot superuser'la BOZULUR.
-- ════════════════════════════════════════════════════════════════════

insert into classes (id, organization_id, name, academic_year, capacity, location_id) values
  ('c1301010-0000-0000-0000-000000000008','c1101010-1010-1010-1010-101010101011','C1 cCorruptPayload','2098-2099',5,(select id from t_c1_loc where name='merkez'));
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, lottery_position
) values
  ('c1401010-0000-0000-0000-000000000106','c1101010-1010-1010-1010-101010101011','2098-2099','C1','CorruptPayload','2093-01-01','VeliCorruptPayload','05559936',(select id from t_c1_loc where name='merkez'),'male','havuz');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaacc1-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t_c1_lot values ('corrupt_payload', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','c1101010-1010-1010-1010-101010101011',
    'title','CorruptPayload','period','2098-2099','location_id',(select id from t_c1_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2098-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(jsonb_build_object(
        'key','genel','label','Genel','min_months',0,'max_months',120,
        'quota',1,'reserve_count',0,'class_ids', jsonb_build_array('c1301010-0000-0000-0000-000000000008'))),
      'priority_tiers', '[]'::jsonb, 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t_c1_lot where name='corrupt_payload')));

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_c1_lot where name='corrupt_payload');
-- rules.balance.gender/age KALDIRILIR — dagitim asamasinda motor bunu
-- gecersiz_payload ile REDDEDER (20260829130000:672-674).
update lottery_snapshots set payload = jsonb_set(payload, '{rules,balance}', '{}'::jsonb)
  where lottery_id = (select id from t_c1_lot where name='corrupt_payload')
    and lock_no = (select lock_no from lotteries where id = (select id from t_c1_lot where name='corrupt_payload'));

select throws_ok(
  format($$select public.lottery_draw(jsonb_build_object(
      'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
      'lottery_id','%s','beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'))$$,
    (select id::text from t_c1_lot where name='corrupt_payload')),
  'P0001','gecersiz_payload','B7c: bozuk snapshot (rules.balance eksik) -> motorun gecersiz_payload''i AYNEN yuzeye cikar'); -- 95

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM Q — B7(d): constraint_relaxed YAZIM YOLU — İKİ aile birimi (2'şer
-- kişi, class_preference='ayni'), İKİ sınıf (Big kapasite 3, Small
-- kapasite 1; Σ=4=quota). Aile birimleri dağıtımda HER ZAMAN tekillerden
-- ÖNCE işlenir (§5.4 md.6 "AİLE BİRİMLERİ ÖNCE") — bu yüzden hangi ailenin
-- ÖNCE/SONRA işleneceği shuffle'a bağlıdır (kader-bağlama/öncelik tier'i
-- YOK, ikisi de 'rest' tier'inde). Yapısal olarak GARANTİ: İLK işlenen aile
-- Big'e TAM PARÇA sığar (0+2<=3); SONRA işlenen aile için Big'de artık
-- yalnız 1 yer, Small'da 1 yer KALIR — HİÇBİRİ tek parça 2 kişiyi ALMAZ ->
-- BÖLÜNÜR. Assertion'lar HANGİ ailenin böldüğünü VARSAYMAZ — olayın kendi
-- `family_no` alanından DİNAMİK çözülür (ampirik doğrulama: task-9-report.md
-- düzeltme turu 1 — orijinal tek-aile + dogrudan kurgusu YANLIŞ çıktı,
-- aile birimleri dogrudan'dan ÖNCE işlendiği için dogrudan hiç kalabalık
-- YARATAMIYORDU; docker exec psql ile İKİ AYRI kurguda canlı doğrulandı).
-- ════════════════════════════════════════════════════════════════════

insert into classes (id, organization_id, name, academic_year, capacity, location_id) values
  ('c1301010-0000-0000-0000-000000000009','c1101010-1010-1010-1010-101010101011','C1 cSplitBig','2099-2100',3,(select id from t_c1_loc where name='merkez')),
  ('c1301010-0000-0000-0000-000000000010','c1101010-1010-1010-1010-101010101011','C1 cSplitSmall','2099-2100',1,(select id from t_c1_loc where name='merkez'));
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, lottery_position
) values
  ('c1401010-0000-0000-0000-000000000110','c1101010-1010-1010-1010-101010101011','2099-2100','C1','SplitFA1','2094-01-02','VeliSplitFA','05559938',(select id from t_c1_loc where name='merkez'),'female','havuz'),
  ('c1401010-0000-0000-0000-000000000111','c1101010-1010-1010-1010-101010101011','2099-2100','C1','SplitFA2','2094-01-03','VeliSplitFA','05559938',(select id from t_c1_loc where name='merkez'),'male','havuz'),
  ('c1401010-0000-0000-0000-000000000112','c1101010-1010-1010-1010-101010101011','2099-2100','C1','SplitFB1','2094-01-04','VeliSplitFB','05559939',(select id from t_c1_loc where name='merkez'),'female','havuz'),
  ('c1401010-0000-0000-0000-000000000113','c1101010-1010-1010-1010-101010101011','2099-2100','C1','SplitFB2','2094-01-05','VeliSplitFB','05559939',(select id from t_c1_loc where name='merkez'),'male','havuz');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaacc1-0000-0000-0000-000000000001","role":"authenticated"}', true);

select public.save_family_group(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011','action','create',
  'application_id','c1401010-0000-0000-0000-000000000110','draw_together',true,'class_preference','ayni'));
select public.save_family_group(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011','action','join',
  'application_id','c1401010-0000-0000-0000-000000000111',
  'family_group_id',(select family_group_id from applications where id='c1401010-0000-0000-0000-000000000110')));
select public.save_family_group(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011','action','create',
  'application_id','c1401010-0000-0000-0000-000000000112','draw_together',true,'class_preference','ayni'));
select public.save_family_group(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011','action','join',
  'application_id','c1401010-0000-0000-0000-000000000113',
  'family_group_id',(select family_group_id from applications where id='c1401010-0000-0000-0000-000000000112')));

insert into t_c1_lot values ('split', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','c1101010-1010-1010-1010-101010101011',
    'title','Split','period','2099-2100','location_id',(select id from t_c1_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2099-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(jsonb_build_object(
        'key','genel','label','Genel','min_months',0,'max_months',120,
        'quota',4,'reserve_count',0,'class_ids', jsonb_build_array(
          'c1301010-0000-0000-0000-000000000009','c1301010-0000-0000-0000-000000000010'))),
      'priority_tiers', '[]'::jsonb, 'family_unit', true,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t_c1_lot where name='split')));

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_c1_lot where name='split');

select public.lottery_draw(jsonb_build_object(
  'organization_id','c1101010-1010-1010-1010-101010101011','actor_id','aaaaacc1-0000-0000-0000-000000000001',
  'lottery_id', (select id from t_c1_lot where name='split'),
  'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'
));

select is(
  (select count(*)::int from lottery_events where lottery_id = (select id from t_c1_lot where name='split') and kind = 'constraint_relaxed'
    and payload->>'rule' = 'kapasite_bolme'),
  1, 'B7d: TAM 1 constraint_relaxed{rule:kapasite_bolme} olayi (iki aileden TAM BIRI boldu)'); -- 96
select is(
  (select count(*)::int from lottery_results where lottery_id = (select id from t_c1_lot where name='split') and outcome = 'placed'),
  4, 'B7d: DORT aday da placed (iki aile, bolunse de hepsi yerlesti)'); -- 97
select is(
  (select count(*)::int from lottery_unmet_requests where lottery_id = (select id from t_c1_lot where name='split') and kind = 'kapasite_bolme'),
  2, 'B7d: unmet 2 kapasite_bolme satiri (bolunen ailenin uyesi basina)'); -- 98
-- Bölünen ailenin family_group_no'su olayın KENDİSİNDEN dinamik cozulur —
-- assertion HANGİ ailenin (A/B) boldugunu varsaymaz (shuffle'a bagli).
select is(
  (select count(distinct r.class_id)::int
   from lottery_results r
   join lottery_entries e on e.lottery_id = r.lottery_id and e.candidate_no = r.candidate_no
   where r.lottery_id = (select id from t_c1_lot where name='split')
     and e.family_group_no::text = (
       select payload->>'family_no' from lottery_events
       where lottery_id = (select id from t_c1_lot where name='split') and kind = 'constraint_relaxed' and payload->>'rule' = 'kapasite_bolme'
       limit 1)),
  2, 'B7d: bolunen ailenin IKI uyesi FARKLI siniflara dustu (ayni tercihine RAGMEN)'); -- 99

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM R — ACL: yalnız service_role.
-- ════════════════════════════════════════════════════════════════════

select function_privs_are('public','lottery_draw', array['jsonb'], 'anon', array[]::text[],
  'anon rolune lottery_draw icin EXECUTE YOK');                                                                                    -- 100
select function_privs_are('public','lottery_draw', array['jsonb'], 'authenticated', array[]::text[],
  'authenticated rolune lottery_draw icin EXECUTE YOK (yalniz actor_id-parametreli service_role)');                                -- 101
select function_privs_are('public','lottery_draw', array['jsonb'], 'service_role', array['EXECUTE']::text[],
  'service_role rolune lottery_draw icin EXECUTE VAR');                                                                            -- 102

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM S — PII kapısı (dosyanın SONUNDA, 98b BÖLÜM M kalıbı AYNEN):
-- bu betiğin ürettiği TÜM lottery_events satırları.
-- ════════════════════════════════════════════════════════════════════

select is(
  (select bool_or(public.g41_pii_ihlali_var_mi(payload)) from lottery_events
    where organization_id = 'c1101010-1010-1010-1010-101010101011'),
  false, 'PII kapisi: bu betigin URETTIGI TUM lottery_events satirlari (happy+salon, lock+draw) TEMIZ');                           -- 103

select * from finish();
rollback;

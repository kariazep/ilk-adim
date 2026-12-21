-- G41 Görev 10 (docs/superpowers/specs/2026-08-27-kura-v2-design.md §3, §5.7,
-- §5.8, §5.9; .superpowers/sdd/2026-08-27-g41-kura-v2/task-10-brief.md) —
-- KAYIT/TERFİ RPC'leri: `enroll_application` v2, `save_application` withdraw
-- dalının kilit-sonrası/çekiliş-sonrası genişlemesi, `promote_reserve`.
--
-- "_a".."_c" adlandırması AYNEN (98_g41_akis_a/b/c.sql emsali) — bu dosya
-- AYRI, kendi fikstürleriyle (org D1, prefix 'd1…') izole bir dosyadır.
--
-- Kapsam: withdraw×locked bayrağı (payload donuk kanıtı) + withdraw×drawn-
-- placed vacated (gerekçesiz red + gerekçeli başarı + olay + status) +
-- withdraw×drawn-waitlisted hâlâ kura_kilitli (LV lottery); enroll sınıf
-- kaynağı üç dal (p.class_id sapma / son reserve_promoted / lottery_results)
-- + sapma notu zorunluluğu + sınıf-varlık-önce-sapma sırası + rezervli
-- kapasite (sinif_dolu {bekleyen_atanmis}) + withdrawn_after_lock-placed
-- enroll reddi + otomatik vacated + v1 salt-okunur uyum (class_id zorunlu,
-- kapasite atlanır) (LE + Lv1 lottery); promote_reserve (approved-değil
-- reddi, kendi/enroll'un tembel boşalma-tazeleme tetiklemesi, tekil terfi
-- mutlu yol, aile atomik terfi, yedek_bilet_sigmaz, bölme onayı [split],
-- kapasite [sinif_dolu], yedek_yok — hem "hiç boşalma yok" hem "boşalma
-- tükendi" biçimleriyle) (LT + LC lottery); kura_onaylandi muafiyet kanıtı
-- (approved kurada bu üç RPC — lotteries/lottery_results/lottery_entries/
-- lottery_snapshots satırları HİÇ değişmedi); audit_log kanıtları; ACL
-- (promote_reserve: yalnız authenticated); PII taraması (dosya sonunda).

begin;
create extension if not exists pgtap with schema extensions;
select plan(125);

-- ════════════════════════════════════════════════════════════════════
-- Kurulum — Org D1 (pro, active, lottery:true): owner O.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','d1000000-0000-0000-0000-000000000001','authenticated','authenticated','owner-d1@test.local', now());

insert into organizations (id, name, slug) values
  ('d1101010-1010-1010-1010-101010101011','Okul D1','okul-d1-test');

create temporary table t_d1_loc (name text primary key, id uuid);
insert into t_d1_loc values ('merkez', (select id from locations where organization_id = 'd1101010-1010-1010-1010-101010101011' limit 1));
grant select on t_d1_loc to authenticated;

insert into organization_members (organization_id, user_id, role, status) values
  ('d1101010-1010-1010-1010-101010101011','d1000000-0000-0000-0000-000000000001','owner','active');

-- ── Sınıflar (Merkez) ────────────────────────────────────────────────
insert into classes (id, organization_id, name, academic_year, capacity, location_id) values
  ('d1301010-0000-0000-0000-000000000001','d1101010-1010-1010-1010-101010101011','D1 cA (LT, dar)','2081-2082',2,(select id from t_d1_loc where name='merkez')),
  ('d1301010-0000-0000-0000-000000000002','d1101010-1010-1010-1010-101010101011','D1 cB (LT, genis)','2081-2082',5,(select id from t_d1_loc where name='merkez')),
  ('d1301010-0000-0000-0000-000000000003','d1101010-1010-1010-1010-101010101011','D1 cE (LE, dar)','2083-2084',2,(select id from t_d1_loc where name='merkez')),
  ('d1301010-0000-0000-0000-000000000004','d1101010-1010-1010-1010-101010101011','D1 cF (LE, genis)','2083-2084',5,(select id from t_d1_loc where name='merkez')),
  ('d1301010-0000-0000-0000-000000000005','d1101010-1010-1010-1010-101010101011','D1 cG (sapma hedefi)','2083-2084',5,(select id from t_d1_loc where name='merkez')),
  ('d1301010-0000-0000-0000-000000000006','d1101010-1010-1010-1010-101010101011','D1 cCap (LC, kapasite=1)','2082-2083',1,(select id from t_d1_loc where name='merkez')),
  ('d1301010-0000-0000-0000-000000000007','d1101010-1010-1010-1010-101010101011','D1 cV (LV, genis)','2086-2087',5,(select id from t_d1_loc where name='merkez')),
  ('d1301010-0000-0000-0000-000000000008','d1101010-1010-1010-1010-101010101011','D1 cCapAlt (O1/O2 override hedefi, genis)','2082-2083',5,(select id from t_d1_loc where name='merkez')),
  ('d1301010-0000-0000-0000-000000000009','d1101010-1010-1010-1010-101010101011','D1 cZ1 (LZ, kapasite=1)','2087-2088',1,(select id from t_d1_loc where name='merkez')),
  ('d1301010-0000-0000-0000-000000000010','d1101010-1010-1010-1010-101010101011','D1 cZ2 (LZ, genis — aile ''ayni'' kilit dogrulamasini gecsin diye)','2087-2088',5,(select id from t_d1_loc where name='merkez')),
  ('d1301010-0000-0000-0000-000000000011','d1101010-1010-1010-1010-101010101011','D1 cY1 (LY1, genis)','2088-2089',5,(select id from t_d1_loc where name='merkez')),
  ('d1301010-0000-0000-0000-000000000012','d1101010-1010-1010-1010-101010101011','D1 cY2 (LY2, genis)','2089-2090',5,(select id from t_d1_loc where name='merkez')),
  ('d1301010-0000-0000-0000-000000000013','d1101010-1010-1010-1010-101010101011','D1 cF1 (LF, genis, F2 testi)','2091-2092',5,(select id from t_d1_loc where name='merkez'));

reset role;

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM A — LT kurulur: sibling(P1,P2)+staff_child(R1)+aile(R2a,R2b).
--   quota=2 (kalan_asil=2), reserve_count=3, class_ids=[cA(2),cB(5)].
--   P1,P2 (tier1/sibling) HER ZAMAN placed (kalan_asil=2 ikisine de tam
--   yeter, sıra farketmez) → dagitimda İKİSİ DE cA'ya (rank1 count_after=1,
--   rank2 count_after=2 — cA cap=2'ye TAM sığar, cA DOLAR). R1 (tier2/
--   staff_child) HER ZAMAN reserve (kalan_asil=0). R2a/R2b (tier3/rest,
--   aile bileti size=2) HER ZAMAN reserve (reserve_count=3, R1(1)+aile(2)=3
--   TAM sığar, sıra farketmez). rank sürekli: placed{1,2}, R1 rank=3
--   (tier2 tier1'den SONRA işlenir — FIFO), aile rank={4,5}.
-- ════════════════════════════════════════════════════════════════════

-- P1/P2'ye ACIKCA cA tercihi verilir (preferred_class_ids) — dagitim skoru
-- (§5.4-6) `count_after`i skorun BIR TERIMI olarak kullanir (sinifi
-- DENGELEMEYE calisir, ilk sinifi doldurmaya DEGIL); tercih olmadan P1/P2
-- cA+cB'ye YAYILIRDI (300 puanlik tercih-ihlali cezasi, dengeleme
-- farkindan HER ZAMAN agir basar → ikisi de cA'da KALIR, kapasite=2 doluncaya
-- kadar).
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, priority_flags, preferred_class_ids
) values
  ('d1401010-0000-0000-0000-000000000041','d1101010-1010-1010-1010-101010101011','2081-2082','D1','P1','2076-01-01','VeliD1-41','05551900041',(select id from t_d1_loc where name='merkez'),'male','{"sibling":true}',array['d1301010-0000-0000-0000-000000000001']::uuid[]),
  ('d1401010-0000-0000-0000-000000000042','d1101010-1010-1010-1010-101010101011','2081-2082','D1','P2','2076-01-02','VeliD1-42','05551900042',(select id from t_d1_loc where name='merkez'),'female','{"sibling":true}',array['d1301010-0000-0000-0000-000000000001']::uuid[]),
  ('d1401010-0000-0000-0000-000000000043','d1101010-1010-1010-1010-101010101011','2081-2082','D1','R1','2076-01-03','VeliD1-43','05551900043',(select id from t_d1_loc where name='merkez'),'male','{"staff_child":true}','{}'),
  ('d1401010-0000-0000-0000-000000000044','d1101010-1010-1010-1010-101010101011','2081-2082','D1','R2a','2076-01-04','VeliD1-44','05551900044',(select id from t_d1_loc where name='merkez'),'female','{}','{}'),
  ('d1401010-0000-0000-0000-000000000045','d1101010-1010-1010-1010-101010101011','2081-2082','D1','R2b','2076-01-05','VeliD1-45','05551900045',(select id from t_d1_loc where name='merkez'),'male','{}','{}');

insert into application_family_groups (id, organization_id, period, draw_together, class_preference, created_by) values
  ('d1501010-0000-0000-0000-000000000001','d1101010-1010-1010-1010-101010101011','2081-2082', true, 'ayni', 'd1000000-0000-0000-0000-000000000001');

update applications set family_group_id = 'd1501010-0000-0000-0000-000000000001'
  where id in ('d1401010-0000-0000-0000-000000000044','d1401010-0000-0000-0000-000000000045');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select has_function('public','promote_reserve', array['jsonb'], 'promote_reserve fonksiyonu var');                             -- 1
select has_function('public','enroll_application', array['jsonb'], 'enroll_application fonksiyonu var');                      -- 2
select has_function('public','save_application', array['jsonb'], 'save_application fonksiyonu var');                          -- 3

create temporary table t_d1_lot (name text primary key, id uuid);

insert into t_d1_lot values ('lt', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','d1101010-1010-1010-1010-101010101011',
    'title','LT Terfi','period','2081-2082','location_id',(select id from t_d1_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2081-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','g1','label','Grup1','min_months',0,'max_months',120,
          'quota',2,'reserve_count',3,'class_ids', jsonb_build_array(
            'd1301010-0000-0000-0000-000000000001','d1301010-0000-0000-0000-000000000002'))
      ),
      'priority_tiers', jsonb_build_array(jsonb_build_array('sibling'), jsonb_build_array('staff_child')),
      'family_unit', true,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 5))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t_d1_lot where name='lt')));

select is(
  (select status from lotteries where id=(select id from t_d1_lot where name='lt')),
  'locked', 'LT: kilit basarili');                                                                                              -- 4

-- F0 (düzeltme turu 2, kontrolör kararı, YÜKSEK) — locked kurada approve
-- ARTIK reddedilir (draw hic yapilmamisken onaylanip geri donusuz bir
-- "tugla" olusturma deligi kapandi).
select throws_ok(
  $$select public.approve_lottery(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='lt')))$$,
  'P0001','gecersiz_durum','F0: locked kurada approve_lottery -> gecersiz_durum (draw hic yapilmadan onaylanamaz)');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM B — withdraw×locked bayrağı (§5.7): P1 üzerinde payload donuk
-- kanıtı; P2 üzerinde hafif tekrar (Görev 9 devri için — draw sonrası
-- OTOMATİK vacated tetikleyicisi olarak kullanılacak).
-- ════════════════════════════════════════════════════════════════════

create temporary table t_d1_hash as
select payload_hash as before_hash
from lottery_snapshots
where lottery_id = (select id from t_d1_lot where name='lt')
  and lock_no = (select lock_no from lotteries where id=(select id from t_d1_lot where name='lt'));

select lives_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','d1401010-0000-0000-0000-000000000041'))$$,
  'locked withdraw (P1): reddedilmez (§5.7 md.1)');                                                                             -- 5

select ok(
  (select withdrawn_after_lock and status = 'pending'
   from applications where id = 'd1401010-0000-0000-0000-000000000041'),
  'P1: withdrawn_after_lock=true, status DEGISMEDI (hala pending)');                                                            -- 6

select is(
  (select payload_hash from lottery_snapshots
    where lottery_id = (select id from t_d1_lot where name='lt')
      and lock_no = (select lock_no from lotteries where id=(select id from t_d1_lot where name='lt'))),
  (select before_hash from t_d1_hash),
  'locked withdraw: lottery_snapshots.payload_hash DONUK (degismedi)');                                                        -- 7

select isnt_empty(
  $$select 1 from audit_log where action='application.updated' and entity_type='application'
    and entity_id='d1401010-0000-0000-0000-000000000041' and (diff->>'action')='withdraw_after_lock'$$,
  'audit_log: withdraw_after_lock yazildi (P1)');                                                                              -- 8

select lives_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','d1401010-0000-0000-0000-000000000042'))$$,
  'locked withdraw (P2): reddedilmez (Gorev 9 devri icin bayraklanir)');                                                       -- 9

select ok(
  (select withdrawn_after_lock and status = 'pending' from applications where id = 'd1401010-0000-0000-0000-000000000042'),
  'P2: withdrawn_after_lock=true, status hala pending');                                                                       -- 10

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM C — LT çekilir + onaylanır. Y2 (düzeltme turu 1, kontrolör kararı)
--   kanıtı: draw BAŞARIYLA tamamlandığında withdrawn_after_lock'lu placed
--   adaylar (P1+P2) HEMEN — approve/promote_reserve BEKLENMEDEN —
--   uzlaştırılır: draw'dan HEMEN SONRA status ZATEN 'withdrawn', vacated
--   olayları ZATEN var.
-- ════════════════════════════════════════════════════════════════════

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_d1_lot where name='lt');

create temporary table t_d1_draw_lt as
select public.lottery_draw(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011','actor_id','d1000000-0000-0000-0000-000000000001',
  'lottery_id', (select id from t_d1_lot where name='lt'),
  'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'
)) as r;

select is((select (r->>'placed')::int from t_d1_draw_lt), 2, 'LT donus: placed=2 (P1+P2)');
select is((select (r->>'reserve')::int from t_d1_draw_lt), 3, 'LT donus: reserve=3 (R1+R2a+R2b)');

-- Y2 draw-wiring: P1+P2 draw SONUNDA ZATEN uzlaştırıldı (approve/promote_
-- reserve beklenmedi) — status='withdrawn', withdrawn_after_lock KORUNUR
-- (bayrak sıfırlanmaz, yalnız unlock sıfırlar — §5.6), vacated olayları var.
select ok(
  (select bool_and(status='withdrawn' and withdrawn_after_lock)
   from applications where id in ('d1401010-0000-0000-0000-000000000041','d1401010-0000-0000-0000-000000000042')),
  'Y2: P1+P2 draw SONUNDA HEMEN uzlastirildi (status=withdrawn, bayrak korunur)');

select is(
  (select count(*)::int from lottery_placement_events
    where kind='vacated' and application_id in
      ('d1401010-0000-0000-0000-000000000041','d1401010-0000-0000-0000-000000000042')
      and note like 'Otomatik:%'),
  2, 'Y2: draw SONUNDA IKI otomatik vacated satiri (approve/promote_reserve beklenmedi)');

select ok(
  (select bool_and(class_id = 'd1301010-0000-0000-0000-000000000001')
   from lottery_results where lottery_id=(select id from t_d1_lot where name='lt') and outcome='placed'),
  'P1+P2: ikisi de cA''ya atandi (cA cap=2 tam doldu)');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select ok(
  (select (public.approve_lottery(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='lt')))->>'status') = 'approved'),
  'LT: approve basarili');

create temporary table t_d1_lt_before as
select result_hash, assignment_hash, rules_hash, seed_hash,
  (select count(*)::int from lottery_results where lottery_id=(select id from t_d1_lot where name='lt')) as results_n,
  (select count(*)::int from lottery_entries where lottery_id=(select id from t_d1_lot where name='lt')) as entries_n,
  (select count(*)::int from lottery_snapshots where lottery_id=(select id from t_d1_lot where name='lt')) as snapshots_n
from lotteries where id=(select id from t_d1_lot where name='lt');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM D — enroll_application'ın KENDİ withdrawn_after_lock savunması
--   (Y2 sonrası artık NORMAL akışta ULAŞILMAZ — draw ZATEN her placed+
--   flagged adayı uzlaştırıyor; bu dal yalnız SAVUNMA — veri bütünlüğü
--   anomalisi/elle müdahale — içindir). P1 (ZATEN withdrawn) superuser'la
--   YAPAY olarak status='placed' + bayrak=true'ya GERİ DÖNDÜRÜLÜR (normal
--   akışta asla oluşmayacak bir durum simüle edilir), sonra enroll denemesi
--   DOĞRUDAN reddeder, YAN ETKİSİZ (Postgres statement atomikliği —
--   migration başlığı, karar f).
-- ════════════════════════════════════════════════════════════════════
reset role;
update applications set status = 'placed', withdrawn_after_lock = true
  where id = 'd1401010-0000-0000-0000-000000000041';

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.enroll_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'application_id','d1401010-0000-0000-0000-000000000041'))$$,
  'P0001','gecersiz_durum','P1 (yapay olarak placed+flagged) enroll denemesi -> gecersiz_durum (savunma, yan etkisiz)');

select ok(
  (select status='placed' and withdrawn_after_lock from applications where id='d1401010-0000-0000-0000-000000000041'),
  'P1: enroll denemesi YAN ETKİSİZ (hicbir sey DEGISMEDI)');

-- Testten sonra GERÇEK duruma (withdrawn) geri alinir — sonraki bolumler
-- P1'in ZATEN uzlastirilmis oldugunu varsayar.
reset role;
update applications set status = 'withdrawn' where id = 'd1401010-0000-0000-0000-000000000041';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM E — promote_reserve: approved-değil reddi + tekil terfi mutlu yol
--   (R1, P1/P2'nin (ikisi de cA, draw SONUNDA ZATEN uzlastirilmis) bosalttigi
--   sinif — available_count BASTAN 2).
-- ════════════════════════════════════════════════════════════════════
reset role;

insert into lotteries (id, organization_id, period, title, quota, status, created_by, location_id, ceremony_at) values
  ('d1901010-0000-0000-0000-000000000004','d1101010-1010-1010-1010-101010101011','2084-2085','D1 Onaysiz',1,'drawn','d1000000-0000-0000-0000-000000000001',(select id from t_d1_loc where name='merkez'), now() - interval '1 hour');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.promote_reserve(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id','d1901010-0000-0000-0000-000000000004'))$$,
  'P0001','kura_onaysiz','promote_reserve: approved OLMAYAN (drawn) kurada -> kura_onaysiz');

select is(
  (select (r->>'group') from (
    select public.promote_reserve(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='lt'))) as r
  ) x),
  'g1', 'promote_reserve(LT) #1: hedef grup g1');

select ok(
  (select status='placed' from applications where id='d1401010-0000-0000-0000-000000000043'),
  'R1: terfi sonrasi status=placed');

select is(
  (select outcome from lottery_results where lottery_id=(select id from t_d1_lot where name='lt') and candidate_no=(
    select candidate_no from lottery_entries where lottery_id=(select id from t_d1_lot where name='lt') and application_id='d1401010-0000-0000-0000-000000000043')),
  'reserve', 'R1: lottery_results.outcome DEGISMEDI (hala reserve)');

select isnt_empty(
  $$select 1 from lottery_placement_events
    where kind='reserve_promoted' and application_id='d1401010-0000-0000-0000-000000000043'
      and class_id='d1301010-0000-0000-0000-000000000001' and split=false$$,
  'lottery_placement_events: R1 reserve_promoted, class=cA (P1/P2''nin bosalttigi sinif, ikisi de cA), split=false');

select isnt_empty(
  $$select 1 from lottery_events where lottery_id=(select id from t_d1_lot where name='lt')
      and kind='reserve_called' and (payload->>'group')='g1' and (payload->>'candidate_no')=(
        select candidate_no::text from lottery_entries where lottery_id=(select id from t_d1_lot where name='lt') and application_id='d1401010-0000-0000-0000-000000000043')$$,
  'lottery_events: kamu olayi reserve_called (R1)');

select isnt_empty(
  $$select 1 from audit_log where action='lottery.reserve_promoted' and entity_type='lottery'
    and entity_id=(select id from t_d1_lot where name='lt')$$,
  'audit_log: lottery.reserve_promoted yazildi');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM F — yedek_bilet_sigmaz (aile bileti size=2 > kullanilabilir=1) →
--   aile_bolme_onayi ile gerekceli bolme (split).
-- ════════════════════════════════════════════════════════════════════

select throws_ok(
  $$select public.promote_reserve(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='lt')))$$,
  'P0001','yedek_bilet_sigmaz','promote_reserve(LT) #2: aile bileti(2) > bosalma(1) -> yedek_bilet_sigmaz');                    -- 28

select is(
  (select (r->>'split')::boolean from (
    select public.promote_reserve(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='lt'),
      'aile_bolme_onayi', true)) as r
  ) x),
  true, 'promote_reserve(LT) #3: aile_bolme_onayi ile split=true');                                                             -- 29

select is(
  (select count(*)::int from applications
    where id in ('d1401010-0000-0000-0000-000000000044','d1401010-0000-0000-0000-000000000045') and status='placed'),
  1, 'aile bileti: TAM 1 uye terfi etti (bolundu)');                                                                            -- 30

select is(
  (select count(*)::int from applications
    where id in ('d1401010-0000-0000-0000-000000000044','d1401010-0000-0000-0000-000000000045') and status='waitlisted'),
  1, 'aile bileti: DIGER uye hala waitlisted (terfi etmedi)');                                                                  -- 31

-- candidate_no atamasi §5.2 md.3 geregi RASTGELE sirayla yapilir (kilit
-- adayları `gen_random_bytes(8)` sirasiyla numaralar) — R2a/R2b'den HANGISI
-- KUCUK candidate_no aldigi bu yuzden SEED'e bagli; DINAMIK sorguyla cozulur
-- (motorun kendi "candidate_no ASC" bolme ilkesini — §5.4-6 — DOGRU
-- uyguladigini kanitlamak icin, HANGI spesifik application oldugundan
-- BAGIMSIZ).
create temporary table t_d1_family_order as
select id, candidate_no
from lottery_entries
where lottery_id=(select id from t_d1_lot where name='lt')
  and application_id in ('d1401010-0000-0000-0000-000000000044','d1401010-0000-0000-0000-000000000045')
order by candidate_no asc;

select ok(
  (select status='placed' from applications where id=(
    select application_id from lottery_entries
    where lottery_id=(select id from t_d1_lot where name='lt')
      and candidate_no=(select min(candidate_no) from t_d1_family_order))),
  'aile bileti: candidate_no KUCUK olan uye terfi eden oldu (§5.4-6 bolme ilkesi)');                                             -- 32

select isnt_empty(
  format($$select 1 from lottery_placement_events
    where kind='reserve_promoted' and application_id='%s'
      and class_id='d1301010-0000-0000-0000-000000000001' and split=true$$,
    (select application_id::text from lottery_entries
      where lottery_id=(select id from t_d1_lot where name='lt')
        and candidate_no=(select min(candidate_no) from t_d1_family_order))),
  'lottery_placement_events: kucuk-candidate_no''lu uye reserve_promoted split=true, class=cA');                                -- 33

select isnt_empty(
  $$select 1 from lottery_unmet_requests where lottery_id=(select id from t_d1_lot where name='lt')
      and kind='aile_bolundu' and age_group_key='g1'$$,
  'lottery_unmet_requests: aile_bolundu satiri yazildi');                                                                       -- 34

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM G — yedek_yok (bosalma tukendi; R2b hala reserve ama bosalma yok).
-- ════════════════════════════════════════════════════════════════════

select throws_ok(
  $$select public.promote_reserve(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='lt')))$$,
  'P0001','yedek_yok','promote_reserve(LT) #4: bosalma tukendi (R2b hala reserve, ama available=0) -> yedek_yok');              -- 35

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM H — kura_onaylandi muafiyet kanıtı: LT'nin lotteries/lottery_
--   results/lottery_entries/lottery_snapshots satırları TÜM promote_
--   reserve/enroll_application çağrılarından SONRA HİÇ değişmedi.
-- ════════════════════════════════════════════════════════════════════

select is(
  (select result_hash from lotteries where id=(select id from t_d1_lot where name='lt')),
  (select result_hash from t_d1_lt_before),
  'kura_onaylandi muafiyeti: lotteries.result_hash DEGISMEDI');                                                                 -- 36
select is(
  (select assignment_hash from lotteries where id=(select id from t_d1_lot where name='lt')),
  (select assignment_hash from t_d1_lt_before),
  'kura_onaylandi muafiyeti: lotteries.assignment_hash DEGISMEDI');                                                             -- 37
select is(
  (select rules_hash from lotteries where id=(select id from t_d1_lot where name='lt')),
  (select rules_hash from t_d1_lt_before),
  'kura_onaylandi muafiyeti: lotteries.rules_hash DEGISMEDI');                                                                  -- 38
select is(
  (select count(*)::int from lottery_results where lottery_id=(select id from t_d1_lot where name='lt')),
  (select results_n from t_d1_lt_before),
  'kura_onaylandi muafiyeti: lottery_results satir SAYISI DEGISMEDI');                                                          -- 39
select is(
  (select count(*)::int from lottery_entries where lottery_id=(select id from t_d1_lot where name='lt')),
  (select entries_n from t_d1_lt_before),
  'kura_onaylandi muafiyeti: lottery_entries satir SAYISI DEGISMEDI');                                                          -- 40
select is(
  (select count(*)::int from lottery_snapshots where lottery_id=(select id from t_d1_lot where name='lt')),
  (select snapshots_n from t_d1_lt_before),
  'kura_onaylandi muafiyeti: lottery_snapshots satir SAYISI DEGISMEDI (yeni lock_no YOK)');                                     -- 41

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM I — LC (promote_reserve kapasite/sinif_dolu testi).
--   quota=1, reserve_count=1, class_ids=[cCap(cap=1)]. KX placed->cCap
--   (dolu), KY reserve.
-- ════════════════════════════════════════════════════════════════════
reset role;

insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender
) values
  ('d1401010-0000-0000-0000-000000000046','d1101010-1010-1010-1010-101010101011','2082-2083','D1','KX','2077-01-01','VeliD1-46','05551900046',(select id from t_d1_loc where name='merkez'),'male'),
  ('d1401010-0000-0000-0000-000000000047','d1101010-1010-1010-1010-101010101011','2082-2083','D1','KY','2077-01-02','VeliD1-47','05551900047',(select id from t_d1_loc where name='merkez'),'female');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t_d1_lot values ('lc', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','d1101010-1010-1010-1010-101010101011',
    'title','LC Kapasite','period','2082-2083','location_id',(select id from t_d1_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2082-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','gc','label','GrupC','min_months',0,'max_months',120,
          'quota',1,'reserve_count',1,'class_ids', jsonb_build_array('d1301010-0000-0000-0000-000000000006'))
      ),
      'priority_tiers', '[]'::jsonb, 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 5))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t_d1_lot where name='lc')));

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_d1_lot where name='lc');

select public.lottery_draw(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011','actor_id','d1000000-0000-0000-0000-000000000001',
  'lottery_id', (select id from t_d1_lot where name='lc'),
  'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'
));

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select public.approve_lottery(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011','lottery_id',(select id::text from t_d1_lot where name='lc')));

-- candidate_no atamasi RASTGELE oldugundan (§5.2 md.3) KX/KY'den HANGISI
-- placed/reserve oldugu SEED'e bagli — DINAMIK sorguyla cozulur (LV
-- bolumundeki AYNI teknik).
create temporary table t_d1_lc_ids as
select
  (select application_id from lottery_results where lottery_id=(select id from t_d1_lot where name='lc') and outcome='placed') as placed_id,
  (select application_id from lottery_results where lottery_id=(select id from t_d1_lot where name='lc') and outcome='reserve') as reserve_id;

-- placed olani gerekceyle geri cek -> vacated, cCap'te 1 bosalma acilir.
select lives_ok(
  format($$select public.save_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','%s',
      'withdraw_note','Aile tasindi (test).'))$$, (select placed_id::text from t_d1_lc_ids)),
  'LC: placed aday gerekceyle geri cekildi (vacated)');                                                                         -- 42

-- cCap'e DOGRUDAN (kuradan bagimsiz) bir cocuk kaydedilmis gibi simule
-- edilir (superuser) — bosalan koltugu hemen dolduran DIS bir etken.
reset role;
insert into children (organization_id, class_id, first_name, last_name, birth_date, gender, enrollment_date, status)
values ('d1101010-1010-1010-1010-101010101011','d1301010-0000-0000-0000-000000000006','Disaridan','Kayitli','2077-06-01','male',current_date,'active');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.promote_reserve(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='lc')))$$,
  'P0001','sinif_dolu','LC: reserve aday terfi denemesi -> sinif_dolu (cCap disaridan dolduruldu)');                            -- 43

select is(
  (select status from applications where id=(select reserve_id from t_d1_lc_ids)),
  'waitlisted', 'LC: reserve aday sinif_dolu SONRASI hala waitlisted (yan etkisiz basarisizlik)');                              -- 44


-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM I devamı — O1 (düzeltme turu 1, kontrolör kararı): promote_
--   reserve'e opsiyonel class_id override'ı, sinif_dolu kilidini çözer.
--   KY (LC) hâlâ waitlisted/reserve, terfi edilmemiş — tek kullanılabilir
--   boşalma (cCap, kapasite doldu) HÂLÂ el değmemiş (önceki iki başarısız
--   deneme — deviation-notu YOK testi de dahil — hiçbir şey YAZMADI).
-- ════════════════════════════════════════════════════════════════════

select throws_ok(
  $$select public.promote_reserve(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='lc'),
      'class_id','d1301010-0000-0000-0000-000000000008'))$$,
  'P0001','gecersiz_girdi','O1: class_id override (cCap''tan farkli) notsuz -> gecersiz_girdi');

select is(
  (select (r->>'split')::boolean from (
    select public.promote_reserve(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='lc'),
      'class_id','d1301010-0000-0000-0000-000000000008',
      'deviation_note','Personel karari: alternatif sinif (test).')) as r
  ) x),
  false, 'O1: KY class_id override (cCapAlt, notlu) ile basariyla terfi etti (sinif_dolu kilidi cozuldu)');

select is(
  (select status from applications where id=(select reserve_id from t_d1_lc_ids)),
  'placed', 'O1: KY status=placed (override ile terfi basarili)');

select isnt_empty(
  format($$select 1 from lottery_placement_events
      where kind='reserve_promoted' and application_id='%s' and class_id='d1301010-0000-0000-0000-000000000008'$$,
    (select reserve_id::text from t_d1_lc_ids)),
  'O1: lottery_placement_events class_id=cCapAlt (override) yazildi');

select isnt_empty(
  $$select 1 from audit_log where action='lottery.reserve_promoted' and entity_type='lottery'
    and entity_id=(select id from t_d1_lot where name='lc') and (diff->>'deviation')='true'$$,
  'O1: audit_log deviation=true yazildi');

-- F1 (düzeltme turu 2, kontrolör kararı, ÖNEMLİ) — promote_reserve class_id
-- override'ı ARTIK DOĞRULANIYOR: var olmayan (çapraz-org/silinmiş benzeri)
-- bir sınıf -> sinif_bulunamadi (ham FK/23503 SIZINTISI YOK, kapasite
-- kapısı coalesce ile SESSIZCE atlanmiyor). Bu denetim LOTTERY durumundan
-- BAĞIMSIZ en erken noktada çalışır — LC zaten approved/kısmen tükenmiş
-- olsa bile aynı şekilde reddeder.
select throws_ok(
  format($$select public.promote_reserve(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='lc'),
      'class_id','%s'))$$, gen_random_uuid()::text),
  'P0001','sinif_bulunamadi','F1: var olmayan class_id override -> sinif_bulunamadi (dogrulama eklendi)');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM I devamı — O2 (düzeltme turu 1, kontrolör kararı): enroll'un sapma
--   denetimi v_atanan_class_id NULL iken de sapma sayar. Yapay anomali
--   (superuser): status='placed' ama lottery_results.outcome='reserve'
--   (approved LC kurasına bağlı, promote edilmemiş) — g41_atanan_sinif
--   HİÇBİR ŞEY bulamaz (NULL), yalnız p.class_id ile enroll edilebilir.
-- ════════════════════════════════════════════════════════════════════
reset role;

insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, status
) values
  ('d1401010-0000-0000-0000-000000000099','d1101010-1010-1010-1010-101010101011','2082-2083','D1','O2Anomali','2077-01-03','VeliD1-99','05551900099',(select id from t_d1_loc where name='merkez'),'male','placed');

insert into lottery_results (organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind, class_id)
values ('d1101010-1010-1010-1010-101010101011',(select id from t_d1_lot where name='lc'),'d1401010-0000-0000-0000-000000000099','reserve',99,'gc',99,'kura',null);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.enroll_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'application_id','d1401010-0000-0000-0000-000000000099',
      'class_id','d1301010-0000-0000-0000-000000000008'))$$,
  'P0001','gecersiz_girdi','O2: atanan sinif NULL iken p.class_id verilmesi de sapma sayilir, notsuz -> gecersiz_girdi');

create temporary table t_d1_o2_child as
select public.enroll_application(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011',
  'application_id','d1401010-0000-0000-0000-000000000099',
  'class_id','d1301010-0000-0000-0000-000000000008',
  'deviation_note','Atanan sinif yok, personel secti (test O2).')) as id;

select ok((select id is not null from t_d1_o2_child), 'O2: notlu sapma ile enroll basarili');

select is(
  (select diff->'assigned_class_id' from audit_log
    where action='application.enrolled' and entity_id='d1401010-0000-0000-0000-000000000099' order by created_at desc limit 1),
  'null'::jsonb, 'O2: audit diff assigned_class_id=null (atanan bilinmiyordu)');

select is(
  (select (diff->>'deviation')::boolean from audit_log
    where action='application.enrolled' and entity_id='d1401010-0000-0000-0000-000000000099' order by created_at desc limit 1),
  true, 'O2: audit diff deviation=true');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM I' — LY1: Y2 draw-wiring, reserve_count=0 senaryosu + başarısız
--   promote sonrası tazelemenin kalıcılığı.
--   quota=1, reserve_count=0, class_ids=[cY1]. Tek aday YD1 locked'da
--   vazgeçer (bayrak), draw YİNE placed yapar (kalan_asil=1, tek aday) —
--   reserve_count=0 olduğundan yedek kuyruğu YOK, tembel tazeleme YALNIZ
--   draw'ın kendi wiring'i (Y2) ile tetiklenir.
-- ════════════════════════════════════════════════════════════════════
reset role;

insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender
) values
  ('d1401010-0000-0000-0000-000000000060','d1101010-1010-1010-1010-101010101011','2088-2089','D1','YD1','2083-01-01','VeliD1-60','05551900060',(select id from t_d1_loc where name='merkez'),'male');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t_d1_lot values ('ly1', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','d1101010-1010-1010-1010-101010101011',
    'title','LY1 Y2 Draw Wiring','period','2088-2089','location_id',(select id from t_d1_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2088-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','gd0','label','GrupD0','min_months',0,'max_months',120,
          'quota',1,'reserve_count',0,'class_ids', jsonb_build_array('d1301010-0000-0000-0000-000000000011'))
      ),
      'priority_tiers', '[]'::jsonb, 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 5))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t_d1_lot where name='ly1')));

select lives_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','d1401010-0000-0000-0000-000000000060'))$$,
  'LY1: YD1 locked''da vazgecer (bayrak)');

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_d1_lot where name='ly1');

select public.lottery_draw(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011','actor_id','d1000000-0000-0000-0000-000000000001',
  'lottery_id', (select id from t_d1_lot where name='ly1'),
  'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'
));

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select ok(
  (select status='withdrawn' from applications where id='d1401010-0000-0000-0000-000000000060'),
  'LY1 (Y2): draw SONUNDA YD1 HEMEN uzlastirildi (reserve_count=0, yedek kuyrugu YOK)');

select isnt_empty(
  $$select 1 from lottery_placement_events
    where kind='vacated' and application_id='d1401010-0000-0000-0000-000000000060' and note like 'Otomatik:%'$$,
  'LY1 (Y2): draw SONUNDA vacated satiri ZATEN var (approve/promote_reserve beklenmedi)');

select ok(
  (select (public.approve_lottery(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='ly1')))->>'status') = 'approved'),
  'LY1: approve basarili');

-- reserve_count=0 -> HIC yedek yok -> promote_reserve BASARISIZ (yedek_yok)
-- OLMASINA RAGMEN draw'in yazdigi vacated satiri KALICI kalir (BASKA hicbir
-- sey onu SILMEZ/geri ALMAZ — basarisiz bir SONRAKI cagri ERKEN yazilani
-- ETKILEMEZ).
select throws_ok(
  $$select public.promote_reserve(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='ly1')))$$,
  'P0001','yedek_yok','LY1: reserve_count=0, yedek YOK -> promote_reserve basarisiz (yedek_yok)');

select isnt_empty(
  $$select 1 from lottery_placement_events
    where kind='vacated' and application_id='d1401010-0000-0000-0000-000000000060' and note like 'Otomatik:%'$$,
  'LY1: basarisiz promote SONRASI draw''in yazdigi vacated satiri HALA KALICI (approve/draw yolundan)');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM I'' — LY2: Y1 (düzeltme turu 1, kontrolör kararı, YÜKSEK) —
--   kilit sonrası vazgeçip reserve çıkan aday (YB) HEDEF olarak SEÇİLMEZ,
--   terfi SIRADAKİNE (YC) geçer.
--   quota=1, reserve_count=2, class_ids=[cY2]. priority_tiers=
--   [['sibling'],['staff_child']]: YA(sibling)->tier1->placed(asil, tek
--   kontenjan). YB(staff_child)->tier2->reserve, rank KUCUK (tier1'den
--   HEMEN sonra). YC(bayraksiz)->tier3(rest)->reserve, rank BUYUK.
-- ════════════════════════════════════════════════════════════════════
reset role;

insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, priority_flags
) values
  ('d1401010-0000-0000-0000-000000000061','d1101010-1010-1010-1010-101010101011','2089-2090','D1','YA','2084-01-01','VeliD1-61','05551900061',(select id from t_d1_loc where name='merkez'),'male','{"sibling":true}'),
  ('d1401010-0000-0000-0000-000000000062','d1101010-1010-1010-1010-101010101011','2089-2090','D1','YB','2084-01-02','VeliD1-62','05551900062',(select id from t_d1_loc where name='merkez'),'female','{"staff_child":true}'),
  ('d1401010-0000-0000-0000-000000000063','d1101010-1010-1010-1010-101010101011','2089-2090','D1','YC','2084-01-03','VeliD1-63','05551900063',(select id from t_d1_loc where name='merkez'),'male','{}');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t_d1_lot values ('ly2', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','d1101010-1010-1010-1010-101010101011',
    'title','LY2 Y1 Olu Kilit','period','2089-2090','location_id',(select id from t_d1_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2089-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','gy','label','GrupY','min_months',0,'max_months',120,
          'quota',1,'reserve_count',2,'class_ids', jsonb_build_array('d1301010-0000-0000-0000-000000000012'))
      ),
      'priority_tiers', jsonb_build_array(jsonb_build_array('sibling'), jsonb_build_array('staff_child')),
      'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 5))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t_d1_lot where name='ly2')));

-- YB locked'da vazgecer (bayrak) — HENUZ RESERVE OLDUGU BILINMIYOR (draw
-- henuz cekilmedi), tam olarak spec'in tarif ettigi "kilit sonrasi
-- vazgecme" senaryosu.
select lives_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','d1401010-0000-0000-0000-000000000062'))$$,
  'LY2: YB locked''da vazgecer (bayrak) — daha sonra RESERVE cikacak');

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_d1_lot where name='ly2');

select public.lottery_draw(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011','actor_id','d1000000-0000-0000-0000-000000000001',
  'lottery_id', (select id from t_d1_lot where name='ly2'),
  'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'
));

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select ok(
  (select status='placed' from applications where id='d1401010-0000-0000-0000-000000000061'),
  'LY2: YA (tier1/sibling) placed (asil)');

select ok(
  (select status='waitlisted' and withdrawn_after_lock
   from applications where id='d1401010-0000-0000-0000-000000000062'),
  'LY2: YB RESERVE cikti (status=waitlisted) VE bayrak HALA true — draw''in Y2 wiring''i ONU DOKUNMAZ (yalniz placed+bayrakliyi uzlastirir)');

select ok(
  (select status='waitlisted' and not withdrawn_after_lock
   from applications where id='d1401010-0000-0000-0000-000000000063'),
  'LY2: YC RESERVE cikti (status=waitlisted), bayraksiz');

select ok(
  (select lr_b.rank < lr_c.rank
   from lottery_results lr_b, lottery_results lr_c
   where lr_b.lottery_id=(select id from t_d1_lot where name='ly2') and lr_b.application_id='d1401010-0000-0000-0000-000000000062'
     and lr_c.lottery_id=(select id from t_d1_lot where name='ly2') and lr_c.application_id='d1401010-0000-0000-0000-000000000063'),
  'LY2: YB (tier2) rank YC''den (tier3) KUCUK — tier sirasi garantili');

select ok(
  (select (public.approve_lottery(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='ly2')))->>'status') = 'approved'),
  'LY2: approve basarili');

-- YA'yi (placed) gerekceyle geri cek -> vacated, cY2'de 1 bosalma acilir.
select lives_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','d1401010-0000-0000-0000-000000000061',
      'withdraw_note','Test bosalma (Y1 senaryosu).'))$$,
  'LY2: YA gerekceyle geri cekildi (vacated, 1 bosalma acildi)');

-- Y1 FIX: promote_reserve YB'yi (kucuk rank AMA bayrakli/olu) ATLAR, YC'yi
-- (siradaki uygun aday) terfi ettirir.
select is(
  (select (r->>'group') from (
    select public.promote_reserve(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='ly2'))) as r
  ) x),
  'gy', 'LY2: promote_reserve basarili (grup gy)');

select ok(
  (select status='placed' from applications where id='d1401010-0000-0000-0000-000000000063'),
  'Y1: YC (siradaki, bayraksiz) terfi etti — "haksiz sinif_dolu" senaryosu ARTIK GECMIYOR, dogru aday BASARIYLA terfi etti');

select ok(
  (select status='waitlisted' and withdrawn_after_lock
   from applications where id='d1401010-0000-0000-0000-000000000062'),
  'Y1: YB (kucuk rank AMA bayrakli/olu) HEDEF SECILMEDI — hala waitlisted, terfi ETMEDI');

select is_empty(
  $$select 1 from lottery_placement_events
    where kind='reserve_promoted' and application_id='d1401010-0000-0000-0000-000000000062'$$,
  'Y1: YB icin reserve_promoted satiri YOK (hic terfi denenmedi)');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM I''' — LZ: item 5 (düzeltme turu 1, kontrolör kararı) — aile
--   'ayni' tercih ettigi halde terfi FARKLI siniflara AYRILIRSA
--   lottery_unmet_requests(kind='ayni') yazilir.
--   quota=2, reserve_count=2, class_ids=[cZ1(cap=1),cZ2(cap=1)]. ZA/ZB
--   (tekil, asil) HER BIRI AYRI sinifa DUSER (cZ1 dolunca ZB otomatik
--   cZ2'ye — HARD kapasite kisiti, tercih tricki GEREKMEZ). ZC/ZD (aile,
--   class_preference='ayni') reserve (kalan_asil=0).
-- ════════════════════════════════════════════════════════════════════
reset role;

-- ZA/ZB'ye ACIKCA 'sibling' bayragi (tier1) verilir — tiers'siz olsaydi
-- ZA/ZB VE aile bileti (ZC/ZD) AYNI tekil tier'de KARISIK siralanirdi (shuffle
-- RASTGELE aile biletini ONCE getirebilirdi, kalan_asil=2 ile TAM sigar ve
-- aile YANLISLIKLA asil cikardi — LT/LE'deki AYNI teknik, gozlemlenen
-- flakiness DUZELTMESI).
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, priority_flags
) values
  ('d1401010-0000-0000-0000-000000000064','d1101010-1010-1010-1010-101010101011','2087-2088','D1','ZA','2082-01-01','VeliD1-64','05551900064',(select id from t_d1_loc where name='merkez'),'male','{"sibling":true}'),
  ('d1401010-0000-0000-0000-000000000065','d1101010-1010-1010-1010-101010101011','2087-2088','D1','ZB','2082-01-02','VeliD1-65','05551900065',(select id from t_d1_loc where name='merkez'),'female','{"sibling":true}');

insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender
) values
  ('d1401010-0000-0000-0000-000000000066','d1101010-1010-1010-1010-101010101011','2087-2088','D1','ZC','2082-01-03','VeliD1-66','05551900066',(select id from t_d1_loc where name='merkez'),'male'),
  ('d1401010-0000-0000-0000-000000000067','d1101010-1010-1010-1010-101010101011','2087-2088','D1','ZD','2082-01-04','VeliD1-67','05551900067',(select id from t_d1_loc where name='merkez'),'female');

insert into application_family_groups (id, organization_id, period, draw_together, class_preference, created_by) values
  ('d1501010-0000-0000-0000-000000000002','d1101010-1010-1010-1010-101010101011','2087-2088', true, 'ayni', 'd1000000-0000-0000-0000-000000000001');

update applications set family_group_id = 'd1501010-0000-0000-0000-000000000002'
  where id in ('d1401010-0000-0000-0000-000000000066','d1401010-0000-0000-0000-000000000067');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t_d1_lot values ('lz', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','d1101010-1010-1010-1010-101010101011',
    'title','LZ Aile Ayni Ayrilma','period','2087-2088','location_id',(select id from t_d1_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2087-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','gz','label','GrupZ','min_months',0,'max_months',120,
          'quota',2,'reserve_count',2,'class_ids', jsonb_build_array(
            'd1301010-0000-0000-0000-000000000009','d1301010-0000-0000-0000-000000000010'))
      ),
      'priority_tiers', jsonb_build_array(jsonb_build_array('sibling')), 'family_unit', true,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 5))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t_d1_lot where name='lz')));

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_d1_lot where name='lz');

select public.lottery_draw(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011','actor_id','d1000000-0000-0000-0000-000000000001',
  'lottery_id', (select id from t_d1_lot where name='lz'),
  'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'
));

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select ok(
  (select bool_and(status='placed') from applications
    where id in ('d1401010-0000-0000-0000-000000000064','d1401010-0000-0000-0000-000000000065')),
  'LZ: ZA+ZB ikisi de placed (asil)');

select is(
  (select count(distinct class_id)::int from lottery_results
    where lottery_id=(select id from t_d1_lot where name='lz') and outcome='placed'),
  2, 'LZ: ZA+ZB FARKLI siniflara dustu (cZ1 dolunca ZB cZ2''ye, hard kapasite)');

select ok(
  (select (public.approve_lottery(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='lz')))->>'status') = 'approved'),
  'LZ: approve basarili');

select lives_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','d1401010-0000-0000-0000-000000000064',
      'withdraw_note','Test bosalma (item5, ZA).'))$$,
  'LZ: ZA gerekceyle geri cekildi (cZ1''de bosalma)');

select lives_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','d1401010-0000-0000-0000-000000000065',
      'withdraw_note','Test bosalma (item5, ZB).'))$$,
  'LZ: ZB gerekceyle geri cekildi (cZ2''de bosalma)');

select is(
  (select (r->>'split')::boolean from (
    select public.promote_reserve(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='lz'))) as r
  ) x),
  false, 'LZ: aile bileti (ZC+ZD) TAM terfi etti (2=2, split=false)');

select is(
  (select count(*)::int from applications
    where id in ('d1401010-0000-0000-0000-000000000066','d1401010-0000-0000-0000-000000000067') and status='placed'),
  2, 'LZ: ZC+ZD ikisi de placed');

select is(
  (select count(distinct class_id)::int from lottery_placement_events
    where kind='reserve_promoted' and application_id in
      ('d1401010-0000-0000-0000-000000000066','d1401010-0000-0000-0000-000000000067')),
  2, 'item5: ZC+ZD FARKLI siniflara terfi etti (cZ1/cZ2 FIFO tuketimi)');

select isnt_empty(
  $$select 1 from lottery_unmet_requests where lottery_id=(select id from t_d1_lot where name='lz')
      and kind='ayni' and age_group_key='gz'$$,
  'item5: aile ayni tercihi AYRILDIGI icin lottery_unmet_requests(kind=ayni) yazildi');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM I'''' — D4 (düzeltme turu 1, kontrolör kararı): v1 kurada
--   (criteria.version yok) placed withdraw YENİ vacated dalına GİRMEZ —
--   mevcut kura_kilitli AYNEN.
-- ════════════════════════════════════════════════════════════════════
reset role;

insert into lotteries (id, organization_id, period, title, quota, reserve_count, criteria, status, created_by, location_id) values
  ('d1901010-0000-0000-0000-000000000006','d1101010-1010-1010-1010-101010101011','2090-2091','D1 V1 Withdraw',1,0,'{}'::jsonb,'approved','d1000000-0000-0000-0000-000000000001',(select id from t_d1_loc where name='merkez'));

insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, status
) values
  ('d1401010-0000-0000-0000-000000000068','d1101010-1010-1010-1010-101010101011','2090-2091','D1','V1Withdraw','2080-01-01','VeliD1-68','05551900068',(select id from t_d1_loc where name='merkez'),'male','placed');

insert into lottery_results (organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind, class_id)
values ('d1101010-1010-1010-1010-101010101011','d1901010-0000-0000-0000-000000000006','d1401010-0000-0000-0000-000000000068','placed',1,'v1',1,'kura',null);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','d1401010-0000-0000-0000-000000000068',
      'withdraw_note','Test D4.'))$$,
  'P0001','kura_kilitli','D4: v1 kurada placed withdraw (gerekceli BILE) -> kura_kilitli (YENI vacated dali UYGULANMAZ)');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM I''''' — LF: F2 (düzeltme turu 2, kontrolör kararı, DÜŞÜK) — Y1
--   filtresi aile biletini SESSİZCE küçültürse iz bırakılır (note
--   family_shrunk + lottery_unmet_requests kind='aile_bolundu').
--   quota=1, reserve_count=2, class_ids=[cF1]. FA (tier1/sibling) placed.
--   FB+FC (aile, tier2/rest) reserve. FB locked'da vazgeçer (bayrak) —
--   draw sonrasi RESERVE cikar (Y2 wiring ONU DOKUNMAZ, yalniz placed
--   yakalar). Boşalma açılınca (FA geri çekilir) hedef bilet FB+FC ama Y1
--   FB'yi eler -> yalniz FC terfi eder, family_shrunk=true.
-- ════════════════════════════════════════════════════════════════════
reset role;

insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, priority_flags
) values
  ('d1401010-0000-0000-0000-000000000070','d1101010-1010-1010-1010-101010101011','2091-2092','D1','FA','2086-01-01','VeliD1-70','05551900070',(select id from t_d1_loc where name='merkez'),'male','{"sibling":true}'),
  ('d1401010-0000-0000-0000-000000000071','d1101010-1010-1010-1010-101010101011','2091-2092','D1','FB','2086-01-02','VeliD1-71','05551900071',(select id from t_d1_loc where name='merkez'),'female','{}'),
  ('d1401010-0000-0000-0000-000000000072','d1101010-1010-1010-1010-101010101011','2091-2092','D1','FC','2086-01-03','VeliD1-72','05551900072',(select id from t_d1_loc where name='merkez'),'male','{}');

insert into application_family_groups (id, organization_id, period, draw_together, class_preference, created_by) values
  ('d1501010-0000-0000-0000-000000000003','d1101010-1010-1010-1010-101010101011','2091-2092', true, 'farketmez', 'd1000000-0000-0000-0000-000000000001');

update applications set family_group_id = 'd1501010-0000-0000-0000-000000000003'
  where id in ('d1401010-0000-0000-0000-000000000071','d1401010-0000-0000-0000-000000000072');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t_d1_lot values ('lf', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','d1101010-1010-1010-1010-101010101011',
    'title','LF Aile Kucumesi','period','2091-2092','location_id',(select id from t_d1_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2091-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','gf','label','GrupF','min_months',0,'max_months',120,
          'quota',1,'reserve_count',2,'class_ids', jsonb_build_array('d1301010-0000-0000-0000-000000000013'))
      ),
      'priority_tiers', jsonb_build_array(jsonb_build_array('sibling')), 'family_unit', true,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 5))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t_d1_lot where name='lf')));

-- FB locked'da vazgecer (bayrak) — daha sonra RESERVE (aile bileti icinde) cikacak.
select lives_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','d1401010-0000-0000-0000-000000000071'))$$,
  'LF: FB locked''da vazgecer (bayrak) — aile biletinin BIR uyesi');

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_d1_lot where name='lf');

select public.lottery_draw(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011','actor_id','d1000000-0000-0000-0000-000000000001',
  'lottery_id', (select id from t_d1_lot where name='lf'),
  'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'
));

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select ok(
  (select status='placed' from applications where id='d1401010-0000-0000-0000-000000000070'),
  'LF: FA (tier1/sibling) placed (asil)');

select ok(
  (select status='waitlisted' and withdrawn_after_lock
   from applications where id='d1401010-0000-0000-0000-000000000071'),
  'LF: FB RESERVE cikti (aile bileti icinde), bayrak KORUNUR — Y2 wiring ONU DOKUNMAZ');

select ok(
  (select status='waitlisted' and not withdrawn_after_lock
   from applications where id='d1401010-0000-0000-0000-000000000072'),
  'LF: FC RESERVE cikti (aile bileti icinde), bayraksiz');

select ok(
  (select (public.approve_lottery(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='lf')))->>'status') = 'approved'),
  'LF: approve basarili');

select lives_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','d1401010-0000-0000-0000-000000000070',
      'withdraw_note','Test bosalma (F2 senaryosu).'))$$,
  'LF: FA gerekceyle geri cekildi (1 bosalma acildi)');

select is(
  (select (r->>'split')::boolean from (
    select public.promote_reserve(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='lf'))) as r
  ) x),
  false, 'F2: promote_reserve basarili, split=false (kapasite/bosalma yeterliydi — kucumeye RAGMEN)');

select ok(
  (select status='placed' from applications where id='d1401010-0000-0000-0000-000000000072'),
  'F2: FC (aile bileti icinde HALA aktif uye) terfi etti');

select ok(
  (select status='waitlisted' and withdrawn_after_lock
   from applications where id='d1401010-0000-0000-0000-000000000071'),
  'F2: FB (Y1 filtresiyle elenen olu uye) terfi ETMEDI, hala waitlisted+bayrakli');

select isnt_empty(
  $$select 1 from lottery_placement_events
    where kind='reserve_promoted' and application_id='d1401010-0000-0000-0000-000000000072'
      and note like '%family_shrunk%'$$,
  'F2: FC''nin reserve_promoted olayinda family_shrunk izi (note) var');

select isnt_empty(
  $$select 1 from lottery_unmet_requests where lottery_id=(select id from t_d1_lot where name='lf')
      and kind='aile_bolundu' and age_group_key='gf'$$,
  'F2: lottery_unmet_requests(kind=aile_bolundu) izi yazildi (kucumeye ragmen split olmasa bile)');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM J — LV (save_application vacate/kura_kilitli + yedek_yok baseline).
--   quota=1, reserve_count=0, class_ids=[cV]. V1 placed, V2 SAF waitlisted
--   (rank almadi — hangisi SPESİFİK olarak placed/waitlisted oldugu shuffle'a
--   bagli, DİNAMİK sorguyla cozulur).
-- ════════════════════════════════════════════════════════════════════
reset role;

insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender
) values
  ('d1401010-0000-0000-0000-000000000053','d1101010-1010-1010-1010-101010101011','2086-2087','D1','V1','2081-01-01','VeliD1-53','05551900053',(select id from t_d1_loc where name='merkez'),'male'),
  ('d1401010-0000-0000-0000-000000000054','d1101010-1010-1010-1010-101010101011','2086-2087','D1','V2','2081-01-02','VeliD1-54','05551900054',(select id from t_d1_loc where name='merkez'),'female');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t_d1_lot values ('lv', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','d1101010-1010-1010-1010-101010101011',
    'title','LV Vazgecme','period','2086-2087','location_id',(select id from t_d1_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2086-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','gv','label','GrupV','min_months',0,'max_months',120,
          'quota',1,'reserve_count',0,'class_ids', jsonb_build_array('d1301010-0000-0000-0000-000000000007'))
      ),
      'priority_tiers', '[]'::jsonb, 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 5))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t_d1_lot where name='lv')));

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_d1_lot where name='lv');

select public.lottery_draw(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011','actor_id','d1000000-0000-0000-0000-000000000001',
  'lottery_id', (select id from t_d1_lot where name='lv'),
  'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'
));

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select public.approve_lottery(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011','lottery_id',(select id::text from t_d1_lot where name='lv')));

create temporary table t_d1_lv_ids as
select
  (select id from applications where organization_id='d1101010-1010-1010-1010-101010101011' and period='2086-2087' and status='placed') as placed_id,
  (select id from applications where organization_id='d1101010-1010-1010-1010-101010101011' and period='2086-2087' and status='waitlisted') as waitlisted_id;

-- yedek_yok baseline: LV'de HENUZ hicbir vacated/bayrak yok -> promote_reserve -> yedek_yok.
select throws_ok(
  $$select public.promote_reserve(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='lv')))$$,
  'P0001','yedek_yok','LV: hicbir bosalma/terfi olmadan -> yedek_yok (bosalmasiz baseline)');                                   -- 45

-- withdraw×drawn-waitlisted (outcome hicbir zaman rank almadi, status=
-- waitlisted) -> hala kura_kilitli (muafiyet YALNIZ placed icindir).
select throws_ok(
  format($$select public.save_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','%s'))$$, (select waitlisted_id::text from t_d1_lv_ids)),
  'P0001','kura_kilitli','LV: waitlisted (rank''siz) basvuru geri cekilemez -> kura_kilitli (muafiyet YOK)');                   -- 46

-- withdraw×drawn-placed: gerekcesiz red.
select throws_ok(
  format($$select public.save_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','%s'))$$, (select placed_id::text from t_d1_lv_ids)),
  'P0001','gecersiz_girdi','LV: placed basvuru gerekcesiz geri cekilemez -> gecersiz_girdi');                                   -- 47

-- withdraw×drawn-placed: gerekceyle basarili -> vacated.
select lives_ok(
  format($$select public.save_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','%s','withdraw_note','Basit test gerekcesi.'))$$,
    (select placed_id::text from t_d1_lv_ids)),
  'LV: placed basvuru gerekceyle basariyla geri cekildi (vacated)');                                                            -- 48

select is(
  (select status from applications where id=(select placed_id from t_d1_lv_ids)),
  'withdrawn', 'LV: vacated sonrasi status=withdrawn');                                                                         -- 49

select isnt_empty(
  format($$select 1 from lottery_placement_events where kind='vacated' and application_id='%s'
      and note='Basit test gerekcesi.'$$, (select placed_id::text from t_d1_lv_ids)),
  'LV: lottery_placement_events vacated (gerekce metniyle) yazildi');                                                           -- 50

select isnt_empty(
  format($$select 1 from audit_log where action='application.updated' and entity_type='application'
      and entity_id='%s' and (diff->>'action')='vacated'$$, (select placed_id::text from t_d1_lv_ids)),
  'LV: audit_log application.updated(action=vacated) yazildi');                                                                 -- 51

-- zaten withdrawn -> ikinci withdraw denemesi kura_kilitli (status artik placed DEGIL).
select throws_ok(
  format($$select public.save_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','%s'))$$, (select placed_id::text from t_d1_lv_ids)),
  'P0001','kura_kilitli','LV: zaten withdrawn basvuru tekrar geri cekilemez -> kura_kilitli');                                  -- 52

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM K — LE (enroll_application v2 sınıf kaynağı üç dal + sapma notu
--   + varlık-önce-sapma sırası + rezervli kapasite/sinif_dolu).
--   quota=4, reserve_count=0, class_ids=[cE(2),cF(5)], priority_tiers=
--   [['sibling']]. E1,E2 (tier1) -> cE (DOLAR, 2/2). E4,E5 (tier2/rest,
--   HER ZAMAN tier1'DEN SONRA ranklanir) -> cE dolu, cF'ye TASAR.
-- ════════════════════════════════════════════════════════════════════
reset role;

-- E1/E2'ye ACIKCA cE tercihi verilir (P1/P2''deki AYNI gerekce — §5.4-6
-- dengeleme farkini asmak icin).
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, priority_flags, preferred_class_ids
) values
  ('d1401010-0000-0000-0000-000000000048','d1101010-1010-1010-1010-101010101011','2083-2084','D1','E1','2078-01-01','VeliD1-48','05551900048',(select id from t_d1_loc where name='merkez'),'male','{"sibling":true}',array['d1301010-0000-0000-0000-000000000003']::uuid[]),
  ('d1401010-0000-0000-0000-000000000049','d1101010-1010-1010-1010-101010101011','2083-2084','D1','E2','2078-01-02','VeliD1-49','05551900049',(select id from t_d1_loc where name='merkez'),'female','{"sibling":true}',array['d1301010-0000-0000-0000-000000000003']::uuid[]),
  ('d1401010-0000-0000-0000-000000000050','d1101010-1010-1010-1010-101010101011','2083-2084','D1','E4','2078-01-03','VeliD1-50','05551900050',(select id from t_d1_loc where name='merkez'),'male','{}','{}'),
  ('d1401010-0000-0000-0000-000000000051','d1101010-1010-1010-1010-101010101011','2083-2084','D1','E5','2078-01-04','VeliD1-51','05551900051',(select id from t_d1_loc where name='merkez'),'female','{}','{}');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t_d1_lot values ('le', (
  select public.save_lottery(jsonb_build_object(
    'organization_id','d1101010-1010-1010-1010-101010101011',
    'title','LE Enroll','period','2083-2084','location_id',(select id from t_d1_loc where name='merkez'),
    'ceremony_at', (now() + interval '20 minutes')::text,
    'criteria', jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2083-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(
        jsonb_build_object('key','ge','label','GrupE','min_months',0,'max_months',120,
          'quota',4,'reserve_count',0,'class_ids', jsonb_build_array(
            'd1301010-0000-0000-0000-000000000003','d1301010-0000-0000-0000-000000000004'))
      ),
      'priority_tiers', jsonb_build_array(jsonb_build_array('sibling')), 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 5))
)));

select public.lottery_lock(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011', 'lottery_id', (select id from t_d1_lot where name='le')));

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_d1_lot where name='le');

select public.lottery_draw(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011','actor_id','d1000000-0000-0000-0000-000000000001',
  'lottery_id', (select id from t_d1_lot where name='le'),
  'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'
));

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select ok(
  (select bool_and(class_id='d1301010-0000-0000-0000-000000000003')
   from lottery_results lr join lottery_entries le on le.lottery_id=lr.lottery_id and le.candidate_no=lr.candidate_no
   where lr.lottery_id=(select id from t_d1_lot where name='le') and le.application_id in
     ('d1401010-0000-0000-0000-000000000048','d1401010-0000-0000-0000-000000000049')),
  'LE: E1+E2 (tier1) ikisi de cE''ye atandi (cE dolu)');                                                                        -- 53

select ok(
  (select bool_and(class_id='d1301010-0000-0000-0000-000000000004')
   from lottery_results lr join lottery_entries le on le.lottery_id=lr.lottery_id and le.candidate_no=lr.candidate_no
   where lr.lottery_id=(select id from t_d1_lot where name='le') and le.application_id in
     ('d1401010-0000-0000-0000-000000000050','d1401010-0000-0000-0000-000000000051')),
  'LE: E4+E5 (tier2/rest) ikisi de cF''ye tasti (cE zaten doluydu)');                                                           -- 54

select ok(
  (select (public.approve_lottery(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_d1_lot where name='le')))->>'status') = 'approved'),
  'LE: approve basarili');                                                                                                      -- 55

-- ── dal 3: lottery_results.class_id (class_id GONDERILMEDEN) ──────────
create temporary table t_d1_e1_child as
select public.enroll_application(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011',
  'application_id','d1401010-0000-0000-0000-000000000048')) as id;

select ok((select id is not null from t_d1_e1_child), 'LE E1: enroll basarili (dal 3: lottery_results.class_id)');              -- 56
select is(
  (select class_id from children where id=(select id from t_d1_e1_child)),
  'd1301010-0000-0000-0000-000000000003', 'LE E1: cocuk cE''ye kaydedildi (sapma YOK)');                                        -- 57
select is(
  (select diff->'assigned_class_id' from audit_log
    where action='application.enrolled' and entity_id='d1401010-0000-0000-0000-000000000048' order by created_at desc limit 1),
  null, 'LE E1: audit diff''te assigned_class_id/deviation YOK (sapma yok)');                                                   -- 58

-- ── dal 2: son reserve_promoted.class_id (R1, LT''den; class_id GONDERILMEDEN) ─
create temporary table t_d1_r1_child as
select public.enroll_application(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011',
  'application_id','d1401010-0000-0000-0000-000000000043')) as id;

select ok((select id is not null from t_d1_r1_child), 'LT R1: enroll basarili (dal 2: son reserve_promoted.class_id)');         -- 59
select is(
  (select class_id from children where id=(select id from t_d1_r1_child)),
  'd1301010-0000-0000-0000-000000000001', 'LT R1: cocuk cA''ya kaydedildi (terfi sirasinda atanan sinif)');                     -- 60

-- ── sinif_bulunamadi, sapma-notu ZORUNLULUGUNDAN ONCE (var olmayan sinif) ──
select throws_ok(
  format($$select public.enroll_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'application_id','d1401010-0000-0000-0000-000000000049','class_id','%s'))$$, gen_random_uuid()::text),
  'P0001','sinif_bulunamadi','LE E2: var olmayan sinifa sapma denemesi (notsuz) -> sinif_bulunamadi (notsuzluktan ONCE)');       -- 61

-- ── dal 1 + sapma notu zorunlulugu: E4 (atanan=cF) -> cE (notsuz -> red) ──
select throws_ok(
  $$select public.enroll_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'application_id','d1401010-0000-0000-0000-000000000050',
      'class_id','d1301010-0000-0000-0000-000000000003'))$$,
  'P0001','gecersiz_girdi','LE E4: sapma (cF->cE) notsuz -> gecersiz_girdi');                                                   -- 62

-- ── dal 1 basarili: E5 (atanan=cF) -> cG (notlu sapma) ────────────────
create temporary table t_d1_e5_child as
select public.enroll_application(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011',
  'application_id','d1401010-0000-0000-0000-000000000051',
  'class_id','d1301010-0000-0000-0000-000000000005',
  'deviation_note','Veli farkli sinif talep etti (test).')) as id;

select ok((select id is not null from t_d1_e5_child), 'LE E5: notlu sapma basarili (dal 1: p.class_id override)');              -- 63
select is(
  (select class_id from children where id=(select id from t_d1_e5_child)),
  'd1301010-0000-0000-0000-000000000005', 'LE E5: cocuk cG''ye (sapilan sinif) kaydedildi');                                    -- 64
select is(
  (select (diff->>'assigned_class_id')::uuid from audit_log
    where action='application.enrolled' and entity_id='d1401010-0000-0000-0000-000000000051' order by created_at desc limit 1),
  'd1301010-0000-0000-0000-000000000004', 'LE E5: audit diff assigned_class_id=cF (atanan, sapilmadan ONCEKI)');                -- 65
select is(
  (select (diff->>'deviation')::boolean from audit_log
    where action='application.enrolled' and entity_id='d1401010-0000-0000-0000-000000000051' order by created_at desc limit 1),
  true, 'LE E5: audit diff deviation=true');                                                                                    -- 66

-- ── rezervli kapasite -> sinif_dolu (E4, cE''ye sapma; E2 hala placed) ──
select throws_ok(
  $$select public.enroll_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'application_id','d1401010-0000-0000-0000-000000000050',
      'class_id','d1301010-0000-0000-0000-000000000003',
      'deviation_note','Test sinif_dolu.'))$$,
  'P0001','sinif_dolu','LE E4: cE''ye sapma (notlu) -> sinif_dolu (kurada atanmis bekleyenle dolu)');                           -- 67

select is(
  (select status from applications where id='d1401010-0000-0000-0000-000000000050'),
  'placed', 'LE E4: sinif_dolu SONRASI hala placed (yan etkisiz basarisizlik)');                                                -- 68

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM L — Lv1 (legacy v1 uyum): class_id ZORUNLU + kapasite ATLANIR.
-- ════════════════════════════════════════════════════════════════════
reset role;

insert into lotteries (id, organization_id, period, title, quota, reserve_count, criteria, status, created_by, location_id) values
  ('d1901010-0000-0000-0000-000000000005','d1101010-1010-1010-1010-101010101011','2085-2086','D1 V1 Legacy',1,0,'{}'::jsonb,'approved','d1000000-0000-0000-0000-000000000001',(select id from t_d1_loc where name='merkez'));

insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  location_id, gender, status
) values
  ('d1401010-0000-0000-0000-000000000052','d1101010-1010-1010-1010-101010101011','2085-2086','D1','V1Legacy','2080-01-01','VeliD1-52','05551900052',(select id from t_d1_loc where name='merkez'),'male','placed');

insert into lottery_results (organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind, class_id)
values ('d1101010-1010-1010-1010-101010101011','d1901010-0000-0000-0000-000000000005','d1401010-0000-0000-0000-000000000052','placed',1,'v1',1,'kura',null);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.enroll_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'application_id','d1401010-0000-0000-0000-000000000052'))$$,
  'P0001','gecersiz_girdi','Lv1: class_id ZORUNLU (v1 salt-okunur uyum) -> gecersiz_girdi');                                    -- 69

-- cE bu noktada ZATEN dolu (E1 enrolled + E2 hala placed = 2/2) — v1 icin
-- bu ONEMSIZDIR (kapasite denetimi ATLANIR).
create temporary table t_d1_v1_child as
select public.enroll_application(jsonb_build_object(
  'organization_id','d1101010-1010-1010-1010-101010101011',
  'application_id','d1401010-0000-0000-0000-000000000052',
  'class_id','d1301010-0000-0000-0000-000000000003')) as id;

select ok((select id is not null from t_d1_v1_child), 'Lv1: DOLU sinifa (cE) BILE basariyla kaydedildi (kapasite ATLANDI)');    -- 70

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM M — ACL: promote_reserve yalnız authenticated.
-- ════════════════════════════════════════════════════════════════════
reset role;

select function_privs_are('public','promote_reserve', array['jsonb'], 'anon', array[]::text[],
  'anon rolune promote_reserve icin EXECUTE YOK');                                                                              -- 71
select function_privs_are('public','promote_reserve', array['jsonb'], 'authenticated', array['EXECUTE']::text[],
  'authenticated rolune promote_reserve icin EXECUTE VAR');                                                                     -- 72
select function_privs_are('public','promote_reserve', array['jsonb'], 'service_role', array[]::text[],
  'service_role rolune promote_reserve icin EXECUTE YOK (yalniz authenticated)');                                               -- 73

set local role anon;
select throws_ok(
  $$select public.promote_reserve(jsonb_build_object('organization_id', gen_random_uuid()::text))$$,
  '42501','permission denied for function promote_reserve',
  'anon rolu promote_reserve''i cagiramaz (grant seviyesinde)');                                                                -- 74
reset role;

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM N — audit-actions kataloğu (kayma bekçisi TS tarafında ayrı
--   çalışır — burada yalnız gerçek satırın VARLIĞI, bir üstteki bölümlerde
--   zaten kanıtlandı; bu bölüm yalnız tekil bir "audit action degeri
--   dogru string" sağlamlık kontrolüdür).
-- ════════════════════════════════════════════════════════════════════

select is(
  (select action from audit_log where entity_type='lottery' and entity_id=(select id from t_d1_lot where name='lt')
     and action='lottery.reserve_promoted' order by created_at asc limit 1),
  'lottery.reserve_promoted', 'audit_log action literali tam beklenen string (lottery.reserve_promoted)');                      -- 75

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM O — PII kapısı (dosyanın SONUNDA, 98c BÖLÜM S kalıbı AYNEN): bu
--   betiğin ürettiği TÜM lottery_events satırları (LT+LC+LV+LE).
-- ════════════════════════════════════════════════════════════════════

select is(
  (select bool_or(public.g41_pii_ihlali_var_mi(payload)) from lottery_events
    where organization_id = 'd1101010-1010-1010-1010-101010101011'),
  false, 'PII kapisi: bu betigin URETTIGI TUM lottery_events satirlari TEMIZ');                                                 -- 76

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM P — 18_kura_islem.sql''e v2 uyarlaması (kısa özet doğrulama):
--   basvuru_bulunamadi + zaten_kayitli mekanikleri v2 kodunda AYNEN
--   korunuyor (tam kapsam 18_kura_islem.sql'de — burada yalnız kısa
--   doğrulama, tekrar değil).
-- ════════════════════════════════════════════════════════════════════

select throws_ok(
  format($$select public.enroll_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'application_id','%s'))$$, gen_random_uuid()::text),
  'P0001','basvuru_bulunamadi','v2 uyarlamasi: var olmayan application_id -> basvuru_bulunamadi (v1''den KORUNDU)');            -- 77

select throws_ok(
  $$select public.enroll_application(jsonb_build_object(
      'organization_id','d1101010-1010-1010-1010-101010101011',
      'application_id','d1401010-0000-0000-0000-000000000048'))$$,
  'P0001','zaten_kayitli','v2 uyarlamasi: zaten enrolled (E1) tekrar enroll -> zaten_kayitli (v1''den KORUNDU)');               -- 78

select * from finish();
rollback;

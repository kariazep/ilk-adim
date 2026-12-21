-- Aşama 12 Görev 7 — save_lottery + approve_lottery + enroll_application.
-- Kaynak: 20260803140000_kura_islem_rpc.sql, teknik-mimari.md §7.2b, Aşama 12
-- Görev 7 brief'i + kontrolör ekleri. Seed kalıbı: 17_kura_rpc.sql'in çok-org
-- kurulum bloğu (BAĞIMSIZ, '18...' önekli).
--
-- Not (throws_ok 4-argümanlı form — A1/A2 kalıcı ders): '42501' 5 karakter
-- olduğundan HER throws_ok çağrısı 4 argümanlı form kullanır.
--
-- Not (brief'in "üç kapının tamamını yalnız save_lottery'de tam test et"
-- yönergesi): approve_lottery/enroll_application'da yalnız yetkisiz +
-- ozellik_yok test edilir (abonelik_yok üçünde de AYNI `if not exists(...)`
-- gövdesi — save_lottery'de kanıtlandığı için tekrar edilmez).
--
-- Not (determinizm — mühür #4 tekniği 17_kura_rpc.sql'den ödünç alındı):
-- L1'in sibling başvuruları (0001/0002) tier sırası gereği HER ZAMAN
-- rank{1,2}'de ve dolayısıyla `placed` olur (quota=3 >= 2 sibling) — bu
-- yüzden enroll_application testleri İÇİN kullanılmaz (yalnız CRUD/kilit
-- zincirinde), enroll iş kuralı testleri TEK-BAŞVURULU kuralarla (L3, L4)
-- yürütülür ki hangi başvurunun 'placed' olduğu SEED'DEN BAĞIMSIZ bilinsin.

begin;
create extension if not exists pgtap with schema extensions;
select plan(81); -- Y2-2: 89→84 — "starter org kura onaylayamaz / enroll edemez / basvuru kaydedemez" (ozellik_yok ×3) ile "D18: 2. enroll … limit_asildi" ve "basvuru 0011 HALA placed" iddiaları kalktı (özellik kapısı ve plan kaynaklı çocuk sınırı söküldü) · Y5-4b: 84→81 — teacher T'nin üç "yetkisiz" iddiası (40, 41, 83) T hesabının fikstürüyle çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A18: owner A (Y5-4b: teacher T fikstürü çıktı).
--   period 2027-2028: 7 başvuru (2 sibling + 5 düz) → L1 (CRUD/lock/kilit zinciri).
--   period 2028-2029: başvurusuz → L2 (approve_lottery gecersiz_durum hedefi, draft kalır).
--   period 2029-2030: 1 başvuru (0008) → L3 (onaysiz/sinif/basari/zaten_kayitli zinciri).
--   period 2099-2100: 1 başvuru (0009, HİÇ çekilmez, pending kalır) → gecersiz_durum hedefi.
--   sınıf: 18601000-...0001.
-- Org B18: owner B.
-- Org C18: owner C.
-- Org D18: owner D, period 2030-2031: 2 başvuru (0010, 0011) → L4.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa18-0000-0000-0000-000000000001','authenticated','authenticated','owner-a18@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','cccccc18-0000-0000-0000-000000000001','authenticated','authenticated','owner-b18@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd18-0000-0000-0000-000000000001','authenticated','authenticated','owner-c18@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeeeee18-0000-0000-0000-000000000001','authenticated','authenticated','owner-d18@test.local', now());

insert into organizations (id, name, slug) values
  ('18101010-1010-1010-1010-101010101011','Okul A18','okul-a18-test'),
  ('18101010-1010-1010-1010-101010101012','Okul B18','okul-b18-test'),
  ('18101010-1010-1010-1010-101010101013','Okul C18','okul-c18-test'),
  ('18101010-1010-1010-1010-101010101014','Okul D18','okul-d18-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('18101010-1010-1010-1010-101010101011','aaaaaa18-0000-0000-0000-000000000001','owner','active'),
  ('18101010-1010-1010-1010-101010101012','cccccc18-0000-0000-0000-000000000001','owner','active'),
  ('18101010-1010-1010-1010-101010101013','dddddd18-0000-0000-0000-000000000001','owner','active'),
  ('18101010-1010-1010-1010-101010101014','eeeeee18-0000-0000-0000-000000000001','owner','active');

insert into classes (id, organization_id, name, academic_year) values
  ('18601000-0000-0000-0000-000000000001','18101010-1010-1010-1010-101010101011','Papatya A18','2027-2028'),
  ('18601000-0000-0000-0000-000000000003','18101010-1010-1010-1010-101010101011','Papatya A18 L3','2029-2030'),
  ('18601000-0000-0000-0000-000000000002','18101010-1010-1010-1010-101010101014','Papatya D18','2030-2031');

-- ── L1 havuzu: 2 sibling (0001,0002) + 5 düz (0003..0007) ──────────────
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, priority_flags) values
  ('18401000-0000-0000-0000-000000000001','18101010-1010-1010-1010-101010101011','2027-2028','Cocuk18','Bir','2023-01-01','Veli 1','05551800001','{"sibling":true}'),
  ('18401000-0000-0000-0000-000000000002','18101010-1010-1010-1010-101010101011','2027-2028','Cocuk18','Iki','2023-01-02','Veli 2','05551800002','{"sibling":true}'),
  ('18401000-0000-0000-0000-000000000003','18101010-1010-1010-1010-101010101011','2027-2028','Cocuk18','Uc','2023-01-03','Veli 3','05551800003','{}'),
  ('18401000-0000-0000-0000-000000000004','18101010-1010-1010-1010-101010101011','2027-2028','Cocuk18','Dort','2023-01-04','Veli 4','05551800004','{}'),
  ('18401000-0000-0000-0000-000000000005','18101010-1010-1010-1010-101010101011','2027-2028','Cocuk18','Bes','2023-01-05','Veli 5','05551800005','{}'),
  ('18401000-0000-0000-0000-000000000006','18101010-1010-1010-1010-101010101011','2027-2028','Cocuk18','Alti','2023-01-06','Veli 6','05551800006','{}'),
  ('18401000-0000-0000-0000-000000000007','18101010-1010-1010-1010-101010101011','2027-2028','Cocuk18','Yedi','2023-01-07','Veli 7','05551800007','{}');

-- ── L3 tek başvuru (0008) ────────────────────────────────────────────
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, gender, guardian_name, guardian_phone) values
  ('18401000-0000-0000-0000-000000000008','18101010-1010-1010-1010-101010101011','2029-2030','Cocuk18','Sekiz','2024-02-01','female','Veli 8','05551800008');

-- ── Hiç çekilmeyecek başvuru (0009, status pending kalır) ──────────────
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone) values
  ('18401000-0000-0000-0000-000000000009','18101010-1010-1010-1010-101010101011','2099-2100','Cocuk18','Dokuz','2024-03-01','Veli 9','05551800009');

-- ── Org D18: L4 için 2 başvuru (0010, 0011) ─────────────────────────
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone) values
  ('18401000-0000-0000-0000-000000000010','18101010-1010-1010-1010-101010101014','2030-2031','Cocuk18','On','2024-04-01','Veli 10','05551800010'),
  ('18401000-0000-0000-0000-000000000011','18101010-1010-1010-1010-101010101014','2030-2031','Cocuk18','Onbir','2024-05-01','Veli 11','05551800011');

select has_function('public','save_lottery', array['jsonb'], 'save_lottery fonksiyonu var');                                 -- 1
select has_function('public','approve_lottery', array['jsonb'], 'approve_lottery fonksiyonu var');                            -- 2
select has_function('public','enroll_application', array['jsonb'], 'enroll_application fonksiyonu var');                     -- 3

-- ════════════════════════════════════════════════════════════════════
-- G41 Görev 7 — save_lottery ARTIK v2-YALNIZ (criteria.version=2 +
-- ceremony_at zorunlu; §4.6, kontrolör eki "yeni kura yalnız v2"). Bu
-- dosyanın gerçek konusu approve_lottery + enroll_application zinciridir —
-- save_lottery'nin KENDİ v2 sözleşmesi (üç kapı, criteria v2 doğrulama
-- matrisi, durum-bazlı allowlist, CREATE/UPDATE/donem_kurasi_var) artık
-- `98_g41_akis_a.sql`da TAM kapsanıyor (bu dosyanın eski #4-30/#85-87
-- numaralı assert'leri v1'in save_lottery KONTRATINI test ediyordu — o
-- kontrat artık YOK, testler oraya TAŞINDI/yeniden yazıldı, burada
-- TEKRARLANMADI). L1-L4 aşağıda dönem kilidi zincirini kurmak için DOĞRUDAN
-- `insert into lotteries` ile (RPC'siz) kuruluyor — yalnız `status`/
-- `criteria` alanları `lottery_lock`ın kabul edeceği ŞEKİLDE (v2, `ceremony_
-- at` gelecekte) kuruluyor; asıl KİLİT+ÇEKİM aşağıda GERÇEK `lottery_lock`
-- + `lottery_draw` RPC çağrılarıyla yapılır (G41 Görev 9 — `lottery_lock_
-- draw` v1 uyumluluk yaması Görev 9'da SÖKÜLDÜ; bu dosyanın ESKİ v1 kriterli
-- ("tiers":[...]) fikstürleri buna göre v2'ye taşındı, bkz. Görev 9 raporu).
-- ════════════════════════════════════════════════════════════════════
-- Doğrudan INSERT'ler HÂLÂ superuser bağlamında (authenticated'ın G40
-- modelinde `lotteries` üzerinde tablo-seviyesi INSERT grant'ı YOK — `set
-- local role authenticated` bu üç insert'ten SONRA yapılır).
create temporary table t_lottery (name text primary key, id uuid);
grant all on t_lottery to authenticated;

-- G41 Görev 9: L1 v2 kriterle kurulur (`lottery_lock_draw` v1 uyumluluk
-- yaması sökülünce v1 kriterle kilitlenemez hâle geldi — bkz. bu dosyanın
-- altındaki lottery_lock+lottery_draw ikilisi). priority_tiers=[["sibling"]]
-- + family_unit=false, v1'in `tiers=[["sibling"],[]]` davranışının BİREBİR
-- eşdeğeri (her başvuru KENDİ priority_flags'iyle tekil bilet).
insert into lotteries (id, organization_id, period, title, quota, reserve_count, criteria, status, created_by, ceremony_at) values
  ('18901000-0000-0000-0000-000000000001','18101010-1010-1010-1010-101010101011','2027-2028','A18 Asil Kura',3,2,
   jsonb_build_object(
     'version', 2, 'template', 'ozel', 'reference_date', '2027-09-30', 'show_initials', false,
     'age_groups', jsonb_build_array(jsonb_build_object(
       'key','genel','label','Genel','min_months',0,'max_months',120,
       'quota',3,'reserve_count',2,'class_ids', jsonb_build_array('18601000-0000-0000-0000-000000000001'))),
     'priority_tiers', jsonb_build_array(jsonb_build_array('sibling')), 'family_unit', false,
     'balance', jsonb_build_object('gender', false, 'age', false),
     'inclusion_max_per_class', 2, 'class_capacity_max', 20),
   'draft','aaaaaa18-0000-0000-0000-000000000001', now() + interval '20 minutes');
insert into t_lottery values ('l1', '18901000-0000-0000-0000-000000000001');

-- L2: draft'ta KALACAK kura (approve_lottery gecersiz_durum hedefi).
insert into lotteries (id, organization_id, period, title, quota, reserve_count, status, created_by) values
  ('18901000-0000-0000-0000-000000000002','18101010-1010-1010-1010-101010101011','2028-2029','A18 Bos Kura',1,0,
   'draft','aaaaaa18-0000-0000-0000-000000000001');
insert into t_lottery values ('l2', '18901000-0000-0000-0000-000000000002');

-- L3: tek başvurulu kura (0008) — onaysiz/sinif/basari/zaten_kayitli zinciri.
insert into lotteries (id, organization_id, period, title, quota, reserve_count, criteria, status, created_by, ceremony_at) values
  ('18901000-0000-0000-0000-000000000003','18101010-1010-1010-1010-101010101011','2029-2030','A18 Tekli Kura',1,0,
   jsonb_build_object(
     'version', 2, 'template', 'ozel', 'reference_date', '2029-09-30', 'show_initials', false,
     'age_groups', jsonb_build_array(jsonb_build_object(
       'key','genel','label','Genel','min_months',0,'max_months',120,
       'quota',1,'reserve_count',0,'class_ids', jsonb_build_array('18601000-0000-0000-0000-000000000003'))),
     'priority_tiers', '[]'::jsonb, 'family_unit', false,
     'balance', jsonb_build_object('gender', false, 'age', false),
     'inclusion_max_per_class', 2, 'class_capacity_max', 20),
   'draft','aaaaaa18-0000-0000-0000-000000000001', now() + interval '20 minutes');
insert into t_lottery values ('l3', '18901000-0000-0000-0000-000000000003');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa18-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ════════════════════════════════════════════════════════════════════
-- lottery_lock + lottery_draw (Görev 8/9) ile L1'i cek — status='drawn'
-- ════════════════════════════════════════════════════════════════════
select public.lottery_lock(jsonb_build_object(
  'organization_id','18101010-1010-1010-1010-101010101011',
  'lottery_id',(select id::text from t_lottery where name='l1')));

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_lottery where name='l1');

select ok(
  (select ((public.lottery_draw(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'actor_id','aaaaaa18-0000-0000-0000-000000000001',
      'lottery_id',(select id::text from t_lottery where name='l1'),
      'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72')))->>'placed')::int = 3),
  'lottery_lock+lottery_draw(L1): placed=3');                                                                                  -- 28

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa18-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(
  (select status from lotteries where id=(select id from t_lottery where name='l1')),
  'drawn', 'L1 status=drawn');                                                                                                -- 29

-- Düzeltme turu 1 (B6, kontrolör bulgusu — yanlış yorum düzeltmesi, Görev 7):
-- L1 save_lottery ÜZERİNDEN status='drawn'da dokunulamaz — §3'ün `drawn`
-- durumunda "hiçbir alana dokunulamaz" kapalı kuralı (kod yolu `98_g41_
-- akis_a.sql`de TAM kapsanıyor). Eski v1-testin ('kura_kilitli' bekleyen
-- #30) TEKRARI burada YAPILMADI. (Görev 9 notu: L1 artık v2 kriterle
-- kurulup GERÇEK `lottery_lock`+`lottery_draw` çiftiyle çekiliyor — TK-B'nin
-- "v1 satır salt-okunur" ayrı kuralı bu satıra ARTIK uygulanmıyor, yukarıdaki
-- `drawn` kapalı kuralı zaten TEK BAŞINA yeterli.)

-- ════════════════════════════════════════════════════════════════════
-- L2: draft'ta KALACAK kura (approve_lottery gecersiz_durum hedefi)
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  format($$select public.approve_lottery(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'lottery_id','%s'))$$, (select id::text from t_lottery where name='l2')),
  'P0001','gecersiz_durum','draft kura onaylanamaz -> gecersiz_durum');                                                       -- 31

-- ════════════════════════════════════════════════════════════════════
-- L3: tek başvurulu kura (0008) — onaysiz/sinif/basari/zaten_kayitli zinciri
-- ════════════════════════════════════════════════════════════════════
select public.lottery_lock(jsonb_build_object(
  'organization_id','18101010-1010-1010-1010-101010101011',
  'lottery_id',(select id::text from t_lottery where name='l3')));

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_lottery where name='l3');

select ok(
  (select ((public.lottery_draw(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'actor_id','aaaaaa18-0000-0000-0000-000000000001',
      'lottery_id',(select id::text from t_lottery where name='l3'),
      'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72')))->>'placed')::int = 1),
  'lottery_lock+lottery_draw(L3): placed=1');                                                                                  -- 32

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa18-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(
  (select status from applications where id='18401000-0000-0000-0000-000000000008'),
  'placed', 'basvuru 0008 placed oldu');                                                                                      -- 33

-- ── kura_onaysiz: L3 henuz onaylanmadan (status=drawn) enroll ──────────
select throws_ok(
  $$select public.enroll_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'application_id','18401000-0000-0000-0000-000000000008',
      'class_id','18601000-0000-0000-0000-000000000001'))$$,
  'P0001','kura_onaysiz','kurasi henuz onaylanmamis basvuru enroll edilemez');                                                -- 34

-- ── approve_lottery: bozuk minutes_url (org onekiyle baslamiyor) ──────
select throws_ok(
  format($$select public.approve_lottery(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'lottery_id','%s','minutes_url','baska-org/tutanak.pdf'))$$,
    (select id::text from t_lottery where name='l3')),
  'P0001','gecersiz_girdi','org onekiyle baslamayan minutes_url -> gecersiz_girdi');                                          -- 35

-- ── approve_lottery: minutes_url ORG ONEKIYLE BASLASA BILE icinde '..'
--    (path traversal) varsa reddedilir (Aşama 13 Görev 10 sertlestirmesi —
--    20260804150000_borc_turu.sql §3). ──────────────────────────────────
select throws_ok(
  format($$select public.approve_lottery(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'lottery_id','%s','minutes_url','18101010-1010-1010-1010-101010101011/../baska-org25/tutanak.pdf'))$$,
    (select id::text from t_lottery where name='l3')),
  'P0001','gecersiz_girdi','minutes_url icinde .. (path traversal), org onekiyle baslasa bile -> gecersiz_girdi');            -- 35b

-- ── approve_lottery basari (minutes_url YOK — opsiyonel) ──────────────
select ok(
  (select (public.approve_lottery(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'lottery_id',(select id::text from t_lottery where name='l3')))->>'status') = 'approved'),
  'approve_lottery(L3): donus status=approved');                                                                              -- 36

select ok(
  (select status='approved' and approved_at is not null and minutes_url is null
   from lotteries where id=(select id from t_lottery where name='l3')),
  'L3 satiri approved + approved_at yazildi + minutes_url null kaldi');                                                       -- 37

select isnt_empty(
  $$select 1 from audit_log where action='lottery.approved' and entity_type='lottery'
    and entity_id=(select id from t_lottery where name='l3')$$,
  'audit_log''a lottery.approved yazildi');                                                                                   -- 38

-- ── kura_onaylandi: ikinci approve cagrisi ─────────────────────────────
select throws_ok(
  format($$select public.approve_lottery(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'lottery_id','%s'))$$, (select id::text from t_lottery where name='l3')),
  'P0001','kura_onaylandi','zaten onaylanmis kura tekrar onaylanamaz');                                                       -- 39

-- ════════════════════════════════════════════════════════════════════
-- approve_lottery / enroll_application — yetkisiz (özet). Y2-2: "starter org kura onaylayamaz" (42) ve
-- "starter org enroll edemez" (43) ozellik_yok iddiaları kalktı — özellik kapısı söküldü.
-- Y5-4b: "teacher kura onaylayamaz" (40) ve "teacher enroll edemez" (41) çıktı (rol dışı üyelik
-- yalnız duman dosyasında); numaralar yeniden yazılmaz.
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- enroll_application — sinif_bulunamadi / gecersiz_durum / basvuru_bulunamadi
-- ════════════════════════════════════════════════════════════════════
select set_config('request.jwt.claims','{"sub":"aaaaaa18-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  format($$select public.enroll_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'application_id','18401000-0000-0000-0000-000000000008',
      'class_id','%s'))$$, gen_random_uuid()::text),
  'P0001','sinif_bulunamadi','var olmayan sinif -> sinif_bulunamadi');                                                        -- 44

select throws_ok(
  $$select public.enroll_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'application_id','18401000-0000-0000-0000-000000000009',
      'class_id','18601000-0000-0000-0000-000000000001'))$$,
  'P0001','gecersiz_durum','hic cekilmemis (pending) basvuru enroll edilemez');                                               -- 45

select throws_ok(
  format($$select public.enroll_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'application_id','%s',
      'class_id','18601000-0000-0000-0000-000000000001'))$$, gen_random_uuid()::text),
  'P0001','basvuru_bulunamadi','var olmayan application_id -> basvuru_bulunamadi');                                           -- 46

select throws_ok(
  $$select public.enroll_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'application_id','18401000-0000-0000-0000-000000000010',
      'class_id','18601000-0000-0000-0000-000000000001'))$$,
  'P0001','basvuru_bulunamadi','baska org''un basvurusu bu org kimligiyle -> basvuru_bulunamadi (bilgi sizdirmaz)');          -- 47

-- ════════════════════════════════════════════════════════════════════
-- enroll_application — MUTLU YOL (0008) + child satırı + zaten_kayitli
-- ════════════════════════════════════════════════════════════════════
-- G41 Görev 10 (§5.9) notu: 0008'in kuradaki atanmış sınıfı L3'ün KENDİ
-- sınıfıdır ('...0003', criteria.age_groups.class_ids); burada BİLİNÇLİ
-- OLARAK FARKLI bir sınıfa ('...0001') kaydediliyor — bu artık bir SAPMA
-- (deviation) sayılır ve v2'de `deviation_note` ZORUNLUDUR (aksi gecersiz_
-- girdi) — testin ORİJİNAL amacı (mutlu yol + child satırı) DEĞİŞMEDİ,
-- yalnız yeni zorunlu alan eklendi.
create temporary table t_child (name text primary key, id uuid);

insert into t_child values ('c8', (
  select public.enroll_application(jsonb_build_object(
    'organization_id','18101010-1010-1010-1010-101010101011',
    'application_id','18401000-0000-0000-0000-000000000008',
    'class_id','18601000-0000-0000-0000-000000000001',
    'deviation_note','Veli talebi uzerine farkli sinifa kaydedildi (test).'))
));

select ok((select id is not null from t_child where name='c8'), 'enroll_application: uuid dondu');                            -- 48

select ok(
  (select c.first_name='Cocuk18' and c.last_name='Sekiz' and c.birth_date='2024-02-01'
     and c.gender='female' and c.class_id='18601000-0000-0000-0000-000000000001'
     and c.enrollment_date=current_date and c.status='active'
   from children c where c.id=(select id from t_child where name='c8')),
  'children satiri basvurudan dogru kopyalandi (ad/soyad/dogum/cinsiyet/sinif/tarih/durum)');                                 -- 49

select ok(
  (select status='enrolled' and child_id=(select id from t_child where name='c8')
   from applications where id='18401000-0000-0000-0000-000000000008'),
  'basvuru 0008: status=enrolled + child_id baglandi');                                                                       -- 50

select isnt_empty(
  $$select 1 from audit_log where action='application.enrolled' and entity_type='application'
    and entity_id='18401000-0000-0000-0000-000000000008'
    and (diff->>'child_id')=(select id::text from t_child where name='c8')$$,
  'audit_log''a application.enrolled dogru child_id ile yazildi');                                                            -- 51

select throws_ok(
  $$select public.enroll_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'application_id','18401000-0000-0000-0000-000000000008',
      'class_id','18601000-0000-0000-0000-000000000001'))$$,
  'P0001','zaten_kayitli','ikinci enroll cagrisi -> zaten_kayitli');                                                          -- 52

-- ════════════════════════════════════════════════════════════════════
-- Org D18: limit_asildi (max_children=1) — L4 + 2 başvuru
-- ════════════════════════════════════════════════════════════════════
reset role;
insert into lotteries (id, organization_id, period, title, quota, reserve_count, criteria, status, created_by, ceremony_at) values
  ('18901000-0000-0000-0000-000000000004','18101010-1010-1010-1010-101010101014','2030-2031','D18 Kura',2,0,
   jsonb_build_object(
     'version', 2, 'template', 'ozel', 'reference_date', '2030-09-30', 'show_initials', false,
     'age_groups', jsonb_build_array(jsonb_build_object(
       'key','genel','label','Genel','min_months',0,'max_months',120,
       'quota',2,'reserve_count',0,'class_ids', jsonb_build_array('18601000-0000-0000-0000-000000000002'))),
     'priority_tiers', '[]'::jsonb, 'family_unit', false,
     'balance', jsonb_build_object('gender', false, 'age', false),
     'inclusion_max_per_class', 2, 'class_capacity_max', 20),
   'draft','eeeeee18-0000-0000-0000-000000000001', now() + interval '20 minutes');
insert into t_lottery values ('l4', '18901000-0000-0000-0000-000000000004');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee18-0000-0000-0000-000000000001","role":"authenticated"}', true);

select public.lottery_lock(jsonb_build_object(
  'organization_id','18101010-1010-1010-1010-101010101014',
  'lottery_id',(select id::text from t_lottery where name='l4')));

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = (select id from t_lottery where name='l4');

select ok(
  (select ((public.lottery_draw(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101014',
      'actor_id','eeeeee18-0000-0000-0000-000000000001',
      'lottery_id',(select id::text from t_lottery where name='l4'),
      'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72')))->>'placed')::int = 2),
  'lottery_lock+lottery_draw(L4): placed=2 (havuzun tamami, quota=2)');                                                        -- 53

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee18-0000-0000-0000-000000000001","role":"authenticated"}', true);

select ok(
  (select (public.approve_lottery(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101014',
      'lottery_id',(select id::text from t_lottery where name='l4')))->>'status') = 'approved'),
  'approve_lottery(L4): basarili');                                                                                           -- 54

insert into t_child values ('c10', (
  select public.enroll_application(jsonb_build_object(
    'organization_id','18101010-1010-1010-1010-101010101014',
    'application_id','18401000-0000-0000-0000-000000000010',
    'class_id','18601000-0000-0000-0000-000000000002'))
));

select is(
  (select count(*)::int from children where organization_id='18101010-1010-1010-1010-101010101014' and deleted_at is null and status='active'),
  1, 'D18: ilk enroll sonrasi aktif cocuk sayisi=1 (max_children=1''e esit)');                                                -- 55

-- Y2-2: "D18: 2. enroll max_children=1'i asiyor -> limit_asildi" (56) ve "basvuru 0011 limit_asildi sonrasi HALA placed" (57)
-- iddiaları kalktı — plan kaynaklı çocuk sınırı söküldü (enroll_application artık limit_asildi fırlatmaz).

reset role;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (grant düzeyi) — anon HİÇ çağıramaz
-- ════════════════════════════════════════════════════════════════════
set local role anon;
select throws_ok(
  $$select public.save_lottery(jsonb_build_object('organization_id', gen_random_uuid()::text))$$,
  '42501','permission denied for function save_lottery',
  'anon rolune save_lottery icin EXECUTE yok');                                                                               -- 58

select throws_ok(
  $$select public.approve_lottery(jsonb_build_object('organization_id', gen_random_uuid()::text))$$,
  '42501','permission denied for function approve_lottery',
  'anon rolune approve_lottery icin EXECUTE yok');                                                                            -- 59

select throws_ok(
  $$select public.enroll_application(jsonb_build_object('organization_id', gen_random_uuid()::text))$$,
  '42501','permission denied for function enroll_application',
  'anon rolune enroll_application icin EXECUTE yok');                                                                         -- 60

select throws_ok(
  $$select public.save_application(jsonb_build_object('organization_id', gen_random_uuid()::text))$$,
  '42501','permission denied for function save_application',
  'anon rolune save_application icin EXECUTE yok');                                                                           -- 60b

reset role;

select function_privs_are('public','save_lottery', array['jsonb'], 'authenticated', array['EXECUTE']::text[],
  'authenticated rolune save_lottery icin EXECUTE VAR');                                                                      -- 61
select function_privs_are('public','approve_lottery', array['jsonb'], 'authenticated', array['EXECUTE']::text[],
  'authenticated rolune approve_lottery icin EXECUTE VAR');                                                                   -- 62
select function_privs_are('public','enroll_application', array['jsonb'], 'authenticated', array['EXECUTE']::text[],
  'authenticated rolune enroll_application icin EXECUTE VAR');                                                                -- 63
select function_privs_are('public','save_application', array['jsonb'], 'authenticated', array['EXECUTE']::text[],
  'authenticated rolune save_application icin EXECUTE VAR');                                                                  -- 63b

-- ════════════════════════════════════════════════════════════════════
-- Düzeltme Turu 1 — save_application(p) (brief'in kendi maddesi; kontrolör
-- ekleri brief'i GENİŞLETİR, kapsamdan ÇIKARMAZ) + save_lottery'nin UPDATE
-- yolundaki unique_violation→donem_kurasi_var yakalamasının özel kanıtı
-- (endişe #2'nin kapatılması).
-- ════════════════════════════════════════════════════════════════════

select has_function('public','save_application', array['jsonb'], 'save_application fonksiyonu var');                          -- 64

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa18-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table t_app2 (name text primary key, id uuid);

-- ── CREATE mutlu + audit ────────────────────────────────────────────
insert into t_app2 values ('new1', (
  select public.save_application(jsonb_build_object(
    'organization_id','18101010-1010-1010-1010-101010101011',
    'period','2095-2096',
    'child_first_name','Yeni','child_last_name','Basvuru',
    'birth_date', (current_date - interval '2 years')::date::text,
    'gender','unspecified',
    'guardian_name','Veli Yeni','guardian_phone','05551112233',
    'guardian_email','veli@ornek.com',
    'note','test notu'))
));

select ok((select id is not null from t_app2 where name='new1'), 'save_application create: uuid dondu');                      -- 65

select ok(
  (select status='pending' and period='2095-2096' and child_first_name='Yeni' and child_last_name='Basvuru'
     and guardian_name='Veli Yeni' and guardian_phone='05551112233' and guardian_email='veli@ornek.com'
   from applications where id=(select id from t_app2 where name='new1')),
  'yeni basvuru satiri dogru alanlarla pending olusturuldu');                                                                  -- 66

select isnt_empty(
  $$select 1 from audit_log where action='application.created' and entity_type='application'
    and entity_id=(select id from t_app2 where name='new1')$$,
  'audit_log''a application.created yazildi');                                                                                 -- 67

-- ── UPDATE mutlu ─────────────────────────────────────────────────────
select is(
  (select public.save_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'application_id',(select id::text from t_app2 where name='new1'),
      'period','2095-2096',
      'child_first_name','Yeni','child_last_name','Basvuru',
      'birth_date', (current_date - interval '2 years')::date::text,
      'guardian_name','Veli Guncel','guardian_phone','05551112233'))),
  (select id from t_app2 where name='new1'),
  'save_application update: AYNI id donuyor');                                                                                 -- 68

select is(
  (select guardian_name from applications where id=(select id from t_app2 where name='new1')),
  'Veli Guncel', 'guardian_name guncellendi');                                                                                 -- 69

select isnt_empty(
  $$select 1 from audit_log where action='application.updated' and entity_type='application'
    and entity_id=(select id from t_app2 where name='new1')
    and not (diff ? 'action')$$,
  'audit_log''a application.updated yazildi (withdraw diff''i DEGIL)');                                                        -- 70

-- ── period DEĞİŞTİRİLEMEZ → gecersiz_girdi ─────────────────────────
select throws_ok(
  format($$select public.save_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'application_id','%s',
      'period','2096-2097',
      'child_first_name','Yeni','child_last_name','Basvuru',
      'birth_date','%s',
      'guardian_name','Veli Guncel','guardian_phone','05551112233'))$$,
    (select id::text from t_app2 where name='new1'),
    (current_date - interval '2 years')::date::text),
  'P0001','gecersiz_girdi','period degistirmeye calisan update -> gecersiz_girdi');                                            -- 71

-- ── kötü tarih / boş ad (create) → gecersiz_girdi ──────────────────
select throws_ok(
  format($$select public.save_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'period','2094-2095','child_first_name','Test','child_last_name','Tarih',
      'birth_date','%s','guardian_name','Veli','guardian_phone','05550000000'))$$,
    (current_date + interval '1 year')::date::text),
  'P0001','gecersiz_girdi','gelecekteki dogum tarihi -> gecersiz_girdi');                                                      -- 72

select throws_ok(
  format($$select public.save_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'period','2094-2095','child_first_name','Test','child_last_name','Tarih',
      'birth_date','%s','guardian_name','Veli','guardian_phone','05550000000'))$$,
    (current_date - interval '11 years')::date::text),
  'P0001','gecersiz_girdi','10 yildan eski dogum tarihi -> gecersiz_girdi');                                                   -- 73

select throws_ok(
  format($$select public.save_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'period','2094-2095','child_first_name','','child_last_name','Tarih',
      'birth_date','%s','guardian_name','Veli','guardian_phone','05550000000'))$$,
    (current_date - interval '2 years')::date::text),
  'P0001','gecersiz_girdi','bos child_first_name -> gecersiz_girdi');                                                          -- 74

-- ── WITHDRAW mutlu + non-pending negatifleri ───────────────────────
select is(
  (select public.save_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'action','withdraw',
      'application_id',(select id::text from t_app2 where name='new1')))),
  (select id from t_app2 where name='new1'),
  'withdraw: AYNI id donuyor');                                                                                                -- 75

select is(
  (select status from applications where id=(select id from t_app2 where name='new1')),
  'withdrawn', 'basvuru status=withdrawn oldu');                                                                               -- 76

select isnt_empty(
  $$select 1 from audit_log where action='application.updated' and entity_type='application'
    and entity_id=(select id from t_app2 where name='new1') and (diff->>'action')='withdraw'$$,
  'audit_log''a application.updated (action=withdraw) yazildi');                                                               -- 77

select throws_ok(
  format($$select public.save_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','%s'))$$,
    (select id::text from t_app2 where name='new1')),
  'P0001','gecersiz_durum','zaten withdrawn basvuru tekrar geri cekilemez -> gecersiz_durum');                                 -- 78

select throws_ok(
  format($$select public.save_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'application_id','%s','period','2095-2096','child_first_name','Yeni','child_last_name','Basvuru',
      'birth_date','%s','guardian_name','Veli','guardian_phone','05550000000'))$$,
    (select id::text from t_app2 where name='new1'),
    (current_date - interval '2 years')::date::text),
  'P0001','gecersiz_durum','withdrawn basvuru save/update ile duzenlenemez -> gecersiz_durum');                                -- 79

-- ── drawn kuranin donemi: create/update/withdraw UCU DE kura_kilitli
--    (kura kilidi kontrolu basvurunun KENDI durumundan ONCE gelir — §7.2b) ──
select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'period','2027-2028','child_first_name','X','child_last_name','Y',
      'birth_date','2023-01-01','guardian_name','Veli','guardian_phone','05550000000'))$$,
  'P0001','kura_kilitli','drawn kuranin donemine yeni basvuru eklenemez -> kura_kilitli');                                     -- 80

select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'application_id','18401000-0000-0000-0000-000000000001',
      'period','2027-2028','child_first_name','Cocuk18','child_last_name','Bir',
      'birth_date','2023-01-01','guardian_name','Veli 1','guardian_phone','05551800001'))$$,
  'P0001','kura_kilitli','drawn kuranin donemindeki basvuru guncellenemez -> kura_kilitli');                                   -- 81

-- G41 Görev 10 (§5.7) — drawn kurada `placed` için withdraw ARTIK
-- REDDEDİLMEZ (§3 muafiyeti); 0002 (sibling, deterministik placed) vacated
-- akışına girer: gerekçe (withdraw_note) ZORUNLU, sonra status=withdrawn +
-- `lottery_placement_events(kind='vacated')` satırı (0002 sonrasında BİR
-- DAHA bu dosyada REFERANS EDİLMEZ — durum değişikliği güvenli).
select throws_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','18401000-0000-0000-0000-000000000002'))$$,
  'P0001','gecersiz_girdi','drawn+placed withdraw: gerekce (withdraw_note) olmadan -> gecersiz_girdi');                        -- 82

select lives_ok(
  $$select public.save_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'action','withdraw','application_id','18401000-0000-0000-0000-000000000002',
      'withdraw_note','Aile baska okulu tercih etti (test).'))$$,
  'drawn+placed withdraw: gerekceyle basarili (vacated, G41 Gorev 10)');                                                       -- 82b

select is(
  (select status from applications where id='18401000-0000-0000-0000-000000000002'),
  'withdrawn', 'basvuru 0002: vacated sonrasi status=withdrawn');                                                              -- 82c

select isnt_empty(
  $$select 1 from lottery_placement_events
    where kind='vacated' and application_id='18401000-0000-0000-0000-000000000002'$$,
  'lottery_placement_events: vacated satiri yazildi (0002)');                                                                  -- 82d

-- ── Kapı özeti: yetkisiz. Y2-2: "starter org basvuru kaydedemez" (84, ozellik_yok) iddiası kalktı — özellik kapısı söküldü ──
-- Y5-4b: "teacher basvuru kaydedemez" (83) çıktı (rol dışı üyelik yalnız duman dosyasında).

reset role;

-- (G41 Görev 7 — save_lottery'nin UPDATE-yolu unique_violation→donem_kurasi_var
-- yakalaması VE "approved dönemine yeni draft reddedilir" kuralı artık
-- `98_g41_akis_a.sql`da v2 payload'ıyla TEKRAR kanıtlanıyor — burada
-- TEKRARLANMADI, çünkü her ikisi de v1'in save_lottery çağrı biçimini
-- (title/period/quota/reserve_count düz alanlar) kullanıyordu.)

-- ════════════════════════════════════════════════════════════════════
-- G26 Bölüm 4 Görev 3 (D6) — applications rıza kolonları + enroll_application
-- rıza taşıması. Kaynak: 20260819120000_g26_basvuru_riza.sql, G26 Bölüm 4
-- Görev 3 görev kartı §4.1. K4 (BAĞLAYICI): her negatifin pozitif eşi var;
-- her yeni senaryo KENDİ period'u (2091-2098 aralığı, dosyanın geri kalanında
-- HİÇ kullanılmamış) VEYA KENDİ child_id'siyle dar kapsamda sayılır — org A18
-- bu dosyanın başından beri çok sayıda applications/consents üretiyor, ham
-- org-toplamı burada kırılgan bir sigorta olurdu.
-- ════════════════════════════════════════════════════════════════════

-- ── Yapı: 5 yeni kolon + 2 tip + CHECK kısıtı ──────────────────────────
select has_column('public','applications','consent_kvkk_aydinlatma','applications.consent_kvkk_aydinlatma kolonu var');        -- 91
select has_column('public','applications','consent_photo','applications.consent_photo kolonu var');                            -- 92
select has_column('public','applications','consent_health_data','applications.consent_health_data kolonu var');                -- 93
select has_column('public','applications','consent_channel','applications.consent_channel kolonu var');                        -- 94
select has_column('public','applications','consent_at','applications.consent_at kolonu var');                                  -- 95
select col_type_is('public','applications','consent_channel','text','applications.consent_channel tipi text');                 -- 96
select col_type_is('public','applications','consent_at','timestamp with time zone','applications.consent_at tipi timestamptz'); -- 97
select ok(
  exists(select 1 from pg_constraint where conname='applications_consent_channel_check' and contype='c'),
  'Yapi: applications_consent_channel_check CHECK kisiti var (panel/paper)');                                                   -- 98

-- ── CHECK negatifi + K4 pozitif eşi (izole period 2097-2098) ───────────
select throws_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, consent_channel)
    values ('18101010-1010-1010-1010-101010101011','2097-2098','Gecersiz','Kanal','2024-01-01','Veli Gecersiz','05550000000','faks')$$,
  '23514', 'new row for relation "applications" violates check constraint "applications_consent_channel_check"',
  'applications.consent_channel CHECK: gecersiz deger (faks) reddedilir');                                                      -- 99

select lives_ok(
  $$insert into applications (organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, consent_channel)
    values ('18101010-1010-1010-1010-101010101011','2097-2098','Gecerli','Kanal','2024-01-01','Veli Gecerli','05550000001','paper')$$,
  'applications.consent_channel CHECK: K4 pozitif esi - paper degeri kabul edilir');                                            -- 100

select is(
  (select count(*)::int from applications where organization_id='18101010-1010-1010-1010-101010101011' and period='2097-2098'),
  1, 'sigorta: 2097-2098 doneminde YALNIZ basarili (paper) satir var, reddedilen (faks) denemesi commit OLMADI');               -- 101

-- ════════════════════════════════════════════════════════════════════
-- Rıza taşıma fikstürü — İKİ YENİ başvuru (0012 ana senaryo + legal_texts
-- fallback, 0013 legal_texts aktif-sürüm senaryosu) + 0014 (üç bayrak da
-- false, negatif) + org A18'e YENİ üç onaylı kura/sonuç satırı — mevcut
-- L1-L4 zincirine dokunmadan direkt insert (58_vasi_rpc.sql'deki enroll
-- fikstürü kalıbı AYNEN: placed başvuru + approved kura + lottery_results,
-- lock_draw/approve_lottery RPC'leri hiç çağrılmaz).
-- ════════════════════════════════════════════════════════════════════

insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  status, consent_kvkk_aydinlatma, consent_photo, consent_health_data, consent_channel, consent_at
) values (
  '18401000-0000-0000-0000-000000000012','18101010-1010-1010-1010-101010101011','2091-2092','Cocuk18','Oniki','2024-06-01','Veli 12','05551800012',
  'placed', true, true, false, 'paper', '2026-01-15 10:30:00+03');

insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  status, consent_kvkk_aydinlatma, consent_photo, consent_health_data
) values (
  '18401000-0000-0000-0000-000000000013','18101010-1010-1010-1010-101010101011','2092-2093','Cocuk18','Onuc','2024-07-01','Veli 13','05551800013',
  'placed', false, true, false);

insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone,
  status, consent_kvkk_aydinlatma, consent_photo, consent_health_data
) values (
  '18401000-0000-0000-0000-000000000014','18101010-1010-1010-1010-101010101011','2093-2094','Cocuk18','Ondort','2024-08-01','Veli 14','05551800014',
  'placed', false, false, false);

insert into lotteries (id, organization_id, period, title, quota, status, created_by) values
  ('18905000-0000-0000-0000-000000000001','18101010-1010-1010-1010-101010101011','2091-2092','A18 Riza Onay 1',5,'approved','aaaaaa18-0000-0000-0000-000000000001'),
  ('18905000-0000-0000-0000-000000000002','18101010-1010-1010-1010-101010101011','2092-2093','A18 Riza Onay 2',5,'approved','aaaaaa18-0000-0000-0000-000000000001'),
  ('18905000-0000-0000-0000-000000000003','18101010-1010-1010-1010-101010101011','2093-2094','A18 Riza Onay 3',5,'approved','aaaaaa18-0000-0000-0000-000000000001');

-- G41 Görev 2 (20260829110000): lottery_results üç yeni NOT NULL kolon aldı
-- (age_group_key/candidate_no/placement_kind) — v1 backfill sabitleriyle
-- (age_group_key='v1', candidate_no=rank, placement_kind='kura') dolduruldu;
-- bu dosyanın kendi davranışı DEĞİŞMEDİ.
insert into lottery_results (id, organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind) values
  ('18906000-0000-0000-0000-000000000001','18101010-1010-1010-1010-101010101011','18905000-0000-0000-0000-000000000001','18401000-0000-0000-0000-000000000012','placed',1,'v1',1,'kura'),
  ('18906000-0000-0000-0000-000000000002','18101010-1010-1010-1010-101010101011','18905000-0000-0000-0000-000000000002','18401000-0000-0000-0000-000000000013','placed',1,'v1',1,'kura'),
  ('18906000-0000-0000-0000-000000000003','18101010-1010-1010-1010-101010101011','18905000-0000-0000-0000-000000000003','18401000-0000-0000-0000-000000000014','placed',1,'v1',1,'kura');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa18-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ── POZİTİF (0012): kvkk_aydinlatma + photo TAŞINIR, health_data YAZILMAZ ──
create temporary table t_child2 (name text primary key, id uuid);

insert into t_child2 values ('c12', (
  select public.enroll_application(jsonb_build_object(
    'organization_id','18101010-1010-1010-1010-101010101011',
    'application_id','18401000-0000-0000-0000-000000000012',
    'class_id','18601000-0000-0000-0000-000000000001'))
));

select is(
  (select count(*)::int from consents where organization_id='18101010-1010-1010-1010-101010101011'
     and subject_type='child' and subject_id=(select id from t_child2 where name='c12')),
  2, 'basvuru 0012: consents''te child icin TAM 2 satir (kvkk_aydinlatma+photo)');                                              -- 102

select is(
  (select count(*)::int from consents where subject_id=(select id from t_child2 where name='c12') and consent_type='health_data'),
  0, 'basvuru 0012: health_data satiri YOK (negatif - consent_health_data=false idi)');                                         -- 103

select ok(
  (select bool_and(
     subject_type='child' and granted=true and revoked_at is null and channel='paper'
     and granted_at='2026-01-15 10:30:00+03'::timestamptz and ip is null
     and granted_by='aaaaaa18-0000-0000-0000-000000000001')
   from consents where subject_id=(select id from t_child2 where name='c12')),
  'basvuru 0012: iki satir da subject_type/granted/revoked_at/channel/granted_at/ip/granted_by dogru tasindi');                 -- 104

select ok(
  (select bool_and(text_version='v0-taslak') from consents where subject_id=(select id from t_child2 where name='c12')),
  'basvuru 0012: text_version=''v0-taslak'' (legal_texts henuz yok - gecis fallback''i)');                                      -- 105

select ok(
  (select photo_consent=true from children where id=(select id from t_child2 where name='c12')),
  'basvuru 0012: children.photo_consent=true (senkron kopya calisti)');                                                         -- 106

select is(
  (select count(*)::int from audit_log where organization_id='18101010-1010-1010-1010-101010101011'
     and action='consent.granted' and entity_type='consent' and (diff->>'kaynak')='enroll_application'
     and entity_id in (select id from consents where subject_id=(select id from t_child2 where name='c12'))),
  2, 'audit_log: consent.granted x2, kaynak=enroll_application (basvuru 0012)');                                                -- 107

-- ── legal_texts pozitifi (0013): aktif sürüm GERÇEKTEN okunuyor. Yayım
--    postgres rolünde yapılır (authenticated'e legal_texts üzerinde doğrudan
--    INSERT grant'ı YOKTUR — yazma gerçek akışta save_legal_text DEFINER
--    RPC'sindendir; fikstür kısayolu 70_g26_riza_sema.sql'deki AYNI kalıp) —
--    0012'nin ENROLL'UNDAN SONRA yayımlanır ki yukarıdaki 'v0-taslak' fallback
--    assert'i (henüz yayımlanmamış hal) kirlenmesin.
reset role;
insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
  ('18101010-1010-1010-1010-101010101011','photo','v9-test','G26 Gorev 3 test icerigi.','aaaaaa18-0000-0000-0000-000000000001');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa18-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t_child2 values ('c13', (
  select public.enroll_application(jsonb_build_object(
    'organization_id','18101010-1010-1010-1010-101010101011',
    'application_id','18401000-0000-0000-0000-000000000013',
    'class_id','18601000-0000-0000-0000-000000000001'))
));

select is(
  (select text_version from consents where subject_id=(select id from t_child2 where name='c13') and consent_type='photo'),
  'v9-test', 'basvuru 0013: aktif surum (v9-test) legal_texts''ten GERCEKTEN okundu');                                          -- 108

-- ── NEGATİF (0014): üç bayrak da false → kayıt ENGELLENMEZ, consents 0 ──
select lives_ok(
  $$select public.enroll_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'application_id','18401000-0000-0000-0000-000000000014',
      'class_id','18601000-0000-0000-0000-000000000001'))$$,
  'basvuru 0014 (uc bayrak da false): enroll BASARILI - riza yoklugu kaydi ENGELLEMEZ');                                        -- 109

select is(
  (select count(*)::int from consents where subject_id=(select child_id from applications where id='18401000-0000-0000-0000-000000000014')),
  0, 'basvuru 0014: consents satir sayisi 0 (K4 - basvuru 0012''nin pozitif 2 satirinin negatif esi)');                         -- 110

select ok(
  (select photo_consent=false from children where id=(select child_id from applications where id='18401000-0000-0000-0000-000000000014')),
  'basvuru 0014: children.photo_consent=false (senkron kopya - riza verilmedi)');                                               -- 111

reset role;

-- ════════════════════════════════════════════════════════════════════
-- G26 Bölüm 4 Görev 5 (§6, Fable R10 onayı — Görev 3 incelemesi Önemli-2
-- düzeltmesi) — save_application UPDATE dalında consent_at ARTIK ilgisiz
-- her kaydetmede now()'a çekilmiyor: yalnız ÜÇ BAYRAK KÜMESİ değiştiyse
-- yenilenir, aksi halde önceki consent_at KORUNUR. Taban: 20260819120000:
-- 110-400 BİREBİR, TEK değişiklik UPDATE dalındaki consent_at ifadesi
-- (`is distinct from`, NULL-güvenli — `<>` KULLANILMADI). period
-- 3099-3100: dosyada HİÇ kullanılmamış izole değer (2091-2099 aralığı bu
-- dosyada zaten dolu — yukarıdaki rıza taşıma fikstürü başlık yorumu).
--
-- `now()` bu dosyanın TEK transaction'ı boyunca SABİTTİR (Görev 2 dersi
-- AYNEN, 20260819110000 başlık yorumu) — bu yüzden CREATE'te yazılan
-- consent_at, sonraki UPDATE çağrılarının YENİLEME kararını "değişmedi"
-- sanılarak yanlışlıkla doğrulamasın diye superuser'la GÖZLE GÖRÜLÜR bir
-- sentinel'e (now() - 2 saat) geriye çekilir; "korundu" (sentinel AYNEN)
-- ile "yenilendi" (artık now()) bu sayede ayrıştırılabilir.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa18-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into t_app2 values ('r10', (
  select public.save_application(jsonb_build_object(
    'organization_id','18101010-1010-1010-1010-101010101011',
    'period','3099-3100',
    'child_first_name','R10','child_last_name','Riza',
    'birth_date', (current_date - interval '2 years')::date::text,
    'guardian_name','Veli R10','guardian_phone','05550003099',
    'consent_kvkk_aydinlatma', true,
    'consent_photo', true,
    'consent_health_data', true))
));

reset role;
update applications set consent_at = now() - interval '2 hours'
  where id = (select id from t_app2 where name='r10');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa18-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ── (1) bayraklar AYNI kalirken ilgisiz alan (note) guncellenir ->
--    consent_at DEGISMEZ (sentinel KORUNUR) ─────────────────────────────
select public.save_application(jsonb_build_object(
  'organization_id','18101010-1010-1010-1010-101010101011',
  'application_id',(select id::text from t_app2 where name='r10'),
  'period','3099-3100',
  'child_first_name','R10','child_last_name','Riza',
  'birth_date', (current_date - interval '2 years')::date::text,
  'guardian_name','Veli R10','guardian_phone','05550003099',
  'note','ilgisiz alan guncellemesi',
  'consent_kvkk_aydinlatma', true,
  'consent_photo', true,
  'consent_health_data', true));

select is(
  (select consent_at from applications where id=(select id from t_app2 where name='r10')),
  (select now() - interval '2 hours'),
  'save_application R10: bayraklar AYNI kalirken ilgisiz alan (note) guncellenince consent_at DEGISMEDI (sentinel korundu)');    -- 112

-- ── (2) K4 pozitif esi: bayrak kumesi DEGISIR (health_data false) ->
--    consent_at YENILENIR (artik now(), sentinel'den FARKLI) ───────────
select public.save_application(jsonb_build_object(
  'organization_id','18101010-1010-1010-1010-101010101011',
  'application_id',(select id::text from t_app2 where name='r10'),
  'period','3099-3100',
  'child_first_name','R10','child_last_name','Riza',
  'birth_date', (current_date - interval '2 years')::date::text,
  'guardian_name','Veli R10','guardian_phone','05550003099',
  'consent_kvkk_aydinlatma', true,
  'consent_photo', true,
  'consent_health_data', false));

select is(
  (select consent_at from applications where id=(select id from t_app2 where name='r10')),
  now(),
  'save_application R10: bayrak kumesi DEGISINCE (health_data false) consent_at YENILENDI (artik now(), sentinel''den farkli)'); -- 113

reset role;

-- ════════════════════════════════════════════════════════════════════
-- G26 Bölüm 4 Görev 7 (M4) — save_application'ın KENDİ consent_channel
-- kapısı (20260819120000_g26_basvuru_riza.sql:348-350: `v_c_channel not in
-- ('panel','paper') -> gecersiz_girdi`) bugüne kadar YALNIZ DB CHECK ile
-- test ediliyordu (yukarıdaki test 99 — applications_consent_channel_check,
-- DOĞRUDAN INSERT). RPC'nin KENDİ kapısının negatifi YOKTU — biri o kapıyı
-- yanlışlıkla silse/gevşetse pgTAP bunu YAKALAMAZDI (CHECK constraint hâlâ
-- ayakta kalır, RPC seviyesi sessizce kırılabilirdi). Yerleşim: dosyanın
-- SONUNA (yukarıdaki 40+ satırlık numaralı yorum zincirini kaydırmamak
-- için) — kart §5 "plan(N) DEĞİŞİR" uyarısı gereği tek net nokta.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa18-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  format($$select public.save_application(jsonb_build_object(
      'organization_id','18101010-1010-1010-1010-101010101011',
      'period','2094-2095','child_first_name','Test','child_last_name','Kanal',
      'birth_date','%s','guardian_name','Veli','guardian_phone','05550000000',
      'consent_channel','faks'))$$,
    (current_date - interval '2 years')::date::text),
  'P0001','gecersiz_girdi',
  'save_application: gecersiz consent_channel (faks) RPC''nin KENDI kapisinda reddedilir (DB CHECK''e ULASMADAN)'); -- 114

reset role;

-- (G41 Görev 7 — G30 Faz 5/D'nin `planned_date` TK2/TK3/TK4 bloğu BURADAN
-- KALDIRILDI: `planned_date` artık save_lottery'ye istemciden HİÇ
-- gönderilemiyor [§4.1] — sütun kendisi `ceremony_at`'tan RPC içinde
-- türetiliyor. Aynı testlerin `ceremony_at`-temelli yeniden yazımı
-- `98_g41_akis_a.sql`da — spec/kontrolör eki "planned_date TK bloğu
-- ceremony_at'e taşınır" ifadesinin karşılığı.)

select * from finish();
rollback;

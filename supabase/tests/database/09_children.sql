begin;
create extension if not exists pgtap with schema extensions;
select plan(35); -- Y2-2: 44→41 — "max_children'e ulaşınca 31. çocuk reddedilir" ve iki "abonelik_yok" iddiası kalktı (plan sınırı ve abonelik kapısı söküldü) · Y5-2: 41→40 — "guardian (user_id bağlı) yalnız kendi çocuğunu sayar" çıktı (veli dalı ve guardians.user_id düştü) · Y5-3: 40→40 — iki öğretmen "görür" iddiası (çocuk sayımı, çocuk fotoğrafı) "GÖREMEZ"e çevrildi · Y5-4b: 40→35 — teacher C'nin beş iddiası (çocuk sayımı, "çocuk oluşturamaz", üç depolama yolu), teacher C ve parent D hesaplarının fikstürüyle çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org I (ana test org'u): owner A, admin B (sonradan askıya alınır).
--   Y5-4b: teacher C ve parent D fikstürü çıktı (rol dışı üyelik yalnız duman dosyasında).
-- Org J (çapraz-kiracı / depolama negatif-izolasyon "B-org"si): owner E.
-- Org K (yalnız çocuk limiti testi için, önceden 30 dolu): owner A da
--   (aynı kullanıcı iki org'un da owner'ı olabilir).
-- Org L (abonelik CANCELLED) ve Org M (abonelik HİÇ YOK): owner A da —
--   hakemlik düzeltmesi: abonelik_yok regresyonu için.
-- F: hiçbir org'a üye değil (üyeliksiz senaryosu).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaaa9-0000-0000-0000-000000000001','authenticated','authenticated','owner-i@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbbb9-0000-0000-0000-000000000001','authenticated','authenticated','admin-i@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeeeeee9-0000-0000-0000-000000000001','authenticated','authenticated','owner-j@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','fffffff9-0000-0000-0000-000000000001','authenticated','authenticated','uyesiz-9@test.local', now());

insert into organizations (id, name, slug) values
  ('99999999-9999-9999-9999-999999999991','Okul I','okul-i-test'),
  ('99999999-9999-9999-9999-999999999992','Okul J','okul-j-test'),
  ('99999999-9999-9999-9999-999999999993','Okul K','okul-k-test'),
  ('99999999-9999-9999-9999-999999999994','Okul L','okul-l-test'),
  ('99999999-9999-9999-9999-999999999995','Okul M','okul-m-test');

insert into organization_members (organization_id, user_id, role) values
  ('99999999-9999-9999-9999-999999999991','aaaaaaa9-0000-0000-0000-000000000001','owner'),
  ('99999999-9999-9999-9999-999999999991','bbbbbbb9-0000-0000-0000-000000000001','admin'),
  ('99999999-9999-9999-9999-999999999992','eeeeeee9-0000-0000-0000-000000000001','owner'),
  ('99999999-9999-9999-9999-999999999993','aaaaaaa9-0000-0000-0000-000000000001','owner'),
  ('99999999-9999-9999-9999-999999999994','aaaaaaa9-0000-0000-0000-000000000001','owner'),
  ('99999999-9999-9999-9999-999999999995','aaaaaaa9-0000-0000-0000-000000000001','owner');

insert into classes (id, organization_id, name, academic_year) values
  ('99999999-1111-1111-1111-111111111111','99999999-9999-9999-9999-999999999991','Papatya','2026-2027'),
  ('99999999-2222-2222-2222-222222222222','99999999-9999-9999-9999-999999999991','TetiklemeSinifi','2026-2027'),
  ('99999999-3333-3333-3333-333333333333','99999999-9999-9999-9999-999999999992','J Sinifi','2026-2027');

-- Org K: limit testinden önce 30 aktif çocukla doldurulur (trial max_children=30).
insert into children (organization_id, first_name, last_name, birth_date, status)
select '99999999-9999-9999-9999-999999999993', 'Dolgu'||i, 'Cocuk', '2022-01-01', 'active'
from generate_series(1,30) as i;

-- ── Yapı ────────────────────────────────────────────────────────────
select has_function('public','upsert_child_with_guardians', array['jsonb'], 'upsert_child_with_guardians fonksiyonu var');
select has_function('public','set_child_photo', array['uuid','text'], 'set_child_photo fonksiyonu var');
select has_function('public','soft_delete_child', array['uuid'], 'soft_delete_child fonksiyonu var');
select results_eq(
  $$select count(*)::int from storage.buckets where id='child-photos' and not public$$,
  array[1], 'child-photos PRIVATE bucket var');
select results_eq(
  $$select count(*)::int from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'child_photos_%'$$,
  array[4], 'child-photos için 4 storage policy var (select/insert/update/delete)');

-- ── KABUL ÖLÇÜTÜ: tam kurulum (çocuk + 2 veli, 1 primary) ────────────
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaa9-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table child1_res as
select public.upsert_child_with_guardians(
  jsonb_build_object(
    'organization_id','99999999-9999-9999-9999-999999999991',
    'child', jsonb_build_object(
      'first_name','Ali','last_name','Yılmaz','birth_date','2022-01-01',
      'gender','male','class_id','99999999-1111-1111-1111-111111111111',
      'status','active','photo_consent',false
    ),
    'guardians', jsonb_build_array(
      jsonb_build_object('full_name','Ayşe Yılmaz','phone','0555 111 11 11','email','ayse@test.local','relation','anne','is_primary',true,'can_pickup',true,'is_emergency_contact',true,'is_legal_representative',true),
      jsonb_build_object('full_name','Mehmet Yılmaz','phone','0555 222 22 22','relation','baba','is_primary',false,'can_pickup',true,'is_emergency_contact',false)
    )
  )
) as id;

select ok((select id is not null from child1_res), 'kabul: çocuk id döner');
select results_eq(
  $$select count(*)::int from child_guardians where child_id=(select id from child1_res)$$,
  array[2], 'kabul: 2 veli bağı oluştu');
select results_eq(
  $$select g.full_name from guardians g join child_guardians cg on cg.guardian_id=g.id
    where cg.child_id=(select id from child1_res) and cg.is_primary$$,
  array['Ayşe Yılmaz'::text], 'kabul: birincil veli doğru bağlandı');
select isnt_empty(
  $$select 1 from audit_log where organization_id='99999999-9999-9999-9999-999999999991'
    and action='child.created' and entity_id=(select id from child1_res)$$,
  'kabul: audit_log''a child.created yazıldı');

-- ── Kardeş tekilleştirme: aynı telefonlu veli tekrar oluşturulmaz ────
select set_config('request.jwt.claims','{"sub":"aaaaaaa9-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table child2_res as
select public.upsert_child_with_guardians(
  jsonb_build_object(
    'organization_id','99999999-9999-9999-9999-999999999991',
    'child', jsonb_build_object('first_name','Zeynep','last_name','Yılmaz','birth_date','2024-03-03','status','active'),
    'guardians', jsonb_build_array(
      jsonb_build_object('full_name','Ayşe Y.','phone','0555-111-11-11','relation','anne','is_primary',true,'is_legal_representative',true)
    )
  )
) as id;

select results_eq(
  $$select count(*)::int from guardians where organization_id='99999999-9999-9999-9999-999999999991'$$,
  array[2], 'kardeş: aynı telefonlu (normalize) veli tekrar oluşturulmadı (guardians sayısı ARTMADI)');
select ok(
  (select cg2.guardian_id = cg1.guardian_id
   from child_guardians cg1, child_guardians cg2
   where cg1.child_id=(select id from child1_res) and cg1.is_primary
     and cg2.child_id=(select id from child2_res)),
  'kardeş: child2''nin veli bağı child1''in birincil velisiyle AYNI guardian_id''yi kullanıyor');

-- ── Proaktif güvenlik eklentileri (bkz. migration NOT'u) ─────────────
select throws_ok(
  $$select public.upsert_child_with_guardians(
      jsonb_build_object(
        'organization_id','99999999-9999-9999-9999-999999999991',
        'child', jsonb_build_object('first_name','Yanlis','last_name','Sinif','birth_date','2022-01-01','class_id','99999999-3333-3333-3333-333333333333'),
        'guardians', jsonb_build_array(jsonb_build_object('full_name','Veli X','phone','0555 000 00 01','relation','anne','is_primary',true))
      )
    )$$,
  'P0001','gecersiz_girdi','proaktif: başka org''un class_id''si ile çocuk oluşturma reddi');
select throws_ok(
  $$select public.upsert_child_with_guardians(
      jsonb_build_object(
        'organization_id','99999999-9999-9999-9999-999999999991',
        'child_id', (select id from children where organization_id='99999999-9999-9999-9999-999999999993' limit 1)::text,
        'child', jsonb_build_object('first_name','Yanlis','last_name','Hedef','birth_date','2022-01-01'),
        'guardians', jsonb_build_array(jsonb_build_object('full_name','Veli X','phone','0555 000 00 02','relation','anne','is_primary',true))
      )
    )$$,
  'P0001','gecersiz_girdi','proaktif: org I kimliğiyle org K''nin çocuğu güncellenemez (cross-tenant)');

-- ── Y2-2: çocuk limiti (plan kaynaklı max_children) ve abonelik kapısı (abonelik_yok) söküldü —
--    "31. çocuk reddedilir" ve "abonelik yoksa çocuk oluşturulamaz" (iptal edilmiş / hiç abonelik
--    yok) iddiaları kalktı. Org K / L / M fikstürleri Y2-4'e kadar yerinde durur. ───────────────

-- ── Primary 0 / 2 → gecersiz_girdi ───────────────────────────────────
select throws_ok(
  $$select public.upsert_child_with_guardians(
      jsonb_build_object(
        'organization_id','99999999-9999-9999-9999-999999999991',
        'child', jsonb_build_object('first_name','Test','last_name','Sifir','birth_date','2022-01-01'),
        'guardians', jsonb_build_array(
          jsonb_build_object('full_name','V1','phone','0555 000 00 03','relation','anne','is_primary',false,'is_legal_representative',true),
          jsonb_build_object('full_name','V2','phone','0555 000 00 04','relation','baba','is_primary',false)
        )
      )
    )$$,
  'P0001','gecersiz_girdi','primary 0: gecersiz_girdi');
select throws_ok(
  $$select public.upsert_child_with_guardians(
      jsonb_build_object(
        'organization_id','99999999-9999-9999-9999-999999999991',
        'child', jsonb_build_object('first_name','Test','last_name','Iki','birth_date','2022-01-01'),
        'guardians', jsonb_build_array(
          jsonb_build_object('full_name','V1','phone','0555 000 00 05','relation','anne','is_primary',true,'is_legal_representative',true),
          jsonb_build_object('full_name','V2','phone','0555 000 00 06','relation','baba','is_primary',true)
        )
      )
    )$$,
  'P0001','gecersiz_girdi','primary 2: gecersiz_girdi');

-- ── Veli 0 → gecersiz_girdi ───────────────────────────────────────────
select throws_ok(
  $$select public.upsert_child_with_guardians(
      jsonb_build_object(
        'organization_id','99999999-9999-9999-9999-999999999991',
        'child', jsonb_build_object('first_name','Test','last_name','Velisiz','birth_date','2022-01-01'),
        'guardians', jsonb_build_array()
      )
    )$$,
  'P0001','gecersiz_girdi','veli 0: gecersiz_girdi');

-- ── REGRESYON (A7 KALICI ders): cross-tenant + üyeliksiz + askıdaki-çağıran ──
select set_config('request.jwt.claims','{"sub":"eeeeeee9-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.upsert_child_with_guardians(
      jsonb_build_object(
        'organization_id','99999999-9999-9999-9999-999999999991',
        'child', jsonb_build_object('first_name','Test','last_name','CrossTenant','birth_date','2022-01-01'),
        'guardians', jsonb_build_array(jsonb_build_object('full_name','V1','phone','0555 000 00 08','relation','anne','is_primary',true))
      )
    )$$,
  'P0001','yetkisiz','org J''nin owner''ı org I''ye üye olmadan çocuk oluşturamaz (cross-tenant)');

select set_config('request.jwt.claims','{"sub":"fffffff9-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.upsert_child_with_guardians(
      jsonb_build_object(
        'organization_id','99999999-9999-9999-9999-999999999991',
        'child', jsonb_build_object('first_name','Test','last_name','Uyesiz','birth_date','2022-01-01'),
        'guardians', jsonb_build_array(jsonb_build_object('full_name','V1','phone','0555 000 00 09','relation','anne','is_primary',true))
      )
    )$$,
  'P0001','yetkisiz','hiçbir org''a üye olmayan kullanıcı çocuk oluşturamaz');

reset role;
update organization_members set status='suspended'
  where organization_id='99999999-9999-9999-9999-999999999991'
    and user_id='bbbbbbb9-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbbb9-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.upsert_child_with_guardians(
      jsonb_build_object(
        'organization_id','99999999-9999-9999-9999-999999999991',
        'child', jsonb_build_object('first_name','Test','last_name','Askida','birth_date','2022-01-01'),
        'guardians', jsonb_build_array(jsonb_build_object('full_name','V1','phone','0555 000 00 10','relation','anne','is_primary',true))
      )
    )$$,
  'P0001','yetkisiz','askıya alınmış admin KENDİ org''unda bile çocuk oluşturamaz');

-- ── UPDATE modu: bağ senkronu (G2 çıkarılır, veli kaydı SİLİNMEZ) ────
select set_config('request.jwt.claims','{"sub":"aaaaaaa9-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table g1_id as
  select guardian_id from child_guardians
  where child_id=(select id from child1_res) and is_primary=true;

select lives_ok(
  $$select public.upsert_child_with_guardians(
      jsonb_build_object(
        'organization_id','99999999-9999-9999-9999-999999999991',
        'child_id', (select id from child1_res)::text,
        'child', jsonb_build_object('first_name','Ali','last_name','Yılmaz','birth_date','2022-01-01','class_id','99999999-1111-1111-1111-111111111111','status','active'),
        'guardians', jsonb_build_array(
          jsonb_build_object('guardian_id', (select guardian_id from g1_id)::text, 'full_name','Ayşe Yılmaz','phone','0555 111 11 11','relation','anne','is_primary',true,'is_legal_representative',true)
        )
      )
    )$$,
  'update: yalnız G1 gönderilince çağrı başarıyla yaşar');
select results_eq(
  $$select count(*)::int from child_guardians where child_id=(select id from child1_res)$$,
  array[1], 'update: bağ senkronu - G2''nin bağı SİLİNDİ (yalnız 1 kaldı)');
select isnt_empty(
  $$select 1 from guardians where full_name='Mehmet Yılmaz' and organization_id='99999999-9999-9999-9999-999999999991' and deleted_at is null$$,
  'update: G2''nin veli KAYDI hâlâ duruyor (silinmedi)');

-- ── KVKK: photo_consent şartı ─────────────────────────────────────────
create temporary table child_kvkk_res as
select public.upsert_child_with_guardians(
  jsonb_build_object(
    'organization_id','99999999-9999-9999-9999-999999999991',
    'child', jsonb_build_object('first_name','Kvkk','last_name','Test','birth_date','2023-01-01','photo_consent',false),
    'guardians', jsonb_build_array(jsonb_build_object('full_name','Kvkk Veli','phone','0555 000 00 11','relation','anne','is_primary',true,'is_legal_representative',true))
  )
) as id;

select throws_ok(
  $$select public.set_child_photo((select id from child_kvkk_res), 'https://example.local/foto.png')$$,
  'P0001','kvkk_onayi_yok','KVKK: consent=false iken foto set edilemez');

select lives_ok(
  $$select public.upsert_child_with_guardians(
      jsonb_build_object(
        'organization_id','99999999-9999-9999-9999-999999999991',
        'child_id', (select id from child_kvkk_res)::text,
        'child', jsonb_build_object('first_name','Kvkk','last_name','Test','birth_date','2023-01-01','photo_consent',true),
        'guardians', jsonb_build_array(jsonb_build_object('full_name','Kvkk Veli','phone','0555 000 00 11','relation','anne','is_primary',true,'is_legal_representative',true))
      )
    )$$,
  'KVKK: photo_consent true''ya güncellenir');
select lives_ok(
  $$select public.set_child_photo((select id from child_kvkk_res), 'https://example.local/foto.png')$$,
  'KVKK: consent=true iken foto set edilebilir');
select results_eq(
  $$select photo_url from children where id=(select id from child_kvkk_res)$$,
  array['https://example.local/foto.png'::text], 'KVKK: photo_url güncellendi');
select isnt_empty(
  $$select 1 from audit_log where action='child.photo_updated' and entity_id=(select id from child_kvkk_res)$$,
  'KVKK: audit_log''a child.photo_updated yazıldı');

-- ── soft_delete_child: deleted_at dolar, status DEĞİŞMEZ ─────────────
select lives_ok(
  $$select public.soft_delete_child((select id from child2_res))$$,
  'soft_delete: owner çocuğu siler');
select ok(
  (select deleted_at is not null and status='active' from children where id=(select id from child2_res)),
  'soft_delete: deleted_at dolu, status DEĞİŞMEDİ');
select isnt_empty(
  $$select 1 from audit_log where action='child.deleted' and entity_id=(select id from child2_res)$$,
  'soft_delete: audit_log''a child.deleted yazıldı');

-- ── Trigger: sınıf soft-delete → çocukların class_id NULL ────────────
reset role;
create temporary table trig_child as
with ins as (
  insert into children (organization_id, class_id, first_name, last_name, birth_date)
  values ('99999999-9999-9999-9999-999999999991','99999999-2222-2222-2222-222222222222','Tetik','Cocuk','2022-01-01')
  returning id
)
select * from ins;

select ok(
  (select class_id is not null from children where id=(select id from trig_child)),
  'trigger: sınıf soft-delete ÖNCESİ çocuk sınıfa bağlı');

update classes set deleted_at=now() where id='99999999-2222-2222-2222-222222222222';

select ok(
  (select class_id is null from children where id=(select id from trig_child)),
  'trigger: sınıf soft-delete SONRASI çocuğun class_id''si NULL''landı');

-- ── Depolama negatif-izolasyon (A6 deviri) ───────────────────────────
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaa9-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('child-photos', '99999999-9999-9999-9999-999999999991/'||(select id from child1_res)::text||'/foto2.png')$$,
  'storage: org I''nin owner''ı KENDİ org''unun yoluna INSERT edebilir');

select set_config('request.jwt.claims','{"sub":"eeeeeee9-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('child-photos', '99999999-9999-9999-9999-999999999991/'||(select id from child1_res)::text||'/foto3.png')$$,
  '42501', 'new row violates row-level security policy for table "objects"',
  'storage: B-org (J) owner''ı A-org (I) yoluna INSERT EDEMEZ');

-- ── G80 T1: storage yol korelasyonu (org I çocuğunun id'si ama YABANCI okul segmenti) ──
-- Y5-4b: öğretmen kimliğiyle koşan eşi çıktı; owner iddiası kalır.
reset role;
insert into storage.objects (bucket_id, name) values
  ('child-photos', '99999999-9999-9999-9999-999999999998/'||(select id from child1_res)::text||'/foto-yabanci.png');
set local role authenticated;

select set_config('request.jwt.claims','{"sub":"aaaaaaa9-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from storage.objects
    where bucket_id='child-photos' and name='99999999-9999-9999-9999-999999999998/'||(select id from child1_res)::text||'/foto-yabanci.png'$$,
  array[0], 'G80 T1: owner (org I) ile de YABANCI okul segmentli yol SELECT EDEMEZ (korelasyon owner dalini bozmadi)');

select * from finish();
rollback;

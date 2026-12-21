-- Aşama 12 Görev 6 (ASIL) → G41 Görev 9 (BU DOSYA v2'YE TAŞINDI). Bu dosya
-- v1'in TEK-adımlı `lottery_lock_draw` RPC'sini test ediyordu — o fonksiyon
-- G41 Görev 9'da SÖKÜLDÜ (v1 uyumluluk yaması, 20260829110000_g41_kura_sema.
-- sql §8'de eklenmişti — artık gereksiz). Bu dosya v2'nin `lottery_lock` +
-- `lottery_draw` ÇİFTİYLE AYNI GERÇEK SENARYOYU (7 başvuru, 2 kardeş,
-- quota=3, reserve=2 → placed=3 + reserve=2 + waitlisted=2) UÇTAN UCA
-- DOĞRULAYAN bir DUMAN (smoke) testine indirgendi.
--
-- Kapsam kararı (kontrolör eki, Görev 9 kartı): `lottery_lock`ın KENDİ üç
-- kapısı (yetkisiz/abonelik_yok/ozellik_yok) + doğrulama matrisi (havuz_bos/
-- kura_onaylandi/kilit_dogrulama vb.) `98_g41_akis_b.sql`da (Görev 8) TAM
-- kapsanıyor; `lottery_draw`ın KENDİ aktör kapıları (rol/lokasyon/uydurma)/
-- durum makinesi ×3/beacon dalları/reveal/hash bağımsız-yeniden-üretim/olay
-- dizisi/PII/ACL `98_g41_akis_c.sql`da (Görev 9) TAM kapsanıyor — bu iki
-- dosyanın ESKİ v1-özgü negatif matrisi (üç kapı, gecersiz_girdi, kura_
-- bulunamadi, havuz_bos, gecersiz_durum→locked) BURADA TEKRARLANMADI (18_
-- kura_islem.sql'in Görev 7'deki AYNI ilkesi — "kontrat başka dosyaya
-- TAŞINDI, burada tekrar YOK").
--
-- Not (determinizm — mühür tekniği KORUNDU): seed HER ÇALIŞTIRMADA rastgele
-- (gen_random_bytes) — assertion'lar tier-İÇİ permütasyona DEĞİL, YAPISAL
-- değişmezlere bakar: küme üyeliği (kardeşler rank{1,2}'de — tier1 SIBLING
-- katmanı `dogrudan` aday YOK olduğundan HER ZAMAN ilk iki asıl), sayaçlar,
-- rank sürekliliği, hash İLİŞKİLERİ (seed_hash=sha256(seed) yeniden hesap).

begin;
create extension if not exists pgtap with schema extensions;
select plan(24); -- Y5-4b: 24→24 — yalnız fikstür: hiçbir iddianın kullanmadığı teacher T hesabı ve üyeliği çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum — Org A17 (pro, active, lottery:true): owner A. 7
--   başvuru (period '2027-2028': 2 sibling + 5 düz) tek sınıflı v2 kura.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa17-0000-0000-0000-000000000001','authenticated','authenticated','owner-a17@test.local', now());

insert into organizations (id, name, slug) values
  ('17101010-1010-1010-1010-101010101011','Okul A17','okul-a17-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('17101010-1010-1010-1010-101010101011','aaaaaa17-0000-0000-0000-000000000001','owner','active');

insert into classes (id, organization_id, name, academic_year) values
  ('17601000-0000-0000-0000-000000000001','17101010-1010-1010-1010-101010101011','A17 Sinif','2027-2028');

-- ── 7 başvuru: 2 sibling (0001,0002) + 5 düz (0003..0007) ─────────────
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, priority_flags) values
  ('17401000-0000-0000-0000-000000000001','17101010-1010-1010-1010-101010101011','2027-2028','Cocuk','Bir','2023-01-01','Veli 1','05551000001','{"sibling":true}'),
  ('17401000-0000-0000-0000-000000000002','17101010-1010-1010-1010-101010101011','2027-2028','Cocuk','Iki','2023-01-02','Veli 2','05551000002','{"sibling":true}'),
  ('17401000-0000-0000-0000-000000000003','17101010-1010-1010-1010-101010101011','2027-2028','Cocuk','Uc','2023-01-03','Veli 3','05551000003','{}'),
  ('17401000-0000-0000-0000-000000000004','17101010-1010-1010-1010-101010101011','2027-2028','Cocuk','Dort','2023-01-04','Veli 4','05551000004','{}'),
  ('17401000-0000-0000-0000-000000000005','17101010-1010-1010-1010-101010101011','2027-2028','Cocuk','Bes','2023-01-05','Veli 5','05551000005','{}'),
  ('17401000-0000-0000-0000-000000000006','17101010-1010-1010-1010-101010101011','2027-2028','Cocuk','Alti','2023-01-06','Veli 6','05551000006','{}'),
  ('17401000-0000-0000-0000-000000000007','17101010-1010-1010-1010-101010101011','2027-2028','Cocuk','Yedi','2023-01-07','Veli 7','05551000007','{}');

-- ── Kura (v2): quota=3, reserve=2, priority_tiers=[["sibling"]] — v1'in
--    `tiers=[["sibling"],[]]` senaryosunun BİREBİR eşdeğeri. ───────────
insert into lotteries (id, organization_id, period, title, quota, reserve_count, criteria, status, created_by, ceremony_at) values
  ('17501000-0000-0000-0000-000000000001','17101010-1010-1010-1010-101010101011','2027-2028','A17 Asil Kura', 3, 2,
    jsonb_build_object(
      'version', 2, 'template', 'ozel', 'reference_date', '2027-09-30', 'show_initials', false,
      'age_groups', jsonb_build_array(jsonb_build_object(
        'key','genel','label','Genel','min_months',0,'max_months',120,
        'quota',3,'reserve_count',2,'class_ids', jsonb_build_array('17601000-0000-0000-0000-000000000001'))),
      'priority_tiers', jsonb_build_array(jsonb_build_array('sibling')), 'family_unit', false,
      'balance', jsonb_build_object('gender', false, 'age', false),
      'inclusion_max_per_class', 2, 'class_capacity_max', 20),
    'draft', 'aaaaaa17-0000-0000-0000-000000000001', now() + interval '20 minutes');

-- İzolasyon kanıtı için iki ilgisiz kura (draft-boş-havuz + zaten-onaylı).
insert into lotteries (id, organization_id, period, title, quota, status, created_by) values
  ('17501000-0000-0000-0000-000000000002','17101010-1010-1010-1010-101010101011','2099-2100','A17 Bos Havuz Kurasi', 5, 'draft', 'aaaaaa17-0000-0000-0000-000000000001'),
  ('17501000-0000-0000-0000-000000000003','17101010-1010-1010-1010-101010101011','2027-2028','A17 Onaylanmis Kura', 3, 'approved', 'aaaaaa17-0000-0000-0000-000000000001');

-- ── Yapı ─────────────────────────────────────────────────────────────
select has_function('public','lottery_lock', array['jsonb'], 'lottery_lock fonksiyonu var');                                     -- 1
select has_function('public','lottery_draw', array['jsonb'], 'lottery_draw fonksiyonu var');                                     -- 2
select hasnt_function('public','lottery_lock_draw', array['jsonb'], 'lottery_lock_draw fonksiyonu ARTIK YOK (sökülmüş)');         -- 3

-- ════════════════════════════════════════════════════════════════════
-- MUTLU YOL — lottery_lock + lottery_draw ikilisi.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa17-0000-0000-0000-000000000001","role":"authenticated"}', true);

select public.lottery_lock(jsonb_build_object(
  'organization_id','17101010-1010-1010-1010-101010101011',
  'lottery_id','17501000-0000-0000-0000-000000000001'));

reset role;
update lotteries set ceremony_at = now() - interval '1 minute' where id = '17501000-0000-0000-0000-000000000001';

create temporary table draw_res as
select public.lottery_draw(jsonb_build_object(
  'organization_id','17101010-1010-1010-1010-101010101011',
  'actor_id','aaaaaa17-0000-0000-0000-000000000001',
  'lottery_id','17501000-0000-0000-0000-000000000001',
  'beacon_signature','83ad29e4c409f9470fc2ef02f90214df49e02b441a1a241a82d622d9f608ef98fd8b11a029f1bee9d9e83b45088abe72'
)) as r;

select is((select (r->>'placed')::int from draw_res), 3, 'donus: placed=3 (quota)');                                              -- 4
select is((select (r->>'reserve')::int from draw_res), 2, 'donus: reserve=2 (reserve_count)');                                    -- 5
select is((select (r->>'waitlisted')::int from draw_res), 2, 'donus: waitlisted=2 (7-3-2)');                                      -- 6
select is((select length(r->>'verify_code') from draw_res), 16, 'donus: verify_code 16 hex hane');                                -- 7
select ok((select (r->>'verify_code') ~ '^[0-9a-f]{16}$' from draw_res), 'donus: verify_code kucuk-harf hex');                    -- 8

select is(
  (select status from lotteries where id='17501000-0000-0000-0000-000000000001'),
  'drawn', 'lotteries.status=drawn'
);                                                                                                                                  -- 9
select ok((select seed is not null from lotteries where id='17501000-0000-0000-0000-000000000001'), 'seed acildi (not null)');    -- 10
select ok((select seed_hash is not null from lotteries where id='17501000-0000-0000-0000-000000000001'), 'seed_hash yazildi');    -- 11
select ok((select locked_at is not null from lotteries where id='17501000-0000-0000-0000-000000000001'), 'locked_at yazildi');    -- 12
select ok((select drawn_at is not null from lotteries where id='17501000-0000-0000-0000-000000000001'), 'drawn_at yazildi');      -- 13
select ok(
  (select verify_code = (r->>'verify_code') from lotteries l, draw_res d where l.id='17501000-0000-0000-0000-000000000001'),
  'lotteries.verify_code donus degeriyle AYNI'
);                                                                                                                                   -- 14
select ok(
  (select seed_hash = encode(digest(decode(seed,'hex'),'sha256'),'hex')
   from lotteries where id='17501000-0000-0000-0000-000000000001'),
  'seed_hash = sha256(decode(seed,hex)) iliskisi dogrulandi'
);                                                                                                                                   -- 15

-- ── rank sürekliliği + kova sayıları ─────────────────────────────────
select is(
  (select array_agg(rank order by rank) from lottery_results where lottery_id='17501000-0000-0000-0000-000000000001'),
  array[1,2,3,4,5],
  'rank 1..5 surekli (bosluksuz, quota+reserve=5 satir)'
);                                                                                                                                   -- 16
select is(
  (select count(*)::int from lottery_results where lottery_id='17501000-0000-0000-0000-000000000001' and outcome='placed'),
  3, 'lottery_results: 3 placed satiri'
);                                                                                                                                   -- 17
select is(
  (select count(*)::int from lottery_results where lottery_id='17501000-0000-0000-0000-000000000001' and outcome='reserve'),
  2, 'lottery_results: 2 reserve satiri'
);                                                                                                                                   -- 18

-- ── sibling'li başvurular tier sırası gereği HER ZAMAN önce gelir →
--    rank{1,2} kümesi TAM OLARAK 2 sibling başvurunun kümesi (dogrudan
--    aday YOK, tier1=sibling HER ZAMAN tier2=rest'ten önce işlenir). ────
select results_eq(
  $$select application_id from lottery_results where lottery_id='17501000-0000-0000-0000-000000000001' and rank in (1,2) order by application_id$$,
  $$select id from applications where organization_id='17101010-1010-1010-1010-101010101011' and priority_flags->>'sibling'='true' order by id$$,
  'rank{1,2} kumesi TAM OLARAK 2 sibling basvurunun kumesi (tier sirasi garantisi)'
);                                                                                                                                   -- 19

-- ── applications.status güncellemeleri ─────────────────────────────────
select is(
  (select count(*)::int from applications where organization_id='17101010-1010-1010-1010-101010101011' and period='2027-2028' and status='placed'),
  3, 'applications: 3 basvuru placed'
);                                                                                                                                   -- 20
select is(
  (select count(*)::int from applications where organization_id='17101010-1010-1010-1010-101010101011' and period='2027-2028' and status='waitlisted'),
  4, 'applications: 4 basvuru waitlisted (2 reserve + 2 rank''siz bekleme)'
);                                                                                                                                   -- 21

-- ── İKİNCİ ÇAĞRI: artık drawn → kura_kilitli ────────────────────────────
select throws_ok(
  $$select public.lottery_draw(jsonb_build_object(
      'organization_id','17101010-1010-1010-1010-101010101011','actor_id','aaaaaa17-0000-0000-0000-000000000001',
      'lottery_id','17501000-0000-0000-0000-000000000001'))$$,
  'P0001','kura_kilitli','ikinci cekim cagrisi → kura_kilitli (durum makinesi geri donussuz)');                                   -- 22

-- ── Diğer kuralar drawn kuradan ETKİLENMEDİ (yalıtım) ───────────────────
select is(
  (select status from lotteries where id='17501000-0000-0000-0000-000000000002'),
  'draft', 'izolasyon: bos-havuz kura draft''ta KALDI (yan etkisiz)');                                                             -- 23
select is(
  (select status from lotteries where id='17501000-0000-0000-0000-000000000003'),
  'approved', 'izolasyon: onaylanmis kura approved''ta KALDI (degismedi)');                                                        -- 24

select * from finish();
rollback;

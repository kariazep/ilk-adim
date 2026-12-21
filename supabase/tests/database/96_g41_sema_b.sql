-- G41 Görev 2 (docs/superpowers/specs/2026-08-27-kura-v2-design.md §3, §4,
-- §4.1, §4.3, §4.4) — kura tarafı şeması: `lotteries.status`a 'locked'
-- eklenmesi (K2) + yeni tören/beacon/salon/komisyon kolonları, ALTI yeni
-- tablo (`lottery_entries`, `lottery_entry_secrets`, `lottery_secrets`,
-- `lottery_events`, `lottery_unmet_requests`, `lottery_placement_events`),
-- `lottery_results`/`lottery_snapshots`ın yaş-grubu/kilit-bazlı unique
-- yeniden şekillenmesi + v1→v2 backfill. Kaynak migration: 20260829110000_
-- g41_kura_sema.sql.
--
-- Kalıp/stil emsali: 96_g41_sema_a.sql (K4 sahte-yeşil disiplini, rol/JWT
-- geçiş kalıbı, fikstür kuralı — superuser yazımından önce `reset role` +
-- boş jwt claims), 95_g40_grant_paritesi.sql (ACL nokta atışı kalıbı),
-- 05_lottery.sql (kura beş tablosunun temel RLS/grant kalıbı).
--
-- K4 (sahte-yeşil) kuralı BAĞLAYICI: her negatif assert'in aynı dosyada
-- POZİTİF ikizi var (bazı pozitif ikizler TEK kapsamlı fikstür satırında
-- BİRLEŞTİRİLDİ — ör. §A-1 aynı anda locked/ceremony_stage/beacon_signature/
-- beacon_mode/salon_entropy/salon_entropy_method/commission_members'ın
-- YEDİSİNİN de geçerli değerle KABUL edildiğini kanıtlar).
--
-- UUID öneki (dosya no 96, ikinci dosya "b"): org A 97101010-…-101011, org B
-- 97101010-…-101012 (96_g41_sema_a.sql'in "96…" önekiyle KARIŞTIRILMASIN
-- diye "97" kullanıldı — her pgTAP dosyası kendi transaction'ında rollback
-- edildiğinden çakışma riski YOK, yalnız okunabilirlik tercihi). Kullanıcılar
-- aaaaaa97…(owner A)/99999997…(owner B)/bbbbbb97… (Y5-4b: teacher A kalktı)
-- (admin A, düzeltme turu 1 B4 — Merkez'e KISITLI). Sınıf 97501000…, başvuru
-- 97601000…, kura 97901000…, entry 97911000…, unmet 97931000…, placement
-- 97941000…, İKİNCİ lokasyon (B4) 97521000….
--
-- plan(N) SAYISI: dosyanın SONUNDA gerçek `select lives_ok/throws_ok/is/ok/
-- col_not_null(...)` çağrı sayısına göre KESİNLEŞTİRİLDİ (pgTAP "planned N
-- but ran M" ile kendi kendini doğrular — bkz. SÜREÇ notu, task-2-report.md).
--
-- DÜZELTME TURU 1 (kontrolör incelemesi sonrası): BÖLÜM H (lokasyon
-- süzgeci, B4), BÖLÜM I (PII kapısı GERÇEK, B2), BÖLÜM J (⚠️ kapısı — bkz.
-- her bölümün kendi başlık yorumu). B1 (backfill kanıtı) 17_kura_rpc.sql'e
-- eklendi (bu dosyaya DEĞİL — `lottery_lock_draw`'ın GERÇEKTEN çektiği bir
-- kurası zaten orada var, ayrı bir RPC-çağırma fikstürü kurmak yerine ONU
-- kullanmak daha doğal).

begin;
create extension if not exists pgtap with schema extensions;
select plan(86); -- Y5-4b: 90→86 — teacher A rol negatifleri (C13, D11, E10, F9) ve teacher üyeliği kalktı (rol dışı üyelik yalnız 147 duman dosyasında) · Y3-2a: 102→96 — altı tetikleyici varlık iddiası (C14, D12, E11, F10, G8, G16) çıktı (tetikleyici 82 tablodan söküldü) · Y3-4a: 96→90 — altı mfa_aal2_kapisi varlık iddiası (C15, D13, E12, F11, G7, G15) düştü

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (superuser/tablo sahibi — RLS bypass). Org A (owner,
-- 1 lokasyon) · Org B (owner, 1 lokasyon) — "Merkez" lokasyonu otomatik
-- (create_default_location trigger'ı); applications/lotteries.location_id
-- `set_location_id_default` trigger'ıyla (20260812100000) otomatik dolar.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa97-0000-0000-0000-000000000001','authenticated','authenticated','owner-a97@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','99999997-0000-0000-0000-000000000001','authenticated','authenticated','owner-b97@test.local', now());

insert into organizations (id, name, slug) values
  ('97101010-1010-1010-1010-101010101011','Okul A97','okul-a97-test'),
  ('97101010-1010-1010-1010-101010101012','Okul B97','okul-b97-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('97101010-1010-1010-1010-101010101011','aaaaaa97-0000-0000-0000-000000000001','owner','active'),
  ('97101010-1010-1010-1010-101010101012','99999997-0000-0000-0000-000000000001','owner','active');

insert into classes (id, organization_id, name, academic_year) values
  ('97501000-0000-0000-0000-000000000001','97101010-1010-1010-1010-101010101011','Papatya97','2031-2032');

insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone, status) values
  ('97601000-0000-0000-0000-000000000001','97101010-1010-1010-1010-101010101011','2031-2032','Aday97','A1','2028-01-01','Veli97 A1','05550097001','pending'),
  ('97601000-0000-0000-0000-000000000002','97101010-1010-1010-1010-101010101011','2031-2032','Aday97','A2','2028-01-02','Veli97 A2','05550097002','pending'),
  ('97601000-0000-0000-0000-000000000000','97101010-1010-1010-1010-101010101012','2030-2031','Aday97','B1','2028-01-03','Veli97 B1','05550097003','pending');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM A — `lotteries`: 'locked' durumu + yeni tören/beacon/salon/
-- komisyon kolonları CHECK'leri + partial unique'in 'locked'ı kapsaması.
-- ════════════════════════════════════════════════════════════════════

-- A1: TEK kapsamlı satır — 'locked' durumu + YEDİ yeni CHECK'in TAMAMI
-- geçerli değerle aynı anda kabul edilir (K4 pozitif ikizi, aşağıdaki
-- yedi negatifin tümü için). Bu satır aynı zamanda BÖLÜM C/D'nin "lottery
-- A-locked" fikstürüdür (id …0002).
select lives_ok(
  $$insert into lotteries (id, organization_id, period, title, quota, status, created_by,
      ceremony_at, ceremony_stage, beacon_chain, beacon_round, beacon_signature, beacon_mode,
      salon_entropy, salon_entropy_method, mix_seed, rules_hash, assignment_hash,
      commission_members, ceremony_notes, public_until)
    values ('97901000-0000-0000-0000-000000000002','97101010-1010-1010-1010-101010101011',
      '2031-2032','A97 Kilitli Kura', 20, 'locked', 'aaaaaa97-0000-0000-0000-000000000001',
      now() + interval '1 day', 'beacon_bekleniyor', 'quicknet', 123456,
      'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6',
      'drand', '123456', 'zar', 'deadbeef', 'cafef00d', 'babecafe',
      array['Ayse Yilmaz (Veli Temsilcisi)','Zeynep Kaya (Ogretmen)'],
      '{"itiraz_suresi_gun":7}'::jsonb, now() + interval '6 months')$$,
  'lotteries K4 pozitif (7 CHECK birden): locked + ceremony_stage + beacon_signature(96hex) + beacon_mode + salon_entropy(6hane) + salon_entropy_method + commission_members(<=5x<=80) TÜMÜ kabul edildi'); -- A1

select throws_ok(
  $$insert into lotteries (organization_id, period, title, quota, status, created_by)
    values ('97101010-1010-1010-1010-101010101011','CHK','Gecersiz Bes Kura', 10, 'gecersiz_bes', 'aaaaaa97-0000-0000-0000-000000000001')$$,
  '23514', 'new row for relation "lotteries" violates check constraint "lotteries_status_check"',
  'lotteries.status CHECK: 5. (gecersiz) deger HALA reddediliyor -- genisleme SINIRSIZ degil'); -- A2

select throws_ok(
  $$insert into lotteries (organization_id, period, title, quota, created_by, ceremony_stage)
    values ('97101010-1010-1010-1010-101010101011','CHK','Gecersiz Evre Kura', 10, 'aaaaaa97-0000-0000-0000-000000000001', 'gecersiz_evre')$$,
  '23514', 'new row for relation "lotteries" violates check constraint "lotteries_ceremony_stage_check"',
  'lotteries.ceremony_stage CHECK: gecersiz deger reddedilir (izinli: bekliyor/baslatildi/beacon_bekleniyor/salon_girisi/cekildi)'); -- A3

select throws_ok(
  $$insert into lotteries (organization_id, period, title, quota, created_by, beacon_signature)
    values ('97101010-1010-1010-1010-101010101011','CHK','Gecersiz Beacon Kura', 10, 'aaaaaa97-0000-0000-0000-000000000001',
      'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5')$$,
  '23514', 'new row for relation "lotteries" violates check constraint "lotteries_beacon_signature_check"',
  'lotteries.beacon_signature CHECK: 94 karakter (96 hex degil) reddedilir'); -- A4

select throws_ok(
  $$insert into lotteries (organization_id, period, title, quota, created_by, beacon_mode)
    values ('97101010-1010-1010-1010-101010101011','CHK','Gecersiz Mod Kura', 10, 'aaaaaa97-0000-0000-0000-000000000001', 'coklu_evren')$$,
  '23514', 'new row for relation "lotteries" violates check constraint "lotteries_beacon_mode_check"',
  'lotteries.beacon_mode CHECK: gecersiz deger reddedilir (izinli: drand/salon)'); -- A5

select throws_ok(
  $$insert into lotteries (organization_id, period, title, quota, created_by, salon_entropy)
    values ('97101010-1010-1010-1010-101010101011','CHK','Gecersiz Entropi Kura', 10, 'aaaaaa97-0000-0000-0000-000000000001', '12345')$$,
  '23514', 'new row for relation "lotteries" violates check constraint "lotteries_salon_entropy_check"',
  'lotteries.salon_entropy CHECK: 5 haneli (6 hane degil) reddedilir'); -- A6

select throws_ok(
  $$insert into lotteries (organization_id, period, title, quota, created_by, salon_entropy_method)
    values ('97101010-1010-1010-1010-101010101011','CHK','Gecersiz Yontem Kura', 10, 'aaaaaa97-0000-0000-0000-000000000001', 'kura_cekeni_secme')$$,
  '23514', 'new row for relation "lotteries" violates check constraint "lotteries_salon_entropy_method_check"',
  'lotteries.salon_entropy_method CHECK: gecersiz deger reddedilir (izinli: veli_secimi/zar/diger)'); -- A7

select throws_ok(
  $$insert into lotteries (organization_id, period, title, quota, created_by, commission_members)
    values ('97101010-1010-1010-1010-101010101011','CHK','Cok Uyeli Kura', 10, 'aaaaaa97-0000-0000-0000-000000000001',
      array['U1','U2','U3','U4','U5','U6'])$$,
  '23514', 'new row for relation "lotteries" violates check constraint "lotteries_commission_members_check"',
  'lotteries.commission_members CHECK: 6 uye (5 sinirini asiyor) reddedilir'); -- A8

select throws_ok(
  $$insert into lotteries (organization_id, period, title, quota, created_by, commission_members)
    values ('97101010-1010-1010-1010-101010101011','CHK','Uzun Isimli Kura', 10, 'aaaaaa97-0000-0000-0000-000000000001',
      array[repeat('x', 81)])$$,
  '23514', 'new row for relation "lotteries" violates check constraint "lotteries_commission_members_check"',
  'lotteries.commission_members CHECK: 81 karakterlik uye adi (80 sinirini asiyor) reddedilir'); -- A9

-- A10: lottery A-draft fikstürü — status/ceremony_stage/lock_no/
-- unlock_count OMITTED, varsayılanlarla eklenir (aşağıdaki A11-A14
-- default doğrulamalarının VE A15 partial-unique testinin fikstürü).
select lives_ok(
  $$insert into lotteries (id, organization_id, period, title, quota, created_by)
    values ('97901000-0000-0000-0000-000000000001','97101010-1010-1010-1010-101010101011','2030-2031','A97 Taslak Kura', 15, 'aaaaaa97-0000-0000-0000-000000000001')$$,
  'lotteries K4 pozitif: status/ceremony_stage/lock_no/unlock_count OMITTED -> varsayilanlarla basariyla eklendi'); -- A10

select is((select status from lotteries where id = '97901000-0000-0000-0000-000000000001'),
  'draft', 'varsayilan: status=draft (MEVCUT davranis, G41 Gorev 2 ile DEGISMEDI)'); -- A11
select is((select ceremony_stage from lotteries where id = '97901000-0000-0000-0000-000000000001'),
  'bekliyor', 'varsayilan: YENI kolon ceremony_stage=bekliyor'); -- A12
select is((select lock_no from lotteries where id = '97901000-0000-0000-0000-000000000001'),
  0, 'varsayilan: YENI kolon lock_no=0'); -- A13
select is((select unlock_count from lotteries where id = '97901000-0000-0000-0000-000000000001'),
  0, 'varsayilan: YENI kolon unlock_count=0'); -- A14

select throws_ok(
  $$insert into lotteries (organization_id, period, title, quota, status, created_by)
    values ('97101010-1010-1010-1010-101010101011','2030-2031','Ikinci Kura Ayni Donem', 10, 'locked', 'aaaaaa97-0000-0000-0000-000000000001')$$,
  '23505', 'duplicate key value violates unique constraint "lotteries_org_period_active_uq"',
  'partial unique lotteries_org_period_active_uq ARTIK locked''ı da kapsiyor: ayni org+donemde draft VARKEN ikinci (locked) kura DB seviyesinde imkansiz (G41 v2: where status in (draft,locked,drawn))'); -- A15

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM B — `lottery_results`/`lottery_snapshots`: backfill kanıtı +
-- placement_kind CHECK + unique adı değişimi (§4.4).
-- ════════════════════════════════════════════════════════════════════

select col_not_null('public','lottery_results','age_group_key','NOT NULL: lottery_results.age_group_key (G41 v2 backfill kolonu)'); -- B1
select col_not_null('public','lottery_results','candidate_no','NOT NULL: lottery_results.candidate_no (G41 v2 backfill kolonu)'); -- B2
select col_not_null('public','lottery_results','placement_kind','NOT NULL: lottery_results.placement_kind (G41 v2 backfill kolonu)'); -- B3

select is(
  (select count(*)::int from information_schema.columns
    where table_schema = 'public' and table_name = 'lottery_results'
      and column_name in ('age_group_key','candidate_no','placement_kind')
      and column_default is not null),
  0,
  'backfill kaniti: age_group_key/candidate_no/placement_kind HICBIRINDE kalici DEFAULT yok (migration icinde tek UPDATE ile doldurulup NOT NULL yapildi, default hic ATANMADI -- boş DB''de bu UPDATE 0 satır etkiledi, no-op)'); -- B4

select throws_ok(
  $$insert into lottery_results (organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind)
    values ('97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002','97601000-0000-0000-0000-000000000001','placed',1,'buyuk',1,'gecersiz_tur')$$,
  '23514', 'new row for relation "lottery_results" violates check constraint "lottery_results_placement_kind_check"',
  'lottery_results.placement_kind CHECK: gecersiz deger reddedilir (izinli: kura/dogrudan)'); -- B5

select lives_ok(
  $$insert into lottery_results (organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind)
    values ('97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002','97601000-0000-0000-0000-000000000001','placed',1,'buyuk',1,'dogrudan')$$,
  'lottery_results K4 pozitif: placement_kind=dogrudan kabul edildi'); -- B6

select ok(
  exists(select 1 from pg_constraint
          where conrelid = 'public.lottery_results'::regclass
            and conname = 'lottery_results_lottery_id_age_group_key_rank_key'
            and contype = 'u'),
  'yapi: lottery_results_lottery_id_age_group_key_rank_key unique kisiti var (unique(lottery_id,rank) -> unique(lottery_id,age_group_key,rank))'); -- B7

select ok(
  exists(select 1 from pg_constraint
          where conrelid = 'public.lottery_snapshots'::regclass
            and conname = 'lottery_snapshots_lottery_id_lock_no_key'
            and contype = 'u'),
  'yapi: lottery_snapshots_lottery_id_lock_no_key unique kisiti var (unique(lottery_id) -> unique(lottery_id,lock_no))'); -- B8

select col_not_null('public','lottery_snapshots','lock_no','NOT NULL: lottery_snapshots.lock_no (varsayilan 0, tarihce kolonu)'); -- B9

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM C — `lottery_entries` (+ `lottery_entry_secrets`, `lottery_secrets`
-- fikstürleri) : DDL/bileşik-FK/cascade doğruluğu + RLS izolasyon/rol/
-- grant/trigger.
-- ════════════════════════════════════════════════════════════════════

select lives_ok(
  $$insert into lottery_entries (id, organization_id, lottery_id, application_id, candidate_no, age_group_key, position, tier_index, age_months, age_bucket, name_commitment, se_commitment, initials)
    values ('97911000-0000-0000-0000-000000000001','97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002','97601000-0000-0000-0000-000000000001',1,'buyuk','havuz',0,40,'buyuk','nc-a1','sc-a1','A.')$$,
  'lottery_entries K4 pozitif: gecerli entry basariyla eklendi (bilesik FK applications(organization_id,id) saglaniyor)'); -- C1

select lives_ok(
  $$insert into lottery_entries (id, organization_id, lottery_id, application_id, candidate_no, age_group_key, position, tier_index, age_months, age_bucket, name_commitment, se_commitment, initials)
    values ('97911000-0000-0000-0000-000000000002','97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002','97601000-0000-0000-0000-000000000002',2,'buyuk','havuz',0,42,'buyuk','nc-a2','sc-a2','B.')$$,
  'lottery_entries K4 pozitif (2. satir, asagida cascade testinde SILINECEK): gecerli entry basariyla eklendi'); -- C2

select throws_ok(
  $$insert into lottery_entries (organization_id, lottery_id, application_id, candidate_no, age_group_key, position, tier_index, age_months, age_bucket, name_commitment, se_commitment, initials)
    values ('97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002','97601000-0000-0000-0000-000000000000',3,'buyuk','havuz',0,41,'buyuk','nc-x','sc-x','X.')$$,
  '23503', null,
  'CHECK negatif: bilesik FK -- application_id org B''ye ait, organization_id org A -> applications(organization_id,id) FK ihlali'); -- C3

select lives_ok(
  $$insert into lottery_entry_secrets (organization_id, entry_id, nonce, access_code, special_education)
    values ('97101010-1010-1010-1010-101010101011','97911000-0000-0000-0000-000000000001','0123456789abcdef','ABCDEFGH', false)$$,
  'lottery_entry_secrets K4 pozitif: gecerli gizli kayit basariyla eklendi (entry_id PK -> lottery_entries.id)'); -- C4

select lives_ok(
  $$insert into lottery_secrets (organization_id, lottery_id, school_seed)
    values ('97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002', decode('deadbeef','hex'))$$,
  'lottery_secrets K4 pozitif: gecerli okul tohumu basariyla eklendi (lottery_id PK -> lotteries.id)'); -- C5

-- Org B fikstürü (izolasyon-negatif hedefi — setup, sayılmaz).
insert into lotteries (id, organization_id, period, title, quota, status, created_by) values
  ('97901000-0000-0000-0000-000000000003','97101010-1010-1010-1010-101010101012','2030-2031','B97 Kilitli Kura', 10, 'locked', '99999997-0000-0000-0000-000000000001');
insert into lottery_entries (id, organization_id, lottery_id, application_id, candidate_no, age_group_key, position, tier_index, age_months, age_bucket, name_commitment, se_commitment, initials) values
  ('97911000-0000-0000-0000-000000000003','97101010-1010-1010-1010-101010101012','97901000-0000-0000-0000-000000000003','97601000-0000-0000-0000-000000000000',1,'buyuk','havuz',0,41,'buyuk','nc-b1','sc-b1','C.');

select is(has_table_privilege('anon', 'public.lottery_entries', 'SELECT'), false,
  'grant: anon lottery_entries i SELECT edemez'); -- C6
select is(has_table_privilege('anon', 'public.lottery_entries', 'INSERT'), false,
  'grant: anon lottery_entries e INSERT edemez'); -- C7
select is(has_table_privilege('authenticated', 'public.lottery_entries', 'SELECT'), true,
  'K4: authenticated lottery_entries i SELECT edebilir (RLS satir bazinda kisitlar)'); -- C8
select is(has_table_privilege('authenticated', 'public.lottery_entries', 'INSERT'), false,
  'grant: authenticated lottery_entries e tablo-seviyesi INSERT hakki YOK (yazma DEFINER RPC isi)'); -- C9

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaa97-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into lottery_entries (organization_id, lottery_id, application_id, candidate_no, age_group_key, position, tier_index, age_months, age_bucket, name_commitment, se_commitment, initials)
    values ('97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002','97601000-0000-0000-0000-000000000001',9,'buyuk','havuz',0,40,'buyuk','x','y','A.')$$,
  '42501', null,
  'grant: authenticated (owner A, lottery.manage VAR) bile lottery_entries e DOGRUDAN INSERT edemez (yazma DEFINER RPC isi)'); -- C10
select is((select count(*)::int from lottery_entries where organization_id = '97101010-1010-1010-1010-101010101011'), 2,
  'izolasyon (K4 pozitif): owner A KENDI 2 entry''sini GORUR'); -- C11
select is((select count(*)::int from lottery_entries where organization_id = '97101010-1010-1010-1010-101010101012'), 0,
  'izolasyon: owner A org B''nin entry''sini GOREMEZ'); -- C12
reset role;
select set_config('request.jwt.claims', '', true);

-- (C15) mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numara boş kalır.

delete from applications where id = '97601000-0000-0000-0000-000000000002';
select is(
  (select count(*)::int from lottery_entries where id = '97911000-0000-0000-0000-000000000002'),
  0,
  'bilesik FK on delete cascade: application A2 SILINCE entry A2 de CASCADE ile SILINDI (Gorev 1''in NO ACTION emsalinin AKSINE -- application_id NOT NULL oldugundan cascade GUVENLI, HICBIR kolonu null''lamaya CALISMAZ)'); -- C16

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM D — `lottery_events`: DDL + PII kapısı iskeleti (kind CHECK +
-- unique(lottery_id,seq)) + RLS izolasyon/rol/grant/trigger.
-- ════════════════════════════════════════════════════════════════════

select lives_ok(
  $$insert into lottery_events (organization_id, lottery_id, seq, kind)
    values ('97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002',1,'locked')$$,
  'lottery_events K4 pozitif: gecerli kind ile olay basariyla eklendi'); -- D1

select throws_ok(
  $$insert into lottery_events (organization_id, lottery_id, seq, kind)
    values ('97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002',2,'gecersiz_kind')$$,
  '23514', 'new row for relation "lottery_events" violates check constraint "lottery_events_kind_check"',
  'lottery_events PII kapisi iskeleti: gecersiz kind reddedilir (kapali liste, spec SS4.3)'); -- D2

select throws_ok(
  $$insert into lottery_events (organization_id, lottery_id, seq, kind)
    values ('97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002',1,'beacon_pinned')$$,
  '23505', 'duplicate key value violates unique constraint "lottery_events_lottery_id_seq_key"',
  'lottery_events unique(lottery_id,seq): ayni kurada ayni sira numarasi IKINCI kez YAZILAMAZ'); -- D3

insert into lottery_events (organization_id, lottery_id, seq, kind) values
  ('97101010-1010-1010-1010-101010101012','97901000-0000-0000-0000-000000000003',1,'locked');

select is(has_table_privilege('anon', 'public.lottery_events', 'SELECT'), false,
  'grant: anon lottery_events i SELECT edemez'); -- D4
select is(has_table_privilege('anon', 'public.lottery_events', 'INSERT'), false,
  'grant: anon lottery_events e INSERT edemez'); -- D5
select is(has_table_privilege('authenticated', 'public.lottery_events', 'SELECT'), true,
  'K4: authenticated lottery_events i SELECT edebilir'); -- D6
select is(has_table_privilege('authenticated', 'public.lottery_events', 'INSERT'), false,
  'grant: authenticated lottery_events e tablo-seviyesi INSERT hakki YOK'); -- D7

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaa97-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into lottery_events (organization_id, lottery_id, seq, kind)
    values ('97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002',99,'locked')$$,
  '42501', null,
  'grant: authenticated (owner A) bile lottery_events e DOGRUDAN INSERT edemez'); -- D8
select is((select count(*)::int from lottery_events where organization_id = '97101010-1010-1010-1010-101010101011'), 1,
  'izolasyon (K4 pozitif): owner A KENDI olayini GORUR'); -- D9
select is((select count(*)::int from lottery_events where organization_id = '97101010-1010-1010-1010-101010101012'), 0,
  'izolasyon: owner A org B''nin olayini GOREMEZ'); -- D10
reset role;
select set_config('request.jwt.claims', '', true);

-- (D13) mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numara boş kalır.

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM E — `lottery_unmet_requests`: DDL/kind CHECK + RLS izolasyon/
-- rol/grant/trigger.
-- ════════════════════════════════════════════════════════════════════

select lives_ok(
  $$insert into lottery_unmet_requests (id, organization_id, lottery_id, age_group_key, candidate_no, kind)
    values ('97931000-0000-0000-0000-000000000001','97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002','buyuk',1,'ayni')$$,
  'lottery_unmet_requests K4 pozitif: gecerli kayit basariyla eklendi'); -- E1

select throws_ok(
  $$insert into lottery_unmet_requests (organization_id, lottery_id, age_group_key, candidate_no, kind)
    values ('97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002','buyuk',1,'gecersiz_kind')$$,
  '23514', 'new row for relation "lottery_unmet_requests" violates check constraint "lottery_unmet_requests_kind_check"',
  'lottery_unmet_requests.kind CHECK: gecersiz deger reddedilir'); -- E2

insert into lottery_unmet_requests (organization_id, lottery_id, age_group_key, candidate_no, kind) values
  ('97101010-1010-1010-1010-101010101012','97901000-0000-0000-0000-000000000003','buyuk',1,'ayni');

select is(has_table_privilege('anon', 'public.lottery_unmet_requests', 'SELECT'), false,
  'grant: anon lottery_unmet_requests i SELECT edemez'); -- E3
select is(has_table_privilege('anon', 'public.lottery_unmet_requests', 'INSERT'), false,
  'grant: anon lottery_unmet_requests e INSERT edemez'); -- E4
select is(has_table_privilege('authenticated', 'public.lottery_unmet_requests', 'SELECT'), true,
  'K4: authenticated lottery_unmet_requests i SELECT edebilir'); -- E5
select is(has_table_privilege('authenticated', 'public.lottery_unmet_requests', 'INSERT'), false,
  'grant: authenticated lottery_unmet_requests e tablo-seviyesi INSERT hakki YOK'); -- E6

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaa97-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into lottery_unmet_requests (organization_id, lottery_id, age_group_key, candidate_no, kind)
    values ('97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002','buyuk',9,'ayni')$$,
  '42501', null,
  'grant: authenticated (owner A) bile lottery_unmet_requests e DOGRUDAN INSERT edemez'); -- E7
select is((select count(*)::int from lottery_unmet_requests where organization_id = '97101010-1010-1010-1010-101010101011'), 1,
  'izolasyon (K4 pozitif): owner A KENDI karsilanamayan talebini GORUR'); -- E8
select is((select count(*)::int from lottery_unmet_requests where organization_id = '97101010-1010-1010-1010-101010101012'), 0,
  'izolasyon: owner A org B''ninkini GOREMEZ'); -- E9
reset role;
select set_config('request.jwt.claims', '', true);

-- (E12) mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numara boş kalır.

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM F — `lottery_placement_events`: DDL/bileşik-FK + tek-kolon
-- class_id FK + RLS izolasyon/rol/grant/trigger.
-- ════════════════════════════════════════════════════════════════════

select lives_ok(
  $$insert into lottery_placement_events (id, organization_id, lottery_id, kind, application_id, class_id, created_by)
    values ('97941000-0000-0000-0000-000000000001','97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002','vacated','97601000-0000-0000-0000-000000000001','97501000-0000-0000-0000-000000000001','aaaaaa97-0000-0000-0000-000000000001')$$,
  'lottery_placement_events K4 pozitif: gecerli kayit basariyla eklendi (bilesik FK applications + tek-kolon class_id FK saglaniyor)'); -- F1

insert into lottery_placement_events (id, organization_id, lottery_id, kind, application_id, created_by) values
  ('97941000-0000-0000-0000-000000000002','97101010-1010-1010-1010-101010101012','97901000-0000-0000-0000-000000000003','vacated','97601000-0000-0000-0000-000000000000','99999997-0000-0000-0000-000000000001');

select is(has_table_privilege('anon', 'public.lottery_placement_events', 'SELECT'), false,
  'grant: anon lottery_placement_events i SELECT edemez'); -- F2
select is(has_table_privilege('anon', 'public.lottery_placement_events', 'INSERT'), false,
  'grant: anon lottery_placement_events e INSERT edemez'); -- F3
select is(has_table_privilege('authenticated', 'public.lottery_placement_events', 'SELECT'), true,
  'K4: authenticated lottery_placement_events i SELECT edebilir'); -- F4
select is(has_table_privilege('authenticated', 'public.lottery_placement_events', 'INSERT'), false,
  'grant: authenticated lottery_placement_events e tablo-seviyesi INSERT hakki YOK'); -- F5

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaa97-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into lottery_placement_events (organization_id, lottery_id, kind, application_id, created_by)
    values ('97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002','vacated','97601000-0000-0000-0000-000000000001','aaaaaa97-0000-0000-0000-000000000001')$$,
  '42501', null,
  'grant: authenticated (owner A) bile lottery_placement_events e DOGRUDAN INSERT edemez'); -- F6
select is((select count(*)::int from lottery_placement_events where organization_id = '97101010-1010-1010-1010-101010101011'), 1,
  'izolasyon (K4 pozitif): owner A KENDI hareketini GORUR'); -- F7
select is((select count(*)::int from lottery_placement_events where organization_id = '97101010-1010-1010-1010-101010101012'), 0,
  'izolasyon: owner A org B''ninkini GOREMEZ'); -- F8
reset role;
select set_config('request.jwt.claims', '', true);

-- (F11) mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numara boş kalır.

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM G — GİZLİ iki tablo (`lottery_secrets`, `lottery_entry_secrets`):
-- RLS açık + SIFIR permissive policy (hiç policy yok) + üç rol
-- (anon/authenticated/service_role) erişim negatifleri (grant üçlü/dörtlü
-- revoke — spec §4.3).
-- ════════════════════════════════════════════════════════════════════

select is(has_table_privilege('anon', 'public.lottery_secrets', 'SELECT'), false,
  'grant: anon lottery_secrets i SELECT edemez (GİZLİ tablo)'); -- G1
select is(has_table_privilege('anon', 'public.lottery_secrets', 'INSERT'), false,
  'grant: anon lottery_secrets e INSERT edemez (GİZLİ tablo)'); -- G2
select is(has_table_privilege('authenticated', 'public.lottery_secrets', 'SELECT'), false,
  'grant: authenticated lottery_secrets i SELECT edemez (GİZLİ tablo -- diger tablolarin AKSINE grant YOK)'); -- G3
select is(has_table_privilege('authenticated', 'public.lottery_secrets', 'INSERT'), false,
  'grant: authenticated lottery_secrets e INSERT edemez (GİZLİ tablo)'); -- G4
select is(has_table_privilege('service_role', 'public.lottery_secrets', 'SELECT'), false,
  'grant: service_role lottery_secrets i SELECT edemez (G40 default-priv service_role''u KAPSAMAZ -- BU migration AÇIKÇA revoke etti)'); -- G5
select is(
  (select count(*)::int from pg_policies where schemaname = 'public' and tablename = 'lottery_secrets' and permissive = 'PERMISSIVE'),
  0,
  'RLS: lottery_secrets ta permissive policy SIFIR (spec §4.3 -- RLS açık, hiç policy yok; SELECT her zaman red)'); -- G6
-- (G7) mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numara boş kalır.

select is(has_table_privilege('anon', 'public.lottery_entry_secrets', 'SELECT'), false,
  'grant: anon lottery_entry_secrets i SELECT edemez (GİZLİ tablo)'); -- G9
select is(has_table_privilege('anon', 'public.lottery_entry_secrets', 'INSERT'), false,
  'grant: anon lottery_entry_secrets e INSERT edemez (GİZLİ tablo)'); -- G10
select is(has_table_privilege('authenticated', 'public.lottery_entry_secrets', 'SELECT'), false,
  'grant: authenticated lottery_entry_secrets i SELECT edemez (GİZLİ tablo)'); -- G11
select is(has_table_privilege('authenticated', 'public.lottery_entry_secrets', 'INSERT'), false,
  'grant: authenticated lottery_entry_secrets e INSERT edemez (GİZLİ tablo)'); -- G12
select is(has_table_privilege('service_role', 'public.lottery_entry_secrets', 'SELECT'), false,
  'grant: service_role lottery_entry_secrets i SELECT edemez (AÇIKÇA revoke edildi)'); -- G13
select is(
  (select count(*)::int from pg_policies where schemaname = 'public' and tablename = 'lottery_entry_secrets' and permissive = 'PERMISSIVE'),
  0,
  'RLS: lottery_entry_secrets ta permissive policy SIFIR'); -- G14
-- (G15) mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numara boş kalır.

select ok(
  exists(select 1 from pg_indexes where schemaname = 'public' and tablename = 'lottery_entry_secrets'
          and indexname = 'lottery_entry_secrets_organization_id_access_code_idx'),
  'yapi: lottery_entry_secrets (organization_id, access_code) unique index var (access_code org-yerel benzersiz, global degil)'); -- G17
select col_not_null('public','lottery_entry_secrets','nonce','NOT NULL: lottery_entry_secrets.nonce'); -- G18
select col_not_null('public','lottery_entry_secrets','access_code','NOT NULL: lottery_entry_secrets.access_code'); -- G19

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM H — düzeltme turu 1 (B4, kontrolör kararı): dört yeni tablonun
-- SELECT policy'sine eklenen LOKASYON süzgecinin kanıtı. Temsilci tablo:
-- `lottery_entries` (events/unmet_requests/placement_events'te KOD AYNEN
-- tekrarlanan aynı `exists (select 1 from lotteries l where l.id=...
-- location_id in current_location_ids)` deseni — dördü de tek migration
-- bölümünde birlikte yazıldı, burada yalnız BİRİNİN davranışı test edilir).
-- Org A'ya İKİNCİ bir lokasyon + o lokasyona KISITLI (Merkez'e DEĞİL) bir
-- admin (46_lokasyon_izolasyon.sql/49_lokasyon_yetki.sql kalıbı: owner
-- current_location_ids'te org'un TÜM lokasyonlarını görür — bypass — bu
-- yüzden admin/teacher/accounting gerekir, `user_locations` satırıyla).
-- Y5-4: kampüs–hesap eşlemesi kalktı — admin de okulun BÜTÜN kampüslerini
-- görür; atama satırı yazılmaz, H2 "GÖRÜR"e çevrildi (süzgeç artık okul
-- sınırını uygular; başka okul negatifi bu dosyanın izolasyon bölümünde).
-- ════════════════════════════════════════════════════════════════════

insert into locations (id, organization_id, name) values
  ('97521000-0000-0000-0000-000000000001','97101010-1010-1010-1010-101010101011','Kampus2 A97');

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','bbbbbb97-0000-0000-0000-000000000001','authenticated','authenticated','admin-a97@test.local', now());
insert into organization_members (organization_id, user_id, role, status) values
  ('97101010-1010-1010-1010-101010101011','bbbbbb97-0000-0000-0000-000000000001','admin','active');

-- Kampus2'de İKİNCİ bir kura + entry — org A artık ÇOK-lokasyonlu olduğundan
-- `set_location_id_default` trigger'ının tek-lokasyon fallback'i ARTIK
-- ÇALIŞMAZ (20260812100000:134 yorumu) — `location_id` AÇIKÇA verilir.
insert into lotteries (id, organization_id, location_id, period, title, quota, status, created_by) values
  ('97901000-0000-0000-0000-000000000004','97101010-1010-1010-1010-101010101011','97521000-0000-0000-0000-000000000001','2032-2033','A97 Kampus2 Kura', 10, 'locked', 'aaaaaa97-0000-0000-0000-000000000001');

insert into lottery_entries (id, organization_id, lottery_id, application_id, candidate_no, age_group_key, position, tier_index, age_months, age_bucket, name_commitment, se_commitment, initials) values
  ('97911000-0000-0000-0000-000000000004','97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000004','97601000-0000-0000-0000-000000000001',1,'buyuk','havuz',0,40,'buyuk','nc-k2','sc-k2','A.');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbb97-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from lottery_entries where id = '97911000-0000-0000-0000-000000000001'),
  1,
  'lokasyon süzgeci (K4 pozitif): admin, Merkez''teki lottery A-locked''in entry''sini GÖRÜR'); -- H1
select is(
  (select count(*)::int from lottery_entries where id = '97911000-0000-0000-0000-000000000004'),
  1,
  'Y5-4 kampus: admin AYNI okulun DİĞER kampüsündeki (Kampus2) kuranın entry''sini de GÖRÜR'); -- H2
reset role;
select set_config('request.jwt.claims', '', true);

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM I — düzeltme turu 1 (B2): `lottery_events.payload`'ın PII kapısı
-- GERÇEK yazıldı (iskelet değil — BÖLÜM D'nin kind/unique testlerine EK).
-- Desen spec §4.3 yorumu AYNEN: payload ağacındaki (iç içe nesne/dizi
-- dahil) her yaprak STRING değerinde TCKN/telefon deseni aranır — YALNIZ
-- (a) değer TAMAMEN hex karakterlerden OLUŞMUYORSA (`^[0-9a-f]+$` DEĞİLSE
-- — imza/hash gibi alanlarda 11 ardışık rakamın YANLIŞ POZİTİF üretmesini
-- önler) VE (b) anahtar adı tarih allowlist'inde (ceremony_at/old_
-- ceremony_at/new_ceremony_at) DEĞİLSE. G41 Görev 8 düzeltme turu 1 (B11,
-- kontrolör kararı): kapı artık burada YEREL bir `pg_temp` kopyası
-- DEĞİLDİR — `public.g41_pii_ihlali_var_mi` (20260829150000_g41_kilit_
-- rpc.sql) KALICI fonksiyonu DOĞRUDAN çağrılır (bu migration Görev 8'de
-- ZATEN uygulanmıştır, `db reset` sırasında bu test dosyasından ÖNCE
-- çalışır). Eski yerel kopyanın `key` sütununu HİÇ güncellememe (üst
-- dalın anahtarının TÜM alt-ağaca miras kalması — "fail-open key NULL
-- tuzağı") kusuru KALICI fonksiyonda DÜZELTİLDİ; bu dosya artık İKİ AYRI
-- (birbirinden sürüklenebilir) kopya yerine TEK doğruluk kaynağını sınar.
-- ════════════════════════════════════════════════════════════════════

-- Dört fikstür olayı — hepsi lottery A-locked altında, seq 2..5 (seq=1
-- BÖLÜM D'nin D1 kaydı, hâlâ tek gerçek satır — D2/D3 CHECK/unique
-- ihlalleriyle başarısız olup HİÇ yazılmadı).
insert into lottery_events (organization_id, lottery_id, seq, kind, payload) values
  ('97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002',2,'beacon_fetched',
    '{"chain":"quicknet","round":123456,"ceremony_at":"2031-09-01T09:00:00+03:00"}'::jsonb),
  ('97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002',3,'rescheduled',
    '{"reason_code":"teknik_ariza","note":"Basvuru sahibi 05551234567 numarasindan test amacli arandi"}'::jsonb),
  ('97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002',4,'seed_revealed',
    '{"tier_seed":"aabb01234567890ccddeeff00112233445566778899aabbccddeeff00112233"}'::jsonb),
  ('97101010-1010-1010-1010-101010101011','97901000-0000-0000-0000-000000000002',5,'rescheduled',
    '{"old_ceremony_at":"05551234567","reason_code":"salon_gecikmesi"}'::jsonb);

select is(
  (select public.g41_pii_ihlali_var_mi(payload) from lottery_events
    where lottery_id = '97901000-0000-0000-0000-000000000002' and seq = 2),
  false,
  'PII kapısı (GERÇEK): temiz payload (chain/round/ceremony_at) GEÇER'); -- I1

select is(
  (select public.g41_pii_ihlali_var_mi(payload) from lottery_events
    where lottery_id = '97901000-0000-0000-0000-000000000002' and seq = 3),
  true,
  'PII kapısı (GERÇEK, POZİTİF KONTROLLÜ): sahte olay satırının payload''ında 11 haneli düz rakam (telefon deseni) — YAKALANIR'); -- I2

select is(
  (select public.g41_pii_ihlali_var_mi(payload) from lottery_events
    where lottery_id = '97901000-0000-0000-0000-000000000002' and seq = 4),
  false,
  'PII kapısı (GERÇEK, hex-sınır): 11 ardışık rakam TAMAMEN hex bir alanın (tier_seed) İÇİNDE — hex-olmayan alanlara YALNIZ dendiğinden YANLIŞ POZİTİF ÜRETMEZ'); -- I3

select is(
  (select public.g41_pii_ihlali_var_mi(payload) from lottery_events
    where lottery_id = '97901000-0000-0000-0000-000000000002' and seq = 5),
  false,
  'PII kapısı (GERÇEK, tarih allowlist): old_ceremony_at anahtarı 11 haneli düz rakam TAŞISA BİLE allowlist''te olduğundan MUAF (ÖRNEĞİN gerçek bir ISO damga asla bu deseni tutmaz, bu YALNIZ allowlist''in kendisini test eder)'); -- I4

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM J — ⚠️ kapısı: `authenticated` (dolu `commission_members`'lı bir
-- `lotteries` INSERT'i denese BİLE) hâlâ reddediliyor mu — VE hangi
-- katmanda? Ampirik doğrulama (docker exec psql, aynı senaryo): hata
-- `42501 permission denied for table lotteries` — G40 modelinde
-- `authenticated`'ın `lotteries` üzerinde HİÇ tablo-seviyesi INSERT
-- grant'ı YOK (yalnız 11 kalemlik izin listesinde olmayan tablolardan
-- biri, 20260828260000_g40_grant_paritesi.sql BÖLÜM B3). Postgres'in
-- ExecCheckRTPerms (tablo-ACL) kontrolü NOT NULL/CHECK/RLS'DEN DAHA ÖNCE
-- çalışır (05_lottery.sql'in "RLS, uniqueness'ten ÖNCE değerlendirilir"
-- notunun BİR KATMAN ÖNCESİ) — yani `lotteries_commission_members_check`
-- (ve onun çağırdığı `kura_komisyon_uyeleri_gecerli`'nin EXECUTE ACL'i)
-- bu senaryoda HİÇ DEVREYE GİRMEZ; INSERT tabloya dokunmadan tabloACL
-- katmanında ölür. Bu assert'in KİLİTLEDİĞİ şey: gelecekte biri yanlışlıkla
-- `lotteries`a `authenticated`'a INSERT grant'ı VERİRSE bile (katman
-- düşer), `kura_komisyon_uyeleri_gecerli`'nin ÜÇLÜ REVOKE'u (§0) İKİNCİ
-- savunma hattı olarak hâlâ SQL çağrısını (fonksiyon-izni hatasıyla)
-- durdurur — o senaryo BURADA test EDİLMEZ (bugünkü ACL'de erişilemez bir
-- kod yolu), yalnız BUGÜNKÜ (birinci) katman kilitlenir.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaa97-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into lotteries (organization_id, period, title, quota, created_by, commission_members)
    values ('97101010-1010-1010-1010-101010101011','CHK-J','Yetkisiz Komisyon Kurasi', 10,
      'aaaaaa97-0000-0000-0000-000000000001', array['Ayse Yilmaz'])$$,
  '42501', 'permission denied for table lotteries',
  'gate: authenticated (owner A, lottery.manage VAR, gecerli commission_members VERSE BİLE) lotteries''a DOGRUDAN INSERT edemez -- G40 tablo-ACL katmani CHECK/fonksiyon EXECUTE''undan ÖNCE reddeder (ampirik dogrulama, docker exec psql)'); -- J1
reset role;
select set_config('request.jwt.claims', '', true);

select * from finish();
rollback;

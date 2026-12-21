begin;
create extension if not exists pgtap with schema extensions;
select plan(37); -- Y5-2: 51→49 — iki olumlu veli iddiası çıktı ("publish sonrası parent 1 satır görür", "parent KENDİ çocuğunun foto yolunu SELECT EDEBİLİR"; veli dalları düştü) · Y5-3: 49→49 — üç öğretmen "yazabilir / INSERT edebilir / SELECT edebilir" iddiası olumsuza çevrildi (role_can 'report.write' ve report_photos politikaları öğretmen dalı olmadan) · Y5-4b: 49→37 — teacher T1'in yedi ve parent F'nin beş iddiası, iki hesabın fikstürü ve yalnız onlara kurulmuş yayın / depolama satırlarıyla çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A11: owner A, suspended admin E. G1, C1'in birincil velisi.
--   Y5-4b: teacher T1 ve parent F fikstürü çıktı (rol dışı üyelik yalnız duman dosyasında).
-- Org B11: owner B — Org A11'le HİÇBİR ilişkisi yok (cross-tenant).
-- S1 (Org A11): 2 aktif çocuk C1-C2 + 1 soft-deleted C3.
-- S2 (Org A11): 1 aktif çocuk C4 (sınıf-çocuk tutarsızlığı testi için).
-- SB (Org B11): 1 aktif çocuk C_B (cross-tenant çocuk testi için).
--
-- G26 #13 (2026-08-16): report_photos_select policy'sine veli dalı eklendi —
-- parent artık KENDİ çocuğunun foto yolunu görür; kendi çocuğu olmayan +
-- çapraz-org negatifleri eklendi (K4: her negatifin pozitif eşi var).
-- Y5-2: veli dalı düştü; olumlu veli iddiası kalktı, negatifler durur.
-- Y5-4b: veli negatifleri de çıktı; çapraz-org negatifi B11 kurucusuyla durur.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa11-0000-0000-0000-000000000001','authenticated','authenticated','owner-a11@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb11-0000-0000-0000-000000000001','authenticated','authenticated','owner-b11@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeeeee11-0000-0000-0000-000000000001','authenticated','authenticated','suspended-11@test.local', now());

insert into organizations (id, name, slug) values
  ('11101010-1010-1010-1010-101010101011','Okul A11','okul-a11-test'),
  ('11101010-1010-1010-1010-101010101012','Okul B11','okul-b11-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('11101010-1010-1010-1010-101010101011','aaaaaa11-0000-0000-0000-000000000001','owner','active'),
  ('11101010-1010-1010-1010-101010101011','eeeeee11-0000-0000-0000-000000000001','admin','suspended'),
  ('11101010-1010-1010-1010-101010101012','bbbbbb11-0000-0000-0000-000000000001','owner','active');

insert into classes (id, organization_id, name, academic_year) values
  ('c1100000-0000-0000-0000-000000000001','11101010-1010-1010-1010-101010101011','S1','2026-2027'),
  ('c1100000-0000-0000-0000-000000000002','11101010-1010-1010-1010-101010101011','S2','2026-2027'),
  ('c1100000-0000-0000-0000-000000000003','11101010-1010-1010-1010-101010101012','SB','2026-2027');

insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status) values
  ('c4100000-0000-0000-0000-000000000001','11101010-1010-1010-1010-101010101011','c1100000-0000-0000-0000-000000000001','Cocuk','Bir','2022-01-01','active'),
  ('c4100000-0000-0000-0000-000000000002','11101010-1010-1010-1010-101010101011','c1100000-0000-0000-0000-000000000001','Cocuk','Iki','2022-02-01','active'),
  ('c4100000-0000-0000-0000-000000000003','11101010-1010-1010-1010-101010101011','c1100000-0000-0000-0000-000000000001','Cocuk','Silinmis','2022-03-01','active'),
  ('c4100000-0000-0000-0000-000000000004','11101010-1010-1010-1010-101010101011','c1100000-0000-0000-0000-000000000002','Cocuk','S2deki','2022-04-01','active');

update children set deleted_at = now() where id = 'c4100000-0000-0000-0000-000000000003';

insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status) values
  ('c41000b0-0000-0000-0000-000000000001','11101010-1010-1010-1010-101010101012','c1100000-0000-0000-0000-000000000003','Cocuk','OrgB','2022-01-01','active');

insert into guardians (id, organization_id, full_name, phone) values
  ('91100000-0000-0000-0000-000000000001','11101010-1010-1010-1010-101010101011','Veli Bir','0555 100 00 01');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, can_pickup) values
  ('11101010-1010-1010-1010-101010101011','c4100000-0000-0000-0000-000000000001','91100000-0000-0000-0000-000000000001','anne',true,true);

-- ── Yapı ────────────────────────────────────────────────────────────
select has_function('public','save_daily_reports', array['jsonb'], 'save_daily_reports fonksiyonu var');

select results_eq(
  $$select count(*)::int from storage.buckets where id='report-photos' and not public$$,
  array[1], 'report-photos PRIVATE bucket var');
select results_eq(
  $$select count(*)::int from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'report_photos_%'$$,
  array[4], 'report-photos için 4 storage policy var (select/insert/update/delete)');

-- ── CHECK kısıtı: doğrudan INSERT'te geçersiz mood reddedilir ────────
select throws_ok(
  $$insert into daily_reports (organization_id, child_id, date, mood, created_by)
    values ('11101010-1010-1010-1010-101010101011','c4100000-0000-0000-0000-000000000001',
            current_date, 'mutlu', 'aaaaaa11-0000-0000-0000-000000000001')$$,
  '23514', 'new row for relation "daily_reports" violates check constraint "daily_reports_mood_check"',
  'CHECK kısıtı: doğrudan INSERT''te geçersiz mood reddedilir');

-- ════════════════════════════════════════════════════════════════════
-- KABUL ÖLÇÜTÜ: owner A, 2 entry (C1 mood happy + C2 mood null) → 2 satır
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa11-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table res1 as
select public.save_daily_reports(
  jsonb_build_object(
    'organization_id','11101010-1010-1010-1010-101010101011',
    'class_id','c1100000-0000-0000-0000-000000000001',
    'date', current_date::text,
    'entries', jsonb_build_array(
      jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001','mood','happy','publish',false),
      jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000002','mood',null,'publish',false)
    )
  )
) as n;

select results_eq(
  $$select n from res1$$, array[2],
  'owner A: 2 entry (C1 happy + C2 null) → dönüş 2');
select results_eq(
  $$select count(*)::int from daily_reports
    where child_id in ('c4100000-0000-0000-0000-000000000001','c4100000-0000-0000-0000-000000000002')
      and date = current_date and created_by = 'aaaaaa11-0000-0000-0000-000000000001'$$,
  array[2], 'owner A: yazılan 2 satırın created_by''si owner uuid''si');
select results_eq(
  $$select count(*)::int from daily_reports
    where child_id in ('c4100000-0000-0000-0000-000000000001','c4100000-0000-0000-0000-000000000002')
      and date = current_date and published_at is null$$,
  array[2], 'hiç yayınlanmamışsa published_at null kalır (publish=false)');

-- ── Upsert: C1/bugün ikinci çağrı (mood sad) → satır 1 kalır ─────────
create temporary table res2 as
select public.save_daily_reports(
  jsonb_build_object(
    'organization_id','11101010-1010-1010-1010-101010101011',
    'class_id','c1100000-0000-0000-0000-000000000001',
    'date', current_date::text,
    'entries', jsonb_build_array(
      jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001','mood','sad','publish',false)
    )
  )
) as n;

select results_eq(
  $$select count(*)::int from daily_reports
    where child_id = 'c4100000-0000-0000-0000-000000000001' and date = current_date$$,
  array[1], 'upsert: C1/bugün için toplam satır 1 kalır');
select results_eq(
  $$select mood from daily_reports
    where child_id = 'c4100000-0000-0000-0000-000000000001' and date = current_date$$,
  array['sad'::text], 'upsert: mood ''sad'' olarak güncellendi');

-- ════════════════════════════════════════════════════════════════════
-- Yayın tek yönlü: C2'de publish=true → published_at dolar; sonra
-- publish=false ile tekrar → published_at DEĞİŞMEZ (dolu kalır).
-- ════════════════════════════════════════════════════════════════════
select public.save_daily_reports(
  jsonb_build_object(
    'organization_id','11101010-1010-1010-1010-101010101011',
    'class_id','c1100000-0000-0000-0000-000000000001',
    'date', current_date::text,
    'entries', jsonb_build_array(
      jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000002','mood','normal','publish',true)
    )
  )
);

create temporary table c2_published_at as
select published_at from daily_reports
where child_id = 'c4100000-0000-0000-0000-000000000002' and date = current_date;

select ok(
  (select published_at is not null from c2_published_at),
  'yayın: publish=true → published_at dolu');

select public.save_daily_reports(
  jsonb_build_object(
    'organization_id','11101010-1010-1010-1010-101010101011',
    'class_id','c1100000-0000-0000-0000-000000000001',
    'date', current_date::text,
    'entries', jsonb_build_array(
      jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000002','mood','normal','publish',false)
    )
  )
);

select ok(
  (select d.published_at = c.published_at
   from daily_reports d, c2_published_at c
   where d.child_id = 'c4100000-0000-0000-0000-000000000002' and d.date = current_date),
  'yayın tek yönlü: sonraki publish=false published_at''ı DEĞİŞTİRMEZ (dolu kalır)');

-- ════════════════════════════════════════════════════════════════════
-- Guard: sınıf-görünürlük + çocuk-sınıf-org tutarlılık
-- ════════════════════════════════════════════════════════════════════

-- Owner A + org B sınıfı → yetkisiz (cross-tenant, RLS görünmezliği).
select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101012',
        'class_id','c1100000-0000-0000-0000-000000000003',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c41000b0-0000-0000-0000-000000000001','mood','happy','publish',false)
        )
      )
    )$$,
  'P0001','yetkisiz','owner A, org B11''in sınıf id''siyle çağıramaz (cross-tenant)');

-- Owner A + org B çocuğu (kendi geçerli sınıfıyla) → gecersiz_girdi.
select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c41000b0-0000-0000-0000-000000000001','mood','happy','publish',false)
        )
      )
    )$$,
  'P0001','gecersiz_girdi','owner A, kendi sınıfı + org B11''in çocuk id''si → gecersiz_girdi');

-- S1 + S2'deki çocuk → gecersiz_girdi.
select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000004','mood','happy','publish',false)
        )
      )
    )$$,
  'P0001','gecersiz_girdi','owner A, S1 + S2''deki çocuk → sınıf-çocuk tutarsız → gecersiz_girdi');

-- Soft-deleted C3 → gecersiz_girdi.
select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000003','mood','happy','publish',false)
        )
      )
    )$$,
  'P0001','gecersiz_girdi','soft-deleted C3 → gecersiz_girdi');

-- ════════════════════════════════════════════════════════════════════
-- Suspended üye → yazma engellenir.
--
-- Suspended üye E RPC guard'ında 'yetkisiz' alır (current_role NULL →
-- coalesce('') → kapı dışı). Y5-4b: parent F'nin eşi çıktı (rol dışı üyelik
-- yalnız duman dosyasında).
-- ════════════════════════════════════════════════════════════════════
select set_config('request.jwt.claims','{"sub":"eeeeee11-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001','mood','happy','publish',false)
        )
      )
    )$$,
  'P0001','yetkisiz','askıya alınmış üye → yetkisiz');

select set_config('request.jwt.claims','{"sub":"aaaaaa11-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ════════════════════════════════════════════════════════════════════
-- Alan doğrulamaları
-- ════════════════════════════════════════════════════════════════════

select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001','mood','mutlu')
        )
      )
    )$$,
  'P0001','gecersiz_girdi','mood=''mutlu'' (fonksiyonda) → gecersiz_girdi');

select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001','meals',jsonb_build_object('breakfast','cok'))
        )
      )
    )$$,
  'P0001','gecersiz_girdi','meals={"breakfast":"cok"} → gecersiz_girdi');

select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001','meals',jsonb_build_object('kahvalti','all'))
        )
      )
    )$$,
  'P0001','gecersiz_girdi','meals={"kahvalti":"all"} (bilinmeyen anahtar) → gecersiz_girdi');

select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001','toilet',jsonb_build_object('count',-1))
        )
      )
    )$$,
  'P0001','gecersiz_girdi','toilet={"count":-1} → gecersiz_girdi');

-- Hakemlik bulgusu (Critical, canlı deneyle kanıtlı — bkz. rapor EK):
-- int cast'i taşan büyük sayıda ham 22003 numeric_value_out_of_range
-- sızmamalı; sarmalı blok bunu da yakalayıp gecersiz_girdi vermeli.
select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001','toilet',jsonb_build_object('count',99999999999999))
        )
      )
    )$$,
  'P0001','gecersiz_girdi','toilet={"count":99999999999999} (int taşması) → gecersiz_girdi (ham 22003 sızmaz)');

select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001','nap_start','öğlen')
        )
      )
    )$$,
  'P0001','gecersiz_girdi','bozuk nap_start=''öğlen'' → gecersiz_girdi');

select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001','activities',repeat('a',2001))
        )
      )
    )$$,
  'P0001','gecersiz_girdi','activities 2001 karakter → gecersiz_girdi');

-- ════════════════════════════════════════════════════════════════════
-- photo_urls
-- ════════════════════════════════════════════════════════════════════

select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001',
            'photo_urls', jsonb_build_array('a.png','b.png','c.png','d.png'))
        )
      )
    )$$,
  'P0001','gecersiz_girdi','photo_urls 4 eleman → gecersiz_girdi');

select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001',
            'photo_urls', jsonb_build_array('11101010-1010-1010-1010-101010101012/c41000b0-0000-0000-0000-000000000001/a.png'))
        )
      )
    )$$,
  'P0001','gecersiz_girdi','photo_urls yanlış önek (org B/çocuk B) → gecersiz_girdi');

select lives_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001',
            'photo_urls', jsonb_build_array(
              '11101010-1010-1010-1010-101010101011/c4100000-0000-0000-0000-000000000001/a.png',
              '11101010-1010-1010-1010-101010101011/c4100000-0000-0000-0000-000000000001/b.png'
            ))
        )
      )
    )$$,
  'photo_urls doğru önekli 2 yol → lives_ok');

select ok(
  (select photo_urls = array[
     '11101010-1010-1010-1010-101010101011/c4100000-0000-0000-0000-000000000001/a.png',
     '11101010-1010-1010-1010-101010101011/c4100000-0000-0000-0000-000000000001/b.png'
   ]::text[]
   from daily_reports
   where child_id = 'c4100000-0000-0000-0000-000000000001' and date = current_date),
  'photo_urls satırda saklandı (2 doğru yol)');

-- ════════════════════════════════════════════════════════════════════
-- Mükerrer child_id / boş entries / tarih toleransı
-- ════════════════════════════════════════════════════════════════════

select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001','mood','happy'),
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001','mood','sad')
        )
      )
    )$$,
  'P0001','gecersiz_girdi','mükerrer child_id (aynı çağrıda 2 kez) → gecersiz_girdi');

select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array()
      )
    )$$,
  'P0001','gecersiz_girdi','boş entries → gecersiz_girdi');

select throws_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', (current_date + 2)::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001','mood','happy')
        )
      )
    )$$,
  'P0001','gecersiz_girdi','date = current_date + 2 → gecersiz_girdi');

select lives_ok(
  $$select public.save_daily_reports(
      jsonb_build_object(
        'organization_id','11101010-1010-1010-1010-101010101011',
        'class_id','c1100000-0000-0000-0000-000000000001',
        'date', (current_date + 1)::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4100000-0000-0000-0000-000000000001','mood','happy')
        )
      )
    )$$,
  'date = current_date + 1 → tolere edilir (lives_ok)');

-- Y5-4b: "taslak rapor → parent SELECT 0 satır" iddiası ve yalnız onun için kurulan
-- yayın adımı çıktı (rol dışı üyelik yalnız duman dosyasında).

-- ════════════════════════════════════════════════════════════════════
-- Storage: report-photos INSERT/SELECT izolasyonu (09 kalıbı)
-- ════════════════════════════════════════════════════════════════════
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('report-photos', '11101010-1010-1010-1010-101010101011/c4100000-0000-0000-0000-000000000001/foto.png')$$,
  'storage: org A11''in owner''ı KENDİ org''unun yoluna INSERT edebilir');

select set_config('request.jwt.claims','{"sub":"bbbbbb11-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('report-photos', '11101010-1010-1010-1010-101010101011/c4100000-0000-0000-0000-000000000001/foto2.png')$$,
  '42501', 'new row violates row-level security policy for table "objects"',
  'storage: org B11''in owner''ı org A11 yoluna INSERT EDEMEZ');

-- Y5-4b: parent F'nin INSERT negatifi ve teacher T1'in beş depolama iddiası (G80 T1
-- yabancı okul segmenti dahil) yalnız onlara kurulan yolla birlikte çıktı.
select set_config('request.jwt.claims','{"sub":"bbbbbb11-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from storage.objects
    where bucket_id='report-photos' and name='11101010-1010-1010-1010-101010101011/c4100000-0000-0000-0000-000000000001/foto.png'$$,
  array[0], 'storage: org B11 üyesi C1''in foto yolunu SELECT EDEMEZ');
-- Y5-2: "parent KENDİ çocuğunun (C1) foto yolunu SELECT EDEBİLİR (G26 #13)" iddiası
-- report_photos_select'in veli dalıyla birlikte kalktı.

-- ── G26 #13: owner A / owner B kendi org'larının çocuk yoluna yazar ──
-- Y5-4b: parent F'nin iki SELECT negatifi çıktı (rol dışı üyelik yalnız duman dosyasında).
select set_config('request.jwt.claims','{"sub":"aaaaaa11-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('report-photos', '11101010-1010-1010-1010-101010101011/c4100000-0000-0000-0000-000000000002/foto_c2.png')$$,
  'fikstür: owner A, C2 yoluna foto ekleyebilir');

select set_config('request.jwt.claims','{"sub":"bbbbbb11-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values
    ('report-photos', '11101010-1010-1010-1010-101010101012/c41000b0-0000-0000-0000-000000000001/foto_b.png')$$,
  'fikstür: owner B, KENDİ org''unun çocuğu yoluna foto ekleyebilir');

reset role;

-- anon: EXECUTE yok.
set local role anon;
select function_privs_are('public','save_daily_reports', array['jsonb'], 'anon', array[]::text[],
  'anon rolüne save_daily_reports için EXECUTE yok');

select * from finish();
rollback;

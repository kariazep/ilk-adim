begin;
create extension if not exists pgtap with schema extensions;
select plan(22); -- Y5-3: 25→25 — "teacher T1 kendi sınıfı S1'e yazabilir" iddiası "YAZAMAZ"a çevrildi (role_can 'attendance.take' öğretmeni geçirmez) · Y5-4b: 25→22 — teacher T1'in iki ve parent F'nin bir iddiası, T1 / T2 / F hesaplarının fikstürüyle çıktı (rol dışı üyelik yalnız duman dosyasında)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- Org A10: owner A (aaaaaa10), suspended üye E (eeeeee10, admin, askıya alınmış).
--   Y5-4b: teacher T1 (cccccc10), teacher T2 (dddddd10) ve parent F (ffffff10)
--   fikstürü çıktı (rol dışı üyelik yalnız duman dosyasında).
-- Org B10: owner B (bbbbbb10) — Org A10'la HİÇBİR ilişkisi yok (cross-tenant).
-- S1 (Org A10): 2 aktif çocuk C1-C2 + 1 soft-deleted C3.
-- S2 (Org A10): 1 aktif çocuk C4 (sınıf-çocuk tutarsızlığı testi için).
-- SB (Org B10): 1 aktif çocuk C_B (cross-tenant çocuk testi için).
-- C1'e 2 veli: G1 can_pickup=true, G2 can_pickup=false.
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa10-0000-0000-0000-000000000001','authenticated','authenticated','owner-a10@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb10-0000-0000-0000-000000000001','authenticated','authenticated','owner-b10@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeeeee10-0000-0000-0000-000000000001','authenticated','authenticated','suspended-10@test.local', now());

insert into organizations (id, name, slug) values
  ('10101010-1010-1010-1010-101010101011','Okul A10','okul-a10-test'),
  ('10101010-1010-1010-1010-101010101012','Okul B10','okul-b10-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('10101010-1010-1010-1010-101010101011','aaaaaa10-0000-0000-0000-000000000001','owner','active'),
  ('10101010-1010-1010-1010-101010101011','eeeeee10-0000-0000-0000-000000000001','admin','suspended'),
  ('10101010-1010-1010-1010-101010101012','bbbbbb10-0000-0000-0000-000000000001','owner','active');

insert into classes (id, organization_id, name, academic_year) values
  ('c1000000-0000-0000-0000-000000000001','10101010-1010-1010-1010-101010101011','S1','2026-2027'),
  ('c1000000-0000-0000-0000-000000000002','10101010-1010-1010-1010-101010101011','S2','2026-2027'),
  ('c1000000-0000-0000-0000-000000000003','10101010-1010-1010-1010-101010101012','SB','2026-2027');

insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status) values
  ('c4000000-0000-0000-0000-000000000001','10101010-1010-1010-1010-101010101011','c1000000-0000-0000-0000-000000000001','Cocuk','Bir','2022-01-01','active'),
  ('c4000000-0000-0000-0000-000000000002','10101010-1010-1010-1010-101010101011','c1000000-0000-0000-0000-000000000001','Cocuk','Iki','2022-02-01','active'),
  ('c4000000-0000-0000-0000-000000000003','10101010-1010-1010-1010-101010101011','c1000000-0000-0000-0000-000000000001','Cocuk','Silinmis','2022-03-01','active'),
  ('c4000000-0000-0000-0000-000000000004','10101010-1010-1010-1010-101010101011','c1000000-0000-0000-0000-000000000002','Cocuk','S2deki','2022-04-01','active');

update children set deleted_at = now() where id = 'c4000000-0000-0000-0000-000000000003';

insert into children (id, organization_id, class_id, first_name, last_name, birth_date, status) values
  ('c40000b0-0000-0000-0000-000000000001','10101010-1010-1010-1010-101010101012','c1000000-0000-0000-0000-000000000003','Cocuk','OrgB','2022-01-01','active');

insert into guardians (id, organization_id, full_name, phone) values
  ('91000000-0000-0000-0000-000000000001','10101010-1010-1010-1010-101010101011','Veli Bir','0555 000 00 01'),
  ('91000000-0000-0000-0000-000000000002','10101010-1010-1010-1010-101010101011','Veli Iki','0555 000 00 02');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, can_pickup) values
  ('10101010-1010-1010-1010-101010101011','c4000000-0000-0000-0000-000000000001','91000000-0000-0000-0000-000000000001','anne',true,true),
  ('10101010-1010-1010-1010-101010101011','c4000000-0000-0000-0000-000000000001','91000000-0000-0000-0000-000000000002','baba',false,false);

-- ── Yapı ────────────────────────────────────────────────────────────
select has_function('public','save_attendance', array['jsonb'], 'save_attendance fonksiyonu var');

-- ── CHECK kısıtı: doğrudan INSERT'te geçersiz status reddedilir ─────
-- Not (A1/A2 kalıcı dersi — bkz. 02_domain_core.sql): pgTAP'ın
-- text,text,text overload'u octet_length($2)=5 olduğunda 3. argümanı description
-- değil BEKLENEN HATA METNİ sayıyor; bu yüzden 4 argümanlı form kullanılıyor.
select throws_ok(
  $$insert into attendance (organization_id, child_id, class_id, date, status, recorded_by)
    values ('10101010-1010-1010-1010-101010101011','c4000000-0000-0000-0000-000000000001',
            'c1000000-0000-0000-0000-000000000001', current_date, 'gecersiz_durum',
            'aaaaaa10-0000-0000-0000-000000000001')$$,
  '23514', 'new row for relation "attendance" violates check constraint "attendance_status_check"',
  'CHECK kısıtı: doğrudan INSERT''te geçersiz status reddedilir');

-- ════════════════════════════════════════════════════════════════════
-- KABUL ÖLÇÜTÜ: owner A, 2 entry (C1 present + C2 absent) → 2 satır
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa10-0000-0000-0000-000000000001","role":"authenticated"}', true);

create temporary table res1 as
select public.save_attendance(
  jsonb_build_object(
    'organization_id','10101010-1010-1010-1010-101010101011',
    'class_id','c1000000-0000-0000-0000-000000000001',
    'date', current_date::text,
    'entries', jsonb_build_array(
      jsonb_build_object('child_id','c4000000-0000-0000-0000-000000000001','status','present'),
      jsonb_build_object('child_id','c4000000-0000-0000-0000-000000000002','status','absent')
    )
  )
) as n;

select results_eq(
  $$select n from res1$$, array[2],
  'owner A: 2 entry (C1 present + C2 absent) → dönüş 2');
select results_eq(
  $$select count(*)::int from attendance
    where child_id in ('c4000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000002')
      and date = current_date and recorded_by = 'aaaaaa10-0000-0000-0000-000000000001'$$,
  array[2], 'owner A: yazılan 2 satırın recorded_by''si owner uuid''si');

-- ── Aynı çocuk/tarih ikinci çağrı (upsert): status late, check_in_at dolu ──
create temporary table res2 as
select public.save_attendance(
  jsonb_build_object(
    'organization_id','10101010-1010-1010-1010-101010101011',
    'class_id','c1000000-0000-0000-0000-000000000001',
    'date', current_date::text,
    'entries', jsonb_build_array(
      jsonb_build_object('child_id','c4000000-0000-0000-0000-000000000001','status','late','check_in_at', now()::text)
    )
  )
) as n;

select results_eq(
  $$select count(*)::int from attendance
    where child_id = 'c4000000-0000-0000-0000-000000000001' and date = current_date$$,
  array[1], 'upsert: C1/bugün için toplam satır 1 kalır (ikinci kez yazılmadı)');
select results_eq(
  $$select status from attendance
    where child_id = 'c4000000-0000-0000-0000-000000000001' and date = current_date$$,
  array['late'::text], 'upsert: status ''late'' olarak güncellendi');

-- ════════════════════════════════════════════════════════════════════
-- Owner A: cross-tenant + tutarsızlık senaryoları
-- ════════════════════════════════════════════════════════════════════
select set_config('request.jwt.claims','{"sub":"aaaaaa10-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- Org B10'un sınıf id'siyle çağrı → RLS altında satır görünmez → yetkisiz.
select throws_ok(
  $$select public.save_attendance(
      jsonb_build_object(
        'organization_id','10101010-1010-1010-1010-101010101012',
        'class_id','c1000000-0000-0000-0000-000000000003',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c40000b0-0000-0000-0000-000000000001','status','present')
        )
      )
    )$$,
  'P0001','yetkisiz','owner A, org B10''nun sınıf id''siyle çağıramaz (cross-tenant, RLS görünmezliği)');

-- Kendi sınıfı (S1) + org B10'un çocuk id'si → gecersiz_girdi.
select throws_ok(
  $$select public.save_attendance(
      jsonb_build_object(
        'organization_id','10101010-1010-1010-1010-101010101011',
        'class_id','c1000000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c40000b0-0000-0000-0000-000000000001','status','present')
        )
      )
    )$$,
  'P0001','gecersiz_girdi','owner A, kendi sınıfı + org B10''nun çocuk id''si → gecersiz_girdi');

-- S1 + (S2'deki çocuk C4) → sınıf-çocuk tutarsız → gecersiz_girdi.
select throws_ok(
  $$select public.save_attendance(
      jsonb_build_object(
        'organization_id','10101010-1010-1010-1010-101010101011',
        'class_id','c1000000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4000000-0000-0000-0000-000000000004','status','present')
        )
      )
    )$$,
  'P0001','gecersiz_girdi','owner A, S1 + S2''deki çocuk → sınıf-çocuk tutarsız → gecersiz_girdi');

-- Soft-deleted C3 → gecersiz_girdi.
select throws_ok(
  $$select public.save_attendance(
      jsonb_build_object(
        'organization_id','10101010-1010-1010-1010-101010101011',
        'class_id','c1000000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4000000-0000-0000-0000-000000000003','status','present')
        )
      )
    )$$,
  'P0001','gecersiz_girdi','soft-deleted C3 → gecersiz_girdi');

-- Geçersiz status 'geldi' → gecersiz_girdi.
select throws_ok(
  $$select public.save_attendance(
      jsonb_build_object(
        'organization_id','10101010-1010-1010-1010-101010101011',
        'class_id','c1000000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4000000-0000-0000-0000-000000000001','status','geldi')
        )
      )
    )$$,
  'P0001','gecersiz_girdi','status ''geldi'' → gecersiz_girdi');

-- Boş entries → gecersiz_girdi.
select throws_ok(
  $$select public.save_attendance(
      jsonb_build_object(
        'organization_id','10101010-1010-1010-1010-101010101011',
        'class_id','c1000000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array()
      )
    )$$,
  'P0001','gecersiz_girdi','boş entries → gecersiz_girdi');

-- ════════════════════════════════════════════════════════════════════
-- Hakemlik regresyonu (bkz. Görev 2 EK raporu): bozuk biçimli uuid/tarih ve
-- mükerrer child_id ham Postgres hatası (22P02/22007) olarak SIZMAMALI —
-- iş kuralı sözleşmesi gereği daima gecersiz_girdi (P0001) fırlatılmalı.
-- ════════════════════════════════════════════════════════════════════

-- Bozuk biçimli organization_id (declare-blok cast'i) → gecersiz_girdi.
select throws_ok(
  $$select public.save_attendance(
      jsonb_build_object(
        'organization_id','not-a-uuid',
        'class_id','c1000000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4000000-0000-0000-0000-000000000001','status','present')
        )
      )
    )$$,
  'P0001','gecersiz_girdi','bozuk biçimli organization_id → gecersiz_girdi (ham 22P02 sızmaz)');

-- Bozuk biçimli child_id — sınıf kontrolü BAŞARIYLA geçtikten SONRAKİ yol
-- (döngü içi cast'i de sınanıyor) → gecersiz_girdi.
select throws_ok(
  $$select public.save_attendance(
      jsonb_build_object(
        'organization_id','10101010-1010-1010-1010-101010101011',
        'class_id','c1000000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','not-a-uuid','status','present')
        )
      )
    )$$,
  'P0001','gecersiz_girdi','bozuk biçimli child_id (sınıf kontrolü sonrası yol) → gecersiz_girdi (ham 22P02 sızmaz)');

-- Aynı child_id tek çağrıda tekrar ederse → gecersiz_girdi (iyi biçimli bir
-- yoklama listesinde çocuk tekildir; aksi halde dönüş değeri "yazılan satır
-- sayısı" sözleşmesini bozardı — upsert aynı satırı 2. kez "yazar" gibi sayardı).
select throws_ok(
  $$select public.save_attendance(
      jsonb_build_object(
        'organization_id','10101010-1010-1010-1010-101010101011',
        'class_id','c1000000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4000000-0000-0000-0000-000000000001','status','present'),
          jsonb_build_object('child_id','c4000000-0000-0000-0000-000000000001','status','absent')
        )
      )
    )$$,
  'P0001','gecersiz_girdi','mükerrer child_id (aynı çağrıda 2 kez) → gecersiz_girdi');

-- ════════════════════════════════════════════════════════════════════
-- Tarih toleransı: +2 gün reddedilir, +1 gün tolere edilir.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.save_attendance(
      jsonb_build_object(
        'organization_id','10101010-1010-1010-1010-101010101011',
        'class_id','c1000000-0000-0000-0000-000000000001',
        'date', (current_date + 2)::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4000000-0000-0000-0000-000000000001','status','present')
        )
      )
    )$$,
  'P0001','gecersiz_girdi','date = current_date + 2 → gecersiz_girdi');

select lives_ok(
  $$select public.save_attendance(
      jsonb_build_object(
        'organization_id','10101010-1010-1010-1010-101010101011',
        'class_id','c1000000-0000-0000-0000-000000000001',
        'date', (current_date + 1)::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4000000-0000-0000-0000-000000000001','status','present')
        )
      )
    )$$,
  'date = current_date + 1 → tolere edilir (lives_ok)');

-- ════════════════════════════════════════════════════════════════════
-- picked_up_by: can_pickup=false reddedilir, can_pickup=true kabul edilir.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$select public.save_attendance(
      jsonb_build_object(
        'organization_id','10101010-1010-1010-1010-101010101011',
        'class_id','c1000000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4000000-0000-0000-0000-000000000001','status','present',
                              'picked_up_by','91000000-0000-0000-0000-000000000002')
        )
      )
    )$$,
  'P0001','gecersiz_girdi','picked_up_by = G2 (can_pickup=false) → gecersiz_girdi');

select lives_ok(
  $$select public.save_attendance(
      jsonb_build_object(
        'organization_id','10101010-1010-1010-1010-101010101011',
        'class_id','c1000000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4000000-0000-0000-0000-000000000001','status','present',
                              'picked_up_by','91000000-0000-0000-0000-000000000001')
        )
      )
    )$$,
  'picked_up_by = G1 (can_pickup=true) → lives_ok');

select results_eq(
  $$select picked_up_by::text from attendance
    where child_id = 'c4000000-0000-0000-0000-000000000001' and date = current_date$$,
  array['91000000-0000-0000-0000-000000000001'::text],
  'satırda picked_up_by = G1 olarak yazıldı');

-- ════════════════════════════════════════════════════════════════════
-- Suspended üye → yazma engellenir.
--
-- Suspended üye E RPC guard'ında 'yetkisiz' alır (current_role NULL →
-- coalesce('') → kapı dışı). Y5-4b: parent F'nin eşi çıktı (rol dışı üyelik
-- yalnız duman dosyasında).
-- ════════════════════════════════════════════════════════════════════
select set_config('request.jwt.claims','{"sub":"eeeeee10-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_attendance(
      jsonb_build_object(
        'organization_id','10101010-1010-1010-1010-101010101011',
        'class_id','c1000000-0000-0000-0000-000000000001',
        'date', current_date::text,
        'entries', jsonb_build_array(
          jsonb_build_object('child_id','c4000000-0000-0000-0000-000000000001','status','present')
        )
      )
    )$$,
  'P0001','yetkisiz','askıya alınmış üye → yetkisiz');

-- ════════════════════════════════════════════════════════════════════
-- anon: EXECUTE yok.
-- ════════════════════════════════════════════════════════════════════
set local role anon;
select function_privs_are('public','save_attendance', array['jsonb'], 'anon', array[]::text[],
  'anon rolüne save_attendance için EXECUTE yok');

select * from finish();
rollback;

begin;
create extension if not exists pgtap with schema extensions;
select plan(10); -- Y3-1: 4→10 — G92 küresel search_path bekçisi (A1) ve beş adlı eşi (A2, A3, A5, A6, A7) dosya sonuna taşındı

-- G27 ORTA turu — Faz 1: search_path bekçisi (bulgu #10 + K3 kullanıcı
-- kararı, docs/audit/09-guvenlik-denetimi.md §1 bulgu #10). Emsal:
-- 64_uyari_rpc.sql ("proconfig search_path=public iceriyor" iddiaları: proconfig::text like '%search_path=public%'
-- kalıbı AYNEN). Amaç geçmişi kanıtlamak değil, bu iki fonksiyonun
-- search_path'inin gelecekte (yeni bir create or replace ile) yeniden
-- sabitsiz kalmasını YAKALAMAKTIR.
--
-- Y3-1 (2026-11-12): bu dosya artık G92 küresel search_path bekçisini de taşır.
-- G92 kararı (teknik-mimari §19, 2026-09-23): postgres sahipli her public
-- fonksiyonun search_path'i pinli olmalı — küresel bekçi (A1) ve beş adlı eşi
-- (A2, A3, A5, A6, A7), ürün sahibi paneline ait, Y3-1'de silinen 134_g92_g91_devirleri.sql
-- dosyasının A grubuydu; o dosya silinince iddialar burada kaldı
-- (iddia metinleri aynen). O gruptaki dördüncü iddia düşen bir panel
-- işlevine aitti ve taşınmadı.

-- ── set_updated_at() ────────────────────────────────────────────────
select ok(
  (select proconfig from pg_proc where proname = 'set_updated_at' and pronamespace = 'public'::regnamespace) is not null,
  'set_updated_at: proconfig NULL degil (sigorta)'); -- 1
select ok(
  (select proconfig::text like '%search_path=public%' from pg_proc where proname = 'set_updated_at' and pronamespace = 'public'::regnamespace),
  'set_updated_at: proconfig search_path=public iceriyor'); -- 2

-- ── lottery_shuffle(uuid[], bytea) ─────────────────────────────────
-- K3 kararı: rapor §6 "kura bütünlüğü açısından riskli" iddiasını
-- ÇÜRÜTMÜŞTÜ (SECURITY DEFINER değil, anon/authenticated yetkisiz) — bu
-- bekçi o çürütmeyi YENİDEN AÇMAZ, yalnız advisor'ın istediği davranışsız
-- sertleştirmeyi (search_path sabitliği) doğrular.
select ok(
  (select proconfig from pg_proc where proname = 'lottery_shuffle' and pronamespace = 'public'::regnamespace) is not null,
  'lottery_shuffle: proconfig NULL degil (sigorta)'); -- 3
-- Düzeltme turu 1 — desen `, extensions` dahil SIKILAŞTIRILDI: gevşek
-- '%search_path=public%' deseni `extensions` düşürülse bile yeşil kalırdı
-- (bu tam olarak digest() çağrısını kıran regresyonu YAKALAYAMAZDI).
select ok(
  (select proconfig::text like '%search_path=public, extensions%' from pg_proc where proname = 'lottery_shuffle' and pronamespace = 'public'::regnamespace),
  'lottery_shuffle: proconfig search_path=public, extensions iceriyor (pgcrypto digest icin sart)'); -- 4

-- ── Y3-1 — G92 küresel search_path bekçisi (134_g92_g91_devirleri.sql A grubundan taşındı) ──

-- A1: public semasinda, postgres sahipli, uzanti-disi (pg_depend deptype
--     'e' HARIC — test db sirasinda pgtap vb. public'e dusebilir), proconfig
--     icinde search_path= OLMAYAN fonksiyon sayisi = 0.
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and pg_get_userbyid(p.proowner) = 'postgres'
      and not exists (
        select 1 from pg_depend d
         where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e'
      )
      and not exists (
        select 1 from unnest(coalesce(p.proconfig, '{}'::text[])) c where c like 'search_path=%'
      )),
  0::bigint,
  'A1: public/postgres sahipli, uzanti-disi, search_path siz fonksiyon YOK');                            -- 5

select ok((select proconfig::text like '%search_path=public%'
             from pg_proc where oid = 'public.aktif_egitim_yili()'::regprocedure),
  'A2: aktif_egitim_yili search_path=public');                                                           -- 6
select ok((select proconfig::text like '%search_path=public%'
             from pg_proc where oid = 'public.role_can(text, text)'::regprocedure),
  'A3: role_can search_path=public');                                                                    -- 7
select ok((select proconfig::text like '%search_path=public%'
             from pg_proc where oid = 'public.egitim_yili(date)'::regprocedure),
  'A5: egitim_yili search_path=public');                                                                 -- 8
select ok((select proconfig::text like '%search_path=public%'
             from pg_proc where oid = 'public.kura_komisyon_uyeleri_gecerli(text[])'::regprocedure),
  'A6: kura_komisyon_uyeleri_gecerli search_path=public');                                               -- 9
select ok((select proconfig::text like '%search_path=public%'
             from pg_proc where oid = 'public.audit_log_degistirilemez()'::regprocedure),
  'A7: audit_log_degistirilemez search_path=public');                                                    -- 10

select * from finish();
rollback;

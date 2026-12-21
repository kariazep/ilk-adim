-- Aşama 12 Görev 5 — public.lottery_shuffle() deterministik karıştırma.
-- Kaynak: 20260803120000_kura_shuffle.sql, teknik-mimari.md §7.2b, Aşama 12
-- Görev 5 brief'i (kontrolör netleştirmeleri #1-7).
--
-- 3 SABİT VEKTÖR (V1/V2/V3) apps/web/tests/shared/lottery-shuffle.test.ts'teki
-- AYNI literal dizilerle assert edilir — iki implementasyon (SQL plpgsql +
-- TS WebCrypto) BAĞIMSIZ üretilip psql'den ve vitest'ten alınan GERÇEK
-- çıktılarla çapraz doğrulandı (task-5-report.md'de komut çıktıları).
--   V1: 5 uuid + seed=0x00..1f (32 bayt, 0..31 baytları) → 5. eleman öne geçer
--   V2: 12 uuid + seed=0xab×32 (32 bayt, tek tekrar eden bayt)
--   V3: 1 uuid + herhangi seed (0xff×32) → kimlik dönüşü (n<2 erken çıkış)
--
-- Not (throws_ok 4-argümanlı form — A1/A2 kalıcı ders): '42501' 5 karakter
-- olduğundan HER throws_ok çağrısı 4 argümanlı.

begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

-- ── Yapı ─────────────────────────────────────────────────────────────
select has_function('public','lottery_shuffle', array['uuid[]','bytea'],
  'lottery_shuffle fonksiyonu var (uuid[], bytea)');                                                            -- 1

-- ════════════════════════════════════════════════════════════════════
-- V1: 5 eleman, seed = baytlar 0x00,0x01,...,0x1f (0..31) — sabit vektör
-- ════════════════════════════════════════════════════════════════════
select is(
  public.lottery_shuffle(
    array['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',
          '00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000004',
          '00000000-0000-4000-8000-000000000005']::uuid[],
    '\x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea
  ),
  array['00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000001',
        '00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000004',
        '00000000-0000-4000-8000-000000000003']::uuid[],
  'V1: 5 eleman + seed=0x00..1f → sabit vektör sırası'
);                                                                                                                -- 2

-- ════════════════════════════════════════════════════════════════════
-- V2: 12 eleman, seed = 0xab tekrarı × 32 bayt — sabit vektör
-- ════════════════════════════════════════════════════════════════════
select is(
  public.lottery_shuffle(
    array['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',
          '00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000004',
          '00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000006',
          '00000000-0000-4000-8000-000000000007','00000000-0000-4000-8000-000000000008',
          '00000000-0000-4000-8000-000000000009','00000000-0000-4000-8000-000000000010',
          '00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000012']::uuid[],
    ('\x' || repeat('ab', 32))::bytea
  ),
  array['00000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000007',
        '00000000-0000-4000-8000-000000000008','00000000-0000-4000-8000-000000000002',
        '00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000009',
        '00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000010',
        '00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000012',
        '00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000005']::uuid[],
  'V2: 12 eleman + seed=0xab×32 → sabit vektör sırası'
);                                                                                                                -- 3

-- ════════════════════════════════════════════════════════════════════
-- V3: tek eleman → herhangi seed'de kimlik dönüşü (n<2 erken çıkış, HİÇ
-- hash üretilmez)
-- ════════════════════════════════════════════════════════════════════
select is(
  public.lottery_shuffle(
    array['00000000-0000-4000-8000-000000000001']::uuid[],
    ('\x' || repeat('ff', 32))::bytea
  ),
  array['00000000-0000-4000-8000-000000000001']::uuid[],
  'V3: tek eleman → kimlik dönüşü (seed önemsiz)'
);                                                                                                                -- 4

-- ── Boş dizi → olduğu gibi (kopyalanarak) döner ────────────────────────
select is(
  public.lottery_shuffle(array[]::uuid[], ('\x' || repeat('11', 32))::bytea),
  array[]::uuid[],
  'boş dizi girdisi olduğu gibi döner'
);                                                                                                                -- 5

-- ════════════════════════════════════════════════════════════════════
-- Determinizm: AYNI girdi (dizi + seed) İKİ AYRI çağrıda BİT-BİT AYNI
-- sonucu verir (IMMUTABLE saflık vaadinin doğrudan kanıtı — V1 girdisiyle)
-- ════════════════════════════════════════════════════════════════════
select is(
  public.lottery_shuffle(
    array['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',
          '00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000004',
          '00000000-0000-4000-8000-000000000005']::uuid[],
    '\x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea
  ),
  public.lottery_shuffle(
    array['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',
          '00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000004',
          '00000000-0000-4000-8000-000000000005']::uuid[],
    '\x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea
  ),
  'aynı girdi + aynı seed → iki ayrı çağrı bit-bit aynı sonucu verir (determinizm)'
);                                                                                                                -- 6

-- ════════════════════════════════════════════════════════════════════
-- Erişim: authenticated/anon/service_role DOĞRUDAN çağıramaz (yalnız
-- DEFINER RPC'ler içinden çağrılır — kalıbın eski örneği effective_feature ve onu
-- sınayan 19_effective_features.sql Y2-2'de kalktı; erişim kalıbı aynı kalır)
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select throws_ok(
  $$select public.lottery_shuffle(array['00000000-0000-4000-8000-000000000001']::uuid[], '\x00'::bytea)$$,
  '42501','permission denied for function lottery_shuffle',
  'authenticated rolüyle lottery_shuffle() DOĞRUDAN çağrılamaz (revoke sonrası)');                               -- 7
reset role;

set local role anon;
select throws_ok(
  $$select public.lottery_shuffle(array['00000000-0000-4000-8000-000000000001']::uuid[], '\x00'::bytea)$$,
  '42501','permission denied for function lottery_shuffle',
  'anon rolüyle lottery_shuffle() DOĞRUDAN çağrılamaz');                                                        -- 8
reset role;

set local role service_role;
select throws_ok(
  $$select public.lottery_shuffle(array['00000000-0000-4000-8000-000000000001']::uuid[], '\x00'::bytea)$$,
  '42501','permission denied for function lottery_shuffle',
  'service_role''e bile DOĞRUDAN EXECUTE grant''i YOK (yalnız RPC iç çağrısı çalışır)');                        -- 9
reset role;

select function_privs_are('public','lottery_shuffle', array['uuid[]','bytea'], 'authenticated', array[]::text[],
  'authenticated rolüne lottery_shuffle için EXECUTE yok (grant düzeyinde)');                                    -- 10

select * from finish();
rollback;

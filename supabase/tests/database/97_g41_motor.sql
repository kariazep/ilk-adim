-- G41 Görev 4 (docs/superpowers/specs/2026-08-27-kura-v2-design.md §5, §5.0,
-- §5.1, §5.2 md.5, §5.4 md.5) — kural motorunun ÇEKİLİŞ yarısı pgTAP'ı.
-- Kaynak migration: 20260829120000_g41_motor.sql (yedi saf fonksiyon).
--
-- Motor TABLO OKUMAZ — bu dosya HİÇBİR DB fikstürü KURMAZ (org/kullanıcı/
-- başvuru satırı YOK); Bölüm A/B (varlık + ACL) katalog sorgularıdır, geri
-- kalan HER assert fonksiyonu DOĞRUDAN sabit jsonb literalleriyle çağırır.
--
-- V1-V6 kanonik JSON vektörleri apps/web/tests/shared/canonical-json.test.ts
-- İLE AYNEN (TEK KAYNAK O DOSYA — task-4 brief madde 5c). V6 (BMP-dışı emoji,
-- U+1F600) KONTROLÖR kararıyla ham bayt yerine `U&'\+01F600'` kaçışıyla
-- yazılır (repo encoding dersi — task-4 brief kontrolör eki (a)); 'ﬀ'
-- (U+FB00) BMP-İÇİ olduğundan ham yazılır (yalnız astral karakter kaçışlı).
--
-- Beklenen sha256 hex literalleri (V5 tam şablon canonicalJson'ı, payload_text
-- sabit vektörü, g41_tier_seed üç değer) İKİ BAĞIMSIZ hesapla üretildi: Node
-- `crypto` + doğrudan psql `digest()`/`g41_canonical_json` çağrısı — ikisi
-- BİT-BİT eşleşti (task-4-report.md komut çıktıları); literal buraya o
-- doğrulanmış değerlerle yazıldı (runtime türetme DEĞİL — iki bağımsız hesap
-- ilkesi, task talimatı). Düzeltme turu 1'in YENİ senaryo hash'leri (B2-A,
-- B2-B) AYNI şekilde önce elle öngörüldü, sonra fonksiyon çağrısıyla
-- doğrulandı (task-4-report.md düzeltme bölümü).
--
-- lottery_engine V5/V6 sabit vektörleri: her senaryoda HER bilet KENDİ
-- katmanına (`tier`) yerleştirilerek tasarlandı — bir katmanda TEK bilet
-- olduğunda `lottery_shuffle` n<2 erken çıkışıyla KİMLİK dönüşü yapar (bkz.
-- 20260803120000_kura_shuffle.sql satır 41-42), bu yüzden sonuçlar shuffle
-- RASTGELELİĞİNDEN bağımsız, ELLE hesaplanabilir/doğrulanabilir kalır — shuffle
-- davranışının kendisi zaten 16_kura_shuffle.sql'de ayrı test edilir. Motorun
-- katman/kova/kader-bağlama MANTIĞI bu dosyanın konusu, shuffle SIRASI değil.
--
-- mix_seed hex'i (0102030405060708090a0b0c0d0e0f101112131415161718191a1b
-- 1c1d1e1f) düzeltme turu 1 (B9) kontrolü: 0x01..0x1f baytları — 31 (OTUZ
-- BİR) bayttır, 32 DEĞİL (0x1f=31 ondalık, 0x01'den 0x1f'ye kadar 31 farklı
-- değer). İlk teslimin "32 bayt" ifadesi HATALIYDI (metin düzeltmesi — hash
-- literalleri DEĞİŞMEDİ, seed'in KENDİSİ aynı kaldı, yalnız yorum düzeltildi).
--
-- Düzeltme turu 1 (kontrolör incelemesi, canlı DB kanıtlı üç FAIL-OPEN +
-- yedi küçük bulgu) — B1-B10 madde bazında migration başlığında VE ilgili
-- bölüm başlıklarında gerekçeli; task-4-report.md'de tam komut+çıktı kaydı.
--
-- plan(N): dosyanın SONUNDA gerçek assert sayısına göre KESİNLEŞTİRİLDİ.

begin;
create extension if not exists pgtap with schema extensions;
select plan(108);

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM A — Yapı: yedi yeni fonksiyon var mı (katalog sorgusu, fikstürsüz).
-- ════════════════════════════════════════════════════════════════════

select has_function('public','g41_months', array['date','date'],
  'g41_months(date,date) fonksiyonu var');                                                                       -- 1
select has_function('public','g41_json_string_encode', array['text'],
  'g41_json_string_encode(text) fonksiyonu var');                                                                -- 2
select has_function('public','g41_canonical_json', array['jsonb'],
  'g41_canonical_json(jsonb) fonksiyonu var');                                                                   -- 3
select has_function('public','g41_tier_seed', array['bytea','text','int'],
  'g41_tier_seed(bytea,text,int) fonksiyonu var');                                                               -- 4
select has_function('public','g41_payload_text', array['jsonb'],
  'g41_payload_text(jsonb) fonksiyonu var');                                                                     -- 5
select has_function('public','g41_result_text', array['jsonb'],
  'g41_result_text(jsonb) fonksiyonu var');                                                                      -- 6
select has_function('public','lottery_engine', array['jsonb','jsonb','bytea'],
  'lottery_engine(jsonb,jsonb,bytea) fonksiyonu var');                                                           -- 7

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM B — ACL: G40 üçlü revoke + service_role nokta atışı (düzeltme
-- turu 1, B6 — 20260828260000_g40_grant_paritesi.sql BÖLÜM B4 kalıbı
-- AYNEN; 95_g40_grant_paritesi.sql GRUP 6 bu yediyi de kapsayacak şekilde
-- genişletildi, 5→12). K4 (sahte-yeşil) pozitif ikizi bu dosyanın GERİ
-- KALANINDAKİ onlarca başarılı superuser çağrısı — yalnız postgres/
-- superuser (pgTAP burada AYNEN, `lottery_shuffle` emsali) ve gelecekteki
-- DEFINER RPC'ler (owner bypass'ıyla) çağırabilir. Ayrıca (B5) `lottery_
-- shuffle`ın uuid-değerinden-bağımsızlık assert'i (bu dosya seçildi, 16'da
-- DEĞİL — "hangisi doğalsa" kontrolör serbestliği: motorun KENDİ yer
-- tutucu uuid şemasını doğrudan kullanan bu vektörler 97'nin bağlamına
-- daha yakın).
-- ════════════════════════════════════════════════════════════════════

select function_privs_are('public','g41_months', array['date','date'],
  'authenticated', array[]::text[], 'g41_months: authenticated EXECUTE yok');                                    -- 8
select function_privs_are('public','g41_json_string_encode', array['text'],
  'authenticated', array[]::text[], 'g41_json_string_encode: authenticated EXECUTE yok');                        -- 9
select function_privs_are('public','g41_canonical_json', array['jsonb'],
  'authenticated', array[]::text[], 'g41_canonical_json: authenticated EXECUTE yok');                            -- 10
select function_privs_are('public','g41_tier_seed', array['bytea','text','int'],
  'authenticated', array[]::text[], 'g41_tier_seed: authenticated EXECUTE yok');                                 -- 11
select function_privs_are('public','g41_payload_text', array['jsonb'],
  'authenticated', array[]::text[], 'g41_payload_text: authenticated EXECUTE yok');                              -- 12
select function_privs_are('public','g41_result_text', array['jsonb'],
  'authenticated', array[]::text[], 'g41_result_text: authenticated EXECUTE yok');                               -- 13
select function_privs_are('public','lottery_engine', array['jsonb','jsonb','bytea'],
  'authenticated', array[]::text[], 'lottery_engine: authenticated EXECUTE yok');                                -- 14

-- Düzeltme turu 1 (B10) — anon için ALTI yardımcı fonksiyon (lottery_
-- engine'in kendi anon throws_ok'u zaten aşağıda var, tekrarlanmaz).
select function_privs_are('public','g41_months', array['date','date'],
  'anon', array[]::text[], 'g41_months: anon EXECUTE yok');                                                      -- 15
select function_privs_are('public','g41_json_string_encode', array['text'],
  'anon', array[]::text[], 'g41_json_string_encode: anon EXECUTE yok');                                          -- 16
select function_privs_are('public','g41_canonical_json', array['jsonb'],
  'anon', array[]::text[], 'g41_canonical_json: anon EXECUTE yok');                                              -- 17
select function_privs_are('public','g41_tier_seed', array['bytea','text','int'],
  'anon', array[]::text[], 'g41_tier_seed: anon EXECUTE yok');                                                   -- 18
select function_privs_are('public','g41_payload_text', array['jsonb'],
  'anon', array[]::text[], 'g41_payload_text: anon EXECUTE yok');                                                -- 19
select function_privs_are('public','g41_result_text', array['jsonb'],
  'anon', array[]::text[], 'g41_result_text: anon EXECUTE yok');                                                 -- 20

-- Düzeltme turu 1 (B6) — service_role nokta atışı (dar duruş): yedisi de
-- migration'da açık `revoke execute ... from service_role;` taşır.
select function_privs_are('public','g41_months', array['date','date'],
  'service_role', array[]::text[], 'g41_months: service_role EXECUTE yok (dar duruş)');                          -- 21
select function_privs_are('public','g41_json_string_encode', array['text'],
  'service_role', array[]::text[], 'g41_json_string_encode: service_role EXECUTE yok (dar duruş)');              -- 22
select function_privs_are('public','g41_canonical_json', array['jsonb'],
  'service_role', array[]::text[], 'g41_canonical_json: service_role EXECUTE yok (dar duruş)');                  -- 23
select function_privs_are('public','g41_tier_seed', array['bytea','text','int'],
  'service_role', array[]::text[], 'g41_tier_seed: service_role EXECUTE yok (dar duruş)');                       -- 24
select function_privs_are('public','g41_payload_text', array['jsonb'],
  'service_role', array[]::text[], 'g41_payload_text: service_role EXECUTE yok (dar duruş)');                    -- 25
select function_privs_are('public','g41_result_text', array['jsonb'],
  'service_role', array[]::text[], 'g41_result_text: service_role EXECUTE yok (dar duruş)');                     -- 26
select function_privs_are('public','lottery_engine', array['jsonb','jsonb','bytea'],
  'service_role', array[]::text[], 'lottery_engine: service_role EXECUTE yok (dar duruş)');                      -- 27

set local role authenticated;
select throws_ok(
  $$select public.lottery_engine('{"groups":[]}'::jsonb, '{}'::jsonb, '\x00'::bytea)$$,
  '42501','permission denied for function lottery_engine',
  'authenticated rolüyle lottery_engine DOĞRUDAN çağrılamaz (revoke sonrası)');                                  -- 28
reset role;

set local role anon;
select throws_ok(
  $$select public.lottery_engine('{"groups":[]}'::jsonb, '{}'::jsonb, '\x00'::bytea)$$,
  '42501','permission denied for function lottery_engine',
  'anon rolüyle lottery_engine DOĞRUDAN çağrılamaz');                                                            -- 29
reset role;

set local role service_role;
select throws_ok(
  $$select public.lottery_engine('{"groups":[]}'::jsonb, '{}'::jsonb, '\x00'::bytea)$$,
  '42501','permission denied for function lottery_engine',
  'service_role''e bile lottery_engine EXECUTE grant''i YOK (dar duruş, düzeltme turu 1 B6)');                   -- 30
reset role;

-- Düzeltme turu 1 (B5) — lottery_shuffle: iki TAMAMEN AYRIK uuid kümesi +
-- aynı seed → aynı KONUM permütasyonu (uuid DEĞERİNİN permütasyonu
-- ETKİLEMEDİĞİNİN doğrudan kanıtı — V1-V3'ün "sabit sonuç" kanıtından
-- FARKLI, burada İKİ FARKLI kümenin AYNI POZİSYONEL permütasyonu ürettiği
-- gösterilir). `array_position` her çıktı elemanının GİRDİ dizisindeki
-- 1-tabanlı indeksini bulur — bu indeks dizisi (permütasyon) her iki uuid
-- kümesi için de BİT-BİT AYNI olmalı.
select is(
  (select array_agg(array_position(
      array['aaaaaaaa-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-000000000002',
            'aaaaaaaa-0000-4000-8000-000000000003','aaaaaaaa-0000-4000-8000-000000000004',
            'aaaaaaaa-0000-4000-8000-000000000005']::uuid[], x) order by ord)
   from unnest(public.lottery_shuffle(
     array['aaaaaaaa-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-000000000002',
           'aaaaaaaa-0000-4000-8000-000000000003','aaaaaaaa-0000-4000-8000-000000000004',
           'aaaaaaaa-0000-4000-8000-000000000005']::uuid[],
     '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea
   )) with ordinality as t(x, ord)),
  (select array_agg(array_position(
      array['bbbbbbbb-1111-4111-8111-999999999991','bbbbbbbb-1111-4111-8111-999999999992',
            'bbbbbbbb-1111-4111-8111-999999999993','bbbbbbbb-1111-4111-8111-999999999994',
            'bbbbbbbb-1111-4111-8111-999999999995']::uuid[], x) order by ord)
   from unnest(public.lottery_shuffle(
     array['bbbbbbbb-1111-4111-8111-999999999991','bbbbbbbb-1111-4111-8111-999999999992',
           'bbbbbbbb-1111-4111-8111-999999999993','bbbbbbbb-1111-4111-8111-999999999994',
           'bbbbbbbb-1111-4111-8111-999999999995']::uuid[],
     '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea
   )) with ordinality as t(x, ord)),
  'B5: lottery_shuffle — iki TAMAMEN AYRIK uuid kümesi + aynı seed → aynı KONUM permütasyonu');                  -- 31

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM C — V4: g41_months, spec §5.1 formülü. `age()` KULLANILMADIĞI
-- (migration kaynağı) elle hesaplanmış sekiz vektörle doğrulanır: ay-sonu
-- taşması (31→30 gün), artık yıl (29 Şub) tam/eksik, referans günü < doğum
-- günü, tam yıl sınırı, 30 Eylül referansı (OÖEİKY yaş kesim geleneği),
-- ikinci ay-sonu örneği, referans günü = doğum günü.
-- ════════════════════════════════════════════════════════════════════

select is(public.g41_months('2020-01-31'::date, '2020-03-01'::date), 1,
  'V4-1: ay sonu taşması (31 Oca → 1 Mar)');                                                                     -- 32
select is(public.g41_months('2020-02-29'::date, '2024-02-29'::date), 48,
  'V4-2: artık yıl → artık yıl, tam 4 yıl (29 Şub = 29 Şub)');                                                   -- 33
select is(public.g41_months('2020-02-29'::date, '2023-02-28'::date), 35,
  'V4-3: artık yıl doğum → artık OLMAYAN yılda 28 Şub referansı (gün<gün)');                                      -- 34
select is(public.g41_months('2020-05-15'::date, '2020-06-10'::date), 0,
  'V4-4: referans günü < doğum günü (10<15) → ay farkından 1 düşer');                                            -- 35
select is(public.g41_months('2018-09-30'::date, '2026-09-30'::date), 96,
  'V4-5: tam yıl sınırı (yıl dönümü, gün=gün)');                                                                 -- 36
select is(public.g41_months('2021-10-01'::date, '2026-09-30'::date), 59,
  'V4-6: 30 Eylül referansı (OÖEİKY yaş kesim geleneği)');                                                       -- 37
select is(public.g41_months('2019-01-31'::date, '2019-04-30'::date), 2,
  'V4-7: ikinci ay-sonu taşması örneği (31 Oca → 30 Nis)');                                                      -- 38
select is(public.g41_months('2020-03-15'::date, '2020-07-15'::date), 4,
  'V4-8: referans günü = doğum günü (gün farkı yok)');                                                           -- 39

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM D — V8a: g41_canonical_json. V1-V6 canonical-json.test.ts'ten
-- AYNEN kopyalandı (tek kaynak orası); hata halleri + sınır değerleri.
-- ════════════════════════════════════════════════════════════════════

-- V1: anahtar sıralaması BAYT sırasına göre (ASCII + Türkçe karışık).
select is(
  public.g41_canonical_json('{"z":1,"a":2,"ç":3,"A":4,"İ":5,"ı":6,"b":7}'::jsonb),
  '{"A":4,"a":2,"b":7,"z":1,"ç":3,"İ":5,"ı":6}',
  'V1: anahtar sıralaması UTF-8 BAYT sırasına göre (localeCompare/native < DEĞİL)');                             -- 40

-- V2: iç içe nesne/dizi, her seviyede sıralama, boşluksuz.
select is(
  public.g41_canonical_json('{"list":[1,2,{"x":true,"y":[false,"a"]}],"obj":{"nested":{"deep":[1,2,3]}}}'::jsonb),
  '{"list":[1,2,{"x":true,"y":[false,"a"]}],"obj":{"nested":{"deep":[1,2,3]}}}',
  'V2: iç içe nesne/dizi — her seviyede anahtar sıralı, boşluk yok');                                            -- 41

-- V3: kaçış — tırnak + ters eğik çizgi + kontrol karakteri (küçük harf hex,
-- KISALTMA \n DEĞİL). Girdi $x$...$x$ dolar-tırnaklamasıyla GERÇEK bir LF
-- taşır; beklenen ÇIKTI düz '...' dizgesinde (standard_conforming_strings=on
-- → ters eğik çizginin ÖZEL anlamı YOK, düz metin) altı karakterlik LİTERAL
-- kaçış dizisi olarak yazılır — GERÇEK bir LF DEĞİL (ikisi karıştırılırsa
-- test kendi kendini yanlış doğrular; ampirik doğrulama: task-4-report.md).
select is(
  public.g41_canonical_json(jsonb_build_object('s', $x$a"b\cd
e$x$)),
  -- chr(92) = ters eğik çizgi (\), elle birleştirilir — dosya içine "gerçek
  -- LF" ile "literal altı karakterlik kaçış dizisi" karışmasın diye BİLEREK
  -- string literalinden KAÇINILDI (bkz. yukarıki başlık notu).
  '{"s":"a' || chr(92) || '"b' || chr(92) || chr(92) || 'cd' || chr(92) || 'u000ae"}',
  'V3: kaçış — tırnak + ters eğik çizgi + LF (kısaltma DEĞİL, altı haneli kaçış)');                              -- 42

-- V4 (TS adlandırmasıyla): undefined alan hiç yazılmaz — jsonb'de "alan hiç
-- eklenmeden" jsonb_build_object kurulması TS'in "undefined alan atlanır"
-- davranışının doğal SQL karşılığıdır (ayrı kod GEREKMEZ).
select is(
  public.g41_canonical_json(jsonb_build_object('version', 2, 'template', 'resmi', 'family_unit', true)),
  '{"family_unit":true,"template":"resmi","version":2}',
  'V4: tie_note''suz criteria — eklenmeyen alan hiç yazılmaz (null ile karıştırılmaz)');                         -- 43

-- V5: tam şablon criteria kanonik çıktısı + sha256 hex (canonical-json.test.ts
-- V5'iyle AYNI hash: 7db17e67...aeec99e — orada node crypto + WebCrypto ile
-- çapraz doğrulandı; burada SQL ikizi ÜÇÜNCÜ bağımsız hesap olarak eşleşiyor).
select is(
  public.g41_canonical_json($j$
{
  "version": 2, "template": "resmi", "reference_date": "2027-09-30", "show_initials": false,
  "age_groups": [
    {"key":"bes_yas","label":"5 Yaş","min_months":57,"max_months":71,"quota":20,"reserve_count":5,"class_ids":["00000000-0000-4000-8000-000000000001"]},
    {"key":"dort_yas","label":"4 Yaş","min_months":45,"max_months":56,"quota":20,"reserve_count":5,"class_ids":["00000000-0000-4000-8000-000000000002"]},
    {"key":"uc_yas","label":"3 Yaş","min_months":36,"max_months":44,"quota":20,"reserve_count":5,"class_ids":["00000000-0000-4000-8000-000000000003"]}
  ],
  "priority_tiers": [["deferred_first_grade"],["in_catchment"]], "family_unit": true,
  "balance": {"gender": true, "age": false}, "inclusion_max_per_class": 2, "class_capacity_max": 20
}
$j$::jsonb),
  '{"age_groups":[{"class_ids":["00000000-0000-4000-8000-000000000001"],"key":"bes_yas","label":"5 Yaş","max_months":71,"min_months":57,"quota":20,"reserve_count":5},{"class_ids":["00000000-0000-4000-8000-000000000002"],"key":"dort_yas","label":"4 Yaş","max_months":56,"min_months":45,"quota":20,"reserve_count":5},{"class_ids":["00000000-0000-4000-8000-000000000003"],"key":"uc_yas","label":"3 Yaş","max_months":44,"min_months":36,"quota":20,"reserve_count":5}],"balance":{"age":false,"gender":true},"class_capacity_max":20,"family_unit":true,"inclusion_max_per_class":2,"priority_tiers":[["deferred_first_grade"],["in_catchment"]],"reference_date":"2027-09-30","show_initials":false,"template":"resmi","version":2}',
  'V5: tam şablon criteria kanonik metin (canonical-json.test.ts V5 ile bit-bit AYNI)');                          -- 44

select is(
  encode(digest(public.g41_canonical_json($j$
{
  "version": 2, "template": "resmi", "reference_date": "2027-09-30", "show_initials": false,
  "age_groups": [
    {"key":"bes_yas","label":"5 Yaş","min_months":57,"max_months":71,"quota":20,"reserve_count":5,"class_ids":["00000000-0000-4000-8000-000000000001"]},
    {"key":"dort_yas","label":"4 Yaş","min_months":45,"max_months":56,"quota":20,"reserve_count":5,"class_ids":["00000000-0000-4000-8000-000000000002"]},
    {"key":"uc_yas","label":"3 Yaş","min_months":36,"max_months":44,"quota":20,"reserve_count":5,"class_ids":["00000000-0000-4000-8000-000000000003"]}
  ],
  "priority_tiers": [["deferred_first_grade"],["in_catchment"]], "family_unit": true,
  "balance": {"gender": true, "age": false}, "inclusion_max_per_class": 2, "class_capacity_max": 20
}
$j$::jsonb), 'sha256'), 'hex'),
  '7db17e6709650f500cbc256878a380fb8cc8b168bcccf9efb84d6c519aeec99e',
  'V5-hash: sha256(kanonik metin) canonical-json.test.ts V5 hash''iyle AYNI');                                   -- 45

-- V6: BMP-dışı karakter (😀 U+1F600, surrogate-pair) anahtar sıralaması —
-- kontrolör kararıyla ham emoji yerine U&'\+01F600' kaçışı (repo encoding
-- dersi). 'ﬀ' (U+FB00) BMP-içi, ham yazılır.
select is(
  public.g41_canonical_json(jsonb_build_object(U&'\+01F600', 2, 'ﬀ', 1)),
  '{"ﬀ":1,"' || U&'\+01F600' || '":2}',
  'V6: BMP-dışı (😀) kod noktası (128512) > ﬀ (64256) → bayt sırasında SONRA gelir');                            -- 46

-- Hata halleri (V8a devamı).
select throws_ok(
  $$select public.g41_canonical_json(null::jsonb)$$,
  'P0001', 'g41_canonical_json: ust duzey null/eksik deger desteklenmiyor',
  'üst düzey null Error fırlatır');                                                                              -- 47
select throws_ok(
  $$select public.g41_canonical_json(jsonb_build_object('a', null))$$,
  'P0001', 'g41_canonical_json: alan "a" null olamaz (ya yazilmaz ya deger tasir)',
  'nesne alanı null olduğunda Error fırlatır (eklenmeyen alanla KARIŞTIRILMAZ)');                                -- 48
select throws_ok(
  $$select public.g41_canonical_json('[1,null,3]'::jsonb)$$,
  'P0001', 'g41_canonical_json: null desteklenmiyor (alan ya yazilmaz ya deger tasir)',
  'dizi içindeki null eleman Error fırlatır (jsonb''de "undefined" kavramı yok, en yakın karşılık null)');       -- 49
select throws_ok(
  $$select public.g41_canonical_json(jsonb_build_object('a', 1.5))$$,
  'P0001', 'g41_canonical_json: yalniz tam sayi desteklenir (ondalikli/ussel deger reddedildi)',
  'ondalıklı (tam olmayan) sayı Error fırlatır');                                                                -- 50
select throws_ok(
  $$select public.g41_canonical_json('{"a":1e21}'::jsonb)$$,
  'P0001', 'g41_canonical_json: guvenli tam sayi sinirini (2^53-1) asan deger',
  '1e21 (üstel gösterime düşen büyük "tam sayı") Error fırlatır — SQL paritesi kırılırdı');                      -- 51
select throws_ok(
  $$select public.g41_canonical_json('{"a":-1e21}'::jsonb)$$,
  'P0001', 'g41_canonical_json: guvenli tam sayi sinirini (2^53-1) asan deger',
  'negatif 1e21 de Error fırlatır');                                                                             -- 52
select throws_ok(
  $$select public.g41_canonical_json('{"a":9007199254740992}'::jsonb)$$,
  'P0001', 'g41_canonical_json: guvenli tam sayi sinirini (2^53-1) asan deger',
  'MAX_SAFE_INTEGER + 1 (güvenli tam sayı sınırı AŞILDI) Error fırlatır');                                       -- 53

-- Sınır/uç değerler — hata FIRLATMAZ.
select is(
  public.g41_canonical_json('{"a":9007199254740991}'::jsonb), '{"a":9007199254740991}',
  'MAX_SAFE_INTEGER (sınır DAHİL) hata fırlatmaz');                                                              -- 54
select is(
  public.g41_canonical_json(jsonb_build_object('a', -5, 'b', 0, 'c', -0)),
  '{"a":-5,"b":0,"c":0}',
  'negatif tam sayı ve sıfır/eksi-sıfır doğru kodlanır (-0 → 0)');                                               -- 55
select is(public.g41_canonical_json('{}'::jsonb), '{}', 'boş nesne doğru kodlanır');                             -- 56
select is(public.g41_canonical_json('[]'::jsonb), '[]', 'boş dizi doğru kodlanır');                              -- 57

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM E — V8b: g41_payload_text + payload_hash + g41_result_text sabit
-- vektörü (2 grup, 5 aday, 1 talep — spec §5.2 md.5 kanonik metin AYNEN)
-- + düzeltme turu 1 (B3, B4) eksik-alan/bilinmeyen-değer negatifleri.
-- ════════════════════════════════════════════════════════════════════

select is(
  public.g41_payload_text($j$
{
  "rules_hash": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "groups": [
    {"key":"uc_yas","quota":2,"reserve_count":1,"direct_count":1,"se_count":0,"median":30,
     "classes":[{"class_id":"11111111-1111-4111-8111-111111111111","effective_cap":15}]},
    {"key":"dort_yas","quota":1,"reserve_count":1,"direct_count":0,"se_count":1,"median":45,
     "classes":[{"class_id":"22222222-2222-4222-8222-222222222222","effective_cap":18}]}
  ],
  "entries": [
    {"no":1,"group":"uc_yas","position":"dogrudan","family_no":null,"together":false,"class_pref":"farketmez","tier":1,"gender":"female","age_months":28,"bucket":"kucuk","pref_classes":[],"name_c":"aa11","se_c":"bb11"},
    {"no":2,"group":"uc_yas","position":"havuz","family_no":1,"together":true,"class_pref":"ayni","tier":1,"gender":"male","age_months":31,"bucket":"buyuk","pref_classes":["11111111-1111-4111-8111-111111111111"],"name_c":"aa22","se_c":"bb22"},
    {"no":3,"group":"uc_yas","position":"havuz","family_no":1,"together":true,"class_pref":"ayni","tier":1,"gender":"female","age_months":29,"bucket":"kucuk","pref_classes":[],"name_c":"aa33","se_c":"bb33"},
    {"no":4,"group":"dort_yas","position":"havuz","family_no":null,"together":false,"class_pref":"farketmez","tier":2,"gender":"unspecified","age_months":46,"bucket":"buyuk","pref_classes":[],"name_c":"aa44","se_c":"bb44"},
    {"no":5,"group":"dort_yas","position":"havuz","family_no":null,"together":false,"class_pref":"ayri","tier":2,"gender":"male","age_months":44,"bucket":"kucuk","pref_classes":["22222222-2222-4222-8222-222222222222"],"name_c":"aa55","se_c":"bb55"}
  ],
  "requests": [
    {"no":4,"other_no":5,"kind":"ayri"}
  ]
}
$j$::jsonb),
  'rules=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' || E'\n' ||
  'group=uc_yas|2|1|1|0|30' || E'\n' ||
  'class=uc_yas|11111111-1111-4111-8111-111111111111|15' || E'\n' ||
  'group=dort_yas|1|1|0|1|45' || E'\n' ||
  'class=dort_yas|22222222-2222-4222-8222-222222222222|18' || E'\n' ||
  'entry=1|uc_yas|dogrudan|-|0|farketmez|1|f|28|k|-|aa11|bb11' || E'\n' ||
  'entry=2|uc_yas|havuz|1|1|ayni|1|m|31|b|11111111-1111-4111-8111-111111111111|aa22|bb22' || E'\n' ||
  'entry=3|uc_yas|havuz|1|1|ayni|1|f|29|k|-|aa33|bb33' || E'\n' ||
  'entry=4|dort_yas|havuz|-|0|farketmez|2|u|46|b|-|aa44|bb44' || E'\n' ||
  'entry=5|dort_yas|havuz|-|0|ayri|2|m|44|k|22222222-2222-4222-8222-222222222222|aa55|bb55' || E'\n' ||
  'req=4|5|ayri',
  'g41_payload_text: 2 grup/5 aday/1 talep sabit vektörü — spec §5.2 md.5 satır biçimleri AYNEN');               -- 58

select is(
  encode(digest(public.g41_payload_text($j$
{
  "rules_hash": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "groups": [
    {"key":"uc_yas","quota":2,"reserve_count":1,"direct_count":1,"se_count":0,"median":30,
     "classes":[{"class_id":"11111111-1111-4111-8111-111111111111","effective_cap":15}]},
    {"key":"dort_yas","quota":1,"reserve_count":1,"direct_count":0,"se_count":1,"median":45,
     "classes":[{"class_id":"22222222-2222-4222-8222-222222222222","effective_cap":18}]}
  ],
  "entries": [
    {"no":1,"group":"uc_yas","position":"dogrudan","family_no":null,"together":false,"class_pref":"farketmez","tier":1,"gender":"female","age_months":28,"bucket":"kucuk","pref_classes":[],"name_c":"aa11","se_c":"bb11"},
    {"no":2,"group":"uc_yas","position":"havuz","family_no":1,"together":true,"class_pref":"ayni","tier":1,"gender":"male","age_months":31,"bucket":"buyuk","pref_classes":["11111111-1111-4111-8111-111111111111"],"name_c":"aa22","se_c":"bb22"},
    {"no":3,"group":"uc_yas","position":"havuz","family_no":1,"together":true,"class_pref":"ayni","tier":1,"gender":"female","age_months":29,"bucket":"kucuk","pref_classes":[],"name_c":"aa33","se_c":"bb33"},
    {"no":4,"group":"dort_yas","position":"havuz","family_no":null,"together":false,"class_pref":"farketmez","tier":2,"gender":"unspecified","age_months":46,"bucket":"buyuk","pref_classes":[],"name_c":"aa44","se_c":"bb44"},
    {"no":5,"group":"dort_yas","position":"havuz","family_no":null,"together":false,"class_pref":"ayri","tier":2,"gender":"male","age_months":44,"bucket":"kucuk","pref_classes":["22222222-2222-4222-8222-222222222222"],"name_c":"aa55","se_c":"bb55"}
  ],
  "requests": [
    {"no":4,"other_no":5,"kind":"ayri"}
  ]
}
$j$::jsonb), 'sha256'), 'hex'),
  '9a068a2e7f12d956e733574f3e8a8773670118bb42ebdd667aa5434a74569bc9',
  'payload_hash: sha256(g41_payload_text(...)) — Node crypto ile bağımsız çapraz doğrulandı');                   -- 59

select is(
  public.g41_result_text($j$
[
  {"group":"uc_yas","rank":1,"candidate_no":1,"outcome":"placed","kind":"dogrudan"},
  {"group":"uc_yas","rank":2,"candidate_no":2,"outcome":"placed","kind":"kura"},
  {"group":"uc_yas","rank":3,"candidate_no":3,"outcome":"placed","kind":"kura"},
  {"group":"dort_yas","rank":1,"candidate_no":5,"outcome":"reserve","kind":"kura"}
]
$j$::jsonb),
  'uc_yas|1|1|placed|dogrudan' || E'\n' || 'uc_yas|2|2|placed|kura' || E'\n' ||
  'uc_yas|3|3|placed|kura' || E'\n' || 'dort_yas|1|5|reserve|kura',
  'g41_result_text: §5.4 md.7 satır biçimi AYNEN, dizi sırası korunur');                                         -- 60

-- Düzeltme turu 1 (B3) — eksik ZORUNLU alan → gecersiz_payload (ÖNCEDEN
-- NULL-yayılımıyla satır SESSİZCE düşüyordu, hash KISA metinden çıkıyordu).
select throws_ok(
  $$select public.g41_payload_text('{"rules_hash":"a","groups":[{"key":"g1","quota":1,"reserve_count":0,"direct_count":0,"se_count":0}],"entries":[],"requests":[]}'::jsonb)$$,
  'P0001', 'gecersiz_payload',
  'B3: median eksik grup → gecersiz_payload (satır sessizce düşmez)');                                           -- 61
select throws_ok(
  $$select public.g41_payload_text('{"rules_hash":"a","groups":[],"entries":[{"no":1,"group":"g1","position":"havuz","together":false,"tier":1,"gender":"male","age_months":30,"bucket":"kucuk","name_c":"x","se_c":"y"}],"requests":[]}'::jsonb)$$,
  'P0001', 'gecersiz_payload',
  'B3: class_pref eksik aday → gecersiz_payload');                                                               -- 62

-- Düzeltme turu 1 (B4) — bilinmeyen gender/bucket değeri artık SESSİZCE
-- 'u'/'k'ye MASKELENMEZ, gecersiz_payload fırlatır.
select throws_ok(
  $$select public.g41_payload_text('{"rules_hash":"a","groups":[],"entries":[{"no":1,"group":"g1","position":"havuz","together":false,"tier":1,"gender":"erkek","age_months":30,"bucket":"kucuk","class_pref":"farketmez","name_c":"x","se_c":"y"}],"requests":[]}'::jsonb)$$,
  'P0001', 'gecersiz_payload',
  'B4: bilinmeyen gender değeri → gecersiz_payload (sessiz "u" maskelemesi YOK)');                               -- 63
select throws_ok(
  $$select public.g41_payload_text('{"rules_hash":"a","groups":[],"entries":[{"no":1,"group":"g1","position":"havuz","together":false,"tier":1,"gender":"male","age_months":30,"bucket":"orta","class_pref":"farketmez","name_c":"x","se_c":"y"}],"requests":[]}'::jsonb)$$,
  'P0001', 'gecersiz_payload',
  'B4: bilinmeyen bucket değeri → gecersiz_payload (sessiz "k" maskelemesi YOK)');                               -- 64

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM F — V8c: g41_tier_seed sabit hex'leri. mix_seed = bayt 0x01..0x1f
-- (31 bayt — bkz. dosya başı düzeltme turu 1 B9 notu), group='5yas',
-- tier∈{0,1,10}. Node `crypto` ile BAĞIMSIZ hesaplandı, bit-bit eşleşti
-- (task-4-report.md).
-- ════════════════════════════════════════════════════════════════════

select is(
  encode(public.g41_tier_seed('\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea, '5yas', 0), 'hex'),
  'a494ea6d475d8e83c3940aeb6e85e377c710f9a51c355433198892b0ebcf5d93',
  'g41_tier_seed: mix_seed sabit + group=5yas + tier=0');                                                        -- 65
select is(
  encode(public.g41_tier_seed('\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea, '5yas', 1), 'hex'),
  'a6ebabdafad72f8f90e6fb73f1ad6e9d069dc2931a4cb671f6039d700f0fff76',
  'g41_tier_seed: mix_seed sabit + group=5yas + tier=1');                                                        -- 66
select is(
  encode(public.g41_tier_seed('\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea, '5yas', 10), 'hex'),
  '0cdfe5b721e9acb25cbf513086b4c63e364eba11ec7b370fa613978183198b34',
  'g41_tier_seed: mix_seed sabit + group=5yas + tier=10');                                                       -- 67

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM G — V5: lottery_engine kova (§5.4-5e). Her senaryo dönen jsonb'nin
-- TAMAMINI (results+waitlisted+result_hash+tiers) TEK eşitlikle doğrular —
-- mix_seed her yerde AYNI: bayt 0x01..0x1f (31 bayt). Düzeltme turu 1
-- (B1, B8) fail-open negatifleri de bu bölümde.
-- ════════════════════════════════════════════════════════════════════

-- V5a: aile bileti (boyut 2) yedeğe sığmaz (reserve_count=1) → BÜTÜN bilet
-- waitlisted (K4 simetrisi: rank yok, results satırı yok). quota=0.
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[]},
 "groups":[{"key":"g1","quota":0,"reserve_count":1}],
 "entries":[
   {"no":1,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1},
   {"no":2,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1}
 ]}
$j$::jsonb, '{}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"results":[], "waitlisted":[1,2], "result_hash":"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
 "tiers":[{"group":"g1","index":0,"tickets":[]},{"group":"g1","index":1,"tickets":[[1,2]]}]}
$j$::jsonb,
  'V5a: aile bileti yedeğe sığmaz → bütün bilet waitlisted (rank/results satırı YOK)');                          -- 68

-- V5b: iki sığmayan aile FIFO — farklı tier''lerde (sıra shuffle''dan
-- BAĞIMSIZ garanti), reserve_count=2, ilk aile (tier1) sığar, ikinci (tier2)
-- sığmaz → waitlisted.
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[["sibling"],["staff_child"]]},
 "groups":[{"key":"g1","quota":0,"reserve_count":2}],
 "entries":[
   {"no":1,"group":"g1","position":"havuz","family_no":10,"together":true,"tier":1},
   {"no":2,"group":"g1","position":"havuz","family_no":10,"together":true,"tier":1},
   {"no":3,"group":"g1","position":"havuz","family_no":20,"together":true,"tier":2},
   {"no":4,"group":"g1","position":"havuz","family_no":20,"together":true,"tier":2}
 ]}
$j$::jsonb, '{}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"results":[{"group":"g1","rank":1,"candidate_no":1,"outcome":"reserve","kind":"kura"},
            {"group":"g1","rank":2,"candidate_no":2,"outcome":"reserve","kind":"kura"}],
 "waitlisted":[3,4], "result_hash":"d9b45ac8447e9edfbaaf04192e7f71f4db700400f8f71d3d7f884f0e82c09c48",
 "tiers":[{"group":"g1","index":0,"tickets":[]},{"group":"g1","index":1,"tickets":[[1,2]]},
          {"group":"g1","index":2,"tickets":[[3,4]]},{"group":"g1","index":3,"tickets":[]}]}
$j$::jsonb,
  'V5b: iki sığmayan aile FIFO — tier sırasında ÖNCE gelen kuyruğa ÖNCE girer, yedeği ALIR');                    -- 69

-- V5c: d>0 → kalan_asil = quota - d; rank sürekli (dogrudan → kura-placed).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":false,"priority_tiers":[]},
 "groups":[{"key":"g1","quota":3,"reserve_count":0}],
 "entries":[
   {"no":1,"group":"g1","position":"dogrudan","together":false},
   {"no":2,"group":"g1","position":"dogrudan","together":false},
   {"no":3,"group":"g1","position":"havuz","together":false,"tier":1}
 ]}
$j$::jsonb, '{}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"results":[{"group":"g1","rank":1,"candidate_no":1,"outcome":"placed","kind":"dogrudan"},
            {"group":"g1","rank":2,"candidate_no":2,"outcome":"placed","kind":"dogrudan"},
            {"group":"g1","rank":3,"candidate_no":3,"outcome":"placed","kind":"kura"}],
 "waitlisted":[], "result_hash":"6bb6bd33f7002449cb4d7b9f4fb0d02b5dc5158cb02fc75dd32989955de63073",
 "tiers":[{"group":"g1","index":0,"tickets":[]},{"group":"g1","index":1,"tickets":[[3]]}]}
$j$::jsonb,
  'V5c: d>0 → kalan_asil=quota-d; rank doğrudandan kura-placed''e SÜREKLİ devam eder');                          -- 70

-- V5d: yalnız aile kaldığında kalan_asil boş kalır (quota=2, aile boyutu 3
-- sığmaz → yedeğe de sığmaz [reserve=0] → BÜTÜN aile waitlisted, 2 asil
-- yer HİÇ kullanılmadan kalır — hata FIRLAMAZ, sonuç sadece boş/waitlisted).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[]},
 "groups":[{"key":"g1","quota":2,"reserve_count":0}],
 "entries":[
   {"no":1,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1},
   {"no":2,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1},
   {"no":3,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1}
 ]}
$j$::jsonb, '{}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"results":[], "waitlisted":[1,2,3], "result_hash":"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
 "tiers":[{"group":"g1","index":0,"tickets":[]},{"group":"g1","index":1,"tickets":[[1,2,3]]}]}
$j$::jsonb,
  'V5d: yalnız aile (boyut 3) kaldığında kalan_asil (2) boş kalır — çökme YOK, sonuç waitlisted');                -- 71

-- Düzeltme turu 1 (B1) — normal fate biletin effective_tier'i null/aralık
-- dışıysa aday katman döngüsünde HİÇBİR ZAMAN seçilmezdi (sessizce
-- kaybolurdu) — artık gecersiz_payload.
select throws_ok(
  $$select public.lottery_engine('{"rules":{"family_unit":false,"priority_tiers":[]},"groups":[{"key":"g1","quota":1,"reserve_count":0}],"entries":[{"no":1,"group":"g1","position":"havuz","together":false,"tier":7}]}'::jsonb, '{}'::jsonb, '\x00'::bytea)$$,
  'P0001', 'gecersiz_payload',
  'B1: tier=7 (total_tiers=2, aralık dışı) → gecersiz_payload (SESSİZ kayıp YOK)');                              -- 72
select throws_ok(
  $$select public.lottery_engine('{"rules":{"family_unit":false,"priority_tiers":[]},"groups":[{"key":"g1","quota":1,"reserve_count":0}],"entries":[{"no":1,"group":"g1","position":"havuz","together":false}]}'::jsonb, '{}'::jsonb, '\x00'::bytea)$$,
  'P0001', 'gecersiz_payload',
  'B1: tier alanı yok (null) → gecersiz_payload');                                                               -- 73

-- Düzeltme turu 1 (B8) — aile bileti üyeleri FARKLI tier taşıyorsa (payload
-- bozuk — kilitte TÜM üyeler AYNI tier'i almalıydı) `max(tier)` ile SESSİZCE
-- MASKELENMEZ, gecersiz_payload fırlatır.
select throws_ok(
  $$select public.lottery_engine('{"rules":{"family_unit":true,"priority_tiers":[]},"groups":[{"key":"g1","quota":2,"reserve_count":0}],"entries":[{"no":1,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1},{"no":2,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":2}]}'::jsonb, '{}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea)$$,
  'P0001', 'gecersiz_payload',
  'B8: aile bileti üyeleri FARKLI tier taşıyor → gecersiz_payload (max ile maskeleme kalktı)');                  -- 74

-- Düzeltme turu 2 (Y1) — entries[].group payload.groups'ta OLMAYAN bir
-- anahtar taşırsa (yetim grup anahtarı) aday HİÇBİR grup döngüsüne
-- yakalanmadan İZSİZ kayboluyordu (canlı kanıt: no=2 group="BILINMEYEN" →
-- hatasız, results'ta yok). Artık fonksiyon SONUNDA GLOBAL korunum denetimi
-- (|results|+|waitlisted| = |payload.entries|) bunu yakalar.
select throws_ok(
  $$select public.lottery_engine('{"rules":{"family_unit":false,"priority_tiers":[]},"groups":[{"key":"g1","quota":1,"reserve_count":0}],"entries":[{"no":1,"group":"g1","position":"dogrudan","together":false},{"no":2,"group":"BILINMEYEN","position":"dogrudan","together":false}]}'::jsonb, '{}'::jsonb, '\x00'::bytea)$$,
  'P0001', 'gecersiz_payload',
  'Y1: entries[].group yetim (payload.groups''ta yok) → gecersiz_payload (GLOBAL korunum, aday izsiz kaybolmaz)');  -- 75

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM H — V6: kader bağlama üç hâl + together=false bağımsızlığı +
-- sıra/uuid-değerinden-bağımsızlık + determinizm + düzeltme turu 1 (B2)
-- birikimli harita/öncelik-korumalı yazma kanıt senaryoları.
-- ════════════════════════════════════════════════════════════════════

-- Hâl 1/3: ÖNCEKİ grupta placed → bilet katman 0'a geçer (tiers raporunda
-- gB index=0'a düşer, index=1/rest BOŞ kalır — override KANITI).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[]},
 "groups":[{"key":"gA","quota":1,"reserve_count":0},{"key":"gB","quota":1,"reserve_count":0}],
 "entries":[
   {"no":1,"group":"gA","position":"havuz","family_no":1,"together":true,"tier":1},
   {"no":2,"group":"gB","position":"havuz","family_no":1,"together":true,"tier":1}
 ]}
$j$::jsonb, '{}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"results":[{"group":"gA","rank":1,"candidate_no":1,"outcome":"placed","kind":"kura"},
            {"group":"gB","rank":1,"candidate_no":2,"outcome":"placed","kind":"kura"}],
 "waitlisted":[], "result_hash":"60b1c24210d5ca4ec294e241fe1b8e393af7140d2d6e8ca4987a8e6ae9832ca8",
 "tiers":[{"group":"gA","index":0,"tickets":[]},{"group":"gA","index":1,"tickets":[[1]]},
          {"group":"gB","index":0,"tickets":[[2]]},{"group":"gB","index":1,"tickets":[]}]}
$j$::jsonb,
  'V6-kader-1: ÖNCEKİ grupta placed → sonraki grupta bilet katman 0 (sibling_placed)''a geçer');                 -- 76

-- Hâl 2/3: ÖNCEKİ grupta reserve → bilet asil çekilmeye HİÇ girmez, yedek
-- kuyruğunun BAŞINA geçer (gB''de tiers raporunda HİÇ görünmez — bypass
-- kanıtı; reserve_count=1 tek slotu bağlı bilet [no4] alır, bağımsız rakip
-- [no5] kaybeder — öncelik kanıtı).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[]},
 "groups":[{"key":"gA","quota":0,"reserve_count":1},{"key":"gB","quota":0,"reserve_count":1}],
 "entries":[
   {"no":1,"group":"gA","position":"havuz","family_no":2,"together":true,"tier":1},
   {"no":4,"group":"gB","position":"havuz","family_no":2,"together":true,"tier":1},
   {"no":5,"group":"gB","position":"havuz","together":false,"tier":1}
 ]}
$j$::jsonb, '{}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"results":[{"group":"gA","rank":1,"candidate_no":1,"outcome":"reserve","kind":"kura"},
            {"group":"gB","rank":1,"candidate_no":4,"outcome":"reserve","kind":"kura"}],
 "waitlisted":[5], "result_hash":"5d9471063c457219d6605574e485af148b4554cf036146eeb3ee99c8ce6dffe5",
 "tiers":[{"group":"gA","index":0,"tickets":[]},{"group":"gA","index":1,"tickets":[[1]]},
          {"group":"gB","index":0,"tickets":[]},{"group":"gB","index":1,"tickets":[[5]]}]}
$j$::jsonb,
  'V6-kader-2: ÖNCEKİ grupta reserve → yedek kuyruğu BAŞI (bağımsız rakibi geçer, tiers''te HİÇ görünmez)');      -- 77

-- Hâl 3/3: ÖNCEKİ grupta waitlisted → bilet DOLAYSIZ waitlisted, hiçbir
-- kuyruğa girmez — gB''de quota=5/reserve=5 BOL kapasiteye RAĞMEN (bypass
-- KOŞULSUZ, "yer kalmadığı için" DEĞİL).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[]},
 "groups":[{"key":"gA","quota":0,"reserve_count":0},{"key":"gB","quota":5,"reserve_count":5}],
 "entries":[
   {"no":1,"group":"gA","position":"havuz","family_no":3,"together":true,"tier":1},
   {"no":6,"group":"gB","position":"havuz","family_no":3,"together":true,"tier":1}
 ]}
$j$::jsonb, '{}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"results":[], "waitlisted":[1,6], "result_hash":"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
 "tiers":[{"group":"gA","index":0,"tickets":[]},{"group":"gA","index":1,"tickets":[[1]]},
          {"group":"gB","index":0,"tickets":[]},{"group":"gB","index":1,"tickets":[]}]}
$j$::jsonb,
  'V6-kader-3: ÖNCEKİ grupta waitlisted → bilet KOŞULSUZ waitlisted (gB''nin bol kapasitesi FARK ETMEZ)');       -- 78

-- together=false → bağ YOK: aynı family_no ÖNCEKİ grupta placed olsa da,
-- together=false ise gB''de HİÇBİR override olmaz (tiers index=0 BOŞ kalır,
-- bilet kendi base tier''inde [index=1] kalır, normal rekabete girer).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[]},
 "groups":[{"key":"gA","quota":1,"reserve_count":0},{"key":"gB","quota":1,"reserve_count":0}],
 "entries":[
   {"no":1,"group":"gA","position":"havuz","family_no":1,"together":false,"tier":1},
   {"no":2,"group":"gB","position":"havuz","family_no":1,"together":false,"tier":1}
 ]}
$j$::jsonb, '{}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"results":[{"group":"gA","rank":1,"candidate_no":1,"outcome":"placed","kind":"kura"},
            {"group":"gB","rank":1,"candidate_no":2,"outcome":"placed","kind":"kura"}],
 "waitlisted":[], "result_hash":"60b1c24210d5ca4ec294e241fe1b8e393af7140d2d6e8ca4987a8e6ae9832ca8",
 "tiers":[{"group":"gA","index":0,"tickets":[]},{"group":"gA","index":1,"tickets":[[1]]},
          {"group":"gB","index":0,"tickets":[]},{"group":"gB","index":1,"tickets":[[2]]}]}
$j$::jsonb,
  'V6-together-false: together=false → bağ YOK, gB tiers index=0 BOŞ kalır (override yok)');                     -- 79

-- Düzeltme turu 1 (B2) — Kanıt 1: grup İÇİ dogrudan-placed + havuz-
-- waitlisted çakışması. gA'da AYNI family_no'nun bir üyesi dogrudan placed
-- (yazma önceliği 3), bir üyesi (ayrı, tekil bilet) havuz'da waitlisted
-- kalır (yazma önceliği 1, kalan_asil=0 olduğundan) — "son yazan kazanır"
-- OLSAYDI 'waitlisted' (kronolojik olarak SONRA yazılan) kazanırdı; ÖNCELİK-
-- KORUMALI yazma ile 'placed' KORUNUR (yüksek öncelik). Kanıt: gA'nın
-- KENDİ tiers raporunda index=0 BOŞ kalır (aynı grup İÇİNDE self-link
-- OLMAMALI — "ÖNCEKİ grup", "bu grup" DEĞİL); gB'de (SONRAKİ grup) aynı
-- family_no'nun üçüncü üyesi katman 0'a geçer — bu da 'placed'in (yalnız
-- 'waitlisted' DEĞİL) doğru şekilde biriktiğini KANITLAR.
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[]},
 "groups":[{"key":"gA","quota":1,"reserve_count":0},{"key":"gB","quota":1,"reserve_count":0}],
 "entries":[
   {"no":1,"group":"gA","position":"dogrudan","family_no":1,"together":true},
   {"no":2,"group":"gA","position":"havuz","family_no":1,"together":true,"tier":1},
   {"no":3,"group":"gB","position":"havuz","family_no":1,"together":true,"tier":1}
 ]}
$j$::jsonb, '{}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"results":[{"group":"gA","rank":1,"candidate_no":1,"outcome":"placed","kind":"dogrudan"},
            {"group":"gB","rank":1,"candidate_no":3,"outcome":"placed","kind":"kura"}],
 "waitlisted":[2], "result_hash":"2844f8de7b6765803e455ce22853e5cb209227cbd0eb9076eddef1ced0e65661",
 "tiers":[{"group":"gA","index":0,"tickets":[]},{"group":"gA","index":1,"tickets":[[2]]},
          {"group":"gB","index":0,"tickets":[[3]]},{"group":"gB","index":1,"tickets":[]}]}
$j$::jsonb,
  'B2-kanıt-1: grup içi dogrudan-placed + havuz-waitlisted çakışması → placed KAZANIR ("son yazan" DEĞİL); gB''de katman 0');  -- 80

-- Düzeltme turu 1 (B2) — Kanıt 2: atlanan gruplu 3-grup senaryosu. Family
-- 5 yalnız gA ve gC'de var (gB'de HİÇ yok — gB'nin TEK adayı ilgisiz bir
-- dogrudan). Harita gB'de HİÇ dokunulmadan (ne okunur ne yazılır) BİRİKİMLİ
-- olarak gC'ye TAŞINIR — "ÖNCEKİ grup" artık yalnız "hemen önceki" DEĞİL,
-- "bu kurada daha önce işlenmiş HERHANGİ grup" anlamına gelir.
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[]},
 "groups":[{"key":"gA","quota":1,"reserve_count":0},{"key":"gB","quota":1,"reserve_count":0},{"key":"gC","quota":1,"reserve_count":0}],
 "entries":[
   {"no":1,"group":"gA","position":"havuz","family_no":5,"together":true,"tier":1},
   {"no":2,"group":"gB","position":"dogrudan","together":false},
   {"no":3,"group":"gC","position":"havuz","family_no":5,"together":true,"tier":1}
 ]}
$j$::jsonb, '{}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"results":[{"group":"gA","rank":1,"candidate_no":1,"outcome":"placed","kind":"kura"},
            {"group":"gB","rank":1,"candidate_no":2,"outcome":"placed","kind":"dogrudan"},
            {"group":"gC","rank":1,"candidate_no":3,"outcome":"placed","kind":"kura"}],
 "waitlisted":[], "result_hash":"72316146c69e96dafa5c64a2c3cf4dbe6a31f0c7d064f66641e41493e1800481",
 "tiers":[{"group":"gA","index":0,"tickets":[]},{"group":"gA","index":1,"tickets":[[1]]},
          {"group":"gB","index":0,"tickets":[]},{"group":"gB","index":1,"tickets":[]},
          {"group":"gC","index":0,"tickets":[[3]]},{"group":"gC","index":1,"tickets":[]}]}
$j$::jsonb,
  'B2-kanıt-2: 3-grup, family yalnız gA+gC''de (gB atlanır) → harita BİRİKİMLİ taşınır, gC''de bağ kurulur');    -- 81

-- Sıra/uuid-değerinden-bağımsızlık: motor payload''dan hiçbir gerçek uuid
-- ALMAZ (yer tutucular candidate_no''dan DETERMİNİSTİK türetilir — başlık
-- notu (1)); bu yüzden "değer bağımsızlığı" burada payload.entries dizisinin
-- JSON SERİLEŞTİRME SIRASINI değiştirerek test edilir: motor KENDİ sırasını
-- HER ZAMAN candidate_no''dan yeniden türettiğinden, girdi dizisinin sırası
-- SONUCU etkilemez.
select is(
  (public.lottery_engine($j1$
{"rules":{"family_unit":true,"priority_tiers":[["sibling"]]},
 "groups":[{"key":"g1","quota":2,"reserve_count":1}],
 "entries":[
   {"no":1,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1},
   {"no":2,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1},
   {"no":3,"group":"g1","position":"havuz","together":false,"tier":2},
   {"no":4,"group":"g1","position":"havuz","together":false,"tier":2}
 ]}
$j1$::jsonb, '{}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea))->>'result_hash',
  (public.lottery_engine($j2$
{"rules":{"family_unit":true,"priority_tiers":[["sibling"]]},
 "groups":[{"key":"g1","quota":2,"reserve_count":1}],
 "entries":[
   {"no":4,"group":"g1","position":"havuz","together":false,"tier":2},
   {"no":3,"group":"g1","position":"havuz","together":false,"tier":2},
   {"no":2,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1},
   {"no":1,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1}
 ]}
$j2$::jsonb, '{}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea))->>'result_hash',
  'sıra-bağımsızlığı: entries dizisi TERS verilse de result_hash bit-bit AYNI (motor hiçbir gerçek uuid TAŞIMAZ)');  -- 82

-- Determinizm: AYNI payload+mix_seed → İKİ AYRI çağrı BİT-BİT aynı jsonb
-- (yalnız hash değil, TÜM dönüş — Kabul kriteri).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[]},
 "groups":[{"key":"g1","quota":2,"reserve_count":0}],
 "entries":[
   {"no":1,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1},
   {"no":2,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1}
 ]}
$j$::jsonb, '{}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[]},
 "groups":[{"key":"g1","quota":2,"reserve_count":0}],
 "entries":[
   {"no":1,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1},
   {"no":2,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1}
 ]}
$j$::jsonb, '{}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  'determinizm: aynı payload+mix_seed → iki ayrı çağrı bit-bit AYNI jsonb (immutable saflık kanıtı)');            -- 83

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM I — G41 Görev 5: g41_assignment_text yapı + ACL (diğer sekiz
-- yardımcıyla AYNI kalıp — BÖLÜM A/B'ye eklenmez, mevcut 83 assert'in
-- satır numaraları KORUNSUN diye BURAYA, ayrı bölüme eklendi).
-- ════════════════════════════════════════════════════════════════════

select has_function('public','g41_assignment_text', array['jsonb'],
  'g41_assignment_text(jsonb) fonksiyonu var');                                                                  -- 84
select function_privs_are('public','g41_assignment_text', array['jsonb'],
  'authenticated', array[]::text[], 'g41_assignment_text: authenticated EXECUTE yok');                           -- 85
select function_privs_are('public','g41_assignment_text', array['jsonb'],
  'anon', array[]::text[], 'g41_assignment_text: anon EXECUTE yok');                                             -- 86
select function_privs_are('public','g41_assignment_text', array['jsonb'],
  'service_role', array[]::text[], 'g41_assignment_text: service_role EXECUTE yok (dar durus)');                 -- 87

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM J — G41 Görev 5: V7 dağıtım. §5.4 md.6 AYNEN — her senaryo dönen
-- jsonb'nin TAMAMINI (results+waitlisted+result_hash+tiers+assigned+
-- constraint_relaxed+unmet+unmet_summary+assignment_hash) TEK eşitlikle
-- doğrular; mix_seed her yerde AYNI (bayt 0x01..0x1f). DB çıktıları önce
-- CANLI çağrıyla üretildi, sonra literal buraya o doğrulanmış değerle
-- yazıldı (task-4'ün "runtime türetme DEĞİL" ilkesi AYNEN); assignment_hash
-- ayrıca g41_assignment_text + Node crypto ile İKİ BAĞIMSIZ hesapla da
-- çapraz doğrulandı (aşağıda V7-11).
-- ════════════════════════════════════════════════════════════════════

-- V7-1: 3 sınıf / 3 SE aday eşit dağılım (500×|se_after-se_ideal| terimi).
-- Üç tekil SE=true bilet aynı katmanda (shuffle sırası candidate_no'dan
-- BAĞIMSIZ) — se_ideal=ceil(3/3)=1 sabit; her sınıf TAM 1 SE alacak şekilde
-- dağılır (count_after de aynı yönde iter, terimler BİRLİKTE eşit dağılımı
-- ZORLAR).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":false,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":2},
 "groups":[{"key":"g1","quota":3,"reserve_count":0,
   "classes":[{"class_id":"c1","effective_cap":20},{"class_id":"c2","effective_cap":20},{"class_id":"c3","effective_cap":20}]}],
 "entries":[
   {"no":1,"group":"g1","position":"havuz","together":false,"tier":1,"class_pref":"farketmez"},
   {"no":2,"group":"g1","position":"havuz","together":false,"tier":1,"class_pref":"farketmez"},
   {"no":3,"group":"g1","position":"havuz","together":false,"tier":1,"class_pref":"farketmez"}
 ]}
$j$::jsonb, '{"se":{"1":true,"2":true,"3":true}}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"tiers":[{"group":"g1","index":0,"tickets":[]},{"group":"g1","index":1,"tickets":[[2],[3],[1]]}],
 "unmet":[], "constraint_relaxed":[],
 "results":[{"kind":"kura","rank":1,"group":"g1","outcome":"placed","class_id":"c1","candidate_no":2},
            {"kind":"kura","rank":2,"group":"g1","outcome":"placed","class_id":"c2","candidate_no":3},
            {"kind":"kura","rank":3,"group":"g1","outcome":"placed","class_id":"c3","candidate_no":1}],
 "assigned":[{"group":"g1","classes":[{"count":1,"class_id":"c1","se_count":1},{"count":1,"class_id":"c2","se_count":1},{"count":1,"class_id":"c3","se_count":1}]}],
 "waitlisted":[], "result_hash":"39a29784937be8958de23e36da454abba830e32ea98ed4efb533c0519ac8529a",
 "unmet_summary":[{"ayni":0,"ayri":0,"group":"g1","aile_ayri":0,"aile_bolundu":0,"tercih_sinif":0,"kapasite_bolme":0,"aile_gruplar_arasi":0,"kaynastirma_tavani":0}],
 "assignment_hash":"118a25205d02d4a1a349cad502c0eff081fea3e1b0b0713161f5b29a33391dd5"}
$j$::jsonb,
  'V7-1: 3 sınıf/3 SE eşit dağılım (500 terimi) — her sınıf TAM 1 SE alır');                                     -- 88

-- V7-2: unspecified cinsiyet balance.gender'da SAYILMAZ. cand1=unspecified
-- ÖNCE c1'e (tie→dizi sırası); cand2=female SONRA — eğer unspecified
-- YANLIŞLIKLA erkek/kadın sayılsaydı cand2 de c1'e giderdi (100 terimi 0
-- kalırdı) — burada c2'ye gider (101<102, doğru davranış KANITI).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":false,"priority_tiers":[],"balance":{"gender":true,"age":false},"inclusion_max_per_class":2},
 "groups":[{"key":"g1","quota":2,"reserve_count":0,
   "classes":[{"class_id":"c1","effective_cap":20},{"class_id":"c2","effective_cap":20}]}],
 "entries":[
   {"no":1,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez","gender":"unspecified"},
   {"no":2,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez","gender":"female"}
 ]}
$j$::jsonb, '{"se":{"1":false,"2":false}}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"tiers":[{"group":"g1","index":0,"tickets":[]},{"group":"g1","index":1,"tickets":[]}],
 "unmet":[], "constraint_relaxed":[],
 "results":[{"kind":"dogrudan","rank":1,"group":"g1","outcome":"placed","class_id":"c1","candidate_no":1},
            {"kind":"dogrudan","rank":2,"group":"g1","outcome":"placed","class_id":"c2","candidate_no":2}],
 "assigned":[{"group":"g1","classes":[{"count":1,"class_id":"c1","se_count":0},{"count":1,"class_id":"c2","se_count":0}]}],
 "waitlisted":[], "result_hash":"6c3633c732959830c97575b263872a58ef1abe0c640cc278d687925d11bad0e1",
 "unmet_summary":[{"ayni":0,"ayri":0,"group":"g1","aile_ayri":0,"aile_bolundu":0,"tercih_sinif":0,"kapasite_bolme":0,"aile_gruplar_arasi":0,"kaynastirma_tavani":0}],
 "assignment_hash":"fed0207f81667946285bf6b93d5b96d2534dcecb3d6db71a363937abfa657725"}
$j$::jsonb,
  'V7-2: unspecified cinsiyet balance.gender''da SAYILMAZ (female cand2 ayrı sınıfa gider)');                    -- 89

-- V7-3: aile 'ayni' birimi (family_no=10) İKİ sınıfa da (cap=1) TOPTAN
-- sığmıyor → BÖLÜNÜR (constraint_relaxed kapasite_bolme + 2 unmet), üyeler
-- tekile ayrılıp her biri KENDİ sınıfına sığar (c1,c2 — cap=1 her biri).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":2},
 "groups":[{"key":"g1","quota":2,"reserve_count":0,
   "classes":[{"class_id":"c1","effective_cap":1},{"class_id":"c2","effective_cap":1}]}],
 "entries":[
   {"no":1,"group":"g1","position":"havuz","family_no":10,"together":true,"tier":1,"class_pref":"ayni"},
   {"no":2,"group":"g1","position":"havuz","family_no":10,"together":true,"tier":1,"class_pref":"ayni"}
 ]}
$j$::jsonb, '{"se":{"1":false,"2":false}}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"tiers":[{"group":"g1","index":0,"tickets":[]},{"group":"g1","index":1,"tickets":[[1,2]]}],
 "unmet":[{"kind":"kapasite_bolme","group":"g1","candidate_no":1,"other_candidate_no":null},
          {"kind":"kapasite_bolme","group":"g1","candidate_no":2,"other_candidate_no":null}],
 "constraint_relaxed":[{"rule":"kapasite_bolme","group":"g1","family_no":"10"}],
 "results":[{"kind":"kura","rank":1,"group":"g1","outcome":"placed","class_id":"c1","candidate_no":1},
            {"kind":"kura","rank":2,"group":"g1","outcome":"placed","class_id":"c2","candidate_no":2}],
 "assigned":[{"group":"g1","classes":[{"count":1,"class_id":"c1","se_count":0},{"count":1,"class_id":"c2","se_count":0}]}],
 "waitlisted":[], "result_hash":"8130a3a3935d10cca5ae8caef6bdc0849f1921730f192ccbbe13fcfa38b2e783",
 "unmet_summary":[{"ayni":0,"ayri":0,"group":"g1","aile_ayri":0,"aile_bolundu":0,"tercih_sinif":0,"kapasite_bolme":2,"aile_gruplar_arasi":0,"kaynastirma_tavani":0}],
 "assignment_hash":"fed0207f81667946285bf6b93d5b96d2534dcecb3d6db71a363937abfa657725"}
$j$::jsonb,
  'V7-3: aile ''ayni'' birimi hiçbir sınıfa TOPTAN sığmaz → BÖLÜNÜR (kapasite_bolme + 2 unmet)');                -- 90

-- V7-4a: aile 'ayri' üyeleri (family_no=20) TEK sınıfa (seçenek yok)
-- FORCE-birlikte → 3000 terimi tetiklenir, seçim yine de tek sınıfa
-- (zorunlu) → constraint_relaxed aile_ayri + unmet aile_ayri.
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":2},
 "groups":[{"key":"g1","quota":2,"reserve_count":0,"classes":[{"class_id":"c1","effective_cap":20}]}],
 "entries":[
   {"no":1,"group":"g1","position":"havuz","family_no":20,"together":false,"tier":1,"class_pref":"ayri"},
   {"no":2,"group":"g1","position":"havuz","family_no":20,"together":false,"tier":1,"class_pref":"ayri"}
 ]}
$j$::jsonb, '{"se":{"1":false,"2":false}}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"tiers":[{"group":"g1","index":0,"tickets":[]},{"group":"g1","index":1,"tickets":[[1],[2]]}],
 "unmet":[{"kind":"aile_ayri","group":"g1","candidate_no":2,"other_candidate_no":1}],
 "constraint_relaxed":[{"rule":"aile_ayri","group":"g1","family_no":"20"}],
 "results":[{"kind":"kura","rank":1,"group":"g1","outcome":"placed","class_id":"c1","candidate_no":1},
            {"kind":"kura","rank":2,"group":"g1","outcome":"placed","class_id":"c1","candidate_no":2}],
 "assigned":[{"group":"g1","classes":[{"count":2,"class_id":"c1","se_count":0}]}],
 "waitlisted":[], "result_hash":"8130a3a3935d10cca5ae8caef6bdc0849f1921730f192ccbbe13fcfa38b2e783",
 "unmet_summary":[{"ayni":0,"ayri":0,"group":"g1","aile_ayri":1,"aile_bolundu":0,"tercih_sinif":0,"kapasite_bolme":0,"aile_gruplar_arasi":0,"kaynastirma_tavani":0}],
 "assignment_hash":"174073f77d55f76d8a7f4e0e322f4a67b54dd01987af9902e97cbe7f9f5d3e3e"}
$j$::jsonb,
  'V7-4a: ''ayri'' aile üyeleri TEK sınıfa zorlanır → 3000 terimi + constraint_relaxed/unmet aile_ayri');        -- 91

-- V7-4b: aynı aile (family_no=20, 'ayri'), İKİ sınıf VARKEN — 3000 terimi
-- ikinci üyeyi FARKLI sınıfa YÖNLENDİRİR (steering), unmet/relaxed HİÇ
-- üretilmez (ceza kaçınılarak).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":2},
 "groups":[{"key":"g1","quota":2,"reserve_count":0,
   "classes":[{"class_id":"c1","effective_cap":20},{"class_id":"c2","effective_cap":20}]}],
 "entries":[
   {"no":1,"group":"g1","position":"havuz","family_no":20,"together":false,"tier":1,"class_pref":"ayri"},
   {"no":2,"group":"g1","position":"havuz","family_no":20,"together":false,"tier":1,"class_pref":"ayri"}
 ]}
$j$::jsonb, '{"se":{"1":false,"2":false}}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"tiers":[{"group":"g1","index":0,"tickets":[]},{"group":"g1","index":1,"tickets":[[1],[2]]}],
 "unmet":[], "constraint_relaxed":[],
 "results":[{"kind":"kura","rank":1,"group":"g1","outcome":"placed","class_id":"c1","candidate_no":1},
            {"kind":"kura","rank":2,"group":"g1","outcome":"placed","class_id":"c2","candidate_no":2}],
 "assigned":[{"group":"g1","classes":[{"count":1,"class_id":"c1","se_count":0},{"count":1,"class_id":"c2","se_count":0}]}],
 "waitlisted":[], "result_hash":"8130a3a3935d10cca5ae8caef6bdc0849f1921730f192ccbbe13fcfa38b2e783",
 "unmet_summary":[{"ayni":0,"ayri":0,"group":"g1","aile_ayri":0,"aile_bolundu":0,"tercih_sinif":0,"kapasite_bolme":0,"aile_gruplar_arasi":0,"kaynastirma_tavani":0}],
 "assignment_hash":"fed0207f81667946285bf6b93d5b96d2534dcecb3d6db71a363937abfa657725"}
$j$::jsonb,
  'V7-4b: ''ayri'' aile üyeleri (2 sınıf VARKEN) 3000 terimiyle FARKLI sınıflara YÖNLENDİRİLİR');                -- 92

-- V7-5a: 'ayni' talep AYNI grupta — c1 dolu (cap=1, cand1 zaten orada) →
-- cand2 c1'e SIĞAMAZ, c2'ye zorlanır → talep KARŞILANAMAZ → unmet ayni.
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":false,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":2},
 "groups":[{"key":"g1","quota":2,"reserve_count":0,
   "classes":[{"class_id":"c1","effective_cap":1},{"class_id":"c2","effective_cap":20}]}],
 "entries":[
   {"no":1,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"},
   {"no":2,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"}
 ],
 "requests":[{"no":1,"other_no":2,"kind":"ayni"}]}
$j$::jsonb, '{"se":{"1":false,"2":false}}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"tiers":[{"group":"g1","index":0,"tickets":[]},{"group":"g1","index":1,"tickets":[]}],
 "unmet":[{"kind":"ayni","group":"g1","candidate_no":2,"other_candidate_no":1}],
 "constraint_relaxed":[],
 "results":[{"kind":"dogrudan","rank":1,"group":"g1","outcome":"placed","class_id":"c1","candidate_no":1},
            {"kind":"dogrudan","rank":2,"group":"g1","outcome":"placed","class_id":"c2","candidate_no":2}],
 "assigned":[{"group":"g1","classes":[{"count":1,"class_id":"c1","se_count":0},{"count":1,"class_id":"c2","se_count":0}]}],
 "waitlisted":[], "result_hash":"6c3633c732959830c97575b263872a58ef1abe0c640cc278d687925d11bad0e1",
 "unmet_summary":[{"ayni":1,"ayri":0,"group":"g1","aile_ayri":0,"aile_bolundu":0,"tercih_sinif":0,"kapasite_bolme":0,"aile_gruplar_arasi":0,"kaynastirma_tavani":0}],
 "assignment_hash":"fed0207f81667946285bf6b93d5b96d2534dcecb3d6db71a363937abfa657725"}
$j$::jsonb,
  'V7-5a: 1000 terimi — aynı grupta ''ayni'' talep karşılanamaz (c1 dolu) → unmet ayni');                        -- 93

-- V7-5b: 'ayni' talep GRUP DIŞI (no=1∈g1, no=2∈g2) — E14 nedeniyle asla
-- karşılaştırılamaz → unmet aile_gruplar_arasi (no''nun grubu g1'e); YANLIŞ
-- bir 'ayni' unmet ÜRETİLMEZ (v_assigned GLOBAL harita, grup filtresi
-- olmasa spurious 'ayni' üretirdi — düzeltme bu testle KANITLANIR).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":false,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":2},
 "groups":[
   {"key":"g1","quota":1,"reserve_count":0,"classes":[{"class_id":"c1","effective_cap":20}]},
   {"key":"g2","quota":1,"reserve_count":0,"classes":[{"class_id":"c2","effective_cap":20}]}
 ],
 "entries":[
   {"no":1,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"},
   {"no":2,"group":"g2","position":"dogrudan","together":false,"class_pref":"farketmez"}
 ],
 "requests":[{"no":1,"other_no":2,"kind":"ayni"}]}
$j$::jsonb, '{"se":{"1":false,"2":false}}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"tiers":[{"group":"g1","index":0,"tickets":[]},{"group":"g1","index":1,"tickets":[]},
          {"group":"g2","index":0,"tickets":[]},{"group":"g2","index":1,"tickets":[]}],
 "unmet":[{"kind":"aile_gruplar_arasi","group":"g1","candidate_no":1,"other_candidate_no":2}],
 "constraint_relaxed":[],
 "results":[{"kind":"dogrudan","rank":1,"group":"g1","outcome":"placed","class_id":"c1","candidate_no":1},
            {"kind":"dogrudan","rank":1,"group":"g2","outcome":"placed","class_id":"c2","candidate_no":2}],
 "assigned":[{"group":"g1","classes":[{"count":1,"class_id":"c1","se_count":0}]},
             {"group":"g2","classes":[{"count":1,"class_id":"c2","se_count":0}]}],
 "waitlisted":[], "result_hash":"6fdf6030ef077a2c470aa544dd95f11346c1d7850f8dce947144baef0a6be02f",
 "unmet_summary":[{"ayni":0,"ayri":0,"group":"g1","aile_ayri":0,"aile_bolundu":0,"tercih_sinif":0,"kapasite_bolme":0,"aile_gruplar_arasi":1,"kaynastirma_tavani":0},
                  {"ayni":0,"ayri":0,"group":"g2","aile_ayri":0,"aile_bolundu":0,"tercih_sinif":0,"kapasite_bolme":0,"aile_gruplar_arasi":0,"kaynastirma_tavani":0}],
 "assignment_hash":"cd81f9904d77a258f72796e8d4e72e250c54ab0c9909fc18bfd5c76eb5669e1c"}
$j$::jsonb,
  'V7-5b: grup dışı ''ayni'' talep → unmet aile_gruplar_arasi YALNIZ (spurious ''ayni'' YOK — bug düzeltmesi kanıtı)'); -- 94

-- V7-6: pref_classes 300 terimi — cand1 c2 istiyor ama c2 kapasitesi 0
-- (kapanmış şube) → c1'e ZORLANIR → unmet tercih_sinif.
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":false,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":2},
 "groups":[{"key":"g1","quota":1,"reserve_count":0,
   "classes":[{"class_id":"c1","effective_cap":20},{"class_id":"c2","effective_cap":0}]}],
 "entries":[
   {"no":1,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez","pref_classes":["c2"]}
 ]}
$j$::jsonb, '{"se":{"1":false}}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"tiers":[{"group":"g1","index":0,"tickets":[]},{"group":"g1","index":1,"tickets":[]}],
 "unmet":[{"kind":"tercih_sinif","group":"g1","candidate_no":1,"other_candidate_no":null}],
 "constraint_relaxed":[],
 "results":[{"kind":"dogrudan","rank":1,"group":"g1","outcome":"placed","class_id":"c1","candidate_no":1}],
 "assigned":[{"group":"g1","classes":[{"count":1,"class_id":"c1","se_count":0},{"count":0,"class_id":"c2","se_count":0}]}],
 "waitlisted":[], "result_hash":"d4829e719710504f55e589cdc6abe67424563f99c744d376ef7e4931aa1a2ca0",
 "unmet_summary":[{"ayni":0,"ayri":0,"group":"g1","aile_ayri":0,"aile_bolundu":0,"tercih_sinif":1,"kapasite_bolme":0,"aile_gruplar_arasi":0,"kaynastirma_tavani":0}],
 "assignment_hash":"ba517f846c3439df4b3d2f796ce8fe804a9a25a54cab1ae71802d4ff5f9d7f31"}
$j$::jsonb,
  'V7-6: 300 terimi — pref_classes''teki sınıf kapalı (cap=0) → c1''e zorlanır → unmet tercih_sinif');          -- 95

-- V7-7: eşitlik kırma — iki ÖZDEŞ sınıf (skor eşit) → classes DİZİ SIRASI
-- kazanır (cA, cB DEĞİL — katı `<` karşılaştırma İLK minimumu korur).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":false,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":2},
 "groups":[{"key":"g1","quota":1,"reserve_count":0,
   "classes":[{"class_id":"cA","effective_cap":20},{"class_id":"cB","effective_cap":20}]}],
 "entries":[{"no":1,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"}]}
$j$::jsonb, '{"se":{"1":false}}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"tiers":[{"group":"g1","index":0,"tickets":[]},{"group":"g1","index":1,"tickets":[]}],
 "unmet":[], "constraint_relaxed":[],
 "results":[{"kind":"dogrudan","rank":1,"group":"g1","outcome":"placed","class_id":"cA","candidate_no":1}],
 "assigned":[{"group":"g1","classes":[{"count":1,"class_id":"cA","se_count":0},{"count":0,"class_id":"cB","se_count":0}]}],
 "waitlisted":[], "result_hash":"d4829e719710504f55e589cdc6abe67424563f99c744d376ef7e4931aa1a2ca0",
 "unmet_summary":[{"ayni":0,"ayri":0,"group":"g1","aile_ayri":0,"aile_bolundu":0,"tercih_sinif":0,"kapasite_bolme":0,"aile_gruplar_arasi":0,"kaynastirma_tavani":0}],
 "assignment_hash":"2319baefbfc812c7a35e74cd8f9da07f18ab9aa570cf6b411ae9335a99d32269"}
$j$::jsonb,
  'V7-7: eşitlik kırma — özdeş skorda classes dizi SIRASI kazanır (cA, cB DEĞİL)');                              -- 96

-- V7-8: kapasite_asimi savunmasının ULAŞILMAZLIĞI — GEÇERLİ senaryoda
-- (Σeffective_cap=4=quota, 4 tekil aday) hiçbir birim "hiç sığmıyor"
-- durumuna DÜŞMEZ; constraint_relaxed BOŞ kalır (raise/relax OLMADAN biter).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":false,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":2},
 "groups":[{"key":"g1","quota":4,"reserve_count":0,
   "classes":[{"class_id":"c1","effective_cap":2},{"class_id":"c2","effective_cap":2}]}],
 "entries":[
   {"no":1,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"},
   {"no":2,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"},
   {"no":3,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"},
   {"no":4,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"}
 ]}
$j$::jsonb, '{"se":{"1":false,"2":false,"3":false,"4":false}}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"tiers":[{"group":"g1","index":0,"tickets":[]},{"group":"g1","index":1,"tickets":[]}],
 "unmet":[], "constraint_relaxed":[],
 "results":[{"kind":"dogrudan","rank":1,"group":"g1","outcome":"placed","class_id":"c1","candidate_no":1},
            {"kind":"dogrudan","rank":2,"group":"g1","outcome":"placed","class_id":"c2","candidate_no":2},
            {"kind":"dogrudan","rank":3,"group":"g1","outcome":"placed","class_id":"c1","candidate_no":3},
            {"kind":"dogrudan","rank":4,"group":"g1","outcome":"placed","class_id":"c2","candidate_no":4}],
 "assigned":[{"group":"g1","classes":[{"count":2,"class_id":"c1","se_count":0},{"count":2,"class_id":"c2","se_count":0}]}],
 "waitlisted":[], "result_hash":"6b0f9462e0eb6404861c304c3715eabc051982e381d2bc8f5b681ec4d23bcdd8",
 "unmet_summary":[{"ayni":0,"ayri":0,"group":"g1","aile_ayri":0,"aile_bolundu":0,"tercih_sinif":0,"kapasite_bolme":0,"aile_gruplar_arasi":0,"kaynastirma_tavani":0}],
 "assignment_hash":"43a37c16a360bc3204d835b7e07f7db53ed3e129aa7ff0559124d42ef643bb89"}
$j$::jsonb,
  'V7-8: kapasite_asimi savunması GEÇERLİ senaryoda ULAŞILMAZ (Σcap=quota, constraint_relaxed BOŞ)');            -- 97

-- V7-bonus: 5000×[se_after>inclusion_max] terimi (kaynastirma_tavani) —
-- inclusion_max=1, iki SE=true aday TEK sınıfa zorlanır (2. aday se_after=2
-- >1'i tetikler; yalnız BU birimin SE üyesi için unmet üretilir).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":false,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":1},
 "groups":[{"key":"g1","quota":2,"reserve_count":0,"classes":[{"class_id":"c1","effective_cap":20}]}],
 "entries":[
   {"no":1,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"},
   {"no":2,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"}
 ]}
$j$::jsonb, '{"se":{"1":true,"2":true}}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"tiers":[{"group":"g1","index":0,"tickets":[]},{"group":"g1","index":1,"tickets":[]}],
 "unmet":[{"kind":"kaynastirma_tavani","group":"g1","candidate_no":2,"other_candidate_no":null}],
 "constraint_relaxed":[{"rule":"kaynastirma_tavani","group":"g1","family_no":null}],
 "results":[{"kind":"dogrudan","rank":1,"group":"g1","outcome":"placed","class_id":"c1","candidate_no":1},
            {"kind":"dogrudan","rank":2,"group":"g1","outcome":"placed","class_id":"c1","candidate_no":2}],
 "assigned":[{"group":"g1","classes":[{"count":2,"class_id":"c1","se_count":2}]}],
 "waitlisted":[], "result_hash":"6c3633c732959830c97575b263872a58ef1abe0c640cc278d687925d11bad0e1",
 "unmet_summary":[{"ayni":0,"ayri":0,"group":"g1","aile_ayri":0,"aile_bolundu":0,"tercih_sinif":0,"kapasite_bolme":0,"aile_gruplar_arasi":0,"kaynastirma_tavani":1}],
 "assignment_hash":"174073f77d55f76d8a7f4e0e322f4a67b54dd01987af9902e97cbe7f9f5d3e3e"}
$j$::jsonb,
  'V7-bonus: 5000 terimi (kaynastirma_tavani) — se_after>inclusion_max → constraint_relaxed+unmet (yalnız SE üye)'); -- 98

-- V7-9: secrets''siz çağrı → dağıtım alanları (assigned/constraint_relaxed/
-- unmet/unmet_summary/assignment_hash, results[].class_id) HİÇ YAZILMAZ;
-- çekiliş alanları BÖLÜM G V5c ile BİT-BİT AYNI (Görev 4 literalleriyle
-- AYNI vektör, secrets=null).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":false,"priority_tiers":[]},
 "groups":[{"key":"g1","quota":3,"reserve_count":0}],
 "entries":[
   {"no":1,"group":"g1","position":"dogrudan","together":false},
   {"no":2,"group":"g1","position":"dogrudan","together":false},
   {"no":3,"group":"g1","position":"havuz","together":false,"tier":1}
 ]}
$j$::jsonb, null::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"results":[{"group":"g1","rank":1,"candidate_no":1,"outcome":"placed","kind":"dogrudan"},
            {"group":"g1","rank":2,"candidate_no":2,"outcome":"placed","kind":"dogrudan"},
            {"group":"g1","rank":3,"candidate_no":3,"outcome":"placed","kind":"kura"}],
 "waitlisted":[], "result_hash":"6bb6bd33f7002449cb4d7b9f4fb0d02b5dc5158cb02fc75dd32989955de63073",
 "tiers":[{"group":"g1","index":0,"tickets":[]},{"group":"g1","index":1,"tickets":[[3]]}]}
$j$::jsonb,
  'V7-9: secrets''siz çağrı → dağıtım alanları YOK, çekiliş BÖLÜM G V5c ile bit-bit AYNI (Görev 4 literali)');   -- 99

-- V7-10: p_secrets.se VAR ama placed aday no=2 için anahtar EKSİK → sessiz
-- false VARSAYIMI YASAK (kontrolör eki (e)) → gecersiz_payload.
select throws_ok(
  $$select public.lottery_engine(
    '{"rules":{"family_unit":false,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":2},
      "groups":[{"key":"g1","quota":2,"reserve_count":0,"classes":[{"class_id":"c1","effective_cap":20}]}],
      "entries":[
        {"no":1,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"},
        {"no":2,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"}
      ]}'::jsonb,
    '{"se":{"1":false}}'::jsonb,
    '\x00'::bytea)$$,
  'P0001', 'gecersiz_payload',
  'V7-10: p_secrets.se icinde placed aday no=2 icin anahtar EKSIK → gecersiz_payload (sessiz false yasak)');    -- 100

-- V7-11: assignment_hash sabit vektörü — el yapımı 2-aday/2-sınıf senaryosu
-- (V7-2/V7-4b ile AYNI assigned çıktısı). g41_assignment_text metni + sha256
-- İKİ BAĞIMSIZ hesapla (Node crypto: task-5-report.md) doğrulandı.
select is(
  public.g41_assignment_text($j$
[
  {"group":"g1","rank":1,"candidate_no":1,"outcome":"placed","kind":"dogrudan","class_id":"c1"},
  {"group":"g1","rank":2,"candidate_no":2,"outcome":"placed","kind":"dogrudan","class_id":"c2"}
]
$j$::jsonb),
  'g1|1|1|c1' || E'\n' || 'g1|2|2|c2',
  'V7-11a: g41_assignment_text §5.4 md.6 satır biçimi AYNEN — sabit vektör');                                    -- 101

select is(
  encode(digest(public.g41_assignment_text($j$
[
  {"group":"g1","rank":1,"candidate_no":1,"outcome":"placed","kind":"dogrudan","class_id":"c1"},
  {"group":"g1","rank":2,"candidate_no":2,"outcome":"placed","kind":"dogrudan","class_id":"c2"}
]
$j$::jsonb), 'sha256'), 'hex'),
  'fed0207f81667946285bf6b93d5b96d2534dcecb3d6db71a363937abfa657725',
  'V7-11b: assignment_hash = sha256(g41_assignment_text(...)) — Node crypto ile bağımsız çapraz doğrulandı');    -- 102

-- Determinizm: AYNI payload+secrets+mix_seed → İKİ AYRI çağrı BİT-BİT aynı
-- jsonb (assignment_hash DAHİL — dağıtım da immutable/deterministik).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":2},
 "groups":[{"key":"g1","quota":2,"reserve_count":0,
   "classes":[{"class_id":"c1","effective_cap":20},{"class_id":"c2","effective_cap":20}]}],
 "entries":[
   {"no":1,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1,"class_pref":"ayni"},
   {"no":2,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1,"class_pref":"ayni"}
 ]}
$j$::jsonb, '{"se":{"1":false,"2":false}}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":2},
 "groups":[{"key":"g1","quota":2,"reserve_count":0,
   "classes":[{"class_id":"c1","effective_cap":20},{"class_id":"c2","effective_cap":20}]}],
 "entries":[
   {"no":1,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1,"class_pref":"ayni"},
   {"no":2,"group":"g1","position":"havuz","family_no":1,"together":true,"tier":1,"class_pref":"ayni"}
 ]}
$j$::jsonb, '{"se":{"1":false,"2":false}}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  'determinizm (dağıtım): aynı payload+secrets+mix_seed → iki çağrı bit-bit AYNI jsonb (assignment_hash dahil)'); -- 103

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM K — G41 Görev 5 düzeltme turu 1 (kontrolör incelemesi): B1 yetim
-- talep referansı, B5 yinelenen class_id, B2 skor-toplama AYIRT EDİCİ
-- vektörü.
-- ════════════════════════════════════════════════════════════════════

-- V7-12 (B1): requests[]'te no=2 payload.entries'te YOK (yetim referans) →
-- gecersiz_payload (ÖNCEDEN sessizce yok sayılıyordu).
select throws_ok(
  $$select public.lottery_engine(
    '{"rules":{"family_unit":false,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":2},
      "groups":[{"key":"g1","quota":1,"reserve_count":0,"classes":[{"class_id":"c1","effective_cap":20}]}],
      "entries":[
        {"no":1,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"}
      ],
      "requests":[{"no":1,"other_no":2,"kind":"ayni"}]}'::jsonb,
    '{"se":{"1":false}}'::jsonb,
    '\x00'::bytea)$$,
  'P0001', 'gecersiz_payload',
  'V7-12 (B1): requests[] other_no=2 payload.entries''te YOK → gecersiz_payload (yetim referans sessizce yok sayılmaz)'); -- 104

-- V7-13 (B5): grup g1'in classes dizisinde class_id="c1" İKİ KEZ (yinelenen)
-- → gecersiz_payload (E14 kilitte zaten yasak; motor tablo okumadığından
-- kendi kapısını taşır).
select throws_ok(
  $$select public.lottery_engine(
    '{"rules":{"family_unit":false,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":2},
      "groups":[{"key":"g1","quota":1,"reserve_count":0,
        "classes":[{"class_id":"c1","effective_cap":20},{"class_id":"c1","effective_cap":10}]}],
      "entries":[
        {"no":1,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"}
      ]}'::jsonb,
    '{"se":{"1":false}}'::jsonb,
    '\x00'::bytea)$$,
  'P0001', 'gecersiz_payload',
  'V7-13 (B5): grup g1 classes''te class_id="c1" yinelenmiş → gecersiz_payload'); -- 105

-- V7-14 (B2, kontrolör kararı — AYIRT EDİCİ vektör): çok-üyeli (3+2) iki
-- aile birimi. Aile A (no 1-3, SE=true×3, tier=0 → İLK işlenir) boş
-- durumda simetrik tie-break ile cA'ya yerleşir (cA count=3,se=3).
-- Grup toplam SE=3, |classes|=2 → se_ideal=ceil(3/2)=2. Aile B (no 4-5,
-- SE=false, tier=1 → SONRA işlenir, pref_classes=["cB"]):
--   cA: se_after=3, |3-2|=1→500; count_after=5; pref (Σ, 2 üye×300=600
--       çünkü hiçbiri cA'yı istemiyor) → toplam=500+600+5=1105
--   cB: se_after=0, |0-2|=2→1000; count_after=2; pref=0 (cB istenen) →
--       toplam=1000+0+2=1002
-- Σ (1002<1105) → aile B cB'ye gider (tercihi KORUNUR). 0/1 (flat, TEK
-- 300) yorumuyla cA=500+300+5=805<1002 OLURDU → aile B YANLIŞLIKLA cA'ya
-- giderdi (tercihi İHLAL EDİLİRDİ) — bu senaryo iki yorumu AYIRT EDER.
-- assignment_hash Node crypto ile BAĞIMSIZ çapraz doğrulandı (task-5-report.md).
select is(
  public.lottery_engine($j$
{"rules":{"family_unit":true,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":10},
 "groups":[{"key":"g1","quota":5,"reserve_count":0,
   "classes":[{"class_id":"cA","effective_cap":20},{"class_id":"cB","effective_cap":20}]}],
 "entries":[
   {"no":1,"group":"g1","position":"havuz","family_no":100,"together":true,"tier":0,"class_pref":"ayni"},
   {"no":2,"group":"g1","position":"havuz","family_no":100,"together":true,"tier":0,"class_pref":"ayni"},
   {"no":3,"group":"g1","position":"havuz","family_no":100,"together":true,"tier":0,"class_pref":"ayni"},
   {"no":4,"group":"g1","position":"havuz","family_no":200,"together":true,"tier":1,"class_pref":"ayni","pref_classes":["cB"]},
   {"no":5,"group":"g1","position":"havuz","family_no":200,"together":true,"tier":1,"class_pref":"ayni","pref_classes":["cB"]}
 ]}
$j$::jsonb, '{"se":{"1":true,"2":true,"3":true,"4":false,"5":false}}'::jsonb, '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea),
  $j$
{"tiers":[{"group":"g1","index":0,"tickets":[[1,2,3]]},{"group":"g1","index":1,"tickets":[[4,5]]}],
 "unmet":[], "constraint_relaxed":[],
 "results":[{"kind":"kura","rank":1,"group":"g1","outcome":"placed","class_id":"cA","candidate_no":1},
            {"kind":"kura","rank":2,"group":"g1","outcome":"placed","class_id":"cA","candidate_no":2},
            {"kind":"kura","rank":3,"group":"g1","outcome":"placed","class_id":"cA","candidate_no":3},
            {"kind":"kura","rank":4,"group":"g1","outcome":"placed","class_id":"cB","candidate_no":4},
            {"kind":"kura","rank":5,"group":"g1","outcome":"placed","class_id":"cB","candidate_no":5}],
 "assigned":[{"group":"g1","classes":[{"count":3,"class_id":"cA","se_count":3},{"count":2,"class_id":"cB","se_count":0}]}],
 "waitlisted":[], "result_hash":"a3db54e3fa31dbfbe61768a4e2e61c4c2298b041375a143754a479272883761e",
 "unmet_summary":[{"ayni":0,"ayri":0,"group":"g1","aile_ayri":0,"aile_bolundu":0,"tercih_sinif":0,"kapasite_bolme":0,"aile_gruplar_arasi":0,"kaynastirma_tavani":0}],
 "assignment_hash":"7aa6bec8d2ebf1905e813464db1a2fdbc3e8093a4e926c6c71cafce50d853209"}
$j$::jsonb,
  'V7-14 (B2): 300 Σ (600) 500 SE terimiyle yarışıp aile B''yi cB''ye YÖNLENDİRİR (flat 300 olsaydı cA''ya giderdi)'); -- 106

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM L — G41 Görev 5 düzeltme turu 2 (kontrolör incelemesi): B8 grup
-- kapasite değişmezi kapısı.
-- ════════════════════════════════════════════════════════════════════

-- V7-15 (B8): incelemenin senaryosu AYNEN — 2 aday (dogrudan, tekil),
-- TEK sınıf effective_cap=1 (Σcap=1 < placed=2) → ÖNCEDEN bu, tekil-birim
-- savunma dalını (kapasite_asimi) SESSİZCE tetikleyip bir adayı gevşetme
-- olayı OLMADAN sınıfa tıkıştırırdı; artık dağıtım BAŞLAMADAN, grup başına
-- DEĞİŞMEZ kapısında gecersiz_payload.
select throws_ok(
  $$select public.lottery_engine(
    '{"rules":{"family_unit":false,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":2},
      "groups":[{"key":"g1","quota":2,"reserve_count":0,"classes":[{"class_id":"c1","effective_cap":1}]}],
      "entries":[
        {"no":1,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"},
        {"no":2,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"}
      ]}'::jsonb,
    '{"se":{"1":false,"2":false}}'::jsonb,
    '\x00'::bytea)$$,
  'P0001', 'gecersiz_payload',
  'V7-15 (B8): grup g1 Σeffective_cap=1 < placed=2 → gecersiz_payload (kapasite_asimi savunma dalı artık dağıtım başlamadan engellenir)'); -- 107

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM M — G41 Görev 7 kontrolör eki (iii, Task6-B1 takibi) — ÇOK-TALEPLİ
-- ADAY SIRA VEKTÖRÜ. `v_requests_by_no` kurulumu (20260829130000:703-717)
-- `jsonb_agg(req)` çağrısında AÇIK `order by` TAŞIMAZ — bu BİLİNÇLİ bir
-- fragilite (Görev 9'un motor-bitişik draw RPC'sinde ele alınacak); bu
-- vektör BUGÜNKÜ ampirik davranışı PİNLER (TS ikizinin — `payload.requests`
-- dizisini basit push ile biriktiren, dolayısıyla GARANTİLİ payload-sıralı —
-- davranışıyla BUGÜN eşleşiyor). Senaryo: no=5'in İKİ 'ayni' talebi VAR
-- (no=1'e ve no=3'e); no=1/no=3 ÖNCE işlenir (rank1/2, pref_classes ile
-- deterministik c1/c3'e yönlendirilir), no=5 EN SON işlenir (rank3) ve
-- yalnız c2 kalır — BÖYLECE no=5'in İKİ talebi de KENDİ işlenme sırasında,
-- HER İKİ karşı taraf da ZATEN atanmışken değerlendirilir (aksi halde
-- talepler FARKLI adayların işlenme turlarına dağılır, "aynı adayın 2
-- talebi" senaryosu kurulamazdı). Sapma olursa (Postgres sürüm/plan
-- değişikliği) bu test KIRMIZI olur — sinyal budur.
select is(
  public.lottery_engine(
    '{"rules":{"family_unit":false,"priority_tiers":[],"balance":{"gender":false,"age":false},"inclusion_max_per_class":2},
      "groups":[{"key":"g1","quota":3,"reserve_count":0,
        "classes":[{"class_id":"c1","effective_cap":1},{"class_id":"c2","effective_cap":1},{"class_id":"c3","effective_cap":1}]}],
      "entries":[
        {"no":1,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez","pref_classes":["c1"]},
        {"no":3,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez","pref_classes":["c3"]},
        {"no":5,"group":"g1","position":"dogrudan","together":false,"class_pref":"farketmez"}
      ],
      "requests":[{"no":5,"other_no":1,"kind":"ayni"},{"no":5,"other_no":3,"kind":"ayni"}]}'::jsonb,
    '{"se":{"1":false,"3":false,"5":false}}'::jsonb,
    '\x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'::bytea
  ) -> 'unmet',
  '[{"kind":"ayni","group":"g1","candidate_no":5,"other_candidate_no":1},
    {"kind":"ayni","group":"g1","candidate_no":5,"other_candidate_no":3}]'::jsonb,
  'V7-16 (Görev 7, iii): no=5''in IKI talebi (other_no=1, sonra other_no=3) unmet''te AYNI (PAYLOAD) sirada — bugunku SQL davranisi pinlendi'); -- 108

select * from finish();
rollback;

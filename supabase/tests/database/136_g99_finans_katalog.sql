-- G99 Koşu A — finance_items (gelir/gider kalem kataloğu) tablosu, sistem
-- tohumu, yeni-okul trigger'ı, RLS + grant duruşu ve save_finance_item RPC'si.
-- Kaynak migration: 20261001100000_g99_finans_kalem_katalogu.sql. İskelet:
-- 100_g45_evrak_katalog.sql (tohum/trigger/RLS sayımları + katalog RPC kapıları)
-- + 81_g30_gelir.sql (set_config rol geçişi, audit exists kalıbı).
--
-- UUID öneki (dosya no 36): org A36 36101010-…-101011 (yalnız owner;
-- accounting / teacher / parent üyelikleri Y5-4b'de kalktı), org B36 …-101012
-- (yalnız owner), org C36 …-101013 (trigger kanıtı + doğrudan CHECK denemeleri).
-- Kullanıcılar aaaaaa36…(owner A)/eeeeee36…(owner B). finance_items kampüssüzdür —
-- lokasyon fikstürü YOK.
--
-- ⚠ DB'de seed okulu da var: postgres bağlamındaki HER sayım organization_id
-- süzgeçlidir. Sistem kalemleri org insert trigger'ı ile gelir — fikstürde
-- elle INSERT EDİLMEZ (PK çakışırdı). Oluşturma yapan her save_finance_item
-- çağrısı `ozel-N` sırasını ilerletir; K4 pozitif ikizleri mümkün olduğunca
-- GÜNCELLEME dalında (sistem kalemi üstünde) kuruldu, oluşturmalar sırayla
-- ozel-1 (gider), ozel-2 (gider), ozel-3 (gelir, 100. kalem), ozel-4 (gider).
--
-- K4 (sahte-yeşil) kuralı BAĞLAYICI: her negatif assert'in AYNI dosyada
-- pozitif ikizi var; her sayaç en az bir fikstür satırıyla > 0 kanıtlanır.

begin;
create extension if not exists pgtap with schema extensions;
select plan(109); -- Y5-4b: 115→109 — 24, 25, 26, 45, 46, 50 (accounting / teacher / parent) iddiaları ile üç rol dışı üyelik kalktı · Y2-2: 118→117 — "RPC: abonelik yok → abonelik_yok" iddiası kalktı (abonelik kapısı söküldü) · Y3-2a: 117→116 — yazma bekçisi tetikleyici varlık iddiası (#22) çıktı · Y3-4a: 116→115 — mfa_aal2_kapisi varlık iddiası (#21) düştü · Y5-3: 115→115 — accounting olumluları (#24 okuma, #50 kalem düzenleme) olumsuza çevrildi

-- ════════════════════════════════════════════════════════════════════
-- Kurulum
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa36-0000-0000-0000-000000000001','authenticated','authenticated','owner-a36@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeeeee36-0000-0000-0000-000000000001','authenticated','authenticated','owner-b36@test.local', now());

-- Her insert, org_default_finance_items trigger'ı ile 84 sistem kalemi doğurur.
insert into organizations (id, name, slug) values
  ('36101010-1010-1010-1010-101010101011','Okul A36','okul-a36-test'),
  ('36101010-1010-1010-1010-101010101012','Okul B36','okul-b36-test'),
  ('36101010-1010-1010-1010-101010101013','Okul C36','okul-c36-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('36101010-1010-1010-1010-101010101011','aaaaaa36-0000-0000-0000-000000000001','owner','active'),
  ('36101010-1010-1010-1010-101010101012','eeeeee36-0000-0000-0000-000000000001','owner','active');

-- ════════════════════════════════════════════════════════════════════
-- Yapı.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','finance_items','finance_items tablosu var');                                                 -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='finance_items'),
  true, 'finance_items RLS açık');                                                                                      -- 2
select col_is_pk('public','finance_items',array['organization_id','slug'],
  'birincil anahtar (organization_id, slug)');                                                                          -- 3
-- ════════════════════════════════════════════════════════════════════
-- Tohum — org A36'da (HİÇBİR kalem eklenmeden önce) 61 gider + 23
-- gelir sistem kalemi. K4: toplam 84 > 0 kanıtı sıfır-sayaçların ikizidir.
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int from finance_items
   where organization_id='36101010-1010-1010-1010-101010101011' and tur='gider'),
  61, 'tohum: org A36''da 61 gider kalemi');                                                                            -- 4
select is(
  (select count(*)::int from finance_items
   where organization_id='36101010-1010-1010-1010-101010101011' and tur='gelir'),
  23, 'tohum: org A36''da 23 gelir kalemi');                                                                            -- 5
select is(
  (select count(*)::int from finance_items
   where organization_id='36101010-1010-1010-1010-101010101011'),
  84, 'tohum: org A36 toplam 84 kalemle doğar (K4 sayaç ikizi)');                                                       -- 6
select is(
  (select count(*)::int from finance_items
   where organization_id='36101010-1010-1010-1010-101010101011' and sistem_turu=false),
  0, 'tohum: sistem_turu olmayan satır YOK (tamamı sistem kalemi)');                                                    -- 7
select is(
  (select count(*)::int from finance_items
   where organization_id='36101010-1010-1010-1010-101010101011' and aktif=false),
  0, 'tohum: pasif doğan satır YOK (tamamı aktif)');                                                                    -- 8
select is(
  (select count(*)::int from (
     select distinct tur, grup from finance_items
     where organization_id='36101010-1010-1010-1010-101010101011') g),
  23, 'tohum: 14 gider + 9 gelir = 23 grup temsil edilir');                                                             -- 9
select is(
  (select count(*)::int from (
     select tur, grup, min(sira) as ilk from finance_items
     where organization_id='36101010-1010-1010-1010-101010101011' group by tur, grup) g
   where g.ilk <> 10),
  0, 'tohum: her (tur, grup) sira 10''dan başlar');                                                                     -- 10
select results_eq(
  $$select grup, varsayilan_belge_turu, thp_kodu from finance_items
    where organization_id='36101010-1010-1010-1010-101010101011' and slug='elektrik'$$,
  $$values ('fatura-kira'::text, 'fatura'::text, '793'::text)$$,
  'tohum: elektrik → fatura-kira / fatura / 793');                                                                      -- 11
select results_eq(
  $$select grup, varsayilan_belge_turu, thp_kodu from finance_items
    where organization_id='36101010-1010-1010-1010-101010101011' and slug='egitim-ogretim-destegi'$$,
  $$values ('meb-destek'::text, 'dekont'::text, '602'::text)$$,
  'tohum: egitim-ogretim-destegi → meb-destek / dekont / 602');                                                         -- 12
select ok(
  (select aciklama like '%54/b%' from finance_items
   where organization_id='36101010-1010-1010-1010-101010101011' and slug='nakdi-bagis'),
  'tohum: nakdi-bagis açıklaması ÖÖKY 54/b uyarısını içerir');                                                          -- 13
select is(
  (select count(*)::int from finance_items
   where organization_id='36101010-1010-1010-1010-101010101011' and aciklama is not null),
  5, 'tohum: açıklama yalnız beş kalemde dolu (bağış üçlüsü + eğitim-öğretim desteği + materyal satışı)');               -- 14
select is(
  (select md5(string_agg(
      slug || '|' || tur || '|' || grup || '|' || etiket || '|' || coalesce(aciklama, '') || '|' ||
      varsayilan_belge_turu || '|' || coalesce(thp_kodu, '') || '|' || sira::text,
      chr(10) order by tur collate "C", grup collate "C", sira))
   from finance_items where organization_id='36101010-1010-1010-1010-101010101011'),
  '635e85c4ddf347d96025f5c41c975294',
  'tohum: 84 satırın tam içeriği (slug, tur, grup, etiket, açıklama, belge, THP, sıra) plandaki katalog tablosuyla BİREBİR (md5 özeti)');  -- 15
-- ════════════════════════════════════════════════════════════════════
-- Trigger: yeni okul (C36) 84 kalemle doğar. (K4 ikizi: aynı tohum A36 ve B36
-- için de geldi — aşağıdaki RLS bölümü.)
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int from finance_items
   where organization_id='36101010-1010-1010-1010-101010101013'),
  84, 'trigger: yeni okul (C36) insert''inde 84 sistem kalemi doğar');                                                  -- 16
select is(
  (select count(*)::int from pg_trigger
   where tgrelid='public.organizations'::regclass and tgname='org_default_finance_items' and not tgisinternal),
  1, 'org_default_finance_items trigger''ı organizations üzerinde kayıtlı');                                            -- 17
-- ════════════════════════════════════════════════════════════════════
-- Şema yardımcıları: indeks, updated_at trigger'ı, politika kümesi,
-- bekçiler.
-- ════════════════════════════════════════════════════════════════════
select is(
  (select count(*)::int from pg_indexes
   where schemaname='public' and tablename='finance_items' and indexname='finance_items_org_tur_idx'),
  1, 'finance_items_org_tur_idx indeksi var');                                                                          -- 18
select is(
  (select count(*)::int from pg_trigger
   where tgrelid='public.finance_items'::regclass and tgname='set_updated_at' and not tgisinternal),
  1, 'set_updated_at trigger''ı finance_items üzerinde');                                                               -- 19
select is(
  (select string_agg(policyname || ':' || cmd, ',' order by policyname) from pg_policies
   where schemaname='public' and tablename='finance_items'),
  'finance_items_staff_select:SELECT',
  'politika kümesi: yalnız staff SELECT; yazma politikası yok');                                                        -- 20
-- (21) mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numara boş kalır.
-- ════════════════════════════════════════════════════════════════════
-- RLS: rol + izolasyon. Okuma yalnız expense.manage rollerine
-- (owner/admin/accounting) açık; başka okulun kalemleri HİÇ görünmez.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa36-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from finance_items where organization_id='36101010-1010-1010-1010-101010101011'$$,
  array[84], 'RLS: owner A36 kendi okulunun 84 kalemini görür');                                                         -- 23
reset role;

-- 24 (accounting), 25 (teacher), 26 (parent) RLS negatifleri Y5-4b'de rol dışı
-- üyeliklerle birlikte kalktı (numaralar boş kalır).

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee36-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from finance_items where organization_id='36101010-1010-1010-1010-101010101012'$$,
  array[84], 'RLS: owner B36 KENDİ okulunun 84 kalemini görür (izolasyon simetrisi, K4 pozitif ikiz)');                  -- 27
select results_eq(
  $$select count(*)::int from finance_items where organization_id='36101010-1010-1010-1010-101010101011'$$,
  array[0], 'RLS: owner B36 org A36''nın kalemlerini GÖRMEZ (çapraz-kiracı izolasyon negatifi)');                        -- 28
reset role;

-- ════════════════════════════════════════════════════════════════════
-- Değişmezlik: authenticated doğrudan yazamaz (grant seviyesinde);
-- yazma yolu yalnız save_finance_item RPC'si. K4 pozitif ikizi: postgres
-- bağlamı INSERT yapabilir (aşağıdaki CHECK bölümü geçerli insert'i).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa36-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$insert into finance_items (organization_id, slug, tur, grup, etiket)
    values ('36101010-1010-1010-1010-101010101011','dogrudan-ekle','gider','diger','Doğrudan')$$,
  '42501', 'permission denied for table finance_items',
  'değişmezlik: owner bile finance_items''a doğrudan INSERT edemez');                                                    -- 29
select throws_ok(
  $$update finance_items set etiket='Elle' where organization_id='36101010-1010-1010-1010-101010101011' and slug='elektrik'$$,
  '42501', 'permission denied for table finance_items',
  'değişmezlik: owner bile finance_items''ı doğrudan UPDATE edemez');                                                    -- 30
select throws_ok(
  $$delete from finance_items where organization_id='36101010-1010-1010-1010-101010101011' and slug='elektrik'$$,
  '42501', 'permission denied for table finance_items',
  'değişmezlik: owner bile finance_items''tan doğrudan DELETE edemez (kalem silinmez)');                                 -- 31
reset role;

-- ════════════════════════════════════════════════════════════════════
-- Grant matrisi (G40 + UYARLAMA): authenticated yalnız SELECT;
-- anon hiçbir hak taşımaz; service_role'de DELETE YOK ama UPDATE VAR
-- (migration, pg_default_acl'nin verdiği tam hakkı bilinçli revoke eder).
-- ════════════════════════════════════════════════════════════════════
select is(
  has_table_privilege('authenticated','public.finance_items','SELECT'),
  true, 'grant: authenticated finance_items''ı SELECT edebilir (satırı RLS daraltır)');                                  -- 32
select is(
  has_table_privilege('authenticated','public.finance_items','INSERT'),
  false, 'grant: authenticated finance_items''a INSERT EDEMEZ (yazma yolu yalnız DEFINER RPC)');  -- 33
select is(
  (select count(*)::int from unnest(array['UPDATE','DELETE','TRUNCATE']) p
   where has_table_privilege('authenticated','public.finance_items', p)),
  0, 'grant: authenticated UPDATE/DELETE/TRUNCATE hakkı da taşımaz (SELECT ikizi yukarıda true)');                   -- 34
select is(
  has_table_privilege('anon','public.finance_items','SELECT'),
  false, 'grant: anon finance_items''ı SELECT edemez');                                                                  -- 35
select is(
  has_table_privilege('service_role','public.finance_items','UPDATE'),
  true, 'grant: service_role UPDATE edebilir (EF + yönetim işleri)');                                                    -- 36
select is(
  has_table_privilege('service_role','public.finance_items','DELETE'),
  false, 'grant: service_role DELETE EDEMEZ (kalem silinmez, pg_default_acl hakkı bilinçli revoke)');                    -- 37
select is(
  has_table_privilege('service_role','public.finance_items','TRUNCATE'),
  false, 'grant: service_role TRUNCATE EDEMEZ');                                                                         -- 38
-- ════════════════════════════════════════════════════════════════════
-- Fonksiyon ACL (G40 üçlü revoke) + search_path pini. K4 pozitif
-- ikizleri: save_finance_item authenticated/service_role'e AÇIK; iki
-- yardımcının çalıştığının kanıtı yukarıdaki trigger assert'idir (84 satır).
-- ════════════════════════════════════════════════════════════════════
select is(
  has_function_privilege('anon','public.save_finance_item(uuid, jsonb)','EXECUTE'),
  false, 'ACL: anon save_finance_item''ı ÇAĞIRAMAZ');                                                                   -- 39
select is(
  has_function_privilege('authenticated','public.save_finance_item(uuid, jsonb)','EXECUTE'),
  true, 'ACL: authenticated save_finance_item''ı çağırabilir (K4 pozitif ikizi)');                                        -- 40
select is(
  has_function_privilege('service_role','public.save_finance_item(uuid, jsonb)','EXECUTE'),
  true, 'ACL: service_role save_finance_item''ı çağırabilir');                                                           -- 41
select is(
  (select count(*)::int from unnest(array['anon','authenticated','service_role']) r
   where has_function_privilege(r,'public.create_default_finance_items_for(uuid)','EXECUTE')),
  0, 'ACL: create_default_finance_items_for anon/authenticated/service_role için EXECUTE taşımaz (dar duruş)');          -- 42
select is(
  (select count(*)::int from unnest(array['anon','authenticated','service_role']) r
   where has_function_privilege(r,'public.create_default_finance_items()','EXECUTE')),
  0, 'ACL: create_default_finance_items trigger fonksiyonu anon/authenticated/service_role için EXECUTE taşımaz');        -- 43
select is(
  (select count(*)::int from pg_proc p
   where p.oid in ('public.save_finance_item(uuid, jsonb)'::regprocedure,
                   'public.create_default_finance_items_for(uuid)'::regprocedure,
                   'public.create_default_finance_items()'::regprocedure)
     and p.prosecdef and p.proconfig::text like '%search_path=public%'),
  3, 'üç fonksiyon da SECURITY DEFINER ve search_path=public ile pinli');                                                -- 44
-- ════════════════════════════════════════════════════════════════════
-- save_finance_item — KAPILAR (rol → abonelik). Her negatifin pozitif ikizi
-- aynı bölümde: çapraz-kiracı ↔ owner B (öğretmen / veli / accounting
-- iddiaları Y5-4b'de kalktı).
-- ════════════════════════════════════════════════════════════════════

-- KAPI 1: teacher (45) ve parent (46) → yetkisiz iddiaları Y5-4b'de rol dışı
-- üyeliklerle birlikte kalktı (numaralar boş kalır).

-- KAPI 1 çapraz-kiracı: owner B36, A36 için çağırınca yetkisiz.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee36-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"elektrik","etiket":"Elektrik"}'::jsonb)$$,
  'P0001', 'yetkisiz', 'RPC: owner B36 başka okulun (A36) kataloğunu değiştiremez (çapraz-kiracı)');                     -- 47
-- KAPI 2 (B36'nın aboneliği YOK → abonelik_yok) iddiası Y2-2'de kalktı: abonelik kapısı söküldü; numaralar yeniden yazılmaz.
reset role;

-- KAPI 2 pozitif ikizi: AYNI çağrı, B36 için başarılı (Y2-4: abonelik fikstürü kalktı; iddia KALIR).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee36-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101012',
    '{"slug":"elektrik","etiket":"Elektrik B"}'::jsonb)$$,
  'RPC: owner B36 ikinci kayit basarili');                                                  -- 49
reset role;

-- KAPI 1: accounting (50) → yetkisiz iddiası Y5-4b'de accounting üyeliğiyle
-- birlikte kalktı (numara boş kalır).

-- KAPI 1 pozitif ikizi: owner A36 başarılı;  satır GERÇEKTEN değişti.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa36-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"elektrik","etiket":"Elektrik faturası","varsayilanBelgeTuru":"fatura","thpKodu":"793"}'::jsonb)$$,
  'RPC: owner A36 sistem kaleminin etiketini düzenler');                                                                 -- 51
select results_eq(
  $$select etiket, updated_by from finance_items
    where organization_id='36101010-1010-1010-1010-101010101011' and slug='elektrik'$$,
  $$values ('Elektrik faturası'::text, 'aaaaaa36-0000-0000-0000-000000000001'::uuid)$$,
  'RPC: güncelleme etiketi ve updated_by''ı (owner A36) yazdı');                                                         -- 52
reset role;

-- ════════════════════════════════════════════════════════════════════
-- save_finance_item — KAPI 3 girdi doğrulaması (GÜNCELLEME dalında,
-- 'dogalgaz-isinma' sistem kalemi üstünde: oluşturma yapmaz, ozel-N sırasını
-- ilerletmez). Her sınır: ihlal (negatif) ↔ sınırdaki geçerli değer (ikiz).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa36-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- etiket 1 karakter ↔ 2 karakter.
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"dogalgaz-isinma","etiket":"D"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC: 1 karakterlik etiket gecersiz_girdi ile reddedilir');                                -- 53
select lives_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"dogalgaz-isinma","etiket":"Dg"}'::jsonb)$$,
  'RPC: pozitif ikiz — 2 karakterlik (alt sınır) etiket başarılı');                                                      -- 54
-- etiket 81 karakter ↔ 80 karakter.
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    jsonb_build_object('slug','dogalgaz-isinma','etiket', repeat('a', 81)))$$,
  'P0001', 'gecersiz_girdi', 'RPC: 81 karakterlik etiket gecersiz_girdi ile reddedilir');                               -- 55
select lives_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    jsonb_build_object('slug','dogalgaz-isinma','etiket', repeat('a', 80)))$$,
  'RPC: pozitif ikiz — 80 karakterlik (üst sınır) etiket başarılı');                                                     -- 56
-- etiket hiç gönderilmedi (NULL-tuzağı): ham hata değil gecersiz_girdi.
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"dogalgaz-isinma"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC: etiket eksikken NULL-tuzağına düşmeden gecersiz_girdi');                              -- 57
-- açıklama 301 karakter ↔ 300 karakter.
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    jsonb_build_object('slug','dogalgaz-isinma','etiket','Doğalgaz','aciklama', repeat('a', 301)))$$,
  'P0001', 'gecersiz_girdi', 'RPC: 301 karakterlik açıklama gecersiz_girdi ile reddedilir');                            -- 58
select lives_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    jsonb_build_object('slug','dogalgaz-isinma','etiket','Doğalgaz','aciklama', repeat('a', 300)))$$,
  'RPC: pozitif ikiz — 300 karakterlik (sınır) açıklama başarılı');                                                      -- 59
-- belge türü liste dışı ↔ geçerli.
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"dogalgaz-isinma","etiket":"Doğalgaz","varsayilanBelgeTuru":"senet"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC: liste dışı belge türü (senet) gecersiz_girdi ile reddedilir');                       -- 60
select lives_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"dogalgaz-isinma","etiket":"Doğalgaz","varsayilanBelgeTuru":"makbuz"}'::jsonb)$$,
  'RPC: pozitif ikiz — geçerli belge türü (makbuz) başarılı');                                                           -- 61
-- sıra 10000 ↔ 9999;  sıra -1;  sıra sayı değil (cast).
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"dogalgaz-isinma","etiket":"Doğalgaz","sira":10000}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC: sira=10000 (üst sınırın üstü) gecersiz_girdi ile reddedilir');                       -- 62
select lives_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"dogalgaz-isinma","etiket":"Doğalgaz","sira":9999}'::jsonb)$$,
  'RPC: pozitif ikiz — sira=9999 (üst sınır) başarılı');                                                                 -- 63
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"dogalgaz-isinma","etiket":"Doğalgaz","sira":-1}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC: negatif sira gecersiz_girdi ile reddedilir');                                         -- 64
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"dogalgaz-isinma","etiket":"Doğalgaz","sira":"abc"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC: sayı olmayan sira ham 22P02 sızdırmadan gecersiz_girdi');                            -- 65
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"dogalgaz-isinma","etiket":"Doğalgaz","aktif":"belki"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC: boolean olmayan aktif ham 22P02 sızdırmadan gecersiz_girdi');                        -- 66
-- THP kodu: desen dışı ↔ '793.01'; ikizin ardından satır
-- durumu (tam değiştirme: gönderilmeyen alanlar varsayılana döner).
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"dogalgaz-isinma","etiket":"Doğalgaz","thpKodu":"ab"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC: desen dışı thpKodu (ab) gecersiz_girdi ile reddedilir');                             -- 67
select lives_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"dogalgaz-isinma","etiket":"Doğalgaz","thpKodu":"793.01","sira":70}'::jsonb)$$,
  'RPC: pozitif ikiz — thpKodu 793.01 (alt hesaplı) başarılı');                                                          -- 68
select results_eq(
  $$select etiket, varsayilan_belge_turu, thp_kodu, aciklama, aktif, sira from finance_items
    where organization_id='36101010-1010-1010-1010-101010101011' and slug='dogalgaz-isinma'$$,
  $$values ('Doğalgaz'::text, 'fatura'::text, '793.01'::text, null::text, true, 70)$$,
  'RPC: tam değiştirme — gönderilmeyen alanlar varsayılana döner (belge fatura, açıklama NULL, aktif true)');            -- 69
reset role;

-- ════════════════════════════════════════════════════════════════════
-- save_finance_item — sistem kalemi kuralları (tur/grup DEĞİŞMEZ, sistem_turu
-- istemciden EZİLEMEZ, pasife alınabilir) ve var olmayan slug.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa36-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- grup farklı ↔ aynı.
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"elektrik","grup":"bakim-onarim","etiket":"Elektrik"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC: sistem kaleminin grubu değiştirilemez (farklı grup gecersiz_girdi)');                -- 70
select lives_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"elektrik","grup":"fatura-kira","etiket":"Elektrik"}'::jsonb)$$,
  'RPC: pozitif ikiz — aynı grup gönderilince başarılı');                                                                -- 71
-- tur farklı ↔ aynı.
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"elektrik","tur":"gelir","etiket":"Elektrik"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC: kalemin türü değiştirilemez (farklı tur gecersiz_girdi)');                           -- 72
select lives_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"elektrik","tur":"gider","etiket":"Elektrik"}'::jsonb)$$,
  'RPC: pozitif ikiz — aynı tur gönderilince başarılı');                                                                 -- 73
-- var olmayan slug ile satır uydurulamaz (ikizi: yukarıdaki mevcut slug güncellemeleri).
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"yok-boyle-slug","tur":"gider","grup":"diger","etiket":"Uydurma"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC: var olmayan slug gecersiz_girdi (sunucu-üretimi slug kuralı atlanamaz)');            -- 74
-- istemci sistem_turu icat edemez: düşmanca false denemesi.
select lives_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"elektrik","etiket":"Elektrik","sistem_turu":false,"sistemTuru":false}'::jsonb)$$,
  'RPC: düşmanca sistem_turu=false içeren payload işlenir (hata fırlatmadı)');                                           -- 75
select results_eq(
  $$select sistem_turu from finance_items
    where organization_id='36101010-1010-1010-1010-101010101011' and slug='elektrik'$$,
  $$values (true)$$,
  'RPC: sistem_turu bayrağı istemciden EZİLEMEZ (düşmanca false denemesine rağmen true)');                              -- 76
-- sistem kalemi pasife alınabilir;  yeniden etkinleştirilir.
select lives_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"su-faturasi","etiket":"Su faturası","aktif":false}'::jsonb)$$,
  'RPC: sistem kalemi aktif=false ile pasife alınır');                                                                   -- 77
select results_eq(
  $$select aktif, sistem_turu from finance_items
    where organization_id='36101010-1010-1010-1010-101010101011' and slug='su-faturasi'$$,
  $$values (false, true)$$,
  'RPC: pasife alınan sistem kalemi pasif ama sistem_turu hâlâ true (silinmez, bayrak korunur)');                       -- 78
select lives_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"su-faturasi","etiket":"Su faturası"}'::jsonb)$$,
  'RPC: pasif kalem aktif belirtilmeden (varsayılan true) yeniden etkinleşir');                                          -- 79
select results_eq(
  $$select aktif from finance_items
    where organization_id='36101010-1010-1010-1010-101010101011' and slug='su-faturasi'$$,
  $$values (true)$$,
  'RPC: yeniden etkinleştirilen kalem aktif (pasif ↔ aktif ikizi)');                                                     -- 80
reset role;

-- ════════════════════════════════════════════════════════════════════
-- save_finance_item — OLUŞTURMA (slug yok → sunucu ozel-N üretir). Negatifler
-- (tur/grup eksik ya da uyumsuz) ↔ pozitif ikiz: geçerli oluşturma ozel-1.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa36-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"grup":"bakim-onarim","etiket":"Okul özel gider 1"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC: oluşturmada tur zorunlu (tur yok gecersiz_girdi)');                                  -- 81
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"tur":"gider","etiket":"Okul özel gider 1"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC: oluşturmada grup zorunlu (grup yok gecersiz_girdi)');                                -- 82
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"tur":"gelir","grup":"bakim-onarim","etiket":"Okul özel gider 1"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC: grup tur''a uymuyor (gelir + bakim-onarim) gecersiz_girdi');                         -- 83
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"tur":"diger","grup":"diger","etiket":"Okul özel gider 1"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC: geçersiz tur (diger) gecersiz_girdi');                                                -- 84
-- pozitif ikiz: uyumlu tur+grup → sunucu ozel-1 üretir; satır doğru
-- (varsayılanlar: belge fatura, aktif true, sira 0; düşmanca sistem bayrakları yok sayılır).
select is(
  (select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"tur":"gider","grup":"bakim-onarim","etiket":"Okul özel gider 1","sistem_turu":true,"sistemTuru":true}'::jsonb)->>'slug'),
  'ozel-1', 'RPC: okul-özel kalem için sunucu slug üretir (ozel-1)');                                                    -- 85
select results_eq(
  $$select tur, grup, etiket, aciklama, varsayilan_belge_turu, thp_kodu, sistem_turu, aktif, sira, updated_by
    from finance_items
    where organization_id='36101010-1010-1010-1010-101010101011' and slug='ozel-1'$$,
  $$values ('gider'::text, 'bakim-onarim'::text, 'Okul özel gider 1'::text, null::text, 'fatura'::text,
            null::text, false, true, 0, 'aaaaaa36-0000-0000-0000-000000000001'::uuid)$$,
  'RPC: ozel-1 satırı doğru (sistem_turu istemciden true gönderilse de false, varsayılanlar işledi)');                   -- 86
-- ikinci oluşturma ozel-2; tüm alanlar verilince hepsi yazılır.
select is(
  (select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"tur":"gider","grup":"diger","etiket":"Okul özel gider 2","aciklama":"Elle eklenen","varsayilanBelgeTuru":"makbuz","thpKodu":"770.01","aktif":false,"sira":55}'::jsonb)->>'slug'),
  'ozel-2', 'RPC: ikinci okul-özel kalem ozel-2 olur (sayaç ilerler)');                                                  -- 87
select results_eq(
  $$select tur, grup, etiket, aciklama, varsayilan_belge_turu, thp_kodu, sistem_turu, aktif, sira
    from finance_items
    where organization_id='36101010-1010-1010-1010-101010101011' and slug='ozel-2'$$,
  $$values ('gider'::text, 'diger'::text, 'Okul özel gider 2'::text, 'Elle eklenen'::text, 'makbuz'::text,
            '770.01'::text, false, false, 55)$$,
  'RPC: ozel-2 satırında gönderilen tüm alanlar yazıldı (pasif oluşturma dahil)');                                       -- 88
reset role;

-- çapraz-kiracı slug: B36'da ozel-1 YOK → A36'nın ozel-1'i B36 üzerinden
-- güncellenemez; B36'nın kendi sayacı A36'dan bağımsız (ozel-1 B36'da ilk üretilir).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee36-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101012',
    '{"slug":"ozel-1","etiket":"Sızma denemesi"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'RPC: başka okulun okul-özel slug''ı (ozel-1) B36 kataloğunda yok → gecersiz_girdi');     -- 89
select is(
  (select public.save_finance_item('36101010-1010-1010-1010-101010101012',
    '{"tur":"gider","grup":"diger","etiket":"B36 özel gider"}'::jsonb)->>'slug'),
  'ozel-1', 'RPC: B36''nın okul-özel sayacı A36''dan bağımsız (ilk kalem ozel-1)');                                     -- 90
reset role;

-- ════════════════════════════════════════════════════════════════════
-- Audit: finance_item.saved diff {slug, tur, grup, aktif, sistem_turu} taşır;
-- entity_type 'finance_item', entity_id NULL (slug uuid değil). Aynı slug birden
-- çok kez kaydedilebildiği için exists kalıbı (81_g30_gelir.sql #46 emsali).
-- ════════════════════════════════════════════════════════════════════
select ok(
  exists (
    select 1 from audit_log
    where organization_id='36101010-1010-1010-1010-101010101011'
      and action='finance_item.saved' and entity_type='finance_item' and entity_id is null
      and diff = jsonb_build_object('slug','ozel-1','tur','gider','grup','bakim-onarim',
                                    'aktif',true,'sistem_turu',false)
  ),
  'audit: ozel-1 oluşturma kaydı diff {slug, tur, grup, aktif, sistem_turu=false} taşır');                               -- 91
select ok(
  exists (
    select 1 from audit_log
    where organization_id='36101010-1010-1010-1010-101010101011'
      and action='finance_item.saved' and entity_type='finance_item' and entity_id is null
      and diff = jsonb_build_object('slug','elektrik','tur','gider','grup','fatura-kira',
                                    'aktif',true,'sistem_turu',true)
  ),
  'audit: sistem kalemi düzenleme kaydı sistem_turu=true taşır');                                                        -- 92
select ok(
  exists (
    select 1 from audit_log
    where organization_id='36101010-1010-1010-1010-101010101011'
      and action='finance_item.saved' and entity_type='finance_item' and entity_id is null
      and diff = jsonb_build_object('slug','su-faturasi','tur','gider','grup','fatura-kira',
                                    'aktif',false,'sistem_turu',true)
  ),
  'audit: pasife alma kaydı aktif=false taşır');                                                                         -- 93
select is(
  (select count(*)::int from audit_log
   where organization_id='36101010-1010-1010-1010-101010101011' and action='finance_item.saved'
     and diff->>'slug'='elektrik' and diff->>'sistem_turu' <> 'true'),
  0, 'audit: sistem kaleminin hiçbir kaydı sistem_turu=false taşımaz (düşmanca false denemesi diff''i de ezemez)');       -- 94
select is(
  (select count(*)::int from audit_log
   where organization_id='36101010-1010-1010-1010-101010101011'
     and action='finance_item.saved' and diff->>'slug'='yok-boyle-slug'),
  0, 'audit: reddedilen çağrı (var olmayan slug) audit satırı YAZMAZ (pozitif ikizler yukarıda)');                       -- 95
select is(
  (select count(*)::int from audit_log a
   where a.organization_id='36101010-1010-1010-1010-101010101011' and a.action='finance_item.saved'
     and (select count(*) from jsonb_object_keys(a.diff)) <> 5),
  0, 'audit: hiçbir kayıt beş anahtardan fazlasını taşımaz (etiket/açıklama/THP YAZILMAZ)');                             -- 96
select ok(
  (select count(*) from audit_log
   where organization_id='36101010-1010-1010-1010-101010101011' and action='finance_item.saved') > 0,
  'kör-tarama sigortası: finance_item.saved satırları VAR (anahtar sayısı sayacı boş kümeden geçmiyor)');                                   -- 97
-- ════════════════════════════════════════════════════════════════════
-- 100 tavanı (tur başına okul-özel kalem). Fikstür: A36'ya 99 okul-özel GELİR
-- kalemi (postgres bağlamı; sistem_turu=false). Bu noktada A36'da gelir
-- tarafında ozel-N yok → 100. kalemi RPC üretir (sıradaki boş ad ozel-3).
-- ════════════════════════════════════════════════════════════════════
insert into finance_items (organization_id, slug, tur, grup, etiket, sistem_turu)
select '36101010-1010-1010-1010-101010101011', 'fix-gelir-' || lpad(g::text, 3, '0'),
       'gelir', 'diger', 'Fikstür gelir ' || g, false
from generate_series(1, 99) g;

select is(
  (select count(*)::int from finance_items
   where organization_id='36101010-1010-1010-1010-101010101011' and tur='gelir' and sistem_turu=false),
  99, 'tavan fikstürü: A36''da 99 okul-özel gelir kalemi (sayaç > 0, K4)');                                              -- 98
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa36-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"tur":"gelir","grup":"diger","etiket":"Yüzüncü özel gelir"}'::jsonb)->>'slug'),
  'ozel-3', 'tavan: 100. okul-özel gelir kalemi başarılı (sıradaki boş ad ozel-3)');                                      -- 99
select throws_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"tur":"gelir","grup":"diger","etiket":"Yüz birinci özel gelir"}'::jsonb)$$,
  'P0001', 'gecersiz_durum', 'tavan: 101. okul-özel gelir kalemi gecersiz_durum ile reddedilir');                        -- 100
select is(
  (select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"tur":"gider","grup":"diger","etiket":"Gider tarafı hâlâ açık"}'::jsonb)->>'slug'),
  'ozel-4', 'tavan K4 ikizi: tavan tur başınadır — gelir doluyken gider kalemi eklenebilir (ozel-4)');                   -- 101
select lives_ok(
  $$select public.save_finance_item('36101010-1010-1010-1010-101010101011',
    '{"slug":"ozel-3","etiket":"Güncellenen özel gelir"}'::jsonb)$$,
  'tavan K4 ikizi: tavandayken MEVCUT okul-özel kalem güncellenebilir (güncelleme sayılmaz)');                           -- 102
reset role;
select is(
  (select count(*)::int from finance_items
   where organization_id='36101010-1010-1010-1010-101010101011' and tur='gelir' and sistem_turu=false),
  100, 'tavan: A36''da okul-özel gelir kalemi tam 100 (101. eklenmedi)');                                                -- 103
-- ════════════════════════════════════════════════════════════════════
-- Yeniden tohumlama (backfill döngüsünün çağırdığı fonksiyon, postgres bağlamı):
-- eksik sistem kalemini geri getirir, mevcut (düzenlenmiş) kalemlere DOKUNMAZ,
-- çift satır üretmez (on conflict do nothing).
-- ════════════════════════════════════════════════════════════════════
delete from finance_items
 where organization_id='36101010-1010-1010-1010-101010101011' and slug='yakit';
select is(
  (select count(*)::int from finance_items
   where organization_id='36101010-1010-1010-1010-101010101011' and slug='yakit'),
  0, 'yeniden tohumlama fikstürü: yakit sistem kalemi silindi (sayaç 0)');                                              -- 104
select lives_ok(
  $$select public.create_default_finance_items_for('36101010-1010-1010-1010-101010101011')$$,
  'yeniden tohumlama: create_default_finance_items_for tekrar çağrılabilir');                                            -- 105
select is(
  (select count(*)::int from finance_items
   where organization_id='36101010-1010-1010-1010-101010101011' and slug='yakit'),
  1, 'yeniden tohumlama: eksik sistem kalemi (yakit) geri gelir (K4 ikizi)');                                           -- 106
select results_eq(
  $$select etiket, thp_kodu, sira from finance_items
    where organization_id='36101010-1010-1010-1010-101010101011' and slug='dogalgaz-isinma'$$,
  $$values ('Doğalgaz'::text, '793.01'::text, 70)$$,
  'yeniden tohumlama: düzenlenmiş mevcut kalem EZİLMEZ (on conflict do nothing)');                                       -- 107
select is(
  (select count(*)::int from finance_items
   where organization_id='36101010-1010-1010-1010-101010101011' and sistem_turu=true),
  84, 'yeniden tohumlama: sistem kalemi sayısı 84 kalır (çift satır YOK)');                                             -- 108
-- ════════════════════════════════════════════════════════════════════
-- Tablo CHECK / PK / FK kısıtları (postgres bağlamı, org C36; her negatif
-- yalnız TEK kısıtı ihlal eder, ikizi: geçerli insert). Not: geçersiz `tur`
-- hem tur_check'i hem grup_check'i ihlal eder (alfabetik ilk grup_check
-- raporlanır) — o assert yalnız 23514'ü sınar.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $$insert into finance_items (organization_id, slug, tur, grup, etiket)
    values ('36101010-1010-1010-1010-101010101013','chk-grup','gider','bagis','Etiket')$$,
  '23514', 'new row for relation "finance_items" violates check constraint "finance_items_grup_check"',
  'CHECK: gider türüne gelir grubu (bagis) yazılamaz');                                                                  -- 109
select throws_ok(
  $$insert into finance_items (organization_id, slug, tur, grup, etiket)
    values ('36101010-1010-1010-1010-101010101013','chk-tur','diger','diger','Etiket')$$,
  '23514', null, 'CHECK: tur yalnız gelir/gider olabilir');                                                              -- 110
select throws_ok(
  $$insert into finance_items (organization_id, slug, tur, grup, etiket)
    values ('36101010-1010-1010-1010-101010101013','BUYUK-HARF','gider','diger','Etiket')$$,
  '23514', 'new row for relation "finance_items" violates check constraint "finance_items_slug_check"',
  'CHECK: slug biçimi (küçük harf, rakam, tire) zorunlu');                                                               -- 111
select throws_ok(
  $$insert into finance_items (organization_id, slug, tur, grup, etiket, thp_kodu)
    values ('36101010-1010-1010-1010-101010101013','chk-thp','gider','diger','Etiket','ab')$$,
  '23514', 'new row for relation "finance_items" violates check constraint "finance_items_thp_check"',
  'CHECK: thp_kodu deseni (3 rakam + isteğe bağlı alt hesap)');                                                          -- 112
select throws_ok(
  $$insert into finance_items (organization_id, slug, tur, grup, etiket, varsayilan_belge_turu)
    values ('36101010-1010-1010-1010-101010101013','chk-belge','gider','diger','Etiket','senet')$$,
  '23514', 'new row for relation "finance_items" violates check constraint "finance_items_belge_check"',
  'CHECK: varsayilan_belge_turu yalnız fatura/makbuz/dekont');                                                           -- 113
select throws_ok(
  $$insert into finance_items (organization_id, slug, tur, grup, etiket)
    values ('36101010-1010-1010-1010-101010101013','chk-etiket','gider','diger','E')$$,
  '23514', 'new row for relation "finance_items" violates check constraint "finance_items_etiket_check"',
  'CHECK: etiket 2-80 karakter');                                                                                        -- 114
select throws_ok(
  format($$insert into finance_items (organization_id, slug, tur, grup, etiket, aciklama)
    values ('36101010-1010-1010-1010-101010101013','chk-aciklama','gider','diger','Etiket', %L)$$, repeat('a', 301)),
  '23514', 'new row for relation "finance_items" violates check constraint "finance_items_aciklama_check"',
  'CHECK: aciklama en fazla 300 karakter');                                                                              -- 115
select throws_ok(
  $$insert into finance_items (organization_id, slug, tur, grup, etiket)
    values ('36101010-1010-1010-1010-101010101013','elektrik','gider','fatura-kira','Çift')$$,
  '23505', 'duplicate key value violates unique constraint "finance_items_pkey"',
  'PK: aynı okulda aynı slug iki kez yazılamaz (organization_id, slug)');                                                -- 116
select throws_ok(
  $$insert into finance_items (organization_id, slug, tur, grup, etiket)
    values ('36199999-1010-1010-1010-101010101099','chk-fk','gider','diger','Etiket')$$,
  '23503', 'insert or update on table "finance_items" violates foreign key constraint "finance_items_organization_id_fkey"',
  'FK: var olmayan okula kalem yazılamaz');                                                                              -- 117
select lives_ok(
  $$insert into finance_items (organization_id, slug, tur, grup, etiket, aciklama, varsayilan_belge_turu, thp_kodu)
    values ('36101010-1010-1010-1010-101010101013','chk-pozitif','gelir','bagis','Çek pozitif',
            'Açıklama', 'dekont', '793.01')$$,
  'CHECK/PK/FK pozitif ikizi: tüm kısıtlara uyan satır eklenir (postgres bağlamı yazabilir)');                           -- 118
select * from finish();
rollback;
